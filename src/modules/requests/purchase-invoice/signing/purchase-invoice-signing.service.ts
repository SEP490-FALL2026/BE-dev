import { Inject, Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { formatAmount } from '../../../../core/money/money';
import type { EnvironmentVariables } from '../../../../infrastructure/config/env-schema';
import { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import { AccountRateLimiter } from '../../../../infrastructure/security/account-rate-limit';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../../audit/public/audit.api';
import { CatalogApi } from '../../../catalog/public/catalog.api';
import { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import { NotificationsApi } from '../../../notifications/public/notifications.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { PurchaseInvoiceRefusedError } from '../purchase-invoice.errors';
import { PurchaseInvoiceRepo } from '../purchase-invoice.repo';
import { PurchaseInvoiceSigningRepo } from './purchase-invoice-signing.repo';
import {
  generateSigningCode,
  hashSigningCode,
  maskEmail,
  SIGNING_CODE_HOURLY_PER_ACCOUNT_LIMIT,
  SIGNING_CODE_HOURLY_PER_INVOICE_LIMIT,
  SIGNING_CODE_HOURLY_WINDOW_MS,
  SIGNING_CODE_RESEND_COOLDOWN_MS,
  SIGNING_CODE_TTL_MS,
} from './signing-code.policy';
import { CURRENT_SIGNING_STATEMENT_VERSION, SIGNING_STATEMENTS } from './signing-statement.policy';

export interface IssuedSigningChallenge {
  challengeId: string;
  expiresAt: string;
  resendAvailableAt: string;
  sentTo: string;
  statement: {
    version: string;
    text: string;
  };
}

@Injectable()
export class PurchaseInvoiceSigningService {
  @Optional()
  @Inject(CatalogApi)
  private readonly catalog?: CatalogApi;

  @Optional()
  @Inject(OrganizationReadApi)
  private readonly organizationReads?: OrganizationReadApi;

  constructor(
    private readonly runner: TransactionRunner,
    private readonly invoices: PurchaseInvoiceRepo,
    private readonly signing: PurchaseInvoiceSigningRepo,
    private readonly identity: IdentityAccessApi,
    private readonly notifications: NotificationsApi,
    private readonly audit: AuditApi,
    private readonly rateLimiter: AccountRateLimiter,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  async issueChallenge(actor: AuthenticatedPrincipal, invoiceId: string): Promise<IssuedSigningChallenge> {
    const quota = await this.rateLimiter.consume({
      bucket: 'purchase-invoice-signing-code',
      appUserId: actor.appUserId,
      limit: SIGNING_CODE_HOURLY_PER_ACCOUNT_LIMIT,
      windowMs: SIGNING_CODE_HOURLY_WINDOW_MS,
    });
    if (!quota.allowed) {
      throw new PurchaseInvoiceRefusedError('SIGNING_CODE_RATE_LIMITED', undefined, {
        retryAfterSeconds: Math.max(1, Math.ceil(quota.retryAfterMs / 1000)),
      });
    }

    const pepper = this.config.get('AUTH_THROTTLE_PEPPER', { infer: true });
    return this.runner.run(async (tx) => {
      const row = await this.invoices.lock(tx, invoiceId);
      if (!row) throw new PurchaseInvoiceRefusedError('NOT_FOUND');
      if (row.state !== 'SUBMITTED') throw new PurchaseInvoiceRefusedError('NOT_SUBMITTED');
      if (row.submittedByEmployeeId === actor.employeeId) throw new PurchaseInvoiceRefusedError('SAME_PERSON');

      const now = new Date();
      await this.enforceInvoiceRateLimits(tx, row.id, actor.employeeId, now);
      return this.createAndNotifyChallenge(tx, actor, row, pepper, now);
    });
  }

  private async createAndNotifyChallenge(
    tx: Parameters<PurchaseInvoiceSigningRepo['createChallenge']>[0],
    actor: AuthenticatedPrincipal,
    row: { id: string; organizationId: string; vendorId: string; number: string; netMinor: bigint },
    pepper: string,
    now: Date,
  ): Promise<IssuedSigningChallenge> {
    const email = await this.identity.findLoginEmailOfEmployee(tx, actor.employeeId);
    if (!email) throw new PurchaseInvoiceRefusedError('SIGNING_CODE_EXPIRED', 'SIGNER_EMAIL_MISSING');

    await this.signing.supersedeOpen(tx, row.id, actor.employeeId, now);
    const challengeId = randomUUID();
    const code = generateSigningCode();
    const expiresAt = new Date(now.getTime() + SIGNING_CODE_TTL_MS);
    const resendAvailableAt = new Date(now.getTime() + SIGNING_CODE_RESEND_COOLDOWN_MS);
    const sentToMasked = maskEmail(email);
    const [vendorName, org] = await Promise.all([
      this.catalog ? this.catalog.getVendorName(row.vendorId) : Promise.resolve(null),
      this.organizationReads ? this.organizationReads.getOrganization(tx) : Promise.resolve(null),
    ]);

    const { id: emailOutboxId } = await this.notifications.enqueueEmail(tx, {
      organizationId: row.organizationId,
      recipient: email,
      template: 'PURCHASE_INVOICE_SIGNING_CODE',
      locale: 'vi',
      actionTokenHash: null,
      payload: {
        code,
        expiresAt: expiresAt.toISOString(),
        vendorInvoiceNumber: row.number,
        vendorName: vendorName ?? '',
        netAmountVnd: formatAmount(row.netMinor, 0),
        timeZone: org?.timeZone ?? 'Asia/Ho_Chi_Minh',
        purchaseInvoiceId: row.id,
      },
    });

    await this.signing.createChallenge(tx, {
      id: challengeId,
      organizationId: row.organizationId,
      purchaseInvoiceId: row.id,
      actorEmployeeId: actor.employeeId,
      actorAppUserId: actor.appUserId,
      sentTo: email,
      codeHash: hashSigningCode(pepper, challengeId, code),
      statementVersion: CURRENT_SIGNING_STATEMENT_VERSION,
      emailOutboxId,
      expiresAt,
    });

    await this.recordSentAudit(tx, actor, row, challengeId, expiresAt, sentToMasked);

    return {
      challengeId,
      expiresAt: expiresAt.toISOString(),
      resendAvailableAt: resendAvailableAt.toISOString(),
      sentTo: sentToMasked,
      statement: {
        version: CURRENT_SIGNING_STATEMENT_VERSION,
        text: SIGNING_STATEMENTS[CURRENT_SIGNING_STATEMENT_VERSION],
      },
    };
  }

  private async recordSentAudit(
    tx: Parameters<PurchaseInvoiceSigningRepo['createChallenge']>[0],
    actor: AuthenticatedPrincipal,
    row: { id: string; organizationId: string },
    challengeId: string,
    expiresAt: Date,
    sentToMasked: string,
  ): Promise<void> {
    await this.audit.record(tx, {
      organizationId: row.organizationId,
      actorKind: 'USER',
      actorAppUserId: actor.appUserId,
      actorRoles: actor.roles,
      action: 'PURCHASE_INVOICE.SIGNING_CODE_SENT',
      resourceType: 'PURCHASE_INVOICE',
      resourceId: row.id,
      before: null,
      after: {
        challengeId,
        expiresAt: expiresAt.toISOString(),
        statementVersion: CURRENT_SIGNING_STATEMENT_VERSION,
        sentToMasked,
      },
      correlationId: actor.sessionId,
    });
  }

  private async enforceInvoiceRateLimits(
    tx: Parameters<PurchaseInvoiceSigningRepo['findRecentForInvoiceActor']>[0],
    invoiceId: string,
    actorEmployeeId: string,
    now: Date,
  ): Promise<void> {
    const since = new Date(now.getTime() - SIGNING_CODE_HOURLY_WINDOW_MS);
    const recent = await this.signing.findRecentForInvoiceActor(tx, invoiceId, actorEmployeeId, since);
    const latest = recent[0];
    if (latest) {
      const cooldownEnds = latest.createdAt.getTime() + SIGNING_CODE_RESEND_COOLDOWN_MS;
      if (cooldownEnds > now.getTime()) {
        throw new PurchaseInvoiceRefusedError('SIGNING_CODE_RATE_LIMITED', undefined, {
          retryAfterSeconds: Math.max(1, Math.ceil((cooldownEnds - now.getTime()) / 1000)),
        });
      }
    }
    if (recent.length >= SIGNING_CODE_HOURLY_PER_INVOICE_LIMIT) {
      const oldest = recent[SIGNING_CODE_HOURLY_PER_INVOICE_LIMIT - 1];
      const windowEnds = oldest.createdAt.getTime() + SIGNING_CODE_HOURLY_WINDOW_MS;
      throw new PurchaseInvoiceRefusedError('SIGNING_CODE_RATE_LIMITED', undefined, {
        retryAfterSeconds: Math.max(1, Math.ceil((windowEnds - now.getTime()) / 1000)),
      });
    }
  }
}
