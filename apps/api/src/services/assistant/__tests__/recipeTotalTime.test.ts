import { totalTimeFromSteps } from '../recipeTotalTime';

const card = (prep_time: number | null, cook_time: number | null, rest_time: number | null = null) => ({ prep_time, cook_time, rest_time });
const added = (steps: string[], times = card(10, 20)) => totalTimeFromSteps(times, steps)?.from_steps ?? null;
// The bench card (scripts/assistant-quality/fixtures.ts) as its read gives it: 15 minutes of preparation, 30 of cooking.
const TANDOORI = ['Inciser les pilons, les enrober de yaourt, d’épices, de gingembre et d’ail râpés et de jus de citron ; laisser mariner au moins 30 minutes au frais.',
  'Les dorer dans l’huile à feu moyen, puis couvrir et cuire 20 à 25 minutes en les retournant.', 'Sortir à 80 °C à cœur au moins et laisser reposer 5 minutes.'];

describe('the whole time of a card whose steps outlast it (bench 2026-12-11, repas.11 to .15)', () => {
  test('the tandoori chicken: its preparation, then the marinade, the cooking and the rest, both bounds of the range', () => {
    expect(totalTimeFromSteps(card(15, 30), TANDOORI)).toEqual({ minutes: 70, max_minutes: 75, text: '1 h 10 à 1 h 15', card_minutes: 45,
      from_steps: ['30 minutes', '20 à 25 minutes', '5 minutes'] });
  });

  test('a card that covers its steps gets nothing: the bench dahl, a classic blanquette, a declared rest, steps without a duration', () => {
    expect(totalTimeFromSteps(card(10, 20), ['Faire revenir l’oignon 5 minutes, ajouter les épices et laisser torréfier 1 minute.', 'Cuire 20 minutes à petit bouillon.'])).toBeNull();
    expect(totalTimeFromSteps(card(25, 100), ['Couvrir et cuire 75 à 90 minutes à frémissement.'])).toBeNull();
    expect(totalTimeFromSteps(card(10, 20, 30), ['Mariner 30 minutes.', 'Cuire 20 minutes.'])).toBeNull();
    expect(totalTimeFromSteps(card(10, 20), ['Cuire.', 'Servir.'])).toBeNull();
  });

  test('a card without any time gets nothing; one without a preparation time starts from its cooking', () => {
    expect(totalTimeFromSteps(card(null, null), ['Mariner 2 heures.', 'Cuire 20 minutes.'])).toBeNull();
    expect(totalTimeFromSteps(card(null, 20), ['Mariner 2 heures.', 'Cuire 20 minutes.'])).toEqual({ minutes: 140, text: '2 h 20', card_minutes: 20,
      from_steps: ['2 heures', '20 minutes'] });
  });

  test('hours, words and decimals are read as the cooking timers read them, seconds left out, the total rounded up to 5 minutes', () => {
    expect(totalTimeFromSteps(card(10, 30), ['Mariner 1 h 15 au frais.', 'Cuire 1 heure à couvert.'])?.text).toBe('2 h 25');
    expect(totalTimeFromSteps(card(10, 20), ['Laisser reposer quarante-cinq minutes.', 'Cuire 20 minutes.'])?.text).toBe('1 h 15');
    expect(totalTimeFromSteps(card(10, 20), ['Mariner 1.5 h au frais. Cuire 20 minutes.'])?.text).toBe('2 h');
    expect(added(['Torréfier 30 secondes.', 'Mariner 30 minutes.', 'Cuire 20 minutes.'])).toEqual(['30 minutes', '20 minutes']);
    expect(totalTimeFromSteps(card(2, 3), ['Réduire 1 à 2 minutes.', 'Laisser tiédir 5 minutes.'])?.text).toBe('10 min');
    expect(totalTimeFromSteps(card(5, 10), ['Mariner 1 h.', 'Cuire 1 min.'])?.text).toBe('1 h 10');
  });

  test('a window planned on its lower bound: « 1 à 12 heures », « 30 minutes à 2 heures »', () => {
    expect(totalTimeFromSteps(card(60, 30), ['Saler et réfrigérer de 1 à 12 heures.', 'Frire 10 minutes.'])).toBeNull();
    expect(totalTimeFromSteps(card(10, 20), ['Laisser mariner 30 minutes à 2 heures.', 'Cuire 20 minutes.'])).toEqual({ minutes: 60, text: '1 h',
      card_minutes: 30, from_steps: ['30 minutes à 2 heures', '20 minutes'] });
  });

  test('a repeat, a part, a clock time, a limit, a moment or a reminder adds nothing', () => {
    expect(totalTimeFromSteps(card(10, 60), ['Mijoter 1 heure en remuant toutes les 10 minutes.'])).toBeNull();
    expect(added(['Mariner 30 minutes.', 'Cuire 25 minutes, dont 10 minutes à couvert.'], card(5, 20))).toEqual(['30 minutes', '25 minutes']);
    expect(added(['Mariner 30 minutes.', 'Servir à 12 h 30 avec le riz.'], card(5, 20))).toEqual(['30 minutes']);
    expect(added(['Réfrigérer au moins 30 minutes (jusqu’à 12 heures).', 'Enfourner 20-25 minutes.'], card(15, 25))).toEqual(['30 minutes', '20-25 minutes']);
    expect(added(['Laisser mariner au moins 1 heure (24 heures au maximum).', 'Sauter 2 minutes.'], card(15, 15))).toEqual(['1 heure', '2 minutes']);
    expect(added(['Mariner 30 min.', 'Cuire 20 minutes.', 'Ajouter les épinards 5 minutes avant la fin.'])).toEqual(['30 min', '20 minutes']);
    expect(added(['Préparer les pickles (2 h à l’avance) : y plonger les carottes pendant 2 heures.', 'Servir.'], card(20, 0))).toEqual(['2 heures']);
    expect(added(['Préparation : 15 min', 'Cuisson : 25 min', 'Mariner 1 heure.', 'Cuire 25 min.'], card(15, 25))).toEqual(['1 heure', '25 min']);
  });

  test('another choice or a moment inside a cooking adds nothing; a sentence that opens on « après » goes on from it', () => {
    expect(totalTimeFromSteps(card(10, 20), ['Cuire à l’air fryer à 220 °C pendant 20 minutes en retournant après 15 minutes.'])).toBeNull();
    expect(added(['Après 10 minutes, ajouter les légumes et cuire encore 15 minutes.'], card(5, 10))).toEqual(['10 minutes', '15 minutes']);
    expect(added(['Mariner 30 min.', 'Cuire 20 minutes au four ou 15 minutes à la poêle.'], card(5, 20))).toEqual(['30 min', '20 minutes']);
    expect(added(['Mariner 30 min.', 'Cuire 10 ou 15 minutes.'], card(5, 5))).toEqual(['30 min', '15 minutes']);
  });

  test('a tip or an option is no step: « Astuce », « Facultatif », « Si possible »', () => {
    expect(added(['Mariner 2 heures minimum.', 'Cuire 40-45 minutes.', 'Astuce : ce curry est encore meilleur après 1-2 h de repos.'], card(30, 50)))
      .toEqual(['2 heures', '40-45 minutes']);
    expect(totalTimeFromSteps(card(15, 45), ['Facultatif : saler les entrecôtes et les réfrigérer une nuit à découvert.', 'Mijoter 15 minutes.'])).toBeNull();
    expect(totalTimeFromSteps(card(10, 30), ['Si possible, couvrir et laisser mariner une nuit au réfrigérateur.', 'Frire 15 minutes.'])).toBeNull();
  });

  test('a task beside another adds only what outlasts it, until « puis »', () => {
    expect(totalTimeFromSteps(card(10, 30), ['Mariner 30 minutes. Pendant ce temps, cuire le riz 15 minutes.', 'Cuire 20 minutes.'])?.minutes).toBe(60);
    expect(totalTimeFromSteps(card(5, 10), ['Cuire les pâtes 10 minutes. Pendant ce temps, préparer la sauce 20 minutes.'])?.minutes).toBe(25);
    expect(totalTimeFromSteps(card(10, 20), ['Mariner 30 min. Pendant ce temps, mélanger 1 c. à soupe d’huile et cuire le riz 10 min.'])).toBeNull();
    expect(added(['Mariner 30 min.', 'Pendant que les pâtes cuisent, faire revenir l’ail 2 minutes, puis mijoter 10 minutes.'], card(5, 5)))
      .toEqual(['30 min', '10 minutes']);
    // « pendant 15 minutes » and a task after the duration are no parallel work.
    expect(totalTimeFromSteps(card(5, 10), ['Mariner 30 min.', 'Cuire pendant quinze minutes.'])?.minutes).toBe(50);
    expect(totalTimeFromSteps(card(5, 5), ['Laisser mijoter 40 minutes pendant que vous préparez la salade.'])?.minutes).toBe(45);
  });

  test('a long wait written without a figure is named apart; a figure is added', () => {
    expect(totalTimeFromSteps(card(15, 45), ['Faire tremper les pois chiches une nuit dans l’eau froide.', 'Les cuire 45 minutes à petit feu.']))
      .toEqual({ minutes: 60, text: '1 h', card_minutes: 60, from_steps: ['45 minutes'], not_counted: ['une nuit'] });
    expect(totalTimeFromSteps(card(15, 45), ['La veille, mettre les pois chiches à tremper.', 'Cuire 45 minutes.'])?.not_counted).toEqual(['la veille']);
    expect(totalTimeFromSteps(card(15, 45), ['Faire tremper 8 h.', 'Cuire 45 minutes.'])?.text).toBe('9 h');
    expect(totalTimeFromSteps(card(10, 15), ['Couvrir et réfrigérer plusieurs heures (idéalement une nuit).', 'Griller 6 minutes.'])?.not_counted)
      .toEqual(['plusieurs heures']);
  });

  test('a night that is only possible, another choice, or no wait at all is not named', () => {
    expect(totalTimeFromSteps(card(15, 30), ['Cuire 30 minutes.', 'Ce plat peut se préparer la veille.'])).toBeNull();
    expect(totalTimeFromSteps(card(40, 30), ['Laisser mariner au moins 30 minutes (ou toute une nuit).', 'Cuire 20 minutes.'])).toBeNull();
    expect(totalTimeFromSteps(card(10, 20), ['Cuire 20 minutes.', 'Se garde plusieurs heures au chaud.'])).toBeNull();
    expect(totalTimeFromSteps(card(30, 30), ['Laisser mariner au frais au moins 4 heures (idéalement une nuit).', 'Frire 10 minutes.']))
      .toEqual({ minutes: 280, text: '4 h 40', card_minutes: 60, from_steps: ['4 heures', '10 minutes'] });
  });
});
