import { resolveK1AnnualMonthAllocations } from './k1-annual-confirmation.policy';

describe('k1-annual-confirmation.policy', () => {
  it('returns undefined when fallbackCostCenterId already exists', () => {
    expect(
      resolveK1AnnualMonthAllocations({
        serviceMonth: '2026-11-01',
        segments: [
          {
            assignmentId: 'a-1',
            requestId: 'req-1',
            owningDepartmentId: 'dept-a',
            billingAnchorOn: '2026-11-05',
            endedOn: null,
          },
        ],
        costCenterByDepartment: new Map([['dept-a', 'cc-a']]),
        fallbackCostCenterId: 'cc-a',
        primaryRequestId: 'req-1',
      }),
    ).toBeUndefined();
  });

  it('assigns all 12 service months to the first segment cost center when fallbackCostCenterId is null', () => {
    const allocations = resolveK1AnnualMonthAllocations({
      serviceMonth: '2026-11-01',
      segments: [
        {
          assignmentId: 'a-1',
          requestId: 'req-1',
          owningDepartmentId: 'dept-a',
          billingAnchorOn: '2026-11-05',
          endedOn: null,
        },
      ],
      costCenterByDepartment: new Map([['dept-a', 'cc-a']]),
      fallbackCostCenterId: null,
      primaryRequestId: 'req-1',
    });

    expect(allocations).toHaveLength(12);
    expect(allocations?.every((a) => a.costCenterId === 'cc-a' && a.requestId === 'req-1')).toBe(true);
    expect(allocations?.[0]?.month).toBe('2026-11-01');
    expect(allocations?.[11]?.month).toBe('2027-10-01');
  });
});
