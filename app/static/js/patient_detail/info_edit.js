// Patient info card — edit toggle and JMBG → DOB autofill.
// Uses window.parseDobFromJmbg defined in app.js.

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
