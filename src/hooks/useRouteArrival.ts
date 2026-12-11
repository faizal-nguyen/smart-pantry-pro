import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/**
 * Au-delà, un titre arrivé tard ne prend plus le focus : la personne a pu commencer à lire ailleurs. Court, car
 * les gestes de VoiceOver ne produisent ni `pointerdown` ni `keydown` : rien d'autre ne dit qu'elle a commencé.
 */
const TITLE_WAIT_MS = 3000;

/** Un champ actif garde le focus, où qu'il soit : la personne y écrit. */
const TYPING_FIELD = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';

/** Le titre de l'écran : le premier h1 du contenu, sinon le premier h1 de la page (écrans de connexion). */
function screenTitle(): HTMLElement | null {
  return document.querySelector<HTMLElement>('main h1') ?? document.querySelector<HTMLElement>('h1');
}

/**
 * Le focus est libre quand il est resté sur la page entière ou sur la navigation (onglets, en-tête).
 * Un champ placé par l'écran lui-même, ou une feuille ouverte, le gardent.
 */
function focusIsFree(): boolean {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || active === document.body) return true;
  if (active.matches(TYPING_FIELD)) return false;
  if (active.closest('[role="dialog"], [role="alertdialog"]')) return false;
  const main = active.closest('main');
  return main === null || active === main;
}

/** Donne le focus au titre de l'écran dès qu'il paraît ; renvoie de quoi renoncer. */
function focusTitleWhenShown(): () => void {
  // Vrai quand c'est réglé : titre focalisé, ou focus déjà placé ailleurs par l'écran.
  const settle = (): boolean => {
    const title = screenTitle();
    if (!title) return false;
    if (!focusIsFree()) return true;
    if (!title.hasAttribute('tabindex')) title.setAttribute('tabindex', '-1');
    title.focus({ preventScroll: true });
    return true;
  };
  if (settle()) return () => undefined;

  // Écran chargé à la demande, ou titre affiché après la lecture des données : on l'attend.
  let timer = 0;
  const observer = new MutationObserver(() => { if (settle()) stop(); });
  function stop(): void {
    observer.disconnect();
    window.clearTimeout(timer);
    document.removeEventListener('pointerdown', stop, true);
    document.removeEventListener('keydown', stop, true);
  }
  observer.observe(document.body, { childList: true, subtree: true });
  timer = window.setTimeout(stop, TITLE_WAIT_MS);
  // La personne a déjà touché ou tapé quelque chose : on ne lui reprend pas le focus.
  document.addEventListener('pointerdown', stop, true);
  document.addEventListener('keydown', stop, true);
  return stop;
}

/**
 * À chaque changement d'écran, sauf au premier affichage et pour un simple changement de filtre dans l'adresse :
 * - en avant (lien, bouton, redirection), l'écran s'ouvre en haut ; un écran servi avec une ancre (`#pertes`) y
 *   descend ensuite lui-même, une fois sa cible affichée ;
 * - en arrière, rien n'est fait pour le défilement : c'est le comportement d'avant (le navigateur tente de rendre
 *   la position quittée ; la liste des recettes la rend elle-même, voir useRecipeListReturn) ;
 * - le focus va au titre de l'écran, pour que VoiceOver annonce où l'on arrive.
 * Il tourne dans la racine, après les effets de mise en page des écrans : un écran qui place lui-même le
 * défilement le fait dans un `useEffect` ou une image d'animation, et garde la main. Un écran qui place lui-même
 * le focus le garde aussi.
 */
export function useRouteArrival(): void {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const shownPath = useRef<string | null>(null);
  // Lu au changement d'écran seulement : une réécriture de l'adresse sur le même écran (ancre, REPLACE) ne doit
  // pas relancer l'effet, dont le nettoyage abandonnerait l'attente du titre.
  const lastNavigationType = useRef(navigationType);
  lastNavigationType.current = navigationType;

  useLayoutEffect(() => {
    const previous = shownPath.current;
    shownPath.current = pathname;
    if (previous === null || previous === pathname) return undefined;
    // `instant` : la page a `scroll-behavior: smooth`, qui ferait glisser l'ancien défilement sous le nouvel écran.
    if (lastNavigationType.current !== 'POP') window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    return focusTitleWhenShown();
  }, [pathname]);
}
