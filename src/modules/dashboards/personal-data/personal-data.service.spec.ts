import type { ThrottlerStorage } from '@nestjs/throttler';
import type { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { AccountRateLimiter } from '../../../infrastructure/security/account-rate-limit';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import type { DevicesApi } from '../../devices/public/devices.api';
import type { IdentityAccessProfileApi } from '../../identity-access/public/identity-access-profile.api';
import type { LicensingDeviceActivationApi } from '../../licensing/public/licensing-device-activation.api';
import type { LicensingUsageApi } from '../../licensing/public/licensing-usage.api';
import type { OrganizationHistoryApi } from '../../organization/public/organization-history.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { RequestsApi } from '../../requests/public/requests.api';
import type { UsageEvidenceApi } from '../../usage/public/usage-evidence.api';
import { PersonalDataRateLimitedError } from './personal-data.errors';
import { PersonalDataFactsService } from './personal-data-facts.service';
import { PersonalDataService } from './personal-data.service';

const LAN: AuthenticatedPrincipal = {
  subject: 'u-lan',
  appUserId: 'u-lan',
  sessionId: 'sess-1',
  employeeId: 'e-lan',
  directRoles: ['EMPLOYEE'],
  roles: ['EMPLOYEE'],
};

function makeHarness(overrides?: {
  avatarResult?: {
    workPhone: string | null;
    avatar: { contentType: string; base64: string } | null;
    avatarUnavailable: boolean;
  };
  devices?: Array<{ deviceId: string; hostname: string; os: string; validFrom: string; validUntil: string | null }>;
  deviceRights?: Array<{
    deviceId: string;
    applicationName: string;
    planName: string;
    bindingKind: 'DEVICE_KEY' | 'DEVICE_BUNDLED';
    activatedOn: string;
  }>;
}) {
  const organizationReads = {
    businessToday: jest.fn().mockResolvedValue('2026-10-31'),
    getEmployee: jest.fn().mockResolvedValue({
      id: 'e-lan',
      organizationId: 'org-1',
      employeeCode: 'NV-LAN',
      fullName: 'Nguyen Thi Lan',
      workEmail: 'lan@acme.vn',
      employmentType: 'STAFF',
      status: 'ACTIVE',
      workState: 'WORKING',
      hireDate: '2024-01-10',
      contractEndDate: null,
      jobTitle: 'Designer',
    }),
  } as unknown as OrganizationReadApi;

  const organizationHistory = {
    placementsOf: jest.fn().mockResolvedValue([{ departmentName: 'Design', validFrom: '2024-01-10', validTo: null }]),
  } as unknown as OrganizationHistoryApi;

  const profiles = {
    selfServiceProfileOf: jest.fn().mockResolvedValue(
      overrides?.avatarResult ?? {
        workPhone: '0901 234 567',
        avatar: { contentType: 'image/png', base64: 'iVBORw0KGgo=' },
        avatarUnavailable: false,
      },
    ),
  } as unknown as IdentityAccessProfileApi;

  const licensingUsage = {
    rightsOf: jest
      .fn()
      .mockResolvedValue([
        { applicationName: 'Figma', planName: 'Pro', status: 'ACTIVE', validFrom: '2024-02-01', validUntil: null },
      ]),
  } as unknown as LicensingUsageApi;

  const openRightsOfDevices = jest.fn().mockResolvedValue(
    overrides?.deviceRights ?? [
      {
        deviceId: 'dev-1',
        applicationName: 'Office',
        planName: 'Home & Business',
        bindingKind: 'DEVICE_BUNDLED',
        activatedOn: '2024-03-01',
      },
      {
        deviceId: 'dev-1',
        applicationName: 'Visio',
        planName: 'Standard',
        bindingKind: 'DEVICE_KEY',
        activatedOn: '2024-03-02',
      },
    ],
  );
  const deviceActivations = { openRightsOfDevices } as unknown as LicensingDeviceActivationApi;

  const requests = {
    requestsConcerning: jest.fn().mockResolvedValue([
      {
        id: 'req-1',
        type: 'GRANT',
        applicationName: 'Figma',
        planName: 'Pro',
        state: 'REJECTED',
        submittedAt: '2026-01-05T08:00:00.000Z',
        myRole: 'REQUESTER',
        businessReason: 'Need for UI design',
      },
      {
        id: 'req-2',
        type: 'GRANT',
        applicationName: 'Notion',
        planName: 'Team',
        state: 'COMPLETED',
        submittedAt: '2026-01-10T08:00:00.000Z',
        myRole: 'BENEFICIARY',
        businessReason: null,
      },
    ]),
  } as unknown as RequestsApi;

  const devices = {
    registrationsOf: jest.fn().mockResolvedValue(
      overrides?.devices ?? [
        {
          deviceId: 'dev-old',
          hostname: 'LAP-OLD',
          os: 'Windows 11',
          validFrom: '2023-01-01',
          validUntil: '2024-01-01',
        },
        { deviceId: 'dev-1', hostname: 'LAP-LAN', os: 'Windows 11', validFrom: '2024-01-02', validUntil: null },
      ],
    ),
  } as unknown as DevicesApi;

  const usage = {
    collectedDaysOf: jest.fn().mockResolvedValue([
      {
        date: '2026-10-01',
        tool: 'claude',
        responses: 12,
        totalTokens: 5000,
        accounts: [{ group: 'OWN', email: 'lan@acme.vn', responses: 12, totalTokens: 5000 }],
      },
    ]),
    vendorUsageOf: jest.fn().mockResolvedValue([
      {
        applicationName: 'Figma',
        reportedUntil: '2026-10-31',
        activeDates: ['2026-10-05'],
        activeWindows: [],
      },
    ]),
  } as unknown as UsageEvidenceApi;

  const auditRecord = jest.fn().mockResolvedValue(undefined);
  const audit = { record: auditRecord } as unknown as AuditApi;
  const runner = {
    run: jest.fn(async (work: (tx: unknown) => Promise<unknown>) => work({})),
  } as unknown as TransactionRunner;

  const hits = new Map<string, number>();
  const storage = {
    increment: jest.fn((key: string, _ttl: number, limit: number) => {
      const next = (hits.get(key) ?? 0) + 1;
      hits.set(key, next);
      const blocked = next > limit;
      return Promise.resolve({
        totalHits: next,
        timeToExpire: 86_400,
        isBlocked: blocked,
        timeToBlockExpire: blocked ? 86_400 : 0,
      });
    }),
  } as unknown as ThrottlerStorage;
  const rateLimiter = new AccountRateLimiter(storage);
  const facts = new PersonalDataFactsService(
    organizationReads,
    organizationHistory,
    profiles,
    licensingUsage,
    deviceActivations,
    requests,
    devices,
    usage,
  );
  const service = new PersonalDataService(facts, audit, runner, rateLimiter);

  return { service, openRightsOfDevices, auditRecord };
}

describe('PersonalDataService (J1)', () => {
  it('VD-J1: exports exact SPEC J1 key sets without reviewer notes, other employee ids/names, or requester reasons for beneficiary requests', async () => {
    const { service, auditRecord } = makeHarness();

    const exported = await service.export(LAN);

    expect(exported.fileName).toBe('personal-data-NV-LAN.json');
    expect(Object.keys(exported.data).sort()).toEqual([
      'departments',
      'deviceRights',
      'devices',
      'profile',
      'requests',
      'rights',
      'usageDays',
      'vendorUsage',
    ]);
    expect(Object.keys(exported.data.profile).sort()).toEqual([
      'avatar',
      'avatarUnavailable',
      'contractEndDate',
      'employeeCode',
      'employmentType',
      'fullName',
      'hireDate',
      'jobTitle',
      'workEmail',
      'workPhone',
    ]);
    expect(Object.keys(exported.data.departments[0]).sort()).toEqual(['departmentName', 'validFrom', 'validTo']);
    expect(Object.keys(exported.data.rights[0]).sort()).toEqual([
      'applicationName',
      'planName',
      'status',
      'validFrom',
      'validUntil',
    ]);
    expect(Object.keys(exported.data.deviceRights[0]).sort()).toEqual([
      'activatedOn',
      'applicationName',
      'bindingKind',
      'deviceHostname',
      'planName',
    ]);
    expect(Object.keys(exported.data.requests[0]).sort()).toEqual([
      'applicationName',
      'businessReason',
      'id',
      'myRole',
      'planName',
      'state',
      'submittedAt',
      'type',
    ]);
    expect(exported.data.requests[0].businessReason).toBe('Need for UI design');
    expect(exported.data.requests[1].businessReason).toBeNull();
    expect(Object.keys(exported.data.devices[0]).sort()).toEqual(['hostname', 'os', 'validFrom', 'validUntil']);
    expect(Object.keys(exported.data.usageDays[0]).sort()).toEqual([
      'accounts',
      'date',
      'responses',
      'tool',
      'totalTokens',
    ]);
    expect(Object.keys(exported.data.vendorUsage[0]).sort()).toEqual([
      'activeDates',
      'activeWindows',
      'applicationName',
      'reportedUntil',
    ]);
    expect(auditRecord).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: 'PERSONAL_DATA.EXPORTED',
        resourceType: 'Employee',
        resourceId: 'e-lan',
        after: {
          departments: 1,
          rights: 1,
          deviceRights: 2,
          requests: 2,
          devices: 2,
          usageDays: 1,
          vendorUsage: 1,
        },
      }),
    );
  });

  it('VD-J1d & MUT-J1b: queries open device rights only for held devices, excludes key secrets, and keeps file when avatar storage fails', async () => {
    const { service, openRightsOfDevices } = makeHarness({
      avatarResult: { workPhone: null, avatar: null, avatarUnavailable: true },
    });

    const exported = await service.export(LAN);

    expect(openRightsOfDevices).toHaveBeenCalledWith(['dev-1']);
    expect(exported.data.profile.avatar).toBeNull();
    expect(exported.data.profile.avatarUnavailable).toBe(true);
    expect(exported.data.profile.workPhone).toBeNull();
    expect(exported.data.deviceRights).toEqual([
      {
        applicationName: 'Office',
        planName: 'Home & Business',
        deviceHostname: 'LAP-LAN',
        bindingKind: 'DEVICE_BUNDLED',
        activatedOn: '2024-03-01',
      },
      {
        applicationName: 'Visio',
        planName: 'Standard',
        deviceHostname: 'LAP-LAN',
        bindingKind: 'DEVICE_KEY',
        activatedOn: '2024-03-02',
      },
    ]);
  });

  it('enforces 5 exports per 24 hours per account', async () => {
    const { service } = makeHarness();

    for (let i = 0; i < 5; i += 1) {
      await expect(service.export(LAN)).resolves.toBeDefined();
    }
    await expect(service.export(LAN)).rejects.toBeInstanceOf(PersonalDataRateLimitedError);
  });
});
