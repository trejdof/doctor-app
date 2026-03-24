import os
from pathlib import Path
from flask import Flask, redirect, request, session, url_for
from config import Config
from .extensions import db

# Endpoints that don't require a logged-in session.
# The patient-facing sharing page (/izmena/<token>) must stay public.
_PUBLIC_ENDPOINTS = {'auth.login', 'auth.logout', 'static', 'sharing.patient_edit'}


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    # Ensure required directories exist
    Path(app.config['PATIENTS_DIR']).mkdir(parents=True, exist_ok=True)
    Path(app.config['BACKUPS_DIR']).mkdir(parents=True, exist_ok=True)
    Path(app.root_path).parent.joinpath('instance').mkdir(exist_ok=True)

    # Init extensions
    db.init_app(app)

    # Register blueprints
    from .auth.routes import auth_bp
    from .patients.routes import patients_bp
    from .reports.routes import reports_bp
    from .backups.routes import backups_bp
    from .sharing.routes import sharing_bp
    app.register_blueprint(auth_bp)
    app.register_blueprint(patients_bp)
    app.register_blueprint(reports_bp)
    app.register_blueprint(backups_bp)
    app.register_blueprint(sharing_bp)

    # ── Auth gate ─────────────────────────────────────────────────────────────
    @app.before_request
    def require_login():
        # Only enforce when a password is actually configured
        if not app.config.get('APP_PASSWORD_HASH'):
            return
        if request.endpoint in _PUBLIC_ENDPOINTS:
            return
        if not session.get('authenticated'):
            # AJAX / fetch calls get 401; browser navigations get redirect
            if request.headers.get('X-Requested-With') == 'XMLHttpRequest' \
                    or request.accept_mimetypes.best == 'application/json':
                from flask import jsonify
                return jsonify({'error': 'Unauthorized'}), 401
            return redirect(url_for('auth.login', next=request.path))

    # Create DB tables
    with app.app_context():
        db.create_all()

    # Start scheduler — skip in Werkzeug reloader parent process to avoid double-start
    if not app.debug or os.environ.get('WERKZEUG_RUN_MAIN') == 'true':
        _start_scheduler(app)

    return app


def _start_scheduler(app):
    from apscheduler.schedulers.background import BackgroundScheduler
    from .backups.service import scheduled_backup

    scheduler = BackgroundScheduler(daemon=True)
    scheduler.add_job(
        scheduled_backup,
        args=[app],
        trigger='cron',
        hour=2,
        minute=0,
        id='daily_backup',
    )
    scheduler.start()
