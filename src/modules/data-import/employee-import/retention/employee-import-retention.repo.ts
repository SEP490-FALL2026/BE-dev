import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client';
import type { BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';

export const EMPLOYEE_IMPORT_RETENTION_BATCH = 5000;

@Injectable()
export class EmployeeImportRetentionRepo {
  /** Deletes up to one batch of raw rows from employee imports closed strictly before `cutoff` in the organization's time zone. */
  deleteClosedBefore(tx: DbTx, organizationId: string, cutoff: BusinessDate, timeZone: string): Promise<number> {
    return tx.$executeRaw(Prisma.sql`
      DELETE FROM employee_import_rows WHERE (import_id, line_number) IN (
        SELECT r.import_id, r.line_number
          FROM employee_import_rows r
          JOIN employee_imports i ON i.id = r.import_id
         WHERE i.organization_id = ${organizationId}::uuid
           AND (
             (i.status = 'COMPLETED' AND i.confirmed_at < (${cutoff}::date::timestamp AT TIME ZONE ${timeZone}))
             OR (i.status = 'CANCELLED' AND i.cancelled_at < (${cutoff}::date::timestamp AT TIME ZONE ${timeZone}))
             OR (i.status = 'PREVIEW' AND i.expires_at < (${cutoff}::date::timestamp AT TIME ZONE ${timeZone}))
           )
         ORDER BY r.import_id, r.line_number
         LIMIT ${EMPLOYEE_IMPORT_RETENTION_BATCH}
         FOR UPDATE OF r SKIP LOCKED)`);
  }
}
