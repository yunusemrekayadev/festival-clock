export const themeKey = 'festival-clock.theme';
const themes = new Set(['light', 'dark']);

export function readTheme(stored) {
  return themes.has(stored) ? stored : null;
}

export function resolveTheme(stored, systemDark) {
  return readTheme(stored) ?? (systemDark ? 'dark' : 'light');
}

export function oppositeTheme(theme) {
  return theme === 'dark' ? 'light' : 'dark';
}
