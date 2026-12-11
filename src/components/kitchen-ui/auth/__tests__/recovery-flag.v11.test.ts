import { clearRecovery, hasAccessToken, isRecoveryLink, isRecoveryPending, noteRecoveryFromUrl } from '../recoveryFlag';

// Seul un lien de réinitialisation valide, ouvert dans cet onglet, pose l'indicateur.
beforeEach(() => sessionStorage.clear());

test('un lien de récupération avec ses jetons est reconnu ; un lien en erreur ou d’un autre type ne l’est pas', () => {
  expect(isRecoveryLink('#access_token=a&refresh_token=b&type=recovery')).toBe(true);
  expect(isRecoveryLink('#access_token=a&type=signup')).toBe(false);
  expect(isRecoveryLink('#type=recovery')).toBe(false);
  expect(isRecoveryLink('#error=access_denied&error_code=otp_expired')).toBe(false);
  expect(hasAccessToken('#access_token=a&type=recovery')).toBe(true);
  expect(hasAccessToken('')).toBe(false);
});

test('l’indicateur se pose depuis l’adresse, se lit, puis s’efface', () => {
  noteRecoveryFromUrl('#access_token=a&type=signup');
  expect(isRecoveryPending()).toBe(false);
  noteRecoveryFromUrl('#access_token=a&type=recovery');
  expect(isRecoveryPending()).toBe(true);
  clearRecovery();
  expect(isRecoveryPending()).toBe(false);
});
