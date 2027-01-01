import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { SeatTermOfRequest } from '../public/licensing-seat-month.types';
import { MAX_ASSIGNMENT_CHAIN_DEPTH, renewalCarryTails } from './renewal-carry-chain.repo';

@Injectable()
export class AssignmentRequestTermRepo {
  constructor(private readonly prisma: PrismaService) {}

  async ofRequests(requestIds: readonly string[], tx?: DbTx): Promise<SeatTermOfRequest[]> {
    if (requestIds.length === 0) return [];
    return (tx ?? this.prisma).$queryRaw<SeatTermOfRequest[]>`
      SELECT DISTINCT ON (t.request_id, a.employee_id)
             t.request_id::text AS "requestId", a.employee_id::text AS "employeeId",
             a.granted_on::text AS "grantedOn", tail.expected_end_date::text AS "expectedEndDate"
        FROM provisioning_tasks t
        JOIN license_assignments a ON a.id = t.assignment_id
        JOIN LATERAL (${renewalCarryTails(Prisma.sql`ARRAY[a.id]`)}) tail ON true
       WHERE t.request_id = ANY(${[...requestIds]}::uuid[])
         AND t.kind = 'GRANT' AND t.status NOT IN ('CANCELLED', 'FAILED', 'CLOSED_FAILED')
         AND a.kind = 'PERSONAL'
       ORDER BY t.request_id, a.employee_id, t.created_at DESC, t.id DESC`;
  }

  /** Original grant beneficiaries whose right ended, even if paid access has time left. */
  endedGrantBeneficiaries(requestIds: readonly string[], transferredAssignmentIds: readonly string[], tx?: DbTx) {
    if (requestIds.length === 0) return Promise.resolve([]);
    return (tx ?? this.prisma).$queryRaw<Array<{ requestId: string; employeeId: string }>>`
      WITH RECURSIVE chain AS (
        SELECT t.request_id, a.id, a.employee_id, 0 AS depth
          FROM provisioning_tasks t JOIN license_assignments a ON a.id = t.assignment_id
         WHERE t.request_id = ANY(${[...requestIds]}::uuid[]) AND t.kind = 'GRANT' AND t.status = 'COMPLETED'
        UNION ALL
        SELECT c.request_id, n.id, c.employee_id, c.depth + 1
          FROM chain c JOIN license_assignments n ON n.predecessor_id = c.id AND n.employee_id = c.employee_id
         WHERE n.failed_at IS NULL AND c.depth < ${MAX_ASSIGNMENT_CHAIN_DEPTH}
      )
      SELECT DISTINCT c.request_id::text AS "requestId", c.employee_id::text AS "employeeId"
        FROM chain c
       WHERE c.id = ANY(${[...transferredAssignmentIds]}::uuid[])
          OR EXISTS (SELECT 1 FROM provisioning_tasks t
                      WHERE t.assignment_id = c.id AND t.kind = 'REVOKE' AND t.status = 'COMPLETED')
          OR EXISTS (SELECT 1 FROM license_assignment_in_place_switches s WHERE s.source_assignment_id = c.id)`;
  }
}
