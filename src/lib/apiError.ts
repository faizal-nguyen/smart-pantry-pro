/** An API call that failed, with its HTTP status (0 when the network is down). */
export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: unknown;

  constructor(message: string, opts: { status: number; code?: string; details?: unknown }) {
    super(message);
    this.name = 'ApiError';
    this.status = opts.status;
    this.code = opts.code;
    this.details = opts.details;
  }
}

/**
 * Whether a stock command refused with this status and code was rolled back entirely: a business
 * refusal (4xx), except a changed session (401), a limiter that may have answered after the command
 * ran (429), and a receipt already kept under this identity. Every other failure leaves the outcome
 * unknown. Without import, so that hooks testing it never load the API client.
 */
export function isRolledBackStatus(status: number, code?: string): boolean {
  return status >= 400 && status < 500 && status !== 401 && status !== 429 && code !== 'IDEMPOTENCY_CONFLICT';
}
