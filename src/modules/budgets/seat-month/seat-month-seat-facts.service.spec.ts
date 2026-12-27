import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { LicensingSeatMonthApi } from '../../licensing/public/licensing-seat-month.api';
import type { SeatOfMonth } from '../../licensing/public/licensing-seat-month.types';
import type { OrganizationHistoryApi } from '../../organization/public/organization-history.api';
import { SeatMonthSeatFactsService } from './seat-month-seat-facts.service';

const seat = (extra: Partial<SeatOfMonth> = {}): SeatOfMonth => ({
  assignmentId: 'asg-1',
  subscriptionId: 'sub-1',
  planId: 'plan-1',
  employeeId: 'emp-1',
  kind: 'PERSONAL',
  owningDepartmentId: null,
  heldFrom: '2026-12-01',
  heldUntil: null,
  requestId: null,
  previousRequestId: null,
  renewedEnd: null,
  ...extra,
});

describe('SeatMonthSeatFactsService', () => {
  it('excludes roleRight seats before loading placements or building seat-month inputs', async () => {
    const history = {
      getPlacementsBetween: jest
        .fn()
        .mockResolvedValue([
          { employeeId: 'emp-eng', departmentId: 'dept-eng', validFrom: '2026-01-01', validTo: null },
        ]),
    };
    const service = new SeatMonthSeatFactsService(
      {} as unknown as LicensingSeatMonthApi,
      history as unknown as OrganizationHistoryApi,
      {} as never,
    );

    const result = await service.toCharge(
      {} as DbTx,
      '2026-12-01',
      [
        seat({ assignmentId: 'asg-eng', employeeId: 'emp-eng' }),
        seat({ assignmentId: 'asg-rr', employeeId: 'emp-approver', roleRight: true }),
      ],
      new Map(),
      new Map(),
    );

    expect(history.getPlacementsBetween).toHaveBeenCalledWith(
      ['emp-eng'],
      '2026-12-01',
      '2027-01-01',
      expect.anything(),
    );
    expect(result.map((item) => item.assignmentId)).toEqual(['asg-eng']);
  });
});
