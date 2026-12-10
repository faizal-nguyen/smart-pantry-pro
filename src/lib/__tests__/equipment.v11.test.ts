import { BASE_EQUIPMENT_IDS, EQUIPMENT, equipmentCoverage, equipmentFromTerm, equipmentLabel, isBaseEquipment, recipeEquipmentState } from '@smart/shared';

// V11-08 E0 : le référentiel du matériel (D1) et les ustensiles de base (D3).
test('les 13 clés de l’ancienne normalisation du moteur gardent leur identifiant', () => {
  const legacy: Record<string, string> = {
    four: 'oven', oven: 'oven', plaque: 'stove', 'plaque de cuisson': 'stove', stove: 'stove', mixeur: 'blender', blender: 'blender',
    'micro ondes': 'microwave', microwave: 'microwave', poele: 'pan', pan: 'pan', casserole: 'pot', pot: 'pot',
  };
  for (const [term, id] of Object.entries(legacy)) expect([term, equipmentFromTerm(term)]).toEqual([term, id]);
});

test('accents, casse, tirets, pluriels et anglais désignent le même appareil', () => {
  expect(equipmentFromTerm('Rice cooker')).toBe('rice_cooker');
  expect(equipmentFromTerm('cuiseur à riz')).toBe('rice_cooker');
  expect(equipmentFromTerm('rice_cooker')).toBe('rice_cooker');
  expect(equipmentFromTerm('Vitaliseur de Marion')).toBe('steamer');
  expect(equipmentFromTerm('Micro-ondes')).toBe('microwave');
  expect(equipmentFromTerm('  POÊLES ')).toBe('pan');
  expect(equipmentFromTerm('Plaques de cuisson')).toBe('stove');
  expect(equipmentFromTerm('Crêpière')).toBe('crepe_maker');
  expect(equipmentFromTerm('cocotte-minute')).toBe('pressure_cooker');
  expect(equipmentFromTerm('cocotte')).toBe('dutch_oven');
});

test('un terme inconnu ou ambigu reste inconnu', () => {
  expect(equipmentFromTerm('déshydrateur')).toBeNull();
  expect(equipmentFromTerm('grill')).toBeNull();
  expect(equipmentFromTerm('   ')).toBeNull();
});

test('le matériel des recettes classiques est entièrement reconnu', () => {
  const classics = ['plaque', 'casserole', 'four', 'poêle', 'sauteuse', 'cocotte', 'chalumeau', 'batteur'];
  expect(classics.map(equipmentFromTerm)).toEqual(['stove', 'pot', 'oven', 'pan', 'saute_pan', 'dutch_oven', 'kitchen_torch', 'hand_mixer']);
});

test('les ustensiles de base sont les six de la spec, et seulement eux', () => {
  expect([...BASE_EQUIPMENT_IDS].sort()).toEqual(['oven', 'pan', 'pot', 'salad_bowl', 'saute_pan', 'stove']);
  expect(isBaseEquipment('Plaques')).toBe(true);
  expect(isBaseEquipment('sauteuse')).toBe(true);
  expect(isBaseEquipment('cocotte')).toBe(false);
  expect(isBaseEquipment('déshydrateur')).toBe(false);
});

test('identifiants uniques, icônes existantes, libellés affichés', () => {
  expect(new Set(EQUIPMENT.map(entry => entry.id)).size).toBe(EQUIPMENT.length);
  expect(EQUIPMENT.length).toBeGreaterThanOrEqual(35);
  const fs = jest.requireActual<typeof import('node:fs')>('node:fs');
  for (const entry of EQUIPMENT) expect([entry.id, fs.existsSync(`public/emoji/${entry.icon}.webp`)]).toEqual([entry.id, true]);
  expect(equipmentLabel('cuiseur a riz')).toBe('Rice cooker');
  expect(equipmentLabel(' Déshydrateur ')).toBe('Déshydrateur');
});

test('les trois états du matériel d’une recette (D3)', () => {
  expect(recipeEquipmentState(null)).toBe('unknown');
  expect(recipeEquipmentState(undefined)).toBe('unknown');
  expect(recipeEquipmentState([])).toBe('none');
  expect(recipeEquipmentState(['  '])).toBe('none');
  expect(recipeEquipmentState(['four'])).toBe('listed');
});

test('la couverture compte les états et regroupe les écritures d’un même terme', () => {
  const coverage = equipmentCoverage([null, [], ['Plaque', 'four'], ['plaque', 'Déshydrateur'], undefined]);
  expect(coverage).toMatchObject({ total: 5, unknown: 2, none: 1, listed: 2 });
  expect(coverage.terms).toEqual([
    { term: 'Plaque', id: 'stove', count: 2 },
    { term: 'Déshydrateur', id: null, count: 1 },
    { term: 'four', id: 'oven', count: 1 },
  ]);
});

test('un Cookeo cuit sous pression : il compte comme un autocuiseur, pas comme un robot cuiseur', () => {
  expect(equipmentFromTerm('Cookeo')).toBe('pressure_cooker');
  expect(equipmentFromTerm('Thermomix')).toBe('multicooker');
});
