// Display preferences kept on this device (not health data).
const KEY = 'steadi.prefs.v1';
export function readPrefs() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { return {}; }
}
export function applyPrefs(p = readPrefs()) {
  const root = document.documentElement;
  if (p.big) root.dataset.big = '1'; else delete root.dataset.big;
}
export function savePrefs(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (_) {}
  applyPrefs(p);
}
