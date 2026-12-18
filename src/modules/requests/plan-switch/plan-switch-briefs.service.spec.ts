import { PlanSwitchBriefsService } from './plan-switch-briefs.service';

it('loads source assignments and plans in batches and omits unavailable sources', async () => {
  const findAssignmentsByIds = jest.fn().mockResolvedValue([
    { id: 'seat-1', planId: 'plan-1' },
    { id: 'seat-2', planId: 'plan-1' },
    { id: 'seat-3', planId: 'plan-missing' },
  ]);
  const findPlanSeatTargets = jest.fn().mockResolvedValue([{ planId: 'plan-1', planName: 'Old plan' }]);
  const service = new PlanSwitchBriefsService({ findAssignmentsByIds } as never, { findPlanSeatTargets } as never);
  const result = await service.briefsOf([
    { requestId: 'r1', fromAssignmentId: 'seat-1' },
    { requestId: 'r2', fromAssignmentId: 'seat-2' },
    { requestId: 'r3', fromAssignmentId: 'seat-3' },
    { requestId: 'r4', fromAssignmentId: 'seat-missing' },
    { requestId: 'r5', fromAssignmentId: null },
  ]);

  expect(result).toEqual(
    new Map([
      ['r1', { fromAssignmentId: 'seat-1', fromPlan: { id: 'plan-1', name: 'Old plan' } }],
      ['r2', { fromAssignmentId: 'seat-2', fromPlan: { id: 'plan-1', name: 'Old plan' } }],
    ]),
  );
  expect(findAssignmentsByIds).toHaveBeenCalledTimes(1);
  expect(findAssignmentsByIds).toHaveBeenCalledWith(['seat-1', 'seat-2', 'seat-3', 'seat-missing']);
  expect(findPlanSeatTargets).toHaveBeenCalledTimes(1);
  expect(findPlanSeatTargets).toHaveBeenCalledWith(['plan-1', 'plan-missing']);
});
