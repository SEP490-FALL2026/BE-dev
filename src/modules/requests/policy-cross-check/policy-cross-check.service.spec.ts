import { fromDateColumn } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { DevicesApi } from '../../devices/public/devices.api';
import type { LicensingDeviceActivationApi } from '../../licensing/public/licensing-device-activation.api';
import type { LicensingApi } from '../../licensing/public/licensing.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { AccessRequestRepo } from '../access-request/access-request.repo';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import { PolicyCrossCheckUnconfirmedError } from './policy-cross-check.errors';
import { PolicyCrossCheckService } from './policy-cross-check.service';
import type { CrossCheckInput } from './policy-cross-check.types';

const day = fromDateColumn(new Date('2026-11-30T00:00:00Z'));
const tx = {} as DbTx;
const record = (id: string, planId: string | null = 'asked', employeeId = `employee-${id}`): AccessRequestRecord =>
  ({
    id,
    planId,
    beneficiaryEmployeeIds: [employeeId],
  }) as AccessRequestRecord;
const input = (items: CrossCheckInput['items']): CrossCheckInput => ({
  stepCode: '1.2',
  decision: 'APPROVE',
  mode: 'ENFORCE',
  confirmations: [],
  items,
  answers: [{ itemCode: '1.2-08', answer: 'YES', check: 'PERSON', crossCheck: 'SAME_GROUP_HELD' }],
});

function setup(records = [record('request')]) {
  const repo = { findByIds: jest.fn().mockResolvedValue(records) };
  const catalog = {
    similarPlanIdsOf: jest
      .fn()
      .mockResolvedValue(new Map([['asked', { planIds: ['held'], truncated: false, groupName: 'Editors' }]])),
    getPlanSummaries: jest
      .fn()
      .mockResolvedValue([
        { planId: 'held', planName: 'Held editor', applicationId: 'app', applicationName: 'Editor' },
      ]),
  };
  const licensing = { personalHoldingsIn: jest.fn().mockResolvedValue(new Map()) };
  const devices = { devicesHeldBy: jest.fn().mockResolvedValue(new Map()) };
  const activations = { openPlansOfDevices: jest.fn().mockResolvedValue(new Map()) };
  const organization = { businessToday: jest.fn().mockResolvedValue(day) };
  const service = new PolicyCrossCheckService(
    repo as unknown as AccessRequestRepo,
    catalog as unknown as CatalogApi,
    licensing as unknown as LicensingApi,
    devices as unknown as DevicesApi,
    activations as unknown as LicensingDeviceActivationApi,
    organization as unknown as OrganizationReadApi,
  );
  return { service, repo, catalog, licensing, devices, activations, organization };
}

describe('PolicyCrossCheckService', () => {
  it.each(['ENFORCE', 'COLLECT'] as const)(
    '%s throws the same domain error without an unconfirmed mismatch being written',
    async (mode) => {
      const f = setup();
      f.licensing.personalHoldingsIn.mockResolvedValue(new Map([['request', ['held']]]));
      await expect(f.service.check(tx, { ...input([{ requestId: 'request' }]), mode })).rejects.toMatchObject({
        name: 'PolicyCrossCheckUnconfirmedError',
        mismatches: [expect.objectContaining({ requestId: 'request', questionCode: '1.2-08', systemResult: 'FAIL' })],
      });
    },
  );

  it.each(['SKIP', 'old-policy', 'REJECT', 'RETURN'] as const)(
    '%s does not read unrelated holdings',
    async (scenario) => {
      const f = setup();
      const body = input([{ requestId: 'request' }]);
      if (scenario === 'SKIP') {
        body.mode = 'SKIP';
        body.decision = 'RETURN';
      } else if (scenario === 'old-policy') body.answers = [{ itemCode: '1.2-04', answer: 'YES', check: 'PERSON' }];
      else body.decision = scenario;
      await expect(f.service.check(tx, body)).resolves.toEqual([]);
      expect(f.repo.findByIds).not.toHaveBeenCalled();
      expect(f.catalog.similarPlanIdsOf).not.toHaveBeenCalled();
      expect(f.licensing.personalHoldingsIn).not.toHaveBeenCalled();
      expect(f.devices.devicesHeldBy).not.toHaveBeenCalled();
    },
  );

  it('keeps a device-bound holding in the same rule and accepts confirmation without a note', async () => {
    const f = setup();
    f.devices.devicesHeldBy.mockResolvedValue(new Map([['employee-request', ['device']]]));
    f.activations.openPlansOfDevices.mockResolvedValue(new Map([['device', ['held']]]));
    const body = input([{ requestId: 'request' }]);
    await expect(f.service.check(tx, body)).rejects.toBeInstanceOf(PolicyCrossCheckUnconfirmedError);
    await expect(
      f.service.check(tx, { ...body, confirmations: [{ requestId: 'request', questionCode: '1.2-08' }] }),
    ).resolves.toEqual([
      expect.objectContaining({ systemResult: 'FAIL', heldPlanName: 'Held editor', groupName: 'Editors' }),
    ]);
  });

  it('does not allow an APPROVE caller to bypass an active question with SKIP', async () => {
    const f = setup();
    await expect(f.service.check(tx, { ...input([{ requestId: 'request' }]), mode: 'SKIP' })).rejects.toThrow(
      'Approval cross-checks cannot be skipped.',
    );
    expect(f.repo.findByIds).not.toHaveBeenCalled();
  });

  it('does not confuse another beneficiary of the same group Request', async () => {
    const f = setup([record('group', 'asked', 'a')]);
    f.licensing.personalHoldingsIn.mockResolvedValue(
      new Map([
        ['group:a', ['held']],
        ['group:b', []],
      ]),
    );
    const body = input([
      { requestId: 'group', lineEmployeeId: 'a' },
      { requestId: 'group', lineEmployeeId: 'b' },
    ]);
    const results = await f.service.check(tx, {
      ...body,
      confirmations: [{ requestId: 'group', lineEmployeeId: 'a', questionCode: '1.2-08' }],
    });
    expect(results.map((row) => [row.lineEmployeeId, row.systemResult])).toEqual([
      ['a', 'FAIL'],
      ['b', 'PASS'],
    ]);
    expect(f.licensing.personalHoldingsIn).toHaveBeenCalledWith(
      [
        { key: 'group:a', employeeId: 'a', planIds: ['held'] },
        { key: 'group:b', employeeId: 'b', planIds: ['held'] },
      ],
      day,
      tx,
    );
  });

  it('keeps six requests of one person separate across personal and device holdings', async () => {
    const records = Array.from({ length: 6 }, (_, n) => record(`r${n}`, `asked-${n}`, 'person'));
    const f = setup(records);
    f.catalog.similarPlanIdsOf.mockResolvedValue(
      new Map(
        records.map((row, n) => [row.planId, { planIds: [`held-${n}`], truncated: false, groupName: `Group ${n}` }]),
      ),
    );
    f.catalog.getPlanSummaries.mockResolvedValue(
      records.map((_row, n) => ({
        planId: `held-${n}`,
        planName: `Held ${n}`,
        applicationId: `app-${n}`,
        applicationName: 'Editor',
      })),
    );
    f.licensing.personalHoldingsIn.mockResolvedValue(new Map([['r2', ['held-2']]]));
    f.devices.devicesHeldBy.mockResolvedValue(new Map([['person', ['device']]]));
    f.activations.openPlansOfDevices.mockResolvedValue(new Map([['device', ['held-4']]]));
    const results = await f.service.check(tx, {
      ...input(records.map((row) => ({ requestId: row.id }))),
      confirmations: [
        { requestId: 'r2', questionCode: '1.2-08' },
        { requestId: 'r4', questionCode: '1.2-08' },
      ],
    });
    expect(results.map((row) => [row.requestId, row.systemResult])).toEqual([
      ['r0', 'PASS'],
      ['r1', 'PASS'],
      ['r2', 'FAIL'],
      ['r3', 'PASS'],
      ['r4', 'FAIL'],
      ['r5', 'PASS'],
    ]);
  });

  it.each([1, 20])('batch-%i uses one call per batched read and passes the caller transaction', async (count) => {
    const records = Array.from({ length: count }, (_, n) => record(`r${n}`));
    const f = setup(records);
    f.licensing.personalHoldingsIn.mockResolvedValue(new Map([['r0', ['held']]]));
    f.devices.devicesHeldBy.mockResolvedValue(new Map([['employee-r0', ['device']]]));
    f.activations.openPlansOfDevices.mockResolvedValue(new Map([['device', ['held']]]));
    const results = await f.service.check(tx, {
      ...input(records.map((row) => ({ requestId: row.id }))),
      confirmations: [{ requestId: 'r0', questionCode: '1.2-08' }],
    });
    expect(results).toHaveLength(count);
    for (const read of [
      f.repo.findByIds,
      f.catalog.similarPlanIdsOf,
      f.licensing.personalHoldingsIn,
      f.devices.devicesHeldBy,
      f.activations.openPlansOfDevices,
      f.catalog.getPlanSummaries,
      f.organization.businessToday,
    ]) {
      expect(read).toHaveBeenCalledTimes(1);
    }
    expect(f.repo.findByIds).toHaveBeenCalledWith(
      records.map((row) => row.id),
      tx,
    );
    expect(f.catalog.similarPlanIdsOf).toHaveBeenCalledWith(['asked'], { includeSameApplication: true }, tx);
    expect(f.activations.openPlansOfDevices).toHaveBeenCalledWith(['device'], tx);
    expect(f.devices.devicesHeldBy).toHaveBeenCalledWith(
      records.map((row) => `employee-${row.id}`),
      day,
      tx,
    );
  });

  it('returns DATA_MISSING for an uncatalogued request and never reads holdings', async () => {
    const f = setup([record('request', null)]);
    await expect(f.service.check(tx, input([{ requestId: 'request' }]))).resolves.toEqual([
      expect.objectContaining({ systemResult: 'PASS', factCode: 'DATA_MISSING' }),
    ]);
    expect(f.licensing.personalHoldingsIn).not.toHaveBeenCalled();
    expect(f.devices.devicesHeldBy).not.toHaveBeenCalled();
  });

  it('propagates a failed read instead of treating it as PASS', async () => {
    const f = setup();
    const unavailable = new Error('Catalog unavailable');
    f.catalog.similarPlanIdsOf.mockRejectedValue(unavailable);
    await expect(f.service.check(tx, input([{ requestId: 'request' }]))).rejects.toBe(unavailable);
  });
});
