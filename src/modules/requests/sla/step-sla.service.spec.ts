import { StepSlaService } from './step-sla.service';

describe('StepSlaService (M-3)', () => {
  function build() {
    const subjects = {
      openStepCandidates: jest.fn().mockResolvedValue([]),
      queueCandidates: jest.fn().mockResolvedValue([]),
      grantCandidates: jest.fn().mockResolvedValue([]),
    };
    const organizationReads = {
      getOrganization: jest.fn().mockResolvedValue({ id: 'org-1', timeZone: 'Asia/Ho_Chi_Minh' }),
      businessToday: jest.fn().mockResolvedValue('2027-03-04'),
    };
    const parameters = {
      getNonWorkingDates: jest.fn().mockResolvedValue(new Set<string>()),
    };
    const service = new StepSlaService(
      {} as never,
      subjects as never,
      {} as never,
      {} as never,
      organizationReads as never,
      parameters as never,
    );

    return { service, subjects };
  }

  it('skips grantCandidates when includeGrants is false while still sweeping steps and queue', async () => {
    const { service, subjects } = build();

    const skipped = await service.sweep(new Date('2027-03-04T03:00:00.000Z'), { includeGrants: false });

    expect(skipped).toEqual({
      workingDay: true,
      stepsReminded: 0,
      queueReminded: 0,
      grantsReminded: 0,
      failed: 0,
    });
    expect(subjects.openStepCandidates).toHaveBeenCalledTimes(1);
    expect(subjects.queueCandidates).toHaveBeenCalledTimes(1);
    expect(subjects.grantCandidates).not.toHaveBeenCalled();

    await service.sweep(new Date('2027-03-04T04:00:00.000Z'));
    expect(subjects.grantCandidates).toHaveBeenCalledTimes(1);
  });
});
