import { Body, Controller, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { evidenceWriteExamples, toEvidenceApiException } from '../../../infrastructure/http/errors/evidence-errors';
import { ApiSuccessResponse } from '../../../infrastructure/http/decorators/api-success-response.decorator';
import { RequireRoles } from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { SEAT_PURCHASE_ERROR_EXAMPLES, toSeatPurchaseApiException } from '../../catalog/public/seat-ledger.api';
import {
  PROVISIONING_ERROR_EXAMPLES,
  PROVISIONING_GRANT_EXAMPLES,
  toProvisioningApiException,
} from '../provisioning/provisioning.http-errors';
import { SeatPurchaseBodyDto, SeatPurchaseLineParamDto, SeatPurchaseResponseDto } from './seat-purchase.dto';
import { SeatPurchaseRouteService } from './seat-purchase-route.service';
import { SeatUpgradeService } from './upgrade/seat-upgrade.service';

const SEAT_PURCHASE_ERROR_RESPONSES: Parameters<typeof ApiErrorResponses> = [
  UNAUTHENTICATED_RESPONSE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  {
    status: HttpStatus.FORBIDDEN,
    description: 'Caller does not hold IT_ADMIN or does not act for one or more beneficiaries.',
    examples: [FORBIDDEN_EXAMPLE, SEAT_PURCHASE_ERROR_EXAMPLES.NOT_IN_CHARGE],
  },
  {
    status: HttpStatus.NOT_FOUND,
    description: 'Subscription line or beneficiary employee was not found.',
    examples: [SEAT_PURCHASE_ERROR_EXAMPLES.LINE_NOT_FOUND, PROVISIONING_GRANT_EXAMPLES.NOT_FOUND[2]],
  },
  {
    status: HttpStatus.CONFLICT,
    description:
      'Line cannot take purchases, beneficiary has not started yet, the plan already has free capacity in this workspace, source line still has occupancy, or a grant-opening conflict occurred.',
    examples: [
      SEAT_PURCHASE_ERROR_EXAMPLES.EMPLOYEE_NOT_STARTED,
      SEAT_PURCHASE_ERROR_EXAMPLES.LINE_NOT_PURCHASABLE,
      SEAT_PURCHASE_ERROR_EXAMPLES.STOCK_AVAILABLE,
      SEAT_PURCHASE_ERROR_EXAMPLES.BELOW_OCCUPANCY,
      PROVISIONING_GRANT_EXAMPLES.CONFLICT[6],
      PROVISIONING_GRANT_EXAMPLES.CONFLICT[7],
      PROVISIONING_GRANT_EXAMPLES.CONFLICT[8],
      PROVISIONING_GRANT_EXAMPLES.CONFLICT[9],
      PROVISIONING_GRANT_EXAMPLES.CONFLICT[12],
      PROVISIONING_GRANT_EXAMPLES.CONFLICT[14],
      PROVISIONING_GRANT_EXAMPLES.CONFLICT[15],
      PROVISIONING_ERROR_EXAMPLES.SWITCH_SOURCE_CHANGED,
    ],
  },
  {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description:
      'Validation failed, effective date falls in a closed month, items are not pending, tier-step requires one item, replaced line does not match, revocation reason is missing, or grant opening was refused.',
    examples: [
      VALIDATION_EXAMPLE,
      SEAT_PURCHASE_ERROR_EXAMPLES.EFFECTIVE_IN_CLOSED_MONTH,
      SEAT_PURCHASE_ERROR_EXAMPLES.ITEM_NOT_PENDING,
      SEAT_PURCHASE_ERROR_EXAMPLES.TIER_STEP_ONE_ITEM,
      SEAT_PURCHASE_ERROR_EXAMPLES.REPLACEMENT_NOT_MATCHING,
      ...evidenceWriteExamples('SEAT_CHANGE_EVIDENCE'),
      PROVISIONING_GRANT_EXAMPLES.UNPROCESSABLE[2],
      PROVISIONING_GRANT_EXAMPLES.UNPROCESSABLE[8],
      PROVISIONING_GRANT_EXAMPLES.UNPROCESSABLE[9],
      PROVISIONING_GRANT_EXAMPLES.UNPROCESSABLE[10],
      PROVISIONING_GRANT_EXAMPLES.UNPROCESSABLE[11],
      PROVISIONING_GRANT_EXAMPLES.UNPROCESSABLE[12],
      PROVISIONING_GRANT_EXAMPLES.UNPROCESSABLE[13],
      PROVISIONING_GRANT_EXAMPLES.UNPROCESSABLE[14],
      PROVISIONING_GRANT_EXAMPLES.UNPROCESSABLE[16],
    ],
  },
];

@ApiTags('subscription-lines')
@Controller({ path: 'subscription-lines', version: '1' })
export class SeatPurchasesController {
  constructor(
    private readonly seatPurchases: SeatPurchaseRouteService,
    private readonly seatUpgrades: SeatUpgradeService,
  ) {}

  @Post(':id/purchases')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({
    operationId: 'subscriptionLineSeatPurchase',
    summary: 'Record a seat purchase on a subscription line',
  })
  @ApiSuccessResponse(SeatPurchaseResponseDto, {
    status: HttpStatus.CREATED,
    message: 'SEAT_PURCHASE.RECORDED',
    description:
      'Records a batch seat purchase (TOP_UP) and matching GRANT seat changes for pending spend-approved grant tasks.',
  })
  @ApiErrorResponses(...SEAT_PURCHASE_ERROR_RESPONSES)
  async purchase(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: SeatPurchaseLineParamDto,
    @Body() body: SeatPurchaseBodyDto,
  ) {
    try {
      if (body.replacesFromLineId !== undefined) {
        return await this.seatUpgrades.upgrade(actor, params.id, body.replacesFromLineId, body);
      }
      return await this.seatPurchases.purchase(actor, params.id, body);
    } catch (error) {
      throw toEvidenceApiException(toProvisioningApiException(toSeatPurchaseApiException(error)));
    }
  }
}
