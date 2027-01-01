import { HttpStatus } from '@nestjs/common';
import { EvidenceFileRequiredError } from '../../../core/evidence/evidence.errors';
import { toEvidenceApiException } from '../../../infrastructure/http/errors/evidence-errors';
import { FORBIDDEN_ERROR } from '../../../infrastructure/http/errors/access-errors';
import { ApiException, type ApiErrorBody } from '../../../infrastructure/http/errors/api.exception';
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { LicenseLotReservedForRequestError } from '../../catalog/public/catalog.errors';
import {
  RequestPartyIneligibleError,
  requestPartyRefusalBody,
} from '../../identity-access/public/request-party.errors';
import { EmployeeNotFoundError, EmployeeNotStartedError } from '../../organization/public/organization.errors';
import {
  AssignmentConflictError,
  AssignmentNotOpenError,
  GrantRequestRefusedError,
  ProvisioningAccountIdentifierRequiredError,
  ProvisioningAccountOfOtherEmployeeError,
  ProvisioningBeneficiaryDepartedError,
  ProvisioningBeneficiaryNotStartedError,
  ProvisioningContractEndedError,
  ProvisioningPersonalAccountError,
  ProvisioningPlanBoundToDeviceError,
  ProvisioningReasonRequiredError,
  ProvisioningResponsibleInvalidError,
  ProvisioningResponsibleNotInDepartmentError,
  ProvisioningSubscriptionError,
  ProvisioningSwitchSameSubscriptionError,
  ProvisioningSwitchSourceBusyError,
  ProvisioningSwitchSourceChangedError,
  ProvisioningTaskAlreadyManualError,
  ProvisioningTaskNotBeforeError,
  ProvisioningTaskNotFoundError,
  ProvisioningTaskNotManualError,
  ProvisioningTaskStateError,
  ProvisioningTypeNotSupportedError,
  RevocationCompletionError,
  RevocationRefusedError,
  SeatApplicationRetiredError,
  SeatQuantityUnknownError,
  SeatSubscriptionDraftError,
  SeatTargetNotFoundError,
  LicenseKeyNotFoundError,
} from '../public/licensing.errors';
import type { K1ChecklistExpectation } from '../public/licensing.types';
import { toLicensingApiException } from '../licensing.http-errors';
import {
  PurchaseNotAllowedError,
  WorkspaceChoiceRequiredError,
  PurchaseNotApplicableError,
  PurchaseReasonRequiredError,
} from '../shared-pool/shared-pool.errors';
import { LicenseKeyStateError } from '../license-key/license-key.errors';
import {
  GrantBatchItemError,
  ProvisioningItAdminRequiredError,
  ProvisioningCompletionRouteMismatchError,
  ProvisioningEvidenceFileInvalidError,
  ProvisioningEvidenceFileNotFoundError,
  ProvisioningK1ChecklistError,
  ProvisioningKeyError,
  ProvisioningNotInChargeError,
} from './provisioning.errors';

const refuse = (status: HttpStatus, code: string, message: string, details?: Record<string, unknown>): ApiException =>
  new ApiException(status, { code, message, ...(details ? { details } : {}) });

const UNPROCESSABLE = HttpStatus.UNPROCESSABLE_ENTITY;
const CONFLICT = HttpStatus.CONFLICT;

/**
 * Maps the errors of the queue routes to their HTTP answers and leaves the rest (the assignment, the seat target and the
 * database) to the licensing mapper.
 */
export function toProvisioningApiException(error: unknown): unknown {
  if (error instanceof GrantBatchItemError) {
    const mapped = toProvisioningApiException(error.cause);
    if (mapped instanceof ApiException) {
      const body = mapped.getResponse() as ApiErrorBody;
      return refuse(mapped.getStatus(), body.code, body.message, {
        ...(body.details ?? {}),
        requestId: error.item.requestId,
        beneficiaryEmployeeId: error.item.beneficiaryEmployeeId,
      });
    }
    return mapped;
  }
  const evidence = toEvidenceApiException(error);
  if (evidence !== error) return evidence;
  if (error instanceof ApiException) return error;
  if (error instanceof ProvisioningCompletionRouteMismatchError) {
    return refuse(UNPROCESSABLE, 'PROVISIONING.COMPLETION_ROUTE_MISMATCH', error.message, { expected: error.expected });
  }
  if (error instanceof ProvisioningEvidenceFileNotFoundError)
    return refuse(HttpStatus.NOT_FOUND, 'PROVISIONING_TASK.EVIDENCE_FILE_NOT_FOUND', error.message);
  if (error instanceof ProvisioningEvidenceFileInvalidError) {
    return refuse(UNPROCESSABLE, 'PROVISIONING_TASK.EVIDENCE_FILE_INVALID', error.message, { problem: error.problem });
  }
  if (error instanceof ProvisioningSwitchSameSubscriptionError) {
    return refuse(CONFLICT, 'PROVISIONING.SWITCH_SAME_SUBSCRIPTION', error.message, {
      subscriptionId: error.subscriptionId,
      switchFromAssignmentId: error.switchFromAssignmentId,
      reason: error.reason,
    });
  }
  if (error instanceof ProvisioningSwitchSourceBusyError) {
    return refuse(CONFLICT, 'PROVISIONING.SWITCH_SOURCE_BUSY', error.message, {
      sourceAssignmentId: error.sourceAssignmentId,
      reason: error.reason,
      revocationTaskId: error.revocationTaskId,
    });
  }
  if (error instanceof ProvisioningSwitchSourceChangedError) {
    return refuse(CONFLICT, 'PROVISIONING.SWITCH_SOURCE_CHANGED', error.message, {
      sourceAssignmentId: error.sourceAssignmentId,
      reason: error.reason,
    });
  }

  if (error instanceof GrantRequestRefusedError) {
    if (error.reason === 'NOT_FOUND') return refuse(HttpStatus.NOT_FOUND, 'REQUEST.NOT_FOUND', error.message);
    if (error.reason === 'BENEFICIARY_REQUIRED') {
      return refuse(UNPROCESSABLE, 'PROVISIONING.BENEFICIARY_REQUIRED', error.message);
    }

    const code = {
      ENDED: 'PROVISIONING.REQUEST_ENDED',
      NOT_IN_CATALOG: 'PROVISIONING.REQUEST_NOT_IN_CATALOG',
      NOT_APPROVED: 'PROVISIONING.REQUEST_NOT_APPROVED',
      BOUNDARY_NOT_CHECKED: 'PROVISIONING.REQUEST_BOUNDARY_NOT_CHECKED',
    }[error.reason];

    return refuse(CONFLICT, code, error.message);
  }
  if (error instanceof EmployeeNotFoundError) return refuse(HttpStatus.NOT_FOUND, 'EMPLOYEE.NOT_FOUND', error.message);
  if (error instanceof EmployeeNotStartedError) return refuse(CONFLICT, 'EMPLOYEE.NOT_STARTED', error.message);
  if (error instanceof ProvisioningTypeNotSupportedError) {
    return refuse(CONFLICT, 'PROVISIONING.TYPE_NOT_SUPPORTED', error.message, {
      provisioningType: error.provisioningType,
    });
  }
  if (error instanceof ProvisioningSubscriptionError) {
    return refuse(UNPROCESSABLE, `PROVISIONING.SUBSCRIPTION_${error.problem}`, error.message);
  }
  if (error instanceof SeatQuantityUnknownError) {
    return refuse(UNPROCESSABLE, 'PROVISIONING.SUBSCRIPTION_QUANTITY_UNKNOWN', error.message);
  }
  if (error instanceof ProvisioningPersonalAccountError) {
    return refuse(UNPROCESSABLE, 'PROVISIONING.PERSONAL_ACCOUNT', error.message);
  }
  if (error instanceof ProvisioningAccountOfOtherEmployeeError) {
    return refuse(UNPROCESSABLE, 'PROVISIONING.ACCOUNT_OF_OTHER_EMPLOYEE', error.message, { email: error.email });
  }
  if (error instanceof ProvisioningAccountIdentifierRequiredError) {
    return refuse(UNPROCESSABLE, 'PROVISIONING.ACCOUNT_IDENTIFIER_REQUIRED', error.message);
  }
  if (error instanceof ProvisioningResponsibleInvalidError) {
    return refuse(UNPROCESSABLE, 'PROVISIONING.RESPONSIBLE_INVALID', error.message, { problem: error.problem });
  }
  // The person IT Admin names as responsible cannot be the spending approver: the same answer as every route that makes a Request (`D-S21`).
  if (error instanceof RequestPartyIneligibleError) {
    return new ApiException(UNPROCESSABLE, requestPartyRefusalBody(error));
  }
  if (error instanceof ProvisioningResponsibleNotInDepartmentError) {
    return refuse(CONFLICT, 'PROVISIONING.RESPONSIBLE_NOT_IN_DEPARTMENT', error.message);
  }
  if (error instanceof ProvisioningBeneficiaryDepartedError) {
    return refuse(CONFLICT, 'PROVISIONING.BENEFICIARY_DEPARTED', error.message, {
      requestId: error.requestId,
      cause: error.reason,
      nextStep: 'CANCEL_REQUEST',
    });
  }
  if (error instanceof ProvisioningContractEndedError) {
    return refuse(CONFLICT, 'PROVISIONING.CONTRACT_ENDED', error.message, {
      requestId: error.requestId,
      contractEndDate: error.contractEndDate,
    });
  }
  if (error instanceof ProvisioningBeneficiaryNotStartedError) {
    return refuse(CONFLICT, 'PROVISIONING.BENEFICIARY_NOT_STARTED', error.message, {
      requestId: error.requestId,
      startsOn: error.startsOn,
    });
  }
  if (error instanceof ProvisioningTaskNotFoundError) {
    return refuse(HttpStatus.NOT_FOUND, 'PROVISIONING_TASK.NOT_FOUND', error.message);
  }
  if (error instanceof ProvisioningTaskNotManualError) {
    return refuse(CONFLICT, 'PROVISIONING_TASK.NOT_MANUAL', error.message);
  }
  if (error instanceof ProvisioningTaskAlreadyManualError) {
    return refuse(CONFLICT, 'PROVISIONING_TASK.ALREADY_MANUAL', error.message);
  }
  if (error instanceof ProvisioningTaskNotBeforeError) {
    return refuse(CONFLICT, 'PROVISIONING_TASK.NOT_BEFORE', error.message, { notBefore: error.notBefore });
  }
  if (error instanceof ProvisioningTaskStateError) {
    return refuse(CONFLICT, `PROVISIONING_TASK.${error.problem}`, error.message);
  }
  if (error instanceof ProvisioningReasonRequiredError) {
    return refuse(UNPROCESSABLE, 'PROVISIONING_TASK.REASON_REQUIRED', error.message);
  }
  if (error instanceof RevocationCompletionError) {
    // A refused K1 checklist tells the variant the server worked out and the steps it expects of this task.
    return refuse(
      UNPROCESSABLE,
      `REVOCATION.${error.problem}`,
      error.message,
      error.expected ? { variant: error.expected.variant, codes: error.expected.codes } : undefined,
    );
  }
  if (error instanceof RevocationRefusedError) {
    if (error.problem === 'SOURCE_REQUIRED') return refuse(UNPROCESSABLE, 'REVOCATION.SOURCE_REQUIRED', error.message);

    return refuse(CONFLICT, `REVOCATION.${error.problem}`, error.message, {
      ...(error.provisioningType ? { provisioningType: error.provisioningType } : {}),
    });
  }
  if (error instanceof WorkspaceChoiceRequiredError) {
    return refuse(UNPROCESSABLE, 'PROVISIONING.WORKSPACE_CHOICE_REQUIRED', error.message, {
      workspaces: error.workspaces.map(({ workspaceId, name, subscriptionId, freeSeats }) => ({
        workspaceId,
        name,
        subscriptionId,
        freeSeats,
      })),
    });
  }
  if (error instanceof PurchaseNotApplicableError) {
    return refuse(UNPROCESSABLE, 'PROVISIONING.PURCHASE_NOT_APPLICABLE', error.message);
  }
  if (error instanceof PurchaseNotAllowedError) {
    return refuse(CONFLICT, 'PROVISIONING.PURCHASE_NOT_ALLOWED', error.message, {
      freeSeats: error.freeSeats,
      subscriptionIds: error.subscriptionIds,
    });
  }
  if (error instanceof PurchaseReasonRequiredError) {
    return refuse(UNPROCESSABLE, 'PROVISIONING.PURCHASE_REASON_REQUIRED', error.message);
  }
  if (error instanceof ProvisioningKeyError)
    return refuse(UNPROCESSABLE, `PROVISIONING.${error.problem}`, error.message);
  if (error instanceof ProvisioningK1ChecklistError) {
    // A refused checklist of a K1 grant tells the variant and the two steps the server expects; another kind of grant has none to tell.
    return refuse(
      UNPROCESSABLE,
      `PROVISIONING.${error.problem}`,
      error.message,
      error.expected ? { variant: error.expected.variant, codes: error.expected.codes } : undefined,
    );
  }
  if (error instanceof LicenseKeyNotFoundError)
    return refuse(HttpStatus.NOT_FOUND, 'LICENSE_KEY.NOT_FOUND', error.message);
  if (error instanceof LicenseKeyStateError) return refuse(CONFLICT, `LICENSE_KEY.${error.problem}`, error.message);
  // The same answer as the role guard of the route: the policy of the work refuses what the guard would have refused.
  if (error instanceof ProvisioningItAdminRequiredError) return new ApiException(HttpStatus.FORBIDDEN, FORBIDDEN_ERROR);
  if (error instanceof ProvisioningNotInChargeError) {
    return refuse(HttpStatus.FORBIDDEN, 'PROVISIONING.NOT_IN_CHARGE', error.message);
  }
  if (error instanceof ProvisioningPlanBoundToDeviceError) {
    return refuse(CONFLICT, 'PROVISIONING.PLAN_BOUND_TO_DEVICE', error.message);
  }
  if (error instanceof LicenseLotReservedForRequestError) {
    return refuse(CONFLICT, 'LICENSE_LOT.RESERVED_FOR_REQUEST', error.message, { lotId: error.lotId });
  }

  return toLicensingApiException(error);
}

const example = (error: Error) => errorExampleOf(toProvisioningApiException(error));

/** What a refused K1 checklist of a person who leaves tells the client: the variant and the six steps, the lock of the mailbox last. */
const K1_DEPARTURE_EXPECTED: K1ChecklistExpectation = {
  variant: 'DEPARTURE',
  codes: [
    'MAILBOX_PASSWORD_RESET',
    'SOFTWARE_FORGOT_PASSWORD',
    'SESSIONS_SIGNED_OUT',
    'RENEWAL_DISABLED',
    'EVIDENCE_RECORDED',
    'MAILBOX_LOCKED',
  ],
};

/** What a refused checklist of the grant of a K1 seat tells the client: the variant and the two steps, in their order. */
const K1_GRANT_EXPECTED: K1ChecklistExpectation = {
  variant: 'GRANT',
  codes: ['COMPANY_EMAIL_REGISTERED', 'NO_PERSONAL_DEVICE_MFA'],
};

/**
 * The answers above as OpenAPI examples, each produced by the mapper that gives it at runtime (OPENAPI-EXAMPLE.1). Since G5
 * binds the request gate of the module of requests, a grant reaches every check after the gate and its tasks exist, so the
 * task routes answer with the states of a real task.
 */
export const PROVISIONING_ERROR_EXAMPLES = {
  COMPLETION_ROUTE_MISMATCH: example(new ProvisioningCompletionRouteMismatchError('key-completion')),
  ASSIGNMENT_NOT_OPEN: example(new AssignmentNotOpenError()),
  LOT_RESERVED_FOR_REQUEST: example(new LicenseLotReservedForRequestError('<lot-id>')),
  EVIDENCE_FILE_NOT_FOUND: example(new ProvisioningEvidenceFileNotFoundError()),
  EVIDENCE_FILE_INVALID: example(new ProvisioningEvidenceFileInvalidError('PURPOSE_MISMATCH')),
  REQUEST_NOT_FOUND: example(new GrantRequestRefusedError('NOT_FOUND')),
  TASK_NOT_FOUND: example(new ProvisioningTaskNotFoundError()),
  COMPLETION_FILES_REQUIRED: example(new EvidenceFileRequiredError('evidenceDocumentIds', 'PROVISIONING_EVIDENCE', 3)),
  ACCESS_CUT_FILES_REQUIRED: example(new EvidenceFileRequiredError('evidenceDocumentIds', 'ACCESS_CUT_EVIDENCE', 3)),
  REASON_REQUIRED: example(new ProvisioningReasonRequiredError()),
  NOT_IN_CHARGE: example(new ProvisioningNotInChargeError()),
  NOT_CLAIMABLE: example(new ProvisioningTaskStateError('NOT_CLAIMABLE')),
  NOT_IN_PROGRESS: example(new ProvisioningTaskStateError('NOT_IN_PROGRESS')),
  NOT_MANUAL: example(new ProvisioningTaskNotManualError()),
  IS_REVOCATION: example(new ProvisioningTaskStateError('IS_REVOCATION')),
  NOT_REVOCATION: example(new ProvisioningTaskStateError('NOT_REVOCATION')),
  NOT_FAILED: example(new ProvisioningTaskStateError('NOT_FAILED')),
  WITHDRAWAL_PENDING: example(new ProvisioningTaskStateError('WITHDRAWAL_PENDING')),
  NO_WITHDRAWAL: example(new ProvisioningTaskStateError('NO_WITHDRAWAL')),
  NOT_TERMINATING: example(new ProvisioningTaskStateError('NOT_TERMINATING')),
  NOT_BEFORE: example(new ProvisioningTaskNotBeforeError('2026-11-08')),
  ALREADY_MANUAL: example(new ProvisioningTaskAlreadyManualError()),
  BENEFICIARY_DEPARTED: example(new ProvisioningBeneficiaryDepartedError('<request-id>')),
  COMPLETION_NOT_ALLOWED: example(new RevocationCompletionError('COMPLETION_NOT_ALLOWED')),
  PAID_THROUGH_REQUIRED: example(new RevocationCompletionError('PAID_THROUGH_REQUIRED')),
  ACCESS_STATE_REQUIRED: example(new RevocationCompletionError('ACCESS_STATE_REQUIRED')),
  ACCESS_STATE_INVALID: example(new RevocationCompletionError('ACCESS_STATE_INVALID')),
  WITHDRAWAL_REASON_REQUIRED: example(new RevocationCompletionError('WITHDRAWAL_REASON_REQUIRED')),
  KEY_DISPOSITION_REQUIRED: example(new RevocationCompletionError('KEY_DISPOSITION_REQUIRED')),
  K1_CHECKLIST_INCOMPLETE: example(new RevocationCompletionError('K1_CHECKLIST_INCOMPLETE', K1_DEPARTURE_EXPECTED)),
  K1_CHECKLIST_OUT_OF_ORDER: example(new RevocationCompletionError('K1_CHECKLIST_OUT_OF_ORDER', K1_DEPARTURE_EXPECTED)),
  GRANT_K1_CHECKLIST_INCOMPLETE: example(
    new ProvisioningK1ChecklistError('K1_CHECKLIST_INCOMPLETE', K1_GRANT_EXPECTED),
  ),
  GRANT_K1_CHECKLIST_OUT_OF_ORDER: example(
    new ProvisioningK1ChecklistError('K1_CHECKLIST_OUT_OF_ORDER', K1_GRANT_EXPECTED),
  ),
  GRANT_K1_CHECKLIST_NOT_ALLOWED: example(new ProvisioningK1ChecklistError('K1_CHECKLIST_NOT_ALLOWED')),
  KEY_REQUIRED: example(new ProvisioningKeyError('KEY_REQUIRED')),
  KEY_NOT_APPLICABLE: example(new ProvisioningKeyError('KEY_NOT_APPLICABLE')),
  KEY_NOT_FOUND: example(new LicenseKeyNotFoundError()),
  KEY_NOT_IN_STORE: example(new LicenseKeyStateError('NOT_IN_STORE')),
  KEY_WITHDRAWN: example(new LicenseKeyStateError('WITHDRAWN')),
  KEY_SUBSCRIPTION_MISMATCH: example(new LicenseKeyStateError('SUBSCRIPTION_MISMATCH')),
  PLAN_BOUND_TO_DEVICE: example(new ProvisioningPlanBoundToDeviceError()),
  EMPLOYEE_NOT_STARTED: example(new EmployeeNotStartedError()),
  SWITCH_SOURCE_BUSY: example(
    new ProvisioningSwitchSourceBusyError('<assignment-id>', 'REVOCATION_OPEN', '<revocation-task-id>'),
  ),
  SWITCH_SOURCE_CHANGED: example(new ProvisioningSwitchSourceChangedError('<assignment-id>', 'NEXT_PERIOD_RECORDED')),
} as const;

/** The refusals of the grant of a seat, by status, after the request gate of G5 (`US-07-01`). */
export const PROVISIONING_GRANT_EXAMPLES = {
  NOT_FOUND: [
    PROVISIONING_ERROR_EXAMPLES.REQUEST_NOT_FOUND,
    example(new SeatTargetNotFoundError('SUBSCRIPTION')),
    example(new EmployeeNotFoundError('<employee-id>')),
  ],
  CONFLICT: [
    example(new GrantRequestRefusedError('NOT_APPROVED')),
    example(new GrantRequestRefusedError('ENDED')),
    example(new GrantRequestRefusedError('NOT_IN_CATALOG')),
    example(new GrantRequestRefusedError('BOUNDARY_NOT_CHECKED')),
    example(new ProvisioningResponsibleNotInDepartmentError()),
    example(new ProvisioningTypeNotSupportedError('K3')),
    PROVISIONING_ERROR_EXAMPLES.BENEFICIARY_DEPARTED,
    example(new ProvisioningBeneficiaryNotStartedError('<request-id>', '2026-01-01')),
    example(new ProvisioningContractEndedError('<request-id>', '2026-01-01')),
    example(new SeatApplicationRetiredError()),
    example(new AssignmentConflictError('SEAT_CAPACITY', 0, 2)),
    example(new PurchaseNotAllowedError(2, ['<subscription-id>'])),
    example(new ProvisioningPlanBoundToDeviceError()),
    example(new LicenseLotReservedForRequestError('<license-lot-id>')),
    example(new ProvisioningSwitchSameSubscriptionError('<subscription-id>', '<assignment-id>', 'SOURCE_NOT_STARTED')),
    PROVISIONING_ERROR_EXAMPLES.SWITCH_SOURCE_BUSY,
    example(new EmployeeNotStartedError()),
  ],
  UNPROCESSABLE: [
    example(
      new WorkspaceChoiceRequiredError([
        { workspaceId: '<workspace-id>', name: 'Workspace A', subscriptionId: '<subscription-id>', freeSeats: 2 },
        { workspaceId: null, name: null, subscriptionId: '<legacy-subscription-id>', freeSeats: 0 },
      ]),
    ),
    example(new GrantRequestRefusedError('BENEFICIARY_REQUIRED')),
    example(new ProvisioningPersonalAccountError()),
    example(new ProvisioningAccountIdentifierRequiredError()),
    example(new ProvisioningResponsibleInvalidError('OUTSIDE_DEPARTMENT')),
    example(
      new RequestPartyIneligibleError({
        reason: 'SPENDING_APPROVER',
        party: 'BENEFICIARY',
        employeeIds: ['<employee-id>'],
      }),
    ),
    example(new ProvisioningSubscriptionError('NOT_ALLOWED')),
    example(new ProvisioningSubscriptionError('PLAN_MISMATCH')),
    example(new ProvisioningSubscriptionError('NOT_GRANTABLE')),
    example(new ProvisioningSubscriptionError('NEXT_PERIOD_SEATS')),
    example(new SeatQuantityUnknownError()),
    example(new SeatSubscriptionDraftError(['START_DATE'])),
    example(
      new AssignmentConflictError('OVERLAP', 0, undefined, '<assignment-id>', {
        revocationTaskId: '<task-id>',
        revocationStatus: 'IN_PROGRESS',
      }),
    ),
    example(new AssignmentConflictError('IDENTIFIER_IN_USE', 0)),
    example(new AssignmentConflictError('EXPECTED_END_REQUIRED', 0)),
    example(new PurchaseNotApplicableError()),
    example(new PurchaseReasonRequiredError()),
    example(new ProvisioningAccountOfOtherEmployeeError('<account-email>')),
  ],
} as const;
