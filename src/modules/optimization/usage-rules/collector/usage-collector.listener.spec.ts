import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { CollectorUsageListeners } from '../../../usage/public/usage.extension-points';
import type { GhostSeatDecisionRepo } from '../../ghost-seat/ghost-seat-decision.repo';
import type { GhostSeatRepo } from '../../ghost-seat/ghost-seat.repo';
import type { GhostSeatService } from '../../ghost-seat/ghost-seat.service';
import type { LicensingUsageApi } from '../../../licensing/public/licensing-usage.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { UsageEvidenceApi } from '../../../usage/public/usage-evidence.api';
import { UsageNegationService } from '../usage-negation.service';
import type { UsageRulesRepo } from '../usage-rules.repo';
import { UsageCollectorListener } from './usage-collector.listener';

const TX = {} as DbTx;

describe('UsageCollectorListener and UsageNegationService.negateForPeople (SPEC §4.2)', () => {
  it('locks usage-evidence outside the savepoint before running negateForPeople inside rules.fenced', async () => {
    const order: string[] = [];
    const listeners = new CollectorUsageListeners();
    const lockUsageEvidence = jest.fn(() => {
      order.push('lock');

      return Promise.resolve();
    });
    const fenced = jest.fn(async (_tx: DbTx, work: () => Promise<void>) => {
      order.push('fenced:start');
      await work();
      order.push('fenced:end');

      return { kept: true as const };
    });
    const negateForPeople = jest.fn(() => {
      order.push('negate');

      return Promise.resolve(1);
    });
    const listener = new UsageCollectorListener({ negateForPeople } as unknown as UsageNegationService, listeners, {
      lockUsageEvidence,
      fenced,
    } as unknown as UsageRulesRepo);
    listener.onModuleInit();

    await listeners.emit(TX, { applicationIds: ['app-1', 'app-2'], employeeIds: ['emp-1'] });

    expect(order).toEqual(['lock', 'fenced:start', 'negate', 'fenced:end']);
    expect(lockUsageEvidence).toHaveBeenCalledWith(TX, [
      { applicationId: 'app-1', employeeId: 'emp-1' },
      { applicationId: 'app-2', employeeId: 'emp-1' },
    ]);
    expect(negateForPeople).toHaveBeenCalledWith(
      TX,
      { applicationIds: ['app-1', 'app-2'], employeeIds: ['emp-1'] },
      expect.any(Date),
    );
  });

  it('does nothing when applicationIds or employeeIds is empty', async () => {
    const listeners = new CollectorUsageListeners();
    const lockUsageEvidence = jest.fn();
    const fenced = jest.fn();
    const negateForPeople = jest.fn();
    const listener = new UsageCollectorListener({ negateForPeople } as unknown as UsageNegationService, listeners, {
      lockUsageEvidence,
      fenced,
    } as unknown as UsageRulesRepo);
    listener.onModuleInit();

    await listeners.emit(TX, { applicationIds: [], employeeIds: ['emp-1'] });
    await listeners.emit(TX, { applicationIds: ['app-1'], employeeIds: [] });

    expect(lockUsageEvidence).not.toHaveBeenCalled();
    expect(fenced).not.toHaveBeenCalled();
    expect(negateForPeople).not.toHaveBeenCalled();
  });

  it('logs and swallows a rule error rolled back by rules.fenced', async () => {
    const listeners = new CollectorUsageListeners();
    const lockUsageEvidence = jest.fn().mockResolvedValue(undefined);
    const fenced = jest.fn().mockResolvedValue({ kept: false as const, error: new Error('boom') });
    const listener = new UsageCollectorListener(
      { negateForPeople: jest.fn() } as unknown as UsageNegationService,
      listeners,
      { lockUsageEvidence, fenced } as unknown as UsageRulesRepo,
    );
    const errorSpy = jest
      .spyOn((listener as unknown as { logger: { error: (msg: string) => void } }).logger, 'error')
      .mockImplementation(() => undefined);
    listener.onModuleInit();

    await expect(listeners.emit(TX, { applicationIds: ['app-1'], employeeIds: ['emp-1'] })).resolves.toBeUndefined();
    expect(errorSpy).toHaveBeenCalledTimes(1);
    errorSpy.mockRestore();
  });

  it('VD-23(d): negateForPeople returns 0 without querying when employeeIds or applicationIds is empty', async () => {
    const repo = {
      unclosedUsageIdsOfPeople: jest.fn(),
      lockMany: jest.fn(),
    };
    const organizationReads = { getOrganization: jest.fn(), businessToday: jest.fn() };
    const usage = { evidenceFor: jest.fn() };
    const licensingUsage = { listAssignmentIntervals: jest.fn() };
    const service = new UsageNegationService(
      repo as unknown as GhostSeatRepo,
      {} as unknown as GhostSeatDecisionRepo,
      {} as unknown as GhostSeatService,
      usage as unknown as UsageEvidenceApi,
      licensingUsage as unknown as LicensingUsageApi,
      organizationReads as unknown as OrganizationReadApi,
    );

    expect(
      await service.negateForPeople(
        TX,
        { applicationIds: ['app-1'], employeeIds: [] },
        new Date('2026-12-15T08:00:00Z'),
      ),
    ).toBe(0);
    expect(
      await service.negateForPeople(
        TX,
        { applicationIds: [], employeeIds: ['emp-1'] },
        new Date('2026-12-15T08:00:00Z'),
      ),
    ).toBe(0);
    expect(organizationReads.getOrganization).not.toHaveBeenCalled();
    expect(repo.unclosedUsageIdsOfPeople).not.toHaveBeenCalled();
    expect(repo.lockMany).not.toHaveBeenCalled();
    expect(usage.evidenceFor).not.toHaveBeenCalled();
    expect(licensingUsage.listAssignmentIntervals).not.toHaveBeenCalled();
  });
});
