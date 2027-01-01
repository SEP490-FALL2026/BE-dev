import { Injectable } from '@nestjs/common';
import { fromDateColumn } from '../../../../core/business-date';
import { formatAmount } from '../../../../core/money/money';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { CatalogApi } from '../../../catalog/public/catalog.api';
import { ConfirmationChallengesApi } from '../../../identity-access/public/confirmation-challenges.api';
import { ConfirmationRefusedError } from '../../../identity-access/public/confirmation.errors';
import { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import { NotificationsApi } from '../../../notifications/public/notifications.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { PurchaseInvoiceRefusedError } from '../purchase-invoice.errors';
import type { PurchaseInvoiceRow } from '../purchase-invoice.repo';
import { PurchaseInvoiceSigningRepo } from './purchase-invoice-signing.repo';
import { mapConfirmationRefusalToInvoice, PURCHASE_INVOICE_SIGN_PURPOSE } from './signing-code.policy';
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
  settleToken: string;
}

export type VerifyChallengeOutcome =
  | { kind: 'REFUSE'; error: PurchaseInvoiceRefusedError }
  | { kind: 'WRONG'; attemptsLeft: number }
  | { kind: 'OK'; challenge: VerifiedSigningChallenge };

@Injectable()
export class PurchaseInvoiceSigningVerifyService {
  constructor(
    private readonly signing: PurchaseInvoiceSigningRepo,
    private readonly confirmations: ConfirmationChallengesApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
    private readonly notifications: NotificationsApi,
    private readonly catalog: CatalogApi,
  ) {}

  /** Whether `challengeId` was already used to sign `invoiceId` (so reusing it reports `SIGNING_CODE_EXPIRED`). */
  isConsumedChallengeForInvoice(tx: DbTx, challengeId: string, invoiceId: string): Promise<boolean> {
    return this.confirmations.wasUsed(tx, challengeId, PURCHASE_INVOICE_SIGN_PURPOSE, invoiceId);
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

    try {
      const outcome = await this.confirmations.verify(tx, {
        organizationId: row.organizationId,
        actor,
        purpose: PURCHASE_INVOICE_SIGN_PURPOSE,
        subjectKey: row.id,
        currentStatementVersion: CURRENT_SIGNING_STATEMENT_VERSION,
        fields: {
          challengeId: body.challengeId,
          code: body.code,
          statementVersion: body.statementVersion ?? '',
          statementAccepted: true,
        },
        auditResource: { type: 'PURCHASE_INVOICE', id: row.id },
        now,
      });
      if (outcome.kind === 'WRONG') return outcome;
      return {
        kind: 'OK',
        challenge: {
          id: outcome.challengeId,
          statementVersion: outcome.statementVersion,
          sentTo: outcome.sentTo,
          settleToken: outcome.settleToken,
        },
      };
    } catch (error) {
      if (error instanceof ConfirmationRefusedError) {
        return { kind: 'REFUSE', error: mapConfirmationRefusalToInvoice(error) };
      }
      throw error;
    }
  }

  settleChallenge(challengeId: string, settleToken: string, committed: boolean): Promise<void> {
    return this.confirmations.settle(challengeId, settleToken, committed);
  }

  async recordConfirmedDecision(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    row: PurchaseInvoiceRow,
    challenge: VerifiedSigningChallenge,
    now: Date,
    notificationRecipients: readonly string[],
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
    await this.enqueueReceiptEmails(tx, row, signer, challenge, statement, now, notificationRecipients);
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
    notificationRecipients: readonly string[],
  ): Promise<void> {
    const itRecipientIds = await this.receiptItAdminIdsOf(tx, row.submittedByEmployeeId, notificationRecipients);
    const vendorName = await this.catalog.getVendorName(row.vendorId, tx);
    const exchange = await this.signing.findExchangeRecord(row.id, tx);
    const org = await this.organizationReads.getOrganization(tx);
    const recipients = new Map<string, string>();
    recipients.set(challenge.sentTo.trim().toLowerCase(), challenge.sentTo);
    for (const employeeId of itRecipientIds) {
      const email = await this.identity.findLoginEmailOfEmployee(tx, employeeId);
      if (!email) continue;
      const key = email.trim().toLowerCase();
      if (!recipients.has(key)) recipients.set(key, email);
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

  private async receiptItAdminIdsOf(
    tx: DbTx,
    submittedByEmployeeId: string,
    notificationRecipients: readonly string[],
  ): Promise<string[]> {
    const candidates = [...new Set([submittedByEmployeeId, ...notificationRecipients])];
    const usable = await this.identity.findUsableItAdminEmployeeIds(candidates, tx);
    if (usable.has(submittedByEmployeeId)) return [submittedByEmployeeId];
    return notificationRecipients.filter((id) => id !== submittedByEmployeeId && usable.has(id));
  }
}

function formatExchangeSummary(
  exchange: {
    currency: string;
    rate: { toString(): string };
    rateDate: Date;
    source: string;
    netOriginalMinor: bigint;
    cardFeeBp: number;
  } | null,
): string | null {
  if (!exchange) return null;
  const sourceLabel = exchange.source === 'RATE_TABLE' ? 'bảng tỷ giá VCB' : 'nhập tay';
  const feePct = (exchange.cardFeeBp / 100).toFixed(2);
  return `${formatAmount(exchange.netOriginalMinor, 2)} ${exchange.currency} × ${exchange.rate.toString()} (${sourceLabel} ngày ${fromDateColumn(exchange.rateDate)}, phí thẻ ${feePct}%)`;
}
