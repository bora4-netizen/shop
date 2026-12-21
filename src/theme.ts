let timer: number | undefined;

export function animateThemeChange() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.add('theme-transition');
  window.clearTimeout(timer);
  timer = window.setTimeout(() => root.classList.remove('theme-transition'), 360);
}
