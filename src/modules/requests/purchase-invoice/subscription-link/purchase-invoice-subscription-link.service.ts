import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import { endsOnOfSubscriptionLines } from '../../../../core/subscription-line-ends';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../../catalog/public/catalog.api';
import { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { subscriptionMonthOutsideTerm } from '../labels/purchase-invoice-labels.policy';
import { PurchaseInvoicePoolService } from '../pool-expectation/purchase-invoice-pool-expectation.service';
import { PurchaseInvoiceRefusedError } from '../purchase-invoice.errors';
import { PurchaseInvoiceRepo } from '../purchase-invoice.repo';
import type { LinkFacts, ResubmissionCapacity, ResubmissionGrant, SubmitterCapacity } from '../purchase-invoice.types';

const outsideTermOf = (
  period: {
    startDate: BusinessDate | null;
    endDate: BusinessDate | null;
    endExclusive: BusinessDate | null;
    autoRenew: boolean;
    hasSuccessor?: boolean;
  },
  serviceMonth: BusinessDate,
  seatPurchaseId: string | null,
  endsOn: BusinessDate | null,
): boolean =>
  seatPurchaseId === null &&
  subscriptionMonthOutsideTerm({
    month: serviceMonth,
    startDate: period.startDate,
    endDate: period.endDate,
    endExclusive: period.endExclusive,
    autoRenew: period.autoRenew,
    hasSuccessor: period.hasSuccessor === true,
    endsOn,
  });

/** What decides who answers for an invoice already kept. */
interface InvoiceLink {
  linkKind: string;
  state: string;
  seatPurchaseId: string | null;
  submittedByEmployeeId: string;
  subscriptionId: string | null;
  licenseLotId: string | null;
  requestId: string | null;
}

/**
 * The invoice of a subscription, and who answers for an invoice by its link (`QĐ-118d`, `QĐ-118f`, Owner 28/11/2026): the invoice of a subscription
 * (period, renewal, seat purchase, chosen lines) and of a license lot not bought for a request is the work of the IT Admin who answers for the
 * subscription or the lot now; no other IT Admin works in their place and only the Super Admin changes who answers. The invoice of a request (and
 * of the lot bought for it) stays with the IT Admin of its department, and its resubmission with the one who submitted it.
 */
@Injectable()
export class PurchaseInvoiceSubscriptionLinkService {
  constructor(
    private readonly invoices: PurchaseInvoiceRepo,
    private readonly catalog: CatalogApi,
    private readonly pool: PurchaseInvoicePoolService,
    private readonly organizationReads: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
  ) {}

  /** The departments the IT Admin acts for (their own and those with no usable IT Admin, `F12`): the scope of an invoice of a request. */
  actingScopeOf(employeeId: string, tx?: DbTx): Promise<readonly string[]> {
    return this.organizationReads.getItAdminActingScope(
      employeeId,
      (ids) => this.identity.findUsableItAdminEmployeeIds(ids, tx),
      tx,
    );
  }

  /** Reads a subscription invoice form against its period. Throws PurchaseInvoiceRefusedError (NOT_RESPONSIBLE when the caller does not answer for it). */
  async factsOf(
    subscriptionId: string,
    actorEmployeeId: string,
    serviceMonth: BusinessDate,
    seatPurchaseId: string | null,
    subscriptionLineIds: readonly string[],
    tx?: DbTx,
    grant?: ResubmissionGrant,
  ): Promise<LinkFacts> {
    if (tx !== undefined && seatPurchaseId === null) {
      await this.pool.lockPeriod(tx, subscriptionId);
    }
    const [period] = await this.pool.getPurchaseFacts([subscriptionId], tx);
    if (!period) throw new PurchaseInvoiceRefusedError('LINK_NOT_FOUND');
    const submitterCapacity = await this.requireSubmissionCapacity({
      subscriptionId,
      actorEmployeeId,
      seatPurchaseId,
      grant,
      tx,
    });

    const vendorId = await this.catalog.getPlanVendorId(period.planId, tx);
    if (vendorId === null) throw new PurchaseInvoiceRefusedError('NO_VENDOR');
    await this.validateSeatPurchaseLink(subscriptionId, seatPurchaseId, tx);
    if (seatPurchaseId === null) {
      await this.validateLineSelection(subscriptionId, serviceMonth, subscriptionLineIds, tx);
    }
    const organization = await this.organizationReads.getOrganization(tx);
    const subInput = { subscriptionId, period, serviceMonth, seatPurchaseId, subscriptionLineIds, tx };
    const { billing, source: poolSource, ceilingParts } = await this.pool.readSubscriptionBilling(subInput);
    const endsOn =
      seatPurchaseId === null
        ? endsOnOfSubscriptionLines(await this.pool.linesOfSubscription(subscriptionId, tx))
        : null;

    return {
      ...(submitterCapacity === undefined ? {} : { submitterCapacity }),
      organizationId: (organization as { id: string }).id,
      link: { kind: 'SUBSCRIPTION', subscriptionId, seatPurchaseId, subscriptionLineIds },
      vendorId,
      continuation: false,
      startMonth: null,
      termMonths: null,
      expectedQuantity: billing.expectedQuantity,
      expectedUnitPrice: billing.comparesOriginalPrice
        ? await this.catalog.getSubscriptionOriginalPrice(subscriptionId, tx)
        : null,
      unitPriceOptional: billing.unitPriceOptional,
      requestCostCenterId: null,
      failedGrantDepartmentId: null,
      requestId: null,
      holderBound: false,
      poolSubscriptionId: null,
      ceilingParts,
      poolSource,
      renewedAssignmentId: null,
      licenseLotId: null,
      outsideTerm: outsideTermOf(period, serviceMonth, seatPurchaseId, endsOn),
    };
  }

  /**
   * Whether the caller may submit this returned invoice again, judged before its state. An invoice of a subscription or of a lot not bought for a
   * request: the IT Admin who answers for it now, whoever submitted it (NOT_RESPONSIBLE otherwise). An invoice of a request: the one who submitted it
   * (NOT_FOUND otherwise, as it always was).
   */
  async requireToResubmit(
    row: InvoiceLink,
    actorEmployeeId: string,
    tx: DbTx,
  ): Promise<ResubmissionCapacity | undefined> {
    const responsible = await this.responsibleOf(row, tx);
    if (row.linkKind === 'SUBSCRIPTION' && row.seatPurchaseId !== null) {
      if (responsible === actorEmployeeId) return 'SUBSCRIPTION_RESPONSIBLE';
      if (row.state === 'RETURNED' && row.submittedByEmployeeId === actorEmployeeId)
        return 'RETURNED_INVOICE_SUBMITTER';
      throw new PurchaseInvoiceRefusedError('NOT_RESPONSIBLE');
    }
    if (responsible === undefined) {
      if (row.submittedByEmployeeId !== actorEmployeeId) throw new PurchaseInvoiceRefusedError('NOT_FOUND');
    } else if (responsible !== actorEmployeeId) {
      throw new PurchaseInvoiceRefusedError('NOT_RESPONSIBLE');
    }
  }

  /** Who is told what became of the invoice: the IT Admin who answers for it now, the one who submitted it for an invoice of a request (or the department's acting IT Admin when the submitter is no longer a usable IT Admin), or when none is named. */
  async recipientsOf(row: InvoiceLink, tx: DbTx): Promise<string[]> {
    const responsible = await this.responsibleOf(row, tx);
    if (row.linkKind === 'SUBSCRIPTION' && row.seatPurchaseId !== null && responsible) {
      return [...new Set([responsible, row.submittedByEmployeeId])];
    }
    if (responsible !== undefined) return [responsible ?? row.submittedByEmployeeId];
    return [await this.requestInvoiceRecipientOf(row, tx)];
  }

  private async requestInvoiceRecipientOf(row: InvoiceLink, tx: DbTx): Promise<string> {
    const usable = await this.identity.findUsableItAdminEmployeeIds([row.submittedByEmployeeId], tx);
    if (usable.has(row.submittedByEmployeeId)) return row.submittedByEmployeeId;
    const requestId = await this.requestIdOf(row, tx);
    const request = requestId === null ? null : await this.invoices.requestFacts(requestId, tx);
    if (!request) return row.submittedByEmployeeId;
    const acting = await this.organizationReads.itAdminsActingFor(
      [request.departmentId],
      (ids) => this.identity.findUsableItAdminEmployeeIds(ids, tx),
      tx,
    );
    const dept = acting.get(request.departmentId);
    return dept?.inCharge ?? dept?.substitute ?? row.submittedByEmployeeId;
  }

  private async requestIdOf(row: InvoiceLink, tx: DbTx): Promise<string | null> {
    if (row.requestId !== null) return row.requestId;
    if (row.linkKind !== 'LICENSE_LOT' || row.licenseLotId === null) return null;
    return (await this.pool.findLot(row.licenseLotId, tx))?.requestId ?? null;
  }

  /** The IT Admin who answers for the subscription or lot of the invoice (null when it names none); undefined for an invoice of a request. */
  private async responsibleOf(row: InvoiceLink, tx: DbTx): Promise<string | null | undefined> {
    if (row.linkKind === 'SUBSCRIPTION' && row.subscriptionId !== null) {
      return this.catalog.getSubscriptionResponsibleItAdmin(row.subscriptionId, tx);
    }
    if (row.linkKind !== 'LICENSE_LOT' || row.licenseLotId === null) return undefined;
    const lot = await this.pool.findLot(row.licenseLotId, tx);

    return lot === null || lot.purpose === 'REQUEST' ? undefined : lot.responsibleItAdminEmployeeId;
  }

  private async requireSubmissionCapacity(input: {
    subscriptionId: string;
    actorEmployeeId: string;
    seatPurchaseId: string | null;
    grant?: ResubmissionGrant;
    tx?: DbTx;
  }): Promise<SubmitterCapacity | undefined> {
    const { subscriptionId, actorEmployeeId, seatPurchaseId, grant, tx } = input;
    const purchase = seatPurchaseId === null ? null : await this.pool.findSeatPurchase(seatPurchaseId, tx);
    const [line] = purchase ? await this.pool.linesOfIds([purchase.subscriptionLineId], tx) : [];
    const responsible = await this.catalog.getSubscriptionResponsibleItAdmin(subscriptionId, tx);
    if (seatPurchaseId === null) {
      if (responsible === actorEmployeeId) return undefined;
      throw new PurchaseInvoiceRefusedError('NOT_RESPONSIBLE');
    }

    if (grant?.seatPurchaseId === seatPurchaseId) return grant.capacity;
    if (responsible === actorEmployeeId) return 'SUBSCRIPTION_RESPONSIBLE';
    if (purchase?.recordedByEmployeeId === actorEmployeeId && line?.subscriptionId === subscriptionId) {
      return 'PURCHASE_RECORDER';
    }
    throw new PurchaseInvoiceRefusedError('NOT_RESPONSIBLE');
  }

  private async validateSeatPurchaseLink(subscriptionId: string, seatPurchaseId: string | null, tx?: DbTx) {
    if (seatPurchaseId === null) return null;
    const purchase = await this.pool.findSeatPurchase(seatPurchaseId, tx);
    if (!purchase) throw new PurchaseInvoiceRefusedError('LINK_NOT_FOUND');
    const [line] = await this.pool.linesOfIds([purchase.subscriptionLineId], tx);
    if (!line || line.subscriptionId !== subscriptionId) {
      throw new PurchaseInvoiceRefusedError('INVALID_LINE_SELECTION');
    }
    if (await this.invoices.seatPurchaseHasOpenInvoice(seatPurchaseId, tx)) {
      throw new PurchaseInvoiceRefusedError('SEAT_PURCHASE_INVOICED');
    }

    return purchase;
  }

  private async validateLineSelection(
    subscriptionId: string,
    serviceMonth: BusinessDate,
    subscriptionLineIds: readonly string[],
    tx?: DbTx,
  ): Promise<void> {
    const invoiced = await this.invoices.invoicedLinesForMonth(subscriptionId, serviceMonth, tx);
    if (subscriptionLineIds.length === 0) {
      if (invoiced.wholePeriodInvoiced) {
        throw new PurchaseInvoiceRefusedError('LINE_ALREADY_INVOICED', undefined, { lineIds: [] });
      }
      if (invoiced.lineIds.size > 0) {
        throw new PurchaseInvoiceRefusedError('LINE_ALREADY_INVOICED', undefined, { lineIds: [...invoiced.lineIds] });
      }

      return;
    }
    const lines = (await this.pool.linesOfSubscription(subscriptionId, tx)).filter((l) => l.closedReason !== 'REMOVED');
    const validIds = new Set(lines.map((l) => l.id));
    if (subscriptionLineIds.some((id) => !validIds.has(id))) {
      throw new PurchaseInvoiceRefusedError('INVALID_LINE_SELECTION');
    }
    if (invoiced.wholePeriodInvoiced) {
      throw new PurchaseInvoiceRefusedError('LINE_ALREADY_INVOICED', undefined, { lineIds: subscriptionLineIds });
    }
    const overlap = subscriptionLineIds.filter((id) => invoiced.lineIds.has(id));
    if (overlap.length > 0) {
      throw new PurchaseInvoiceRefusedError('LINE_ALREADY_INVOICED', undefined, { lineIds: overlap });
    }
  }
}
