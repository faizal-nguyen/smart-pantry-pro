/** Connexion et inscription de la nouvelle interface : les règles, sans React. */

export type AuthMode = 'sign-in' | 'sign-up';

/** La longueur minimale vérifiée avant l'envoi ; le serveur peut en exiger davantage, son refus le dit alors. */
export const MIN_PASSWORD = 6;
export const UNEXPECTED_ERROR = 'Une erreur inattendue s’est produite. Réessaie.';
export const OFFLINE_ERROR = 'Hors ligne : vérifie ton réseau, puis réessaie.';

const INVALID_CREDENTIALS = 'E-mail ou mot de passe incorrect.';
const NOT_CONFIRMED = 'Confirme d’abord ton e-mail : ouvre le lien reçu à l’inscription.';
const ALREADY_EXISTS = 'Un compte existe déjà avec cet e-mail. Connecte-toi.';
const INVALID_EMAIL = 'Cette adresse e-mail n’est pas valide.';
const SIGNUPS_CLOSED = 'Les inscriptions sont fermées pour le moment.';
const TOO_MANY_REQUESTS = 'Trop de tentatives. Réessaie dans quelques minutes.';
const NOT_AUTHORIZED = 'Impossible d’envoyer l’e-mail de confirmation à cette adresse pour le moment.';

interface ServerError {
  code: string;
  message: string;
  name: string;
  reasons: string[];
}

function readError(error: unknown): ServerError {
  const value = typeof error === 'object' && error !== null ? error as Record<string, unknown> : {};
  const text = (key: string) => (typeof value[key] === 'string' ? value[key] as string : '');
  const reasons = Array.isArray(value.reasons) ? value.reasons.filter((reason): reason is string => typeof reason === 'string') : [];
  return { code: text('code'), message: text('message'), name: text('name'), reasons };
}

/** Un mot de passe refusé : la longueur exigée est lue dans la réponse du serveur, jamais supposée. */
function weakPassword({ message, reasons }: ServerError): string {
  const length = /at least (\d+) characters?/i.exec(message)?.[1];
  if (length && (reasons.length === 0 || reasons.includes('length'))) return `Le mot de passe doit contenir au moins ${length} caractères.`;
  if (reasons.includes('pwned') || /known to be weak/i.test(message)) return 'Ce mot de passe est trop courant : choisis-en un autre.';
  return 'Ce mot de passe est trop simple : mêle lettres, chiffres et symboles.';
}

/** Trop d'e-mails envoyés : le délai annoncé par le serveur, quand il le donne. */
function emailRateLimit({ message }: ServerError): string {
  const seconds = /after (\d+) seconds?/i.exec(message)?.[1];
  return seconds
    ? `Patiente ${seconds} secondes avant de redemander un e-mail.`
    : 'Trop d’e-mails envoyés à cette adresse. Réessaie plus tard, parfois jusqu’à une heure.';
}

/** Les codes d'erreur du serveur d'authentification ; le texte (en anglais) ne sert qu'en secours. */
const BY_CODE: Record<string, (error: ServerError) => string> = {
  invalid_credentials: () => INVALID_CREDENTIALS,
  email_not_confirmed: () => NOT_CONFIRMED,
  user_already_exists: () => ALREADY_EXISTS,
  email_exists: () => ALREADY_EXISTS,
  weak_password: weakPassword,
  email_address_invalid: () => INVALID_EMAIL,
  signup_disabled: () => SIGNUPS_CLOSED,
  email_provider_disabled: () => SIGNUPS_CLOSED,
  over_email_send_rate_limit: emailRateLimit,
  over_request_rate_limit: () => TOO_MANY_REQUESTS,
  email_address_not_authorized: () => NOT_AUTHORIZED,
};

const BY_MESSAGE: ReadonlyArray<{ match: RegExp; message: (error: ServerError) => string }> = [
  { match: /Invalid login credentials/i, message: () => INVALID_CREDENTIALS },
  { match: /Email not confirmed/i, message: () => NOT_CONFIRMED },
  { match: /User already registered/i, message: () => ALREADY_EXISTS },
  { match: /Password should|Password is known to be weak/i, message: weakPassword },
  { match: /Invalid email|Unable to validate email|Email address .* is invalid/i, message: () => INVALID_EMAIL },
  { match: /Signups? (are )?not allowed|Signups? (is |are )?disabled/i, message: () => SIGNUPS_CLOSED },
  { match: /For security purposes, you can only request this after|email rate limit/i, message: emailRateLimit },
  { match: /rate limit|Too many requests/i, message: () => TOO_MANY_REQUESTS },
  { match: /Email address not authorized/i, message: () => NOT_AUTHORIZED },
  { match: /Failed to fetch|NetworkError|Load failed/i, message: () => OFFLINE_ERROR },
];

/** Le message affiché pour un refus du serveur ou une erreur réseau ; le texte brut (en anglais) n'est jamais montré. */
export function authErrorMessage(error: unknown): string {
  const read = readError(error);
  const byCode = BY_CODE[read.code];
  if (byCode) return byCode(read);
  if (read.name === 'AuthRetryableFetchError') return OFFLINE_ERROR;
  return BY_MESSAGE.find(rule => rule.match.test(read.message))?.message(read) ?? UNEXPECTED_ERROR;
}

export interface AuthFieldErrors {
  email?: string;
  password?: string;
}

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Vérifie les champs avant l'envoi ; un objet vide veut dire « on peut envoyer ». */
export function authFieldErrors(email: string, password: string): AuthFieldErrors {
  const errors: AuthFieldErrors = {};
  if (!email.trim()) errors.email = 'Indique ton e-mail.';
  else if (!EMAIL_SHAPE.test(email.trim())) errors.email = INVALID_EMAIL;
  if (!password) errors.password = 'Indique ton mot de passe.';
  else if (password.length < MIN_PASSWORD) errors.password = `Le mot de passe doit contenir au moins ${MIN_PASSWORD} caractères.`;
  return errors;
}

/** Le lien de confirmation ramène sur la connexion, puis vers l'adresse demandée au départ. */
export function confirmationRedirect(origin: string, destination: string): string {
  return `${origin}/auth?returnTo=${encodeURIComponent(destination)}`;
}
