import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InvalidEmailError, normalizeEmail } from '../../../core/email';
import { EnvironmentVariables } from '../../../infrastructure/config/env-schema';
import { MailDomainMxResolver } from '../../../infrastructure/mail/mail-domain-mx.resolver';
import {
  EMAIL_CANCELLATION_CODES,
  type EmailCancellationCode,
  isLocalSmtpHost,
  isReservedEmailDomain,
  matchesExplicitAllowlist,
} from './email-recipient.policy';

const MX_CACHE_TTL_MS = 60 * 60 * 1_000;

export type RecipientValidationResult =
  { ok: true } | { ok: false; cancelCode: EmailCancellationCode } | { ok: false; transientCode: string };

@Injectable()
export class EmailRecipientValidatorService {
  private readonly cache = new Map<string, { valid: boolean; expiresAt: number }>();

  constructor(
    private readonly config: ConfigService<EnvironmentVariables, true>,
    private readonly mxResolver: MailDomainMxResolver,
  ) {}

  async validate(recipient: string): Promise<RecipientValidationResult> {
    let address: string;
    try {
      address = normalizeEmail(recipient);
    } catch (error) {
      if (!(error instanceof InvalidEmailError)) throw error;
      return { ok: false, cancelCode: EMAIL_CANCELLATION_CODES.RECIPIENT_DOMAIN_INVALID };
    }

    const domain = address.split('@')[1];
    if (isReservedEmailDomain(domain)) {
      return { ok: false, cancelCode: EMAIL_CANCELLATION_CODES.RECIPIENT_DOMAIN_INVALID };
    }

    const recipients = this.config.get('MAIL_ALLOWED_RECIPIENTS', { infer: true }) ?? '';
    const domains = this.config.get('MAIL_ALLOWED_RECIPIENT_DOMAINS', { infer: true }) ?? '';
    if (!matchesExplicitAllowlist(address, domain, recipients, domains)) {
      return { ok: false, cancelCode: EMAIL_CANCELLATION_CODES.RECIPIENT_NOT_ALLOWED };
    }
    if (this.isLocalDevSmtp()) return { ok: true };

    return this.checkMx(domain);
  }

  private isLocalDevSmtp(): boolean {
    const nodeEnv = this.config.get('NODE_ENV', { infer: true });
    const mailProvider = this.config.get('MAIL_PROVIDER', { infer: true }) ?? 'smtp';
    const smtpHost = this.config.get('SMTP_HOST', { infer: true }) ?? '';
    return nodeEnv !== 'production' && mailProvider === 'smtp' && isLocalSmtpHost(smtpHost);
  }

  private async checkMx(domain: string): Promise<RecipientValidationResult> {
    const now = Date.now();
    const cached = this.cache.get(domain);
    if (cached && cached.expiresAt > now) {
      return cached.valid ? { ok: true } : { ok: false, cancelCode: EMAIL_CANCELLATION_CODES.RECIPIENT_DOMAIN_INVALID };
    }

    const lookup = await this.mxResolver.lookup(domain);
    if (lookup === 'TRANSIENT_ERROR') {
      return { ok: false, transientCode: 'DNS_MX_TEMP_ERROR' };
    }
    const valid = lookup === 'VALID';
    this.cache.set(domain, { valid, expiresAt: now + MX_CACHE_TTL_MS });
    return valid ? { ok: true } : { ok: false, cancelCode: EMAIL_CANCELLATION_CODES.RECIPIENT_DOMAIN_INVALID };
  }
}
