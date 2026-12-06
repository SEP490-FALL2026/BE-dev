import { createHash } from 'node:crypto';
import type { AdjustmentKind, TransferReason } from './budget-adjustment.types';

/** The kind of act the code of a transfer confirms (budget-review-v2 R3). */
export const BUDGET_TRANSFER_PURPOSE = 'BUDGET_TRANSFER';

/** What Finance accepts with the code; a change of the words is a new version. */
export const BUDGET_TRANSFER_STATEMENT = {
  version: 'BT-EXEC-1',
  text: 'Tôi xác nhận chuyển khoản ngân sách này giữa hai phòng và chịu trách nhiệm về quyết định.',
};

/** Everything a transfer says: the code confirms exactly this content and no other. */
export interface TransferContent {
  year: number;
  fromCostCenterId: string | null;
  toCostCenterId: string | null;
  amountMinor: bigint;
  transferReason?: TransferReason | null;
  adjustmentRequestId?: string | null;
  reason: string;
}

/** The subject key of the code of a transfer: a digest of its content, so that a body changed after the code was sent asks for a new one. */
export function transferSubjectKey(content: TransferContent): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        content.year,
        content.fromCostCenterId,
        content.toCostCenterId,
        content.amountMinor.toString(),
        content.transferReason ?? null,
        content.adjustmentRequestId ?? null,
        content.reason,
      ]),
    )
    .digest('hex');
}

const POOL_TRANSFER_STATEMENT = {
  version: 'BT-POOL-EXEC-1',
  text: 'Tôi xác nhận chuyển khoản ngân sách này giữa phòng và kho dùng chung và chịu trách nhiệm về quyết định.',
};

export const transferStatementOf = (kind: AdjustmentKind) =>
  kind === 'TO_SHARED_POOL' || kind === 'FROM_SHARED_POOL' ? POOL_TRANSFER_STATEMENT : BUDGET_TRANSFER_STATEMENT;
