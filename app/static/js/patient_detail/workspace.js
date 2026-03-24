import { autoResize, debounce, today, replaceId } from './utils.js';
import { loadSections, loadPage2Sections, hideAndClearPage2,
         page2Area, sectionsContainer, sectionsInput } from './sections.js';

const workspace      = document.getElementById('report-workspace');
const reportForm     = document.getElementById('report-form');
const previewFrame   = document.getElementById('report-preview');

if (!workspace || !reportForm) throw new Error('Workspace not found — skipping init.');

const NEW_URL       = reportForm.dataset.newUrl;
const EDIT_URL_TPL  = reportForm.dataset.editUrlTpl;
const PREVIEW_URL   = reportForm.dataset.previewUrl;
const DATA_URL_TPL  = reportForm.dataset.dataUrlTpl;
const PAGES_URL     = reportForm.dataset.pagesUrl;

const datumField     = document.getElementById('datum');
const datumPage2Field = document.getElementById('datum_page2');
const kopirajSelect  = document.getElementById('kopiraj-select');
const workspaceTitle = document.getElementById('workspace-title');
const btnNovi          = document.getElementById('btn-novi-izvestaj');
const btnClose         = document.getElementById('btn-close-workspace');
const btnCancel        = document.getElementById('btn-cancel-report');
const btnTogglePreview = document.getElementById('btn-toggle-preview');
const workspaceBody    = workspace.querySelector('.workspace-body');
const submitBtn      = document.getElementById('btn-submit-report');
const pageCountBadge = document.getElementById('page-count-badge');
const submitError    = document.getElementById('submit-error');

// ── Preview ───────────────────────────────────────────────────────────────────

function autoResizeFrame() {
  try {
    const doc = previewFrame.contentDocument || previewFrame.contentWindow?.document;
    if (doc && doc.body) previewFrame.style.height = doc.body.scrollHeight + 'px';
  } catch (_) {}
}

previewFrame.addEventListener('load', autoResizeFrame);

function isPreviewVisible() {
  return !workspaceBody.classList.contains('workspace-body--preview-hidden');
}

function setPreviewVisible(visible) {
  workspaceBody.classList.toggle('workspace-body--preview-hidden', !visible);
  if (btnTogglePreview) {
    btnTogglePreview.textContent = visible ? 'Sakrij pregled' : 'Prikaži pregled';
  }
  if (visible) updatePreview();
}

// Hidden by default
workspaceBody.classList.add('workspace-body--preview-hidden');

btnTogglePreview?.addEventListener('click', () => setPreviewVisible(!isPreviewVisible()));

export const updatePreview = debounce(async () => {
  if (workspace.hidden || !isPreviewVisible()) return;
  try {
    const res = await fetch(PREVIEW_URL, { method: 'POST', body: new FormData(reportForm) });
    if (res.ok) previewFrame.srcdoc = await res.text();
  } catch (err) {
    console.error('Preview fetch failed:', err);
  }
}, 300);

reportForm.querySelectorAll('input, textarea, select').forEach(el => {
  el.addEventListener('input', updatePreview);
});

// ── Page count ────────────────────────────────────────────────────────────────

export function setPageBadge(type, text) {
  if (!pageCountBadge) return;
  pageCountBadge.hidden = false;
  pageCountBadge.className = `page-count-badge page-count-badge--${type}`;
  pageCountBadge.textContent = text;
  workspace.classList.toggle('report-workspace--overflow', type === 'error');
}

export function clearPageBadge() {
  if (pageCountBadge) pageCountBadge.hidden = true;
  workspace.classList.remove('report-workspace--overflow');
}

export function showSubmitError(msg) {
  if (!submitError) return;
  submitError.textContent = msg;
  submitError.hidden = false;
}

export function clearSubmitError() {
  if (submitError) { submitError.hidden = true; submitError.textContent = ''; }
}

const checkPages = debounce(async () => {
  if (workspace.hidden) return;
  try {
    const res  = await fetch(PAGES_URL, { method: 'POST', body: new FormData(reportForm) });
    const data = await res.json();

    const p1over = data.page1 > 1;
    const p2over = data.page2 !== null && data.page2 !== undefined && data.page2 > 1;

    if (p1over || p2over) {
      let msg = 'Previše teksta! ';
      if (p1over && p2over) msg += 'Strana 1 i Strana 2 su prepune.';
      else if (p1over)      msg += `Strana 1 je prepuna (${data.page1} strane).`;
      else                  msg += `Strana 2 je prepuna (${data.page2} strane).`;
      setPageBadge('error', msg);
      submitBtn.disabled = true;
    } else {
      const label = data.page2 !== null && data.page2 !== undefined ? '2 strane' : '1 strana';
      setPageBadge('ok', label);
      submitBtn.disabled = false;
      clearSubmitError();
    }
  } catch { /* non-critical */ }
}, 1500);

reportForm.querySelectorAll('input, textarea').forEach(el => {
  el.addEventListener('input', checkPages);
});

// ── AJAX form submission ──────────────────────────────────────────────────────

reportForm.addEventListener('submit', async e => {
  e.preventDefault();
  submitBtn.disabled = true;
  submitBtn.textContent = 'Čuvanje...';
  try {
    const res  = await fetch(reportForm.action, {
      method: 'POST',
      body: new FormData(reportForm),
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    const data = await res.json();
    if (data.ok) {
      window.location.href = data.redirect;
    } else {
      showSubmitError(data.error);
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sačuvaj i generiši PDF';
    }
  } catch {
    showSubmitError('Greška pri čuvanju. Pokušajte ponovo.');
    submitBtn.disabled = false;
    submitBtn.textContent = 'Sačuvaj i generiši PDF';
  }
});

// ── Form helpers ──────────────────────────────────────────────────────────────

function fillFormFields(data) {
  Object.entries(data).forEach(([key, value]) => {
    if (key === 'extra_sections' || key === 'page2_sections') return;
    const el = reportForm.querySelector(`[name="${key}"]`);
    if (el) {
      el.value = value ?? '';
      if (el.tagName === 'TEXTAREA') autoResize(el);
    }
  });
  loadSections(data.extra_sections || '[]');
  loadPage2Sections(data.page2_sections || '[]');
}

// ── Open / close ──────────────────────────────────────────────────────────────

export function openWorkspace(title) {
  workspaceTitle.textContent = title;
  workspace.hidden = false;
  reportForm.querySelectorAll('textarea').forEach(autoResize);
  workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
  clearPageBadge();
  clearSubmitError();
  updatePreview();
  checkPages();
}

export function closeWorkspace() {
  workspace.hidden = true;
  reportForm.reset();
  reportForm.action = NEW_URL;
  if (datumField) datumField.value = today();
  if (datumPage2Field) datumPage2Field.value = '';
  if (kopirajSelect) kopirajSelect.value = '';
  if (sectionsContainer) sectionsContainer.innerHTML = '';
  if (sectionsInput) sectionsInput.value = '[]';
  hideAndClearPage2();
  clearPageBadge();
  clearSubmitError();
  previewFrame.srcdoc = '';
  setPreviewVisible(false);
}

if (datumField) datumField.value = today();

btnNovi?.addEventListener('click', () => {
  reportForm.action = NEW_URL;
  openWorkspace('Novi izveštaj');
});

btnClose?.addEventListener('click',  closeWorkspace);
btnCancel?.addEventListener('click', closeWorkspace);

// ── Edit existing report ──────────────────────────────────────────────────────

document.querySelectorAll('.btn-edit-report').forEach(btn => {
  btn.addEventListener('click', async () => {
    const rid = btn.dataset.reportId;
    try {
      const res  = await fetch(replaceId(DATA_URL_TPL, rid));
      const data = await res.json();
      reportForm.action = replaceId(EDIT_URL_TPL, rid);
      reportForm.reset();
      if (datumField) datumField.value = today();
      fillFormFields(data);
      if (kopirajSelect) kopirajSelect.value = '';
      openWorkspace('Uredi izveštaj');
    } catch (err) {
      console.error('Failed to load report data:', err);
    }
  });
});

// ── Kopiraj iz starog ─────────────────────────────────────────────────────────

kopirajSelect?.addEventListener('change', async () => {
  const rid = kopirajSelect.value;
  if (!rid) return;
  try {
    const res  = await fetch(replaceId(DATA_URL_TPL, rid));
    const data = await res.json();
    reportForm.action = NEW_URL;
    fillFormFields(data);
    if (datumField) datumField.value = today();
    updatePreview();
  } catch (err) {
    console.error('Kopiraj failed:', err);
  }
});
