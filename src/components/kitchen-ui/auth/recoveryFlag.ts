/**
 * Un lien de réinitialisation ouvert dans CET onglet. Le client Supabase diffuse l'événement de récupération à
 * tous les onglets et efface les jetons de l'adresse après les avoir lus : seul l'indicateur posé ici, au
 * chargement, dit que l'onglet vient d'un lien et doit faire choisir un nouveau mot de passe.
 */
const KEY = 'auth.recovery-pending';

/** Un lien valide arrive avec ses jetons dans le fragment ; un lien en erreur n'en porte pas. */
export function isRecoveryLink(hash: string): boolean {
  const fragment = new URLSearchParams(hash.replace(/^#/, ''));
  return fragment.get('type') === 'recovery' && !!fragment.get('access_token');
}

/** Les jetons sont encore là : le lien n'a pas été lu (réseau coupé pendant sa lecture, par exemple). */
export function hasAccessToken(hash: string): boolean {
  return !!new URLSearchParams(hash.replace(/^#/, '')).get('access_token');
}

export function noteRecoveryFromUrl(hash: string): void {
  if (!isRecoveryLink(hash)) return;
  try { sessionStorage.setItem(KEY, '1'); } catch { /* Sans stockage, le lien reste utilisable sur sa page. */ }
}

export function isRecoveryPending(): boolean {
  try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; }
}

export function clearRecovery(): void {
  try { sessionStorage.removeItem(KEY); } catch { /* Rien à effacer. */ }
}

// Au chargement de l'application, avant que le client Supabase n'efface l'adresse (après un aller-retour réseau).
if (typeof window !== 'undefined') noteRecoveryFromUrl(window.location.hash);
