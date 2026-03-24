export function autoResize(el) {
  const saved = window.scrollY;
  el.style.height = 'auto';
  el.style.height = el.scrollHeight + 'px';
  window.scrollTo(0, saved);
}

export const debounce = (fn, ms) => {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
};

export function today() {
  return new Date().toISOString().split('T')[0];
}

export function replaceId(tpl, id) {
  return tpl.replace(/\/0\//, `/${id}/`);
}
