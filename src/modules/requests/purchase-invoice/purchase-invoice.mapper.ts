import type { PurchaseInvoiceDecisionRecord, PurchaseInvoiceExchangeRecord } from '../../../generated/prisma/client';
import { fromDateColumn } from '../../../core/business-date';
import { DONG, formatAmount } from '../../../core/money/money';
import type { PurchaseInvoiceFlag } from './labels/purchase-invoice-labels.policy';
import type {
  PurchaseInvoiceDetailWire,
  PurchaseInvoiceMissingPeriodWire,
  PurchaseInvoicePreviewWire,
  PurchaseInvoiceSummaryWire,
} from './purchase-invoice.dto';
import type { PurchaseInvoiceRow } from './purchase-invoice.repo';
import type { MissingInvoicePeriod, PurchaseInvoicePlan } from './purchase-invoice.types';

/** An amount in dong: the currency has no minor digits (`QĐ-111an`). */
export const dongView = (minor: bigint) => ({ amount: formatAmount(minor, 0), currency: DONG });

const monthOf = (day: string): string => day.slice(0, 7);

export function toSummary(
  row: PurchaseInvoiceRow,
  confirmDue: { confirmDueOn: string | null; confirmOverdue: boolean } = { confirmDueOn: null, confirmOverdue: false },
): PurchaseInvoiceSummaryWire {
  return {
    id: row.id,
    state: row.state,
    label: row.label,
    servicePeriodMonth: monthOf(fromDateColumn(row.serviceMonth)),
    periodIndex: row.periodIndex,
    periodCount: row.periodCount,
    matchResult: row.matchResult === 'PRICE_QUANTITY_EXCEPTION' ? 'PRICE_QUANTITY_EXCEPTION' : 'MATCHED',
    flags: row.flags as PurchaseInvoiceFlag[],
    linkKind: row.linkKind,
    requestId: row.requestId,
    subscriptionId: row.subscriptionId,
    vendorId: row.vendorId,
    vendorInvoiceNumber: row.number,
    issuedOn: fromDateColumn(row.issuedOn),
    quantity: row.quantity,
    netAmount: dongView(row.netMinor),
    paymentSource: row.paymentSource,
    submittedBy: { employeeId: row.submittedByEmployeeId },
    submittedAt: row.submittedAt.toISOString(),
    decidedAt: row.decidedAt?.toISOString() ?? null,
    confirmDueOn: confirmDue.confirmDueOn,
    confirmOverdue: confirmDue.confirmOverdue,
  };
}

export function toDetail(
  row: PurchaseInvoiceRow,
  extra: {
    documents: { documentId: string; position: number }[];
    resubmittedAsId: string | null;
    originalMinorUnits: number;
    poolFigures?: { expectedMinor: bigint | null; varianceMinor: bigint } | null;
    confirmDue?: { confirmDueOn: string | null; confirmOverdue: boolean };
    decisionRecord?: PurchaseInvoiceDecisionRecord | null;
    legacyActor?: { fullName: string; employeeCode: string } | null;
    exchangeRecord?: PurchaseInvoiceExchangeRecord | null;
  },
): PurchaseInvoiceDetailWire {
  const summary = toSummary(row, extra.confirmDue);
  const poolFigures = extra.poolFigures ?? null;
  const flags = detailFlagsOf(summary.flags, poolFigures);
  const decisionRecord = extra.decisionRecord ?? null;
  const legacyActor = extra.legacyActor ?? null;

  return {
    ...summary,
    flags,
    provisioningTaskId: row.provisioningTaskId,
    seatPurchaseId: row.seatPurchaseId,
    licenseLotId: row.licenseLotId,
    sellerName: row.sellerName,
    unitPriceOriginal:
      row.unitPriceOriginalMinor !== null
        ? {
            amount: formatAmount(row.unitPriceOriginalMinor, extra.originalMinorUnits),
            currency: row.unitPriceOriginalCurrency,
          }
        : null,
    deductibleTax: dongView(row.deductibleTaxMinor),
    nonDeductibleTax: dongView(row.nonDeductibleTaxMinor),
    chargedCostCenterId: row.chargedCostCenterId,
    decidedBy: row.decidedByEmployeeId ? { employeeId: row.decidedByEmployeeId } : null,
    returnReason: row.returnReason,
    resubmissionOfId: row.resubmissionOfId,
    resubmittedAsId: extra.resubmittedAsId,
    invoiceId: row.invoiceId,
    poolExpected: poolFigures?.expectedMinor != null ? dongView(poolFigures.expectedMinor) : null,
    poolVariance: poolFigures !== null ? dongView(poolFigures.varianceMinor) : null,
    documents: extra.documents,
    confirmation: mapConfirmationBlock(row, decisionRecord, legacyActor),
    returned: mapReturnedBlock(row, decisionRecord, legacyActor),
    exchange: mapExchangeBlock(extra.exchangeRecord ?? null, extra.originalMinorUnits),
  };
}

function detailFlagsOf(
  flags: PurchaseInvoiceFlag[],
  poolFigures: { expectedMinor: bigint | null; varianceMinor: bigint } | null,
): PurchaseInvoiceFlag[] {
  if (poolFigures !== null && poolFigures.expectedMinor === null && !flags.includes('NO_EXPECTED_AMOUNT')) {
    return [...flags, 'NO_EXPECTED_AMOUNT'];
  }
  return flags;
}

function mapConfirmationBlock(
  row: PurchaseInvoiceRow,
  record: PurchaseInvoiceDecisionRecord | null,
  legacyActor: { fullName: string; employeeCode: string } | null,
): PurchaseInvoiceDetailWire['confirmation'] {
  if (row.state !== 'CONFIRMED') return null;
  if (record && record.decision === 'CONFIRMED') {
    return {
      by: {
        employeeId: record.actorEmployeeId,
        fullName: record.actorFullName,
        employeeCode: record.actorEmployeeCode,
        role: record.actorRole as 'FINANCE',
      },
      snapshot: true,
      at: record.decidedAt.toISOString(),
      statement: record.statement,
      statementVersion: record.statementVersion,
      verifiedVia: record.verifiedVia === 'EMAIL_OTP' ? 'EMAIL_OTP' : null,
      verifiedEmail: record.verifiedEmail,
    };
  }
  if (!row.decidedByEmployeeId || !row.decidedAt) return null;
  return {
    by: {
      employeeId: row.decidedByEmployeeId,
      fullName: legacyActor?.fullName ?? '',
      employeeCode: legacyActor?.employeeCode ?? '',
      role: 'FINANCE',
    },
    snapshot: false,
    at: row.decidedAt.toISOString(),
    statement: null,
    statementVersion: null,
    verifiedVia: null,
    verifiedEmail: null,
  };
}

function mapReturnedBlock(
  row: PurchaseInvoiceRow,
  record: PurchaseInvoiceDecisionRecord | null,
  legacyActor: { fullName: string; employeeCode: string } | null,
): PurchaseInvoiceDetailWire['returned'] {
  if (row.state !== 'RETURNED') return null;
  if (record && record.decision === 'RETURNED') {
    return {
      by: {
        employeeId: record.actorEmployeeId,
        fullName: record.actorFullName,
        employeeCode: record.actorEmployeeCode,
        role: record.actorRole as 'FINANCE',
      },
      snapshot: true,
      at: record.decidedAt.toISOString(),
      reason: record.returnReason,
    };
  }
  if (!row.decidedByEmployeeId || !row.decidedAt) return null;
  return {
    by: {
      employeeId: row.decidedByEmployeeId,
      fullName: legacyActor?.fullName ?? '',
      employeeCode: legacyActor?.employeeCode ?? '',
      role: 'FINANCE',
    },
    snapshot: false,
    at: row.decidedAt.toISOString(),
    reason: row.returnReason,
  };
}

function mapExchangeBlock(
  record: PurchaseInvoiceExchangeRecord | null,
  minorUnit: number,
): PurchaseInvoiceDetailWire['exchange'] {
  if (!record) return null;
  const currency = record.currency.trim();
  return {
    currency,
    rate: record.rate.toFixed(),
    rateDate: fromDateColumn(record.rateDate),
    source: record.source,
    exchangeRateId: record.exchangeRateId,
    netOriginal: { amount: formatAmount(record.netOriginalMinor, minorUnit), currency },
    cardFeeBp: record.cardFeeBp,
  };
}

export function toPreview(plan: PurchaseInvoicePlan & { sellerName: string | null }): PurchaseInvoicePreviewWire {
  return {
    label: plan.period.label,
    servicePeriodMonth: monthOf(plan.serviceMonth),
    periodIndex: plan.period.periodIndex,
    periodCount: plan.period.periodCount,
    matchResult: plan.match.result,
    flags: plan.flags,
    chargedCostCenter: plan.chargedCostCenterId ? { id: plan.chargedCostCenterId } : null,
    commitment: plan.commitment
      ? { id: plan.commitment.id, remaining: dongView(plan.commitment.remainingMinor) }
      : null,
    sellerName: plan.sellerName,
  };
}

/** A period without an invoice with the names of its plan and department, as the list of them shows it. */
export function toMissingPeriod(
  row: MissingInvoicePeriod,
  names: {
    plan: { planId: string; planName: string; applicationName: string; logoUrl: string | null };
    department: { id: string; name: string } | null;
  },
): PurchaseInvoiceMissingPeriodWire {
  return {
    linkKind: row.link.kind,
    requestId: row.link.kind === 'REQUEST' ? row.link.requestId : null,
    subscriptionId: row.link.kind === 'SUBSCRIPTION' ? row.link.subscriptionId : null,
    licenseLotId: row.link.kind === 'LICENSE_LOT' ? row.link.licenseLotId : null,
    label: row.label,
    servicePeriodMonth: monthOf(row.serviceMonth),
    periodIndex: row.periodIndex,
    periodCount: row.periodCount,
    paymentDate: row.paymentDate,
    dueDate: row.dueDate,
    plan: names.plan,
    department: names.department,
  };
}
