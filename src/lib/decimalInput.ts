/**
 * V11-05 E9 (review 2026-12-02): an amount typed the French way (« 0,75 », « 1 000 »), its spaces
 * (ordinary, no-break, narrow) ignored; null for anything else, never a number JavaScript happens to
 * read (« 1e2 », « 0x10 »).
 */
export function parseDecimalInput(text: string): number | null {
  const compact = text.replace(/[\s\u00a0\u202f]/g, '');
  if (!/^\d+([.,]\d+)?$/.test(compact)) return null;
  return Number(compact.replace(',', '.'));
}
