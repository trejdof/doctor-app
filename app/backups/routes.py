from datetime import datetime

from flask import Blueprint, jsonify, send_file

from ..models import AppConfig
from . import service

backups_bp = Blueprint('backups', __name__)


@backups_bp.route('/backup/preuzmi')
def download_backup():
    backup_path = service.create_backup()
    AppConfig.set('last_backup_download', datetime.utcnow().isoformat())
    return send_file(
        str(backup_path),
        mimetype='application/zip',
        as_attachment=True,
        download_name=backup_path.name,
    )


@backups_bp.route('/backup/status')
def backup_status():
    return jsonify(service.get_status())
