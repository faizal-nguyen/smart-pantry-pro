import {
  EMPTY_SELECTION, MAX_DEVICES, addTerm, kitchenChanged, validDraft, kitchenEquipmentList, kitchenSummary, readKitchen, removeCustom, sameSelection, toggleDevice, validSelection,
} from '../myKitchenModel';

// V11-08 E1 (D2) : ce que « Ma cuisine » lit et écrit dans `settings.equipment`.
test('une liste vide n’est pas renseignée ; les bases ne deviennent pas des tuiles ; un terme inconnu reste tel quel', () => {
  expect(readKitchen([])).toEqual({ declared: false, ids: [], custom: [] });
  expect(readKitchen(['Plaques', 'four', 'Cuiseur à riz', 'wok', 'Déshydrateur', 'déshydrateur ', 'rice cooker'])).toEqual({
    declared: true, ids: ['rice_cooker', 'wok'], custom: ['Déshydrateur'],
  });
});

test('l’écriture met toujours les bases, puis les appareils dans l’ordre du référentiel, puis les termes libres, sans doublon', () => {
  const list = kitchenEquipmentList({ ids: ['wok', 'rice_cooker', 'wok'], custom: ['Déshydrateur', 'deshydrateur', 'mixeur'] });
  expect(list).toEqual(['Plaque de cuisson', 'Four', 'Casserole', 'Poêle', 'Sauteuse', 'Saladier', 'Rice cooker', 'Wok', 'Déshydrateur']);
  expect(kitchenEquipmentList(EMPTY_SELECTION)).toHaveLength(6);
  // Relire ce qu'on écrit redonne la même sélection.
  expect(readKitchen(list)).toEqual({ declared: true, ids: ['rice_cooker', 'wok'], custom: ['Déshydrateur'] });
});

test('« Autre appareil » : un terme connu coche sa tuile, une base est déjà comptée, le reste rejoint « Autres »', () => {
  expect(addTerm(EMPTY_SELECTION, 'Vitaliseur de Marion')).toEqual({ kind: 'device', id: 'steamer', selection: { ids: ['steamer'], custom: [] } });
  expect(addTerm(EMPTY_SELECTION, 'poêle')).toEqual({ kind: 'base', id: 'pan' });
  expect(addTerm(EMPTY_SELECTION, '  Déshydrateur ')).toEqual({ kind: 'custom', term: 'Déshydrateur', selection: { ids: [], custom: ['Déshydrateur'] } });
  expect(addTerm(EMPTY_SELECTION, '  ')).toEqual({ kind: 'empty' });
  expect(removeCustom({ ids: [], custom: ['Déshydrateur'] }, 'deshydrateur')).toEqual({ ids: [], custom: [] });
});

test('cocher, décocher et comparer ne dépendent ni de l’ordre ni de la casse', () => {
  const one = toggleDevice(EMPTY_SELECTION, 'wok');
  expect(one.ids).toEqual(['wok']);
  expect(toggleDevice(one, 'wok').ids).toEqual([]);
  expect(sameSelection({ ids: ['wok', 'rice_cooker'], custom: ['A'] }, { ids: ['rice_cooker', 'wok'], custom: ['a'] })).toBe(true);
  expect(sameSelection({ ids: ['wok'], custom: [] }, EMPTY_SELECTION)).toBe(false);
  expect(MAX_DEVICES).toBe(24);
});

test('un brouillon illisible est ignoré ; un brouillon valide est nettoyé', () => {
  expect(validSelection(null)).toBeNull();
  expect(validSelection({ ids: 'wok', custom: [] })).toBeNull();
  expect(validSelection({ ids: [1], custom: [] })).toBeNull();
  expect(validSelection({ ids: ['wok', 'inconnu', 'stove'], custom: ['rice cooker', 'Déshydrateur'] })).toEqual({ ids: ['wok'], custom: ['Déshydrateur'] });
  // Une base n'est jamais une tuile : le brouillon l'écarte, l'écriture la remet d'office.
});

test('la ligne du Profil dit l’état réel', () => {
  expect(kitchenSummary(undefined)).toBeUndefined();
  expect(kitchenSummary([])).toBe('À renseigner');
  expect(kitchenSummary(['four', 'plaque'])).toBe('Les bases');
  expect(kitchenSummary(['four', 'wok'])).toBe('1 appareil');
  expect(kitchenSummary(['wok', 'rice cooker', 'Déshydrateur'])).toBe('3 appareils');
});

test('le brouillon garde le matériel de départ, comparé sans tenir compte de l’écriture', () => {
  expect(validDraft({ ids: ['wok'], custom: [] })).toBeNull();
  expect(validDraft({ ids: ['wok'], custom: [], base: ['four'] })).toEqual({ ids: ['wok'], custom: [], base: ['four'] });
  expect(kitchenChanged(['four', 'wok'], ['Four', 'Plaque de cuisson', 'Wok'])).toBe(false);
  expect(kitchenChanged(['four'], ['four', 'wok'])).toBe(true);
  // Passer de « non renseigné » à « les bases » est un changement.
  expect(kitchenChanged([], ['four'])).toBe(true);
});
