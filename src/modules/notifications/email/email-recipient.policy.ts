import { normalizeEmail } from '../../../core/email';

export const EMAIL_CANCELLATION_CODES = {
  RECIPIENT_NOT_ALLOWED: 'RECIPIENT_NOT_ALLOWED',
  RECIPIENT_DOMAIN_INVALID: 'RECIPIENT_DOMAIN_INVALID',
} as const;

export type EmailCancellationCode = (typeof EMAIL_CANCELLATION_CODES)[keyof typeof EMAIL_CANCELLATION_CODES];

const RESERVED_EMAIL_DOMAIN = /\.(example|test|invalid|localhost|local)$/i;
const LOCAL_SMTP_HOSTS = new Set(['localhost', '127.0.0.1', '::1', 'mailpit']);

export function isReservedEmailDomain(domain: string): boolean {
  return RESERVED_EMAIL_DOMAIN.test(domain);
}

export function isLocalSmtpHost(host: string): boolean {
  const normalized = host
    .trim()
    .toLowerCase()
    .replace(/\.+$/, '')
    .replace(/^\[([0-9a-f:]+)\]$/, '$1');
  return LOCAL_SMTP_HOSTS.has(normalized);
}

/**
 * Optional extra restriction when MAIL_ALLOWED_RECIPIENTS or MAIL_ALLOWED_RECIPIENT_DOMAINS is set.
 * When neither variable is configured, returns true so DNS MX validation decides.
 */
export function matchesExplicitAllowlist(
  address: string,
  domain: string,
  allowedRecipientsCsv: string,
  allowedDomainsCsv: string,
): boolean {
  if (allowedRecipientsCsv) {
    return allowedRecipientsCsv.split(',').map(normalizeEmail).includes(address);
  }
  if (allowedDomainsCsv) {
    return allowedDomainsCsv.split(',').some((allowed) => allowed.trim().toLowerCase() === domain);
  }
  return true;
}
