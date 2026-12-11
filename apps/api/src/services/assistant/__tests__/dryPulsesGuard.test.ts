import { DURATION_RULE } from '../assistantVoice';
import { DRY_PULSES_REWRITE_INSTRUCTION, asksForToday, dryPulsesForToday } from '../dryPulsesGuard';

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
  });

  test('a meal for today is said in the request or in the thread just before', () => {
    expect(asksForToday(['pas ouf', 'Qu’est-ce que je peux manger ce soir ?'])).toBe(true);
    expect(asksForToday(['Je fais quoi aujourd’hui ?'])).toBe(true);
    expect(asksForToday(['Un curry de pois chiches pour samedi'])).toBe(false);
  });

  test('the rewrite asks for the rule the owner validated, word for word', () => {
    expect(DRY_PULSES_REWRITE_INSTRUCTION).toBe(`Réécris ta réponse en respectant cette règle : ${DURATION_RULE}`);
    expect(DURATION_RULE).toContain('Pour un repas du jour, ne propose pas de pois chiches ni de haricots secs');
  });
});
