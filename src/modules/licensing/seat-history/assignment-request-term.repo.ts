import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { SeatTermOfRequest } from '../public/licensing-seat-month.types';

@Injectable()
export class AssignmentRequestTermRepo {
  constructor(private readonly prisma: PrismaService) {}

  async ofRequests(requestIds: readonly string[], tx?: DbTx): Promise<SeatTermOfRequest[]> {
    if (requestIds.length === 0) return [];
    return (tx ?? this.prisma).$queryRaw<SeatTermOfRequest[]>`
      SELECT DISTINCT ON (t.request_id, a.employee_id)
             t.request_id::text AS "requestId", a.employee_id::text AS "employeeId",
             a.granted_on::text AS "grantedOn", a.expected_end_date::text AS "expectedEndDate"
        FROM provisioning_tasks t
        JOIN license_assignments a ON a.id = t.assignment_id
       WHERE t.request_id = ANY(${[...requestIds]}::uuid[])
         AND t.kind = 'GRANT' AND t.status NOT IN ('CANCELLED', 'FAILED', 'CLOSED_FAILED')
         AND a.kind = 'PERSONAL' AND a.failed_at IS NULL AND a.cancelled_at IS NULL
       ORDER BY t.request_id, a.employee_id, t.created_at DESC, t.id DESC`;
  }
}
