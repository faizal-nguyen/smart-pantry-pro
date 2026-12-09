import { emojiForProduct, lotFreshness, quickStep, quickStepLabel, unitText } from '../stockLook';

// Refonte 2026-12-08 : ce que montre une ligne du nouveau « Mon stock ».
const NOW = new Date('2026-12-08T10:00:00+01:00');
const lot = (expiry_date: string | null, quantity = 1) => ({ expiry_date, quantity });

describe('fraîcheur d’un lot', () => {
  test('une date écrite donne un état et un libellé court', () => {
    expect(lotFreshness(lot('2026-12-06'), NOW)).toMatchObject({ state: 'late', label: 'Dépassée', estimated: false });
    expect(lotFreshness(lot('2026-12-08'), NOW)).toMatchObject({ state: 'today', label: 'Aujourd’hui' });
    expect(lotFreshness(lot('2026-12-09'), NOW)).toMatchObject({ state: 'soon', label: 'Demain' });
    expect(lotFreshness(lot('2026-12-13'), NOW)).toMatchObject({ state: 'soon', label: 'Dans 5 j' });
    expect(lotFreshness(lot('2026-12-18'), NOW)).toMatchObject({ state: 'ok', label: '18 déc.' });
  });

  test('sans date, un repère de conservation est montré comme une estimation, jamais comme dépassé', () => {
    expect(lotFreshness(lot(null), NOW, '2026-12-11')).toMatchObject({ state: 'soon', label: '≈ Dans 3 j', estimated: true });
    expect(lotFreshness(lot(null), NOW, '2026-12-01')).toMatchObject({ state: 'late', label: 'À vérifier', estimated: true });
  });

  test('sans date ni repère, aucun état', () => {
    expect(lotFreshness(lot(null), NOW)).toMatchObject({ state: 'unknown', label: '' });
  });
});

describe('icône d’un produit', () => {
  test('le nom l’emporte, mot entier, accents et pluriels compris', () => {
    expect(emojiForProduct('Tomates cerises', 'Fruits et Légumes')).toBe('tomato');
    expect(emojiForProduct('Pommes de terre', null)).toBe('potato');
    expect(emojiForProduct('Œufs bio', null)).toBe('egg');
    expect(emojiForProduct('Farine T55', null)).toBe('wheat');
    expect(emojiForProduct('Ail semoule', null)).toBe('salt');
    expect(emojiForProduct('Huile d’olive', 'Épicerie')).toBe('jar');
  });

  test('sinon la catégorie, et un colis pour le reste', () => {
    expect(emojiForProduct('Cabillaud', 'Poissons')).toBe('fish');
    expect(emojiForProduct('Truc inconnu', null)).toBe('package');
  });
});

describe('geste rapide de la ligne', () => {
  test('une pièce de moins pour les pièces, la moitié pour les poids et volumes', () => {
    expect(quickStep(6, 'pièce')).toBe('minus');
    expect(quickStep(500, 'g')).toBe('half');
    expect(quickStep(1, '')).toBeNull();
    expect(quickStepLabel('minus')).toBe('−1');
    expect(quickStepLabel('half')).toBe('½');
  });
});

describe('unité affichée', () => {
  test('les contenants prennent le pluriel, les mesures jamais', () => {
    expect(unitText(2, 'boîte')).toBe('boîtes');
    expect(unitText(1, 'boîte')).toBe('boîte');
    expect(unitText(1.5, 'bouteille')).toBe('bouteille');
    expect(unitText(6, 'pièce')).toBe('pièces');
    expect(unitText(3, 'boîte(s)')).toBe('boîtes');
    expect(unitText(500, 'g')).toBe('g');
    expect(unitText(2, 'kg')).toBe('kg');
    expect(unitText(2, 'L')).toBe('L');
    expect(unitText(4, 'pois')).toBe('pois');
  });
});
