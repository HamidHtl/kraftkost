export type Theme = 'dark' | 'light' | 'auto';
const KEY = 'kk-theme';

export const getTheme = (): Theme => {
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' ? v : 'auto';
};

export function applyTheme(t: Theme = getTheme()) {
  const light = t === 'light' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: light)').matches);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#F5F6F8' : '#0E1014');
}

export function setTheme(t: Theme) {
  if (t === 'auto') localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, t);
  applyTheme(t);
}

window.matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => applyTheme());
