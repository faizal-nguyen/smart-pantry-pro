import { ingredientsInStep } from '@smart/shared';

// V11-03 E5: under a step, the ingredients it names, and nothing rather than a wrong list.
const AYAM = ['cuisses de poulet', 'gingembre', 'curcuma en poudre', 'sel', 'échalotes', 'ail', 'pâte de crevettes', 'citronnelle',
  'huile végétale', 'pâte de piment', 'lait de coco', 'citronnelle', 'sel', 'sucre', 'pâte de tamarin', 'riz blanc'];
const STEPS = [
  'Dans un grand bol, mélanger le gingembre râpé, le sel et le curcuma en poudre. Frotter le mélange sur les cuisses de poulet et laisser mariner.',
  'Cuire les cuisses de poulet marinées à la vapeur pendant 15 minutes puis réserver.',
  "Dans un blender, mettre les échalotes, l'ail, la pâte de crevettes séchée (belacan) et la citronnelle (parties blanches uniquement). Mixer jusqu'à obtenir une pâte lisse.",
  "Dans une poêle (huilée si elle n'est pas anti-adhésive), cuire la pâte de piment (cili boh) à feu moyen-doux pendant 1 à 2 minutes. Ajouter la pâte d'aromates mixée et cuire à feu doux pendant 15 minutes en remuant continuellement, avant d'ajouter le lait de coco.",
  'Ajouter les tiges de citronnelle écrasées. Ajouter ensuite le sel, le sucre et la pâte de tamarin. Continuer à remuer pendant 15 minutes à feu doux. La sauce doit épaissir lorsqu’elle est prête.',
  'Placer les cuisses de poulet cuites à la vapeur dans la sauce. Mijoter 5 minutes. Transférer le poulet sur une plaque recouverte de papier cuisson.',
  "Enfourner les cuisses de poulet 30 minutes à 200°C, ou jusqu'à coloration. Une fois prêtes, napper les cuisses cuites avec le reste de sauce. Servir avec du riz blanc.",
];
const names = (indexes: number[], list = AYAM) => indexes.map(index => list[index]);

describe('ingredientsInStep — the ingredients a step names', () => {
  test('Ayam Percik, step by step, duplicates included, in the order of the step', () => {
    expect(names(ingredientsInStep(STEPS[0], AYAM))).toEqual(['gingembre', 'sel', 'sel', 'curcuma en poudre', 'cuisses de poulet']);
    expect(names(ingredientsInStep(STEPS[1], AYAM))).toEqual(['cuisses de poulet']);
    expect(names(ingredientsInStep(STEPS[2], AYAM))).toEqual(['échalotes', 'ail', 'pâte de crevettes', 'citronnelle', 'citronnelle']);
    // « huilée » is not the oil, « la pâte d'aromates » is no ingredient of the list.
    expect(names(ingredientsInStep(STEPS[3], AYAM))).toEqual(['pâte de piment', 'lait de coco']);
    expect(names(ingredientsInStep(STEPS[4], AYAM))).toEqual(['citronnelle', 'citronnelle', 'sel', 'sel', 'sucre', 'pâte de tamarin']);
    expect(names(ingredientsInStep(STEPS[5], AYAM))).toEqual(['cuisses de poulet']);
    expect(names(ingredientsInStep(STEPS[6], AYAM))).toEqual(['cuisses de poulet', 'riz blanc']);
  });

  test('the longest name wins: « lait de coco » is not « lait »', () => {
    const list = ['lait', 'lait de coco'];
    expect(names(ingredientsInStep('Verser le lait de coco.', list), list)).toEqual(['lait de coco']);
    expect(names(ingredientsInStep('Verser le lait.', list), list)).toEqual(['lait']);
  });

  test('case, accents, ligatures, plurals and apostrophes do not matter', () => {
    expect(ingredientsInStep('Battre les ŒUFS.', ['oeuf'])).toEqual([0]);
    expect(ingredientsInStep('Battre l’œuf.', ['Œufs'])).toEqual([0]);
    expect(ingredientsInStep("Émincer l'oignon.", ['oignons'])).toEqual([0]);
  });

  test('a portion word leads to the ingredient: « gousses d’ail », « cuisses de poulet »', () => {
    const list = ['gousses d’ail', 'cuisses de poulet'];
    expect(names(ingredientsInStep('Écraser l’ail, puis dorer le poulet.', list), list)).toEqual(['gousses d’ail', 'cuisses de poulet']);
  });

  test('a portion alias is dropped when another ingredient holds the same word', () => {
    const list = ['cuisses de poulet', 'bouillon de poulet'];
    expect(names(ingredientsInStep('Mouiller avec le bouillon de poulet.', list), list)).toEqual(['bouillon de poulet']);
    expect(ingredientsInStep('Dorer le poulet.', list)).toEqual([]);
  });

  test('the head noun of a noun and an adjective: « huile végétale », « oignons émincés »', () => {
    const list = ['huile végétale', 'oignons émincés', 'farine T55'];
    expect(names(ingredientsInStep('Chauffer l’huile, ajouter les oignons puis la farine.', list), list)).toEqual(['huile végétale', 'oignons émincés', 'farine T55']);
  });

  test('a head noun shared with another ingredient is dropped', () => {
    const list = ['huile végétale', 'huile de sésame'];
    expect(ingredientsInStep('Chauffer l’huile.', list)).toEqual([]);
    expect(names(ingredientsInStep('Ajouter l’huile de sésame.', list), list)).toEqual(['huile de sésame']);
  });

  test('no head noun after a complement or for a preparation', () => {
    expect(ingredientsInStep('Verser le lait.', ['lait de coco'])).toEqual([]);
    expect(ingredientsInStep('Étaler la pâte.', ['pâte feuilletée'])).toEqual([]);
    expect(ingredientsInStep('Ajouter la crème.', ['crème fraîche'])).toEqual([]);
  });

  test('a leading adjective is set aside: « gros sel » is not « gros bouillons »', () => {
    const list = ['gros sel'];
    expect(ingredientsInStep('Cuire à gros bouillons.', list)).toEqual([]);
    expect(ingredientsInStep('Saupoudrer de sel.', list)).toEqual([0]);
  });

  test('words are compared exactly, never with typos', () => {
    expect(ingredientsInStep('Saler et poivrer.', ['sel', 'poivre'])).toEqual([]);
    expect(ingredientsInStep('Beurrer le moule.', ['beurre'])).toEqual([]);
    expect(ingredientsInStep('Ajouter le ris de veau.', ['riz'])).toEqual([]);
  });

  test('« maïs » is not the conjunction « mais »', () => {
    expect(ingredientsInStep('Remuer, mais sans écraser.', ['maïs'])).toEqual([]);
    expect(ingredientsInStep('Ajouter le maïs.', ['maïs'])).toEqual([0]);
  });

  test('empty inputs, and names in another script, give nothing and never fail', () => {
    expect(ingredientsInStep('', AYAM)).toEqual([]);
    expect(ingredientsInStep('Mélanger.', [])).toEqual([]);
    expect(ingredientsInStep('Ajouter le miso.', ['味噌', ''])).toEqual([]);
  });
});
