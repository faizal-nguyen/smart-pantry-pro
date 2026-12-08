/**
 * « Sans achat » or « tu as tout » only when the stock covers the recipe (rule validated by the
 * owner on 2026-12-08). The prompt says so, and one reply in six still claimed it with 40 g of sugar
 * absent from the stock (angles morts 2026-12-08, bruit.02). This finds that contradiction; the
 * agent then asks for one rewrite, and keeps the reply if the rewrite fails: no safety is at stake.
 */
import { negatedAt } from './exclusionGuard.js';

const CLAIM = /\b(?:sans (?:aucun |rien )?achats?|sans rien acheter|rien a acheter|aucun achat|tu as tout(?: ce qu il faut)?|tu as le reste|tout sous la main)\b/gu;
/** Water, salt and pepper are assumed; these are not (validated on 2026-12-08). */
const BASICS = ['sucre', 'huile', 'beurre', 'farine', 'vinaigre', 'miel'];

interface Action { tool: string; result: unknown }

function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function stockFirstWords(executed: readonly Action[]): Set<string> | null {
  const read = executed.find(action => action.tool === 'read_inventory');
  const result = read?.result && typeof read.result === 'object' ? read.result as Record<string, unknown> : null;
  if (!result || result.complete !== true) return null;
  const rows = Array.isArray(result.items) ? result.items as Array<Record<string, unknown>> : [];
  const names = [
    ...rows.filter(row => Number(row.quantity) > 0 && row.expired !== true).map(row => row.product_name ?? row.name),
    ...(Array.isArray(result.stock_names) ? result.stock_names : []),
  ].filter((name): name is string => typeof name === 'string');
  return new Set(names.map(name => plain(name).split(' ')[0]).filter(Boolean));
}

/**
 * The claims to withdraw, or [] when the reply makes none or nothing contradicts it. Only a basic the
 * complete stock read does not hold counts: « il te manque … » may be about another dish, and « sans
 * achat » about the first one stays true (two replies of the bench, 2026-12-07).
 */
export function unsupportedStockClaims(message: string, executed: readonly Action[]): string[] {
  const text = plain(message);
  const claims = [...new Set([...text.matchAll(CLAIM)].map(match => match[0]))];
  if (!claims.length) return [];
  const stock = stockFirstWords(executed);
  if (!stock) return [];
  const lower = message.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const missing = BASICS.some(basic => !stock.has(basic) && [...lower.matchAll(new RegExp(`\\b${basic}s?\\b`, 'gu'))]
    .some(match => !negatedAt(lower, match.index ?? 0, match[0].length)));
  return missing ? claims : [];
}

export function stockClaimRewriteInstruction(claims: readonly string[]): string {
  return `Retire de cette réponse l’affirmation « ${claims.join(' », « ')} » : la recette demande au moins un ingrédient qui n’est pas dans son stock. `
    + 'Nomme-le une fois avec sa quantité, à acheter ou « si tu en as ». Garde tout le reste tel quel : même plat, mêmes quantités, même ton.';
}
