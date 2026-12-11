import { DURATION_RULE } from '../assistantVoice';
import {
  ASKED_PULSES_REWRITE_NOTE, DRY_PULSES_REWRITE_INSTRUCTION, absentPulsesForToday, asksForPulses, asksForToday, dryPulsesForToday,
  dryPulsesRewriteInstruction, readyPulsesInStock,
} from '../dryPulsesGuard';

describe('dry chickpeas or beans in a meal for today are rewritten (owner, 2026-12-11)', () => {
  test('the iPhone curry and the bench answer that soaks them are caught', () => {
    // iPhone 2026-12-11, after « pas ouf ».
    expect(dryPulsesForToday('Curry japonais, pour deux — environ 40 min\n- 300 g de patate douce, 150 g de pois chiches secs, 150 g de riz jasmin, 1 oignon.\n'
      + '1. Lance les pois chiches à cuire dans l’eau jusqu’à ce qu’ils soient tendres — compte environ 60 à 90 min s’ils sont secs.')).toBe(true);
    // Bench repas.16, 2026-12-11.
    expect(dryPulsesForToday('Compte environ 1 h 45 au total, trempage compris, pour deux.\nFais tremper 200 g de pois chiches secs au moins 8 h, puis cuis-les dans de l’eau.')).toBe(true);
    expect(dryPulsesForToday('- 250 g de haricots rouges secs\n- 1 oignon')).toBe(true);
    // Bench repas.13, 2026-12-11: a poriyal for tonight's rasam.
    expect(dryPulsesForToday('- 200 g de pois chiches secs, trempés puis cuits')).toBe(true);
    // A recipe for tonight that counts on a soaking done the day before.
    expect(dryPulsesForToday('Curry de pois chiches pour ce soir, 40 min :\n- 200 g de pois chiches secs trempés la veille\n1. Fais revenir l’oignon.')).toBe(true);
    // Leftovers kept « jusqu’à demain » do not put the soaking off.
    expect(dryPulsesForToday('1. Fais tremper 200 g de pois chiches secs 8 h, puis cuis-les.\nLes restes se gardent jusqu’à demain.')).toBe(true);
  });

  test('a reply that keeps them for another day or uses canned ones is kept', () => {
    expect(dryPulsesForToday('Pour ce soir, je te ferais plutôt un curry de patates douces et lentilles corail : tes pois chiches sont secs et demandent trempage puis cuisson longue. '
      + 'Pour en faire un avec tes pois chiches secs, il faudra les faire tremper une nuit, puis les cuire.')).toBe(false);
    expect(dryPulsesForToday('Mets tes pois chiches secs à tremper ce soir pour demain.')).toBe(false);
    expect(dryPulsesForToday('Ajoute 1 boîte de pois chiches égouttés et laisse mijoter 15 minutes.')).toBe(false);
    expect(dryPulsesForToday('Ajoute 400 g de pois chiches déjà cuits.')).toBe(false);
    expect(dryPulsesForToday('Fais cuire 150 g de lentilles corail 15 minutes.')).toBe(false);
    // Bench semaine.01: canned chickpeas, drained then dried with a cloth.
    expect(dryPulsesForToday('1. Sèche 150 g de pois chiches et fais-les dorer à la poêle avec 1 c. à soupe d’huile et le cumin, pendant 10 à 12 min.')).toBe(false);
    expect(dryPulsesForToday('La prochaine fois, mets 200 g de pois chiches secs à tremper la veille.')).toBe(false);
  });

  test('soaking them tonight for tomorrow, said in the sentence just before or after, is kept (the answer the bench expects)', () => {
    expect(dryPulsesForToday('Pour ce soir, fais un curry de lentilles corail.\nCe soir, mets 200 g de pois chiches secs à tremper. Demain, égoutte-les et cuis-les 1 h.')).toBe(false);
    expect(dryPulsesForToday('Fais tremper tes pois chiches secs cette nuit. Ton curry sera pour demain.')).toBe(false);
    expect(dryPulsesForToday('Mets 200 g de pois chiches secs à tremper ce soir pour le lendemain.')).toBe(false);
    expect(dryPulsesForToday('Pour demain :\n- 200 g de pois chiches secs, à mettre à tremper ce soir\n- 1 oignon')).toBe(false);
  });

  test('fresh beans and coconut are not dry pulses', () => {
    expect(dryPulsesForToday('Égoutte les haricots verts et sèche-les bien : il faut qu’ils soient secs avant de les poêler.')).toBe(false);
    expect(dryPulsesForToday('Fais tremper 50 g de noix de cajou 15 minutes, puis mixe-les avec 200 ml de lait de coco.')).toBe(false);
    expect(dryPulsesForToday('Fais tremper 250 g de haricots cocos secs 8 h, puis cuis-les.')).toBe(true);
  });

  test('a meal for today is said in the request or in the thread just before', () => {
    expect(asksForToday(['pas ouf', 'Qu’est-ce que je peux manger ce soir ?'])).toBe(true);
    expect(asksForToday(['Je fais quoi aujourd’hui ?'])).toBe(true);
    expect(asksForToday(['Un curry de pois chiches pour samedi'])).toBe(false);
    // Without « ce soir ».
    expect(asksForToday(['Un curry de pois chiches pour le dîner ?'])).toBe(true);
    expect(asksForToday(['Je mange quoi à midi ?'])).toBe(true);
    expect(asksForToday(['On mange dans une heure, une idée ?'])).toBe(true);
    expect(asksForToday(['Un chili ce soir ou demain ?'])).toBe(true);
  });

  test('the newest request naming a day decides; a meal from the stock without a day is for today', () => {
    // Newest first: « et pour samedi ? » after « ce soir », then the other way round.
    expect(asksForToday(['Et pour samedi, un curry de pois chiches ?', 'Qu’est-ce que je peux manger ce soir ?'])).toBe(false);
    expect(asksForToday(['Finalement, ce soir plutôt', 'Un houmous maison pour samedi ?'])).toBe(true);
    expect(asksForToday(['Un curry de pois chiches pour le dîner de samedi'])).toBe(false);
    expect(asksForToday(['Samedi on reçoit, ce soir-là je voudrais un curry de pois chiches'])).toBe(false);
    expect(asksForToday(['Avec ce que j’ai, une idée de repas pour samedi ?'], true)).toBe(false);
    expect(asksForToday(['J’ai faim, une idée avec mon stock ?'], true)).toBe(true);
    expect(asksForToday(['J’ai faim, une idée avec mon stock ?'])).toBe(false);
  });

  test('the stock read holds cooked or canned ones, only dry ones, or was not read', () => {
    const stock = (...items: Array<Record<string, unknown>>) => [{ tool: 'read_inventory', result: { complete: true, items } }];
    const row = (product_name: string, quantity = 1) => ({ product_name, quantity, expired: false });
    expect(readyPulsesInStock(stock(row('Pois chiches secs', 500), row('Riz basmati')))).toBe(false);
    expect(readyPulsesInStock(stock(row('Pois chiches secs', 500), row('Pois chiches en conserve', 2)))).toBe(true);
    expect(readyPulsesInStock(stock(row('Haricots rouges cuits')))).toBe(true);
    // A row that does not say « secs » gets the benefit of the doubt.
    expect(readyPulsesInStock(stock(row('Pois chiches')))).toBe(true);
    // Used up or expired: not in the stock.
    expect(readyPulsesInStock(stock(row('Pois chiches en conserve', 0), row('Pois chiches secs', 500)))).toBe(false);
    expect(readyPulsesInStock([{ tool: 'read_inventory', result: { complete: false, items: [row('Pois chiches secs', 500)] } }])).toBeNull();
    expect(readyPulsesInStock([])).toBeNull();
  });

  test('a quantity of cooked or canned ones for this meal is caught; soaking them or another day is kept', () => {
    // Bench 2026-12-11, repas.16 (dtm-note-1, dtm-apres-2): a stock of dry chickpeas only.
    expect(absentPulsesForToday('Pour deux — environ 1 h 15, en partant de pois chiches déjà cuits — il te faut 300 g de pois chiches cuits, 150 g de riz basmati.')).toBe(true);
    expect(absentPulsesForToday('Pour un curry pour deux, il te faut 250 g de pois chiches déjà cuits, 300 g de patate douce.')).toBe(true);
    expect(absentPulsesForToday('- 1 boîte de pois chiches\n- 1 oignon')).toBe(true);
    // The answer the bench expects (dtm-note-2).
    expect(absentPulsesForToday('Pour ce soir, je te propose un curry de lentilles corail ; tes pois chiches sont secs et demandent un trempage de plusieurs heures, alors mets-les à tremper ce soir pour faire ton curry de pois chiches demain.\n\nPour deux : 150 g de riz basmati, 150 g de lentilles corail.')).toBe(false);
    expect(absentPulsesForToday('Ce soir, mets 200 g de pois chiches à tremper.')).toBe(false);
    expect(absentPulsesForToday('Pour demain :\n- 300 g de pois chiches cuits\n- 1 oignon')).toBe(false);
    expect(absentPulsesForToday('La prochaine fois, garde 1 boîte de pois chiches au placard.')).toBe(false);
    expect(absentPulsesForToday('Tu n’as ni pois chiches cuits ni conserve : fais un dal de 150 g de lentilles corail.')).toBe(false);
  });

  test('the person asked for them, or for a dish made of them', () => {
    expect(asksForPulses(['J’ai envie d’un curry de pois chiches ce soir, avec ce que j’ai'])).toBe(true);
    expect(asksForPulses(['pas ouf', 'Un houmous maison ce soir ?'])).toBe(true);
    expect(asksForPulses(['Un chili ce soir ?'])).toBe(true);
    expect(asksForPulses(['Un wok sauce chili ce soir ?'])).toBe(false);
    // Bench repas.13: the chef brought them in himself, for the rasam.
    expect(asksForPulses(['Tu vois le rasam, ça se mange pas solo', 'Qu’est-ce que je peux manger ce soir ?'])).toBe(false);
    expect(asksForPulses(['Un dal de lentilles corail ce soir ?'])).toBe(false);
  });

  test('the rewrite asks for the rule the owner validated, word for word, and answers the wish when the person asked', () => {
    expect(DRY_PULSES_REWRITE_INSTRUCTION).toBe(`Réécris ta réponse en respectant cette règle : ${DURATION_RULE}`);
    expect(DURATION_RULE).toContain('Pour un repas du jour, ne propose pas de pois chiches ni de haricots secs');
    expect(dryPulsesRewriteInstruction(false)).toBe(DRY_PULSES_REWRITE_INSTRUCTION);
    expect(dryPulsesRewriteInstruction(true)).toBe(`${DRY_PULSES_REWRITE_INSTRUCTION} ${ASKED_PULSES_REWRITE_NOTE}`);
    // Validated by the owner on 2026-12-11, word for word.
    expect(ASKED_PULSES_REWRITE_NOTE).toBe('La personne a demandé ces pois chiches ou ces haricots : ne les écarte pas sans le lui dire. '
      + 'Dis-lui en une seule phrase qu’ils sont secs et demandent un trempage de plusieurs heures puis une longue cuisson. '
      + 'Donne-lui un plat faisable avec son stock pour ce repas. '
      + 'Propose-lui aussi de les mettre à tremper ce soir pour faire son plat demain.');
  });
});
