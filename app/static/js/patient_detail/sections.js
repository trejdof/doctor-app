import { autoResize, today } from './utils.js';

const sectionsContainer = document.getElementById('extra-sections-container');
const sectionsInput     = document.getElementById('extra_sections');
const btnAddSection     = document.getElementById('btn-add-section');

const page2Area         = document.getElementById('page2-area');
const page2Container    = document.getElementById('page2-sections-container');
const page2Input        = document.getElementById('page2_sections');
const btnAddPage2       = document.getElementById('btn-add-page2');
const btnAddSectionP2   = document.getElementById('btn-add-section-p2');
const datumPage2Field   = document.getElementById('datum_page2');

function makeSyncInput(container, hiddenInput) {
  return function () {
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
  return function (header = '', text = '', focus = false) {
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

const addSection      = makeAddSection(sectionsContainer, syncSectionsInput);
const addPage2Section = makeAddSection(page2Container,    syncPage2Input);

btnAddSection?.addEventListener('click',  () => addSection('', '', true));
btnAddSectionP2?.addEventListener('click', () => addPage2Section('', '', true));

export function showPage2Area() {
  page2Area.hidden   = false;
  btnAddPage2.hidden = true;
  if (datumPage2Field && !datumPage2Field.value) datumPage2Field.value = today();
}

export function hideAndClearPage2() {
  page2Container.innerHTML = '';
  if (page2Input) page2Input.value = '[]';
  if (datumPage2Field) datumPage2Field.value = '';
  page2Area.hidden   = true;
  btnAddPage2.hidden = false;
  if (page2Input) page2Input.dispatchEvent(new Event('input'));
}

export function loadSections(data) {
  sectionsContainer.innerHTML = '';
  try {
    const sections = Array.isArray(data) ? data : JSON.parse(data || '[]');
    sections.forEach(s => addSection(s.header || '', s.text || ''));
  } catch (_) {}
}

export function loadPage2Sections(data) {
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

export { page2Area, sectionsContainer, sectionsInput };
