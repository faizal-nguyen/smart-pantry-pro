/**
 * Refonte 2026-12-08 : « v1 » est l'ancienne interface, « v2 » la nouvelle (prototype kitchen-ui).
 * Depuis la fin de la phase 1 (2026-12-09), la nouvelle est celle par défaut ; l'ancienne reste
 * accessible depuis Profil → Apparence. Le choix est gardé sur l'appareil ; `?ui=v2` ou `?ui=v1`
 * dans l'adresse le change.
 */
export type UiVersion = 'v1' | 'v2';

export const UI_VERSION_STORAGE_KEY = 'kitchen-ui-version';
/** L'interface d'un appareil qui n'a rien choisi. */
export const DEFAULT_UI_VERSION: UiVersion = 'v2';
const UI_VERSION_EVENT = 'kitchen-ui-version-change';
const UI_VERSION_PARAM = 'ui';

/** Choix fait pendant cette visite quand le stockage est refusé (navigation privée). */
let fallbackVersion: UiVersion | undefined;

function parseUiVersion(value: string | null): UiVersion | null {
  return value === 'v1' || value === 'v2' ? value : null;
}

export function readUiVersion(): UiVersion {
  if (typeof window === 'undefined') return 'v1';
  try {
    const saved = parseUiVersion(localStorage.getItem(UI_VERSION_STORAGE_KEY));
    if (saved) return saved;
  } catch {
    /* Stockage refusé : le choix fait pendant cette visite s'applique. */
  }
  return fallbackVersion ?? DEFAULT_UI_VERSION;
}

export function setUiVersion(version: UiVersion): void {
  fallbackVersion = version;
  try {
    localStorage.setItem(UI_VERSION_STORAGE_KEY, version);
  } catch {
    /* Stockage refusé : le choix vaut pour cette visite. */
  }
  window.dispatchEvent(new Event(UI_VERSION_EVENT));
}

/** Applique `?ui=v1` ou `?ui=v2` ; toute autre valeur est ignorée. */
export function applyUiVersionFromUrl(search: string): void {
  const requested = parseUiVersion(new URLSearchParams(search).get(UI_VERSION_PARAM));
  if (requested && requested !== readUiVersion()) setUiVersion(requested);
}

/**
 * Lit `?ui=` dans l'adresse ouverte, l'applique, puis le retire de l'adresse : un favori ou un
 * rechargement ne refait pas un choix que la personne a changé depuis dans les réglages.
 */
export function consumeUiVersionParam(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(UI_VERSION_PARAM)) return;
  applyUiVersionFromUrl(url.search);
  url.searchParams.delete(UI_VERSION_PARAM);
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
}

export function subscribeUiVersion(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === UI_VERSION_STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener(UI_VERSION_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(UI_VERSION_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
}
