import type { WorkspaceRecord } from '../workspace.types';
import { EmergencyLineFullError, EmergencyLineNotServingError } from '../workspace.errors';
import { emergencySeatWriteError } from './emergency-seat.errors';
import type { EmergencyLine } from './emergency-seat.policy';
import { EmergencySeatWriter } from './emergency-seat-writer.service';

const DAY = '2027-01-10';

function setup(provisioningType: string, fits: boolean) {
  const line: EmergencyLine = {
    id: 'line',
    subscriptionId: 'subscription',
    planId: 'plan',
    workspaceId: 'workspace',
    provisioningType,
    ledgerOpenedOn: '2027-01-01',
    closedOn: null,
    period: { status: 'ACTIVE', kind: 'TERM', startDate: '2027-01-01', endDate: '2027-12-31' },
  };
  const repo = {
    currentOf: jest.fn().mockResolvedValue([]),
    resumableSeats: jest.fn().mockResolvedValue([]),
    line: jest.fn().mockResolvedValue(line),
    chain: jest.fn().mockResolvedValue({
      periods: new Map([['subscription', { ...line.period, renewedById: null }]]),
      lines: new Map([['subscription:plan', line]]),
    }),
    lockChain: jest.fn().mockResolvedValue(undefined),
    lockWorkspaceSeats: jest.fn().mockResolvedValue(undefined),
    end: jest.fn().mockResolvedValue(undefined),
    insert: jest.fn().mockResolvedValue(undefined),
    lineFits: jest.fn().mockResolvedValue(fits),
  };
  const input = {
    current: { id: 'workspace' } as WorkspaceRecord,
    next: { identity: 'breakglass', holderEmployeeId: 'admin', lastReviewedOn: DAY, occupiesSeat: true },
    subscriptionLineId: 'line',
    today: DAY,
  };
  return { writer: new EmergencySeatWriter(repo as never), repo, input };
}

it('VD-4(d) rejects a K4 line even when the repository returns it', async () => {
  const { writer, repo, input } = setup('K4', true);
  const result = await writer.applyChange({} as never, input).catch((error: unknown) => error);
  expect(result).toBeInstanceOf(EmergencyLineNotServingError);
  expect(repo.insert).not.toHaveBeenCalled();
});

it('VD-28b refuses from the shared capacity check before issuing an insert', async () => {
  const { writer, repo, input } = setup('K2', false);
  await expect(writer.applyChange({} as never, input)).rejects.toBeInstanceOf(EmergencyLineFullError);
  expect(repo.lineFits).toHaveBeenCalledWith({}, { lineId: 'line', from: DAY, untilExclusive: null });
  expect(repo.insert).not.toHaveBeenCalled();
});

it('VD-33(b) maps exactly the emergency interval exclusion constraint', () => {
  expect(emergencySeatWriteError({ code: '23P01', constraint: 'workspace_emergency_seats_no_overlap' })).toBeInstanceOf(
    EmergencyLineFullError,
  );
  const other = { code: '23P01', constraint: 'workspace_emergency_seats_no_overlap_other' };
  expect(emergencySeatWriteError(other)).toBe(other);
});

it('VD-46(e) maps the database capacity constraint from an interval insert', async () => {
  const { writer, repo, input } = setup('K2', true);
  repo.insert.mockRejectedValue({ code: '23514', constraint: 'workspace_emergency_seats_capacity' });
  await expect(writer.applyChange({} as never, input)).rejects.toBeInstanceOf(EmergencyLineFullError);
});
