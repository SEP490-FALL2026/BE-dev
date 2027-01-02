import { Prisma } from '../../../generated/prisma/client';
import {
  BOOTSTRAP_ACTIONS,
  bootstrapMismatches,
  seedStateOf,
  type SeedState,
} from '../inspect/inspection-facts.policy';
import { Inject, Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import type { BusinessDate } from '../../../core/business-date';
import type { DatabaseEnvironmentVariables } from '../../../infrastructure/config/env-schema';
import { HeldSessionLock, trySessionAdvisoryLock } from '../../../infrastructure/database/session-advisory-lock';
import { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../audit/public/audit.api';
import { LocalDemoBudgetCycleApi } from '../../budgets/public/local-demo-budget-cycle.api';
import { LocalDemoPastBudgetApi } from '../../budgets/public/local-demo-past-budget.api';
import { LocalDemoSeatHistoryApi } from '../../catalog/public/local-demo/local-demo-seat-history.api';
import { LocalDemoSubscriptionApi } from '../../catalog/public/local-demo/local-demo-subscription.api';
import { FinanceApi } from '../../finance/public/finance.api';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { LocalDemoAccountApi } from '../../identity-access/public/local-demo-account.api';
import { LocalDemoConfirmationChallengeApi } from '../../identity-access/public/local-demo-confirmation-challenge.api';
import { LocalDemoOutboxReaderApi } from '../../notifications/public/local-demo-outbox-reader.api';
import { LocalDemoPlacementApi } from '../../organization/public/local-demo-placement.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { LocalDemoSigningChallengeApi } from '../../requests/public/local-demo-signing-challenge.api';
import {
  DemoAccountPlanItem,
  DemoAccountSpec,
  DemoAccountsAttribution,
  DemoInstallationFacts,
} from './demo-accounts.types';
import {
  DemoAccountsChangedError,
  DemoPlacementNotBackdatableError,
  DemoSubscriptionNotBackdatableError,
} from './installation.errors';

type Credential = { hash: string; hashPolicyVersion: number };

/**
 * The one part of `pnpm ops:seed` that is not driven through the HTTP API: the sign-in accounts of the demo people.
 * An invitation would mail a link to a demo mailbox that does not exist, so the accounts are created activated with the
 * password the operator chose, through the same demo account contract as `pnpm ops:seed` (one direct role, and any fixture-declared direct roles, never SUPER_ADMIN; operational-commands rule 6) and audited as an operator action. The employees themselves are
 * created by the Super Admin through the API before this runs; this never creates or changes an employee.
 */
@Injectable()
export class DemoAccountsApi {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly organizationReads: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
    private readonly accounts: LocalDemoAccountApi,
    private readonly budgetCycles: LocalDemoBudgetCycleApi,
    private readonly placements: LocalDemoPlacementApi,
    private readonly audit: AuditApi,
    private readonly config: ConfigService<DatabaseEnvironmentVariables, true>,
  ) {}

  @Optional() @Inject(FinanceApi) private readonly finance?: FinanceApi;
  @Optional() @Inject(LocalDemoSigningChallengeApi) private readonly signingChallenges?: LocalDemoSigningChallengeApi;
  @Optional() @Inject(LocalDemoOutboxReaderApi) private readonly outboxReader?: LocalDemoOutboxReaderApi;
  @Optional()
  @Inject(LocalDemoConfirmationChallengeApi)
  private readonly confirmationChallenges?: LocalDemoConfirmationChallengeApi;
  @Optional()
  @Inject(LocalDemoSubscriptionApi)
  private readonly subscriptions?: LocalDemoSubscriptionApi;
  @Optional() @Inject(LocalDemoSeatHistoryApi) private readonly seatHistory?: LocalDemoSeatHistoryApi;
  @Optional() @Inject(LocalDemoPastBudgetApi) private readonly pastBudgets?: LocalDemoPastBudgetApi;

  async readSigningCode(challengeId: string): Promise<string> {
    if (!this.signingChallenges || !this.outboxReader) {
      throw new Error('Local demo signing code readers are not configured.');
    }
    const outboxId = await this.signingChallenges.findOutboxId(challengeId);
    if (!outboxId) throw new Error(`Signing challenge ${challengeId} was not found.`);
    return this.outboxReader.readSigningCode(outboxId);
  }

  async readConfirmationCode(challengeId: string): Promise<string> {
    if (!this.confirmationChallenges || !this.outboxReader) {
      throw new Error('Local demo confirmation code readers are not configured.');
    }
    const outboxId = await this.confirmationChallenges.findOutboxId(challengeId);
    if (!outboxId) throw new Error(`Confirmation challenge ${challengeId} was not found.`);
    return this.outboxReader.readSigningCode(outboxId);
  }

  async recordExchangeRates(
    organizationId: string,
    rows: readonly { currency: string; rateDate: string; rate: string }[],
  ): Promise<number> {
    if (!this.finance) return 0;
    return this.finance.recordRates(
      rows.map((r) => ({ organizationId, currency: r.currency, rateDate: r.rateDate, rate: r.rate })),
      'MANUAL',
    );
  }

  /**
   * Moves the submission deadline of the cycle of `year` to `lockedDeadline`, a day that has passed, and leaves it there: the cycle is locked for good, as the day
   * after its deadline makes it, so the versions the dataset sends through the API go to a cycle that is really locked and stay consistent with it. One short
   * transaction, no lock held over HTTP; the move is recorded as an act of the operator, since no route moves a deadline into the past.
   */
  async lockBudgetCycle(
    organizationId: string,
    year: number,
    lockedDeadline: BusinessDate,
    attribution: DemoAccountsAttribution,
  ): Promise<void> {
    await this.runner.run(async (tx) => {
      const moved = await this.budgetCycles.setSubmissionDeadline(tx, organizationId, year, lockedDeadline);
      if (moved === null) return;
      await this.audit.record(tx, {
        organizationId,
        actorKind: 'OPERATOR',
        operatorReference: attribution.operatorReference,
        correlationId: randomUUID(),
        action: 'DEMO_DATASET.BUDGET_CYCLE_LOCKED',
        resourceType: 'BudgetCycle',
        resourceId: moved.id,
        before: { submissionDeadline: moved.previous },
        after: { submissionDeadline: lockedDeadline, year, environment: attribution.environment },
      });
    });
  }

  /**
   * Moves the only placement of one person entered today to the fixture's historical start, and records the operator and before/after dates.
   */
  async backdatePlacement(
    organizationId: string,
    employeeCode: string,
    startsOn: BusinessDate,
    attribution: DemoAccountsAttribution,
  ): Promise<void> {
    await this.runner.run(async (tx) => {
      const [employee] = await this.organizationReads.getEmployeesByCodes([employeeCode], tx);
      if (!employee) throw new DemoPlacementNotBackdatableError(employeeCode, 'no such employee');
      const today = await this.organizationReads.businessToday(new Date(), tx);
      const moved = await this.placements.backdateFirstPlacement(tx, { employeeId: employee.id, today, startsOn });
      if ('refused' in moved) throw new DemoPlacementNotBackdatableError(employeeCode, moved.refused);
      await this.audit.record(tx, {
        organizationId,
        actorKind: 'OPERATOR',
        operatorReference: attribution.operatorReference,
        correlationId: randomUUID(),
        action: 'DEMO_DATASET.PLACEMENT_BACKDATED',
        resourceType: 'Employee',
        resourceId: employee.id,
        before: { validFrom: moved.previous },
        after: { validFrom: moved.current, environment: attribution.environment },
      });
    });
  }

  /** Writes closed-month charges before seeded requests run spend checks. Each subscription owns its transaction. */
  chargeClosedSeatMonths(year: number, upToMonth: number): Promise<number> {
    return this.budgetCycles.chargeClosedSeatMonths(year, upToMonth);
  }

  /**
   * Holds the apply lock of a fixture on this database for as long as the run writes: a second `apply` of the same
   * fixture on the same database is refused while one runs (null). Released by `release()`, or by the server when the
   * process ends, so a run that dies leaves no stale lock.
   */
  holdApplyLock(fixtureId: string): Promise<HeldSessionLock | null> {
    return trySessionAdvisoryLock(this.config.get('DATABASE_URL', { infer: true }), `seed:${fixtureId}:apply`);
  }

  async seedState(): Promise<SeedState> {
    try {
      return await this.runner.run(async (tx) => {
        const organization = await this.organizationReads.getOrganization(tx);
        if (!organization) return 'EMPTY';
        const holder = await this.identity.getSuperAdminHolder(tx);
        const counts = await this.audit.countByAction(tx, BOOTSTRAP_ACTIONS);
        return seedStateOf({
          organization: true,
          bootstrapMismatches: bootstrapMismatches(counts),
          superAdmin: holder ? { ...holder, holders: 1 } : null,
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2021') return 'NOT_MIGRATED';
      throw error;
    }
  }

  /** Null when the database holds no installation. */
  async inspect(): Promise<DemoInstallationFacts | null> {
    return this.runner.run(async (tx) => {
      const organization = await this.organizationReads.getOrganization(tx);
      if (organization === null) return null;
      const today = await this.organizationReads.businessToday(new Date(), tx);
      const holder = await this.identity.getSuperAdminHolder(tx);
      const loginEmail = holder ? await this.identity.findLoginEmailOfEmployee(tx, holder.employeeId) : null;

      return {
        organizationId: organization.id,
        organizationName: organization.name,
        reportingCurrency: organization.reportingCurrency,
        today,
        timeZone: organization.timeZone,
        superAdmin:
          holder && loginEmail ? { appUserId: holder.appUserId, employeeId: holder.employeeId, loginEmail } : null,
      };
    });
  }

  /** The employees of these codes that exist, by code. */
  async findEmployees(codes: readonly string[]): Promise<Map<string, { id: string; status: string }>> {
    const found = await this.organizationReads.getEmployeesByCodes(codes);

    return new Map(found.map((employee) => [employee.employeeCode, { id: employee.id, status: employee.status }]));
  }

  /**
   * Whether each wanted account is there as wanted, can be created, or conflicts with existing data. Writes nothing.
   * One short transaction per account (A-04): the work of a transaction never grows with the size of the fixture, so
   * a database a tunnel away still answers within the transaction budget (`DB_TRANSACTION_TIMEOUT_MS`). The employees
   * are read once for all the accounts, in a short transaction of their own: a read needs no snapshot across accounts
   * (`create` reads them again inside the write transaction of each account), and a lookup for each account would add a
   * round trip to every one of them.
   */
  async describe(organizationId: string, specs: readonly DemoAccountSpec[]): Promise<DemoAccountPlanItem[]> {
    const employees = await this.runner.run((tx) =>
      this.organizationReads.getEmployeesByCodes(
        specs.map((spec) => spec.employeeCode),
        tx,
      ),
    );
    const items: DemoAccountPlanItem[] = [];
    for (const spec of specs) {
      const employee = employees.find((candidate) => candidate.employeeCode === spec.employeeCode);
      items.push(
        employee
          ? await this.runner.run((tx) => this.planOne(tx, organizationId, spec, employee))
          : absentEmployee(spec),
      );
    }

    return items;
  }

  /**
   * Creates the accounts the plan says are absent, each with the same operator-chosen password hashed by the account
   * policy (checked against each sign-in email). A conflict or a missing employee anywhere writes nothing. Each account
   * is written in a transaction of its own, after its password is hashed and after its plan is read again in that
   * transaction; an account that changed meanwhile stops the run (`DemoAccountsChangedError`) with the accounts before
   * it kept, so a rerun goes on from there like every other step of the command.
   */
  async create(
    organizationId: string,
    specs: readonly DemoAccountSpec[],
    password: string,
    attribution: DemoAccountsAttribution,
  ): Promise<DemoAccountPlanItem[]> {
    const first = await this.describe(organizationId, specs);
    if (first.some((item) => item.state === 'conflict' || item.state === 'no-employee')) return first;
    const correlationId = randomUUID();
    const items: DemoAccountPlanItem[] = [];
    for (const [index, spec] of specs.entries()) {
      const planned = first[index];
      if (planned.state !== 'absent') {
        items.push(planned);
        continue;
      }
      // Hashing is slow on purpose: it is done before the transaction opens (lock protocol rule 3).
      const credential = await this.identity.prepareCredential(password, spec.loginEmail);
      items.push(
        await this.runner.run(async (tx) => {
          const again = await this.planFresh(tx, organizationId, spec);
          if (JSON.stringify(again) !== JSON.stringify(planned)) throw new DemoAccountsChangedError();
          await this.write(tx, organizationId, spec, again, credential, { ...attribution, correlationId });

          return this.planFresh(tx, organizationId, spec);
        }),
      );
    }

    return items;
  }

  /** The plan of one account with its employee read again in this transaction, so a change since `describe` shows. */
  private async planFresh(tx: DbTx, organizationId: string, spec: DemoAccountSpec): Promise<DemoAccountPlanItem> {
    const [employee] = await this.organizationReads.getEmployeesByCodes([spec.employeeCode], tx);

    return this.planOne(tx, organizationId, spec, employee ?? null);
  }

  private async planOne(
    tx: DbTx,
    organizationId: string,
    spec: DemoAccountSpec,
    employee: { id: string } | null,
  ): Promise<DemoAccountPlanItem> {
    if (!employee) return absentEmployee(spec);
    const state = await this.accounts.describeDemoAccount(tx, {
      organizationId,
      employeeId: employee.id,
      loginEmail: spec.loginEmail,
      initialRole: spec.initialRole,
      ...(spec.finalRole ? { finalRole: spec.finalRole } : {}),
    });
    const appUserId = await this.identity.findAccountIdOfEmployee(tx, employee.id);

    return {
      employeeCode: spec.employeeCode,
      state: state.state,
      ...(state.state === 'conflict' ? { reason: state.reason } : {}),
      employeeId: employee.id,
      appUserId,
    };
  }

  private async write(
    tx: DbTx,
    organizationId: string,
    spec: DemoAccountSpec,
    item: DemoAccountPlanItem,
    credential: Credential,
    attribution: DemoAccountsAttribution & { correlationId: string },
  ): Promise<void> {
    if (item.state !== 'absent' || !item.employeeId) return;
    const { appUserId } = await this.accounts.createDemoAccount(tx, {
      organizationId,
      employeeId: item.employeeId,
      loginEmail: spec.loginEmail,
      initialRole: spec.initialRole,
      passwordHash: credential.hash,
      hashPolicyVersion: credential.hashPolicyVersion,
    });
    const record = (action: string, after: Record<string, string>) =>
      this.audit.record(tx, {
        organizationId,
        actorKind: 'OPERATOR',
        operatorReference: attribution.operatorReference,
        correlationId: attribution.correlationId,
        action,
        resourceType: 'AppUser',
        resourceId: appUserId,
        after,
      });
    await record('DEMO_DATASET.ACCOUNT_CREATED', {
      employeeCode: spec.employeeCode,
      activationState: 'ACTIVATED',
      emailVerificationSource: 'BOOTSTRAP_ASSERTED',
      environment: attribution.environment,
    });
    await record('ROLE.GRANTED', { role: spec.initialRole });
  }

  /**
   * Moves `created_at` of a freshly seeded demo subscription back by `days` in one transaction and records an operator
   * audit entry with before/after timestamps. Refuses subscriptions not created today (`DemoSubscriptionNotBackdatableError`).
   */
  async backdateSubscription(
    organizationId: string,
    subscriptionId: string,
    days: number,
    attribution: DemoAccountsAttribution,
  ): Promise<void> {
    if (!this.subscriptions) {
      throw new Error('Local demo subscription facade is not configured.');
    }
    const subscriptions = this.subscriptions;
    await this.runner.run(async (tx) => {
      const organization = await this.organizationReads.getOrganization(tx);
      const today = await this.organizationReads.businessToday(new Date(), tx);
      const moved = await subscriptions.backdateCreatedAt(tx, {
        subscriptionId,
        today,
        days,
        ...(organization?.timeZone ? { timeZone: organization.timeZone } : {}),
      });
      if ('refused' in moved) throw new DemoSubscriptionNotBackdatableError(subscriptionId, moved.refused);
      await this.audit.record(tx, {
        organizationId,
        actorKind: 'OPERATOR',
        operatorReference: attribution.operatorReference,
        correlationId: randomUUID(),
        action: 'DEMO_DATASET.SUBSCRIPTION_BACKDATED',
        resourceType: 'Subscription',
        resourceId: subscriptionId,
        before: { createdAt: moved.previous.toISOString() },
        after: { createdAt: moved.current.toISOString(), days, environment: attribution.environment },
      });
    });
  }

  /** Appends historical `VENDOR_RECORD` seat steps for one demo line in one transaction with OPERATOR audit. */
  async recordSeatHistory(
    organizationId: string,
    input: {
      subscriptionLineId: string;
      steps: readonly { effectiveOn: BusinessDate; delta: number }[];
      recordedByEmployeeId: string;
    },
    attribution: DemoAccountsAttribution,
  ): Promise<number> {
    if (!this.seatHistory) throw new Error('Local demo seat history facade is not configured.');
    const seatHistory = this.seatHistory;
    return this.runner.run(async (tx) => {
      const today = await this.organizationReads.businessToday(new Date(), tx);
      const written = await seatHistory.record(tx, { ...input, today });
      if (written > 0) {
        await this.audit.record(tx, {
          organizationId,
          actorKind: 'OPERATOR',
          operatorReference: attribution.operatorReference,
          correlationId: randomUUID(),
          action: 'DEMO_DATASET.SEAT_HISTORY_RECORDED',
          resourceType: 'SubscriptionLine',
          resourceId: input.subscriptionLineId,
          after: { steps: written, environment: attribution.environment },
        });
      }
      return written;
    });
  }

  /** Records one closed past fiscal year's budget cycle and expired reference versions with OPERATOR audit. */
  async recordClosedBudgetYear(
    organizationId: string,
    input: {
      year: number;
      ceilingMinor: bigint;
      poolReserveMinor: bigint;
      versions: readonly { costCenterId: string; baseMinor: bigint; reserveMinor: bigint }[];
      people: {
        preparer: { employeeId: string; hiredOn: BusinessDate };
        approver: { employeeId: string; hiredOn: BusinessDate };
      };
    },
    attribution: DemoAccountsAttribution,
  ): Promise<'RECORDED' | 'PRESENT'> {
    if (!this.pastBudgets) throw new Error('Local demo past budget facade is not configured.');
    const pastBudgets = this.pastBudgets;
    return this.runner.run(async (tx) => {
      const today = await this.organizationReads.businessToday(new Date(), tx);
      const outcome = await pastBudgets.recordClosedYear(tx, { organizationId, ...input, today });
      if (outcome === 'RECORDED') {
        const cycleId = await pastBudgets.findCycleId(tx, organizationId, input.year);
        await this.audit.record(tx, {
          organizationId,
          actorKind: 'OPERATOR',
          operatorReference: attribution.operatorReference,
          correlationId: randomUUID(),
          action: 'DEMO_DATASET.PAST_BUDGET_RECORDED',
          resourceType: 'BudgetCycle',
          resourceId: cycleId ?? String(input.year),
          after: { year: input.year, versions: input.versions.length, environment: attribution.environment },
        });
      }
      return outcome;
    });
  }

  /** Issues a quiet subject-scoped signing code without sending mail or spending the API account hourly quota. */
  async issueQuietSigningCode(
    organizationId: string,
    invoiceId: string,
    signer: { employeeId: string; appUserId: string; sentTo: string },
  ): Promise<{ challengeId: string; code: string; statementVersion: string }> {
    if (!this.signingChallenges || !this.confirmationChallenges) {
      throw new Error('Local demo signing challenge facades are not configured.');
    }
    const binding = this.signingChallenges.bindingOf(invoiceId);
    const issued = await this.confirmationChallenges.issueQuietly({
      organizationId,
      actorEmployeeId: signer.employeeId,
      actorAppUserId: signer.appUserId,
      sentTo: signer.sentTo,
      ...binding,
    });
    return { ...issued, statementVersion: binding.statementVersion };
  }
}

/** The plan item of an account whose employee is not there: nothing to look up. */
function absentEmployee(spec: DemoAccountSpec): DemoAccountPlanItem {
  return { employeeCode: spec.employeeCode, state: 'no-employee', employeeId: null, appUserId: null };
}
