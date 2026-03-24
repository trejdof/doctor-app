'use strict';

/**
 * Show a small toast notification at the bottom of the screen.
 */
function showToast(message, duration = 2200) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  document.body.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('toast--visible'));
  setTimeout(() => {
    toast.classList.remove('toast--visible');
    toast.addEventListener('transitionend', () => toast.remove(), { once: true });
  }, duration);
}

/**
 * Parse date of birth from a 13-digit Serbian JMBG.
 * Format: DDMMYYY RRBBK  (positions 0-1=day, 2-3=month, 4-6=year last 3 digits)
 * Year logic: YYY >= 100 → 1900s (e.g. 975 → 1975), YYY < 100 → 2000s (e.g. 025 → 2025)
 * Returns ISO date string "YYYY-MM-DD" or null if invalid.
 */
function parseDobFromJmbg(jmbg) {
  if (!jmbg || jmbg.length < 7 || !/^\d+$/.test(jmbg)) return null;
  const day   = parseInt(jmbg.substring(0, 2), 10);
  const month = parseInt(jmbg.substring(2, 4), 10);
  const yyy   = parseInt(jmbg.substring(4, 7), 10);
  const year  = yyy >= 100 ? 1000 + yyy : 2000 + yyy;
  if (day < 1 || day > 31 || month < 1 || month > 12) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// Check backup status on every page load and highlight button if stale
(async () => {
  const btn = document.getElementById('btn-backup');
  if (!btn) return;

  try {
    const res = await fetch('/backup/status');
    if (!res.ok) return;
    const data = await res.json();

    if (data.stale) {
      btn.classList.add('stale');
      const msg = data.days_since === null
        ? 'Backup nikad nije preuzet!'
        : `Poslednji backup preuzet pre ${data.days_since} dana`;
      btn.title = msg;
    } else {
      btn.title = `Poslednji backup preuzet pre ${data.days_since} dan${data.days_since === 1 ? 'a' : 'a'}`;
    }
  } catch {
    // Non-critical — silent fail
  }
})();
