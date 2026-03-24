import re
from datetime import date
from pathlib import Path

from flask import current_app
from ..extensions import db
from ..models import Patient

def dob_from_jmbg(jmbg: str):
    """Extract date of birth from a 13-digit JMBG. Returns ISO string or None."""
    if not jmbg or len(jmbg) < 7 or not jmbg.isdigit():
        return None
    day   = int(jmbg[0:2])
    month = int(jmbg[2:4])
    yyy   = int(jmbg[4:7])
    year  = 1000 + yyy if yyy >= 100 else 2000 + yyy
    try:
        return date(year, month, day).isoformat()
    except ValueError:
        return None


_SERBIAN_CHARS = {
    'č': 'c', 'ć': 'c', 'š': 's', 'ž': 'z', 'đ': 'dj',
    'Č': 'c', 'Ć': 'c', 'Š': 's', 'Ž': 'z', 'Đ': 'dj',
}


def _slugify(text: str) -> str:
    for char, replacement in _SERBIAN_CHARS.items():
        text = text.replace(char, replacement)
    text = text.lower().strip()
    text = re.sub(r'[^a-z0-9]+', '_', text)
    return text.strip('_')


def get_patient_folder(patient: Patient) -> Path:
    return Path(current_app.config['PATIENTS_DIR']) / patient.folder_name


def create_patient(data: dict) -> Patient:
    slug = _slugify(data['full_name'])

    patient = Patient(
        folder_name='tmp',
        full_name=data['full_name'],
        date_of_birth=data['date_of_birth'],
        jmbg=data.get('jmbg') or None,
        email=data.get('email') or None,
        address=data.get('address') or None,
        notes=data.get('notes') or None,
    )
    db.session.add(patient)
    db.session.flush()  # assigns ID without committing

    patient.folder_name = f'{patient.id:04d}_{slug}'

    folder = get_patient_folder(patient)
    folder.mkdir(parents=True, exist_ok=True)
    (folder / 'reports').mkdir(exist_ok=True)

    db.session.commit()
    return patient


def update_patient(patient_id: int, data: dict) -> Patient:
    patient = Patient.query.get_or_404(patient_id)
    patient.full_name = data['full_name']
    patient.date_of_birth = data['date_of_birth']
    patient.jmbg = data.get('jmbg') or None
    patient.email = data.get('email') or None
    patient.address = data.get('address') or None
    patient.notes = data.get('notes') or None
    db.session.commit()
    return patient


def search_patients(query: str = '') -> list:
    q = Patient.query.order_by(Patient.full_name)
    if query:
        q = q.filter(Patient.full_name.ilike(f'%{query}%'))
    return q.all()


def delete_patient(patient_id: int) -> None:
    patient = Patient.query.get_or_404(patient_id)
    db.session.delete(patient)
    db.session.commit()
