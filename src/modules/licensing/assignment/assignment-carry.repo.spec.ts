import { AssignmentCarryRepo } from './assignment-carry.repo';

describe('AssignmentCarryRepo.carry', () => {
  it('VD-21 carries the role-right fields and leaves granted_on empty', async () => {
    const execute = jest.fn<Promise<number>, [TemplateStringsArray, ...unknown[]]>().mockResolvedValue(1);
    const repo = new AssignmentCarryRepo();

    await repo.carry({ $executeRaw: execute } as never, {
      assignmentIds: ['origin'],
      nextSubscriptionId: 'next',
      startDate: '2027-01-01',
      actorAppUserId: 'actor',
    });

    const insert = execute.mock.calls[0][0].join('?');
    expect(insert).toContain('role_right, role_right_origin_id, role_right_lot_id');
    expect(insert).toMatch(/a\.role_right,\s*a\.role_right_origin_id,\s*a\.role_right_lot_id/);
    expect(insert).not.toContain('granted_on');
  });
});
