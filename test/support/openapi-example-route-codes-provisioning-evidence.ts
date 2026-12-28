import type { RouteErrorStatus } from './openapi-example-manifest';
const INVALID = [
  'PROVISIONING_TASK.EVIDENCE_FILE_INVALID',
  'EVIDENCE_FILE_REQUIRED',
  'PROVISIONING.COMPLETION_ROUTE_MISMATCH',
];
const CONFLICT = ['EMPLOYEE.NOT_STARTED', 'PROVISIONING_TASK.NOT_IN_PROGRESS', 'PROVISIONING_TASK.NOT_MANUAL'];
const FORBIDDEN = ['PROVISIONING.NOT_IN_CHARGE'];
const MISSING = ['PROVISIONING_TASK.NOT_FOUND'];
const completionErrors = (extra: { missing?: string[]; conflict?: string[]; invalid?: string[] } = {}) => ({
  '403': FORBIDDEN,
  '404': [...MISSING, ...(extra.missing ?? [])],
  '409': [...CONFLICT, 'PROVISIONING_TASK.IS_REVOCATION', ...(extra.conflict ?? [])],
  '422': [...INVALID, ...(extra.invalid ?? [])],
});
const revocationErrors = (invalid: string[] = []) => ({
  '403': FORBIDDEN,
  '404': MISSING,
  '409': [
    ...CONFLICT,
    'PROVISIONING_TASK.NOT_REVOCATION',
    'PROVISIONING_TASK.NOT_BEFORE',
    'LICENSE_ASSIGNMENT.NOT_OPEN',
  ],
  '422': [...INVALID, ...invalid],
});

export const ROUTE_ERROR_CODES_PROVISIONING_EVIDENCE: Readonly<
  Record<string, Partial<Record<RouteErrorStatus, readonly string[]>>>
> = {
  provisioningTaskCompletePersonal: completionErrors({
    invalid: [
      'PROVISIONING.K1_CHECKLIST_INCOMPLETE',
      'PROVISIONING.K1_CHECKLIST_OUT_OF_ORDER',
      'PROVISIONING.K1_CHECKLIST_NOT_ALLOWED',
    ],
  }),
  provisioningTaskCompleteSeat: completionErrors({
    conflict: ['PROVISIONING.SWITCH_SOURCE_BUSY', 'PROVISIONING.SWITCH_SOURCE_CHANGED'],
  }),
  provisioningTaskCompleteKey: completionErrors({
    missing: ['LICENSE_KEY.NOT_FOUND'],
    conflict: [
      'LICENSE_KEY.NOT_IN_STORE',
      'LICENSE_KEY.WITHDRAWN',
      'LICENSE_KEY.SUBSCRIPTION_MISMATCH',
      'PROVISIONING.PLAN_BOUND_TO_DEVICE',
      'LICENSE_LOT.RESERVED_FOR_REQUEST',
    ],
  }),
  provisioningTaskCompleteInternal: completionErrors(),
  provisioningTaskCompleteExtension: completionErrors(),
  provisioningTaskRevokePersonal: revocationErrors([
    'REVOCATION.ACCESS_STATE_REQUIRED',
    'REVOCATION.ACCESS_STATE_INVALID',
    'REVOCATION.K1_CHECKLIST_INCOMPLETE',
    'REVOCATION.K1_CHECKLIST_OUT_OF_ORDER',
    'REVOCATION.COMPLETION_NOT_ALLOWED',
  ]),
  provisioningTaskRevokeSeat: revocationErrors(),
  provisioningTaskRevokeKey: revocationErrors([
    'REVOCATION.KEY_DISPOSITION_REQUIRED',
    'REVOCATION.WITHDRAWAL_REASON_REQUIRED',
    'REVOCATION.COMPLETION_NOT_ALLOWED',
  ]),
  provisioningTaskRevokeInternal: revocationErrors(),
  provisioningTaskRecordAccessCut: {
    '403': ['PROVISIONING.NOT_IN_CHARGE'],
    '404': ['PROVISIONING_TASK.NOT_FOUND'],
    '409': ['EMPLOYEE.NOT_STARTED', 'PROVISIONING_TASK.NOT_REVOCATION', 'PROVISIONING_TASK.NOT_TERMINATING'],
    '422': ['PROVISIONING_TASK.EVIDENCE_FILE_INVALID', 'EVIDENCE_FILE_REQUIRED', 'REVOCATION.ACCESS_STATE_INVALID'],
  },
  provisioningTaskEvidenceFileList: { '404': ['PROVISIONING_TASK.NOT_FOUND'] },
  provisioningTaskEvidenceFileLink: {
    '404': ['PROVISIONING_TASK.NOT_FOUND', 'PROVISIONING_TASK.EVIDENCE_FILE_NOT_FOUND'],
  },
};
