'use strict';

document.addEventListener('DOMContentLoaded', () => {
  const searchInput = document.getElementById('search');
  const grid        = document.getElementById('patient-grid');
  const countEl     = document.getElementById('search-count');
  const cards       = grid ? Array.from(grid.querySelectorAll('.patient-card')) : [];

  // ── Live client-side filtering ──────────────────────────────────────────────
  if (searchInput && cards.length) {
    searchInput.addEventListener('input', () => {
      const query   = searchInput.value.toLowerCase().trim();
      let   visible = 0;

      cards.forEach(card => {
        const match = card.dataset.name.includes(query);
        card.style.display = match ? '' : 'none';
        if (match) visible++;
      });

      if (countEl) {
        const suffix = visible === 1 ? 'pacijent' : (visible < 5 ? 'pacijenta' : 'pacijenata');
        countEl.textContent = `${visible} ${suffix}`;
      }
    });

    // Focus search on load if URL has ?q=
    const params = new URLSearchParams(window.location.search);
    if (params.get('q')) searchInput.focus();
  }

  // ── JMBG → auto-fill date of birth ─────────────────────────────────────────
  const jmbgInput = document.getElementById('jmbg');
  const dobInput  = document.getElementById('date_of_birth');
  const dobHint   = document.getElementById('dob-hint');

  jmbgInput?.addEventListener('input', () => {
    const dob = parseDobFromJmbg(jmbgInput.value);
    if (dob) {
      dobInput.value = dob;
      if (dobHint) dobHint.textContent = 'Automatski popunjeno iz JMBG';
    } else if (jmbgInput.value.length === 0) {
      if (dobHint) dobHint.textContent = 'Unesite JMBG za automatsko popunjavanje';
    }
  });

  // ── "Novi pacijent" modal ───────────────────────────────────────────────────
  const modal      = document.getElementById('modal-novi-pacijent');
  const btnOpen    = document.getElementById('btn-novi-pacijent');
  const btnCancel  = document.getElementById('btn-cancel');
  const btnCancel2 = document.getElementById('btn-cancel-form');
  const modalForm  = modal?.querySelector('form');

  if (modal && btnOpen) {
    btnOpen.addEventListener('click', () => {
      modal.showModal();
      modal.querySelector('input')?.focus();
    });

    const closeModal = () => { modal.close(); modalForm?.reset(); clearModalError(); };
    if (btnCancel)  btnCancel.addEventListener('click',  closeModal);
    if (btnCancel2) btnCancel2.addEventListener('click', closeModal);


    // Error display inside modal
    let errorEl = null;
    function showModalError(msg) {
      if (!errorEl) {
        errorEl = document.createElement('div');
        errorEl.className = 'submit-error';
        modalForm.prepend(errorEl);
      }
      errorEl.textContent = msg;
      errorEl.hidden = false;
    }
    function clearModalError() {
      if (errorEl) errorEl.hidden = true;
    }

    // AJAX submit
    modalForm?.addEventListener('submit', async e => {
      e.preventDefault();
      clearModalError();
      const submitBtn = modalForm.querySelector('[type="submit"]');
      submitBtn.disabled = true;
      const original = submitBtn.textContent;
      submitBtn.textContent = 'Čuvanje...';

      try {
        const res  = await fetch(modalForm.action, {
          method: 'POST',
          body: new FormData(modalForm),
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        });
        const data = await res.json();
        if (data.ok) {
          window.location.href = data.redirect;
        } else {
          showModalError(data.error);
          submitBtn.disabled = false;
          submitBtn.textContent = original;
        }
      } catch {
        showModalError('Greška pri čuvanju. Pokušajte ponovo.');
        submitBtn.disabled = false;
        submitBtn.textContent = original;
      }
    });
  }
});
