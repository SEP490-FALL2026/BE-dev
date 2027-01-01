import { Injectable } from '@nestjs/common';
import { Page, pageOf } from '../../../core/application/pagination';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { BudgetsApi } from '../../budgets/public/budgets.api';
import { LicenseLotApi } from '../../catalog/public/license-lot.api';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import { FinanceApi } from '../../finance/public/finance.api';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import {
  confirmDueSummaryOf,
  nonWorkingBoundsAround,
  overdueCutoffUtc,
  PURCHASE_INVOICE_CONFIRM_WORKING_DAYS_PARAM,
} from './confirm-due/purchase-invoice-confirm-due.policy';
import { PurchaseInvoiceRefusedError } from './purchase-invoice.errors';
import type { PurchaseInvoiceDetailWire, PurchaseInvoiceSummaryWire } from './purchase-invoice.dto';
import { toDetail, toSummary } from './purchase-invoice.mapper';
import { PurchaseInvoiceRepo, type PurchaseInvoiceRow, type PurchaseInvoiceScope } from './purchase-invoice.repo';

/**
 * Reads of purchase invoices (`PI-1`). Finance reads every one; the IT Admin reads what they submitted, the invoices of
 * the subscriptions and lots they answer for now (`QĐ-118f`), the invoices of the requests of the departments they work
 * (`D8`), and the invoices of license lots bought for requests of those departments (`D01-12`): a filter that names
 * nothing of theirs is an empty page and an id that is not theirs is not found.
 */
@Injectable()
export class PurchaseInvoiceQueryService {
  constructor(
    private readonly invoices: PurchaseInvoiceRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
    private readonly finance: FinanceApi,
    private readonly budgets: BudgetsApi,
    private readonly subscriptions: SubscriptionPeriodApi,
    private readonly lots: LicenseLotApi,
    private readonly operatingParameters: OperatingParametersApi,
  ) {}

  async page(
    actor: AuthenticatedPrincipal,
    query: {
      state?: 'SUBMITTED' | 'CONFIRMED' | 'RETURNED';
      label?: 'NEW_PURCHASE' | 'PERIOD' | 'RENEWAL' | 'SEAT_PURCHASE';
      vendorId?: string;
      subscriptionId?: string;
      requestId?: string;
      servicePeriodMonth?: string;
      confirmOverdue?: 'true' | 'false';
      page: number;
      pageSize: number;
    },
  ): Promise<Page<PurchaseInvoiceSummaryWire>> {
    const dueContext = await this.confirmDueContext();
    const confirmOverdue =
      query.confirmOverdue !== undefined
        ? {
            overdue: query.confirmOverdue === 'true',
            cutoffUtc: overdueCutoffUtc(
              dueContext.today,
              dueContext.workingDays,
              dueContext.nonWorking,
              dueContext.timeZone,
            ),
          }
        : undefined;
    const { rows, total } = await this.invoices.page(
      {
        state: query.state,
        label: query.label,
        vendorId: query.vendorId,
        subscriptionId: query.subscriptionId,
        requestId: query.requestId,
        serviceMonth: query.servicePeriodMonth ? `${query.servicePeriodMonth}-01` : undefined,
        confirmOverdue,
      },
      await this.scopeOf(actor),
      (query.page - 1) * query.pageSize,
      query.pageSize,
    );

    return pageOf(
      rows.map((row) =>
        toSummary(
          row,
          confirmDueSummaryOf(
            row,
            dueContext.workingDays,
            dueContext.nonWorking,
            dueContext.timeZone,
            dueContext.today,
          ),
        ),
      ),
      total,
      query.page,
      query.pageSize,
    );
  }

  /** Throws PurchaseInvoiceRefusedError('NOT_FOUND') for an invoice that is not there or not the person's to read. */
  async get(actor: AuthenticatedPrincipal, id: string): Promise<PurchaseInvoiceDetailWire> {
    const row = await this.invoices.readableBy(id, await this.scopeOf(actor));
    if (!row) throw new PurchaseInvoiceRefusedError('NOT_FOUND');

    return this.detailOf(row);
  }

  /** One invoice with its files and what was submitted in its place, as the detail shows it. */
  async detailOf(row: PurchaseInvoiceRow): Promise<PurchaseInvoiceDetailWire> {
    const [documents, resubmitted, currency, invoiceInfo, confirmDue, decisionRecord, exchangeRecord] =
      await Promise.all([
        this.invoices.documentsOf([row.id]),
        row.state === 'RETURNED' ? this.invoices.resubmittedAs([row.id]) : Promise.resolve(new Map<string, string>()),
        this.finance.findCurrency(row.unitPriceOriginalCurrency),
        row.state === 'CONFIRMED' ? this.budgets.purchaseInvoiceInfo(row.id) : Promise.resolve(null),
        row.state === 'SUBMITTED'
          ? this.confirmDueContext().then((ctx) =>
              confirmDueSummaryOf(row, ctx.workingDays, ctx.nonWorking, ctx.timeZone, ctx.today),
            )
          : Promise.resolve({ confirmDueOn: null, confirmOverdue: false }),
        row.state !== 'SUBMITTED' ? this.invoices.findDecisionRecord(row.id) : Promise.resolve(null),
        this.invoices.findExchangeRecord(row.id),
      ]);

    const legacyActor = await this.resolveLegacyActor(row, decisionRecord);

    return toDetail(row, {
      documents: documents.get(row.id) ?? [],
      resubmittedAsId: resubmitted.get(row.id) ?? null,
      originalMinorUnits: currency?.minorUnit ?? 2,
      poolFigures: invoiceInfo?.poolFigures ?? null,
      confirmDue,
      decisionRecord,
      legacyActor,
      exchangeRecord,
    });
  }

  private async resolveLegacyActor(
    row: PurchaseInvoiceRow,
    decisionRecord: unknown,
  ): Promise<{ fullName: string; employeeCode: string } | null> {
    if (decisionRecord !== null || row.state === 'SUBMITTED' || row.decidedByEmployeeId === null) return null;
    const emp = await this.organizationReads.getEmployee(row.decidedByEmployeeId);
    return emp ? { fullName: emp.fullName, employeeCode: emp.employeeCode } : null;
  }

  private async confirmDueContext() {
    const [org, workingDaysRaw] = await Promise.all([
      this.organizationReads.getOrganization(),
      this.operatingParameters.getValue(PURCHASE_INVOICE_CONFIRM_WORKING_DAYS_PARAM),
    ]);
    const workingDays = Number(workingDaysRaw);
    const today = await this.organizationReads.businessToday();
    const { from, to } = nonWorkingBoundsAround(today, workingDays);
    const nonWorking = await this.operatingParameters.getNonWorkingDates(from, to);
    return { workingDays, timeZone: org?.timeZone ?? 'Asia/Ho_Chi_Minh', today, nonWorking };
  }

  private async scopeOf(actor: AuthenticatedPrincipal): Promise<PurchaseInvoiceScope> {
    if (actor.roles.includes('FINANCE')) return { kind: 'ALL' };

    const departmentIds = await this.organizationReads.getItAdminScope(actor.employeeId, (ids) =>
      this.identity.findUsableItAdminEmployeeIds(ids),
    );
    const requestLicenseLotIds = await this.requestLotIdsInDepartments(departmentIds);

    return {
      kind: 'IT_ADMIN',
      employeeId: actor.employeeId,
      subscriptionIds: await this.subscriptions.getResponsibleSubscriptionIds(actor.employeeId),
      licenseLotIds: await this.lots.getResponsibleLotIds(actor.employeeId),
      requestLicenseLotIds,
      departmentIds,
    };
  }

  private async requestLotIdsInDepartments(departmentIds: readonly string[]): Promise<string[]> {
    if (departmentIds.length === 0) return [];
    const requestLots = await this.lots.getRequestPurposeLots();
    if (requestLots.length === 0) return [];
    const allowedRequestIds = await this.invoices.filterRequestIdsInDepartments(
      requestLots.map((lot) => lot.requestId),
      departmentIds,
    );

    return requestLots.filter((lot) => allowedRequestIds.has(lot.requestId)).map((lot) => lot.id);
  }
}
