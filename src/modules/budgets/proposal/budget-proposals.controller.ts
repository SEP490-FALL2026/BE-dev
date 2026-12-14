import { Body, Controller, Get, HttpException, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../infrastructure/http/decorators/api-success-response.decorator';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import {
  AuthenticatedOnly,
  RequireRoles,
  RequireRolesOrGrants,
} from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import {
  IdParamDto,
  BudgetProposalBodyDto,
  ProposalListQueryDto,
  ProposalPageResponseDto,
  ProposalResponseDto,
  ResubmissionBodyDto,
  BudgetProposalReturnBodyDto,
  PROPOSAL_FORM_LINES_MAX,
  proposalBodySchema,
  proposalFormLineSchema,
} from '../budget/budget.dto';
import { BUDGET_ERROR_EXAMPLES as EXAMPLES, toBudgetApiException } from '../budget/budget.http-errors';
import {
  BUDGET_ATTACHMENT_ERROR_EXAMPLES as ATTACHMENT_EXAMPLES,
  toBudgetAttachmentApiException,
} from '../attachment/budget-attachment.http-errors';
import { ProposalService } from './proposal.service';
import { ProposalViewService } from './proposal-view.service';
import { ProposalFormService } from './form/proposal-form.service';
import { PROPOSAL_FORM_PROBLEMS_MAX } from './form/proposal-form.types';

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;
const NOT_FOUND = {
  status: HttpStatus.NOT_FOUND,
  description: 'The proposal does not exist, or the caller has no part in it (BUDGET.PROPOSAL_NOT_FOUND).',
  examples: [EXAMPLES.PROPOSAL_NOT_FOUND],
} as const;
const INVALID_DESCRIPTION = 'The request is invalid (VALIDATION_ERROR).';
const INVALID = {
  status: HttpStatus.UNPROCESSABLE_ENTITY,
  description: INVALID_DESCRIPTION,
  examples: [VALIDATION_EXAMPLE],
} as const;
const HEAD_ONLY_DESCRIPTION =
  'Only the head of the department proposes for its Cost Center (BUDGET.NOT_YOUR_COST_CENTER).';
const HEAD_ONLY = {
  status: HttpStatus.FORBIDDEN,
  description: HEAD_ONLY_DESCRIPTION,
  examples: [FORBIDDEN_EXAMPLE, EXAMPLES.NOT_YOUR_COST_CENTER],
} as const;
/** The role guard alone: on a proposal already sent, a caller who is not its head finds nothing (404). */
const HEAD_ROLE_ONLY = {
  status: HttpStatus.FORBIDDEN,
  description: HEAD_ONLY_DESCRIPTION,
  examples: [FORBIDDEN_EXAMPLE],
} as const;
/** The cycle of the year is not open: never opened, or locked from the day after the submission deadline (`QĐ-111z`). */
const CYCLE_DESCRIPTION =
  'Finance has not opened the budget cycle of the year yet (BUDGET_CYCLE.NOT_OPEN), or its submission deadline has passed and it is locked (BUDGET_CYCLE.LOCKED)';
/** What a change of a proposal of a year that has ended answers, whether or not the closure of the year has run (`QĐ-91c`). */
const YEAR_ENDED = {
  status: HttpStatus.UNPROCESSABLE_ENTITY,
  description: 'The fiscal year of the proposal has ended (BUDGET.YEAR_ENDED): nothing is saved.',
  examples: [VALIDATION_EXAMPLE, EXAMPLES.YEAR_ENDED],
} as const;
/** What sending `BM-10` refuses after the request validation: a first proposal and one sent again alike. */
const SEND_EXAMPLES = [
  EXAMPLES.PROPOSAL_FORM_INVALID,
  EXAMPLES.YEAR_ENDED,
  EXAMPLES.CURRENCY_NOT_REPORTING,
  EXAMPLES.CURRENCY_NOT_SUPPORTED,
  EXAMPLES.MONEY_SCALE_EXCEEDED,
  EXAMPLES.MONEY_OUT_OF_RANGE,
  ATTACHMENT_EXAMPLES.NOT_ATTACHABLE,
] as const;

class ProposalFormCheckBodyDto extends createZodDto(
  z.strictObject({
    attachmentId: z.uuid(),
    amount: proposalBodySchema.shape.requestedAmount.optional(),
  }),
) {}

const formProblemSchema = z.strictObject({
  kind: z.enum([
    'FILE_UNREADABLE',
    'NOT_A_FORM',
    'MISSING_COLUMN',
    'NO_TOTAL_ROW',
    'NO_LINES',
    'BLANK_ROW',
    'REQUIRED_EMPTY',
    'WRONG_TYPE',
    'MONTHS_OUT_OF_RANGE',
    'LINE_MISMATCH',
    'TOTAL_ROW_MISMATCH',
    'TOTAL_MISMATCH',
  ]),
  row: z.number().int().positive().max(PROPOSAL_FORM_LINES_MAX).nullable(),
  column: z.string().nullable(),
  expected: z.string().nullable(),
  actual: z.string().nullable(),
});
const formCheckLineSchema = proposalFormLineSchema.extend({
  software: z.string(),
  plan: z.string(),
  reason: z.string(),
});
const formCheckSchema = z.strictObject({
  lines: z.array(formCheckLineSchema).max(PROPOSAL_FORM_LINES_MAX),
  linesTotalMinor: z.string(),
  formTotalMinor: z.string().nullable(),
  problems: z.array(formProblemSchema).max(PROPOSAL_FORM_PROBLEMS_MAX),
  truncated: z.boolean(),
});
class ProposalFormCheckResponseDto extends createZodDto(successEnvelopeSchema(formCheckSchema)) {}

/**
 * The budget proposals of the heads of department (`US-06-10`): sent for the Cost Center of the department and a fiscal
 * year, withdrawn while Finance has not sent a version made from them, given back by Finance with a reason, and sent again
 * as a new proposal. A proposal sent is never edited in place. A proposal whose version the spending approver refused stays
 * reviewed: Finance makes another version from it, or the head sends a new proposal that follows it (`successorOfProposalId`, set by the
 * system). Finance reads them all; a head reads their own.
 */
@ApiTags('budget-proposals')
@Controller({ path: 'budget-proposals', version: '1' })
export class BudgetProposalsController {
  // The lock protects overlapping reads by one employee in a single API instance.
  private readonly checkingForms = new Set<string>();

  constructor(
    private readonly proposals: ProposalService,
    private readonly views: ProposalViewService,
    private readonly forms: ProposalFormService,
  ) {}

  @Post()
  @RequireRolesOrGrants(['MANAGER'], ['MANAGER'])
  @ApiOperation({ operationId: 'budgetProposalSubmit', summary: 'Send a budget proposal' })
  @ApiSuccessResponse(ProposalResponseDto, {
    status: HttpStatus.CREATED,
    message: 'BUDGET_PROPOSAL.SUBMITTED',
    description:
      'The proposal of the department for a Cost Center and a year that is running or to come. The system reads the lines of the BM-10 file and checks them against the requested amount. Finance sees it in their queue.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    HEAD_ONLY,
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The Cost Center does not exist (BUDGET.COST_CENTER_NOT_FOUND).',
      examples: [EXAMPLES.COST_CENTER_NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description: `The department has no Cost Center in use yet (FINANCE.SETUP_INCOMPLETE), a proposal for the Cost Center and the year already waits or is being reviewed and no refused version leaves room for a successor (BUDGET.PROPOSAL_ALREADY_OPEN), or ${CYCLE_DESCRIPTION}.`,
      examples: [
        EXAMPLES.FINANCE_SETUP_INCOMPLETE,
        EXAMPLES.PROPOSAL_ALREADY_OPEN,
        EXAMPLES.CYCLE_NOT_OPEN,
        EXAMPLES.CYCLE_LOCKED,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The request is invalid (VALIDATION_ERROR), the workbook does not match the form or the requested amount (BUDGET.PROPOSAL_FORM_INVALID), a file cannot be attached (BUDGET_ATTACHMENT.NOT_ATTACHABLE), the year has ended (BUDGET.YEAR_ENDED), the amount is not in the reporting currency (BUDGET.CURRENCY_NOT_REPORTING), or the head answers for more than one Cost Center that year and names none (BUDGET.COST_CENTER_REQUIRED).',
      examples: [VALIDATION_EXAMPLE, ...SEND_EXAMPLES, EXAMPLES.COST_CENTER_REQUIRED],
    },
  )
  async submit(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: BudgetProposalBodyDto) {
    try {
      return { proposal: await this.proposals.submit(actor, body) };
    } catch (error) {
      throw toBudgetAttachmentApiException(error);
    }
  }

  @Post('form-check')
  @RequireRolesOrGrants(['MANAGER'], ['MANAGER'])
  @ApiOperation({
    operationId: 'budgetProposalFormCheck',
    summary: 'Check an uploaded BM-10 workbook',
    description: 'Checks the workbook before submission. An employee can check one workbook at a time.',
  })
  @ApiSuccessResponse(ProposalFormCheckResponseDto, {
    message: 'BUDGET_PROPOSAL.FORM_CHECKED',
    description:
      'The lines, calculated total, workbook total and any problems. Supply an amount to check it against the workbook total.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only the head of a department can check a form.',
      examples: [FORBIDDEN_EXAMPLE, EXAMPLES.NOT_YOUR_COST_CENTER],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The uploaded proposal document is not available to the caller (BUDGET_ATTACHMENT.NOT_FOUND).',
      examples: [ATTACHMENT_EXAMPLES.NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description: 'The department has no Cost Center in use (FINANCE.SETUP_INCOMPLETE).',
      examples: [EXAMPLES.FINANCE_SETUP_INCOMPLETE],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The request or amount is invalid, or the reporting currency is incompatible with BM-10.',
      examples: [
        VALIDATION_EXAMPLE,
        EXAMPLES.CURRENCY_NOT_REPORTING,
        EXAMPLES.CURRENCY_NOT_SUPPORTED,
        EXAMPLES.MONEY_SCALE_EXCEEDED,
        EXAMPLES.MONEY_OUT_OF_RANGE,
      ],
    },
  )
  async formCheck(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Body() body: ProposalFormCheckBodyDto,
  ): Promise<z.infer<typeof formCheckSchema>> {
    if (this.checkingForms.has(actor.employeeId)) {
      throw new HttpException('A BM-10 check is already in progress.', HttpStatus.TOO_MANY_REQUESTS);
    }
    this.checkingForms.add(actor.employeeId);
    try {
      return await this.forms.preview(actor, body);
    } catch (error) {
      throw toBudgetAttachmentApiException(error);
    } finally {
      this.checkingForms.delete(actor.employeeId);
    }
  }

  @Get()
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'budgetProposalList', summary: 'List budget proposals' })
  @ApiSuccessResponse(ProposalPageResponseDto, {
    message: 'BUDGET_PROPOSAL.LISTED',
    description:
      'Newest first. Finance and the spending approver read every proposal, a head of department those of the Cost Center of their department, and anybody else none; a proposal sent again points at the one it corrects, so the history of what was sent stays readable.',
  })
  // No 403: the list never refuses, a caller who may read no proposal gets an empty page (Owner, 26/10/2026).
  @ApiErrorResponses(...AUTH_ERRORS, INVALID)
  async list(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Query() query: ProposalListQueryDto) {
    try {
      return await this.views.list(actor, query);
    } catch (error) {
      throw toBudgetApiException(error);
    }
  }

  @Get(':id')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'budgetProposalGet', summary: 'Get a budget proposal' })
  @ApiSuccessResponse(ProposalResponseDto, {
    message: 'BUDGET_PROPOSAL.FETCHED',
    description:
      'The proposal: its state, the requested amount, the lines read from BM-10 when present, the note, who sent it and when, how it ended and which proposal follows it.',
  })
  @ApiErrorResponses(...AUTH_ERRORS, NOT_FOUND, INVALID)
  async get(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Param() params: IdParamDto) {
    try {
      return { proposal: await this.views.get(actor, params.id) };
    } catch (error) {
      throw toBudgetApiException(error);
    }
  }

  @Post(':id/withdrawal')
  @RequireRolesOrGrants(['MANAGER'], ['MANAGER'])
  @ApiOperation({ operationId: 'budgetProposalWithdraw', summary: 'Take a budget proposal back' })
  @ApiSuccessResponse(ProposalResponseDto, {
    message: 'BUDGET_PROPOSAL.WITHDRAWN',
    description:
      'Allowed while Finance has not sent a version made from the proposal; Finance then has nothing to do for it.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    HEAD_ROLE_ONLY,
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description: `The proposal is no longer waiting for Finance (BUDGET.PROPOSAL_CANNOT_WITHDRAW), or ${CYCLE_DESCRIPTION}.`,
      examples: [EXAMPLES.PROPOSAL_CANNOT_WITHDRAW, EXAMPLES.CYCLE_NOT_OPEN, EXAMPLES.CYCLE_LOCKED],
    },
    YEAR_ENDED,
  )
  async withdraw(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Param() params: IdParamDto) {
    try {
      return { proposal: await this.proposals.withdraw(actor, params.id) };
    } catch (error) {
      throw toBudgetApiException(error);
    }
  }

  @Post(':id/return')
  @RequireRoles('FINANCE')
  @ApiOperation({ operationId: 'budgetProposalReturn', summary: 'Give a budget proposal back to the head' })
  @ApiSuccessResponse(ProposalResponseDto, {
    message: 'BUDGET_PROPOSAL.RETURNED',
    description:
      'Finance gives the proposal back with the reason that must go with it, before the submission deadline; the head corrects it and sends it again.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    { status: HttpStatus.FORBIDDEN, description: 'Only Finance gives a proposal back.', examples: [FORBIDDEN_EXAMPLE] },
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description: `The proposal is not waiting for Finance (BUDGET.PROPOSAL_CANNOT_RETURN), or ${CYCLE_DESCRIPTION}.`,
      examples: [EXAMPLES.PROPOSAL_CANNOT_RETURN, EXAMPLES.CYCLE_NOT_OPEN, EXAMPLES.CYCLE_LOCKED],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The reason is missing (VALIDATION_ERROR) or the fiscal year of the proposal has ended (BUDGET.YEAR_ENDED): nothing is saved.',
      examples: [VALIDATION_EXAMPLE, EXAMPLES.YEAR_ENDED],
    },
  )
  async giveBack(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: IdParamDto,
    @Body() body: BudgetProposalReturnBodyDto,
  ) {
    try {
      return { proposal: await this.proposals.giveBack(actor, params.id, body.reason) };
    } catch (error) {
      throw toBudgetApiException(error);
    }
  }

  @Post(':id/resubmission')
  @RequireRolesOrGrants(['MANAGER'], ['MANAGER'])
  @ApiOperation({
    operationId: 'budgetProposalResubmit',
    summary: 'Send a budget proposal again after it was given back',
  })
  @ApiSuccessResponse(ProposalResponseDto, {
    status: HttpStatus.CREATED,
    message: 'BUDGET_PROPOSAL.RESUBMITTED',
    description:
      'A new proposal with the corrected files, amount and note, pointing at the one given back. The system reads the lines of the BM-10 file and checks them against the requested amount.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    HEAD_ROLE_ONLY,
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description: `The proposal was not given back (BUDGET.PROPOSAL_CANNOT_RESUBMIT), another waits (BUDGET.PROPOSAL_ALREADY_OPEN), the Cost Center of the department was retired and has none in use yet, though the head still owns the proposal given back (FINANCE.SETUP_INCOMPLETE), or ${CYCLE_DESCRIPTION}.`,
      examples: [
        EXAMPLES.PROPOSAL_CANNOT_RESUBMIT,
        EXAMPLES.PROPOSAL_ALREADY_OPEN,
        EXAMPLES.FINANCE_SETUP_INCOMPLETE,
        EXAMPLES.CYCLE_NOT_OPEN,
        EXAMPLES.CYCLE_LOCKED,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: INVALID_DESCRIPTION,
      examples: [VALIDATION_EXAMPLE, ...SEND_EXAMPLES],
    },
  )
  async resubmit(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: IdParamDto,
    @Body() body: ResubmissionBodyDto,
  ) {
    try {
      return { proposal: await this.proposals.resubmit(actor, params.id, body) };
    } catch (error) {
      throw toBudgetAttachmentApiException(error);
    }
  }
}
