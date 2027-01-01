import type { PrismaService } from '../../../../infrastructure/database/prisma.service';
import { GhostSeatRevocationOverdueRepo } from './ghost-seat-revocation-overdue.repo';

describe('GhostSeatRevocationOverdueRepo', () => {
  it('filters late live tasks, leaves ordinary departure reminders to their job, and classifies the active reasons', async () => {
    const dueOn = new Date('2026-12-24T00:00:00.000Z');
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 'task',
        assignmentId: 'assignment',
        claimedByAppUserId: null,
        assignment: { employeeId: 'employee', planId: 'plan' },
        dueOn,
        reasons: [{ source: 'GHOST_SEAT' }, { source: 'ABRUPT_DEPARTURE' }],
      },
    ]);
    const repo = new GhostSeatRevocationOverdueRepo({ provisioningTask: { findMany } } as unknown as PrismaService);
    const cutoff = { lt: new Date('2026-12-25T00:00:00.000Z') };

    await expect(repo.page('organization', '2026-12-25', 'cursor', 200)).resolves.toEqual([
      {
        id: 'task',
        assignmentId: 'assignment',
        claimedByAppUserId: null,
        assignment: { employeeId: 'employee', planId: 'plan' },
        dueOn: '2026-12-24',
        hasOverdueGhostSeat: true,
        hasGhostSeatDeparture: true,
      },
    ]);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizationId: 'organization',
          kind: 'REVOKE',
          dueOn: cutoff,
          status: { notIn: ['COMPLETED', 'CLOSED_FAILED', 'CANCELLED'] },
          id: { gt: 'cursor' },
          reasons: {
            none: {
              source: { in: ['DEPARTURE', 'ABRUPT_DEPARTURE'] },
              withdrawnAt: null,
              OR: [{ referenceKind: null }, { referenceKind: { not: 'GHOST_SEAT_RECOMMENDATION' } }],
            },
          },
        },
        select: expect.objectContaining({
          reasons: {
            where: {
              OR: [
                { source: 'GHOST_SEAT', withdrawnAt: null, dueOn: cutoff },
                {
                  source: { in: ['DEPARTURE', 'ABRUPT_DEPARTURE'] },
                  withdrawnAt: null,
                  referenceKind: 'GHOST_SEAT_RECOMMENDATION',
                },
              ],
            },
            select: { source: true },
          },
        }) as unknown,
        orderBy: { id: 'asc' },
        take: 200,
      }),
    );
  });
});
