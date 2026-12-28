import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  type ErrorResponseDeclaration,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../infrastructure/http/decorators/api-success-response.decorator';
import { AuthenticatedOnly, RequireRoles } from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { RenewalOutcomeService } from './outcome/renewal-outcome.service';
import { RenewalRecordService } from './record/renewal-record.service';
import {
  SubscriptionDeadlineEventPageResponseDto,
  SubscriptionDeadlineEventListQueryDto,
  SubscriptionRenewalAdjustmentQueryDto,
  SubscriptionRenewalAdjustmentResponseDto,
  SubscriptionRenewalListQueryDto,
  SubscriptionRenewalMissedAdjustmentKpiQueryDto,
  SubscriptionRenewalMissedAdjustmentKpiResponseDto,
  SubscriptionRenewalProposeBodyDto,
  SubscriptionRenewalCancelBodyDto,
  SubscriptionRenewalOutcomeBodyDto,
  SubscriptionRenewalIdParamDto,
  SubscriptionRenewalPageResponseDto,
  SubscriptionRenewalResponseDto,
  SubscriptionRenewalSeatRankingQueryDto,
  SubscriptionRenewalSeatRankingResponseDto,
} from './subscription-renewal.dto';
import { toMissedAdjustmentKpiWire } from './subscription-renewal.mapper';
import { RENEWAL_ERROR_EXAMPLES as EXAMPLES, toRenewalApiException } from './subscription-renewal.http-errors';
import { RenewalViewService } from './subscription-renewal-view.service';

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;
const INVALID: ErrorResponseDeclaration = {
  status: HttpStatus.UNPROCESSABLE_ENTITY,
  description: 'A field or a filter is invalid (VALIDATION_ERROR).',
  examples: [VALIDATION_EXAMPLE],
};
const READERS_ONLY: ErrorResponseDeclaration = {
  status: HttpStatus.FORBIDDEN,
  description:
    'Only the IT Admin and Finance read the renewals (SUBSCRIPTION_RENEWAL.READ_FORBIDDEN); Finance does not read the seats.',
  examples: [EXAMPLES.READ_FORBIDDEN],
};
const RESPONSIBLE_ONLY: ErrorResponseDeclaration = {
  status: HttpStatus.FORBIDDEN,
  description:
    'Only the usable IT Admin responsible for the subscription records its renewal (SUBSCRIPTION_RENEWAL.NOT_RESPONSIBLE).',
  examples: [FORBIDDEN_EXAMPLE, EXAMPLES.NOT_RESPONSIBLE],
};
const NOT_FOUND: ErrorResponseDeclaration = {
  status: HttpStatus.NOT_FOUND,
  description: 'There is no renewal with this id (SUBSCRIPTION_RENEWAL.NOT_FOUND).',
  examples: [EXAMPLES.NOT_FOUND],
};
const PROPOSE_UNPROCESSABLE: ErrorResponseDeclaration = {
  status: HttpStatus.UNPROCESSABLE_ENTITY,
  description:
    'Validation or business rules failed on the proposal: invalid line quantities, reduction after deadline, missing lines[] on multi-line periods, invalid vendor minimum holder, missing or invalid proof files, missing nextPeriod, or invalid VND price.',
  examples: [
    VALIDATION_EXAMPLE,
    EXAMPLES.QUANTITY_INVALID,
    EXAMPLES.VENDOR_MINIMUM_EVIDENCE_REQUIRED,
    EXAMPLES.FILE_REQUIRED,
    EXAMPLES.FILE_INVALID,
    EXAMPLES.NEXT_PERIOD_REQUIRED,
    EXAMPLES.OUTCOME_MISMATCH,
    EXAMPLES.LINE_QUANTITY_NOT_TARGET,
    EXAMPLES.REDUCTION_AFTER_DEADLINE,
    EXAMPLES.LINES_REQUIRED,
    EXAMPLES.MONEY_SCALE_EXCEEDED,
    EXAMPLES.MONEY_OUT_OF_RANGE,
  ],
};

// The renewal of a subscription at its point of adjustment (QĐ-103e, SBF-20): the IT Admin records the result once
// (the seats the system counts for the next period, what the vendor did and the new period), and the case is written complete: decided by the
// IT Admin in charge, outcome recorded. No head confirms and the person who decides spending takes no part. Nothing here renews, cancels or
// pays a vendor, and it holds no budget commitment. A case decided before this rule still takes its outcome through its own route.
@ApiTags('subscription-renewals')
@Controller({ version: '1' })
export class SubscriptionRenewalsController {
  constructor(
    private readonly views: RenewalViewService,
    private readonly records: RenewalRecordService,
    private readonly outcomes: RenewalOutcomeService,
  ) {}

  @Get('subscription-renewals')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'subscriptionRenewalList', summary: 'List the renewals of subscription periods' })
  @ApiSuccessResponse(SubscriptionRenewalPageResponseDto, {
    message: 'SUBSCRIPTION_RENEWAL.LISTED',
    description:
      'A page of the renewal cases: the period, the day the case counts from and where it comes from (a declared or an inferred cancellation deadline, the renewal day, the payment day or the end date), the choice recorded, the decision and the outcome. The IT Admin and Finance (who only reads) see every case; nobody else reads them. Cases are not scoped by department: each subscription names the IT Admin who answers for it (subscription.responsibleItAdmin) and its kind of provisioning (subscription.provisioningType: K1 personal seats, K2 or K4 a shared pool). A case that waited for a head before the one-write renewal is closed (state STALE); waitingReason is always null. Filter by state, by subscription or by the late flag; mine=true keeps the renewals of the subscriptions the caller answers for (the default view of an IT Admin).',
  })
  @ApiErrorResponses(...AUTH_ERRORS, READERS_ONLY, INVALID)
  async list(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Query() query: SubscriptionRenewalListQueryDto) {
    try {
      return await this.views.list(actor, query);
    } catch (error) {
      throw toRenewalApiException(error);
    }
  }

  /** Declared before `:id`: Nest matches in the order of declaration, so after it `adjustment` would be read as an id (422). */
  @Get('subscription-renewals/adjustment')
  @RequireRoles('IT_ADMIN', 'FINANCE')
  @ApiOperation({
    operationId: 'subscriptionRenewalAdjustmentGet',
    summary: 'Read the seats a subscription needs for its next period',
  })
  @ApiSuccessResponse(SubscriptionRenewalAdjustmentResponseDto, {
    message: 'SUBSCRIPTION_RENEWAL.ADJUSTMENT_FOUND',
    description:
      'Read before the result is recorded, including before the adjustment point. The response gives the adjustment dates, seatsNeeded, target, suggestedChoice, responsible IT Admin and any recorded result. Emergency seats are already included in heldPastRenewal. The target applies the vendor minimum when seats are needed. canCancel checks for zero non-emergency need, zero active rights today and zero open requests. Recording checks the numbers again under a lock. Before the deadline, a line with only emergency-seat demand may be proposed at zero, which recalculates the remaining vendor minimum.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only the IT Admin and Finance read the seats a subscription needs.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The subscription does not exist (SUBSCRIPTION_RENEWAL.NOT_FOUND).',
      examples: [EXAMPLES.NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'The subscription has no point of adjustment: a perpetual purchase, internal software, a term that is not a workspace of the shared pool (a key or a one-time license), a draft, a period already continued, a subscription counted by its members, or a subscription already recorded as cancelled (SUBSCRIPTION_RENEWAL.NOT_RENEWABLE, details.reason PERPETUAL, INTERNAL, NOT_POOL_TERM, NOT_ACTIVE, ALREADY_CONTINUED, MEMBER_COUNTED or CANCELLED); a cancellation decided before the one-write rule still waits for its outcome (SUBSCRIPTION_RENEWAL.ALREADY_PROPOSED, details.renewalId: the IT Admin records its outcome first); no date gives its point and its contract data must be completed first (SUBSCRIPTION_RENEWAL.CONTRACT_DATA_INCOMPLETE).',
      examples: [EXAMPLES.NOT_RENEWABLE, EXAMPLES.ALREADY_PROPOSED, EXAMPLES.CONTRACT_DATA_INCOMPLETE],
    },
    INVALID,
  )
  async adjustment(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Query() query: SubscriptionRenewalAdjustmentQueryDto,
  ) {
    try {
      return { adjustment: await this.views.adjustmentOf(actor, query.subscriptionId) };
    } catch (error) {
      throw toRenewalApiException(error);
    }
  }

  @Get('subscription-renewals/:id')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'subscriptionRenewalGet', summary: 'Read a renewal of a subscription period' })
  @ApiSuccessResponse(SubscriptionRenewalResponseDto, {
    message: 'SUBSCRIPTION_RENEWAL.FOUND',
    description:
      'The case with its period (seats bought and in use, dates, automatic renewal, reduction mid-term), whether evidence of use is available (without it the usage cannot be judged, never 0), the choice the IT Admin recorded with proposal.seatsNeeded, the seats the system counted for the next period (null on a case of before), the decision (deciderRole IT_ADMIN_IN_CHARGE for a case recorded in one write; the money snapshot is null for the IT Admin), and the outcome with the new period, outcomeDetail.lateRenewal (recorded after the renewal day) and the savings at renewal when the new period costs less. A decision never holds a budget commitment.',
  })
  @ApiErrorResponses(...AUTH_ERRORS, READERS_ONLY, NOT_FOUND, INVALID)
  async get(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Param() params: SubscriptionRenewalIdParamDto) {
    try {
      return { renewal: await this.views.get(actor, params.id) };
    } catch (error) {
      throw toRenewalApiException(error);
    }
  }

  @Get('subscription-renewals/:id/seat-ranking')
  @AuthenticatedOnly()
  @ApiOperation({
    operationId: 'subscriptionRenewalSeatRanking',
    summary: 'List the seats in use ranked for a reduction',
  })
  @ApiSuccessResponse(SubscriptionRenewalSeatRankingResponseDto, {
    message: 'SUBSCRIPTION_RENEWAL.SEATS_RANKED',
    description:
      'Deprecated: no seat is chosen for a reduction any more, the system counts them (`SBF-20`). The personal seats in use of the period, in the order a reduction below them was chosen from: the seats whose revocation is already decided, then those whose holder left, then those a waste rule flagged and the rest by the oldest last activity. While no evidence of use is connected (usage NOT_AVAILABLE) no seat is flagged, lastActivityOn is null and the rest come oldest seat first: an order, not a judgement of use. Each seat shows whether the IT Admin proposed to take it back (inProposal; proposedOnly=true lists only those). Read by the IT Admin, not by Finance; each holder is shown by code and name and nothing else.',
  })
  @ApiErrorResponses(...AUTH_ERRORS, READERS_ONLY, NOT_FOUND, INVALID)
  async seatRanking(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: SubscriptionRenewalIdParamDto,
    @Query() query: SubscriptionRenewalSeatRankingQueryDto,
  ) {
    try {
      return await this.views.seatRanking(actor, params.id, query);
    } catch (error) {
      throw toRenewalApiException(error);
    }
  }

  @Post('subscription-renewals')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({
    operationId: 'subscriptionRenewalPropose',
    summary: 'Record the result of the adjustment of a subscription period',
  })
  @ApiSuccessResponse(SubscriptionRenewalResponseDto, {
    status: HttpStatus.CREATED,
    message: 'SUBSCRIPTION_RENEWAL.OUTCOME_RECORDED',
    description:
      'The responsible IT Admin records the outcome of renewing, reducing or increasing a subscription at its adjustment point. Read the seat targets first and give the new period when the vendor confirmed one. The decision and outcome commit together, and the new period continues the old one with its eligible seats.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    RESPONSIBLE_ONLY,
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The subscription does not exist (SUBSCRIPTION_RENEWAL.NOT_FOUND).',
      examples: [EXAMPLES.NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'The subscription has no point of adjustment, missing contract dates, before adjustment point, quantity mismatch, already proposed, excess seats in use, open provisioning tasks, or next period refused. PLAN_ALREADY_SERVED identifies the plan and the subscription already serving it (null when another writer inserted it concurrently).',
      examples: [
        EXAMPLES.NOT_RENEWABLE,
        EXAMPLES.CONTRACT_DATA_INCOMPLETE,
        EXAMPLES.BEFORE_ADJUSTMENT_POINT,
        EXAMPLES.QUANTITY_NOT_SEATS_NEEDED,
        EXAMPLES.ALREADY_PROPOSED,
        EXAMPLES.EXCESS_NOT_REVOKED,
        EXAMPLES.SEATS_HAVE_OPEN_TASKS,
        EXAMPLES.PERIOD_REFUSED,
        EXAMPLES.PLAN_ALREADY_SERVED,
      ],
    },
    PROPOSE_UNPROCESSABLE,
  )
  async propose(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: SubscriptionRenewalProposeBodyDto) {
    try {
      const created = await this.records.record(actor, body);

      return { renewal: await this.views.detailOf(created, actor) };
    } catch (error) {
      throw toRenewalApiException(error);
    }
  }

  @Post('subscription-renewals/cancellations')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({
    operationId: 'subscriptionRenewalCancel',
    summary: 'Record the result of cancelling a subscription period',
  })
  @ApiSuccessResponse(SubscriptionRenewalResponseDto, {
    status: HttpStatus.CREATED,
    message: 'SUBSCRIPTION_RENEWAL.OUTCOME_RECORDED',
    description:
      'The responsible IT Admin records cancellation at the adjustment point. If the vendor cancelled as decided, confirm data export and transfer of administration. If the vendor continued the subscription, give the next period and evidence of its outcome.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    RESPONSIBLE_ONLY,
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description: 'The subscription cannot be cancelled or the resulting period cannot be recorded.',
      examples: [
        EXAMPLES.NOT_RENEWABLE,
        EXAMPLES.CONTRACT_DATA_INCOMPLETE,
        EXAMPLES.BEFORE_ADJUSTMENT_POINT,
        EXAMPLES.CANCEL_NOT_ALLOWED,
        EXAMPLES.ALREADY_PROPOSED,
        EXAMPLES.EXCESS_NOT_REVOKED,
        EXAMPLES.SEATS_HAVE_OPEN_TASKS,
        EXAMPLES.PERIOD_REFUSED,
        EXAMPLES.PLAN_ALREADY_SERVED,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'A field, evidence file, price, or cancellation outcome is invalid.',
      examples: [
        VALIDATION_EXAMPLE,
        EXAMPLES.REDUCTION_AFTER_DEADLINE,
        EXAMPLES.NEXT_PERIOD_REQUIRED,
        EXAMPLES.OUTCOME_MISMATCH,
        EXAMPLES.LINES_REQUIRED,
        EXAMPLES.QUANTITY_INVALID,
        EXAMPLES.FILE_REQUIRED,
        EXAMPLES.FILE_INVALID,
        EXAMPLES.MONEY_SCALE_EXCEEDED,
        EXAMPLES.MONEY_OUT_OF_RANGE,
      ],
    },
  )
  async cancel(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: SubscriptionRenewalCancelBodyDto) {
    try {
      const created = await this.records.record(actor, { ...body, choice: 'CANCEL' });
      return { renewal: await this.views.detailOf(created, actor) };
    } catch (error) {
      throw toRenewalApiException(error);
    }
  }

  @Post('subscription-renewals/:id/outcome')
  @HttpCode(HttpStatus.OK)
  @RequireRoles('IT_ADMIN')
  @ApiOperation({
    operationId: 'subscriptionRenewalRecordOutcome',
    summary: 'Record the outcome of a renewal decided before (legacy)',
  })
  @ApiSuccessResponse(SubscriptionRenewalResponseDto, {
    message: 'SUBSCRIPTION_RENEWAL.OUTCOME_RECORDED',
    description:
      'Legacy: only for a case a head decided before the one-write renewal (state DECIDED). Record a new result with POST /subscription-renewals. The IT Admin records what happened outside the system. A vendor refusal or different outcome requires proof files and may include a note. Vendor outcomes that differ from the decision or are still unconfirmed leave a follow-up open. A confirmed new period continues the old one once. Eligible seats carry from the latest of the new period start, seat start and grant day. The system refuses the continuation while more seats are held than the new period buys. A cancellation as decided requires every seat taken back first. The system records savings for an outcome as decided when the new period has the same length and costs less in total. Nothing creates a budget commitment.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    RESPONSIBLE_ONLY,
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description:
        'The case is not waiting for its outcome (SUBSCRIPTION_RENEWAL.NOT_AWAITING_OUTCOME); more seats are held than the new period buys, or a cancelled subscription still has seats (SUBSCRIPTION_RENEWAL.EXCESS_NOT_REVOKED, details.seatsInUse, details.quantity); a seat to carry has an open task (SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS); the new period cannot be recorded as the continuation, for example the period was already continued, or its unit price is not in dong: a price is entered in dong only (SUBSCRIPTION_RENEWAL.PERIOD_REFUSED, details.reason ALREADY_RENEWED, PRICE_NOT_VND and the others; details.planId names the plan when details.reason is APPLICATION_RETIRED). PLAN_ALREADY_SERVED identifies the plan and the subscription already serving it (null after a concurrent insert). Nothing is written.',
      examples: [
        EXAMPLES.NOT_AWAITING_OUTCOME,
        EXAMPLES.EXCESS_NOT_REVOKED,
        EXAMPLES.SEATS_HAVE_OPEN_TASKS,
        EXAMPLES.PERIOD_REFUSED,
        EXAMPLES.PLAN_ALREADY_SERVED,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'A field is invalid (VALIDATION_ERROR), an outcome as decided fails to match the decision (SUBSCRIPTION_RENEWAL.OUTCOME_MISMATCH), proof files are missing or invalid (EVIDENCE_FILE_REQUIRED, EVIDENCE_FILE_INVALID), or the price of the new period has decimals (MONEY_SCALE_EXCEEDED, details.allowedDecimals 0) or is out of range (MONEY_OUT_OF_RANGE). Both money errors identify nextPeriod.unitPrice in details.path.',
      examples: [
        VALIDATION_EXAMPLE,
        EXAMPLES.OUTCOME_MISMATCH,
        EXAMPLES.FILE_REQUIRED,
        EXAMPLES.FILE_INVALID,
        EXAMPLES.QUANTITY_INVALID,
        EXAMPLES.LINES_REQUIRED,
        EXAMPLES.MONEY_SCALE_EXCEEDED,
        EXAMPLES.MONEY_OUT_OF_RANGE,
      ],
    },
  )
  async recordOutcome(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: SubscriptionRenewalIdParamDto,
    @Body() body: SubscriptionRenewalOutcomeBodyDto,
  ) {
    try {
      const recorded = await this.outcomes.record(actor, params.id, body);

      return { renewal: await this.views.detailOf(recorded, actor) };
    } catch (error) {
      throw toRenewalApiException(error);
    }
  }

  @Get('subscription-deadline-events')
  @RequireRoles('IT_ADMIN', 'FINANCE', 'SPENDING_APPROVER', 'SUPER_ADMIN')
  @ApiOperation({
    operationId: 'subscriptionDeadlineEventList',
    summary: 'List the renewal days that passed with no result recorded',
  })
  @ApiSuccessResponse(SubscriptionDeadlineEventPageResponseDto, {
    message: 'SUBSCRIPTION_DEADLINE_EVENT.LISTED',
    description:
      'A page of what the system recorded when the renewal day of a period passed with no result recorded, the newest first: an incident for a subscription that renews itself (what the measure of unwanted renewals counts, one per period) or a mark that a subscription that does not renew itself expired without renewal. Each subscription names the IT Admin who answers for it (subscription.responsibleItAdmin) and its provisioningType. A result recorded later never removes an event, and a step past its SLA is never one. Filter by kind and by the day recorded.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only the IT Admin, Finance, the person who decides spending and the Super Admin read them.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    INVALID,
  )
  async deadlineEvents(@Query() query: SubscriptionDeadlineEventListQueryDto) {
    try {
      return await this.views.deadlineEvents(query);
    } catch (error) {
      throw toRenewalApiException(error);
    }
  }

  @Get('subscriptions/:id/renewals/missed-adjustment-kpi')
  @AuthenticatedOnly()
  @ApiOperation({
    operationId: 'subscriptionRenewalMissedAdjustmentKpiGet',
    summary: 'Read missed adjustment seat-months and cost for a subscription',
  })
  @ApiSuccessResponse(SubscriptionRenewalMissedAdjustmentKpiResponseDto, {
    message: 'SUBSCRIPTION_RENEWAL.KPI4_RETRIEVED',
    description:
      'Summary of unused seats kept past the adjustment point across requested calendar months, with per-line and per-month seat-month and cost breakdowns in dong. Read by the IT Admin and Finance.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    READERS_ONLY,
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The subscription does not exist (SUBSCRIPTION_RENEWAL.NOT_FOUND).',
      examples: [EXAMPLES.NOT_FOUND],
    },
    INVALID,
  )
  async missedAdjustmentKpi(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: SubscriptionRenewalIdParamDto,
    @Query() query: SubscriptionRenewalMissedAdjustmentKpiQueryDto,
  ) {
    try {
      return { kpi: toMissedAdjustmentKpiWire(await this.views.missedAdjustmentKpiOf(actor, params.id, query.months)) };
    } catch (error) {
      throw toRenewalApiException(error);
    }
  }
}
