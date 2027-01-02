import { Inject, Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { searchKey } from '../../../core/search-key';
import { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { ApplicationFactsService } from '../catalog-entry/application-facts.service';
import {
  DocumentAlreadyAttachedError,
  DocumentNotFoundError,
  DocumentNotReadyToAttachError,
  DocumentPurposeMismatchError,
} from '../contract/contract.errors';
import { DocumentService } from '../contract/document.service';
import { ProvisioningEvidenceDocumentService } from '../contract/provisioning-evidence-document.service';
import { EvidenceDocumentService } from '../contract/contract-evidence.service';
import { EvidenceExpiryService } from '../contract/evidence/evidence-expiry.service';
import { PlanFactsService } from '../plan/plan-facts.service';
import { SeatTargetService } from '../subscription/seat-target.service';
import { SubscriptionFactsService } from '../subscription/subscription-facts.service';
import { VendorFactsService } from '../vendor/vendor-facts.service';
import { EmergencySeatFactsService } from '../workspace/emergency-seat/emergency-seat-facts.service';
import { DocumentAttachRefusedError } from './catalog.errors';
import type {
  BaselineSubscription,
  CatalogEntry,
  CatalogEntryMatch,
  CatalogOnboardingFacts,
  PlanRevocationInfo,
  PlanSummary,
  PlanSummaryWithLogo,
  PlanUsageRate,
  PlanUsageRateSnapshot,
  PoolSubscription,
  RuleSubscription,
  StockPlanFilter,
  StockPlanPage,
  SubscriptionPrice,
  WorkspaceDuty,
  SeatTarget,
  SeatTargetRef,
  ProvisioningEvidencePurpose,
  EvidenceOwner,
  EvidencePurpose,
  EmergencySeatInterval,
  EmergencyAccountDuty,
} from './catalog.types';

/**
 * The catalog facade other modules call (ADR-0013: `licensing → catalog`). It exposes what the assignments of seats
 * need to know about a subscription or an internal plan and nothing of how the catalog keeps it.
 */
@Injectable()
export class CatalogApi {
  @Inject(EvidenceDocumentService)
  private readonly ownerEvidence!: EvidenceDocumentService;
  @Inject(EvidenceExpiryService)
  private readonly evidenceExpiry!: EvidenceExpiryService;

  constructor(
    private readonly seatTargets: SeatTargetService,
    private readonly evidence: ProvisioningEvidenceDocumentService,
    private readonly plans: PlanFactsService,
    private readonly subscriptions: SubscriptionFactsService,
    private readonly vendors: VendorFactsService,
    private readonly applicationLookup: ApplicationFactsService,
    private readonly documents: DocumentService,
    private readonly emergencySeats: EmergencySeatFactsService,
  ) {}

  emergencySeatsOn(
    subscriptionIds: readonly string[],
    day: BusinessDate,
    tx?: DbTx,
  ): Promise<ReadonlyMap<string, number>> {
    return this.emergencySeats.count(subscriptionIds, { on: day }, tx);
  }

  emergencySeatsNotEnded(
    subscriptionIds: readonly string[],
    day: BusinessDate,
    tx?: DbTx,
  ): Promise<ReadonlyMap<string, number>> {
    return this.emergencySeats.count(subscriptionIds, { notEndedOn: day }, tx);
  }

  emergencySeatsToCarry(subscriptionIds: readonly string[], tx?: DbTx): Promise<ReadonlyMap<string, number>> {
    return this.emergencySeats.countToCarry(subscriptionIds, tx);
  }

  getEmergencyAccountsHeldBy(employeeIds: readonly string[], tx?: DbTx): Promise<EmergencyAccountDuty[]> {
    return this.emergencySeats.getEmergencyAccountsHeldBy(employeeIds, tx);
  }

  emergencySeatIntervals(
    subscriptionIds: readonly string[] | 'ALL',
    from: BusinessDate,
    untilExclusive: BusinessDate | null,
    tx?: DbTx,
  ): Promise<EmergencySeatInterval[]> {
    return this.emergencySeats.intervals(subscriptionIds, from, untilExclusive, tx);
  }

  /**
   * Attaches an uploaded signed record (`BM-06`) to the person who signed it, in the transaction of the caller: only the IT Admin
   * who uploaded it, only once. Throws DocumentAttachRefusedError for a file that is not the uploader's, of another kind, not
   * uploaded or already attached.
   */
  async attachSignatureRecord(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    input: { documentId: string; signerEmployeeId: string },
  ): Promise<void> {
    try {
      await this.documents.attachSignatureRecord(tx, actor, input);
    } catch (error) {
      if (error instanceof DocumentNotFoundError) throw new DocumentAttachRefusedError('NOT_FOUND');
      if (error instanceof DocumentAlreadyAttachedError) throw new DocumentAttachRefusedError('ALREADY_ATTACHED');
      if (error instanceof DocumentNotReadyToAttachError) throw new DocumentAttachRefusedError('NOT_READY_TO_ATTACH');
      if (error instanceof DocumentPurposeMismatchError) throw new DocumentAttachRefusedError('PURPOSE_MISMATCH');
      throw error;
    }
  }

  /**
   * The applications with these ids as a collector's allowlist needs to judge them: name, kind, whether the application is a
   * communication service (it stands in the group Liên lạc, `QĐ-111e`; never reported, `QĐ-62o`) and whether it is retired. An id that does not exist is absent.
   */
  getCollectorApplications(ids: readonly string[], tx?: DbTx) {
    return this.applicationLookup.collectorApplications(ids, tx);
  }

  /**
   * The workspaces of K2 plans these employees own (the primary owner) or administer (an owner or administrator on the profile), one
   * row for each person and plan, in one read (`US-03-04` AC-28): what a person who leaves must hand over. No secret is held.
   */
  getWorkspaceDutiesOf(employeeIds: readonly string[], tx?: DbTx): Promise<WorkspaceDuty[]> {
    return this.plans.workspaceDutiesOf(employeeIds, tx);
  }

  /**
   * The application of the catalog that is the same software as a declaration by its name and its web page, with its plans (`QĐ-111b`): what a person who
   * proposes software the catalog already has is told, so they ask for it as case A. Null when the catalog has nothing like it. The rule is the one of
   * `duplicateOf`, shared with the IT Admin who declares an application.
   */
  async findCatalogEntryOfSoftware(
    tx: DbTx,
    declared: { name: string; homepageUrl: string },
  ): Promise<CatalogEntryMatch | null> {
    const found = await this.applicationLookup.duplicateOfDeclared(tx, declared);
    const entry = found && (await this.getCatalogEntry(tx, found.applicationId));

    return found && entry ? { by: found.by, entry } : null;
  }

  /**
   * One application of the catalog with its plans, for a new application proposal that names it (`QĐ-111a`); `planName` finds the plan of that name, if the
   * application has it. Null when the application does not exist.
   */
  async getCatalogEntry(tx: DbTx, applicationId: string, planName?: string): Promise<CatalogEntry | null> {
    const facts = await this.applicationLookup.entryFacts(tx, applicationId);
    if (!facts) return null;
    const plans = await this.plans.plansOfApplication(applicationId, tx);
    const named =
      planName === undefined ? undefined : plans.find((plan) => searchKey(plan.name) === searchKey(planName));

    return {
      applicationId: facts.id,
      name: facts.name,
      status: facts.catalogStatus,
      vendor: facts.vendor,
      plans: plans
        .slice(0, 20)
        .map((plan) => ({ planId: plan.id, name: plan.name, provisioningType: plan.provisioningType })),
      planTotal: plans.length,
      planNamed: named ? { planId: named.id, name: named.name } : null,
    };
  }

  /** The plans with these ids by name, with their application, as far as they exist; `tx` reads in the caller's transaction, which sees the plans it made. */
  getPlanSummaries(ids: readonly string[], tx?: DbTx): Promise<PlanSummary[]> {
    return this.plans.summaries(ids, tx);
  }

  /** All plans belonging to an application (for GH-4 same-application plan-switch checks). */
  async getPlansOfApplication(
    applicationId: string,
    tx?: DbTx,
  ): Promise<{ id: string; name: string; provisioningType: string }[]> {
    const plans = await this.plans.plansOfApplication(applicationId, tx);

    return plans.map((plan) => ({ id: plan.id, name: plan.name, provisioningType: plan.provisioningType }));
  }

  /** The same with the logo of the application of each plan (the https link the IT Admin pasted, or null), in the same read. */
  getPlanSummariesWithLogo(ids: readonly string[], tx?: DbTx): Promise<PlanSummaryWithLogo[]> {
    return this.plans.summariesWithLogo(ids, tx);
  }

  /**
   * What a plan is bought at (kind, unit price and billing cycle), from the main subscription of the plan: the newest priced
   * active one; else the reference price of the plan when it has one (`QĐ-113a`, `source` says which); null when it has none. It is the plan's price whatever department asks (S1-02). With `on`, the price of that day:
   * the main one among the periods that run on it (begun, not ended, not yet continued by a later period that has begun), and
   * the newest priced one as above only when no period runs on it.
   */
  getPlanPrice(planId: string, tx?: DbTx, on?: BusinessDate) {
    return this.subscriptions.priceOfPlan(planId, tx, on);
  }

  /**
   * What a plan is bought at by a subscription alone: null when none prices it, even if the plan has a reference price (`QĐ-113a`). The price of the
   * cost of a seat, an adjustment and savings; `getPlanPrice` is for pricing a request, which the reference price may stand in for.
   */
  getSubscriptionPlanPrice(planId: string, tx?: DbTx, on?: BusinessDate) {
    return this.subscriptions.subscriptionPriceOfPlan(planId, tx, on);
  }

  /** The subscriptions of the plan a seat can be taken from today: the shared pool of the plan (`QĐ-103d`); a next period recorded ahead of its start is not one while the period it continues is (its seats are carried from it). */
  getGrantableSubscriptions(planId: string, today: BusinessDate, tx?: DbTx): Promise<PoolSubscription[]> {
    return this.subscriptions.grantableOfPlan(planId, today, tx);
  }

  /** The same for many plans in one read, by plan (a plan with none is absent): what the stock of a queue of grants is counted from. */
  getGrantableSubscriptionsOfPlans(
    planIds: readonly string[],
    today: BusinessDate,
    tx?: DbTx,
  ): Promise<Map<string, PoolSubscription[]>> {
    return this.subscriptions.grantableOfPlans(planIds, today, tx);
  }

  /**
   * One page of the plans that give out seats (K2), keys (K4) or personal accounts (K1), by application then plan, each with the subscriptions a seat
   * can be taken from today (the shared pool of the plan, `getGrantableSubscriptions`) and the total for the same filter, from one snapshot: what
   * the stock summary of the IT Admin counts over (`QĐ-111n`). A plan with no such subscription is absent; with `responsibleItAdminEmployeeId`
   * only that IT Admin's subscriptions count.
   */
  getStockPlans(filter: StockPlanFilter): Promise<StockPlanPage> {
    return this.subscriptions.stockPlansPage(filter);
  }

  /**
   * Read-only check matching attachPurchaseDocuments (uploader, purpose, status) for invoice preview.
   * Throws DocumentAttachRefusedError.
   */
  async assertPurchaseDocumentsAttachable(
    actor: AuthenticatedPrincipal,
    documentIds: readonly string[],
  ): Promise<void> {
    try {
      await this.documents.assertPurchaseDocumentsAttachable(actor, documentIds);
    } catch (error) {
      if (error instanceof DocumentNotFoundError) throw new DocumentAttachRefusedError('NOT_FOUND');
      if (error instanceof DocumentAlreadyAttachedError) throw new DocumentAttachRefusedError('ALREADY_ATTACHED');
      if (error instanceof DocumentNotReadyToAttachError) throw new DocumentAttachRefusedError('NOT_READY_TO_ATTACH');
      if (error instanceof DocumentPurposeMismatchError) throw new DocumentAttachRefusedError('PURPOSE_MISMATCH');
      throw error;
    }
  }

  /**
   * Attaches the purchase documents of a purchase invoice (`PI-1`) to it in the transaction of the caller: only `PURCHASE_DOCUMENT` files the actor uploaded
   * that are uploaded and not attached yet. Throws DocumentAttachRefusedError.
   */
  async attachPurchaseDocuments(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    input: { documentIds: readonly string[]; purchaseInvoiceId: string },
  ): Promise<void> {
    try {
      await this.documents.attachPurchaseDocuments(tx, actor, input);
    } catch (error) {
      if (error instanceof DocumentNotFoundError) throw new DocumentAttachRefusedError('NOT_FOUND');
      if (error instanceof DocumentAlreadyAttachedError) throw new DocumentAttachRefusedError('ALREADY_ATTACHED');
      if (error instanceof DocumentNotReadyToAttachError) throw new DocumentAttachRefusedError('NOT_READY_TO_ATTACH');
      if (error instanceof DocumentPurposeMismatchError) throw new DocumentAttachRefusedError('PURPOSE_MISMATCH');
      throw error;
    }
  }

  /**
   * Attaches the proofs of payment a case outside the process (`SBF-07a`) was closed with to it in the transaction of the caller: only `PURCHASE_DOCUMENT` files
   * the actor uploaded that are uploaded and not attached yet. Throws DocumentAttachRefusedError.
   */
  async attachOutOfProcessCaseDocuments(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    input: { documentIds: readonly string[]; outOfProcessCaseId: string },
  ): Promise<void> {
    try {
      await this.documents.attachOutOfProcessCaseDocuments(tx, actor, input);
    } catch (error) {
      if (error instanceof DocumentNotFoundError) throw new DocumentAttachRefusedError('NOT_FOUND');
      if (error instanceof DocumentAlreadyAttachedError) throw new DocumentAttachRefusedError('ALREADY_ATTACHED');
      if (error instanceof DocumentNotReadyToAttachError) throw new DocumentAttachRefusedError('NOT_READY_TO_ATTACH');
      if (error instanceof DocumentPurposeMismatchError) throw new DocumentAttachRefusedError('PURPOSE_MISMATCH');
      throw error;
    }
  }

  /** The price the vendor quoted for the main subscription of the plan, in the currency it was quoted in (`R-44`); null when none was kept. */
  getPlanOriginalPrice(planId: string, tx?: DbTx, on?: BusinessDate) {
    return this.subscriptions.originalPriceOfPlan(planId, tx, on);
  }

  /** The price the vendor quoted for one subscription, in the currency it was quoted in (`R-44`); null when none was kept. */
  getSubscriptionOriginalPrice(subscriptionId: string, tx?: DbTx) {
    return this.subscriptions.originalPriceOfSubscription(subscriptionId, tx);
  }

  /** What one subscription (or a specific plan line of it) is bought at (unit price and billing cycle); null when it has no price. */
  getSubscriptionPrice(subscriptionId: string, tx?: DbTx, planId?: string): Promise<SubscriptionPrice | null> {
    return this.subscriptions.priceOfSubscription(subscriptionId, tx, planId);
  }

  /**
   * Every active subscription of the company with its price and term: what the baseline of the budget starts from (`FR-5.15`). Its cost is
   * charged to the departments of the people who hold its seats, the idle seats to the shared pool (`QĐ-103k`), so none is left out for
   * owning no department.
   */
  getBaselineSubscriptions(tx?: DbTx): Promise<BaselineSubscription[]> {
    return this.subscriptions.baselineOf(tx);
  }

  /**
   * Replaces what the organization knows of the usage of its plans priced per seat with what one weekly pass of the usage rules found
   * (`KPI-3`, `QĐ-109d`), in the transaction of the caller: the module of the rules pushes it here, so the budget reads it below that module.
   */
  replacePlanUsageRates(
    tx: DbTx,
    organizationId: string,
    assessedOn: BusinessDate,
    rates: readonly PlanUsageRate[],
  ): Promise<void> {
    return this.plans.replaceUsageRates(tx, organizationId, assessedOn, rates);
  }

  /**
   * `KPI-3` in percent of each of these plans (`QĐ-109d`): the seats with activity in the 30 days before the last pass over the seats bought,
   * for a plan priced per seat that the pass judged. A plan with no usage known is absent (no figure, never zero).
   */
  getPlanKpi3(planIds: readonly string[], tx?: DbTx): Promise<Map<string, number>> {
    return this.plans.kpi3Of(planIds, tx);
  }

  /** Latest weekly usage-rate snapshots across all PER_SEAT plans that have data (SPEC R1). */
  getUsageRates(tx?: DbTx): Promise<PlanUsageRateSnapshot[]> {
    return this.plans.usageRates(tx);
  }

  /** The subscriptions that grant seats on `day` (active, not taken over by a later period that runs, not ended), with their plan facts, in one read. */
  getSubscriptionsGrantingOn(day: BusinessDate, tx?: DbTx): Promise<RuleSubscription[]> {
    return this.subscriptions.grantingOn(day, tx);
  }

  /** The IT Admin named responsible for the subscription; null when it names none: who answers for a seat of the shared pool. */
  getSubscriptionResponsibleItAdmin(subscriptionId: string, tx?: DbTx): Promise<string | null> {
    return this.subscriptions.responsibleItAdminOf(subscriptionId, tx);
  }

  /** The vendor of the application of the plan, null for internal software: whose tax profile estimates its price. */
  getPlanVendorId(planId: string, tx?: DbTx): Promise<string | null> {
    return this.plans.vendorIdOf(planId, tx);
  }

  /** The vendor of the application of each of the plans, in one read; internal software has none and a plan that does not exist is not in the map. */
  getPlanVendorIds(planIds: readonly string[]): Promise<Map<string, string | null>> {
    return this.plans.vendorIdsOf(planIds);
  }

  /** Declared emergency account identities of the application's plans/workspaces (`QĐ-104g`). */
  getEmergencyAccountIdentitiesOfApplication(applicationId: string, tx?: DbTx): Promise<string[]> {
    return this.plans.emergencyIdentitiesOfApplication(applicationId, tx);
  }

  /** Working declared workspace admins of the application (`QĐ-147a`, `D21-11`). */
  getWorkingDeclaredAdminsOfApplication(applicationId: string, tx?: DbTx): Promise<Set<string>> {
    return this.plans.workingDeclaredAdminsOfApplication(applicationId, tx);
  }

  /** The IT Admin responsible for the application now (`QĐ-111g`), or null when it does not exist. */
  getApplicationResponsibleItAdminId(applicationId: string, tx?: DbTx): Promise<string | null> {
    return this.applicationLookup.responsibleItAdminIdOf(applicationId, tx);
  }

  /** The name of the vendor, or null when there is none: for the assessment of software that is not in the catalog. */
  async getVendorName(id: string, tx?: DbTx): Promise<string | null> {
    return this.vendors.nameOf(id, tx);
  }

  /** How the seats of these plans are taken away, in one read: the kind of provisioning, the note and the loss of data on removal. */
  getPlanRevocationInfo(planIds: readonly string[], tx?: DbTx): Promise<PlanRevocationInfo[]> {
    return this.plans.revocationInfos(planIds, tx);
  }

  /** The plans of the other applications in the functional group of the plan's application (at most `limit`, by id); none for the group Khác, which is no one function. */
  getSimilarPlanIds(planId: string, limit: number, tx?: DbTx): Promise<string[]> {
    return this.plans.similarIds(planId, limit, tx);
  }

  /** How many applications, plans and subscriptions exist, for the onboarding checklist. */
  async getOnboardingFacts(): Promise<CatalogOnboardingFacts> {
    const applications = await this.applicationLookup.count();
    const plans = await this.plans.count();
    const subscriptions = await this.subscriptions.count();
    return { applications, plans, subscriptions };
  }

  /** The seat target without a lock, or null when the subscription or the plan does not exist. */
  findSeatTarget(ref: SeatTargetRef, tx?: DbTx): Promise<SeatTarget | null> {
    return this.seatTargets.find(ref, tx);
  }

  /** The seat targets of many plans in one read, without a lock; a plan that does not exist is absent. */
  findPlanSeatTargets(planIds: readonly string[], tx?: DbTx): Promise<SeatTarget[]> {
    return this.seatTargets.findPlans(planIds, tx);
  }

  /**
   * The seat target, locked until the caller's transaction ends: the subscription `FOR UPDATE`, so writers of its seats
   * queue and a change of its quantity waits; an internal plan `FOR SHARE`. Null when it does not exist.
   */
  lockSeatTarget(tx: DbTx, ref: SeatTargetRef): Promise<SeatTarget | null> {
    return this.seatTargets.lock(tx, ref);
  }

  getSubscriptionServingLineIds(
    subscriptionId: string,
    day: BusinessDate,
    tx?: DbTx,
  ): Promise<{ hasLines: boolean; servingLineIds: string[] }> {
    return this.subscriptions.servingLineIdsOfSubscription(subscriptionId, day, tx);
  }

  async attachProvisioningEvidence(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    input: {
      documentIds: readonly string[];
      provisioningTaskId: string;
      purpose: ProvisioningEvidencePurpose;
      now?: Date;
    },
  ): Promise<void> {
    try {
      await this.evidence.attach(tx, actor, input);
    } catch (error) {
      if (error instanceof DocumentNotFoundError) throw new DocumentAttachRefusedError('NOT_FOUND');
      if (error instanceof DocumentAlreadyAttachedError) throw new DocumentAttachRefusedError('ALREADY_ATTACHED');
      if (error instanceof DocumentNotReadyToAttachError) throw new DocumentAttachRefusedError('NOT_READY_TO_ATTACH');
      if (error instanceof DocumentPurposeMismatchError) throw new DocumentAttachRefusedError('PURPOSE_MISMATCH');
      throw error;
    }
  }

  listProvisioningEvidence(taskId: string, tx?: DbTx) {
    return this.evidence.list(taskId, tx);
  }

  async attachEvidence(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    input: { owner: EvidenceOwner; purpose: EvidencePurpose; documentIds: readonly string[]; now?: Date },
  ): Promise<void> {
    try {
      await this.ownerEvidence.attach(tx, actor, input);
    } catch (error) {
      if (error instanceof DocumentNotFoundError) throw new DocumentAttachRefusedError('NOT_FOUND');
      if (error instanceof DocumentAlreadyAttachedError) throw new DocumentAttachRefusedError('ALREADY_ATTACHED');
      if (error instanceof DocumentNotReadyToAttachError) throw new DocumentAttachRefusedError('NOT_READY_TO_ATTACH');
      if (error instanceof DocumentPurposeMismatchError) throw new DocumentAttachRefusedError('PURPOSE_MISMATCH');
      throw error;
    }
  }

  attachRequiredEvidence(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    input: { owner: EvidenceOwner; purpose: EvidencePurpose; documentIds?: readonly string[]; now?: Date },
  ): Promise<string[]> {
    return this.ownerEvidence.attachRequired(tx, actor, input);
  }

  listEvidence(owner: EvidenceOwner, tx?: DbTx) {
    return this.ownerEvidence.list(owner, tx);
  }

  pageEvidence(owner: EvidenceOwner, query: { page: number; pageSize: number }) {
    return this.ownerEvidence.page(owner, query);
  }

  issueEvidenceLink(actor: AuthenticatedPrincipal, input: { owner: EvidenceOwner; documentId: string }) {
    return this.ownerEvidence.issueLink(actor, input);
  }

  /** Expires READY evidence files of `owner` in storage and DB (`QĐ-108g`). */
  expireEvidence(input: { owner: { kind: 'SAAS_ISSUE'; id: string }; now: Date }): Promise<number> {
    return this.evidenceExpiry.expireEvidence(input);
  }

  /** Returns up to `limit` SAAS_ISSUE owner ids that still hold READY files attached on or before `attachedBefore`. */
  evidenceOwnersWithFiles(input: {
    kind: 'SAAS_ISSUE';
    attachedBefore: Date;
    afterOwnerId?: string;
    limit: number;
  }): Promise<string[]> {
    return this.evidenceExpiry.ownersWithFiles(input);
  }

  issueProvisioningEvidenceLink(
    actor: AuthenticatedPrincipal,
    input: { provisioningTaskId: string; documentId: string },
  ) {
    return this.evidence.issueLink(actor, input);
  }

  /** Batched policy cross-check candidates, including other plans of the same application. */
  similarPlanIdsOf(
    planIds: readonly string[],
    options: { includeSameApplication: true },
    tx?: DbTx,
  ): Promise<Map<string, { planIds: string[]; truncated: boolean; groupName: string | null }>> {
    return this.plans.similarPlanIdsOf(planIds, options, tx);
  }

  readPurchaseDocument(appUserId: string, documentId: string) {
    return this.documents.readPurchaseDocument(appUserId, documentId);
  }
}
