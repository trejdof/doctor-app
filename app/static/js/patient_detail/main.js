// Entry point for patient_detail page.
// type="module" — deferred by default, DOM is ready when this runs.

import './info_edit.js';
import './sharing.js';

// Workspace and sections only exist on the patient detail page (not on the
// sharing/patient-edit page), so guard before importing.
const workspace  = document.getElementById('report-workspace');
const reportForm = document.getElementById('report-form');

if (workspace && reportForm) {
  // sections.js wires up add/remove buttons and exports load helpers.
  // workspace.js imports those helpers and sets up the full workspace.
  // Importing workspace.js is sufficient — it transitively imports sections.js.
  const { updatePreview } = await import('./workspace.js');

  // Wire up the "remove page 2" button here so it can call updatePreview
  // without creating a circular dependency between sections and workspace.
  const btnRemovePage2 = document.getElementById('btn-remove-page2');
  const { hideAndClearPage2 } = await import('./sections.js');
  btnRemovePage2?.addEventListener('click', () => {
    hideAndClearPage2();
    updatePreview();
  });

  // Auto-resize all textareas on load.
  const { autoResize } = await import('./utils.js');
  document.querySelectorAll('textarea').forEach(ta => {
    ta.addEventListener('input', () => autoResize(ta));
  });
}
