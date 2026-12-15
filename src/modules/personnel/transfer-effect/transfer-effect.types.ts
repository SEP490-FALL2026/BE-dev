import type { BusinessDate } from '../../../core/business-date';
import type { TransferSnapshotBefore } from './transfer-snapshot.json';

/** What the grace of a transfer needs to know of it when it takes effect (a `TransferRecord` has all of it; this folder does not import the capability of the transfer). */
export interface EffectiveTransferFacts {
  id: string;
  organizationId: string;
  employeeId: string;
  fromDepartmentId: string;
  toDepartmentId: string;
  effectiveOn: BusinessDate;
}

/** What taking effect on a transfer did (null when the snapshot was already kept). */
export interface TransferTookEffect {
  rightCount: number;
  requestsCancelled: number;
  requestsToCheck: number;
}

/** A transfer a pass of the sweep looks at: who it is about, read before the lock. */
export interface SweptRef {
  id: string;
  employeeId: string;
}

/** A transfer held for the sweep, read after the lock: what revocation and closing decide on. */
export interface HeldTransfer extends EffectiveTransferFacts {
  status: 'PENDING' | 'EFFECTIVE' | 'CANCELLED';
  closed: boolean;
  /** The picture of the rights taken when the transfer took effect. */
  snapshotBefore: TransferSnapshotBefore | null;
}
