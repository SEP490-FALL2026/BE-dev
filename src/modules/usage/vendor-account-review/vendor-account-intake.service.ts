import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { formatAmount } from '../../../core/money/money';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { FinanceApi } from '../../finance/public/finance.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { InvoiceDiscrepancyReferral } from '../../requests/public/requests.extension-points';
import type { UsageImportConfirmedEvent } from '../public/usage.extension-points';
import {
  valuesOfInvoiceDifference,
  valuesOfNoAssignment,
  valuesOfUnlistedTool,
  valuesOfUnmatchedIdentity,
} from './vendor-account-discrepancy.policy';
import { VendorAccountReviewNotifier } from './vendor-account-review-notifier.service';
import { VendorAccountReviewRepo } from './vendor-account-review.repo';
import type { NewDiscrepancy, VendorAccountSource } from './vendor-account-review.types';

/**
 * Makes the differences the IT Admin reviews (`SBF-08`, RC-2, `QĐ-111y`, R-18) from what is found elsewhere, in the transaction of whoever found it:
 * an account with activity and no seat and an identifier nobody owns, when a report of the vendor is confirmed; an invoice Finance suspects, when it
 * is closed as a suspicion (`RC-1`); a tool the collector sees that is not on the allowlist. A thing seen again only moves the day of its evidence
 * (US-13-03 AC-11); it never makes a second row, and it never holds the name of a person (`OQ-03`).
 */
@Injectable()
export class VendorAccountIntakeService {
  constructor(
    private readonly repo: VendorAccountReviewRepo,
    private readonly catalog: CatalogApi,
    private readonly finance: FinanceApi,
    private readonly notifier: VendorAccountReviewNotifier,
    private readonly organizationReads: OrganizationReadApi,
  ) {}

  /** The open findings and open identifiers the confirmed report contains; returns how many differences are new. */
  async fromImport(tx: DbTx, event: UsageImportConfirmedEvent, now: Date = new Date()): Promise<number> {
    const findings = await this.repo.openFindingsOf(tx, event.applicationId, event.importId);
    const unmatched = await this.repo.openUnmatchedOf(tx, event.applicationId, event.importId);
    if (findings.length === 0 && unmatched.length === 0) return 0;
    const vendorId = (await this.catalog.getCatalogEntry(tx, event.applicationId))?.vendor?.id ?? null;
    const rows: NewDiscrepancy[] = [
      ...findings.map<NewDiscrepancy>((finding) => {
        const firstActivityDate = finding.firstActivityDate.toISOString().slice(0, 10);
        const lastActivityDate = finding.lastActivityDate.toISOString().slice(0, 10);
        const memberOn = finding.memberOn ? finding.memberOn.toISOString().slice(0, 10) : null;

        return {
          organizationId: finding.organizationId,
          source: 'NO_ASSIGNMENT',
          sourceRef: finding.id,
          applicationId: finding.applicationId,
          vendorId,
          employeeId: finding.employeeId,
          identity: null,
          evidenceOn: !finding.activitySeen && memberOn !== null ? memberOn : lastActivityDate,
          now,
          ...valuesOfNoAssignment({
            firstActivityDate,
            lastActivityDate,
            memberOn,
            activitySeen: finding.activitySeen,
          }),
        };
      }),
      ...unmatched.map<NewDiscrepancy>((identity) => ({
        organizationId: identity.organizationId,
        source: 'UNMATCHED_IDENTITY',
        sourceRef: identity.id,
        applicationId: identity.applicationId,
        vendorId,
        employeeId: null,
        identity: identity.rawIdentifier.trim().slice(0, 320),
        evidenceOn: event.coverageTo,
        now,
        ...valuesOfUnmatchedIdentity({
          reason: identity.reason,
          candidateCount: identity.candidateEmployeeIds.length,
          rawIdentifier: identity.rawIdentifier.trim().slice(0, 200),
        }),
      })),
    ];

    const written = await this.repo.upsertMany(tx, rows);
    const added = written.filter((row) => row.inserted).length;
    await this.notifyItAdmins(tx, written, event.applicationId);
    await this.notifier.opened(tx, {
      organizationId: rows[0].organizationId,
      applicationId: event.applicationId,
      vendorId,
      source: 'USAGE_IMPORT',
      newCount: added,
      occasion: event.importId,
    });

    return added;
  }

  /** The invoice Finance closed as a suspicion: what the invoice says against what was approved or bought, side by side. */
  async fromInvoiceReferral(tx: DbTx, referral: InvoiceDiscrepancyReferral, now: Date = new Date()): Promise<void> {
    const added = await this.repo.upsertMany(tx, [
      {
        organizationId: referral.organizationId,
        source: 'INVOICE_DIFFERENCE',
        sourceRef: referral.caseId,
        applicationId: null,
        vendorId: referral.vendorId,
        employeeId: null,
        identity: null,
        evidenceOn: await this.organizationReads.businessToday(referral.closedAt, tx),
        now,
        ...valuesOfInvoiceDifference({
          quantity: referral.quantity,
          unitPrice: {
            invoice: referral.unitPrice.invoice ? await this.priceText(tx, referral.unitPrice.invoice) : null,
            expected: referral.unitPrice.expected ? await this.priceText(tx, referral.unitPrice.expected) : null,
          },
        }),
      },
    ]);
    await this.notifier.opened(tx, {
      organizationId: referral.organizationId,
      applicationId: null,
      vendorId: referral.vendorId,
      source: 'INVOICE_DIFFERENCE',
      newCount: added.filter((row) => row.inserted).length,
      occasion: referral.caseId,
    });
  }

  /** The tools the collector reported that are not on the allowlist: one row for each tool, the day of the evidence the last day it was seen. */
  async fromUnlistedTools(
    tx: DbTx,
    input: { organizationId: string; sightings: readonly { tool: string; date: BusinessDate }[] },
    now: Date = new Date(),
  ): Promise<void> {
    const lastDay = new Map<string, BusinessDate>();
    for (const sighting of input.sightings) {
      const seen = lastDay.get(sighting.tool);
      if (seen === undefined || sighting.date > seen) lastDay.set(sighting.tool, sighting.date);
    }
    const added = await this.repo.upsertMany(
      tx,
      [...lastDay].map(([tool, date]) => ({
        organizationId: input.organizationId,
        source: 'COLLECTOR_UNLISTED' as const,
        sourceRef: tool,
        applicationId: null,
        vendorId: null,
        employeeId: null,
        identity: tool,
        evidenceOn: date,
        now,
        ...valuesOfUnlistedTool(tool),
      })),
    );
    await this.notifier.opened(tx, {
      organizationId: input.organizationId,
      applicationId: null,
      vendorId: null,
      source: 'COLLECTOR_UNLISTED',
      newCount: added.filter((row) => row.inserted).length,
      occasion: await this.notifier.businessDay(tx, now),
    });
  }

  private async notifyItAdmins(
    tx: DbTx,
    written: { id: string; employeeId: string | null; source: VendorAccountSource; inserted: boolean }[],
    applicationId: string,
  ): Promise<void> {
    await this.notifier.aboutItAdmin(
      tx,
      written.flatMap((row) =>
        row.inserted && row.source === 'NO_ASSIGNMENT' && row.employeeId !== null
          ? [{ discrepancyId: row.id, employeeId: row.employeeId, applicationId, source: row.source }]
          : [],
      ),
    );
  }

  private async priceText(tx: DbTx, price: { amountMinor: bigint; currency: string }): Promise<string> {
    const currency = await this.finance.findCurrency(price.currency, tx);

    return `${formatAmount(price.amountMinor, currency?.minorUnit ?? 0)} ${price.currency}`;
  }
}
