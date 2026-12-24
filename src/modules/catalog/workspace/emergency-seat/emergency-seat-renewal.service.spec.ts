import { EmergencySeatRenewalService } from './emergency-seat-renewal.service';

it('VD-15b ends an open reservation without checking capacity or carrying to a DRAFT period', async () => {
  const seat = {
    id: 'seat',
    subscriptionLineId: 'old-line',
    workspaceId: 'workspace',
    validFrom: '2027-01-10',
    validUntil: null,
    line: { workspaceId: 'workspace' },
    workspace: { responsibleItAdminEmployeeId: null },
  };
  const repo = {
    resumableSeats: jest.fn().mockResolvedValue([]),
    lockSeatsOfLines: jest.fn().mockResolvedValue([seat]),
    end: jest.fn(),
    insertCarried: jest.fn(),
  };
  const service = new EmergencySeatRenewalService(repo as never, { record: jest.fn() } as never, {} as never);
  const tx = {} as never;
  await service.carryToNextPeriod(tx, {
    previousLineIds: ['old-line'],
    startDate: '2028-01-01',
    nextStatus: 'DRAFT',
    nextLines: [{ renewedFromLineId: 'old-line', lineId: 'draft-line', planId: 'plan', quantity: 0 }],
    carrySeats: [{ planId: 'plan', from: '2028-01-01', untilExclusive: null }],
  });

  expect(repo.end).toHaveBeenCalledWith(tx, [seat.id], '2028-01-01', 'NO_NEXT_LINE');
  expect(repo.insertCarried).not.toHaveBeenCalled();
});
