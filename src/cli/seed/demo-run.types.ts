import type { DemoAccountPlanItem, DemoAccountSpec } from '../../modules/installation/public/demo-accounts.types';
import type { BusinessDate } from '../../core/business-date';
import type { LocalDemoStockIdleTask as DemoStockIdleTask } from '../../modules/budgets/public/local-demo-stock-idle-task.api';
import type { DemoApiClient } from './demo-api-client';
import type { DemoFixture } from './fixture/demo-fixture.types';
import type { LocalDemoAllowlistEntry } from '../../modules/usage/public/local-demo-allowlist.api';
import type { LocalDemoCollectorApi } from '../../modules/devices/public/local-demo-collector.api';

/**
 * - `present`: already as the fixture wants it, nothing written.
 * - `done`: this run wrote it (apply).
 * - `planned`: absent or behind, apply would write it (plan).
 * - `waiting`: cannot be judged yet, a step it needs is planned (plan).
 * - `conflict`: something not of the dataset holds the place, or the data went another way: nothing written, never forced.
 * - `blocked`: a step it needs ended in conflict or failed (apply).
 * - `failed`: an unexpected answer or an unreachable API stopped the run here.
 */
export type StepStatus = 'present' | 'done' | 'planned' | 'waiting' | 'conflict' | 'blocked' | 'failed';

export interface StepReport {
  key: string;
  title: string;
  status: StepStatus;
  /** Why, in words; never a password, a token or a value of a private file. */
  detail?: string;
}

export interface StepOutcome {
  status: Extract<StepStatus, 'present' | 'done' | 'planned' | 'conflict'>;
  detail?: string;
}

/** Contract matching `LocalDemoInvoiceTaskApi.open` (HĐ-3, wired to the real facade in T5B.3). */
export interface DemoInvoiceTaskInput {
  subjectKind: 'SUBSCRIPTION' | 'REQUEST' | 'LICENSE_LOT';
  subjectId: string;
  paymentDate: string;
  dueOn: string;
}

export interface DemoInvoiceTaskWriter {
  open(organizationId: string, task: DemoInvoiceTaskInput): Promise<boolean>;
}

/** The in-process part: the demo accounts, employee lookup, and the lock of a budget cycle the versions of the dataset are sent to. */
export interface DemoAccountsPort {
  findEmployees(codes: readonly string[]): Promise<Map<string, { id: string; status: string }>>;
  describe(specs: readonly DemoAccountSpec[]): Promise<DemoAccountPlanItem[]>;
  create(specs: readonly DemoAccountSpec[]): Promise<DemoAccountPlanItem[]>;
  /** Moves the submission deadline of the cycle of `year` to a day that has passed and leaves it there. */
  lockBudgetCycle(year: number, lockedDeadline: string): Promise<void>;
  /** Moves a demo employee's only placement starting today to the fixture's historical start. */
  backdatePlacement(employeeCode: string, startsOn: BusinessDate): Promise<void>;
  /** Moves `created_at` of a freshly seeded demo subscription back by `days` (SPEC S7.2). */
  backdateSubscription?(subscriptionId: string, days: number): Promise<void>;
  /** Charges closed months `1..upToMonth` before request spend checks. */
  chargeClosedSeatMonths?(year: number, upToMonth: number): Promise<number>;
  /** Writes a stock idle task of the dataset (budget-lite H5): the hourly pass of the API cannot be waited for, and one task is past its due day. */
  openStockIdleTask?: (task: DemoStockIdleTask) => Promise<boolean>;
  /** Opens an invoice submission task for a seeded period (HĐ-3); returns `false` if already opened by the API sweep. */
  openInvoiceTask?: (task: DemoInvoiceTaskInput) => Promise<boolean>;
  /** Reads and decrypts the 6-digit OTP code from `email_outbox` for a signing challenge (SPEC §12). */
  readSigningCode?(challengeId: string): Promise<string>;
  /** Reads and decrypts the 6-digit code of a confirmation challenge of `identity-access` (budget-review-v2) from `email_outbox`. */
  readConfirmationCode?(challengeId: string): Promise<string>;
  /** Records idempotent `MANUAL` exchange rates for demo days before today via `FinanceApi.recordRates` (SPEC §12). */
  recordExchangeRates?(rows: readonly { currency: string; rateDate: string; rate: string }[]): Promise<number>;
  /** Appends historical seat ledger steps for one subscription line (SPEC A3, Task 8). */
  recordSeatHistory?(input: {
    subscriptionLineId: string;
    steps: readonly { effectiveOn: BusinessDate; delta: number }[];
    recordedByEmployeeId: string;
  }): Promise<number>;
  /** Records a closed past fiscal year's budget cycle and expired reference versions (SPEC A3, Task 8). */
  recordClosedBudgetYear?(input: {
    year: number;
    ceilingMinor: bigint;
    poolReserveMinor: bigint;
    versions: readonly { costCenterId: string; baseMinor: bigint; reserveMinor: bigint }[];
    people: {
      preparer: { employeeId: string; hiredOn: BusinessDate };
      approver: { employeeId: string; hiredOn: BusinessDate };
    };
  }): Promise<'RECORDED' | 'PRESENT'>;
  /** Issues a quiet subject-scoped signing code for historical invoices without emailing or consuming API quota. */
  issueQuietSigningCode?(
    invoiceId: string,
    signer: { employeeId: string; appUserId: string; sentTo: string },
  ): Promise<{ challengeId: string; code: string; statementVersion: string }>;
}

/** The ids the steps find or create, by the fixture's keys and codes. */
export interface DemoIds {
  departments: Map<string, string>;
  employees: Map<string, string>;
  appUsers: Map<string, string>;
  applications: Map<string, string>;
  vendors: Map<string, string>;
  plans: Map<string, string>;
  subscriptions: Map<string, string>;
  /** The lots of licenses of the K4 plans, by the key of the lot. */
  lots: Map<string, string>;
  costCenters: Map<string, string>;
  requests: Map<string, string>;
  seatPurchases: Map<string, string>;
  usageSources: Map<string, string>;
}

export interface DemoRunContext {
  mode: 'plan' | 'apply';
  fixture: DemoFixture;
  api: DemoApiClient;
  /** Today in the organization's time zone (`YYYY-MM-DD`). */
  today: string;
  superAdminEmail: string;
  /** The password the operator chose for every demo account (stdin only). */
  demoPassword: string;
  /** Optional real mailboxes for NV-FIN1 and NV-ITA2 (SEED_DEMO_FINANCE_EMAIL / SEED_DEMO_IT_EMAIL, Q-13). */
  demoEmails?: { finance?: string; itAdmin?: string; spendingApprover?: string; superAdmin?: string };
  accounts: DemoAccountsPort;
  ids: DemoIds;
  allowlistSeed?: {
    publishAsOf(
      entries: readonly LocalDemoAllowlistEntry[],
      publishedAt: Date,
      byAppUserId: string,
      reason: string,
    ): Promise<'PUBLISHED' | 'PRESENT'>;
  };
  collectorSeed?: Pick<LocalDemoCollectorApi, 'backdateCollectionStart' | 'setLastAccepted'>;
}

export interface DemoStep {
  key: string;
  title: string;
  /** Steps that must be `present` or `done` first. */
  needs: readonly string[];
  run(ctx: DemoRunContext): Promise<StepOutcome>;
}

export function emptyIds(): DemoIds {
  return {
    departments: new Map(),
    employees: new Map(),
    appUsers: new Map(),
    applications: new Map(),
    vendors: new Map(),
    plans: new Map(),
    subscriptions: new Map(),
    lots: new Map(),
    costCenters: new Map(),
    requests: new Map(),
    seatPurchases: new Map(),
    usageSources: new Map(),
  };
}
