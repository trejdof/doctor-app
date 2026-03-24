// Sharing, copy-link, review-diff modal.
// Uses window.showToast defined in app.js.

// ── Copy share link ───────────────────────────────────────────────────────────

document.querySelectorAll('.btn-copy-share').forEach(btn => {
  btn.addEventListener('click', () => {
    const url = btn.dataset.url;
    navigator.clipboard.writeText(url)
      .then(() => showToast('Link kopiran!'))
      .catch(() => showToast('Kopiranje nije uspelo'));
  });
});

// ── Share / close-share buttons ───────────────────────────────────────────────

document.querySelectorAll('.btn-share, .btn-close-share').forEach(btn => {
  btn.addEventListener('click', async () => {
    const pid     = btn.dataset.patientId;
    const rid     = btn.dataset.reportId;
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

// ── Review-changes modal ──────────────────────────────────────────────────────

const reviewModal = document.getElementById('review-modal');
const reviewBody  = document.getElementById('review-modal-body');
const btnApprove  = document.getElementById('btn-approve-changes');
const btnReject   = document.getElementById('btn-reject-changes');
const reviewClose = document.getElementById('review-modal-close');

let reviewPatientId = null;
let reviewReportId  = null;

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

  renderDiffSections(data.sections || [], reviewBody);

  if (data.page2_sections && data.page2_sections.length > 0) {
    const divider = document.createElement('div');
    divider.style.cssText = 'margin:16px 0 12px;padding:8px 12px;background:#F4F6FA;border:2px solid #C5CEDE;border-radius:8px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#6B7A99;';
    divider.textContent = 'Strana 2';
    reviewBody.appendChild(divider);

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
