import { Controller, Get, HttpStatus, Param, StreamableFile } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { RawResponse } from '../../../infrastructure/http/decorators/raw-response.decorator';
import { attachmentDisposition } from '../../../infrastructure/object-storage/content-disposition';
import { RequireRoles } from '../../../infrastructure/security/decorators/access.decorators';
import { IdParamDto } from '../budget/budget.dto';
import { BUDGET_ERROR_EXAMPLES } from '../budget/budget.http-errors';
import { BUDGET_FORM_XLSX_CONTENT_TYPE } from './budget-forms.dto';
import { FORM_TOO_MANY_LINES_EXAMPLE, toBudgetFormsApiException } from './budget-forms.http-errors';
import { VersionFormTemplateService } from './version-form-template.service';

@ApiTags('budget-versions')
@Controller({ version: '1' })
export class BudgetFormsController {
  constructor(private readonly templates: VersionFormTemplateService) {}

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
    content: { [BUDGET_FORM_XLSX_CONTENT_TYPE]: { schema: { type: 'string', format: 'binary' } } },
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
      const file = await this.templates.forVersion(params.id);
      return new StreamableFile(file.bytes, {
        type: BUDGET_FORM_XLSX_CONTENT_TYPE,
        disposition: attachmentDisposition(file.fileName),
      });
    } catch (error) {
      throw toBudgetFormsApiException(error);
    }
  }
}
