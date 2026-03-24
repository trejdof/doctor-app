import time
from collections import defaultdict
from threading import Lock

from flask import (Blueprint, current_app, redirect, render_template,
                   request, session, url_for)
from werkzeug.security import check_password_hash

auth_bp = Blueprint('auth', __name__)

# ── Brute-force tracking (in-memory, per IP) ─────────────────────────────────
_lock          = Lock()
_fail_counts   = defaultdict(int)
_lockout_until = defaultdict(float)

MAX_ATTEMPTS  = 5
LOCKOUT_SECS  = 15 * 60   # 15 minutes


def _ip():
    return request.headers.get('X-Forwarded-For', request.remote_addr).split(',')[0].strip()


def _is_locked(ip):
    return time.time() < _lockout_until[ip]


def _record_failure(ip):
    with _lock:
        _fail_counts[ip] += 1
        if _fail_counts[ip] >= MAX_ATTEMPTS:
            _lockout_until[ip] = time.time() + LOCKOUT_SECS
            _fail_counts[ip]   = 0


def _clear_failures(ip):
    with _lock:
        _fail_counts.pop(ip, None)
        _lockout_until.pop(ip, None)


# ── Routes ────────────────────────────────────────────────────────────────────

@auth_bp.route('/login', methods=['GET', 'POST'])
def login():
    if session.get('authenticated'):
        return redirect(url_for('patients.list_patients'))

    error = None

    if request.method == 'POST':
        ip = _ip()

        if _is_locked(ip):
            remaining = int((_lockout_until[ip] - time.time()) / 60) + 1
            error = f'Previše neuspelih pokušaja. Pokušajte ponovo za {remaining} min.'
        else:
            password   = request.form.get('password', '')
            pw_hash    = current_app.config.get('APP_PASSWORD_HASH', '')

            if pw_hash and check_password_hash(pw_hash, password):
                _clear_failures(ip)
                session.clear()
                session['authenticated'] = True
                session.permanent = True
                return redirect(request.args.get('next') or url_for('patients.list_patients'))
            else:
                _record_failure(ip)
                error = 'Pogrešna lozinka.'

    return render_template('login.html', error=error)


@auth_bp.route('/logout', methods=['POST'])
def logout():
    session.clear()
    return redirect(url_for('auth.login'))
