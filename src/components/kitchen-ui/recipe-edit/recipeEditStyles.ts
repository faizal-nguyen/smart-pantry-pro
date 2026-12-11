/** Refonte, édition d'une recette : les classes des champs et leurs attributs d'erreur, partagés par les parties du formulaire. */

/**
 * Un champ de la nouvelle interface : fond gris clair, arrondi, anneau au focus, anneau rose en erreur.
 * `scroll-mt-24` : un champ qui prend le focus ne se cache pas sous la barre du haut, collante.
 */
export const inputClass = 'w-full scroll-mt-24 rounded-2xl bg-canvas px-4 text-k17 text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-ink/40 aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-rose-ink';
export const labelClass = 'block text-k14 font-semibold text-ink-2';

/** Les attributs d'un champ en erreur ou non. */
export function invalidProps(id: string, message?: string): { 'aria-invalid'?: true; 'aria-describedby'?: string } {
  return message ? { 'aria-invalid': true as const, 'aria-describedby': `${id}-error` } : {};
}
