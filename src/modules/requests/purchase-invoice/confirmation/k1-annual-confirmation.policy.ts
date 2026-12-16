import type { BusinessDate } from '../../../../core/business-date';
import { addMonths } from '../../../../core/fiscal-year';
import type { K1AnnualHolderSegment } from '../../../licensing/public/licensing-open-grants.types';

export interface K1AnnualMonthAllocation {
  readonly month: BusinessDate;
  readonly costCenterId: string;
  readonly requestId: string | null;
}

/** Collects non-null owning department ids along a K1 annual timeline. */
export function collectSegmentDepartments(segments: readonly K1AnnualHolderSegment[]): string[] {
  return [...new Set(segments.map((s) => s.owningDepartmentId).filter((id): id is string => id !== null))];
}

/**
 * Resolves the Cost Center and Request bearing each of the 12 service months for a K1 annual invoice when the
 * invoice lacks `fallbackCostCenterId`. Returns `undefined` when the invoice already carries `fallbackCostCenterId`.
 */
export function resolveK1AnnualMonthAllocations(input: {
  serviceMonth: BusinessDate;
  segments: readonly K1AnnualHolderSegment[];
  costCenterByDepartment: ReadonlyMap<string, string>;
  fallbackCostCenterId: string | null;
  primaryRequestId: string;
}): K1AnnualMonthAllocation[] | undefined {
  if (input.fallbackCostCenterId !== null) return undefined;

  const first = input.segments[0];
  if (!first) return undefined;
  const costCenterId = first.owningDepartmentId
    ? input.costCenterByDepartment.get(first.owningDepartmentId)
    : undefined;
  if (!costCenterId) return undefined;
  const requestId = first.requestId ?? input.primaryRequestId;

  return Array.from({ length: 12 }, (_, index) => ({
    month: addMonths(input.serviceMonth, index),
    costCenterId,
    requestId,
  }));
}
