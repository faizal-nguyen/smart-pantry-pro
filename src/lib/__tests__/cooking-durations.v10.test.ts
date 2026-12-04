import { cookingDurationLabel, findCookingDurations } from '@smart/shared';

// V11-03 E5: a duration written in a step proposes a timer; nothing starts by itself.
const found = (text: string) => findCookingDurations(text).map(({ text: span, minMinutes, maxMinutes }) => ({ span, minMinutes, ...(maxMinutes === undefined ? {} : { maxMinutes }) }));

describe('findCookingDurations — durations written in French steps', () => {
  test.each([
    ['Cuire 10 min.', '10 min', 10],
    ['Laisser reposer 10 minutes', '10 minutes', 10],
    ['Mijoter 10 mn', '10 mn', 10],
    ['Cuire 1 h 30 au four', '1 h 30', 90],
    ['Cuire 1h30 au four', '1h30', 90],
    ['Laisser lever 1 heure', '1 heure', 60],
    ['Laisser lever une heure', 'une heure', 60],
    ['Cuire 1 h', '1 h', 60],
    ['Mariner 2 heures au frais', '2 heures', 120],
    ['Cuire 1 h 15 min', '1 h 15 min', 75],
    ['Cuire 1,5 heure', '1,5 heure', 90],
    ['Cuire 1.5 h', '1.5 h', 90],
    ['Fouetter 30 secondes', '30 secondes', 0.5],
    ['Mixer 2 min 30', '2 min 30', 2.5],
    ['Compter deux minutes', 'deux minutes', 2],
    ['Laisser reposer une demi-heure', 'une demi-heure', 30],
    ['Laisser reposer un quart d’heure', 'un quart d’heure', 15],
    ["Attendre un quart d'heure", "un quart d'heure", 15],
    ['Cuire trois quarts d’heure', 'trois quarts d’heure', 45],
    ['Cuire 1 heure et demie', '1 heure et demie', 90],
  ])('« %s » gives « %s », %s min', (text, span, minutes) => {
    expect(found(text)).toEqual([{ span, minMinutes: minutes }]);
  });

  test.each([
    ['Cuire 20 à 25 minutes', '20 à 25 minutes', 20, 25],
    ['Cuire 20-25 min', '20-25 min', 20, 25],
    ['Cuire 20 – 25 min', '20 – 25 min', 20, 25],
    ['Cuire entre 20 et 25 minutes', 'entre 20 et 25 minutes', 20, 25],
    ['Saisir 1 à 2 minutes', '1 à 2 minutes', 1, 2],
    ['Cuire 1 h à 1 h 30', '1 h à 1 h 30', 60, 90],
    ['Cuire 45 minutes à 1 heure', '45 minutes à 1 heure', 45, 60],
  ])('a range « %s » keeps both bounds, the lower one first', (text, span, low, high) => {
    expect(found(text)).toEqual([{ span, minMinutes: low, maxMinutes: high }]);
  });

  test.each([
    'Laisser reposer quelques minutes',
    'Mariner plusieurs heures',
    'Préchauffer le four à 180 °C',
    'Préchauffer à 200°C',
    'Ajouter 200 g de farine',
    'Four th. 6',
    'Four thermostat 7',
    'Ajouter 2 cuillères de sucre',
    'Ajouter 2 c. à soupe d’huile',
    'Pour 4 personnes',
    'Battre 3 œufs',
    'Mélanger minutieusement',
    'Ajouter 5 haricots',
    'Laisser reposer une nuit',
    'Ajouter 2 sachets de levure',
    'Cuire 0 min',
    'Compter 20 min/500 g',
  ])('« %s » holds no duration', text => {
    expect(found(text)).toEqual([]);
  });

  // Review 2026-12-04: « quarante-cinq minutes » read as 5 to 40, « 1/2 heure » as 2 hours.
  test.each([
    ['Cuire quarante-cinq minutes', 'quarante-cinq minutes', 45],
    ['Cuire vingt-cinq minutes', 'vingt-cinq minutes', 25],
    ['Cuire vingt et une minutes', 'vingt et une minutes', 21],
    ['Cuire dix-huit minutes', 'dix-huit minutes', 18],
    ['Cuire seize minutes', 'seize minutes', 16],
    ['Cuire treize minutes', 'treize minutes', 13],
    ['Cuire soixante-quinze minutes', 'soixante-quinze minutes', 75],
    ['Cuire quatre-vingt-dix minutes', 'quatre-vingt-dix minutes', 90],
    ['Cuire 1/2 heure', '1/2 heure', 30],
    ['Cuire ½ heure', '½ heure', 30],
    ['Cuire 1/4 h', '1/4 h', 15],
    ['Cuire 3/4 d’heure', '3/4 d’heure', 45],
    ['Cuire 2 h 1/2', '2 h 1/2', 150],
    ['Cuire 1 h ½', '1 h ½', 90],
  ])('a compound number or a fraction: « %s » gives « %s », %s min', (text, span, minutes) => {
    expect(found(text)).toEqual([{ span, minMinutes: minutes }]);
  });

  test('a range in words keeps a compound bound whole', () => {
    expect(found('Cuire vingt à vingt-cinq minutes')).toEqual([{ span: 'vingt à vingt-cinq minutes', minMinutes: 20, maxMinutes: 25 }]);
    expect(found('Cuire 20-25 min')).toEqual([{ span: '20-25 min', minMinutes: 20, maxMinutes: 25 }]);
  });

  test('a fraction never lends its digits to a duration', () => {
    expect(found('Ajouter 1/2 verre de lait')).toEqual([]);
    expect(found('Ajouter 3/4 de la crème')).toEqual([]);
  });

  test('a temperature and a thermostat next to a duration are left out', () => {
    expect(found('Préchauffer à 180 °C (th. 6) puis cuire 25 min')).toEqual([{ span: '25 min', minMinutes: 25 }]);
  });

  test('a clock time is a known false positive, kept', () => {
    expect(found('Servir à 12 h 30')).toEqual([{ span: '12 h 30', minMinutes: 750 }]);
  });

  test('real steps with several durations, in their order', () => {
    const step = 'Dans une poêle, cuire la pâte de piment à feu moyen-doux pendant 1 à 2 minutes. Ajouter la pâte d\'aromates mixée et cuire à feu doux pendant 15 minutes en remuant continuellement.';
    expect(found(step)).toEqual([{ span: '1 à 2 minutes', minMinutes: 1, maxMinutes: 2 }, { span: '15 minutes', minMinutes: 15 }]);
    expect(found('Enfourner les cuisses de poulet 30 minutes à 200°C, ou jusqu\'à coloration.')).toEqual([{ span: '30 minutes', minMinutes: 30 }]);
  });

  test('each match slices the step exactly at its index', () => {
    const step = 'Cuire 1h30, puis entre 20 et 25 minutes à 180 °C. Laisser reposer une demi-heure et servir après 2 min 30.';
    const durations = findCookingDurations(step);
    expect(durations).toHaveLength(4);
    for (const duration of durations) expect(step.slice(duration.index, duration.index + duration.text.length)).toBe(duration.text);
    expect(durations.map(duration => duration.index)).toEqual([...durations.map(duration => duration.index)].sort((a, b) => a - b));
  });

  test('empty and unrelated texts', () => {
    expect(findCookingDurations('')).toEqual([]);
    expect(findCookingDurations('Servir chaud.')).toEqual([]);
  });
});

describe('cookingDurationLabel — what the timer is for', () => {
  test('the clause around the duration, capitalised', () => {
    const step = 'Placer les cuisses dans la sauce. Mijoter 5 minutes. Transférer le poulet.';
    const [duration] = findCookingDurations(step);
    expect(cookingDurationLabel(step, duration)).toBe('Mijoter 5 minutes');
  });

  test('a long clause keeps the words just before the duration, after an ellipsis, 60 characters at most', () => {
    const step = 'Cuire les cuisses de poulet marinées et bien égouttées à la vapeur douce pendant 15 minutes puis réserver.';
    const [duration] = findCookingDurations(step);
    const label = cookingDurationLabel(step, duration);
    expect(label.startsWith('…')).toBe(true);
    expect(label.endsWith('pendant 15 minutes')).toBe(true);
    expect(label.length).toBeLessThanOrEqual(60);
  });

  test('a decimal point is not the end of a clause', () => {
    const step = 'Cuire 1.5 h au four.';
    const [duration] = findCookingDurations(step);
    expect(cookingDurationLabel(step, duration)).toBe('Cuire 1.5 h au four');
  });

  test('a comma ends a clause', () => {
    const step = 'Saisir la viande, puis cuire 20 min à couvert, et servir.';
    const [duration] = findCookingDurations(step);
    expect(cookingDurationLabel(step, duration)).toBe('Puis cuire 20 min à couvert');
  });
});
