import { BASE_EQUIPMENT_IDS, EQUIPMENT, equipmentById, type NutritionProfileSettings } from '@smart/shared';
import { kitchenEquipmentList, MAX_EQUIPMENT_TERMS, readKitchen } from '../my-kitchen/myKitchenModel';

/**
 * Premier lancement de la nouvelle interface (PRP V11-08 D7) : cinq étapes, reprises par leur identifiant et
 * jamais par leur numéro, pour qu'ajouter une étape ne décale personne.
 */
export const ONBOARDING_STEPS = ['welcome', 'household', 'tastes', 'kitchen', 'first-stock'] as const;
export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number];

export const MIN_PEOPLE = 1;
export const MAX_PEOPLE = 8;
const DEFAULT_PEOPLE = 2;

/** Ce que l'envie ajoute au profil. Chaque envie ajoute, aucune ne retire ce que le profil contient déjà. */
interface TasteEffect {
  goals?: NutritionProfileSettings['goals'];
  diets?: NutritionProfileSettings['diets'];
  cuisines?: string[];
  liked?: string[];
}

export interface Taste {
  id: string;
  label: string;
  emoji: string;
  effect: TasteEffect;
}

/**
 * Les envies de la maquette validée. « Cuisine asiatique » couvre les catégories de la bibliothèque, qui sont
 * nommées par pays ; « Poisson » nomme les poissons courants, car un ingrédient aimé se cherche mot pour mot.
 */
export const TASTES: readonly Taste[] = [
  { id: 'vegetables', label: 'Plus de légumes', emoji: 'broccoli', effect: { goals: ['vegetables'] } },
  { id: 'quick', label: 'Rapide en semaine', emoji: 'stopwatch', effect: { goals: ['quick'] } },
  { id: 'spicy', label: 'Épicé', emoji: 'pepper', effect: { liked: ['piment'] } },
  { id: 'fish', label: 'Poisson', emoji: 'fish', effect: { liked: ['poisson', 'saumon', 'thon', 'cabillaud'] } },
  {
    id: 'asian', label: 'Cuisine asiatique', emoji: 'noodles',
    effect: { cuisines: ['Asiatique', 'Japonaise', 'Coréenne', 'Chinoise', 'Thaïlandaise', 'Vietnamienne', 'Malaisienne', 'Indonésienne'] },
  },
  { id: 'no-pork', label: 'Sans porc', emoji: 'salad', effect: { diets: ['no_pork'] } },
  { id: 'lactose-free', label: 'Sans lactose', emoji: 'milk', effect: { diets: ['lactose_free'] } },
];

/** Les appareils courants proposés au premier lancement (D7 : 11 à 16). */
export const ONBOARDING_DEVICES = EQUIPMENT.filter(entry => entry.popular && !entry.base);

export type OnboardingStatus = 'in_progress' | 'completed' | 'skipped';

export interface OnboardingAnswers {
  /** `null` tant que la personne n'y a pas touché : le profil (ou 2) fait foi. */
  people: number | null;
  tastes: string[];
  devices: string[];
}

export interface OnboardingState {
  status: OnboardingStatus;
  step: OnboardingStepId;
  answers: OnboardingAnswers;
}

export const INITIAL_ONBOARDING: OnboardingState = {
  status: 'in_progress',
  step: 'welcome',
  answers: { people: null, tastes: [], devices: [] },
};

const isStep = (value: unknown): value is OnboardingStepId => ONBOARDING_STEPS.includes(value as OnboardingStepId);
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string');

/** Un état gardé sur l'appareil, relu sans confiance : une valeur douteuse reprend au début. */
export function validOnboarding(value: unknown): OnboardingState {
  if (!value || typeof value !== 'object') return INITIAL_ONBOARDING;
  const { status, step, answers } = value as Partial<OnboardingState>;
  if (!['in_progress', 'completed', 'skipped'].includes(status as string) || !isStep(step) || !answers) return INITIAL_ONBOARDING;
  const people = Number.isInteger(answers.people) ? clampPeople(answers.people as number) : null;
  const tastes = strings(answers.tastes) ? TASTES.filter(taste => answers.tastes.includes(taste.id)).map(taste => taste.id) : [];
  const devices = strings(answers.devices) ? ONBOARDING_DEVICES.filter(entry => answers.devices.includes(entry.id)).map(entry => entry.id) : [];
  return { status: status as OnboardingStatus, step, answers: { people, tastes, devices } };
}

const clampPeople = (value: number) => Math.min(MAX_PEOPLE, Math.max(MIN_PEOPLE, value));

/** Le nombre de personnes affiché et enregistré : la réponse, sinon celui du profil, sinon 2. */
export function peopleFor(answers: OnboardingAnswers, current?: Pick<NutritionProfileSettings, 'usualServings'>): number {
  return answers.people ?? clampPeople(current?.usualServings ?? DEFAULT_PEOPLE);
}

export function stepIndex(step: OnboardingStepId): number {
  return ONBOARDING_STEPS.indexOf(step);
}

/** L'étape voisine, bornée aux deux extrémités. */
export function neighbourStep(step: OnboardingStepId, delta: 1 | -1): OnboardingStepId {
  const index = Math.min(ONBOARDING_STEPS.length - 1, Math.max(0, stepIndex(step) + delta));
  return ONBOARDING_STEPS[index];
}

export function toggled(list: readonly string[], id: string): string[] {
  return list.includes(id) ? list.filter(item => item !== id) : [...list, id];
}

/** La limite d'une liste de termes du profil (`NutritionProfileSettingsSchema`). */
const MAX_PROFILE_TERMS = 30;

const union = <T,>(current: readonly T[], added: readonly T[]): T[] => [...new Set([...current, ...added])];

/**
 * Le profil après le premier lancement. Les réponses s'ajoutent au profil sans rien en retirer ; sans appareil
 * coché, le matériel reste tel quel, donc « non renseigné » pour un profil neuf (D7). L'accord est donné par
 * l'écran qui liste ce qui est enregistré.
 */
export function applyOnboarding(current: NutritionProfileSettings, answers: OnboardingAnswers): NutritionProfileSettings {
  const effects = TASTES.filter(taste => answers.tastes.includes(taste.id)).map(taste => taste.effect);
  const kitchen = readKitchen(current.equipment);
  const devices = answers.devices.filter(id => !!equipmentById(id));
  // La liste reste dans la limite du profil : les bases et les termes libres d'abord, puis les appareils.
  const room = Math.max(0, MAX_EQUIPMENT_TERMS - BASE_EQUIPMENT_IDS.length - kitchen.custom.length);
  const equipment = devices.length
    ? kitchenEquipmentList({ ids: union(kitchen.ids, devices).slice(0, room), custom: kitchen.custom })
    : current.equipment;
  return {
    ...current,
    consent: true,
    usualServings: peopleFor(answers, current),
    goals: union(current.goals, effects.flatMap(effect => effect.goals ?? [])),
    diets: union(current.diets, effects.flatMap(effect => effect.diets ?? [])),
    cuisines: union(current.cuisines, effects.flatMap(effect => effect.cuisines ?? [])).slice(0, MAX_PROFILE_TERMS),
    likedIngredients: union(current.likedIngredients, effects.flatMap(effect => effect.liked ?? [])).slice(0, MAX_PROFILE_TERMS),
    equipment,
  };
}

/** Les lignes de l'écran d'accord : ce que le profil retiendra, dit simplement. */
export function onboardingSummary(answers: OnboardingAnswers, current?: Pick<NutritionProfileSettings, 'usualServings'>): string[] {
  const people = peopleFor(answers, current);
  const tastes = TASTES.filter(taste => answers.tastes.includes(taste.id)).map(taste => taste.label);
  const devices = ONBOARDING_DEVICES.filter(entry => answers.devices.includes(entry.id)).map(entry => entry.label);
  return [
    `Portions pour ${people} ${people > 1 ? 'personnes' : 'personne'}`,
    tastes.length ? `Tes envies : ${tastes.join(', ')}` : 'Aucune envie particulière',
    devices.length ? `Ton matériel : ${devices.join(', ')}` : 'Matériel à renseigner plus tard',
  ];
}

/**
 * Un compte sans profil ni préférences anciennes (origine « empty ») est envoyé au premier lancement tant qu'il
 * ne l'a ni terminé ni passé (décision du 2026-12-10). Un premier lancement commencé reprend à son étape.
 */
export function firstLaunchNeeded(origin: string, status: OnboardingStatus): boolean {
  return origin === 'empty' && status === 'in_progress';
}

/**
 * Un profil dont une partie n'a jamais été confirmée (anciennes préférences du serveur, import en attente) : l'écran
 * d'accord ne cite que les réponses de l'accueil, il ne peut donc pas valoir accord pour le reste. On renvoie d'abord
 * vers l'éditeur du profil, comme « Ma cuisine ».
 */
export function profileNeedsReview(origin: string, consent: boolean, legacyServerPresent: boolean): boolean {
  return legacyServerPresent || origin === 'legacy_server' || (origin !== 'empty' && !consent);
}
