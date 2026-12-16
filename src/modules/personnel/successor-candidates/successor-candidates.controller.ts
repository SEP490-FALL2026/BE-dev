import { Controller, Get, HttpStatus, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../infrastructure/http/decorators/api-success-response.decorator';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { toUnavailableApiException } from '../../../infrastructure/http/errors/service-unavailable';
import { RequireRoles } from '../../../infrastructure/security/decorators/access.decorators';
import {
  SuccessorCandidatesParamDto,
  SuccessorCandidatesQueryDto,
  SuccessorCandidatesResponseDto,
} from './successor-candidates.dto';
import { SuccessorCandidatesService } from './successor-candidates.service';

const DEPARTMENT_NOT_FOUND = { code: 'DEPARTMENT.NOT_FOUND', message: 'Department not found.' };

@ApiTags('departments')
@Controller({ path: 'departments/:id/successor-candidates', version: '1' })
@RequireRoles('SUPER_ADMIN')
export class SuccessorCandidatesController {
  constructor(private readonly candidates: SuccessorCandidatesService) {}

  @Get()
  @ApiOperation({
    operationId: 'departmentSuccessorCandidatesList',
    summary: 'List eligible department head successors',
  })
  @ApiSuccessResponse(SuccessorCandidatesResponseDto, {
    message: 'DEPARTMENT.SUCCESSOR_CANDIDATES_LISTED',
    description:
      'Whether the employee leaving the department needs a successor on the requested date, with all eligible candidates in employee code order. A write rechecks eligibility.',
  })
  @ApiErrorResponses(
    UNAUTHENTICATED_RESPONSE,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only the Super Admin can list candidates.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    { status: HttpStatus.NOT_FOUND, description: 'The department does not exist.', examples: [DEPARTMENT_NOT_FOUND] },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'An identifier or the date is missing or invalid.',
      examples: [VALIDATION_EXAMPLE],
    },
    GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  )
  async list(@Param() params: SuccessorCandidatesParamDto, @Query() query: SuccessorCandidatesQueryDto) {
    try {
      const result = await this.candidates.list(params.id, query.leavingEmployeeId, query.on);
      if (result === null) throw new ApiException(HttpStatus.NOT_FOUND, DEPARTMENT_NOT_FOUND);
      return result;
    } catch (error) {
      throw toUnavailableApiException(error) ?? error;
    }
  }
}
