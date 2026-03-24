from datetime import date
from flask import Blueprint, render_template, request, redirect, url_for, flash, session, jsonify
from ..models import Patient
from . import service
from ..reports.service import regenerate_patient_reports

patients_bp = Blueprint('patients', __name__)


@patients_bp.route('/')
def list_patients():
    query = request.args.get('q', '').strip()
    patients = service.search_patients(query)
    return render_template('patients.html', patients=patients, query=query)


@patients_bp.route('/pacijenti/novi', methods=['POST'])
def new_patient():
    is_ajax = request.headers.get('X-Requested-With') == 'XMLHttpRequest'

    def err(msg):
        if is_ajax:
            return jsonify({'ok': False, 'error': msg}), 422
        flash(msg, 'error')
        return redirect(url_for('patients.list_patients'))

    name    = request.form.get('full_name', '').strip()
    dob_str = request.form.get('date_of_birth', '').strip()
    jmbg    = request.form.get('jmbg', '').strip()

    if not name:
        return err('Ime i prezime su obavezni.')

    if not dob_str and jmbg:
        dob_str = service.dob_from_jmbg(jmbg) or ''

    if not dob_str:
        return err('Unesite datum rođenja ili ispravan JMBG.')

    try:
        dob = date.fromisoformat(dob_str)
    except ValueError:
        return err('Neispravan datum.')

    patient = service.create_patient({
        'full_name': name,
        'date_of_birth': dob,
        'jmbg': jmbg,
        'email': request.form.get('email', '').strip(),
        'address': request.form.get('address', '').strip(),
        'notes': request.form.get('notes', '').strip(),
    })

    if is_ajax:
        return jsonify({'ok': True, 'redirect': url_for('patients.patient_detail', patient_id=patient.id)})
    return redirect(url_for('patients.patient_detail', patient_id=patient.id))


@patients_bp.route('/pacijenti/<int:patient_id>')
def patient_detail(patient_id):
    patient = Patient.query.get_or_404(patient_id)
    regen_failed = session.pop('regen_failed', None)
    return render_template('patient_detail.html', patient=patient, regen_failed=regen_failed)


@patients_bp.route('/pacijenti/<int:patient_id>/izmeni', methods=['POST'])
def edit_patient(patient_id):
    dob_str = request.form.get('date_of_birth', '').strip()
    jmbg    = request.form.get('jmbg', '').strip()

    if not dob_str and jmbg:
        dob_str = service.dob_from_jmbg(jmbg) or ''

    try:
        dob = date.fromisoformat(dob_str)
    except ValueError:
        flash('Neispravan datum.', 'error')
        return redirect(url_for('patients.patient_detail', patient_id=patient_id))

    patient = service.update_patient(patient_id, {
        'full_name': request.form.get('full_name', '').strip(),
        'date_of_birth': dob,
        'jmbg': request.form.get('jmbg', '').strip(),
        'email': request.form.get('email', '').strip(),
        'address': request.form.get('address', '').strip(),
        'notes': request.form.get('notes', '').strip(),
    })
    failed = regenerate_patient_reports(patient)
    if failed:
        session['regen_failed'] = [{'id': r.id, 'title': r.title} for r in failed]
    return redirect(url_for('patients.patient_detail', patient_id=patient_id))


@patients_bp.route('/pacijenti/<int:patient_id>/obrisi', methods=['POST'])
def delete_patient(patient_id):
    service.delete_patient(patient_id)
    return redirect(url_for('patients.list_patients'))
