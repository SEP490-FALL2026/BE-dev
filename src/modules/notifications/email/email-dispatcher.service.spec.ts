import { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../../../infrastructure/config/env-schema';
import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { MxLookupResult } from '../../../infrastructure/mail/mail-domain-mx.resolver';
import { MailSendError } from '../../../infrastructure/mail/mail-transport';
import type { NotificationsRepo } from '../notifications.repo';
import type { ClaimedEmail } from '../public/notifications.types';
import { EmailDispatcher } from './email-dispatcher.service';
import { EmailRecipientValidatorService } from './email-recipient-validator.service';
import type { PayloadCipher } from './payload-cipher.service';

const email: ClaimedEmail = {
  id: '4939703a-6752-4e49-9cb2-c15e2d3b6cc1',
  recipient: 'fixture@acme.vn',
  template: 'ACCOUNT_INVITATION',
  locale: 'vi',
  actionTokenHash: null,
  attempts: 1,
  payloadCiphertext: Buffer.from('fixture'),
  payloadKeyId: 'fixture',
};

function fixture(
  claimed: ClaimedEmail | 'EXHAUSTED' | null,
  environment: Record<string, string> = {},
  mxResult: MxLookupResult | ((domain: string) => Promise<MxLookupResult>) = 'VALID',
) {
  const repo = {
    claimById: jest.fn().mockResolvedValue(claimed),
    markCancelled: jest.fn().mockResolvedValue(true),
    markFailed: jest.fn().mockResolvedValue(true),
    markSent: jest.fn().mockResolvedValue(true),
    renewLease: jest.fn().mockResolvedValue(true),
    reschedule: jest.fn().mockResolvedValue(true),
  };
  const runner = { run: <T>(work: (tx: DbTx) => Promise<T>) => work({} as DbTx) };
  const transport = { send: jest.fn().mockResolvedValue(undefined) };
  const cipher = { decrypt: jest.fn().mockReturnValue({ token: 'fixture', fullName: 'Fixture User' }) };
  const config = new ConfigService<EnvironmentVariables, true>({
    APP_PUBLIC_URL: 'https://example.test',
    NODE_ENV: 'test',
    MAIL_ALLOWED_RECIPIENTS: 'fixture@acme.vn',
    MAIL_ALLOWED_RECIPIENT_DOMAINS: '',
    ...environment,
  });
  const mxResolver = {
    lookup: jest.fn((domain: string) =>
      typeof mxResult === 'function' ? mxResult(domain) : Promise.resolve(mxResult),
    ),
  };
  const recipientValidator = new EmailRecipientValidatorService(config, mxResolver);
  const dispatcher = new EmailDispatcher(
    repo as unknown as NotificationsRepo,
    runner as TransactionRunner,
    transport,
    cipher as unknown as PayloadCipher,
    config,
    recipientValidator,
  );
  return { dispatcher, repo, transport, mxResolver };
}

describe('EmailDispatcher.deliverOne', () => {
  it.each(['saoviet.example', 'abc.test', 'abc.invalid', 'mail.localhost', 'pc.local'])(
    'VD-3/VD-4: cancels reserved-domain mail to %s as RECIPIENT_DOMAIN_INVALID without calling DNS',
    async (domain) => {
      const recipient = `nv.des1@${domain}`;
      const { dispatcher, repo, transport, mxResolver } = fixture(
        { ...email, recipient, payloadKeyId: null },
        { MAIL_ALLOWED_RECIPIENTS: recipient },
      );
      await expect(dispatcher.deliverOne(email.id, () => Promise.resolve(true))).resolves.toEqual({
        outcome: 'CANCELLED',
        failureCode: 'RECIPIENT_DOMAIN_INVALID',
      });
      expect(repo.markCancelled).toHaveBeenCalledWith(email.id, expect.any(String), 'RECIPIENT_DOMAIN_INVALID');
      expect(mxResolver.lookup).not.toHaveBeenCalled();
      expect(transport.send).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['another address on the same domain (VD-8)', 'other@acme.vn', {}, 'CANCELLED', 'RECIPIENT_NOT_ALLOWED'],
    ['normalized address', ' Fixture+demo@ACME.vn ', {}, 'SENT', undefined],
    [
      'normalized allowlist',
      'fixture@acme.vn',
      { MAIL_ALLOWED_RECIPIENTS: ' FIXTURE+demo@ACME.vn ' },
      'SENT',
      undefined,
    ],
    [
      'domain cannot widen an address list',
      'other@acme.vn',
      { MAIL_ALLOWED_RECIPIENT_DOMAINS: 'acme.vn' },
      'CANCELLED',
      'RECIPIENT_NOT_ALLOWED',
    ],
    [
      'exact domain in development',
      'other@acme.vn',
      { MAIL_ALLOWED_RECIPIENTS: '', MAIL_ALLOWED_RECIPIENT_DOMAINS: 'ACME.vn' },
      'SENT',
      undefined,
    ],
    [
      'subdomain is not implicitly allowed',
      'other@sub.acme.vn',
      { MAIL_ALLOWED_RECIPIENTS: '', MAIL_ALLOWED_RECIPIENT_DOMAINS: 'acme.vn' },
      'CANCELLED',
      'RECIPIENT_NOT_ALLOWED',
    ],
    [
      'explicit domain allowlist applies in production too when set',
      'other@acme.vn',
      { NODE_ENV: 'production', MAIL_ALLOWED_RECIPIENTS: '', MAIL_ALLOWED_RECIPIENT_DOMAINS: 'acme.vn' },
      'SENT',
      undefined,
    ],
    [
      'VD-1: real domain fpt.edu.vn with MX and no allowlist',
      'thay.a@fpt.edu.vn',
      { NODE_ENV: 'production', MAIL_ALLOWED_RECIPIENTS: '' },
      'SENT',
      undefined,
    ],
    [
      'VD-2: real domain gmail.com with MX and no allowlist',
      'ai.do@gmail.com',
      { NODE_ENV: 'production', MAIL_ALLOWED_RECIPIENTS: '' },
      'SENT',
      undefined,
    ],
    ['invalid recipient syntax', 'not-an-email', {}, 'CANCELLED', 'RECIPIENT_DOMAIN_INVALID'],
  ] as const)('%s', async (_name, recipient, environment, outcome, failureCode) => {
    const { dispatcher, transport } = fixture({ ...email, recipient }, environment);
    await expect(dispatcher.deliverOne(email.id, () => Promise.resolve(true))).resolves.toEqual(
      outcome === 'CANCELLED' ? { outcome, failureCode } : { outcome },
    );
    expect(transport.send).toHaveBeenCalledTimes(outcome === 'SENT' ? 1 : 0);
  });

  it('VD-5/VD-6: cancels NXDOMAIN or empty-MX domain as RECIPIENT_DOMAIN_INVALID', async () => {
    for (const recipient of ['x@khong-ton-tai-123.vn', 'x@co-web-khong-mail.vn']) {
      const { dispatcher, repo, transport } = fixture(
        { ...email, recipient },
        { NODE_ENV: 'production', MAIL_ALLOWED_RECIPIENTS: '' },
        'INVALID',
      );
      await expect(dispatcher.deliverOne(email.id, () => Promise.resolve(true))).resolves.toEqual({
        outcome: 'CANCELLED',
        failureCode: 'RECIPIENT_DOMAIN_INVALID',
      });
      expect(repo.markCancelled).toHaveBeenCalledWith(email.id, expect.any(String), 'RECIPIENT_DOMAIN_INVALID');
      expect(transport.send).not.toHaveBeenCalled();
    }
  });

  it('VD-7: transient DNS error does not cancel and reschedules via outbox backoff', async () => {
    const { dispatcher, repo, transport } = fixture(
      { ...email, recipient: 'x@gmail.com', attempts: 1 },
      { NODE_ENV: 'production', MAIL_ALLOWED_RECIPIENTS: '' },
      'TRANSIENT_ERROR',
    );
    await expect(dispatcher.deliverOne(email.id, () => Promise.resolve(true))).resolves.toEqual({
      outcome: 'RESCHEDULED',
      failureCode: 'DNS_MX_TEMP_ERROR',
    });
    expect(repo.markCancelled).not.toHaveBeenCalled();
    expect(repo.reschedule).toHaveBeenCalledWith(email.id, expect.any(String), 'DNS_MX_TEMP_ERROR', expect.any(Date));
    expect(transport.send).not.toHaveBeenCalled();
  });

  it('VD-10: caches MX lookup per domain for 1 hour so two emails call resolver once', async () => {
    const { dispatcher, mxResolver } = fixture(
      { ...email, recipient: 'a@fpt.edu.vn' },
      { NODE_ENV: 'production', MAIL_ALLOWED_RECIPIENTS: '' },
      'VALID',
    );
    await expect(dispatcher.deliverOne(email.id, () => Promise.resolve(true))).resolves.toEqual({ outcome: 'SENT' });
    await expect(dispatcher.deliverOne(email.id, () => Promise.resolve(true))).resolves.toEqual({ outcome: 'SENT' });
    expect(mxResolver.lookup).toHaveBeenCalledTimes(1);
    expect(mxResolver.lookup).toHaveBeenCalledWith('fpt.edu.vn');
  });

  it('skips DNS MX lookup for non-production local SMTP (Mailpit/in-process test server) while still blocking reserved domains', async () => {
    const { dispatcher, mxResolver, transport } = fixture(
      { ...email, recipient: 'h7.runtime@acme.vn' },
      { NODE_ENV: 'test', MAIL_PROVIDER: 'smtp', SMTP_HOST: '127.0.0.1', MAIL_ALLOWED_RECIPIENTS: '' },
      'INVALID',
    );
    await expect(dispatcher.deliverOne(email.id, () => Promise.resolve(true))).resolves.toEqual({ outcome: 'SENT' });
    expect(mxResolver.lookup).not.toHaveBeenCalled();
    expect(transport.send).toHaveBeenCalledTimes(1);
  });

  it('reports a lost cancellation lease without sending', async () => {
    const { dispatcher, repo, transport } = fixture({ ...email, recipient: 'other@acme.vn' });
    repo.markCancelled.mockResolvedValue(false);
    await expect(dispatcher.deliverOne(email.id, () => Promise.resolve(true))).resolves.toEqual({
      outcome: 'LEASE_LOST_BEFORE_SEND',
    });
    expect(transport.send).not.toHaveBeenCalled();
  });

  it.each([
    ['send', email, true, true, true, undefined, { outcome: 'SENT' }, 1],
    [
      'cancel',
      { ...email, actionTokenHash: 'fixture-hash' },
      false,
      true,
      true,
      undefined,
      { outcome: 'CANCELLED' },
      0,
    ],
    [
      'bad payload',
      { ...email, payloadKeyId: null },
      true,
      true,
      true,
      undefined,
      { outcome: 'FAILED', failureCode: 'PAYLOAD_UNREADABLE' },
      0,
    ],
    [
      'bad template',
      { ...email, template: 'UNKNOWN' },
      true,
      true,
      true,
      undefined,
      { outcome: 'FAILED', failureCode: 'TEMPLATE_UNKNOWN' },
      0,
    ],
    [
      'permanent SMTP',
      email,
      true,
      true,
      true,
      new MailSendError('SMTP_550', true),
      { outcome: 'FAILED', failureCode: 'SMTP_550' },
      1,
    ],
    [
      'last SMTP attempt',
      { ...email, attempts: 5 },
      true,
      true,
      true,
      new MailSendError('SMTP_421', false),
      { outcome: 'FAILED', failureCode: 'SMTP_421' },
      1,
    ],
    [
      'transient SMTP',
      email,
      true,
      true,
      true,
      new MailSendError('SMTP_421', false),
      { outcome: 'RESCHEDULED', failureCode: 'SMTP_421' },
      1,
    ],
    ['lost before send', email, true, false, true, undefined, { outcome: 'LEASE_LOST_BEFORE_SEND' }, 0],
    ['lost after send', email, true, true, false, undefined, { outcome: 'LEASE_LOST_AFTER_SEND' }, 1],
    ['not claimed', null, true, true, true, undefined, { outcome: 'NOT_CLAIMED' }, 0],
    [
      'exhausted lease',
      'EXHAUSTED',
      true,
      true,
      true,
      undefined,
      { outcome: 'FAILED', failureCode: 'ATTEMPTS_EXHAUSTED' },
      0,
    ],
  ] as const)('%s', async (_name, claimed, usable, renew, sent, error, expected, sends) => {
    const { dispatcher, repo, transport } = fixture(claimed);
    repo.renewLease.mockResolvedValue(renew);
    repo.markSent.mockResolvedValue(sent);
    if (error) transport.send.mockRejectedValueOnce(error);
    await expect(dispatcher.deliverOne(email.id, () => Promise.resolve(usable))).resolves.toEqual(expected);
    expect(transport.send).toHaveBeenCalledTimes(sends);
  });

  it.each([
    ['permanent failure', new MailSendError('SMTP_550', true), 'markFailed'],
    ['transient failure', new MailSendError('SMTP_421', false), 'reschedule'],
  ] as const)('reports a lost lease after a %s as not sent', async (_name, error, recordedBy) => {
    const { dispatcher, repo, transport } = fixture(email);
    repo.markSent.mockResolvedValue(false);
    repo[recordedBy].mockResolvedValue(false);
    transport.send.mockRejectedValueOnce(error);
    await expect(dispatcher.deliverOne(email.id, () => Promise.resolve(true))).resolves.toEqual({
      outcome: 'LEASE_LOST_AFTER_FAILURE',
    });
  });
});
