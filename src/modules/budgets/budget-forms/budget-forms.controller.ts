import { Body, Controller, Get, HttpStatus, Param, Post, StreamableFile } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../infrastructure/http/decorators/api-success-response.decorator';
import { RawResponse } from '../../../infrastructure/http/decorators/raw-response.decorator';
import { attachmentDisposition } from '../../../infrastructure/object-storage/content-disposition';
import { RequireRoles } from '../../../infrastructure/security/decorators/access.decorators';
import { IdParamDto } from '../budget/budget.dto';
import { BUDGET_ERROR_EXAMPLES } from '../budget/budget.http-errors';
import { CycleYearParamDto } from '../cycle/cycle.dto';
import {
  BUDGET_FORM_XLSX_CONTENT_TYPE,
  CeilingDocumentCheckResponseDto,
  VersionFormCheckBodyDto,
  VersionFormCheckResponseDto,
} from './budget-forms.dto';
import { FORM_TOO_MANY_LINES_EXAMPLE, toBudgetFormsApiException } from './budget-forms.http-errors';
import { CeilingFormService } from './ceiling-form.service';
import { VersionFormTemplateService } from './version-form-template.service';
import { VersionFormService } from './version-form.service';

const CYCLE_FORM_AUTH = [
  UNAUTHENTICATED_RESPONSE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  {
    status: HttpStatus.FORBIDDEN,
    description: 'Only Finance works on budget cycle forms.',
    examples: [FORBIDDEN_EXAMPLE],
  },
  {
    status: HttpStatus.NOT_FOUND,
    description: 'The budget cycle does not exist.',
    examples: [BUDGET_ERROR_EXAMPLES.CYCLE_NOT_FOUND],
  },
] as const;
const WORKBOOK_CONTENT = { [BUDGET_FORM_XLSX_CONTENT_TYPE]: { schema: { type: 'string', format: 'binary' } } };

function download(file: { bytes: Buffer; fileName: string }): StreamableFile {
  return new StreamableFile(file.bytes, {
    type: BUDGET_FORM_XLSX_CONTENT_TYPE,
    disposition: attachmentDisposition(file.fileName),
  });
}

@ApiTags('budget-versions')
@Controller({ version: '1' })
export class BudgetFormsController {
  constructor(
    private readonly templates: VersionFormTemplateService,
    private readonly forms: VersionFormService,
    private readonly ceilings: CeilingFormService,
  ) {}

  @Get('budget-versions/:id/form-template')
  @RequireRoles('FINANCE')
  @RawResponse()
  @ApiOperation({
    operationId: 'budgetVersionFormTemplate',
    summary: 'Download the BM-12 template for a budget version',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The BM-12 workbook for this version.',
    content: WORKBOOK_CONTENT,
  })
  @ApiErrorResponses(
    UNAUTHENTICATED_RESPONSE,
    GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
    { status: HttpStatus.FORBIDDEN, description: 'Only Finance downloads BM-12.', examples: [FORBIDDEN_EXAMPLE] },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The version or its Cost Center does not exist.',
      examples: [BUDGET_ERROR_EXAMPLES.VERSION_NOT_FOUND, BUDGET_ERROR_EXAMPLES.COST_CENTER_NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description: 'The version cannot be edited or has more than 200 BM-12 lines.',
      examples: [BUDGET_ERROR_EXAMPLES.VERSION_NOT_EDITABLE, FORM_TOO_MANY_LINES_EXAMPLE],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The identifier is invalid.',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async versionTemplate(@Param() params: IdParamDto): Promise<StreamableFile> {
    try {
      return download(await this.templates.forVersion(params.id));
    } catch (error) {
      throw toBudgetFormsApiException(error);
    }
  }

  @Post('budget-versions/:id/form-check')
  @RequireRoles('FINANCE')
  @ApiOperation({ operationId: 'budgetVersionFormCheck', summary: 'Check BM-12 before submitting a budget version' })
  @ApiSuccessResponse(VersionFormCheckResponseDto, {
    message: 'BUDGET_VERSION.FORM_CHECKED',
    description:
      'Problems, warnings and the sum of the final amounts. This check does not save the workbook or change the budget.',
  })
  @ApiErrorResponses(
    UNAUTHENTICATED_RESPONSE,
    GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
    { status: HttpStatus.FORBIDDEN, description: 'Only Finance checks BM-12.', examples: [FORBIDDEN_EXAMPLE] },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The version or Cost Center does not exist.',
      examples: [BUDGET_ERROR_EXAMPLES.VERSION_NOT_FOUND, BUDGET_ERROR_EXAMPLES.COST_CENTER_NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description: 'The version cannot be edited.',
      examples: [BUDGET_ERROR_EXAMPLES.VERSION_NOT_EDITABLE],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The request or selected BM-12 attachment is invalid.',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async formCheck(@Param() params: IdParamDto, @Body() body: VersionFormCheckBodyDto) {
    try {
      return await this.forms.preview(params.id, body.formAttachmentId);
    } catch (error) {
      throw toBudgetFormsApiException(error);
    }
  }

  @Get('budget-cycles/:year/form-template')
  @RequireRoles('FINANCE')
  @RawResponse()
  @ApiOperation({ operationId: 'budgetCycleFormTemplate', summary: 'Download BM-12 for the whole budget cycle' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The cycle workbook, with a sheet per editable department and a shared reserve sheet.',
    content: WORKBOOK_CONTENT,
  })
  @ApiErrorResponses(
    ...CYCLE_FORM_AUTH,
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The budget cycle or its Cost Centers could not be found.',
      examples: [BUDGET_ERROR_EXAMPLES.CYCLE_NOT_FOUND, BUDGET_ERROR_EXAMPLES.COST_CENTER_NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description: 'A department has too many lines or the whole workbook is too large.',
      examples: [FORM_TOO_MANY_LINES_EXAMPLE, BUDGET_ERROR_EXAMPLES.CYCLE_FORM_TOO_LARGE],
    },
    { status: HttpStatus.UNPROCESSABLE_ENTITY, description: 'The year is invalid.', examples: [VALIDATION_EXAMPLE] },
  )
  async cycleTemplate(@Param() params: CycleYearParamDto) {
    try {
      return download(await this.templates.forCycle(params.year));
    } catch (error) {
      throw toBudgetFormsApiException(error);
    }
  }

  @Get('budget-cycles/:year/ceiling-template')
  @RequireRoles('FINANCE')
  @RawResponse()
  @ApiOperation({ operationId: 'budgetCycleCeilingTemplate', summary: 'Download the BM-13 ceiling template' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The BM-13 workbook with its year filled in.',
    content: WORKBOOK_CONTENT,
  })
  @ApiErrorResponses(...CYCLE_FORM_AUTH, {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'The year is invalid.',
    examples: [VALIDATION_EXAMPLE],
  })
  async ceilingTemplate(@Param() params: CycleYearParamDto) {
    try {
      return download(await this.ceilings.template(params.year));
    } catch (error) {
      throw toBudgetFormsApiException(error);
    }
  }

  @Post('budget-cycles/:year/ceiling-document-check')
  @RequireRoles('FINANCE')
  @ApiOperation({
    operationId: 'budgetCycleCeilingDocumentCheck',
    summary: 'Read and save the attached BM-13 ceiling check',
  })
  @ApiSuccessResponse(CeilingDocumentCheckResponseDto, {
    message: 'BUDGET_CYCLE.CEILING_DOCUMENT_CHECKED',
    description: 'The saved check of the attached BM-13 workbook.',
  })
  @ApiErrorResponses(
    ...CYCLE_FORM_AUTH,
    {
      status: HttpStatus.CONFLICT,
      description: 'The cycle has no attached BM-13 workbook.',
      examples: [BUDGET_ERROR_EXAMPLES.CYCLE_CEILING_DOCUMENT_MISSING],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The year is invalid or has ended.',
      examples: [VALIDATION_EXAMPLE, BUDGET_ERROR_EXAMPLES.CYCLE_YEAR_PAST],
    },
  )
  async checkCeiling(@Param() params: CycleYearParamDto) {
    try {
      return await this.ceilings.check(params.year);
    } catch (error) {
      throw toBudgetFormsApiException(error);
    }
  }
}
