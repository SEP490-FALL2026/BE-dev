import { WorkspaceEmergencySeatService } from './workspace-emergency-seat.service';

it('VD-46(d) stops occupiedThrough at the last day before an interval gap', async () => {
  const row = { workspaceId: 'workspace', subscriptionId: 'period', planId: 'plan', planName: 'Standard' };
  const repo = {
    currentOf: jest.fn().mockResolvedValue([
      { ...row, subscriptionLineId: 'first', validFrom: '2027-01-10', validUntil: '2027-01-12' },
      { ...row, subscriptionLineId: 'second', validFrom: '2027-01-13', validUntil: null },
    ]),
  };
  const service = new WorkspaceEmergencySeatService({} as never, repo as never, {} as never);
  expect((await service.viewsOf(['workspace'], '2027-01-10')).get('workspace')).toMatchObject({
    id: 'first',
    occupiedThrough: '2027-01-11',
  });
});
