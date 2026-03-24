'use strict';

document.addEventListener('DOMContentLoaded', () => {

  // ── Auto-expand textareas ────────────────────────────────────────────────────
  function autoResize(el) {
    const saved = window.scrollY;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
    window.scrollTo(0, saved);
  }

  document.querySelectorAll('textarea').forEach(ta => {
    ta.addEventListener('input', () => autoResize(ta));
  });

  // ── Dynamic sections ─────────────────────────────────────────────────────────

  const sectionsContainer  = document.getElementById('extra-sections-container');
  const sectionsInput      = document.getElementById('extra_sections');
  const btnAddSection      = document.getElementById('btn-add-section');

  const page2Area          = document.getElementById('page2-area');
  const page2Container     = document.getElementById('page2-sections-container');
  const page2Input         = document.getElementById('page2_sections');
  const btnAddPage2        = document.getElementById('btn-add-page2');
  const btnRemovePage2     = document.getElementById('btn-remove-page2');
  const btnAddSectionP2    = document.getElementById('btn-add-section-p2');

  function makeSyncInput(container, hiddenInput) {
    return function() {
      if (!hiddenInput) return;
      const sections = [...container.querySelectorAll('.extra-section')].map(row => ({
        header: row.querySelector('.section-header-input').value,
        text:   row.querySelector('.section-text-input').value,
      }));
      hiddenInput.value = JSON.stringify(sections);
      hiddenInput.dispatchEvent(new Event('input'));
    };
  }

  const syncSectionsInput = makeSyncInput(sectionsContainer, sectionsInput);
  const syncPage2Input    = makeSyncInput(page2Container,    page2Input);

  function makeAddSection(container, syncFn) {
    return function(header = '', text = '', focus = false) {
      if (!container) return;
      const row = document.createElement('div');
      row.className = 'extra-section';

      const headerInput = document.createElement('input');
      headerInput.type = 'text';
      headerInput.className = 'form-input section-header-input';
      headerInput.placeholder = 'Naziv sekcije (npr. DG, STATUS LOKALIS...)';
      headerInput.value = header;
      headerInput.addEventListener('input', syncFn);

      const textInput = document.createElement('textarea');
      textInput.className = 'form-input form-textarea section-text-input';
      textInput.placeholder = 'Tekst sekcije...';
      textInput.value = text;
      textInput.addEventListener('input', () => { autoResize(textInput); syncFn(); });

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn-remove-section';
      removeBtn.title = 'Ukloni sekciju';
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', () => { row.remove(); syncFn(); });

      row.appendChild(removeBtn);
      row.appendChild(headerInput);
      row.appendChild(textInput);
      container.appendChild(row);

      if (focus) headerInput.focus();
      autoResize(textInput);
      syncFn();
    };
  }

  const addSection     = makeAddSection(sectionsContainer, syncSectionsInput);
  const addPage2Section = makeAddSection(page2Container,   syncPage2Input);

  btnAddSection?.addEventListener('click',  () => addSection('', '', true));
  btnAddSectionP2?.addEventListener('click', () => addPage2Section('', '', true));

  function loadSections(data) {
    sectionsContainer.innerHTML = '';
    try {
      const sections = Array.isArray(data) ? data : JSON.parse(data || '[]');
      sections.forEach(s => addSection(s.header || '', s.text || ''));
    } catch (_) {}
  }

  const datumPage2Field = document.getElementById('datum_page2');

  function showPage2Area() {
    page2Area.hidden   = false;
    btnAddPage2.hidden = true;
    if (datumPage2Field && !datumPage2Field.value) datumPage2Field.value = today();
  }

  function hideAndClearPage2() {
    page2Container.innerHTML = '';
    if (page2Input) page2Input.value = '[]';
    if (datumPage2Field) datumPage2Field.value = '';
    page2Area.hidden   = true;
    btnAddPage2.hidden = false;
    if (page2Input) page2Input.dispatchEvent(new Event('input'));
  }

  function loadPage2Sections(data) {
    if (!page2Container) return;
    page2Container.innerHTML = '';
    let sections = [];
    try {
      sections = Array.isArray(data) ? data : JSON.parse(data || '[]');
    } catch (_) {
      sections = [];
    }
    if (sections.length > 0) {
      showPage2Area();
      sections.forEach(s => addPage2Section(s.header || '', s.text || ''));
    } else {
      hideAndClearPage2();
    }
  }

  btnAddPage2?.addEventListener('click', () => {
    showPage2Area();
    addPage2Section('DG', 'idem', true);
  });

  btnRemovePage2?.addEventListener('click', () => {
    hideAndClearPage2();
    updatePreview();
  });

  // ── Edit patient info toggle ─────────────────────────────────────────────────
  const infoDisplay   = document.getElementById('info-display');
  const infoEdit      = document.getElementById('info-edit');
  const btnEditToggle = document.getElementById('btn-edit-toggle');
  const btnEditCancel = document.getElementById('btn-edit-cancel');

  if (btnEditToggle && infoEdit && infoDisplay) {
    btnEditToggle.addEventListener('click', () => {
      infoDisplay.hidden   = true;
      infoEdit.hidden      = false;
      btnEditToggle.hidden = true;
      infoEdit.querySelector('input')?.focus();
    });

    btnEditCancel?.addEventListener('click', () => {
      infoEdit.hidden      = true;
      infoDisplay.hidden   = false;
      btnEditToggle.hidden = false;
    });
  }

  // ── JMBG → auto-fill date of birth (edit form) ──────────────────────────────
  const editJmbg    = document.getElementById('edit_jmbg');
  const editDob     = document.getElementById('edit_date_of_birth');
  const editDobHint = document.getElementById('edit-dob-hint');

  editJmbg?.addEventListener('input', () => {
    const dob = parseDobFromJmbg(editJmbg.value);
    if (dob) {
      editDob.value = dob;
      if (editDobHint) editDobHint.textContent = 'Automatski popunjeno iz JMBG';
    } else if (editJmbg.value.length === 0) {
      if (editDobHint) editDobHint.textContent = '';
    }
  });

  // ── Report workspace ─────────────────────────────────────────────────────────
  const workspace    = document.getElementById('report-workspace');
  const reportForm   = document.getElementById('report-form');
  const previewFrame = document.getElementById('report-preview');

  if (!workspace || !reportForm) return;

  const NEW_URL        = reportForm.dataset.newUrl;
  const EDIT_URL_TPL   = reportForm.dataset.editUrlTpl;   // .../izvestaji/0/uredi
  const PREVIEW_URL    = reportForm.dataset.previewUrl;
  const DATA_URL_TPL   = reportForm.dataset.dataUrlTpl;   // .../izvestaji/0/podaci
  const PAGES_URL      = reportForm.dataset.pagesUrl;

  const datumField     = document.getElementById('datum');
  const kopirajSelect  = document.getElementById('kopiraj-select');
  const workspaceTitle = document.getElementById('workspace-title');
  const btnNovi        = document.getElementById('btn-novi-izvestaj');
  const btnClose       = document.getElementById('btn-close-workspace');
  const btnCancel      = document.getElementById('btn-cancel-report');
  const submitBtn       = document.getElementById('btn-submit-report');
  const pageCountBadge  = document.getElementById('page-count-badge');
  const submitError     = document.getElementById('submit-error');

  // ── Helpers ─────────────────────────────────────────────────────────────────

  const debounce = (fn, ms) => {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  };

  function today() {
    return new Date().toISOString().split('T')[0];
  }

  function replaceId(tpl, id) {
    // Replace the /0/ placeholder in the URL template with the real ID
    return tpl.replace(/\/0\//, `/${id}/`);
  }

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

  // ── Live preview ─────────────────────────────────────────────────────────────

  function autoResizeFrame() {
    try {
      const doc = previewFrame.contentDocument || previewFrame.contentWindow?.document;
      if (doc && doc.body) {
        previewFrame.style.height = doc.body.scrollHeight + 'px';
      }
    } catch (_) {}
  }

  previewFrame.addEventListener('load', autoResizeFrame);

  const updatePreview = debounce(async () => {
    if (workspace.hidden) return;
    try {
      const res = await fetch(PREVIEW_URL, {
        method: 'POST',
        body: new FormData(reportForm),
      });
      if (res.ok) previewFrame.srcdoc = await res.text();
    } catch (err) {
      console.error('Preview fetch failed:', err);
    }
  }, 300);

  reportForm.querySelectorAll('input, textarea, select').forEach(el => {
    el.addEventListener('input', updatePreview);
  });

  // ── Page count feedback ───────────────────────────────────────────────────────
  function setPageBadge(type, text) {
    if (!pageCountBadge) return;
    pageCountBadge.hidden = false;
    pageCountBadge.className = `page-count-badge page-count-badge--${type}`;
    pageCountBadge.textContent = text;
    workspace.classList.toggle('report-workspace--overflow', type === 'error');
  }

  function clearPageBadge() {
    if (pageCountBadge) pageCountBadge.hidden = true;
    workspace.classList.remove('report-workspace--overflow');
  }

  function showSubmitError(msg) {
    if (!submitError) return;
    submitError.textContent = msg;
    submitError.hidden = false;
  }

  function clearSubmitError() {
    if (submitError) { submitError.hidden = true; submitError.textContent = ''; }
  }

  const checkPages = debounce(async () => {
    if (workspace.hidden) return;
    try {
      const res  = await fetch(PAGES_URL, { method: 'POST', body: new FormData(reportForm) });
      const data = await res.json();
      const maxPages = page2Area && !page2Area.hidden ? 2 : 1;
      const pages    = data.pages || 1;
      if (pages > maxPages) {
        const maxLabel = maxPages === 1 ? 'jednu stranu' : 'dve strane';
        setPageBadge('error', `Previše teksta! Skratite sadržaj (${pages} ${pages === 1 ? 'strana' : 'strane'} — max ${maxPages})`);
        submitBtn.disabled = true;
      } else {
        setPageBadge('ok', pages === 1 ? '1 strana' : `${pages} strane`);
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

  // ── Sharing ──────────────────────────────────────────────────────────────────

  let reviewPatientId = null;
  let reviewReportId  = null;

  // Copy share link button (always visible when share is active)
  document.querySelectorAll('.btn-copy-share').forEach(btn => {
    btn.addEventListener('click', () => {
      const url = btn.dataset.url;
      navigator.clipboard.writeText(url)
        .then(() => showToast('Link kopiran!'))
        .catch(() => showToast('Kopiranje nije uspelo'));
    });
  });

  // Share button → create token → show copyable link in a simple alert-style modal
  document.querySelectorAll('.btn-share, .btn-close-share').forEach(btn => {
    btn.addEventListener('click', async () => {
      const pid = btn.dataset.patientId;
      const rid = btn.dataset.reportId;
      const isClose = btn.classList.contains('btn-close-share');
      const endpoint = isClose
        ? `/pacijenti/${pid}/izvestaji/${rid}/zatvori-deljenje`
        : `/pacijenti/${pid}/izvestaji/${rid}/podeli`;

      const res  = await fetch(endpoint, { method: 'POST' });
      const data = await res.json();
      if (!data.ok) return;

      if (isClose) {
        window.location.reload();
      } else {
        // Show link
        showShareLink(data.url);
      }
    });
  });

  function showShareLink(url) {
    const modal = document.createElement('dialog');
    modal.className = 'modal';
    modal.innerHTML = `
      <div class="modal__header">
        <h2>Link za izmenu</h2>
        <button class="modal__close">&times;</button>
      </div>
      <div style="padding: 20px 24px 24px;">
        <p style="font-size:14px; color:var(--color-text-muted); margin-bottom:12px;">
          Pošaljite ovaj link pacijentu. Link ostaje aktivan dok ga ne zatvorite.
        </p>
        <div class="share-link-box">
          <input class="share-link-input" value="${url}" readonly>
          <button class="btn btn--primary" id="btn-copy-link">Kopiraj</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.showModal();
    modal.querySelector('.modal__close').addEventListener('click', () => {
      modal.close();
      modal.remove();
      window.location.reload();
    });
    modal.querySelector('#btn-copy-link').addEventListener('click', () => {
      const input = modal.querySelector('.share-link-input');
      input.select();
      input.setSelectionRange(0, 99999);
      try {
        document.execCommand('copy');
        modal.querySelector('#btn-copy-link').textContent = 'Kopirano!';
      } catch (_) {
        modal.querySelector('#btn-copy-link').textContent = 'Selektovano — Ctrl+C';
      }
    });
  }

  // Review changes
  const reviewModal    = document.getElementById('review-modal');
  const reviewBody     = document.getElementById('review-modal-body');
  const btnApprove     = document.getElementById('btn-approve-changes');
  const btnReject      = document.getElementById('btn-reject-changes');
  const reviewClose    = document.getElementById('review-modal-close');

  document.querySelectorAll('.btn-review-changes').forEach(btn => {
    btn.addEventListener('click', async () => {
      reviewPatientId = btn.dataset.patientId;
      reviewReportId  = btn.dataset.reportId;

      const res  = await fetch(`/pacijenti/${reviewPatientId}/izvestaji/${reviewReportId}/izmene`);
      const data = await res.json();
      renderDiff(data);
      reviewModal.showModal();
    });
  });

  function renderDiffSections(sections, container) {
    sections.forEach(s => {
      const sec = document.createElement('div');
      sec.className = 'diff-section';
      const lbl = document.createElement('div');
      lbl.className = 'diff-label';
      lbl.textContent = s.header;
      sec.appendChild(lbl);
      if (s.old !== s.new) {
        const row = document.createElement('div');
        row.className = 'diff-row';
        row.innerHTML = `<div class="diff-old">${s.old}</div><div class="diff-new">${s.new}</div>`;
        sec.appendChild(row);
      } else {
        const unchanged = document.createElement('div');
        unchanged.className = 'diff-unchanged';
        unchanged.textContent = s.old;
        sec.appendChild(unchanged);
      }
      container.appendChild(sec);
    });
  }

  function renderDiff(data) {
    reviewBody.innerHTML = '';

    // Datum
    const datumSection = document.createElement('div');
    datumSection.className = 'diff-section';
    const datumLabel = document.createElement('div');
    datumLabel.className = 'diff-label';
    datumLabel.textContent = 'Datum';
    datumSection.appendChild(datumLabel);
    if (data.datum_old !== data.datum_new) {
      const row = document.createElement('div');
      row.className = 'diff-row';
      row.innerHTML = `<div class="diff-old">${data.datum_old}</div><div class="diff-new">${data.datum_new}</div>`;
      datumSection.appendChild(row);
    } else {
      const unchanged = document.createElement('div');
      unchanged.className = 'diff-unchanged';
      unchanged.textContent = data.datum_old;
      datumSection.appendChild(unchanged);
    }
    reviewBody.appendChild(datumSection);

    // Page 1 sections
    renderDiffSections(data.sections || [], reviewBody);

    // Page 2 sections (if any)
    if (data.page2_sections && data.page2_sections.length > 0) {
      const divider = document.createElement('div');
      divider.style.cssText = 'margin: 16px 0 12px; padding: 8px 12px; background: #F4F6FA; border: 2px solid #C5CEDE; border-radius: 8px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #6B7A99;';
      divider.textContent = 'Strana 2';
      reviewBody.appendChild(divider);

      // Datum page 2
      if (data.datum_page2_old !== undefined) {
        const d2sec = document.createElement('div');
        d2sec.className = 'diff-section';
        const d2lbl = document.createElement('div');
        d2lbl.className = 'diff-label';
        d2lbl.textContent = 'Datum (strana 2)';
        d2sec.appendChild(d2lbl);
        if (data.datum_page2_old !== data.datum_page2_new) {
          const row = document.createElement('div');
          row.className = 'diff-row';
          row.innerHTML = `<div class="diff-old">${data.datum_page2_old}</div><div class="diff-new">${data.datum_page2_new}</div>`;
          d2sec.appendChild(row);
        } else {
          const unchanged = document.createElement('div');
          unchanged.className = 'diff-unchanged';
          unchanged.textContent = data.datum_page2_old;
          d2sec.appendChild(unchanged);
        }
        reviewBody.appendChild(d2sec);
      }

      renderDiffSections(data.page2_sections, reviewBody);
    }
  }

  reviewClose?.addEventListener('click', () => reviewModal.close());

  btnApprove?.addEventListener('click', async () => {
    const res  = await fetch(`/pacijenti/${reviewPatientId}/izvestaji/${reviewReportId}/prihvati`, { method: 'POST' });
    const data = await res.json();
    if (data.ok) { reviewModal.close(); window.location.reload(); }
  });

  btnReject?.addEventListener('click', async () => {
    const res  = await fetch(`/pacijenti/${reviewPatientId}/izvestaji/${reviewReportId}/odbij`, { method: 'POST' });
    const data = await res.json();
    if (data.ok) { reviewModal.close(); window.location.reload(); }
  });

  // ── Open / close ─────────────────────────────────────────────────────────────

  function openWorkspace(title) {
    workspaceTitle.textContent = title;
    workspace.hidden = false;
    reportForm.querySelectorAll('textarea').forEach(autoResize);
    workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
    clearPageBadge();
    clearSubmitError();
    updatePreview();
    checkPages();
  }

  function closeWorkspace() {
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
  }

  // Set today's date when the page loads (form is hidden, but the field needs a default)
  if (datumField) datumField.value = today();

  btnNovi?.addEventListener('click', () => {
    reportForm.action = NEW_URL;
    openWorkspace('Novi izveštaj');
  });

  btnClose?.addEventListener('click', closeWorkspace);
  btnCancel?.addEventListener('click', closeWorkspace);

  // ── Edit existing report ─────────────────────────────────────────────────────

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

  // ── Kopiraj iz starog ────────────────────────────────────────────────────────

  kopirajSelect?.addEventListener('change', async () => {
    const rid = kopirajSelect.value;
    if (!rid) return;

    try {
      const res  = await fetch(replaceId(DATA_URL_TPL, rid));
      const data = await res.json();

      // Stay in "new report" mode — copy fields but keep today's date
      reportForm.action = NEW_URL;
      fillFormFields(data);
      if (datumField) datumField.value = today(); // always use today for copies

      updatePreview();
    } catch (err) {
      console.error('Kopiraj failed:', err);
    }
  });

});
