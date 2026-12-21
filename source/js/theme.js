// Theme switching that feels fluid instead of flipping.
//
// With the View Transitions API the browser keeps a picture of the old theme
// on screen while the new one is revealed through a circle that grows out of
// the toggle button. Where the API is missing, every colour eases across
// instead (the .is-theming rule in the stylesheet). With reduced motion on,
// the theme simply changes.
//
// The stylesheet must switch off the default cross-fade, or both play at once:
//   ::view-transition-old(root), ::view-transition-new(root) { animation: none; mix-blend-mode: normal; }

export const THEME_MOTION = { reveal: 620, ease: 'cubic-bezier(0.4, 0, 0.2, 1)', fade: 520 };

const ICON = {
  moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>',
};

/**
 * Draw the tab icon in the current accent colour, so a new skin or brand
 * colour needs no hand-edited favicon. Call once at start; switchTheme()
 * calls it again because some skins change the accent in dark mode.
 */
export function paintFavicon() {
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  if (!accent) return;
  let link = document.querySelector('link[rel="icon"]');
  if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.append(link); }
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><path d='M8 1.5l6 3.4v6.2l-6 3.4-6-3.4V4.9z' fill='${accent}'/></svg>`;
  link.href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export const currentTheme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

/** Draw the icon for the theme the button would switch TO, and name it. */
export function paintToggle(btn) {
  const dark = currentTheme() === 'dark';
  btn.innerHTML = dark ? ICON.sun : ICON.moon;
  btn.setAttribute('aria-label', dark ? 'Switch to the light theme' : 'Switch to the dark theme');
}

/**
 * Flip the theme, revealing the new one from `btn`.
 * `onApply(theme)` runs at the moment the page changes: use it for anything
 * that does not follow CSS on its own, such as a WebGL scene's ink colour.
 * Returns the new theme name so the caller can save it.
 */
export function switchTheme(btn, { onApply } = {}) {
  const root = document.documentElement;
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  const apply = () => { root.dataset.theme = next; paintToggle(btn); paintFavicon(); onApply?.(next); };

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { apply(); return next; }

  if (!document.startViewTransition) {
    root.classList.add('is-theming');
    apply();
    setTimeout(() => root.classList.remove('is-theming'), THEME_MOTION.fade);
    return next;
  }

  // Grow from the centre of the button to the farthest corner of the window.
  const box = btn.getBoundingClientRect();
  const x = box.left + box.width / 2, y = box.top + box.height / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(apply).ready
    .then(() => root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
      { duration: THEME_MOTION.reveal, easing: THEME_MOTION.ease, pseudoElement: '::view-transition-new(root)' },
    ))
    .catch(() => { /* transition skipped (tab hidden, or a newer one started): the theme is already applied */ });
  return next;
}
