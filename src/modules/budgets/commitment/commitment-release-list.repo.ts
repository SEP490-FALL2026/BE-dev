import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import { commitmentPageWhere } from '../budget/commitment-release.policy';

type Filters = Parameters<typeof commitmentPageWhere>[0];
export type CommitmentPageFilter = Filters & {
  heldOnly?: boolean;
  excludeRequestIds?: readonly string[];
  skip: number;
  take: number;
};

export async function heldRequestIdsOf(prisma: PrismaService, filter: Filters): Promise<string[]> {
  const rows = await prisma.budgetCommitment.groupBy({
    by: ['requestId'],
    where: { AND: [commitmentPageWhere(filter), { state: 'HELD' }] },
  });
  return rows.map(({ requestId }) => requestId);
}

export async function commitmentPage(prisma: PrismaService, filter: CommitmentPageFilter) {
  const where = {
    AND: [commitmentPageWhere(filter), filter.heldOnly ? { state: 'HELD' as const } : {}],
    ...(filter.excludeRequestIds ? { requestId: { notIn: [...filter.excludeRequestIds] } } : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.budgetCommitment.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: filter.skip,
      take: filter.take,
    }),
    prisma.budgetCommitment.count({ where }),
  ]);
  return { rows, total };
}
