export type Theme = 'dark' | 'light' | 'auto';
const KEY = 'kk-theme';

export const getTheme = (): Theme => {
  const v = localStorage.getItem(KEY);
  return v === 'dark' || v === 'auto' ? v : 'light';
};

export function applyTheme(t: Theme = getTheme()) {
  const light = t === 'light' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: light)').matches);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#F6F8FC' : '#0E1014');
}

export function setTheme(t: Theme) {
  localStorage.setItem(KEY, t);
  applyTheme(t);
}

window.matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => applyTheme());
