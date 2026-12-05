import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, Transporter } from 'nodemailer';
import { EnvironmentVariables } from '../config/env-schema';

export interface OutgoingMail {
  to: string;
  subject: string;
  text: string;
}

/** `permanent` means retrying cannot help (a 5xx answer from the mail server). */
export class MailSendError extends Error {
  constructor(
    readonly code: string,
    readonly permanent: boolean,
  ) {
    super(`Mail delivery failed (${code}).`);
    this.name = 'MailSendError';
  }
}

export abstract class MailTransport {
  abstract send(mail: OutgoingMail): Promise<void>;
}

@Injectable()
export class SmtpMailTransport extends MailTransport {
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    super();
    const port = config.get('SMTP_PORT', { infer: true });
    const user = config.get('SMTP_USER', { infer: true });
    this.from = config.get('SMTP_FROM', { infer: true });
    this.transporter = createTransport({
      host: config.get('SMTP_HOST', { infer: true }),
      port,
      secure: port === 465,
      requireTLS: config.get('SMTP_TLS', { infer: true }),
      auth: user ? { user, pass: config.get('SMTP_PASSWORD', { infer: true }) } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }

  async send(mail: OutgoingMail): Promise<void> {
    try {
      await this.transporter.sendMail({ from: this.from, to: mail.to, subject: mail.subject, text: mail.text });
    } catch (error) {
      const failure = error as { responseCode?: number; code?: string };
      const status = failure.responseCode;
      if (typeof status === 'number' && status >= 500 && status < 600) throw new MailSendError(`SMTP_${status}`, true);
      throw new MailSendError(typeof status === 'number' ? `SMTP_${status}` : (failure.code ?? 'SMTP_ERROR'), false);
    }
  }
}

const RESEND_API_URL = 'https://api.resend.com/emails';
const RESEND_TIMEOUT_MS = 20_000;
const RESEND_PERMANENT_STATUSES = new Set([400, 401, 403, 404, 422]);

@Injectable()
export class ResendMailTransport extends MailTransport {
  private readonly logger = new Logger(ResendMailTransport.name);
  private readonly apiKey: string;
  private readonly from: string;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    super();
    this.apiKey = config.get('RESEND_API_KEY', { infer: true });
    this.from = config.get('SMTP_FROM', { infer: true });
  }

  async send(mail: OutgoingMail): Promise<void> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), RESEND_TIMEOUT_MS);
    try {
      const response = await fetch(RESEND_API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from: this.from, to: [mail.to], subject: mail.subject, text: mail.text }),
        signal: controller.signal,
      });

      if (response.ok) {
        let messageId: string | undefined;
        try {
          const parsed = (await response.json()) as { id?: unknown };
          if (typeof parsed?.id === 'string') messageId = parsed.id;
        } catch {
          // Ignore non-JSON 2xx body; delivery succeeded.
        }
        this.logger.log(`Resend accepted email (id=${messageId ?? 'unknown'})`);
        return;
      }

      const permanent = RESEND_PERMANENT_STATUSES.has(response.status);
      this.logger.warn(`Resend rejected email (code=RESEND_${response.status}, permanent=${permanent})`);
      throw new MailSendError(`RESEND_${response.status}`, permanent);
    } catch (error) {
      if (error instanceof MailSendError) throw error;
      this.logger.warn('Resend delivery failed with network or timeout error (code=RESEND_NETWORK)');
      throw new MailSendError('RESEND_NETWORK', false);
    } finally {
      clearTimeout(timer);
    }
  }
}
