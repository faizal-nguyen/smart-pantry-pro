import { authErrorMessage, authFieldErrors, confirmationRedirect, LINK_EXPIRED_ERROR, linkProblem, OFFLINE_ERROR, resetRedirect, UNEXPECTED_ERROR } from '../authModel';

// La connexion de la nouvelle interface : refus traduits, champs vérifiés avant l'envoi, lien de retour.
test('les refus du serveur sont reconnus par leur code, puis par leur texte ; le texte brut n’est jamais montré', () => {
  expect(authErrorMessage({ code: 'invalid_credentials', message: 'Invalid login credentials' })).toBe('E-mail ou mot de passe incorrect.');
  expect(authErrorMessage({ message: 'Invalid login credentials' })).toBe('E-mail ou mot de passe incorrect.');
  expect(authErrorMessage(new Error('Email not confirmed'))).toMatch(/^Confirme d’abord ton e-mail/);
  expect(authErrorMessage({ code: 'user_already_exists', message: 'User already registered' })).toMatch(/Un compte existe déjà/);
  expect(authErrorMessage({ code: 'email_address_invalid', message: 'Email address "x@gmial.con" is invalid' })).toBe('Cette adresse e-mail n’est pas valide.');
  expect(authErrorMessage({ code: 'signup_disabled', message: 'Signups not allowed for this instance' })).toBe('Les inscriptions sont fermées pour le moment.');
  expect(authErrorMessage({ code: 'email_address_not_authorized', message: 'Email address not authorized' })).toBe('Impossible d’envoyer un e-mail à cette adresse pour le moment.');
  expect(authErrorMessage({ code: 'over_request_rate_limit', message: 'Request rate limit reached' })).toMatch(/Trop de tentatives/);
  expect(authErrorMessage({ code: 'database_error', message: 'Database error saving new user' })).toBe(UNEXPECTED_ERROR);
  expect(authErrorMessage('texte')).toBe(UNEXPECTED_ERROR);
  expect(authErrorMessage(null)).toBe(UNEXPECTED_ERROR);
});

test('un mot de passe refusé dit ce que le serveur exige, sans le supposer', () => {
  expect(authErrorMessage({ code: 'weak_password', message: 'Password should be at least 8 characters.', reasons: ['length'] }))
    .toBe('Le mot de passe doit contenir au moins 8 caractères.');
  expect(authErrorMessage({ code: 'weak_password', message: 'Password is known to be weak and easy to guess', reasons: ['pwned'] }))
    .toBe('Ce mot de passe est trop courant : choisis-en un autre.');
  expect(authErrorMessage({ code: 'weak_password', message: 'Password should contain at least one character of each: …', reasons: ['characters'] }))
    .toBe('Ce mot de passe est trop simple : mêle lettres, chiffres et symboles.');
});

test('trop d’e-mails envoyés : le délai du serveur quand il le donne', () => {
  expect(authErrorMessage({ code: 'over_email_send_rate_limit', message: 'For security purposes, you can only request this after 42 seconds.' }))
    .toBe('Patiente 42 secondes avant de redemander un e-mail.');
  expect(authErrorMessage({ code: 'over_email_send_rate_limit', message: 'email rate limit exceeded' })).toMatch(/jusqu’à une heure/);
});

test('un réseau coupé, rendu ou levé, dit qu’on est hors ligne', () => {
  expect(authErrorMessage({ name: 'AuthRetryableFetchError', message: 'Load failed', status: 0 })).toBe(OFFLINE_ERROR);
  expect(authErrorMessage(new TypeError('Failed to fetch'))).toBe(OFFLINE_ERROR);
});

test('les champs sont vérifiés avant l’envoi, l’e-mail sans les espaces autour', () => {
  expect(authFieldErrors('', '')).toEqual({ email: 'Indique ton e-mail.', password: 'Indique ton mot de passe.' });
  expect(authFieldErrors('pas-une-adresse', 'abcdef').email).toBe('Cette adresse e-mail n’est pas valide.');
  expect(authFieldErrors('ok@exemple.fr', 'abc').password).toMatch(/au moins 6 caractères/);
  expect(authFieldErrors('  ok@exemple.fr ', 'abcdef')).toEqual({});
});

test('le lien de confirmation revient sur la connexion avec l’adresse demandée', () => {
  expect(confirmationRedirect('https://app.exemple', '/kitchen/recipes/r1?x=1'))
    .toBe('https://app.exemple/auth?returnTo=%2Fkitchen%2Frecipes%2Fr1%3Fx%3D1');
});

test('le changement de mot de passe : refus propres traduits', () => {
  expect(authErrorMessage({ code: 'same_password', message: 'New password should be different from the old password.' })).toBe('Choisis un mot de passe différent de l’ancien.');
  expect(authErrorMessage({ code: 'reauthentication_needed', message: 'Reauthentication needed' })).toMatch(/reconnecte-toi/);
  expect(authErrorMessage({ name: 'AuthSessionMissingError', message: 'Auth session missing!' })).toBe(LINK_EXPIRED_ERROR);
});

test('le lien de réinitialisation mène à la page du nouveau mot de passe ; un lien en erreur est reconnu', () => {
  expect(resetRedirect('https://app.exemple')).toBe('https://app.exemple/auth/nouveau-mot-de-passe');
  expect(linkProblem('', '')).toBeNull();
  expect(linkProblem('#access_token=abc&type=recovery', '')).toBeNull();
  expect(linkProblem('#error=access_denied&error_code=otp_expired', '')).toBe('expired');
  expect(linkProblem('', '?error=server_error&error_code=unexpected_failure')).toBe('invalid');
  expect(linkProblem('#error=access_denied', '')).toBe('invalid');
});
