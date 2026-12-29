export interface DeviceWire {
  id: string;
  assetCode: string;
  deviceType: 'LAP' | 'PC' | 'OTH';
  serialNumber: string | null;
  assetCodeOrigin: 'GENERATED' | 'LEGACY';
  hostname: string;
  os: string;
  condition: 'USABLE' | 'IN_REPAIR' | 'BROKEN';
  custody: 'IN_STOCK' | 'ASSIGNED' | 'AWAITING_RETURN' | 'RETIRED' | 'VOIDED';
  retirementKind: 'DISPOSED' | 'LOST' | null;
  currentDepartment: { id: string; name: string } | null;
  holder: { id: string; employeeCode: string; fullName: string } | null;
  registrationId: string | null;
  registeredFrom: string | null;
  state: 'RETIRED' | 'UNREGISTERED' | 'NO_COLLECTOR' | 'COLLECTION_STOPPED' | 'ACTIVE' | 'AWAITING_ACKNOWLEDGEMENT';
  collection: {
    state: 'RETIRED' | 'UNREGISTERED' | 'NO_COLLECTOR' | 'COLLECTION_STOPPED' | 'ACTIVE' | 'AWAITING_ACKNOWLEDGEMENT';
    lastAcceptedAt: string | null;
  };
  signatureRecorded: boolean;
  signatureMissing: boolean;
  retiredAt: string | null;
  acknowledgedFrom?: string | null;
  latestAcknowledgement?: { noticeVersionNumber: number; acknowledgedAt: string } | null;
  latestSignatureRecord?: { id: string; documentId: string; noticeVersionNumber: number; recordedAt: string } | null;
  lastEnd?: {
    holder: { id: string };
    validUntil: string;
    endedAt: string;
    endCause: string;
  } | null;
  retirementReason?: string | null;
  conditionNote?: string | null;
  voidedAt?: string | null;
  voidReason?: string | null;
  updatedAt?: string;
  collectorInstalled?: boolean | null;
  openReturnTask?: {
    id: string;
    dueOn: string;
    departmentId: string | null;
    actingItAdmins: Array<{ id: string; fullName: string }>;
    waiting: boolean;
  } | null;
}

export interface NoticeWire {
  id: string;
  versionNumber: number;
  includesToolStatus: boolean;
  includesAccountIdentity: boolean;
  requiresReacknowledgement: boolean;
  publishedAt: string;
}

export interface MyDeviceWire {
  registrationId: string;
  deviceId: string;
  assetCode: string;
  acknowledgementState: 'UNACKNOWLEDGED' | 'ACKNOWLEDGED' | 'STOPPED' | 'ENDED' | 'NOT_REQUIRED';
  acknowledgedVersionNumber: number | null;
  signatureRecorded: boolean;
  canAcknowledge: boolean;
  blockedReason: string | null;
  stopRequestPending: boolean;
}

export interface StopRequestWire {
  id: string;
  registrationId: string;
  deviceId: string;
  holderEmployeeId: string;
  state: 'OPEN' | 'COMPLETED' | 'INVALID';
  invalidReason: 'DUPLICATE' | 'ALREADY_STOPPED' | 'REGISTRATION_ENDED' | null;
  requestedAt: string;
  dueAt: string;
  handledAt: string | null;
  handledByAppUserId: string | null;
  selfHandled: boolean;
  overdue: boolean;
}

export interface CredentialWire {
  id: string;
  collectorKind: string;
  issuedAt: string;
  expiresAt: string;
  lastAcceptedAt: string | null;
  revokedAt: string | null;
  revocationCause: string | null;
  revocationReason: string | null;
}

export interface SessionWire {
  state: 'ACTIVE' | 'AWAITING_ACKNOWLEDGEMENT' | 'COLLECTION_STOPPED';
  expiresAt: string;
  timezone: string;
  acceptFromAt: string | null;
  acceptUntilAt: string | null;
  accountIdentityAcknowledged: boolean;
}
