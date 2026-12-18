import type { BusinessDate } from '../../../core/business-date';
import type { Money } from '../../../core/money/money';
import type { LicenseLotView } from '../../catalog/public/license-lot.types';
import { bearsByHolder, heldByPerson, isFailedAfterPurchaseState } from './purchase-invoice-charge.policy';
import type { RequestPurchaseFacts } from './purchase-invoice.repo';
import type { LinkFacts } from './purchase-invoice.types';

/** Assembles `LinkFacts` for a `REQUEST`-linked purchase invoice, preferring license-lot quantity when present. */
export function assembleRequestLinkFacts(args: {
  request: RequestPurchaseFacts;
  provisioningTaskId: string | null;
  provisioningType: string | undefined;
  requestLot: LicenseLotView | null;
  vendorId: string;
  expectedUnitPrice: Money | null;
  startMonth: BusinessDate | null;
}): LinkFacts {
  const { request, provisioningTaskId, provisioningType, requestLot, vendorId, expectedUnitPrice, startMonth } = args;
  const failedGrantDepartmentId =
    isFailedAfterPurchaseState(request.state) && bearsByHolder(provisioningType) ? request.departmentId : null;

  return {
    organizationId: request.organizationId,
    link: { kind: 'REQUEST', requestId: request.id, provisioningTaskId },
    vendorId,
    continuation: request.type === 'RENEWAL',
    startMonth,
    termMonths: request.termMonths,
    expectedQuantity: requestLot ? requestLot.licenseCount : request.beneficiaryCount,
    expectedUnitPrice,
    requestCostCenterId: request.costCenterId,
    requestId: request.id,
    holderBound: heldByPerson(request.state, provisioningType),
    failedGrantDepartmentId,
    poolSubscriptionId: null,
    ceilingParts: [],
    poolSource: null,
    renewedAssignmentId: request.renewedAssignmentId,
    licenseLotId: requestLot?.id ?? null,
  };
}
