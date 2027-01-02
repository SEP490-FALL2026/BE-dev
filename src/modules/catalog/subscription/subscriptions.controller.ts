import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../infrastructure/http/decorators/api-success-response.decorator';
import { RequireRoles } from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import {
  DeclareSubscriptionBodyDto,
  ListSubscriptionsQueryDto,
  SubscriptionIdParamDto,
  SubscriptionPageResponseDto,
  SubscriptionResponseDto,
  SubscriptionWorkspaceChangeBodyDto,
  UpdateSubscriptionBodyDto,
} from './subscription.dto';
import { withoutVendorAdminDetail } from './pool/subscription-vendor-admins-pool.policy';
import { SUBSCRIPTION_ERROR_EXAMPLES, toSubscriptionApiException } from './subscription.http-errors';
import { SubscriptionChangeService } from './subscription-change.service';
import { SubscriptionService } from './subscription.service';
import type { SubscriptionView } from './subscription.types';

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;
const IT_ONLY = {
  status: HttpStatus.FORBIDDEN,
  description: 'Only an IT Admin declares or changes subscriptions.',
  examples: [FORBIDDEN_EXAMPLE],
} as const;
const READERS = {
  status: HttpStatus.FORBIDDEN,
  description: 'Only the IT Admin and Finance read subscriptions: prices and contracts are hidden from the rest.',
  examples: [FORBIDDEN_EXAMPLE],
} as const;
const NOT_FOUND = {
  status: HttpStatus.NOT_FOUND,
  description: 'The subscription does not exist (SUBSCRIPTION.NOT_FOUND).',
  examples: [SUBSCRIPTION_ERROR_EXAMPLES.NOT_FOUND],
} as const;
const INVALID_UPDATE = {
  status: HttpStatus.UNPROCESSABLE_ENTITY,
  description:
    'The request or subscription terms are invalid. PRICE_NOT_VND means an update requires a price in dong. Sending both prices requires them to agree with the billing cycle.',
  examples: [
    VALIDATION_EXAMPLE,
    SUBSCRIPTION_ERROR_EXAMPLES.SEAT_COUNTING_FIXED,
    SUBSCRIPTION_ERROR_EXAMPLES.MEMBERS_MONTHLY_ONLY,
    SUBSCRIPTION_ERROR_EXAMPLES.MEMBERS_PAYMENT_DAY_REQUIRED,
    SUBSCRIPTION_ERROR_EXAMPLES.UPDATE_EMPTY,
    SUBSCRIPTION_ERROR_EXAMPLES.PERPETUAL_HAS_NO_TERM,
    SUBSCRIPTION_ERROR_EXAMPLES.DATES_INVALID,
    SUBSCRIPTION_ERROR_EXAMPLES.STILL_DRAFT,
    SUBSCRIPTION_ERROR_EXAMPLES.COMMITMENT_TERM_REQUIRED,
    SUBSCRIPTION_ERROR_EXAMPLES.COMMITMENT_TERM_NOT_ALLOWED,
    SUBSCRIPTION_ERROR_EXAMPLES.K1_MONTHLY_ONLY,
    SUBSCRIPTION_ERROR_EXAMPLES.K4_PERPETUAL_ONLY,
    SUBSCRIPTION_ERROR_EXAMPLES.BILLING_LONGER_THAN_COMMITMENT,
    SUBSCRIPTION_ERROR_EXAMPLES.BILLING_CYCLE_UNSUPPORTED,
    SUBSCRIPTION_ERROR_EXAMPLES.RESPONSIBLE_REQUIRED,
    SUBSCRIPTION_ERROR_EXAMPLES.VENDOR_ADMINS_REQUIRED,
    SUBSCRIPTION_ERROR_EXAMPLES.RESPONSIBLE_NOT_IT_ADMIN,
    SUBSCRIPTION_ERROR_EXAMPLES.PRICE_NOT_VND,
    SUBSCRIPTION_ERROR_EXAMPLES.PRICE_MISMATCH,
    SUBSCRIPTION_ERROR_EXAMPLES.MONEY_SCALE_EXCEEDED,
    SUBSCRIPTION_ERROR_EXAMPLES.MONEY_OUT_OF_RANGE,
    SUBSCRIPTION_ERROR_EXAMPLES.CURRENCY_NOT_SUPPORTED,
  ],
} as const;
/** Declaring or completing a subscription of a K2 or K4 plan that already has a live one, once the seat baseline is closed (R-E02, `QĐ-104k`(3)). */
const DUPLICATE_PLAN_CONFLICT = {
  status: HttpStatus.CONFLICT,
  description:
    'The plan is a K2 or K4 plan and another live subscription (a draft, or active and not continued by a later period, not ended) already exists in the same workspace: add seats to that one, renew it, or choose a different workspace instead (SUBSCRIPTION.DUPLICATE_PLAN, details.subscriptionIds, nothing is written).',
  examples: [SUBSCRIPTION_ERROR_EXAMPLES.DUPLICATE_PLAN],
} as const;

const UPDATE_CONFLICT = {
  status: HttpStatus.CONFLICT,
  description:
    'An edit of an older version is refused. Change the price of a period with plan lines via PATCH /subscription-lines/{id}.',
  examples: [SUBSCRIPTION_ERROR_EXAMPLES.STALE, SUBSCRIPTION_ERROR_EXAMPLES.PRICE_ON_LINES],
} as const;

const toWire = (view: SubscriptionView) => {
  const wire: Record<string, unknown> = {
    ...view,
    lines: view.lines ?? [],
    createdAt: view.createdAt.toISOString(),
    updatedAt: view.updatedAt.toISOString(),
  };
  delete wire.lineCount;
  delete wire.seatsToday;

  return wire;
};

const toWireList = (actor: AuthenticatedPrincipal, view: SubscriptionView) => {
  const base = actor.roles.includes('IT_ADMIN') ? view : withoutVendorAdminDetail(view);
  const wire: Record<string, unknown> = {
    ...base,
    lineCount: base.lineCount ?? 0,
    seatsToday: base.seatsToday ?? 0,
    createdAt: base.createdAt.toISOString(),
    updatedAt: base.updatedAt.toISOString(),
  };
  delete wire.lines;

  return wire;
};

/** What the caller reads: the vendor admins, the email and the note are the IT Admin's (SPEC P19); Finance reads the rest and the flags. */
const toWireFor = (actor: AuthenticatedPrincipal, view: SubscriptionView) =>
  toWire(actor.roles.includes('IT_ADMIN') ? view : withoutVendorAdminDetail(view));

/**
 * The subscriptions and perpetual purchases of the plans (`US-04-03`, `US-04-05`). The IT Admin declares and changes
 * them; Finance reads them. Finance, the department head, employees, the spending approver and the Super Admin change
 * nothing, and the department head and employees see no price (AC-10, `SoD-2`, `SoD-5`). A subscription is never
 * deleted: there is no route that does.
 */
@ApiTags('subscriptions')
@Controller({ path: 'subscriptions', version: '1' })
export class SubscriptionsController {
  constructor(
    private readonly subscriptions: SubscriptionService,
    private readonly changes: SubscriptionChangeService,
  ) {}

  @Get()
  @RequireRoles('IT_ADMIN', 'FINANCE')
  @ApiOperation({ operationId: 'subscriptionList', summary: 'List subscriptions' })
  @ApiSuccessResponse(SubscriptionPageResponseDto, {
    message: 'SUBSCRIPTION.LISTED',
    description:
      'A page of subscriptions by application, plan and creation, optionally filtered (planId finds the subscription to grant a seat from or to edit, as a plan has one subscription; a subscription has no owning department); warning=NO_ALERT_ANCHOR lists those with no date to alert from, mine=true those the caller answers for, expiry=SOON or EXPIRED those from the point of adjustment to the last day of their period, or past it (a plan by the month opens 7 days before its next payment day, a plan by the year 30 days before the deadline to cancel; a purchase made once never). Each row says the days left to the deadline, the seats of a shared pool (K2), who answers for it and the logo of the application. Who administers the plan at the vendor (vendorAdmins), the email of the company account that owns it there (ownerAccountEmail) and the note (adminNote) are for the IT Admin: Finance reads them empty, with the two flags.',
  })
  @ApiErrorResponses(...AUTH_ERRORS, READERS, {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'The query is invalid (VALIDATION_ERROR).',
    examples: [VALIDATION_EXAMPLE],
  })
  async list(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Query() query: ListSubscriptionsQueryDto) {
    try {
      const page = await this.subscriptions.list(query, actor.employeeId);
      const emptyState = page.items.length === 0 ? await this.subscriptions.emptyState() : null;

      return { items: page.items.map((item) => toWireList(actor, item)), pagination: page.pagination, emptyState };
    } catch (error) {
      throw toSubscriptionApiException(error);
    }
  }

  @Post()
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'subscriptionCreate', summary: 'Declare a K2 subscription' })
  @ApiSuccessResponse(SubscriptionResponseDto, {
    status: HttpStatus.CREATED,
    message: 'SUBSCRIPTION.CREATED',
    description:
      'Stores a K2 subscription with one or more plan lines. A single line with incomplete dates or price may be saved as a draft, which lists the missing data.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    IT_ONLY,
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'A K2 plan line or the subscription terms are invalid. A complete quantity is required for each seat-priced plan. A multi-line declaration requires every line price, the start date and the billing cycle. Prices in another currency are refused with PRICE_NOT_VND.',
      examples: [
        VALIDATION_EXAMPLE,
        SUBSCRIPTION_ERROR_EXAMPLES.PLAN_NOT_FOUND,
        SUBSCRIPTION_ERROR_EXAMPLES.APPLICATION_RETIRED,
        SUBSCRIPTION_ERROR_EXAMPLES.WORKSPACE_NOT_FOUND,
        SUBSCRIPTION_ERROR_EXAMPLES.WORKSPACE_VENDOR_MISMATCH,
        SUBSCRIPTION_ERROR_EXAMPLES.WORKSPACE_REQUIRED,
        SUBSCRIPTION_ERROR_EXAMPLES.MEMBERS_MONTHLY_ONLY,
        SUBSCRIPTION_ERROR_EXAMPLES.MEMBERS_PAYMENT_DAY_REQUIRED,
        SUBSCRIPTION_ERROR_EXAMPLES.DATES_INVALID,
        SUBSCRIPTION_ERROR_EXAMPLES.COMMITMENT_TERM_REQUIRED,
        SUBSCRIPTION_ERROR_EXAMPLES.BILLING_LONGER_THAN_COMMITMENT,
        SUBSCRIPTION_ERROR_EXAMPLES.BILLING_CYCLE_UNSUPPORTED,
        SUBSCRIPTION_ERROR_EXAMPLES.VENDOR_ADMINS_REQUIRED,
        SUBSCRIPTION_ERROR_EXAMPLES.RESPONSIBLE_NOT_IT_ADMIN,
        SUBSCRIPTION_ERROR_EXAMPLES.PRICE_NOT_VND,
        SUBSCRIPTION_ERROR_EXAMPLES.MONEY_SCALE_EXCEEDED,
        SUBSCRIPTION_ERROR_EXAMPLES.MONEY_OUT_OF_RANGE,
        SUBSCRIPTION_ERROR_EXAMPLES.CURRENCY_NOT_SUPPORTED,
        SUBSCRIPTION_ERROR_EXAMPLES.STILL_DRAFT,
        SUBSCRIPTION_ERROR_EXAMPLES.LINE_PLAN_NOT_K2,
      ],
    },
    {
      ...DUPLICATE_PLAN_CONFLICT,
      description:
        DUPLICATE_PLAN_CONFLICT.description +
        ' A period cannot hold more than 20 lines (SUBSCRIPTION.LINES_LIMIT). Its open lines must share a tier (SUBSCRIPTION.TIER_MISMATCH).',
      examples: [
        ...DUPLICATE_PLAN_CONFLICT.examples,
        SUBSCRIPTION_ERROR_EXAMPLES.LINES_LIMIT,
        SUBSCRIPTION_ERROR_EXAMPLES.TIER_MISMATCH,
      ],
    },
  )
  async declare(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: DeclareSubscriptionBodyDto) {
    try {
      return toWire(await this.subscriptions.declare(actor, body));
    } catch (error) {
      throw toSubscriptionApiException(error);
    }
  }

  @Get(':id')
  @RequireRoles('IT_ADMIN', 'FINANCE')
  @ApiOperation({ operationId: 'subscriptionGet', summary: 'Get a subscription' })
  @ApiSuccessResponse(SubscriptionResponseDto, {
    message: 'SUBSCRIPTION.FETCHED',
    description:
      'The subscription with its derived notice deadline and source, alert dates, warning, tax profile and tax estimate. Who administers the plan at the vendor (vendorAdmins), the email of the company account that owns it there (ownerAccountEmail) and the note (adminNote) are for the IT Admin: Finance reads them empty, with the two flags.',
  })
  @ApiErrorResponses(...AUTH_ERRORS, READERS, NOT_FOUND, {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'The id is not a UUID (VALIDATION_ERROR).',
    examples: [VALIDATION_EXAMPLE],
  })
  async get(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Param() params: SubscriptionIdParamDto) {
    try {
      return toWireFor(actor, await this.subscriptions.get(params.id));
    } catch (error) {
      throw toSubscriptionApiException(error);
    }
  }

  @Patch(':id')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({
    operationId: 'subscriptionUpdate',
    summary: 'Update a subscription',
    description:
      'Entering the first VND price keeps the original foreign price. Changing a recorded VND price or an existing billing cycle clears it unless originalPrice is sent, even when the foreign amount is unchanged. Setting a draft’s first billing cycle keeps the quote when the monthly VND price matches. Review the quote when first selecting annual billing, since it represents one payment cycle.',
  })
  @ApiSuccessResponse(SubscriptionResponseDto, {
    message: 'SUBSCRIPTION.UPDATED',
    description:
      'The subscription as it is after the change; a new unit price is in dong and nothing is converted; a change of nothing is answered the same and not audited. The plan and the kind cannot change. The IT Admin who answers for the subscription is not changed here: the Super Admin does it with subscriptionResponsibleItAdminChange (POST /subscriptions/{id}/responsible-it-admin).',
  })
  @ApiErrorResponses(...AUTH_ERRORS, IT_ONLY, INVALID_UPDATE, NOT_FOUND, UPDATE_CONFLICT)
  async update(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: SubscriptionIdParamDto,
    @Body() body: UpdateSubscriptionBodyDto,
  ) {
    try {
      const { expectedUpdatedAt, ...change } = body;
      const expected = expectedUpdatedAt === undefined ? undefined : new Date(expectedUpdatedAt);

      return toWire(await this.changes.update(actor, params.id, change, expected));
    } catch (error) {
      throw toSubscriptionApiException(error);
    }
  }

  @Post(':id/workspace-change')
  @HttpCode(HttpStatus.OK)
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'subscriptionWorkspaceChange', summary: 'Move a subscription to another workspace' })
  @ApiSuccessResponse(SubscriptionResponseDto, {
    message: 'SUBSCRIPTION.UPDATED',
    description:
      'The subscription in the requested workspace. The current workspace can be sent again without an audit event.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    IT_ONLY,
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description:
        'The subscription was changed since it was read, or a live plan already uses the destination workspace.',
      examples: [SUBSCRIPTION_ERROR_EXAMPLES.STALE, SUBSCRIPTION_ERROR_EXAMPLES.DUPLICATE_PLAN],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The workspace is unknown, belongs to another vendor, or the subscription requires a price in dong.',
      examples: [
        VALIDATION_EXAMPLE,
        SUBSCRIPTION_ERROR_EXAMPLES.WORKSPACE_NOT_FOUND,
        SUBSCRIPTION_ERROR_EXAMPLES.WORKSPACE_VENDOR_MISMATCH,
        SUBSCRIPTION_ERROR_EXAMPLES.STILL_DRAFT,
      ],
    },
  )
  async changeWorkspace(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: SubscriptionIdParamDto,
    @Body() body: SubscriptionWorkspaceChangeBodyDto,
  ) {
    try {
      const expected = body.expectedUpdatedAt === undefined ? undefined : new Date(body.expectedUpdatedAt);
      return toWire(await this.changes.update(actor, params.id, { workspaceId: body.workspaceId }, expected));
    } catch (error) {
      throw toSubscriptionApiException(error);
    }
  }

  @Post(':id/completions')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'subscriptionComplete', summary: 'Complete a draft subscription' })
  @ApiSuccessResponse(SubscriptionResponseDto, {
    message: 'SUBSCRIPTION.COMPLETED',
    description:
      'The draft becomes active once its data is whole; its unit price is in dong and nothing is converted. An active subscription is answered unchanged.',
  })
  @ApiErrorResponses(...AUTH_ERRORS, IT_ONLY, NOT_FOUND, DUPLICATE_PLAN_CONFLICT, {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description:
      'The id is invalid (VALIDATION_ERROR) or the subscription still lacks data (SUBSCRIPTION.STILL_DRAFT, details.missing; a price an earlier release left in another currency counts as missing until it is entered again in dong), or the shared-pool rules refuse it: COMMITMENT_TERM_REQUIRED, K1_MONTHLY_ONLY, K4_PERPETUAL_ONLY, RESPONSIBLE_REQUIRED, RESPONSIBLE_NOT_IT_ADMIN, VENDOR_ADMINS_REQUIRED (requires at least two working IT Admins in the workspace profile once the seat baseline is closed; let through while open).',
    examples: [
      VALIDATION_EXAMPLE,
      SUBSCRIPTION_ERROR_EXAMPLES.STILL_DRAFT,
      SUBSCRIPTION_ERROR_EXAMPLES.COMMITMENT_TERM_REQUIRED,
      SUBSCRIPTION_ERROR_EXAMPLES.K1_MONTHLY_ONLY,
      SUBSCRIPTION_ERROR_EXAMPLES.RESPONSIBLE_REQUIRED,
      SUBSCRIPTION_ERROR_EXAMPLES.VENDOR_ADMINS_REQUIRED,
      SUBSCRIPTION_ERROR_EXAMPLES.RESPONSIBLE_NOT_IT_ADMIN,
      SUBSCRIPTION_ERROR_EXAMPLES.MONEY_OUT_OF_RANGE,
    ],
  })
  async complete(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Param() params: SubscriptionIdParamDto) {
    try {
      return toWire(await this.subscriptions.complete(actor, params.id));
    } catch (error) {
      throw toSubscriptionApiException(error);
    }
  }
}
