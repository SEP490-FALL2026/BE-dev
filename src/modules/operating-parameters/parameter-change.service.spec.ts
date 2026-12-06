import type { TransactionRunner } from '../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../audit/public/audit.api';
import type { OrganizationReadApi } from '../organization/public/organization-read.api';
import { setParameterBodySchema } from './operating-parameters.dto';
import {
  ParameterNotFoundError,
  ParameterNotYoursError,
  ParameterValueInvalidError,
} from './operating-parameters.errors';
import type { OperatingParametersRepo } from './operating-parameters.repo';
import { ParameterChangeService } from './parameter-change.service';
import type { OperatingParametersApi, ParameterView } from './public/operating-parameters.api';

const ADMIN: AuthenticatedPrincipal = {
  subject: '11111111-1111-4111-8111-111111111111',
  appUserId: '11111111-1111-4111-8111-111111111111',
  employeeId: '22222222-2222-4222-8222-222222222222',
  directRoles: ['SUPER_ADMIN'],
  roles: ['SUPER_ADMIN'],
  sessionId: '33333333-3333-4333-8333-333333333333',
};

const FINANCE: AuthenticatedPrincipal = {
  subject: '44444444-4444-4444-8444-444444444444',
  appUserId: '44444444-4444-4444-8444-444444444444',
  employeeId: '55555555-5555-4555-8555-555555555555',
  directRoles: ['FINANCE'],
  roles: ['FINANCE'],
  sessionId: '66666666-6666-4666-8666-666666666666',
};

describe('ParameterChangeService & setParameterBodySchema (W6-10)', () => {
  const orgId = '77777777-7777-4777-8777-777777777777';

  function makeHarness(currentRows: { key: string; value: number }[] = []) {
    const replaceCurrent = jest.fn().mockResolvedValue(undefined);
    const lockKey = jest.fn().mockResolvedValue(undefined);
    const repo = {
      lockKey,
      currentRows: jest.fn().mockResolvedValue(
        currentRows.map((row) => ({
          key: row.key,
          value: row.value,
          validFrom: new Date('2026-01-01T00:00:00.000Z'),
          validTo: null,
          changedBy: null,
          reason: null,
        })),
      ),
      replaceCurrent,
    } as unknown as OperatingParametersRepo;
    const view: ParameterView = {
      key: 'APPROVAL_SLA_WORKING_DAYS',
      label: 'Hạn xử lý một bước phê duyệt',
      group: 'WORKFLOW',
      groupLabel: 'Phê duyệt và quy trình',
      value: 3,
      default: 2,
      isDefault: false,
      unit: 'working days',
      unitLabel: 'ngày làm việc',
      description: 'desc',
      constraints: { kind: 'int', min: 1, max: 30 },
      changedAt: new Date('2026-06-01T00:00:00.000Z'),
    };
    const parameters = {
      list: jest
        .fn()
        .mockResolvedValue([
          view,
          { ...view, key: 'K2_INVOICE_VARIANCE_THRESHOLD_PERCENT', group: 'BUDGET', value: 15, default: 5 },
        ]),
    } as unknown as OperatingParametersApi;
    const organizationReads = {
      getOrganization: jest.fn().mockResolvedValue({ id: orgId, timeZone: 'Asia/Ho_Chi_Minh' }),
    } as unknown as OrganizationReadApi;
    const auditRecord = jest.fn().mockResolvedValue(undefined);
    const audit = { record: auditRecord } as unknown as AuditApi;
    const tx = {};
    const runner = {
      run: jest.fn(async (fn: (client: unknown) => Promise<unknown>) => fn(tx)),
    } as unknown as TransactionRunner;

    return {
      service: new ParameterChangeService(repo, parameters, organizationReads, audit, runner),
      replaceCurrent,
      auditRecord,
      tx,
    };
  }

  describe('setParameterBodySchema (B, C)', () => {
    it.each([
      ['missing reason', { value: 3 }, false],
      ['empty reason', { value: 3, reason: '' }, false],
      ['whitespace-only reason', { value: 3, reason: '   \t\n ' }, false],
      ['over 500 trimmed chars', { value: 3, reason: 'x'.repeat(501) }, false],
      ['1 trimmed char', { value: 3, reason: ' a ' }, true],
      ['500 trimmed chars', { value: 3, reason: `  ${'x'.repeat(500)}  ` }, true],
    ])('%s -> accepted=%s', (_label, input, accepted) => {
      const parsed = setParameterBodySchema.safeParse(input);
      expect(parsed.success).toBe(accepted);
      if (parsed.success && accepted) {
        expect(parsed.data.reason).toBe((input as { reason: string }).reason.trim());
      }
    });
  });

  it('A: saves reason in parameter_values and records after.reason in PARAMETER.CHANGED audit', async () => {
    const { service, replaceCurrent, auditRecord, tx } = makeHarness();

    await service.set(ADMIN, 'APPROVAL_SLA_WORKING_DAYS', 3, 'Raise SLA for peak quarter');

    expect(replaceCurrent).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        organizationId: orgId,
        key: 'APPROVAL_SLA_WORKING_DAYS',
        value: 3,
        changedBy: ADMIN.appUserId,
        reason: 'Raise SLA for peak quarter',
      }),
    );
    expect(auditRecord).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        action: 'PARAMETER.CHANGED',
        resourceType: 'OperatingParameter',
        resourceId: 'APPROVAL_SLA_WORKING_DAYS',
        before: { value: 2 },
        after: { value: 3, reason: 'Raise SLA for peak quarter' },
      }),
    );
  });

  it('E: lets Finance change a Finance-owned parameter with reason', async () => {
    const { service, replaceCurrent, auditRecord, tx } = makeHarness();

    await service.set(FINANCE, 'K2_INVOICE_VARIANCE_THRESHOLD_PERCENT', 15, 'Annual reserve policy');

    expect(replaceCurrent).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        key: 'K2_INVOICE_VARIANCE_THRESHOLD_PERCENT',
        value: 15,
        changedBy: FINANCE.appUserId,
        reason: 'Annual reserve policy',
      }),
    );
    expect(auditRecord).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        after: { value: 15, reason: 'Annual reserve policy' },
      }),
    );
  });

  it('records nothing when the value matches the current effective value', async () => {
    const { service, replaceCurrent, auditRecord } = makeHarness([{ key: 'APPROVAL_SLA_WORKING_DAYS', value: 2 }]);

    await service.set(ADMIN, 'APPROVAL_SLA_WORKING_DAYS', 2, 'No actual change');

    expect(replaceCurrent).not.toHaveBeenCalled();
    expect(auditRecord).not.toHaveBeenCalled();
  });

  it('preserves existing key, role, and domain guards', async () => {
    const { service } = makeHarness();

    await expect(service.set(ADMIN, 'UNKNOWN_KEY', 3, 'reason')).rejects.toThrow(ParameterNotFoundError);
    await expect(service.set(FINANCE, 'APPROVAL_SLA_WORKING_DAYS', 3, 'reason')).rejects.toThrow(
      ParameterNotYoursError,
    );
    await expect(service.set(ADMIN, 'APPROVAL_SLA_WORKING_DAYS', 0, 'reason')).rejects.toThrow(
      ParameterValueInvalidError,
    );
  });
});
