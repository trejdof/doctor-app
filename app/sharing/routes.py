import json
import secrets
from datetime import datetime
from pathlib import Path

from flask import (Blueprint, abort, current_app, jsonify,
                   render_template, request, url_for)

from ..extensions import db
from ..models import Report, ShareToken
from ..reports.service import _make_title, _pdf_path, _write_pdf

sharing_bp = Blueprint('sharing', __name__)


def _parse_sections(value):
    """Return extra_sections as a list regardless of how it was stored."""
    if isinstance(value, list):
        return value
    try:
        return json.loads(value or '[]')
    except (ValueError, TypeError):
        return []


# ── Doctor: create / close share ─────────────────────────────────────────────

@sharing_bp.route('/pacijenti/<int:patient_id>/izvestaji/<int:report_id>/podeli',
                  methods=['POST'])
def share(patient_id, report_id):
    report = db.get_or_404(Report, report_id)
    if report.patient_id != patient_id:
        abort(404)
    for t in report.share_tokens:
        t.active = False
    token = ShareToken(
        report_id=report_id,
        token=secrets.token_urlsafe(32),
        active=True,
    )
    db.session.add(token)
    db.session.commit()
    edit_url = url_for('sharing.patient_edit', token=token.token, _external=True)
    return jsonify({'ok': True, 'url': edit_url})


@sharing_bp.route('/pacijenti/<int:patient_id>/izvestaji/<int:report_id>/zatvori-deljenje',
                  methods=['POST'])
def close_share(patient_id, report_id):
    report = db.get_or_404(Report, report_id)
    if report.patient_id != patient_id:
        abort(404)
    for t in report.share_tokens:
        t.active = False
    db.session.commit()
    return jsonify({'ok': True})


# ── Doctor: approve / reject ──────────────────────────────────────────────────

@sharing_bp.route('/pacijenti/<int:patient_id>/izvestaji/<int:report_id>/prihvati',
                  methods=['POST'])
def approve(patient_id, report_id):
    report = db.get_or_404(Report, report_id)
    if report.patient_id != patient_id:
        abort(404)
    token = next((t for t in report.share_tokens if t.active and t.pending_json), None)
    if not token:
        return jsonify({'ok': False, 'error': 'Nema izmena za prihvatanje'}), 422

    pending = json.loads(token.pending_json)
    data = json.loads(report.content_json) if report.content_json else {}

    if 'datum' in pending:
        data['datum'] = pending['datum']
    if 'datum_page2' in pending:
        data['datum_page2'] = pending['datum_page2']
    if 'sections' in pending:
        # Store as JSON string to match how the form saves it
        data['extra_sections'] = json.dumps(pending['sections'], ensure_ascii=False)
    if 'page2_sections' in pending:
        data['page2_sections'] = json.dumps(pending['page2_sections'], ensure_ascii=False)

    old_pdf = (Path(current_app.config['PATIENTS_DIR'])
               / report.patient.folder_name / 'reports' / report.pdf_filename)
    if old_pdf.exists():
        old_pdf.unlink()

    pdf_path = _pdf_path(report.patient, report.id)
    _write_pdf(report.patient, data, pdf_path)

    report.pdf_filename = pdf_path.name
    report.content_json = json.dumps(data, ensure_ascii=False)
    report.title = (data.get('naslov') or '').strip() or _make_title(data)
    report.updated_at = datetime.utcnow()
    token.pending_json = None
    db.session.commit()
    return jsonify({'ok': True})


@sharing_bp.route('/pacijenti/<int:patient_id>/izvestaji/<int:report_id>/odbij',
                  methods=['POST'])
def reject(patient_id, report_id):
    report = db.get_or_404(Report, report_id)
    if report.patient_id != patient_id:
        abort(404)
    token = next((t for t in report.share_tokens if t.active), None)
    if token:
        token.pending_json = None
        db.session.commit()
    return jsonify({'ok': True})


# ── Patient: edit page ────────────────────────────────────────────────────────

@sharing_bp.route('/izmena/<token>', methods=['GET', 'POST'])
def patient_edit(token):
    share = ShareToken.query.filter_by(token=token).first()
    if not share or not share.active:
        return render_template('share_inactive.html')

    report = share.report
    data = json.loads(report.content_json) if report.content_json else {}
    sections = _parse_sections(data.get('extra_sections'))
    page2_sections = _parse_sections(data.get('page2_sections'))
    datum = data.get('datum', '')
    datum_page2 = data.get('datum_page2', '')

    if request.method == 'POST':
        try:
            submitted_sections = json.loads(request.form.get('sections_json', '[]'))
        except (ValueError, TypeError):
            submitted_sections = sections

        try:
            submitted_page2 = json.loads(request.form.get('page2_sections_json', '[]'))
        except (ValueError, TypeError):
            submitted_page2 = page2_sections

        pending = {
            'datum': request.form.get('datum', datum),
            'datum_page2': request.form.get('datum_page2', datum_page2),
            'sections': submitted_sections,
            'page2_sections': submitted_page2,
        }
        share.pending_json = json.dumps(pending, ensure_ascii=False)
        db.session.commit()
        return render_template('share_submitted.html')

    return render_template(
        'patient_edit.html',
        share=share,
        report=report,
        sections=sections,
        page2_sections=page2_sections,
        datum=datum,
        datum_page2=datum_page2,
        patient=report.patient,
        ordination_name=current_app.config.get('ORDINATION_NAME', ''),
        doctor_name=current_app.config.get('DOCTOR_NAME', ''),
    )


# ── Doctor: diff data for review modal ───────────────────────────────────────

@sharing_bp.route('/pacijenti/<int:patient_id>/izvestaji/<int:report_id>/izmene')
def diff_data(patient_id, report_id):
    report = db.get_or_404(Report, report_id)
    if report.patient_id != patient_id:
        abort(404)
    token = next((t for t in report.share_tokens if t.active and t.pending_json), None)
    if not token:
        return jsonify({'error': 'No pending changes'}), 404

    current = json.loads(report.content_json) if report.content_json else {}
    pending = json.loads(token.pending_json)

    current_sections = _parse_sections(current.get('extra_sections'))
    pending_sections = pending.get('sections', [])

    sections_diff = []
    for i, cur in enumerate(current_sections):
        pend_text = pending_sections[i]['text'] if i < len(pending_sections) else cur.get('text', '')
        sections_diff.append({
            'header': cur.get('header', ''),
            'old': cur.get('text', ''),
            'new': pend_text,
        })

    current_page2 = _parse_sections(current.get('page2_sections'))
    pending_page2 = pending.get('page2_sections', [])

    page2_diff = []
    for i, cur in enumerate(current_page2):
        pend_text = pending_page2[i]['text'] if i < len(pending_page2) else cur.get('text', '')
        page2_diff.append({
            'header': cur.get('header', ''),
            'old': cur.get('text', ''),
            'new': pend_text,
        })

    return jsonify({
        'datum_old': current.get('datum', ''),
        'datum_new': pending.get('datum', current.get('datum', '')),
        'sections': sections_diff,
        'datum_page2_old': current.get('datum_page2', ''),
        'datum_page2_new': pending.get('datum_page2', current.get('datum_page2', '')),
        'page2_sections': page2_diff,
    })
