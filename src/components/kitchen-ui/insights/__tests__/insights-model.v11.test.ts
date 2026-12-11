import { wasteSummary, type WasteEvent } from '@/lib/wasteSummary';
import { categoryBars, costLine, eventDetails, periodLabel, plural, reasonBars, stockCoverage, stockHorizon, undatedLabel } from '../insightsModel';

// Les mots de « Mes analyses » : chaque chiffre avec sa période et ce qu'il laisse de côté.
const NOW = new Date('2026-12-11T12:00:00Z');
const loss = (id: string, day: string, extra: Partial<WasteEvent> = {}): WasteEvent => ({
  id, product_name: `Produit ${id}`, category: 'Légumes', quantity: 1, unit_type: 'pièce', reason: 'spoiled', notes: null,
  estimated_cost_eur: null, occurred_at: `${day}T10:00:00Z`, ...extra,
});

test('le stock dit ce qu’il ne compte pas, au singulier comme au pluriel', () => {
  const base = { lotsInStock: 4, expiringSoon: 1, undatedLots: 0, expiredLots: 0, horizon: '2026-12-18' };
  expect(stockCoverage(base)).toBe('Tous tes lots ont une date à venir.');
  expect(stockCoverage({ ...base, undatedLots: 1 })).toBe('1 lot sans date : compté en stock, pas dans les 7 jours.');
  expect(stockCoverage({ ...base, undatedLots: 2, expiredLots: 1 })).toBe('2 lots sans date et 1 lot à date dépassée : comptés en stock, pas dans les 7 jours.');
  expect(stockHorizon(base)).toBe('d’ici le vendredi 18 décembre');
  expect(plural(1, 'lot', 'lots')).toBe('lot');
  expect(plural(0, 'lot', 'lots')).toBe('lot');
  expect(plural(2, 'lot', 'lots')).toBe('lots');
});

test('la période d’un total, et ce qui en sort', () => {
  const events = [loss('a', '2026-12-09'), loss('b', '2026-03-02')];
  expect(periodLabel('last30', wasteSummary(events, 'last30', NOW))).toBe('30 derniers jours, depuis le 12 novembre');
  expect(periodLabel('all', wasteSummary(events, 'all', NOW))).toBe('Depuis le 2 mars');
  expect(periodLabel('all', wasteSummary([loss('c', '2025-03-02')], 'all', NOW))).toBe('Depuis le 2 mars 2025');
  expect(periodLabel('all', wasteSummary([], 'all', NOW))).toBe('Aucune déclaration datée');
  expect(undatedLabel(1)).toBe('1 déclaration sans date utilisable, non comptée.');
  expect(undatedLabel(3)).toBe('3 déclarations sans date utilisable, non comptées.');
});

test('le coût n’additionne que les coûts connus, et dit sur combien de pertes', () => {
  const known = wasteSummary([loss('a', '2026-12-09', { estimated_cost_eur: '1.20' }), loss('b', '2026-12-08'), loss('c', '2026-12-07', { estimated_cost_eur: 2 })], 'last30', NOW);
  expect(costLine(known)).toEqual({ amount: expect.stringMatching(/^3,20\s€$/), note: 'connu pour 2 pertes sur 3' });
  expect(costLine(wasteSummary([loss('a', '2026-12-09')], 'last30', NOW))).toEqual({ amount: null, note: 'Coût inconnu pour les pertes de la période.' });
});

test('une déclaration se lit en une ligne : date, motif, catégorie, quantité, coût connu', () => {
  expect(eventDetails(loss('a', '2026-12-09', { quantity: '250', unit_type: 'g', estimated_cost_eur: 1.2 }))).toMatch(/^9 décembre 2026 · Abîmé · Légumes · 250 g · 1,20\s€$/);
  expect(eventDetails(loss('b', '2026-12-09', { category: null, quantity: 0, reason: 'leftover' }))).toBe('9 décembre 2026 · Reste');
  expect(eventDetails(loss('c', 'pas une date', { occurred_at: 'pas une date' }))).toBe('Date inconnue · Abîmé · Légumes · 1 pièce');
});

test('les barres gardent les comptes, avec une couleur par motif et les autres catégories regroupées', () => {
  const events = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((category, index) => loss(String(index), '2026-12-09', { category, reason: index % 2 ? 'expired' : 'spoiled' }));
  const summary = wasteSummary(events, 'last30', NOW);
  expect(reasonBars(summary).map(bar => [bar.label, bar.count, bar.tone])).toEqual([['Abîmé', 4, 'bg-rose-ink'], ['Périmé', 3, 'bg-amber-ink']]);
  const categories = categoryBars(summary);
  expect(categories).toHaveLength(7);
  expect(categories[categories.length - 1]).toMatchObject({ label: 'Autres catégories', count: 1 });
});
