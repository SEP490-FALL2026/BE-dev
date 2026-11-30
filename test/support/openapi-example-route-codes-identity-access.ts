import type { RouteErrorStatus } from './openapi-example-manifest';
import { ROUTE_ERROR_CODES_POLICIES } from './openapi-example-route-codes-policies';

/** Part of ROUTE_ERROR_CODES (identity access, with the policies of PL-1), traced on BE `ea73c2f` (25/10/2026): see openapi-example-manifest.ts. */
export const ROUTE_ERROR_CODES_IDENTITY_ACCESS: Readonly<
  Record<string, Partial<Record<RouteErrorStatus, readonly string[]>>>
> = {
  ...ROUTE_ERROR_CODES_POLICIES,
  policyDraftPut: {
    ...ROUTE_ERROR_CODES_POLICIES.policyDraftPut,
    '422': [...(ROUTE_ERROR_CODES_POLICIES.policyDraftPut['422'] ?? []), 'POLICY_LIBRARY.CROSS_CHECK_TEXT_FIXED'],
  },
  policyDraftPublish: {
    ...ROUTE_ERROR_CODES_POLICIES.policyDraftPublish,
    '422': [...(ROUTE_ERROR_CODES_POLICIES.policyDraftPublish['422'] ?? []), 'POLICY_LIBRARY.CROSS_CHECK_TEXT_FIXED'],
  },
  appUserCreate: {
    '404': ['ORGANIZATION.EMPLOYEE_NOT_FOUND'],
    '409': [
      'APP_USER.ALREADY_EXISTS_FOR_EMPLOYEE',
      'APP_USER.EMPLOYEE_TERMINATED',
      'APP_USER.FINANCE_ALREADY_ASSIGNED',
      'APP_USER.LOGIN_EMAIL_TAKEN',
    ],
    '422': [
      'APP_USER.LOGIN_EMAIL_INVALID',
      'APP_USER.LOGIN_EMAIL_NOT_WORK_EMAIL',
      'APP_USER.LOGIN_EMAIL_REQUIRED',
      'APP_USER.SPENDING_APPROVER_ACCOUNT_NOT_USABLE',
      'APP_USER.SUPER_ADMIN_TRANSFER_ONLY',
    ],
  },
  appUserGet: {
    '404': ['APP_USER.NOT_FOUND'],
  },
  appUserChangeRole: {
    '404': ['APP_USER.NOT_FOUND'],
    '409': [
      'APP_USER.SELF_CHANGE_FORBIDDEN',
      'APP_USER.MANAGER_STILL_HEADING',
      'APP_USER.FINANCE_ALREADY_ASSIGNED',
      'APP_USER.SPENDING_APPROVER_ALREADY_ASSIGNED',
      'APP_USER.SPENDING_APPROVER_HEADS_DEPARTMENT',
      'APP_USER.SPENDING_APPROVER_HAS_OPEN_WORK',
    ],
    '422': [
      'APP_USER.SUPER_ADMIN_TRANSFER_ONLY',
      'APP_USER.SPENDING_APPROVER_EMPLOYEE_NOT_ACTIVE',
      'APP_USER.SPENDING_APPROVER_ACCOUNT_NOT_USABLE',
    ],
  },

  appUserLock: {
    '404': ['APP_USER.NOT_FOUND'],
    '409': ['APP_USER.SELF_CHANGE_FORBIDDEN', 'APP_USER.SUPER_ADMIN_HOLDER_NOT_LOCKABLE'],
  },
  appUserResendInvitation: {
    '404': ['APP_USER.NOT_FOUND'],
    '409': [
      'APP_USER.ACCOUNT_LOCKED',
      'APP_USER.ALREADY_ACTIVATED',
      'APP_USER.EMPLOYEE_TERMINATED',
      'APP_USER.SELF_CHANGE_FORBIDDEN',
    ],
  },

  appUserUnlock: {
    '404': ['APP_USER.NOT_FOUND'],
    '409': ['APP_USER.ACCESS_BLOCK_NOT_RELEASABLE', 'APP_USER.SELF_CHANGE_FORBIDDEN'],
  },
  authLogin: {
    '401': ['AUTH.INVALID_CREDENTIALS'],
    '429': ['AUTH.LOGIN_TEMPORARILY_BLOCKED'],
    '503': ['AUTH.UNAVAILABLE'],
  },
  authLogout: {
    '503': ['AUTH.UNAVAILABLE'],
  },
  authRedeemInvitation: {
    '400': ['AUTH.INVITATION_INVALID'],
    '422': ['AUTH.PASSWORD_POLICY_VIOLATION'],
    '503': ['SERVICE_UNAVAILABLE'],
  },
  authRefresh: {
    '401': ['AUTH.SESSION_INVALID'],
    '503': ['AUTH.UNAVAILABLE'],
  },
  authRequestPasswordReset: {
    '503': ['AUTH.UNAVAILABLE'],
  },
  authResetPassword: {
    '400': ['AUTH.PASSWORD_RESET_INVALID'],
    '422': ['AUTH.PASSWORD_POLICY_VIOLATION'],
    '503': ['AUTH.UNAVAILABLE'],
  },
  meChangePassword: {
    '422': ['AUTH.CURRENT_PASSWORD_INVALID', 'AUTH.PASSWORD_POLICY_VIOLATION'],
    '429': ['AUTH.LOGIN_TEMPORARILY_BLOCKED'],
  },
};
