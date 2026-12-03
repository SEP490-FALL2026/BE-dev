import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { AssignmentChainRepo } from './assignment-chain.repo';
import { AssignmentSeatMonthRepo } from './assignment-seat-month.repo';

describe('AssignmentSeatMonthRepo', () => {
  it('loads a continuing request without a grant date and omits an initial request waiting for grant', async () => {
    const seat = {
      subscriptionId: 'subscription',
      planId: 'plan',
      employeeId: 'employee',
      kind: 'PERSONAL',
      source: 'REQUEST',
      owningDepartmentId: null,
      validFrom: new Date('2027-03-15'),
      grantedOn: null,
      validUntil: null,
      expectedEndDate: new Date('2027-06-15'),
    };
    const prisma = {
      licenseAssignment: {
        findMany: jest.fn().mockResolvedValue([
          { ...seat, id: 'initial', predecessorId: null },
          { ...seat, id: 'renewal', predecessorId: 'prior-seat' },
        ]),
      },
    } as unknown as PrismaService;
    const chains = {
      grantsOfChains: jest
        .fn()
        .mockResolvedValue(
          new Map([['renewal', { requestId: 'r2', previousRequestId: 'r1', renewedEnd: '2027-03-15' }]]),
        ),
    } as unknown as AssignmentChainRepo;
    const repo = new AssignmentSeatMonthRepo(prisma, chains);
    const renewal = {
      assignmentId: 'renewal',
      requestId: 'r2',
      previousRequestId: 'r1',
      renewedEnd: '2027-03-15',
      heldFrom: '2027-03-15',
    };

    await expect(repo.seatsInForceOfPlans(['plan'], '2027-03-15')).resolves.toMatchObject([renewal]);
    await expect(repo.seatsOfPlans(['plan'], '2027-03-01', '2027-04-01')).resolves.toMatchObject([renewal]);
  });
});
