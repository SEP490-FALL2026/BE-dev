import type { BusinessDate } from '../../../core/business-date';

export type AppRole = 'SUPER_ADMIN' | 'IT_ADMIN' | 'FINANCE' | 'EMPLOYEE' | 'MANAGER' | 'SPENDING_APPROVER';
export type AppUserStatus = 'ACTIVE' | 'LOCKED';
export type ActivationState = 'INVITED' | 'ACTIVATED';
export type SessionRevokedReason =
  'LOGOUT' | 'REPLAY_DETECTED' | 'ACCOUNT_LOCKED' | 'PASSWORD_CHANGED' | 'PASSWORD_RESET';

export interface AccountSnapshot {
  id: string;
  organizationId: string;
  employeeId: string;
  loginEmail: string;
  status: AppUserStatus;
  activationState: ActivationState;
  /** Null until the account is activated. */
  credentialHash: string | null;
}

export interface SessionSnapshot {
  id: string;
  appUserId: string;
  revokedAt: Date | null;
  idleExpiresAt: Date;
  absoluteExpiresAt: Date;
}

export interface RefreshTokenSnapshot {
  tokenHash: string;
  sessionId: string;
  expiresAt: Date;
  consumedAt: Date | null;
}

export interface ThrottleSnapshot {
  failureCount: number;
  blockedUntil: Date | null;
}

/** Everything the per-request guard needs, from one query. */
export interface PrincipalContext {
  sessionId: string;
  sessionRevokedAt: Date | null;
  idleExpiresAt: Date;
  absoluteExpiresAt: Date;
  appUserId: string;
  employeeId: string;
  status: AppUserStatus;
  activationState: ActivationState;
  directRoles: AppRole[];
  /** First day a departure block refuses the employee, or null when there is none; the guard compares it with today. */
  accessBlockedFrom: BusinessDate | null;
}

export interface CreateAppUserInput {
  organizationId: string;
  employeeId: string;
  loginEmail: string;
  normalizedLoginEmail: string;
  status: AppUserStatus;
  activationState: ActivationState;
  emailVerificationSource: 'BOOTSTRAP_ASSERTED' | 'INVITATION_REDEEMED' | 'RECOVERY_VERIFIED' | null;
  emailVerifiedAt: Date | null;
}

export interface BootstrapSuperAdminInput {
  organizationId: string;
  employeeId: string;
  loginEmail: string;
  passwordHash: string;
  hashPolicyVersion: number;
}

// --- account management --------------------------------------------------

export type ActionTokenRevokedReason = 'SUPERSEDED' | 'ACCOUNT_LOCKED' | 'CREDENTIAL_CHANGED';
export type ActionTokenPurpose = 'INVITE' | 'RESET_PASSWORD';

export interface ActionTokenSnapshot {
  tokenHash: string;
  appUserId: string;
  purpose: ActionTokenPurpose;
  expiresAt: Date;
  consumedAt: Date | null;
  revokedAt: Date | null;
  /** Set on a link the recovery procedure sent (US-01-09), with the address the account takes when it is opened. */
  recoveryTicketId: string | null;
  newLoginEmail: string | null;
  newNormalizedLoginEmail: string | null;
}

export interface RoleGrantRecord {
  role: AppRole;
  grantedAt: Date;
  revokedAt: Date | null;
}

export interface AccountRecord {
  id: string;
  organizationId: string;
  employeeId: string;
  loginEmail: string;
  status: AppUserStatus;
  activationState: ActivationState;
  createdAt: Date;
}

export interface AccountListFilter {
  status?: AppUserStatus;
  activationState?: ActivationState;
  role?: AppRole;
  employeeIds?: string[];
  /** True: only the accounts of people who have left; false: only those of people who have not. */
  employeeLeft?: boolean;
  skip: number;
  take: number;
}

export interface IssuedSession {
  accessToken: string;
  accessTokenExpiresAt: Date;
  refreshToken: string;
  /** The expiry stored for `refreshToken` itself: never the access-token expiry, and not always later than it. */
  refreshTokenExpiresAt: Date;
}

/**
 * What the organization side needs to know about the account of one employee before it relies on them (naming an
 * IT Admin in charge, a department head, an approval role holder). It never carries a credential or an email.
 */
export interface EmployeeAccountInspection {
  hasAccount: boolean;
  /** Active, activated: the account can sign in (the employee having left is the organization's to say). */
  usable: boolean;
  /** The roles granted directly and still in force. */
  roles: AppRole[];
}

/** The approval role a person can hold (`US-01-03`, `QĐ-93b`): a role grant, whose holder stays inside the module. */
export type ApprovalRoleKind = 'SPENDING_APPROVER';

/**
 * A person took over a role that decides who holds a step of a request, or left it (`FR-3.16`, `US-05-12`): the spending approver
 * the Super Admin grants, or the role of Finance. `id` is made when the change is announced and is what a
 * listener that must not act twice keys on.
 */
export interface ApprovalRoleChange {
  id: string;
  role: ApprovalRoleKind | 'FINANCE';
  fromEmployeeId: string | null;
  toEmployeeId: string | null;
}

/** The roles of a role grant that a person who leaves may hold and that someone must take over (`US-03-04` AC-11, AC-27). */
export type LeaverGrantRole = 'SUPER_ADMIN' | 'FINANCE';

/**
 * The person who holds the Super Admin role now and what decides whether they can act (`US-03-04` AC-13): the account (locked, not
 * activated, waiting for the credential reset of an operator) and the employee (has left, is handing over). Never a credential or an email.
 */
export interface SuperAdminHolder {
  appUserId: string;
  employeeId: string;
  status: AppUserStatus;
  activationState: ActivationState;
  employeeStatus: 'ACTIVE' | 'TERMINATED';
  workState: 'WORKING' | 'ON_LONG_LEAVE' | 'HANDING_OVER' | 'LEFT';
  /** An operator reset the credential and the holder has not set a new password yet (`US-01-09` AC-9). */
  awaitingCredentialReset: boolean;
}

/** An account status and activation state as one key, for counts. */
export type AccountStateKey = 'ACTIVE_ACTIVATED' | 'ACTIVE_INVITED' | 'LOCKED_ACTIVATED' | 'LOCKED_INVITED';

/**
 * The account side of an installation inspection (`ops:inspect`): counts only, plus the state and login email of the
 * Super Admin account (the command masks the email before it prints it). No id, name, hash or token.
 */
export interface AccountInventory {
  superAdmin: { holders: number; status: AppUserStatus; activationState: ActivationState; loginEmail: string } | null;
  accountsByState: Record<AccountStateKey, number>;
  directRoles: Record<AppRole, number>;
}

/** The direct roles a local demo account may hold (`pnpm ops:seed`): never SUPER_ADMIN, never a derived role. */
export type DemoAccountRole = 'IT_ADMIN' | 'FINANCE' | 'EMPLOYEE' | 'MANAGER';

/** Whether a demo account can be created, is already there as the fixture wants it, or conflicts with real data. */
export type DemoAccountState =
  | { state: 'absent' }
  | { state: 'present' }
  | { state: 'conflict'; reason: 'ACCOUNT_DIFFERS' | 'LOGIN_EMAIL_TAKEN' | 'FINANCE_HELD_ELSEWHERE' };

export interface CreateDemoAccountInput {
  organizationId: string;
  employeeId: string;
  loginEmail: string;
  initialRole: DemoAccountRole;
  finalRole?: 'SPENDING_APPROVER';
  passwordHash: string;
  hashPolicyVersion: number;
}

export type AccessBlockCause = 'DEPARTURE_LAST_DAY' | 'DEPARTURE_BLOCK_NOW';

export interface AccessBlockRecord {
  blockedFrom: BusinessDate;
  cause: AccessBlockCause;
  /** Set when the departure was cancelled after the block took effect: only an unlock with a reason removes it. */
  releasable: boolean;
  sourceCaseId: string | null;
}

/** What cancelling a departure did to the block: dropped, kept because it already took effect, or there was none. */
export type PendingBlockOutcome = 'CLEARED' | 'IN_FORCE' | 'NONE';

/** One account that can act and holds a role asked about, with who its person is: a row of a report of who has done something for the role. */
export interface RoleHolderRecord {
  appUserId: string;
  employeeId: string;
  employeeCode: string;
  fullName: string;
}

/** What the person's own profile contributes to `GET /me/personal-data` (`QĐ-111at`, `D24-16`). */
export interface PersonalSelfServiceProfile {
  workPhone: string | null;
  avatar: { contentType: string; base64: string } | null;
  avatarUnavailable: boolean;
}
