from flask import Blueprint, request, redirect, url_for, jsonify, send_file, current_app, abort
from ..extensions import db
from ..models import Patient, Report, Snippet
from . import service

reports_bp = Blueprint('reports', __name__)


def _is_ajax():
    return request.headers.get('X-Requested-With') == 'XMLHttpRequest'


@reports_bp.route('/pacijenti/<int:patient_id>/izvestaji/preview', methods=['POST'])
def preview(patient_id):
    patient = db.get_or_404(Patient, patient_id)
    html = service.render_report_html(patient, request.form.to_dict())
    return html, 200, {'Content-Type': 'text/html; charset=utf-8'}


@reports_bp.route('/pacijenti/<int:patient_id>/izvestaji/stranice', methods=['POST'])
def check_pages(patient_id):
    patient = db.get_or_404(Patient, patient_id)
    html = service.render_report_html(patient, request.form.to_dict())
    return jsonify({'pages': service.count_pages(html)})


@reports_bp.route('/pacijenti/<int:patient_id>/izvestaji/novi', methods=['POST'])
def new_report(patient_id):
    patient = db.get_or_404(Patient, patient_id)
    try:
        service.create_report(patient, request.form.to_dict())
        url = url_for('patients.patient_detail', patient_id=patient_id)
        if _is_ajax():
            return jsonify({'ok': True, 'redirect': url})
        return redirect(url)
    except ValueError as e:
        if _is_ajax():
            return jsonify({'ok': False, 'error': str(e)}), 422
        return redirect(url_for('patients.patient_detail', patient_id=patient_id))


@reports_bp.route('/pacijenti/<int:patient_id>/izvestaji/<int:report_id>/uredi', methods=['POST'])
def edit_report(patient_id, report_id):
    try:
        service.update_report(report_id, request.form.to_dict())
        url = url_for('patients.patient_detail', patient_id=patient_id)
        if _is_ajax():
            return jsonify({'ok': True, 'redirect': url})
        return redirect(url)
    except ValueError as e:
        if _is_ajax():
            return jsonify({'ok': False, 'error': str(e)}), 422
        return redirect(url_for('patients.patient_detail', patient_id=patient_id))


@reports_bp.route('/pacijenti/<int:patient_id>/izvestaji/<int:report_id>/pdf')
def serve_pdf(patient_id, report_id):
    report = db.get_or_404(Report, report_id)
    if report.patient_id != patient_id:
        abort(404)
    pdf_path = (
        current_app.config['PATIENTS_DIR']
        / report.patient.folder_name
        / 'reports'
        / report.pdf_filename
    )
    return send_file(str(pdf_path), mimetype='application/pdf')


@reports_bp.route('/pacijenti/<int:patient_id>/izvestaji/<int:report_id>/podaci')
def report_data(patient_id, report_id):
    report = db.get_or_404(Report, report_id)
    if report.patient_id != patient_id:
        abort(404)
    return jsonify(service.get_report_data(report))


@reports_bp.route('/pacijenti/<int:patient_id>/izvestaji/<int:report_id>/obrisi', methods=['POST'])
def delete_report(patient_id, report_id):
    service.delete_report(report_id)
    return redirect(url_for('patients.patient_detail', patient_id=patient_id))


@reports_bp.route('/sabloni/<field>', methods=['GET'])
def snippets_list(field):
    rows = Snippet.query.filter_by(field=field).order_by(Snippet.id).all()
    return jsonify([{'id': s.id, 'label': s.label, 'text': s.text} for s in rows])


@reports_bp.route('/sabloni', methods=['POST'])
def snippet_create():
    data  = request.get_json(force=True)
    field = (data.get('field') or '').strip()
    label = (data.get('label') or '').strip()
    text  = (data.get('text') or '').strip()
    if not field or not label or not text:
        return jsonify({'ok': False, 'error': 'Sva polja su obavezna'}), 422
    s = Snippet(field=field, label=label, text=text)
    db.session.add(s)
    db.session.commit()
    return jsonify({'ok': True, 'id': s.id})


@reports_bp.route('/sabloni/<int:snippet_id>/obrisi', methods=['POST'])
def snippet_delete(snippet_id):
    s = db.get_or_404(Snippet, snippet_id)
    db.session.delete(s)
    db.session.commit()
    return jsonify({'ok': True})
