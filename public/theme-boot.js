// Colorize 2026-12-07: sets the theme before the first paint, so a dark device never flashes the
// light page. Same rule as src/hooks/useTheme.ts, which keeps it in step once the app runs:
// a saved « light » or « dark » wins, otherwise the device's setting applies.
(function () {
  try {
    var saved = localStorage.getItem('theme');
    var dark = saved === 'dark' || (saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var root = document.documentElement;
    root.classList.toggle('dark', dark);
    root.style.colorScheme = dark ? 'dark' : 'light';
    var bar = document.querySelector('meta[name="theme-color"]');
    // Mêmes couleurs que THEME_BAR_COLORS (src/hooks/useTheme.ts).
    if (bar) bar.setAttribute('content', dark ? '#000000' : '#ffffff');
  } catch (error) {
    // Storage refused: the app sets the theme as soon as it starts.
  }
})();
