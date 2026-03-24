import secrets
from datetime import datetime
from .extensions import db


class Patient(db.Model):
    __tablename__ = 'patients'

    id = db.Column(db.Integer, primary_key=True)
    folder_name = db.Column(db.String(200), unique=True, nullable=False)
    full_name = db.Column(db.String(200), nullable=False)
    date_of_birth = db.Column(db.Date, nullable=False)
    jmbg = db.Column(db.String(13))
    email = db.Column(db.String(200))
    address = db.Column(db.String(300))
    notes = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    reports = db.relationship(
        'Report',
        back_populates='patient',
        order_by='Report.created_at.desc()',
        cascade='all, delete-orphan',
    )

    def __repr__(self):
        return f'<Patient {self.full_name}>'


class Report(db.Model):
    __tablename__ = 'reports'

    id = db.Column(db.Integer, primary_key=True)
    patient_id = db.Column(db.Integer, db.ForeignKey('patients.id'), nullable=False)
    title = db.Column(db.String(300), nullable=False)
    pdf_filename = db.Column(db.String(300), nullable=False)
    content_json = db.Column(db.Text)  # stores form field values for re-editing
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    patient = db.relationship('Patient', back_populates='reports')

    share_tokens = db.relationship(
        'ShareToken',
        back_populates='report',
        order_by='ShareToken.created_at.desc()',
        cascade='all, delete-orphan',
    )

    @property
    def active_share(self):
        return next((t for t in self.share_tokens if t.active), None)

    def __repr__(self):
        return f'<Report {self.title}>'


class AppConfig(db.Model):
    __tablename__ = 'app_config'

    key = db.Column(db.String(100), primary_key=True)
    value = db.Column(db.String(500))

    @classmethod
    def get(cls, key, default=None):
        row = db.session.get(cls, key)
        return row.value if row else default

    @classmethod
    def set(cls, key, value):
        row = cls.query.get(key)
        if row:
            row.value = str(value)
        else:
            db.session.add(cls(key=key, value=str(value)))
        db.session.commit()


class Snippet(db.Model):
    __tablename__ = 'snippets'

    id    = db.Column(db.Integer, primary_key=True)
    field = db.Column(db.String(50), nullable=False, index=True)   # e.g. "anamneza"
    label = db.Column(db.String(200), nullable=False)
    text  = db.Column(db.Text, nullable=False)


class ShareToken(db.Model):
    __tablename__ = 'share_tokens'

    id         = db.Column(db.Integer, primary_key=True)
    token      = db.Column(db.String(64), unique=True, nullable=False)
    report_id  = db.Column(db.Integer, db.ForeignKey('reports.id'), nullable=False)
    active     = db.Column(db.Boolean, default=True, nullable=False)
    pending_json = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    report = db.relationship('Report', back_populates='share_tokens')
