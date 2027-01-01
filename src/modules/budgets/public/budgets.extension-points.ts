import { Injectable } from '@nestjs/common';
import { Contributions } from '../../../core/extension/contributions';
import { Hook } from '../../../core/extension/hook';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

// The points the budgets open for the contexts above them (ADR-0016, `core/extension`): they add to them or bind them from a
// `*.listener.ts` when their module starts, so the budgets never import them. One instance of each per application.

/**
 * What the requests that wait to be decided as spend cost in one Cost Center and year, in the reporting currency (`BR-MF1-06f`, RV-10). The
 * requests context holds the one definition of _a request that waits to be decided_ and gives it to the budgets, so the check of a request and
 * the screens of the budgets count the same requests and the budgets never import it (ADR-0016).
 */
export interface PendingSpendContribution {
  /** What the requests of the Cost Center that wait to be decided cost in the year; `exceptRequestId` is one that does not count. */
  pendingOf(costCenterId: string, year: number, exceptRequestId: string | null, tx?: DbTx): Promise<bigint>;
  pendingMany(pairs: readonly { costCenterId: string; year: number }[], tx?: DbTx): Promise<Map<string, bigint>>;
}

/**
 * The contexts that tell the budgets what waits to be decided as spend. The answers are added up. With nobody added, nothing waits: every
 * graph that loads the budgets loads the requests and adds its answer.
 */
@Injectable()
export class PendingSpendContributions extends Contributions<PendingSpendContribution> {
  constructor() {
    super('budgets.pending-spend');
  }

  /** What waits in the Cost Center and the year, from every context that adds its part. */
  async total(costCenterId: string, year: number, tx?: DbTx): Promise<bigint> {
    let sum = 0n;
    for (const contribution of this.all()) sum += await contribution.pendingOf(costCenterId, year, null, tx);

    return sum;
  }

  /** Batched answers keyed by `costCenterId:year`; no contributors means zero for every pair. */
  async totals(pairs: readonly { costCenterId: string; year: number }[], tx?: DbTx): Promise<Map<string, bigint>> {
    const totals = new Map<string, bigint>();
    if (pairs.length === 0) return totals;
    for (const contribution of this.all()) {
      for (const [key, amount] of await contribution.pendingMany(pairs, tx)) {
        totals.set(key, (totals.get(key) ?? 0n) + amount);
      }
    }
    return totals;
  }
}

/** What group a carried-over row belongs to: already approved (01/01 rule) or still waiting for the spending approver. */
export type CarriedOverGroup = 'APPROVED' | 'PENDING_SPEND';

/** One request's contribution to what a Cost Center carries into a year, from the single source (`SPEC §4.2.1`). */
export interface CarriedOverRow {
  requestId: string;
  costCenterId: string;
  group: CarriedOverGroup;
  amountMinor: bigint;
  applicationName: string;
  planName: string | null;
  departmentId: string;
  state: string;
}

export interface LateGrantCarry {
  requestId: string;
  costCenterId: string | null;
  employeeId: string;
  extraMonths: number;
  amountMinor: bigint;
  grantedOn: BusinessDate | null;
}

export function totalsOfRows(rows: readonly CarriedOverRow[], costCenterIds: readonly string[]) {
  const approved = new Map<string, bigint>();
  const pendingSpend = new Map<string, bigint>();
  const wanted = new Set(costCenterIds);
  for (const row of rows) {
    if (!wanted.has(row.costCenterId) || row.amountMinor <= 0n) continue;
    const target = row.group === 'APPROVED' ? approved : pendingSpend;
    target.set(row.costCenterId, (target.get(row.costCenterId) ?? 0n) + row.amountMinor);
  }
  return { approved, pendingSpend };
}

/**
 * What a Cost Center carries into a year from the year before, in the reporting currency (`QĐ-111ac`, `QĐ-111k`, `QĐ-114w`): the amount already saved
 * for that year by the requests approved so far, a right with an end at what the approval kept of it, a right with no end at twelve months of its
 * monthly price at approval. The requests context holds the one rule (the same as the pass of 01/01 that commits it), so the budget of the year after
 * is made on the number the year will really start with, and the budgets never import it (ADR-0016).
 */
export interface CarriedOverContribution {
  /** Each Cost Center that carries something into `year`, with the amount; a Cost Center that carries nothing may be left out. */
  carriedOverOf(costCenterIds: readonly string[], year: number, tx?: DbTx): Promise<Map<string, bigint>>;
  /** Every row of the organization that carries into `year` (`APPROVED` and `PENDING_SPEND`). */
  carriedOverRowsOf(year: number, tx?: DbTx): Promise<CarriedOverRow[]>;
  lateGrantCarriesOf?(year: number, tx?: DbTx): Promise<LateGrantCarry[]>;
}

/** The contexts that tell the budgets what is carried over into a year. The answers are added up; with nobody added, nothing is carried over. */
@Injectable()
export class CarriedOverContributions extends Contributions<CarriedOverContribution> {
  constructor() {
    super('budgets.carried-over');
  }

  /** Per Cost Center, from every context that adds its part; a Cost Center that nobody names is not in the answer. */
  async totals(costCenterIds: readonly string[], year: number, tx?: DbTx): Promise<Map<string, bigint>> {
    const totals = new Map<string, bigint>();
    if (costCenterIds.length === 0) return totals;
    for (const contribution of this.all()) {
      for (const [costCenterId, amount] of await contribution.carriedOverOf(costCenterIds, year, tx)) {
        totals.set(costCenterId, (totals.get(costCenterId) ?? 0n) + amount);
      }
    }

    return totals;
  }

  /** Every row carried into `year` across the organization, gathered from every contributor. */
  async rowsOf(year: number, tx?: DbTx): Promise<CarriedOverRow[]> {
    const rows: CarriedOverRow[] = [];
    for (const contribution of this.all()) {
      rows.push(...(await contribution.carriedOverRowsOf(year, tx)));
    }

    return rows;
  }

  async lateGrantCarriesOf(year: number, tx?: DbTx): Promise<LateGrantCarry[]> {
    const items: LateGrantCarry[] = [];
    for (const source of this.all()) items.push(...((await source.lateGrantCarriesOf?.(year, tx)) ?? []));
    return items;
  }

  /** Both `APPROVED` and `PENDING_SPEND` totals for `costCenterIds` in one pass over `rowsOf`. */
  async totalsByGroup(
    costCenterIds: readonly string[],
    year: number,
    tx?: DbTx,
  ): Promise<{ approved: Map<string, bigint>; pendingSpend: Map<string, bigint> }> {
    const rows = costCenterIds.length === 0 ? [] : await this.rowsOf(year, tx);
    return totalsOfRows(rows, costCenterIds);
  }
}

/** A seat a request asked for, with what the number kept of it is worked out from (`QĐ-111k`). */
export interface KeptSeat {
  assignmentId: string;
  requestId: string;
  /** The person who holds the seat: the one whose share of a group request is kept. */
  employeeId: string;
  /** The first day the seat is no longer held; null while it is open. */
  validUntil: string | null;
  /** The last day the right was given for (`expected_end_date`); null when it has none. */
  expectedEndOn: string | null;
}

/** What was kept of the year after for one seat, in dong, and the Cost Center it counts in. */
export interface KeptOfSeat {
  costCenterId: string;
  amountMinor: bigint;
}

/**
 * What the approval of the request of a seat kept of the year after for that seat (`QĐ-104a`, `QĐ-111k`): the number the pass of 01/01 would commit for it
 * (a person of a group has their own share; a seat that ends before 01/01 holds nothing; one that closes in the year holds the months to its close), in dong.
 * The requests context holds the one rule, the same as the pass of 01/01, so the running cost of the year after counts a seat a request asked for at that
 * number and the budgets never import it (ADR-0016).
 */
export interface NextYearKeptContribution {
  /** For each of these seats whose request kept an amount in dong, the amount of the seat (0 for one that holds nothing); a seat that kept none is left out. */
  keptOfSeats(seats: readonly KeptSeat[], year: number, tx?: DbTx): Promise<Map<string, KeptOfSeat>>;
}

/** The contexts that tell the budgets what was kept of a year for seats. The answers are merged by assignment; with nobody added, nothing was kept. */
@Injectable()
export class NextYearKeptContributions extends Contributions<NextYearKeptContribution> {
  constructor() {
    super('budgets.next-year-kept');
  }

  /** What was kept of `year` for each of the seats, by assignment id, from every context that adds its part. */
  async ofSeats(seats: readonly KeptSeat[], year: number, tx?: DbTx): Promise<Map<string, KeptOfSeat>> {
    const kept = new Map<string, KeptOfSeat>();
    if (seats.length === 0) return kept;
    for (const contribution of this.all()) {
      for (const [assignmentId, entry] of await contribution.keptOfSeats(seats, year, tx))
        kept.set(assignmentId, entry);
    }

    return kept;
  }
}

/** What a commitment shows of the request it is held for, as the context that keeps requests tells it. */
export interface CommitmentRequestView {
  id: string;
  software: { name: string };
  plan: { name: string } | null;
  /** The plan the request is for, null before the IT Admin links one: what the price increase already known of a review reads the price of. */
  planId: string | null;
  requester: { employeeCode: string; fullName: string };
  beneficiaryCount: number;
  spendApprovedAt: Date | null;
  /** Whose software it is: the vendor an invoice for the commitment is from; null for internal software. */
  vendorId: string | null;
}

/** A context that knows the requests commitments are held for, so that Finance reads a commitment with its request. */
export interface CommitmentRequestFacts {
  /** The requests with these ids, in one read; a request that cannot be read is not in the map. */
  factsOf(requestIds: readonly string[]): Promise<Map<string, CommitmentRequestView>>;
}

/** A context that knows whether the request a commitment is held for has ended, so that Finance may let the remainder go. */
export interface CommitmentReleaseGuard {
  canReleaseRemainder(requestId: string): Promise<boolean>;
  openRequestIdsOf(requestIds: readonly string[], tx?: DbTx): Promise<ReadonlySet<string>>;
}

/**
 * Whether Finance may let the remainder of a commitment go (`US-06-06` AC-6), bound by the requests context, which knows when a
 * request has ended. Every graph that loads the budgets loads the requests and binds it; unbound, releasing a remainder fails
 * instead of letting go of money a request may still spend.
 */
@Injectable()
export class CommitmentReleaseGuardHook extends Hook<CommitmentReleaseGuard> {
  constructor() {
    super('budgets.commitment-release-guard');
  }
}

/**
 * The requests behind a page of commitments and the vendor an invoice is from, bound by the requests context, which keeps the
 * requests. Every graph that loads the budgets loads the requests and binds it; unbound, reading the commitments fails instead
 * of showing commitments with no request.
 */
@Injectable()
export class CommitmentRequestFactsHook extends Hook<CommitmentRequestFacts> {
  constructor() {
    super('budgets.commitment-request-facts');
  }
}

/** What a purchase invoice Finance signed says that the invoice it wrote does not keep: the label it was given and how it was paid. */
export interface PurchaseInvoiceFactsView {
  label: 'NEW_PURCHASE' | 'PERIOD' | 'RENEWAL' | 'SEAT_PURCHASE';
  paymentSource: 'COMPANY_CARD' | 'IT_ADVANCE';
}

/** A context that keeps the purchase invoices, so that Finance reads the invoice of a commitment with the purchase it came from (`PI-1`). */
export interface PurchaseInvoiceFacts {
  /** The purchase invoices with these ids, in one read; an id that is not one is not in the map. */
  factsOf(purchaseInvoiceIds: readonly string[]): Promise<Map<string, PurchaseInvoiceFactsView>>;
}

/**
 * The purchase invoices behind a page of invoices, bound by the requests context, which keeps them. Every graph that loads the budgets loads the
 * requests and binds it; unbound, reading invoices that came from a purchase fails instead of showing them with no label.
 */
@Injectable()
export class PurchaseInvoiceFactsHook extends Hook<PurchaseInvoiceFacts> {
  constructor() {
    super('budgets.purchase-invoice-facts');
  }
}
