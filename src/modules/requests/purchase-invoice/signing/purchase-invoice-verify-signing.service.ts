import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { fromDateColumn } from '../../../../core/business-date';
import { formatAmount } from '../../../../core/money/money';
import type { EnvironmentVariables } from '../../../../infrastructure/config/env-schema';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../../audit/public/audit.api';
import { CatalogApi } from '../../../catalog/public/catalog.api';
import { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import { NotificationsApi } from '../../../notifications/public/notifications.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { PurchaseInvoiceRefusedError } from '../purchase-invoice.errors';
import type { PurchaseInvoiceRow } from '../purchase-invoice.repo';
import { PurchaseInvoiceSigningRepo } from './purchase-invoice-signing.repo';
import { SIGNING_CODE_MAX_ATTEMPTS, verifySigningCode } from './signing-code.policy';
import { CURRENT_SIGNING_STATEMENT_VERSION, signingStatementOf } from './signing-statement.policy';

export interface PurchaseInvoiceConfirmInput {
  challengeId?: string;
  code?: string;
  statementVersion?: string;
  statementAccepted?: boolean;
}

export interface VerifiedSigningChallenge {
  id: string;
  statementVersion: string;
  sentTo: string;
}

export type VerifyChallengeOutcome =
  | { kind: 'REFUSE'; error: PurchaseInvoiceRefusedError }
  | { kind: 'WRONG'; attemptsLeft: number }
  | { kind: 'OK'; challenge: VerifiedSigningChallenge };

@Injectable()
export class PurchaseInvoiceSigningVerifyService {
  constructor(
    private readonly signing: PurchaseInvoiceSigningRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
    private readonly notifications: NotificationsApi,
    private readonly audit: AuditApi,
    private readonly config: ConfigService<EnvironmentVariables, true>,
    private readonly catalog: CatalogApi,
  ) {}

  /** Whether `challengeId` belongs to `invoiceId` and was already consumed (so reusing it reports `SIGNING_CODE_EXPIRED`). */
  async isConsumedChallengeForInvoice(tx: DbTx, challengeId: string, invoiceId: string): Promise<boolean> {
    const challenge = await this.signing.lockChallenge(tx, challengeId);

    return challenge !== null && challenge.purchaseInvoiceId === invoiceId && challenge.consumedAt !== null;
  }

  async verifyChallenge(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    row: PurchaseInvoiceRow,
    body: PurchaseInvoiceConfirmInput,
    now: Date,
  ): Promise<VerifyChallengeOutcome> {
    if (body.statementAccepted !== true) {
      return { kind: 'REFUSE', error: new PurchaseInvoiceRefusedError('STATEMENT_NOT_ACCEPTED') };
    }
    if (!body.challengeId || !body.code) {
      return { kind: 'REFUSE', error: new PurchaseInvoiceRefusedError('SIGNING_CODE_REQUIRED') };
    }
    const challenge = await this.signing.lockChallenge(tx, body.challengeId);
    const refusal = this.checkChallengeState(challenge, row.id, actor.employeeId, body.statementVersion, now);
    if (refusal) return { kind: 'REFUSE', error: refusal };
    const valid = challenge!;
    const pepper = this.config.get('AUTH_THROTTLE_PEPPER', { infer: true });
    if (!verifySigningCode(pepper, valid.id, body.code, valid.codeHash)) {
      return this.recordWrongAttempt(tx, actor, row, valid, now);
    }
    return { kind: 'OK', challenge: valid };
  }

  async recordConfirmedDecision(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    row: PurchaseInvoiceRow,
    challenge: VerifiedSigningChallenge,
    now: Date,
  ): Promise<{ decisionRecordId: string; statement: string }> {
    const statement = signingStatementOf(challenge.statementVersion);
    if (!statement) {
      throw new PurchaseInvoiceRefusedError('STATEMENT_OUTDATED', undefined, {
        currentVersion: CURRENT_SIGNING_STATEMENT_VERSION,
      });
    }
    const signer = await this.actorSnapshot(actor.employeeId, tx);
    const decisionRecord = await this.signing.createDecisionRecord(tx, {
      organizationId: row.organizationId,
      purchaseInvoiceId: row.id,
      decision: 'CONFIRMED',
      actorEmployeeId: actor.employeeId,
      actorAppUserId: actor.appUserId,
      actorRole: 'FINANCE',
      actorFullName: signer.fullName,
      actorEmployeeCode: signer.employeeCode,
      decidedAt: now,
      statement,
      statementVersion: challenge.statementVersion,
      signingChallengeId: challenge.id,
      verifiedVia: 'EMAIL_OTP',
      verifiedEmail: challenge.sentTo,
    });
    await this.signing.markConsumed(tx, challenge.id, now);
    await this.enqueueReceiptEmails(tx, row, signer, challenge, statement, now);
    return { decisionRecordId: decisionRecord.id, statement };
  }

  async recordReturnedDecision(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    row: PurchaseInvoiceRow,
    reason: string,
    now: Date,
  ): Promise<{ decisionRecordId: string }> {
    const signer = await this.actorSnapshot(actor.employeeId, tx);
    const decisionRecord = await this.signing.createDecisionRecord(tx, {
      organizationId: row.organizationId,
      purchaseInvoiceId: row.id,
      decision: 'RETURNED',
      actorEmployeeId: actor.employeeId,
      actorAppUserId: actor.appUserId,
      actorRole: 'FINANCE',
      actorFullName: signer.fullName,
      actorEmployeeCode: signer.employeeCode,
      decidedAt: now,
      returnReason: reason,
    });
    return { decisionRecordId: decisionRecord.id };
  }

  notifyInApp(tx: DbTx, input: Parameters<NotificationsApi['notifyInApp']>[1]): Promise<boolean> {
    return this.notifications.notifyInApp(tx, input);
  }

  private checkChallengeState(
    challenge: Awaited<ReturnType<PurchaseInvoiceSigningRepo['lockChallenge']>>,
    invoiceId: string,
    employeeId: string,
    statementVersion: string | undefined,
    now: Date,
  ): PurchaseInvoiceRefusedError | null {
    if (
      !challenge ||
      challenge.purchaseInvoiceId !== invoiceId ||
      challenge.actorEmployeeId !== employeeId ||
      challenge.expiresAt <= now ||
      challenge.consumedAt !== null ||
      challenge.supersededAt !== null
    ) {
      return new PurchaseInvoiceRefusedError('SIGNING_CODE_EXPIRED');
    }
    if (challenge.lockedAt !== null) return new PurchaseInvoiceRefusedError('SIGNING_CODE_LOCKED');
    if (
      statementVersion !== challenge.statementVersion ||
      challenge.statementVersion !== CURRENT_SIGNING_STATEMENT_VERSION
    ) {
      return new PurchaseInvoiceRefusedError('STATEMENT_OUTDATED', undefined, {
        currentVersion: CURRENT_SIGNING_STATEMENT_VERSION,
      });
    }
    return null;
  }

  private async recordWrongAttempt(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    row: PurchaseInvoiceRow,
    challenge: { id: string; attempts: number },
    now: Date,
  ): Promise<{ kind: 'WRONG'; attemptsLeft: number }> {
    const nextAttempts = challenge.attempts + 1;
    const lockedAt = nextAttempts >= SIGNING_CODE_MAX_ATTEMPTS ? now : null;
    const attemptsLeft = Math.max(0, SIGNING_CODE_MAX_ATTEMPTS - nextAttempts);
    await this.signing.recordFailedAttempt(tx, challenge.id, nextAttempts, lockedAt);
    await this.audit.record(tx, {
      organizationId: row.organizationId,
      actorKind: 'USER',
      actorAppUserId: actor.appUserId,
      actorRoles: actor.roles,
      action: 'PURCHASE_INVOICE.SIGNING_CODE_REJECTED',
      resourceType: 'PURCHASE_INVOICE',
      resourceId: row.id,
      before: null,
      after: { challengeId: challenge.id, outcome: lockedAt ? 'LOCKED' : 'INVALID', attemptsLeft },
      correlationId: actor.sessionId,
    });
    return { kind: 'WRONG', attemptsLeft };
  }

  private async actorSnapshot(employeeId: string, tx: DbTx): Promise<{ fullName: string; employeeCode: string }> {
    const employee = await this.organizationReads.getEmployee(employeeId, tx);
    return { fullName: employee?.fullName ?? employeeId, employeeCode: employee?.employeeCode ?? '' };
  }

  private async enqueueReceiptEmails(
    tx: DbTx,
    row: PurchaseInvoiceRow,
    signer: { fullName: string; employeeCode: string },
    challenge: VerifiedSigningChallenge,
    statement: string,
    decidedAt: Date,
  ): Promise<void> {
    const submitterEmail = await this.identity.findLoginEmailOfEmployee(tx, row.submittedByEmployeeId);
    const vendorName = await this.catalog.getVendorName(row.vendorId, tx);
    const exchange = await this.signing.findExchangeRecord(row.id, tx);
    const org = await this.organizationReads.getOrganization(tx);
    const recipients = new Map<string, string>();
    recipients.set(challenge.sentTo.trim().toLowerCase(), challenge.sentTo);
    if (submitterEmail) {
      const key = submitterEmail.trim().toLowerCase();
      if (!recipients.has(key)) recipients.set(key, submitterEmail);
    }
    const payload = {
      purchaseInvoiceId: row.id,
      vendorInvoiceNumber: row.number,
      vendorName: vendorName ?? '',
      netAmountVnd: formatAmount(row.netMinor, 0),
      exchangeSummary: formatExchangeSummary(exchange),
      statement,
      statementVersion: challenge.statementVersion,
      signerFullName: signer.fullName,
      signerEmployeeCode: signer.employeeCode,
      signerRole: 'FINANCE',
      verifiedEmail: challenge.sentTo,
      decidedAt: decidedAt.toISOString(),
      timeZone: org?.timeZone ?? 'Asia/Ho_Chi_Minh',
    };
    for (const recipient of recipients.values()) {
      await this.notifications.enqueueEmail(tx, {
        organizationId: row.organizationId,
        recipient,
        template: 'PURCHASE_INVOICE_SIGNED_RECEIPT',
        locale: 'vi',
        actionTokenHash: null,
        payload,
      });
    }
  }
}

function formatExchangeSummary(
  exchange: {
    currency: string;
    rate: { toFixed(): string };
    rateDate: Date;
    source: string;
    cardFeeBp: number;
  } | null,
): string {
  if (!exchange) return '';
  const feeSuffix = exchange.cardFeeBp > 0 ? `, +${(exchange.cardFeeBp / 100).toFixed(2)}%` : '';
  return `${exchange.currency.trim()} ${exchange.rate.toFixed()} (${fromDateColumn(exchange.rateDate)}, ${exchange.source}${feeSuffix})`;
}
