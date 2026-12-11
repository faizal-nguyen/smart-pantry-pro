// Colorize 2026-12-07: sets the theme before the first paint, so a dark device never flashes the
// light page. Same rule as src/hooks/useTheme.ts, which keeps it in step once the app runs:
// a saved « light » or « dark » wins, otherwise the device's setting applies.
(function () {
  try {
    var saved = localStorage.getItem('theme');
    // Refonte 2026-12-08 : la nouvelle interface (src/lib/uiVersion.ts) est celle par défaut depuis le
    // 2026-12-09 (seul « v1 » enregistré rend l'ancienne) ; elle a son thème sombre depuis le 2026-12-11.
    // `?ui=v2` ou `?ui=v1` dans l'adresse la change avant le premier affichage.
    var params = new URLSearchParams(window.location.search);
    var requested = params.get('ui');
    if (requested === 'v1' || requested === 'v2') {
      localStorage.setItem('kitchen-ui-version', requested);
      // Retiré de l'adresse : un favori ou un rechargement ne refait pas ce choix.
      params.delete('ui');
      var query = params.toString();
      history.replaceState(history.state, '', window.location.pathname + (query ? '?' + query : '') + window.location.hash);
    }
    var uiV2 = localStorage.getItem('kitchen-ui-version') !== 'v1';
    var dark = saved === 'dark' || (saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var root = document.documentElement;
    root.classList.toggle('dark', dark);
    root.classList.toggle('ui-v2', uiV2);
    root.style.colorScheme = dark ? 'dark' : 'light';
    var bar = document.querySelector('meta[name="theme-color"]');
    // Mêmes couleurs que UI_V2_BAR_COLORS et THEME_BAR_COLORS (src/hooks/useTheme.ts).
    if (bar) bar.setAttribute('content', uiV2 ? (dark ? '#000000' : '#ffffff') : dark ? '#0b0905' : '#f9f5ef');
  } catch (error) {
    // Storage refused: the app sets the theme as soon as it starts.
  }
})();
