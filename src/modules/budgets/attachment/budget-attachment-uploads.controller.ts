import { Body, Controller, Header, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../infrastructure/http/decorators/api-success-response.decorator';
import {
  AuthenticatedOnly,
  RequireRoles,
  RequireRolesOrGrants,
} from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { IdParamDto } from '../budget/budget.dto';
import { BUDGET_ERROR_EXAMPLES as EXAMPLES } from '../budget/budget.http-errors';
import { CycleYearParamDto } from '../cycle/cycle.dto';
import { BudgetAttachmentCompletionService } from './budget-attachment-completion.service';
import { BudgetAttachmentDeclarationService } from './budget-attachment-declaration.service';
import { BudgetAttachmentDiscardService } from './budget-attachment-discard.service';
import {
  BudgetAttachmentCompletedResponseDto,
  BudgetAttachmentResponseDto,
  CreateBudgetAttachmentDto,
  CreateCycleAttachmentDto,
  CycleAttachmentParamDto,
  VersionAttachmentParamDto,
} from './budget-attachment.dto';
import {
  BUDGET_ATTACHMENT_ERROR_EXAMPLES as ATTACHMENT_EXAMPLES,
  toBudgetAttachmentApiException,
} from './budget-attachment.http-errors';
import { BudgetAttachmentRemovalService } from './budget-attachment-removal.service';

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;
const CYCLE_FILE_FINANCE = {
  status: HttpStatus.FORBIDDEN,
  description: 'Only Finance edits cycle attachments.',
  examples: [FORBIDDEN_EXAMPLE],
} as const;
const CYCLE_NOT_FOUND = {
  status: HttpStatus.NOT_FOUND,
  description: 'The budget cycle does not exist.',
  examples: [EXAMPLES.CYCLE_NOT_FOUND],
} as const;

@ApiTags('budgets')
@Controller({ version: '1' })
export class BudgetAttachmentUploadsController {
  constructor(
    private readonly declaration: BudgetAttachmentDeclarationService,
    private readonly completion: BudgetAttachmentCompletionService,
    private readonly removal: BudgetAttachmentRemovalService,
    private readonly discardService: BudgetAttachmentDiscardService,
  ) {}

  @Post('budget-cycles/:year/attachments')
  @RequireRoles('FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ operationId: 'budgetCycleAttachmentDeclare', summary: 'Declare an attachment to a budget cycle' })
  @ApiSuccessResponse(BudgetAttachmentResponseDto, {
    status: HttpStatus.CREATED,
    message: 'BUDGET_ATTACHMENT.DECLARED',
    description: 'Upload instructions for a ceiling document or a shared BM-12.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    CYCLE_FILE_FINANCE,
    CYCLE_NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description: 'The cycle is locked for ceiling changes or the attachment limit was reached.',
      examples: [EXAMPLES.CYCLE_LOCKED, ATTACHMENT_EXAMPLES.CYCLE_LIMIT_REACHED],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The file metadata is invalid or the cycle year has ended.',
      examples: [
        VALIDATION_EXAMPLE,
        ATTACHMENT_EXAMPLES.FILE_INVALID_NAME,
        ATTACHMENT_EXAMPLES.CYCLE_TYPE_NOT_ALLOWED,
        ATTACHMENT_EXAMPLES.TOO_LARGE,
        EXAMPLES.CYCLE_YEAR_PAST,
      ],
    },
  )
  async declareCycleAttachment(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: CycleYearParamDto,
    @Body() body: CreateCycleAttachmentDto,
  ) {
    try {
      return await this.declaration.declareCycle(actor, params.year, body);
    } catch (error) {
      throw toBudgetAttachmentApiException(error);
    }
  }

  @Post('budget-cycles/:year/attachments/:id/removal')
  @RequireRoles('FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ operationId: 'budgetCycleAttachmentRemove', summary: 'Remove an attachment from a budget cycle' })
  @ApiSuccessResponse(BudgetAttachmentCompletedResponseDto, {
    status: HttpStatus.OK,
    message: 'BUDGET_ATTACHMENT.REMOVED',
    description: 'The cycle attachment has been removed.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    CYCLE_FILE_FINANCE,
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The budget cycle or the attachment does not exist.',
      examples: [EXAMPLES.CYCLE_NOT_FOUND, ATTACHMENT_EXAMPLES.NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description: 'The cycle is locked, the form is in use, or the file was already removed.',
      examples: [EXAMPLES.CYCLE_LOCKED, ATTACHMENT_EXAMPLES.IN_USE, ATTACHMENT_EXAMPLES.ALREADY_REMOVED],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The parameters are invalid or the cycle year has ended.',
      examples: [VALIDATION_EXAMPLE, EXAMPLES.CYCLE_YEAR_PAST],
    },
  )
  async removeCycleAttachment(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: CycleAttachmentParamDto,
  ) {
    try {
      return { attachment: await this.removal.removeCycle(actor, params.year, params.id) };
    } catch (error) {
      throw toBudgetAttachmentApiException(error);
    }
  }

  @Post('budget-versions/:id/attachments')
  @RequireRoles('FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'budgetVersionAttachmentDeclare',
    summary: 'Declare a document to attach to a budget version',
  })
  @ApiSuccessResponse(BudgetAttachmentResponseDto, {
    status: HttpStatus.CREATED,
    message: 'BUDGET_ATTACHMENT.DECLARED',
    description: 'Upload instructions for the document.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only Finance attaches documents to a version.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The version is not found (BUDGET.VERSION_NOT_FOUND).',
      examples: [EXAMPLES.VERSION_NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'The version is not editable (BUDGET.VERSION_NOT_EDITABLE), or the limit has been reached (BUDGET_ATTACHMENT.LIMIT_REACHED).',
      examples: [EXAMPLES.VERSION_NOT_EDITABLE, ATTACHMENT_EXAMPLES.LIMIT_REACHED],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The file name or type is invalid, the file is too large, or the fiscal year has ended.',
      examples: [
        VALIDATION_EXAMPLE,
        ATTACHMENT_EXAMPLES.FILE_INVALID_NAME,
        ATTACHMENT_EXAMPLES.TYPE_NOT_ALLOWED,
        ATTACHMENT_EXAMPLES.TOO_LARGE,
        EXAMPLES.YEAR_ENDED,
      ],
    },
  )
  async declareVersionAttachment(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: IdParamDto,
    @Body() body: CreateBudgetAttachmentDto,
  ) {
    try {
      const result = await this.declaration.declareVersion(actor, params.id, body);
      return {
        attachment: result.attachment,
        upload: result.upload,
      };
    } catch (error) {
      throw toBudgetAttachmentApiException(error);
    }
  }

  @Post('budget-proposals/attachments')
  @RequireRolesOrGrants(['MANAGER'], ['MANAGER'])
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'budgetProposalAttachmentDeclare',
    summary: 'Declare a document to attach to a budget proposal',
  })
  @ApiSuccessResponse(BudgetAttachmentResponseDto, {
    status: HttpStatus.CREATED,
    message: 'BUDGET_ATTACHMENT.DECLARED',
    description: 'Upload instructions for the document.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only the head of the department proposes for its Cost Center (BUDGET.NOT_YOUR_COST_CENTER).',
      examples: [FORBIDDEN_EXAMPLE, EXAMPLES.NOT_YOUR_COST_CENTER],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'Finance setup is incomplete (FINANCE.SETUP_INCOMPLETE), or the limit has been reached (BUDGET_ATTACHMENT.LIMIT_REACHED).',
      examples: [EXAMPLES.FINANCE_SETUP_INCOMPLETE, ATTACHMENT_EXAMPLES.LIMIT_REACHED],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The file name or type is invalid, or the file is too large.',
      examples: [
        VALIDATION_EXAMPLE,
        ATTACHMENT_EXAMPLES.FILE_INVALID_NAME,
        ATTACHMENT_EXAMPLES.TYPE_NOT_ALLOWED,
        ATTACHMENT_EXAMPLES.TOO_LARGE,
      ],
    },
  )
  async declareProposalAttachment(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Body() body: CreateBudgetAttachmentDto,
  ) {
    try {
      const result = await this.declaration.declareProposal(actor, body);
      return {
        attachment: result.attachment,
        upload: result.upload,
      };
    } catch (error) {
      throw toBudgetAttachmentApiException(error);
    }
  }

  @Post('budget-adjustment-requests/attachments')
  @RequireRoles('MANAGER')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'budgetAdjustmentRequestAttachmentDeclare',
    summary: 'Declare a document to attach to a budget transfer request',
  })
  @ApiSuccessResponse(BudgetAttachmentResponseDto, {
    status: HttpStatus.CREATED,
    message: 'BUDGET_ATTACHMENT.DECLARED',
    description: 'Upload instructions for the document of an ASK transfer request.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only the head of a department declares files for an ASK request (BUDGET.NOT_YOUR_COST_CENTER).',
      examples: [FORBIDDEN_EXAMPLE, EXAMPLES.NOT_YOUR_COST_CENTER],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'Finance setup is incomplete (FINANCE.SETUP_INCOMPLETE), or the limit has been reached (BUDGET_ATTACHMENT.LIMIT_REACHED).',
      examples: [EXAMPLES.FINANCE_SETUP_INCOMPLETE, ATTACHMENT_EXAMPLES.LIMIT_REACHED],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The file name or type is invalid, or the file is too large.',
      examples: [
        VALIDATION_EXAMPLE,
        ATTACHMENT_EXAMPLES.FILE_INVALID_NAME,
        ATTACHMENT_EXAMPLES.TYPE_NOT_ALLOWED,
        ATTACHMENT_EXAMPLES.TOO_LARGE,
      ],
    },
  )
  async declareAdjustmentRequestAttachment(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Body() body: CreateBudgetAttachmentDto,
  ) {
    try {
      const result = await this.declaration.declareAdjustmentRequest(actor, body);
      return {
        attachment: result.attachment,
        upload: result.upload,
      };
    } catch (error) {
      throw toBudgetAttachmentApiException(error);
    }
  }

  @Post('budget-review-explanations/attachments')
  @RequireRoles('MANAGER')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'budgetReviewExplanationAttachmentDeclare',
    summary: 'Declare a document to attach to a quarterly review explanation',
  })
  @ApiSuccessResponse(BudgetAttachmentResponseDto, {
    status: HttpStatus.CREATED,
    message: 'BUDGET_ATTACHMENT.DECLARED',
    description: 'Upload instructions for the document of a quarterly review explanation.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description:
        'Only the head of a department declares files for a quarterly review explanation (BUDGET.NOT_YOUR_COST_CENTER).',
      examples: [FORBIDDEN_EXAMPLE, EXAMPLES.NOT_YOUR_COST_CENTER],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'Finance setup is incomplete (FINANCE.SETUP_INCOMPLETE), or the limit has been reached (BUDGET_ATTACHMENT.LIMIT_REACHED).',
      examples: [EXAMPLES.FINANCE_SETUP_INCOMPLETE, ATTACHMENT_EXAMPLES.LIMIT_REACHED],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The file name or type is invalid, or the file is too large.',
      examples: [
        VALIDATION_EXAMPLE,
        ATTACHMENT_EXAMPLES.FILE_INVALID_NAME,
        ATTACHMENT_EXAMPLES.TYPE_NOT_ALLOWED,
        ATTACHMENT_EXAMPLES.TOO_LARGE,
      ],
    },
  )
  async declareReviewExplanationAttachment(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Body() body: CreateBudgetAttachmentDto,
  ) {
    try {
      const result = await this.declaration.declareReviewExplanation(actor, body);
      return {
        attachment: result.attachment,
        upload: result.upload,
      };
    } catch (error) {
      throw toBudgetAttachmentApiException(error);
    }
  }

  @Post('budget-attachments/:id/complete')
  @RequireRolesOrGrants(['MANAGER', 'FINANCE'], ['MANAGER'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'budgetAttachmentComplete',
    summary: 'Complete the upload of a budget document',
  })
  @ApiSuccessResponse(BudgetAttachmentCompletedResponseDto, {
    status: HttpStatus.OK,
    message: 'BUDGET_ATTACHMENT.COMPLETED',
    description: 'The document upload is complete.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description:
        'You do not hold the required role for this attachment, or you no longer answer for a unit that may propose (BUDGET.NOT_YOUR_COST_CENTER).',
      examples: [FORBIDDEN_EXAMPLE, EXAMPLES.NOT_YOUR_COST_CENTER],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The document is not found or not owned by the caller (BUDGET_ATTACHMENT.NOT_FOUND).',
      examples: [ATTACHMENT_EXAMPLES.NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'The upload is still pending, expired, not awaiting upload, the version is not editable, or the department has no Cost Center in use yet (FINANCE.SETUP_INCOMPLETE).',
      examples: [
        EXAMPLES.VERSION_NOT_EDITABLE,
        EXAMPLES.CYCLE_LOCKED,
        EXAMPLES.FINANCE_SETUP_INCOMPLETE,
        ATTACHMENT_EXAMPLES.LIMIT_REACHED,
        ATTACHMENT_EXAMPLES.NOT_AWAITING_UPLOAD,
        ATTACHMENT_EXAMPLES.UPLOAD_PENDING,
        ATTACHMENT_EXAMPLES.UPLOAD_EXPIRED,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The uploaded file does not match what was declared (BUDGET_ATTACHMENT.UPLOAD_MISMATCH), or the fiscal year has ended.',
      examples: [
        VALIDATION_EXAMPLE,
        ATTACHMENT_EXAMPLES.UPLOAD_MISMATCH,
        EXAMPLES.YEAR_ENDED,
        EXAMPLES.CYCLE_YEAR_PAST,
      ],
    },
  )
  async completeAttachment(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Param() params: IdParamDto) {
    try {
      return { attachment: await this.completion.complete(actor, params.id) };
    } catch (error) {
      throw toBudgetAttachmentApiException(error);
    }
  }

  @Post('budget-versions/:id/attachments/:attachmentId/removal')
  @RequireRoles('FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'budgetVersionAttachmentRemove',
    summary: 'Remove a document from a version',
  })
  @ApiSuccessResponse(BudgetAttachmentCompletedResponseDto, {
    status: HttpStatus.OK,
    message: 'BUDGET_ATTACHMENT.REMOVED',
    description: 'The document has been removed.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only Finance removes documents from a version.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The document or version is not found (BUDGET_ATTACHMENT.NOT_FOUND, BUDGET.VERSION_NOT_FOUND).',
      examples: [ATTACHMENT_EXAMPLES.NOT_FOUND, EXAMPLES.VERSION_NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'The version is not editable (BUDGET.VERSION_NOT_EDITABLE), or the document was already removed (BUDGET_ATTACHMENT.ALREADY_REMOVED).',
      examples: [EXAMPLES.VERSION_NOT_EDITABLE, ATTACHMENT_EXAMPLES.ALREADY_REMOVED],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The fiscal year has ended (BUDGET.YEAR_ENDED).',
      examples: [VALIDATION_EXAMPLE, EXAMPLES.YEAR_ENDED],
    },
  )
  async removeVersionAttachment(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: VersionAttachmentParamDto,
  ) {
    try {
      const attachment = await this.removal.remove(actor, params.id, params.attachmentId);
      return {
        attachment,
      };
    } catch (error) {
      throw toBudgetAttachmentApiException(error);
    }
  }

  @Post('budget-attachments/:id/discard')
  @AuthenticatedOnly()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'budgetAttachmentDiscard',
    summary: 'Discard an unattached upload',
  })
  @ApiSuccessResponse(BudgetAttachmentCompletedResponseDto, {
    status: HttpStatus.OK,
    message: 'BUDGET_ATTACHMENT.DISCARDED',
    description: 'The unattached upload has been discarded.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The document is not found or not owned by the caller (BUDGET_ATTACHMENT.NOT_FOUND).',
      examples: [ATTACHMENT_EXAMPLES.NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description: 'The document is not discardable (BUDGET_ATTACHMENT.NOT_DISCARDABLE).',
      examples: [ATTACHMENT_EXAMPLES.NOT_DISCARDABLE],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'Invalid input parameters.',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async discardAttachment(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Param() params: IdParamDto) {
    try {
      const attachment = await this.discardService.discard(actor, params.id);
      return {
        attachment,
      };
    } catch (error) {
      throw toBudgetAttachmentApiException(error);
    }
  }
}
