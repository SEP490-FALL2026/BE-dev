import { randomUUID } from 'node:crypto';
import type { DbTx } from '../../src/infrastructure/database/transaction-runner';
import {
  GrantRequestGateHook,
  type GrantRequestGate,
} from '../../src/modules/licensing/public/licensing.extension-points';
import type { GrantOutcome, GrantRequestAnswer } from '../../src/modules/licensing/public/licensing.types';

/**
 * The hook of the gate of requests as a test answers it: bound to `gate` from the start, and the gate the module of requests binds
 * when the application starts is left out (its `bind` does nothing). Provided in place of `GrantRequestGateHook`.
 */
export class StandInGrantRequestGateHook extends GrantRequestGateHook {
  constructor(gate: GrantRequestGate) {
    super();
    super.bind(gate);
  }

  override bind(): void {
    // The application's own gate is not asked while the test stands in for it.
  }
}

/** A gate that knows no request: no seat is granted and no outcome is reported to anybody. */
export const GATE_THAT_KNOWS_NO_REQUEST: GrantRequestGate = {
  check: () => Promise.resolve({ status: 'NOT_FOUND' }),
  claimForGrant: () => Promise.resolve({ status: 'NOT_FOUND' }),
  reportOutcome: () => Promise.resolve(),
  isWithdrawing: () => Promise.resolve(false),
  reportCancelled: () => Promise.resolve(false),
  reportExtended: () => Promise.resolve(),
  reportExtensionFailed: () => Promise.resolve(),
  checkSeatPurchaseItems: () => Promise.resolve(new Set()),
  countGrantable: () => Promise.resolve(0),
  reservedForRequestLots: () => Promise.resolve(new Map()),
  hasLotCharges: () => Promise.resolve(false),
  switchSourceOf: () => Promise.resolve(null),
  lockForInPlaceCompletion: (_tx, input) => Promise.resolve([input.requestId]),
  confirmInPlaceScope: () => Promise.resolve(),
};

/** What the module of requests will answer, as the test decides: the request by id, and what it may be granted for. */
export class FakeGrantGate implements GrantRequestGate {
  private readonly answers = new Map<string, GrantRequestAnswer>();

  /** The department a request is of unless the test names one: the department of the seeded installation (set when the harness starts). */
  defaultDepartmentId = '';

  /** The requests that share one lock, as the persons of one request for a group do: the lock the real gate takes on the request row. */
  private readonly lockKeys = new Map<string, string>();

  /** Makes these requests one request for the locks: whoever touches one of them waits for whoever holds the lock of any of them. */
  shareLock(key: string, ...requestIds: string[]): void {
    for (const requestId of requestIds) this.lockKeys.set(requestId, key);
  }

  private async lock(tx: DbTx, requestId: string): Promise<void> {
    const key = this.lockKeys.get(requestId);
    if (key !== undefined) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  }

  check(requestId: string): Promise<GrantRequestAnswer> {
    return Promise.resolve(this.answers.get(requestId) ?? { status: 'NOT_FOUND' });
  }

  /** What licensing told this gate about how a request ended, in order. */
  readonly outcomes: { requestId: string; outcome: GrantOutcome }[] = [];

  async claimForGrant(tx: DbTx, requestId: string): Promise<GrantRequestAnswer> {
    await this.lock(tx, requestId);

    return this.check(requestId);
  }

  isWithdrawing(): Promise<boolean> {
    return Promise.resolve(false);
  }

  reportExtended(): Promise<void> {
    return Promise.resolve();
  }

  reportExtensionFailed(): Promise<void> {
    return Promise.resolve();
  }

  switchSourceOf(_tx: DbTx, requestId: string): Promise<string | null> {
    const answer = this.answers.get(requestId);
    return Promise.resolve(
      answer?.status === 'GRANTABLE' && answer.seat === 'PERSONAL' ? (answer.switchFromAssignmentId ?? null) : null,
    );
  }

  lockForInPlaceCompletion(_tx: DbTx, input: { requestId: string }): Promise<string[]> {
    return Promise.resolve([input.requestId]);
  }

  confirmInPlaceScope(): Promise<void> {
    return Promise.resolve();
  }

  reportCancelled(): Promise<boolean> {
    return Promise.resolve(false);
  }

  async reportOutcome(tx: DbTx, requestId: string, outcome: GrantOutcome): Promise<void> {
    await this.lock(tx, requestId);
    this.outcomes.push({ requestId, outcome });
  }

  checkSeatPurchaseItems(
    _tx: DbTx,
    items: readonly { requestId: string; beneficiaryEmployeeId: string }[],
    expectedPlanId: string,
  ): Promise<Set<string>> {
    const valid = new Set<string>();
    for (const item of items) {
      const answer = this.answers.get(item.requestId);
      if (
        answer?.status === 'GRANTABLE' &&
        answer.planId === expectedPlanId &&
        answer.employeeId === item.beneficiaryEmployeeId
      ) {
        valid.add(`${item.requestId}:${item.beneficiaryEmployeeId}`);
      }
    }

    return Promise.resolve(valid);
  }

  countGrantable(_tx: DbTx, planId: string): Promise<number> {
    let count = 0;
    for (const answer of this.answers.values()) {
      if (answer.status === 'GRANTABLE' && answer.planId === planId) count += 1;
    }

    return Promise.resolve(count);
  }

  reservedForRequestLots(): Promise<Map<string, { beneficiaries: number; chargedExcess: number }>> {
    return Promise.resolve(new Map<string, { beneficiaries: number; chargedExcess: number }>());
  }

  hasLotCharges(): Promise<boolean> {
    return Promise.resolve(false);
  }

  /** A request that is approved enough and not ended, for this person and plan, of this department (the seed one by default). */
  grantable(
    employeeId: string,
    planId: string,
    departmentId: string = this.defaultDepartmentId,
    requestId?: string,
  ): string {
    return this.answer(
      {
        status: 'GRANTABLE',
        seat: 'PERSONAL',
        employeeId,
        planId,
        departmentId,
        expectedEndDate: null,
        termMonths: 6,
        termBound: true,
      },
      requestId,
    );
  }

  answer(answer: GrantRequestAnswer, id: string = randomUUID()): string {
    this.answers.set(id, answer);

    return id;
  }
}
