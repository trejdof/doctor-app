import json
from datetime import date, datetime
from pathlib import Path

import weasyprint
from flask import render_template, current_app

from ..extensions import db
from ..models import Patient, Report


def _parse_date_str(val: str) -> str:
    """Return a formatted Serbian date string, or empty string."""
    if not val:
        return ''
    try:
        return date.fromisoformat(val).strftime('%d.%m.%Y.')
    except ValueError:
        return val


def _parse_sections(raw) -> list:
    if isinstance(raw, list):
        return raw
    try:
        return json.loads(raw or '[]')
    except (ValueError, TypeError):
        return []


def render_report_html(patient: Patient, data: dict) -> str:
    """Render the Jinja2 report template to a full HTML string."""
    extra_sections = _parse_sections(data.get('extra_sections'))

    # Only pass page2_sections if at least one section has text
    raw_p2 = _parse_sections(data.get('page2_sections'))
    page2_sections = [s for s in raw_p2 if s.get('text', '').strip()]

    return render_template(
        'report_template.html',
        patient_name=patient.full_name,
        patient_dob=patient.date_of_birth.strftime('%d.%m.%Y.'),
        patient_jmbg=patient.jmbg or '',
        patient_address=patient.address or '',
        datum=_parse_date_str(data.get('datum')) or date.today().strftime('%d.%m.%Y.'),
        datum_page2=_parse_date_str(data.get('datum_page2')) or _parse_date_str(data.get('datum')) or date.today().strftime('%d.%m.%Y.'),
        extra_sections=extra_sections,
        page2_sections=page2_sections,
        ordination_name=current_app.config.get('ORDINATION_NAME', ''),
        doctor_name=current_app.config.get('DOCTOR_NAME', ''),
        doctor_address=current_app.config.get('DOCTOR_ADDRESS', ''),
        doctor_phone=current_app.config.get('DOCTOR_PHONE', ''),
    )


def _make_title(data: dict) -> str:
    try:
        sections = json.loads(data.get('extra_sections') or '[]')
        first_header = next((s['header'] for s in sections if s.get('header')), '')
    except (ValueError, TypeError):
        first_header = ''
    label = (first_header or 'Izveštaj')[:60]
    try:
        d = date.fromisoformat(data.get('datum', ''))
    except ValueError:
        d = date.today()
    return f"{label} — {d.strftime('%d.%m.%Y.')}"


def _pdf_path(patient: Patient, report_id: int) -> Path:
    ts = datetime.now().strftime('%Y%m%d_%H%M%S')
    filename = f'izvestaj_{report_id:04d}_{ts}.pdf'
    folder = Path(current_app.config['PATIENTS_DIR']) / patient.folder_name / 'reports'
    folder.mkdir(parents=True, exist_ok=True)
    return folder / filename


def count_pages(html: str) -> int:
    """Render HTML with WeasyPrint and return the number of pages."""
    return len(weasyprint.HTML(string=html, base_url='/').render().pages)


def _write_pdf(patient: Patient, data: dict, pdf_path: Path) -> None:
    import copy

    # Check page 1 independently
    p1_data = {**data, 'page2_sections': '[]'}
    p1_pages = count_pages(render_report_html(patient, p1_data))
    if p1_pages > 1:
        raise ValueError(f'Strana 1 prelazi jednu A4 stranu ({p1_pages} strane). Skratite tekst.')

    # Check page 2 independently (only if it has content)
    raw_p2 = _parse_sections(data.get('page2_sections'))
    if any(s.get('text', '').strip() for s in raw_p2):
        p2_data = {**data, 'extra_sections': data.get('page2_sections', '[]'), 'page2_sections': '[]'}
        p2_pages = count_pages(render_report_html(patient, p2_data))
        if p2_pages > 1:
            raise ValueError(f'Strana 2 prelazi jednu A4 stranu ({p2_pages} strane). Skratite tekst.')

    html = render_report_html(patient, data)
    weasyprint.HTML(string=html, base_url='/').write_pdf(str(pdf_path))


def create_report(patient: Patient, data: dict) -> Report:
    title = (data.get('naslov') or '').strip() or _make_title(data)

    report = Report(
        patient_id=patient.id,
        title=title,
        pdf_filename='tmp.pdf',
        content_json=json.dumps(data, ensure_ascii=False),
    )
    db.session.add(report)
    db.session.flush()  # assigns ID

    pdf_path = _pdf_path(patient, report.id)
    _write_pdf(patient, data, pdf_path)

    report.pdf_filename = pdf_path.name
    db.session.commit()
    return report


def update_report(report_id: int, data: dict) -> Report:
    report = db.get_or_404(Report, report_id)
    patient = report.patient

    # Remove old PDF
    old = Path(current_app.config['PATIENTS_DIR']) / patient.folder_name / 'reports' / report.pdf_filename
    if old.exists():
        old.unlink()

    pdf_path = _pdf_path(patient, report.id)
    _write_pdf(patient, data, pdf_path)

    report.title = (data.get('naslov') or '').strip() or _make_title(data)
    report.pdf_filename = pdf_path.name
    report.content_json = json.dumps(data, ensure_ascii=False)
    report.updated_at = datetime.utcnow()
    db.session.commit()
    return report


def get_report_data(report: Report) -> dict:
    if report.content_json:
        return json.loads(report.content_json)
    return {}


def regenerate_patient_reports(patient: Patient) -> list:
    """Re-render PDFs for all of a patient's reports using current patient info.
    Returns a list of Report objects whose PDFs could not be regenerated (overflow)."""
    failed = []
    for report in patient.reports:
        try:
            data = get_report_data(report)
            pdf_path = Path(current_app.config['PATIENTS_DIR']) / patient.folder_name / 'reports' / report.pdf_filename
            _write_pdf(patient, data, pdf_path)
        except Exception:
            failed.append(report)
    return failed


def delete_report(report_id: int) -> None:
    report = db.get_or_404(Report, report_id)
    patient = report.patient

    pdf = Path(current_app.config['PATIENTS_DIR']) / patient.folder_name / 'reports' / report.pdf_filename
    if pdf.exists():
        pdf.unlink()

    db.session.delete(report)
    db.session.commit()
