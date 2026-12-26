import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { LicensingGhostSeatApi } from '../../licensing/public/licensing-ghost-seat.api';
import type { RuleSeat } from '../../licensing/public/licensing-ghost-seat.types';
import type { LicensingApi } from '../../licensing/public/licensing.api';
import type { NotificationsApi } from '../../notifications/public/notifications.api';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import type { PersonnelApi } from '../../personnel/public/personnel.api';
import type { GhostSeatRecord } from '../ghost-seat/ghost-seat.types';
import { DecisionReclaimService, REVOCATION_DUE_WORKING_DAYS_PARAMETER } from './decision-reclaim.service';
import { DecisionReminderService } from './decision-reminder.service';

describe('DecisionReclaimService revocation deadline', () => {
  it.each([
    ['2026-12-10', '2026-12-10', 5, [], '2026-12-16'],
    ['2026-12-12', '2026-12-12', 1, [], '2026-12-14'],
    ['2026-12-10', '2026-12-10', 5, ['2026-12-14'], '2026-12-17'],
    ['2026-12-10', '2026-12-16', 1, [], '2026-12-16'],
  ] as const)(
    'sets a deadline from %s (start %s, %s working days, holidays %j)',
    async (notBefore, start, count, holidays, dueOn) => {
      const getValue = jest.fn().mockResolvedValue(count);
      const parameters = { getValue, getNonWorkingDates: jest.fn().mockResolvedValue(new Set(holidays)) };
      const service = new DecisionReclaimService(
        {} as LicensingApi,
        {} as LicensingGhostSeatApi,
        parameters as unknown as OperatingParametersApi,
        {} as NotificationsApi,
        {} as PersonnelApi,
      );
      const tx = {} as DbTx;
      await expect(service.revocationTiming(tx, notBefore, start)).resolves.toEqual({ notBefore, dueOn });
      expect(getValue).toHaveBeenCalledWith(REVOCATION_DUE_WORKING_DAYS_PARAMETER, tx);
    },
  );

  // VD A-20 (D14-12): GHOST_SEAT_REVOCATION_GRACE_DAYS defaults to 0 (not_before = decidedOn); setting 7 shifts by +7 calendar days.
  it.each([
    ['default unset (0 days)', [], '2026-12-14'],
    ['configured to 7 days', [{ key: 'GHOST_SEAT_REVOCATION_GRACE_DAYS', value: 7 }], '2026-12-21'],
  ])(
    'VD A-20: computes ghost seat reclaim notBefore when grace is %s',
    async (_label, storedRows, expectedNotBefore) => {
      const parameters = new OperatingParametersApi(
        {
          currentRows: jest.fn().mockResolvedValue(storedRows),
          listNonWorkingDates: jest.fn().mockResolvedValue([]),
        } as never,
        {} as never,
      );
      const openRevocation = jest.fn().mockResolvedValue({ taskId: 'task-1' });
      const service = new DecisionReclaimService(
        { openRevocation } as unknown as LicensingApi,
        {} as LicensingGhostSeatApi,
        parameters,
        {} as NotificationsApi,
        {} as PersonnelApi,
      );
      const tx = {} as DbTx;
      const graceDays = await service.graceDays(tx);
      const opened = await service.open(
        tx,
        { employeeId: 'head-1' } as AuthenticatedPrincipal,
        { id: 'rec-1', returnCount: 0, revocationNotBefore: null } as GhostSeatRecord,
        { assignmentId: 'seat-1' } as RuleSeat,
        { reason: 'Unused', today: '2026-12-14', graceDays },
      );

      expect(opened.notBefore).toBe(expectedNotBefore);
      const openCalls = openRevocation.mock.calls as [
        DbTx,
        AuthenticatedPrincipal,
        { timing: { notBefore: string } },
      ][];
      expect(openCalls[0][2].timing.notBefore).toBe(expectedNotBefore);
    },
  );
});

describe('DecisionReminderService — Task 5a (#80, QĐ-110p): end ghost-seat exemptions when seat chain is no longer open', () => {
  const day = {
    organizationId: 'org-1',
    today: '2026-12-06',
    now: new Date('2026-12-06T08:00:00Z'),
    workingDays: 5,
    nonWorking: new Set<string>(),
  };

  function makeReminder(opts: { openExemptions: { id: string; seatChainId: string }[]; openChains: string[] }) {
    const endExpired = jest.fn().mockResolvedValue(0);
    const endByIds = jest.fn().mockResolvedValue(0);
    const exemptionsToRemind = jest.fn().mockResolvedValue([]);
    const listSeatsForRules = jest.fn().mockResolvedValue(opts.openChains.map((chainRootId) => ({ chainRootId })));
    const service = new DecisionReminderService(
      { run: jest.fn((fn: (tx: DbTx) => Promise<unknown>) => fn({} as DbTx)) } as never,
      {} as never,
      {
        endExpired,
        openExemptions: jest.fn().mockResolvedValue(opts.openExemptions),
        endByIds,
        exemptionsToRemind,
      } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    Object.assign(service, { licensing: { listSeatsForRules } });

    return { service, endByIds, listSeatsForRules };
  }

  it('VD-21: ends active exemption whose seatChainId is no longer open today', async () => {
    const { service, endByIds } = makeReminder({
      openExemptions: [{ id: 'ex-jira', seatChainId: 'chain-revoked' }],
      openChains: ['chain-other'],
    });

    await service.remindExemptions(day);

    expect(endByIds).toHaveBeenCalledWith(['ex-jira'], day.now);
  });

  it('VD-22: keeps active exemption whose seatChainId is still open today', async () => {
    const { service, endByIds } = makeReminder({
      openExemptions: [{ id: 'ex-open', seatChainId: 'chain-open' }],
      openChains: ['chain-open'],
    });

    await service.remindExemptions(day);

    expect(endByIds).not.toHaveBeenCalledWith(['ex-open'], expect.anything());
  });
});
