import { Body, Controller, Get, HttpStatus, Post, Query } from '@nestjs/common';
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
  RoleRightGrantDto,
  RoleRightGrantedResponseDto,
  RoleRightListedResponseDto,
  RoleRightListQueryDto,
} from './role-right.dto';
import { RoleRightGrantService } from './role-right-grant.service';
import { RoleRightQueryService } from './role-right-query.service';
import { ROLE_RIGHT_ERROR_EXAMPLES as EXAMPLES, toRoleRightApiException } from './role-right.http-errors';

@ApiTags('role-rights')
@Controller({ version: '1' })
export class RoleRightController {
  constructor(
    private readonly grants: RoleRightGrantService,
    private readonly queries: RoleRightQueryService,
  ) {}

  @Post('role-rights')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'roleRightGrant', summary: 'Grant a role right to a spending approver' })
  @ApiSuccessResponse(RoleRightGrantedResponseDto, {
    status: HttpStatus.CREATED,
    message: 'ROLE_RIGHT.GRANTED',
    description: 'The recorded role right and its evidence owner.',
  })
  @ApiErrorResponses(
    UNAUTHENTICATED_RESPONSE,
    GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'The caller is outside the IT responsibility of the selected source (AUTHORIZATION.FORBIDDEN).',
      examples: [FORBIDDEN_EXAMPLE],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The source or beneficiary does not exist.',
      examples: [EXAMPLES.SOURCE_NOT_FOUND, EXAMPLES.BENEFICIARY_NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description: 'The source cannot supply the right, or the beneficiary already holds the plan or identifier.',
      examples: [
        EXAMPLES.SOURCE_NOT_POOL,
        EXAMPLES.NEXT_PERIOD_RECORDED,
        EXAMPLES.NO_FREE_SEAT,
        EXAMPLES.ALREADY_HELD,
        EXAMPLES.IDENTIFIER_IN_USE,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'Invalid input (VALIDATION_ERROR), beneficiary, account, evidence, or missing expected end date.',
      examples: [
        EXAMPLES.PAST_EXPECTED_END,
        EXAMPLES.NOT_SPENDING_APPROVER,
        EXAMPLES.BENEFICIARY_NOT_ELIGIBLE,
        EXAMPLES.PERSONAL_ACCOUNT,
        EXAMPLES.EVIDENCE_INVALID,
        EXAMPLES.EXPECTED_END_REQUIRED,
      ],
    },
  )
  async grant(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: RoleRightGrantDto) {
    try {
      return await this.grants.grant(actor, body);
    } catch (error) {
      throw toRoleRightApiException(error);
    }
  }

  @Get('role-rights')
  @RequireRoles('IT_ADMIN', 'SUPER_ADMIN')
  @ApiOperation({ operationId: 'roleRightList', summary: 'List open role rights' })
  @ApiSuccessResponse(RoleRightListedResponseDto, {
    message: 'ROLE_RIGHT.LISTED',
    description: 'A page of open role-right chains in the caller’s scope, newest grants first.',
  })
  @ApiErrorResponses(
    UNAUTHENTICATED_RESPONSE,
    GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'The caller is neither an IT Admin nor the Super Admin (AUTHORIZATION.FORBIDDEN).',
      examples: [FORBIDDEN_EXAMPLE],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'Invalid pagination parameters (VALIDATION_ERROR).',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async list(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Query() query: RoleRightListQueryDto) {
    try {
      return await this.queries.list(actor, query);
    } catch (error) {
      throw toRoleRightApiException(error);
    }
  }
}
