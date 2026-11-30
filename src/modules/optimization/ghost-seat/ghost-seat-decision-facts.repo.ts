import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';

@Injectable()
export class GhostSeatDecisionFactsRepo {
  constructor(private readonly prisma: PrismaService) {}

  async unusedSeatsAwaitingDecision(organizationId: string, employeeIds: readonly string[]) {
    if (employeeIds.length === 0) return [];
    const rows = await this.prisma.ghostSeatRecommendation.findMany({
      where: {
        organizationId,
        group: { in: ['G3', 'G4'] },
        state: { in: ['AWAITING_DECISION', 'RETURNED_TO_HEAD'] },
        employeeId: { in: [...employeeIds] },
        assignmentId: { not: null },
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      select: { employeeId: true, planId: true, assignmentId: true, updatedAt: true },
    });
    return rows.flatMap((row) =>
      row.employeeId && row.assignmentId
        ? [{ ...row, employeeId: row.employeeId, assignmentId: row.assignmentId }]
        : [],
    );
  }
}
