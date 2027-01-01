import { Body, Controller, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../../infrastructure/http/decorators/api-success-response.decorator';
import { RequireRoles } from '../../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { ORGANIZATION_ERROR_EXAMPLES } from '../../organization.http-errors';
import { EmployeeIdParamDto, MaintainedEmployeeResponseDto } from '../employee.dto';
import { EMPLOYEE_ERROR_EXAMPLES, toEmployeeApiException } from '../employee.http-errors';
import { CorrectHireDateBodyDto } from './hire-date-correction.dto';
import { HireDateCorrectionService } from './hire-date-correction.service';

/**
 * Dedicated route for correcting a past hire date with an explicit reason (SPEC S12, `D31-30`).
 * `PATCH /employees/:id` keeps `HIRE_DATE_LOCKED` for past hire dates.
 */
@ApiTags('employees')
@Controller({ path: 'employees', version: '1' })
@RequireRoles('SUPER_ADMIN')
export class HireDateCorrectionController {
  constructor(private readonly corrections: HireDateCorrectionService) {}

  @Post(':id/hire-date-corrections')
  @ApiOperation({
    operationId: 'employeeHireDateCorrect',
    summary: 'Correct a past hire date of an employee with a recorded reason',
  })
  @ApiSuccessResponse(MaintainedEmployeeResponseDto, {
    status: HttpStatus.CREATED,
    message: 'EMPLOYEE.HIRE_DATE_CORRECTED',
    description:
      'The past hire date was corrected; the Audit Trail records the before/after dates and reason, and profile-updated notices are sent. Placement history, costs and rights are not recalculated.',
  })
  @ApiErrorResponses(
    UNAUTHENTICATED_RESPONSE,
    {
      status: HttpStatus.FORBIDDEN,
      description:
        'Only the Super Admin corrects a past hire date, and never on their own record (EMPLOYEE.SELF_CHANGE_FORBIDDEN: use the controlled CLI procedure).',
      examples: [FORBIDDEN_EXAMPLE, EMPLOYEE_ERROR_EXAMPLES.EMPLOYEE_SELF_CHANGE_FORBIDDEN],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The employee does not exist (EMPLOYEE.NOT_FOUND).',
      examples: [ORGANIZATION_ERROR_EXAMPLES.EMPLOYEE_NOT_FOUND],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The body is malformed or missing a non-blank reason (VALIDATION_ERROR), the new hire date equals the current one (EMPLOYEE.UPDATE_EMPTY), or the date violates a rule (EMPLOYEE.ROW_INVALID on hireDate: HIRE_DATE_NOT_PASSED, HIRE_DATE_IN_FUTURE, HIRE_DATE_AFTER_PLACEMENT, CONTRACT_END_BEFORE_HIRE).',
      examples: [
        VALIDATION_EXAMPLE,
        EMPLOYEE_ERROR_EXAMPLES.EMPLOYEE_HIRE_DATE_ROW_INVALID,
        EMPLOYEE_ERROR_EXAMPLES.EMPLOYEE_UPDATE_EMPTY,
      ],
    },
    GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  )
  async correct(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: EmployeeIdParamDto,
    @Body() body: CorrectHireDateBodyDto,
  ) {
    try {
      return await this.corrections.correct(actor, params.id, body);
    } catch (error) {
      throw toEmployeeApiException(error);
    }
  }
}
