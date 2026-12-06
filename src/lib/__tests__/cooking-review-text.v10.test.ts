import { amountText, noneText, removedText, takeText } from '@/lib/cookingReviewText';

// V11-03 E5b: the review speaks French amounts, in the unit of the lot.
describe('amounts as the review says them', () => {
  test('quarters for a packaging, the plural from 2, abbreviations unchanged', () => {
    expect(amountText(2, 'boîte')).toBe('2 boîtes');
    expect(amountText(1.5, 'boîte')).toBe('1 ½ boîte');
    expect(amountText(0.75, 'bouteille')).toBe('¾ bouteille');
    expect(amountText(2, 'c. à soupe')).toBe('2 c. à soupe');
    expect(amountText(180, 'g')).toBe('180 g');
    expect(amountText(1000, 'g')).toMatch(/^1.000 g$/);
    expect(amountText(0.333333, 'kg')).toBe('0,333 kg');
    expect(amountText(3, null)).toBe('3');
  });

  test('what a gauge takes: « de », or « d’ » before a vowel', () => {
    expect(removedText(0.25, 'bouteille')).toBe('¼ de bouteille');
    expect(removedText(0.5, 'unité')).toBe('½ d’unité');
    expect(removedText(1.25, 'bouteille')).toBe('1 ¼ bouteille');
    expect(removedText(2, 'pièce')).toBe('2 pièces');
    // « de » only after a packaging: never « ½ de kg ».
    expect(removedText(0.5, 'kg')).toBe('0,5 kg');
    expect(removedText(0.25, 'l')).toBe('0,25 l');
  });

  test('why nothing is taken, and what is taken', () => {
    expect(noneText({ quantity: 1, unit: 'pincée' }, 'trace')).toBe('1 pincée, je n’y touche pas');
    expect(noneText({ quantity: null, unit: null }, 'absent')).toBe('pas dans ton stock');
    const row = { index: 0, name: 'Pâtes', quantity: 640, unit: 'g', lines: [], group: 'take' as const };
    expect(takeText({ ...row, status: 'recipe' })).toBe('640 g, comme la recette');
    expect(takeText({ ...row, status: 'partial' })).toBe('Tout ce qu’il restait · la recette en demandait 640 g');
    expect(takeText({ ...row, status: 'untouched', quantity: null })).toBe('Rien retiré');
  });
});
