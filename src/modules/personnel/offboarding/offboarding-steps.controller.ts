import { Body, Controller, HttpStatus, Param, Post } from '@nestjs/common';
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
  OffboardingDetailResponseDto,
  OffboardingIdParamDto,
  OffboardingRevocationsOpenedResponseDto,
  OpenRevocationsBodyDto,
  RecordAccountLockBodyDto,
} from './offboarding.dto';
import { OFFBOARDING_ERROR_EXAMPLES, toOffboardingApiException } from './offboarding.http-errors';
import { OffboardingLeftService } from './offboarding-left.service';
import { OffboardingRevocationService } from './offboarding-revocation.service';
import { OffboardingDetailService } from './detail/offboarding-detail.service';

const E = OFFBOARDING_ERROR_EXAMPLES;
const FORBIDDEN = {
  status: HttpStatus.FORBIDDEN,
  description:
    'Only an acting IT Admin of the department (usable in-charge or appointed substitute, never the leaver) may handle this offboarding case (AUTHORIZATION.FORBIDDEN, OFFBOARDING_CASE.NOT_IN_CHARGE).',
  examples: [FORBIDDEN_EXAMPLE, E.NOT_IN_CHARGE],
} as const;
const COMMON = [UNAUTHENTICATED_RESPONSE, FORBIDDEN, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;
const NOT_FOUND = {
  status: HttpStatus.NOT_FOUND,
  description:
    'The offboarding case does not exist, or an IT Admin reads one of a department they are not in charge of (OFFBOARDING_CASE.NOT_FOUND).',
  examples: [E.NOT_FOUND],
} as const;
const CONCURRENT = 'the person or the case was changed meanwhile (CONCURRENT_CHANGE)';
const LOCK_REFUSALS = [E.ACCOUNT_LOCK_NOT_RECORDED, E.ALREADY_RECORDED] as const;

/**
 * The technical steps that follow the departure of a person, which are the IT Admin's (`QĐ-87a`): the block of the company account (item 1a of `BM-08`) and the
 * revocations of the rights; the lock of the mailbox for good (item 1b) is in `departure-closure/`, and the case closes by itself (`QĐ-110e`). The role is judged again by the service, so this guard is only the outer
 * layer. The events of the departure (the record, the last working day, the cancellation, the departure) are the Super Admin's and are
 * in `OffboardingController`. Nothing is revoked by itself.
 */
@ApiTags('offboarding-cases')
@Controller({ path: 'offboarding-cases', version: '1' })
export class OffboardingStepsController {
  constructor(
    private readonly left: OffboardingLeftService,
    private readonly revocations: OffboardingRevocationService,
    private readonly detail: OffboardingDetailService,
  ) {}

  @Post(':id/account-lock')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({
    operationId: 'offboardingCaseRecordAccountLock',
    summary: 'Record the block of the company account (item 1a)',
  })
  @ApiSuccessResponse(OffboardingDetailResponseDto, {
    message: 'OFFBOARDING_CASE.ACCOUNT_LOCK_RECORDED',
    description:
      'Item (1a) of BM-08, written once: who blocked the company account of the person outside the system (reset the password of the mailbox and sign out every session), when, and what was done. The mailbox is not locked here: locking it for good is the later item (1b). The system itself refuses the sign-in from the block moment; this records that the account at the company is blocked too. The revocations of the rights need it first or with them.',
  })
  @ApiErrorResponses(
    ...COMMON,
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description:
        'The person has not started working in a department yet (EMPLOYEE.NOT_STARTED), is not blocked yet (OFFBOARDING_CASE.CASE_NOT_BLOCKED: the last working day has not passed and they have not left), or the lock was recorded already (ALREADY_RECORDED).',
      examples: [E.EMPLOYEE_NOT_STARTED, E.CASE_NOT_BLOCKED, E.ALREADY_RECORDED],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The body is invalid, or the account lock proof files are missing or invalid.',
      examples: [VALIDATION_EXAMPLE, E.ACCOUNT_LOCK_FILES_REQUIRED, E.LOCK_FILES_INVALID],
    },
  )
  async recordAccountLock(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: OffboardingIdParamDto,
    @Body() body: RecordAccountLockBodyDto,
  ) {
    try {
      return await this.detail.detailOf(await this.left.recordAccountLock(actor, params.id, body), 'MINIMAL');
    } catch (error) {
      throw toOffboardingApiException(error);
    }
  }

  @Post(':id/revocations')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'offboardingCaseOpenRevocations', summary: 'Take the rights of the person away' })
  @ApiSuccessResponse(OffboardingRevocationsOpenedResponseDto, {
    message: 'OFFBOARDING_CASE.REVOCATIONS_OPENED',
    description:
      'A task of the queue was made for each chosen right, after the lock of the company account is recorded or together with it, with the standard reason of a departure and the note the IT Admin adds. If none is named, only revocable seats with no recorded end are selected. Naming a seat with a recorded end selects the sole open seat in its subscription renewal chain, when one is available. A seat that already has an open revocation task gets the departure reason added to that task.',
  })
  @ApiErrorResponses(
    ...COMMON,
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description: `The person has not started working in a department yet (EMPLOYEE.NOT_STARTED), is not blocked yet (OFFBOARDING_CASE.CASE_NOT_BLOCKED) or the case is closed (CASE_CLOSED), the lock of the company account is not recorded (ACCOUNT_LOCK_NOT_RECORDED) or was recorded already (ALREADY_RECORDED), a seat named has no revocation (REVOCATION_NOT_SUPPORTED, with details.problem SOURCE_REQUIRED, ASSIGNMENT_IS_SERVICE_ACCOUNT or TYPE_NOT_SUPPORTED, and details.provisioningType when it is the kind of the seat), there is nothing left to take away or all selected seats already carry the reason of this departure (NOTHING_TO_REVOKE), or ${CONCURRENT}.`,
      examples: [
        E.EMPLOYEE_NOT_STARTED,
        E.CASE_NOT_BLOCKED,
        E.CASE_CLOSED,
        ...LOCK_REFUSALS,
        E.REVOCATION_NOT_SUPPORTED,
        E.NOTHING_TO_REVOKE,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The body is invalid, a seat is unavailable, or the account lock proof files are missing or invalid.',
      examples: [
        VALIDATION_EXAMPLE,
        E.ASSIGNMENT_NOT_AVAILABLE,
        E.REVOCATIONS_ACCOUNT_LOCK_FILES_REQUIRED,
        E.LOCK_FILES_INVALID,
      ],
    },
  )
  async openRevocations(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: OffboardingIdParamDto,
    @Body() body: OpenRevocationsBodyDto,
  ) {
    try {
      const opened = await this.revocations.openRevocations(actor, params.id, body);
      const detail = await this.detail.detailOf(opened.record, 'MINIMAL');

      return { ...detail, revocations: { created: opened.created, reasonAdded: opened.reasonAdded } };
    } catch (error) {
      throw toOffboardingApiException(error);
    }
  }
}
