import type { BusinessDate } from '../../../core/business-date';
import { DONG, formatAmount } from '../../../core/money/money';
import { retryOnceOnDeadlock } from '../../../infrastructure/database/retry-once-on-deadlock';
import { TransientDatabaseError } from '../../../infrastructure/database/transaction-runner';
import {
  seatPurchaseNetExpectedAmount,
  type SeatChangeRecord,
  type SeatPurchaseRecord,
} from '../../catalog/public/seat-ledger.api';
import { ForwardPeriodsMovedError } from '../public/licensing.errors';
import { grantBatchItemKey, type GrantBatchItem, type GrantBatchTask } from '../provisioning/provisioning-task.types';
import type { SeatPurchaseWire } from './seat-purchase.dto';

/** Retries once on deadlock (40P01) and up to 3 times on ForwardPeriodsMovedError (`SPEC M2 / M6`). */
export const retryPurchaseTx = <T>(run: () => Promise<T>): Promise<T> =>
  retryOnceOnDeadlock(async () => {
    for (let retries = 0; ; retries += 1) {
      try {
        return await run();
      } catch (error) {
        if (!(error instanceof ForwardPeriodsMovedError)) throw error;
        if (retries === 3) throw new TransientDatabaseError(undefined, error);
      }
    }
  });

export const pairKey = (requestId: string, beneficiaryEmployeeId: string): string =>
  `${requestId}:${beneficiaryEmployeeId}`;

export const indexOpenTasks = (
  tasks: readonly { requestId: string; employeeId: string; taskId: string }[],
): Map<string, string> => {
  const byPair = new Map<string, string>();
  for (const task of tasks) {
    const key = pairKey(task.requestId, task.employeeId);
    if (!byPair.has(key)) byPair.set(key, task.taskId);
  }
  return byPair;
};

export const isOpenItemValid = (
  item: GrantBatchItem,
  taskByPair: ReadonlyMap<string, string>,
  approvedKeys: ReadonlySet<string>,
  toppedUpKeys: ReadonlySet<string>,
): boolean => {
  const key = grantBatchItemKey(item);
  const openTaskId = taskByPair.get(key);
  const taskMatches = openTaskId !== undefined && (item.taskId === undefined || item.taskId === openTaskId);
  return approvedKeys.has(key) && taskMatches && !toppedUpKeys.has(key);
};

interface SwitchPeriodTerm {
  billingCycle: Parameters<typeof seatPurchaseNetExpectedAmount>[0][number]['billingCycle'];
  renewalDate: BusinessDate | null;
  endDate: BusinessDate | null;
  startDate: BusinessDate | null;
}

export const computeSwitchExpectedMinor = (
  oldPeriod: SwitchPeriodTerm,
  newPeriod: SwitchPeriodTerm,
  oldMonthlyMinor: bigint,
  newMonthlyMinor: bigint,
  purchasedOn: BusinessDate,
): bigint | null =>
  seatPurchaseNetExpectedAmount([
    {
      seats: -1,
      monthlyUnitPriceMinor: oldMonthlyMinor,
      billingCycle: oldPeriod.billingCycle,
      renewalDate: oldPeriod.renewalDate,
      endDate: oldPeriod.endDate,
      startDate: oldPeriod.startDate,
      purchasedOn,
    },
    {
      seats: 1,
      monthlyUnitPriceMinor: newMonthlyMinor,
      billingCycle: newPeriod.billingCycle,
      renewalDate: newPeriod.renewalDate,
      endDate: newPeriod.endDate,
      startDate: newPeriod.startDate,
      purchasedOn,
    },
  ]);

export const toSeatPurchaseWire = (
  purchase: SeatPurchaseRecord,
  changes: readonly SeatChangeRecord[],
  expectedMinor: bigint | null,
  tasks: readonly GrantBatchTask[],
): SeatPurchaseWire => ({
  id: purchase.id,
  code: purchase.code,
  quantity: purchase.quantity,
  purchasedOn: purchase.purchasedOn,
  invoiceObligation: purchase.invoiceObligation,
  invoiceDueOn: purchase.invoiceDueOn,
  expectedAmount: expectedMinor === null ? null : { amount: formatAmount(expectedMinor, 0), currency: DONG },
  changes: changes.map((c) => ({
    id: c.id,
    effectiveOn: c.effectiveOn,
    delta: c.delta,
    reason: c.reason,
    source: c.source,
    basis: c.basis,
    requestId: c.requestId,
    beneficiaryEmployeeId: c.beneficiaryEmployeeId,
    seatPurchaseId: c.seatPurchaseId,
  })),
  tasks: [...tasks],
});
