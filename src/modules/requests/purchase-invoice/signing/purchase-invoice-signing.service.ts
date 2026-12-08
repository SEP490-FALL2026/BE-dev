import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { ConfirmationChallengesApi } from '../../../identity-access/public/confirmation-challenges.api';
import { ConfirmationRefusedError } from '../../../identity-access/public/confirmation.errors';
import { PurchaseInvoiceRefusedError } from '../purchase-invoice.errors';
import { PurchaseInvoiceRepo } from '../purchase-invoice.repo';
import { PurchaseInvoiceSigningMailService } from './purchase-invoice-signing-mail.service';
import {
  mapConfirmationRefusalToInvoice,
  PURCHASE_INVOICE_SIGN_BUCKET,
  PURCHASE_INVOICE_SIGN_PURPOSE,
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
  constructor(
    private readonly runner: TransactionRunner,
    private readonly invoices: PurchaseInvoiceRepo,
    private readonly confirmations: ConfirmationChallengesApi,
    private readonly signingMail: PurchaseInvoiceSigningMailService,
  ) {}

  async issueChallenge(actor: AuthenticatedPrincipal, invoiceId: string): Promise<IssuedSigningChallenge> {
    return this.runner.run(async (tx) => {
      const row = await this.invoices.lock(tx, invoiceId);
      if (!row) throw new PurchaseInvoiceRefusedError('NOT_FOUND');
      if (row.state !== 'SUBMITTED') throw new PurchaseInvoiceRefusedError('NOT_SUBMITTED');
      if (row.submittedByEmployeeId === actor.employeeId) throw new PurchaseInvoiceRefusedError('SAME_PERSON');

      try {
        return await this.confirmations.issue(tx, {
          organizationId: row.organizationId,
          actor,
          purpose: PURCHASE_INVOICE_SIGN_PURPOSE,
          subjectKey: row.id,
          supersedeScope: 'SUBJECT',
          accountBucket: PURCHASE_INVOICE_SIGN_BUCKET,
          statement: {
            version: CURRENT_SIGNING_STATEMENT_VERSION,
            text: SIGNING_STATEMENTS[CURRENT_SIGNING_STATEMENT_VERSION],
          },
          mail: {
            kind: 'CUSTOM',
            enqueue: (mailTx, { recipient, code, expiresAt }) =>
              this.signingMail.enqueueSigningCode(mailTx, {
                organizationId: row.organizationId,
                purchaseInvoiceId: row.id,
                vendorId: row.vendorId,
                vendorInvoiceNumber: row.number,
                netMinor: row.netMinor,
                recipient,
                code,
                expiresAt,
              }),
          },
          auditResource: { type: 'PURCHASE_INVOICE', id: row.id },
          now: new Date(),
        });
      } catch (error) {
        if (error instanceof ConfirmationRefusedError) throw mapConfirmationRefusalToInvoice(error);
        throw error;
      }
    });
  }
}
