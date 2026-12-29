import type { DbTx, TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../../audit/public/audit.api';
import type { DevicesApi } from '../../../devices/public/devices.api';
import type { NotificationsApi } from '../../../notifications/public/notifications.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { UsageOverviewScopeService } from '../../usage-overview/usage-overview-scope.service';
import type { AiUsageRepo } from '../ai-usage.repo';
import { UsageCorrectionService } from './usage-correction.service';

const actor: AuthenticatedPrincipal = {
  subject: 'user-it',
  appUserId: 'user-it',
  sessionId: 'session-it',
  employeeId: 'emp-it',
  directRoles: ['IT_ADMIN'],
  roles: ['IT_ADMIN'],
};

const ownReg = { id: 'reg-own', holderEmployeeId: 'emp-it' };
const lanReg = { id: 'reg-lan', holderEmployeeId: 'emp-lan' };

function setup(overrides: { registrations?: ReadonlyArray<{ id: string; holderEmployeeId: string }> } = {}) {
  const tx = { marker: 'correction-tx' } as unknown as DbTx;
  const registrations = overrides.registrations ?? [ownReg, lanReg];
  const devices = {
    deviceExists: jest.fn().mockResolvedValue(true),
    registrationsOfDevice: jest.fn().mockResolvedValue(registrations),
  };
  const scope = {
    actingRegistrationsOfDevice: jest.fn().mockResolvedValue(registrations),
  };
  const usage = {
    registrationsWithToolUsage: jest.fn().mockResolvedValue([]),
    deleteDays: jest.fn().mockResolvedValue({ deletedCount: 2, affectedRegistrationIds: [lanReg.id] }),
  };
  const organizationReads = {
    getOrganization: jest.fn().mockResolvedValue({ id: 'org-1', timeZone: 'Asia/Ho_Chi_Minh' }),
  };
  const audit = {
    record: jest.fn().mockResolvedValue(undefined),
  };
  const notifications = {
    notifyInApp: jest.fn().mockResolvedValue(undefined),
  };
  const runner = {
    run: jest.fn((work: (transaction: DbTx) => Promise<unknown>) => work(tx)),
  };

  const service = new UsageCorrectionService(
    devices as unknown as DevicesApi,
    scope as unknown as UsageOverviewScopeService,
    usage as unknown as AiUsageRepo,
    organizationReads as unknown as OrganizationReadApi,
    audit as unknown as AuditApi,
    notifications as unknown as NotificationsApi,
    runner as unknown as TransactionRunner,
  );

  return { service, tx, devices, scope, usage, audit, notifications };
}

describe('UsageCorrectionService', () => {
  const input = {
    from: '2026-12-01',
    to: '2026-12-05',
    tool: 'CODEX' as const,
    reason: 'Remove duplicate collector days',
  };

  it('deletes only other holders registrations when caller has no usage in range, and passes tx to every call', async () => {
    const { service, tx, devices, scope, usage, audit, notifications } = setup();

    const result = await service.apply(actor, 'device-1', input);

    expect(result).toEqual({ deletedDays: 2 });
    expect(usage.deleteDays).toHaveBeenCalledWith(tx, {
      registrationIds: [lanReg.id],
      tool: input.tool,
      from: input.from,
      to: input.to,
    });
    const argAt = (mock: jest.Mock, index: number): unknown => (mock.mock.calls as unknown[][])[0]?.[index];
    expect(argAt(devices.deviceExists, 1)).toBe(tx);
    expect(argAt(devices.registrationsOfDevice, 1)).toBe(tx);
    expect(argAt(usage.registrationsWithToolUsage, 0)).toBe(tx);
    expect(argAt(scope.actingRegistrationsOfDevice, 2)).toBe(tx);
    expect(argAt(usage.deleteDays, 0)).toBe(tx);
    expect(argAt(audit.record, 0)).toBe(tx);
    expect(argAt(notifications.notifyInApp, 0)).toBe(tx);
    expect(notifications.notifyInApp).toHaveBeenCalledTimes(1);
    expect(argAt(notifications.notifyInApp, 1)).toMatchObject({ recipientEmployeeId: 'emp-lan' });
  });

  it('returns deletedDays: 0 without deleting, auditing, or notifying when scoped device only has caller holding with no usage in range', async () => {
    const { service, usage, audit, notifications } = setup({ registrations: [ownReg] });

    const result = await service.apply(actor, 'device-1', input);

    expect(result).toEqual({ deletedDays: 0 });
    expect(usage.deleteDays).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
    expect(notifications.notifyInApp).not.toHaveBeenCalled();
  });
});
