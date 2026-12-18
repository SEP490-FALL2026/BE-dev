import { Injectable } from '@nestjs/common';
import type { BudgetProposalState, BudgetVersionState } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';

interface CostCenter {
  id: string;
  code: string;
}

interface CyclePair {
  year: number;
  costCenterId: string;
  code: string;
  openedAt: Date;
  submissionDeadline: Date;
  decisionDeadline: Date;
  proposalState: BudgetProposalState | null;
  latestVersionState: BudgetVersionState | null;
}

type PageRow = (CyclePair | { year: null }) & { total: bigint };

@Injectable()
export class DepartmentCyclesRepo {
  constructor(private readonly prisma: PrismaService) {}

  async page(input: {
    organizationId: string;
    costCenters: readonly CostCenter[];
    currentId: string | null;
    wholeCompany: boolean;
    skip: number;
    take: number;
  }): Promise<{ rows: CyclePair[]; total: number }> {
    const { organizationId, costCenters, currentId, wholeCompany, skip, take } = input;
    const results = await this.prisma.$queryRaw<PageRow[]>`
      WITH centers AS (
        SELECT * FROM jsonb_to_recordset(${JSON.stringify(costCenters)}::jsonb) AS cc(id uuid, code text)
      ), cycles AS (
        SELECT year, opened_at, submission_deadline, decision_deadline
          FROM budget_cycles
         WHERE organization_id = ${organizationId}::uuid AND opened_at IS NOT NULL
      ), visible AS (
        SELECT c.*, cc.id AS cost_center_id, cc.code, proposal.state AS proposal_state, version.state AS version_state
          FROM cycles c CROSS JOIN centers cc
          LEFT JOIN LATERAL (
            SELECT p.state FROM budget_proposals p
             WHERE p.organization_id = ${organizationId}::uuid AND p.year = c.year AND p.cost_center_id = cc.id
             ORDER BY p.submitted_at DESC, p.id ASC LIMIT 1
          ) proposal ON TRUE
          LEFT JOIN LATERAL (
            SELECT v.state FROM budget_versions v
             WHERE v.organization_id = ${organizationId}::uuid AND v.year = c.year AND v.cost_center_id = cc.id
               AND v.detached_at IS NULL AND (${wholeCompany} OR v.state IN ('APPROVED_AWAITING_ISSUE', 'APPROVED'))
             ORDER BY v.number DESC LIMIT 1
          ) version ON TRUE
         WHERE proposal.state IS NOT NULL OR version.state IS NOT NULL
      ), pairs AS (
        SELECT * FROM visible
        UNION ALL
        SELECT c.*, cc.id, cc.code, NULL, NULL
          FROM cycles c JOIN centers cc ON cc.id = ${currentId}::uuid
         WHERE NOT EXISTS (SELECT 1 FROM visible p WHERE p.year = c.year)
      ), counted AS (
        SELECT count(*) AS total FROM pairs
      ), selected AS (
        SELECT * FROM pairs ORDER BY year DESC, code ASC, cost_center_id ASC OFFSET ${skip} LIMIT ${take}
      )
      SELECT p.year, p.cost_center_id AS "costCenterId", p.code, p.opened_at AS "openedAt",
             p.submission_deadline AS "submissionDeadline", p.decision_deadline AS "decisionDeadline",
             p.proposal_state AS "proposalState", p.version_state AS "latestVersionState", counted.total
        FROM counted LEFT JOIN selected p ON TRUE
       ORDER BY p.year DESC, p.code ASC, p.cost_center_id ASC`;
    return { rows: results.filter((row) => row.year !== null), total: Number(results[0]?.total ?? 0n) };
  }
}
