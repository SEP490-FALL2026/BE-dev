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
      roleRight: false,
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

  it('sets roleRight: true on both seat readers for a RENEWAL_CARRY row with role_right = true', async () => {
    const base = {
      subscriptionId: 'subscription',
      planId: 'plan',
      employeeId: 'employee',
      kind: 'PERSONAL',
      owningDepartmentId: null,
      predecessorId: null,
      validFrom: new Date('2027-03-01'),
      grantedOn: null,
      validUntil: null,
      expectedEndDate: null,
    };
    const prisma = {
      licenseAssignment: {
        findMany: jest.fn().mockResolvedValue([
          { ...base, id: 'rr-carry', source: 'RENEWAL_CARRY', roleRight: true },
          { ...base, id: 'normal', source: 'BASELINE', roleRight: false },
        ]),
      },
    } as unknown as PrismaService;
    const chains = { grantsOfChains: jest.fn().mockResolvedValue(new Map()) } as unknown as AssignmentChainRepo;
    const repo = new AssignmentSeatMonthRepo(prisma, chains);

    const ofMonth = await repo.seatsOfPlans(['plan'], '2027-03-01', '2027-04-01');
    const inForce = await repo.seatsInForceOfPlans(['plan'], '2027-03-15');

    expect(ofMonth.find((s) => s.assignmentId === 'rr-carry')?.roleRight).toBe(true);
    expect(ofMonth.find((s) => s.assignmentId === 'normal')?.roleRight).toBeUndefined();
    expect(inForce.find((s) => s.assignmentId === 'rr-carry')?.roleRight).toBe(true);
    expect(inForce.find((s) => s.assignmentId === 'normal')?.roleRight).toBeUndefined();
  });
});
