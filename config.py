import os
from pathlib import Path
from dotenv import load_dotenv
from werkzeug.security import generate_password_hash

load_dotenv()

BASE_DIR = Path(__file__).parent

_raw_password = os.environ.get('APP_PASSWORD', '')


class Config:
    SECRET_KEY = os.environ.get('SECRET_KEY', 'doktor-dev-key-change-in-production')

    # Auth
    APP_PASSWORD_HASH = generate_password_hash(_raw_password) if _raw_password else ''

    # Session cookie hardening
    SESSION_COOKIE_HTTPONLY  = True
    SESSION_COOKIE_SAMESITE  = 'Lax'
    PERMANENT_SESSION_LIFETIME = 60 * 60 * 12  # 12 hours

    # Database
    SQLALCHEMY_DATABASE_URI = f"sqlite:///{BASE_DIR / 'instance' / 'doktor.db'}"
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # Filesystem
    DATA_DIR = BASE_DIR / 'data'
    PATIENTS_DIR = DATA_DIR / 'patients'
    BACKUPS_DIR = DATA_DIR / 'backups'

    # Backup policy
    BACKUP_MAX_COUNT = 15
    BACKUP_STALE_DAYS = 15

    # Doctor / ordination info (used in report header)
    ORDINATION_NAME = os.environ.get('ORDINATION_NAME', 'Ime ordinacije, Grad')
    DOCTOR_NAME = os.environ.get('DOCTOR_NAME', 'Dr. Ime Prezime')
    DOCTOR_ADDRESS = os.environ.get('DOCTOR_ADDRESS', 'Adresa ordinacije')
    DOCTOR_PHONE = os.environ.get('DOCTOR_PHONE', '')

    # Mail (Phase 4)
    MAIL_SERVER = 'smtp.gmail.com'
    MAIL_PORT = 587
    MAIL_USE_TLS = True
    MAIL_USERNAME = os.environ.get('MAIL_USERNAME', '')
    MAIL_PASSWORD = os.environ.get('MAIL_PASSWORD', '')
