import type { BusinessDate } from '../../../core/business-date';
import type { SharedPoolReviewLine } from '../shared-pool-line/shared-pool-line-facts.service';

/** One reviewed subject before its names and money are written. */
export interface StockReviewRow {
  kind: 'SUBSCRIPTION' | 'LICENSE_LOT';
  id: string;
  planId: string | null;
  applicationName: string | null;
  planName: string | null;
  responsibleItAdminEmployeeId: string | null;
  vacantSeats: number;
  vendorMinimumSeats: number | null;
  vacantDays: number | null;
  idleCostMinor: bigint | null;
  paidMinor: bigint | null;
  ratioPercent: string | null;
  exceedsIdleRatio: boolean;
  labels: SharedPoolReviewLine['idleCostByLabel'] | null;
  nextAdjustmentOn: BusinessDate | null;
  vacated: { assignmentId: string; endedOn: BusinessDate }[];
}
