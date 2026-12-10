import { emptyNutritionProfile, type NutritionProfile } from '@smart/shared';
import { foodProfileSummary, notificationsSummary, profileInitial, profileName } from '../profileLook';

const profile = (version: number, extra: Partial<NutritionProfile['settings']> = {}) =>
  ({ user_id: 'A', version, schema_version: 1, settings: { ...emptyNutritionProfile(), ...extra }, origin: 'explicit', updated_at: null }) as unknown as NutritionProfile;

test('le profil alimentaire : rien tant qu’il n’est pas lu, « À compléter » sans accord, puis les portions habituelles', () => {
  expect(foodProfileSummary(undefined)).toBeUndefined();
  expect(foodProfileSummary(profile(0, { consent: true, usualServings: 4 }))).toBe('À compléter');
  expect(foodProfileSummary(profile(2, { consent: false, usualServings: 4 }))).toBe('À compléter');
  expect(foodProfileSummary(profile(2, { consent: true, usualServings: 1 }))).toBe('1 portion');
  expect(foodProfileSummary(profile(2, { consent: true, usualServings: 3 }))).toBe('3 portions');
  expect(foodProfileSummary(profile(2, { consent: true, usualServings: null }))).toBeUndefined();
});

test('les notifications : un refus de l’appareil passe avant le réglage de l’app, puis ce qui part vraiment', () => {
  const reminders = { expiryReminders: true, shoppingReminders: false };
  expect(notificationsSummary({ enabled: true, permission: 'denied', ...reminders })).toBe('Refusées');
  expect(notificationsSummary({ enabled: true, permission: 'granted', ...reminders })).toBe('Activées');
  expect(notificationsSummary({ enabled: false, permission: 'default', ...reminders })).toBe('Désactivées');
  expect(notificationsSummary({ enabled: true, permission: 'granted', expiryReminders: false, shoppingReminders: false })).toBe('Aucun rappel');
});

test('le nom et l’initiale suivent la barre du haut : le nom choisi, sinon l’adresse', () => {
  expect(profileName({ user_metadata: { full_name: '  Zoé ' } })).toBe('Zoé');
  expect(profileName({ user_metadata: { full_name: '   ' } })).toBeNull();
  expect(profileInitial({ user_metadata: { full_name: 'émile' }, email: 'x@example.invalid' })).toBe('É');
  expect(profileInitial({ user_metadata: {}, email: 'zoe@example.invalid' })).toBe('Z');
  expect(profileInitial({ user_metadata: {}, email: undefined })).toBe('K');
});
