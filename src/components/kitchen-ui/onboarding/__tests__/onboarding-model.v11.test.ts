import { BASE_EQUIPMENT_IDS, emptyNutritionProfile, equipmentById } from '@smart/shared';
import {
  applyOnboarding,
  firstLaunchNeeded,
  INITIAL_ONBOARDING,
  neighbourStep,
  ONBOARDING_DEVICES,
  onboardingSummary,
  peopleFor,
  profileNeedsReview,
  validOnboarding,
} from '../onboardingModel';
import { MAX_EQUIPMENT_TERMS } from '../../my-kitchen/myKitchenModel';

// PRP V11-08 D7 et décisions du 2026-12-10 : le premier lancement de la nouvelle interface.
const BASE_LABELS = BASE_EQUIPMENT_IDS.map(id => equipmentById(id)!.label);

test('un état gardé illisible ou douteux reprend au début, et les réponses inconnues sont écartées', () => {
  expect(validOnboarding(null)).toEqual(INITIAL_ONBOARDING);
  expect(validOnboarding('texte')).toEqual(INITIAL_ONBOARDING);
  expect(validOnboarding({ status: 'in_progress', step: 3, answers: {} })).toEqual(INITIAL_ONBOARDING);
  expect(validOnboarding({ status: 'en cours', step: 'tastes', answers: {} })).toEqual(INITIAL_ONBOARDING);
  expect(validOnboarding({ status: 'in_progress', step: 'kitchen', answers: { people: 40, tastes: ['quick', 'batch'], devices: ['wok', 'stove', 'inconnu'] } }))
    .toEqual({ status: 'in_progress', step: 'kitchen', answers: { people: 8, tastes: ['quick'], devices: ['wok'] } });
});

test('la reprise se fait par identifiant d’étape, bornée aux deux extrémités', () => {
  expect(neighbourStep('welcome', -1)).toBe('welcome');
  expect(neighbourStep('tastes', 1)).toBe('kitchen');
  expect(neighbourStep('first-stock', 1)).toBe('first-stock');
});

test('les appareils proposés sont les appareils courants du référentiel, sans ustensile de base (D7 : 11 à 16)', () => {
  expect(ONBOARDING_DEVICES.length).toBeGreaterThanOrEqual(11);
  expect(ONBOARDING_DEVICES.length).toBeLessThanOrEqual(16);
  expect(ONBOARDING_DEVICES.every(entry => !entry.base)).toBe(true);
});

test('les envies s’ajoutent au profil sans rien retirer, avec l’accord et les portions', () => {
  const current = { ...emptyNutritionProfile(), goals: ['anti_waste' as const], diets: ['halal' as const], likedIngredients: ['citron'], allergies: ['arachide'] };
  const next = applyOnboarding(current, { people: 3, tastes: ['quick', 'no-pork', 'asian', 'fish'], devices: [] });
  expect(next.consent).toBe(true);
  expect(next.usualServings).toBe(3);
  expect(next.goals).toEqual(['anti_waste', 'quick']);
  expect(next.diets).toEqual(['halal', 'no_pork']);
  expect(next.cuisines).toContain('Coréenne');
  expect(next.likedIngredients).toEqual(['citron', 'poisson', 'saumon', 'thon', 'cabillaud']);
  expect(next.allergies).toEqual(['arachide']);
  // L'original n'est pas modifié.
  expect(current.goals).toEqual(['anti_waste']);
});

test('sans appareil coché, le matériel reste non renseigné ; avec, il garde les bases, l’existant et les termes libres', () => {
  expect(applyOnboarding(emptyNutritionProfile(), { people: 2, tastes: [], devices: [] }).equipment).toEqual([]);
  const current = { ...emptyNutritionProfile(), equipment: [...BASE_LABELS, 'Wok', 'Moulin indien'] };
  expect(applyOnboarding(current, { people: 2, tastes: [], devices: ['rice_cooker'] }).equipment)
    .toEqual([...BASE_LABELS, 'Rice cooker', 'Wok', 'Moulin indien']);
});

test('l’écran d’accord dit simplement ce qui est enregistré', () => {
  expect(onboardingSummary({ people: 1, tastes: [], devices: [] }))
    .toEqual(['Portions pour 1 personne', 'Aucune envie particulière', 'Matériel à renseigner plus tard']);
  expect(onboardingSummary({ people: 4, tastes: ['quick', 'spicy'], devices: ['wok'] }))
    .toEqual(['Portions pour 4 personnes', 'Tes envies : Rapide en semaine, Épicé', 'Ton matériel : Wok']);
});

test('seul un compte sans profil, qui n’a ni terminé ni passé l’accueil, y est envoyé', () => {
  expect(firstLaunchNeeded('empty', 'in_progress')).toBe(true);
  expect(firstLaunchNeeded('empty', 'completed')).toBe(false);
  expect(firstLaunchNeeded('empty', 'skipped')).toBe(false);
  expect(firstLaunchNeeded('explicit', 'in_progress')).toBe(false);
  expect(firstLaunchNeeded('legacy_server', 'in_progress')).toBe(false);
});

test('sans réponse, le nombre de personnes est celui du profil (borné), sinon 2', () => {
  expect(peopleFor({ people: null, tastes: [], devices: [] })).toBe(2);
  expect(peopleFor({ people: null, tastes: [], devices: [] }, { usualServings: 4 })).toBe(4);
  expect(peopleFor({ people: null, tastes: [], devices: [] }, { usualServings: 20 })).toBe(8);
  expect(peopleFor({ people: 3, tastes: [], devices: [] }, { usualServings: 6 })).toBe(3);
  expect(applyOnboarding({ ...emptyNutritionProfile(), usualServings: 6 }, { people: null, tastes: [], devices: [] }).usualServings).toBe(6);
});

test('un profil jamais confirmé (anciennes préférences, import) passe par l’éditeur avant l’accueil', () => {
  expect(profileNeedsReview('empty', false, false)).toBe(false);
  expect(profileNeedsReview('explicit', true, false)).toBe(false);
  expect(profileNeedsReview('legacy_server', false, false)).toBe(true);
  expect(profileNeedsReview('empty', false, true)).toBe(true);
  expect(profileNeedsReview('explicit', false, false)).toBe(true);
});

test('le matériel reste dans la limite du profil, termes libres compris', () => {
  const custom = Array.from({ length: 20 }, (_, i) => `Appareil maison ${i + 1}`);
  const current = { ...emptyNutritionProfile(), equipment: [...BASE_LABELS, ...custom] };
  const devices = ONBOARDING_DEVICES.map(entry => entry.id);
  const equipment = applyOnboarding(current, { people: 2, tastes: [], devices }).equipment;
  expect(equipment.length).toBeLessThanOrEqual(MAX_EQUIPMENT_TERMS);
  expect(equipment).toEqual(expect.arrayContaining(custom));
});
