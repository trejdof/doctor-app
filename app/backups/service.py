import zipfile
from datetime import datetime
from pathlib import Path

from flask import current_app

from ..extensions import db
from ..models import AppConfig


def create_backup() -> Path:
    backup_dir = Path(current_app.config['BACKUPS_DIR'])
    timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
    backup_path = backup_dir / f'backup_{timestamp}.zip'

    with zipfile.ZipFile(backup_path, 'w', zipfile.ZIP_DEFLATED) as zf:
        # SQLite database
        db_path = Path(current_app.root_path).parent / 'instance' / 'doktor.db'
        if db_path.exists():
            zf.write(db_path, 'doktor.db')

        # All patient files
        patients_dir = Path(current_app.config['PATIENTS_DIR'])
        for f in patients_dir.rglob('*'):
            if f.is_file():
                zf.write(f, Path('patients') / f.relative_to(patients_dir))

    prune_backups()
    return backup_path


def prune_backups() -> None:
    backup_dir = Path(current_app.config['BACKUPS_DIR'])
    max_count = current_app.config['BACKUP_MAX_COUNT']
    backups = sorted(backup_dir.glob('backup_*.zip'))
    while len(backups) > max_count:
        backups.pop(0).unlink()


def get_status() -> dict:
    last_dl = AppConfig.get('last_backup_download')

    if last_dl:
        last_dl_dt = datetime.fromisoformat(last_dl)
        days_since = (datetime.utcnow() - last_dl_dt).days
    else:
        last_dl_dt = None
        days_since = None

    stale = days_since is None or days_since >= current_app.config['BACKUP_STALE_DAYS']

    return {
        'last_download': last_dl,
        'days_since': days_since,
        'stale': stale,
    }


def scheduled_backup(app) -> None:
    """Called by APScheduler — needs explicit app context."""
    with app.app_context():
        create_backup()
