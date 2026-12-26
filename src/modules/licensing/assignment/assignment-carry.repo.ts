import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { Prisma } from '../../../generated/prisma/client';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

/**
 * The carrying of seats to the next period of a subscription (`QĐ-35c`) and the taking of it back: each new seat names the one it
 * continues. The one writer of the `RENEWAL_CARRY` rows, for the seats held when a renewal is recorded and for a seat granted after
 * the next period was recorded ahead. The database keeps the seats bought (INV-01) and the one seat of a person (INV-02).
 */
@Injectable()
export class AssignmentCarryRepo {
  /**
   * Carries each seat from the latest of the period start, seat start, and grant day, preserving its link, terms and flags. The
   * predecessor ends that day. When that leaves the predecessor with no days, it is cancelled in the same write.
   */
  async carry(
    tx: DbTx,
    input: {
      assignmentIds: readonly string[];
      nextSubscriptionId: string;
      startDate: BusinessDate;
      actorAppUserId: string;
    },
  ): Promise<number> {
    if (input.assignmentIds.length === 0) return 0;
    const ids = [...input.assignmentIds];
    const carryStart = Prisma.sql`GREATEST(${input.startDate}::date, a.valid_from, a.granted_on)`;
    const eligible = Prisma.sql`(a.valid_until IS NULL OR (a.valid_from < ${input.startDate}::date AND a.valid_until > ${carryStart}))
                              AND (a.expected_end_date IS NULL OR a.expected_end_date >= ${carryStart})`;
    const inserted = await tx.$executeRaw`
      INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
             account_identifier, normalized_account_identifier, reason, cost_center_id, owning_department_id, valid_from,
             valid_from_basis, valid_until, expected_end_date, predecessor_id, created_by_app_user_id, is_machine_account,
             machine_account_note, role_right, role_right_origin_id, role_right_lot_id)
      SELECT gen_random_uuid(), a.organization_id, a.kind, 'RENEWAL_CARRY', a.plan_id, ${input.nextSubscriptionId}::uuid,
             a.employee_id, a.account_identifier, a.normalized_account_identifier, a.reason, a.cost_center_id,
             a.owning_department_id, ${carryStart}, 'RECORDED',
             CASE WHEN a.valid_until > ${carryStart} THEN a.valid_until END, a.expected_end_date, a.id,
             ${input.actorAppUserId}::uuid, a.is_machine_account, a.machine_account_note, a.role_right, a.role_right_origin_id, a.role_right_lot_id
        FROM license_assignments a
       WHERE a.id = ANY(${ids}::uuid[]) AND ${eligible}
       ORDER BY a.valid_from, a.id`;
    await tx.$executeRaw`
      UPDATE license_assignments a
         SET valid_until = ${carryStart},
             cancelled_at = CASE WHEN a.valid_from = ${carryStart} THEN now() ELSE a.cancelled_at END
       WHERE a.id = ANY(${ids}::uuid[]) AND ${eligible}`;

    return inserted;
  }

  /** Ends the open interval for rights left in the old period by automatic renewal. */
  async endUncarriedOn(tx: DbTx, assignmentIds: readonly string[], day: BusinessDate): Promise<void> {
    if (assignmentIds.length === 0) return;
    await tx.$executeRaw`
      UPDATE license_assignments SET valid_until = ${day}::date
       WHERE id = ANY(${[...assignmentIds]}::uuid[]) AND valid_from < ${day}::date
         AND (valid_until IS NULL OR valid_until > ${day}::date)
         AND failed_at IS NULL AND cancelled_at IS NULL`;
  }

  /**
   * `carry` behind a savepoint, for a caller that can answer a refusal of the database (INV-01, the next period holds no free seat) by changing the
   * seats and trying again: a statement the database refuses aborts the whole transaction, so what it wrote is undone to the savepoint and the
   * transaction of the caller goes on. Returns null when the seats were carried, else what the database refused with, for the caller to read.
   */
  async carryBehindSavepoint(
    tx: DbTx,
    input: {
      assignmentIds: readonly string[];
      nextSubscriptionId: string;
      startDate: BusinessDate;
      actorAppUserId: string;
    },
  ): Promise<Error | null> {
    await tx.$executeRaw`SAVEPOINT carry_to_next_period`;
    try {
      await this.carry(tx, input);
      await tx.$executeRaw`RELEASE SAVEPOINT carry_to_next_period`;

      return null;
    } catch (error) {
      await tx.$executeRaw`ROLLBACK TO SAVEPOINT carry_to_next_period`;

      return error as Error;
    }
  }

  /**
   * Takes back the carrying of a seat whose grant did not come to be (failed or cancelled): the seat it was carried to on the next
   * period is voided the way the grant is (it ends the day it started, so no day counts it) and the seat itself is open again, so the
   * grant can be voided as an open one. Returns whether there was a carrying to take back: a carried seat that is no longer open
   * (ended since) is left as it is.
   */
  async takeBack(tx: DbTx, assignmentId: string, how: 'FAILED' | 'CANCELLED', now: Date): Promise<boolean> {
    const voided =
      how === 'FAILED'
        ? await tx.$queryRaw<{ valid_from: string }[]>`
            UPDATE license_assignments SET failed_at = ${now}, valid_until = valid_from
             WHERE predecessor_id = ${assignmentId}::uuid AND source = 'RENEWAL_CARRY'
               AND failed_at IS NULL AND cancelled_at IS NULL AND valid_until IS NULL
            RETURNING to_char(valid_from, 'YYYY-MM-DD') AS valid_from`
        : await tx.$queryRaw<{ valid_from: string }[]>`
            UPDATE license_assignments SET cancelled_at = ${now}, valid_until = valid_from
             WHERE predecessor_id = ${assignmentId}::uuid AND source = 'RENEWAL_CARRY'
               AND failed_at IS NULL AND cancelled_at IS NULL AND valid_until IS NULL
            RETURNING to_char(valid_from, 'YYYY-MM-DD') AS valid_from`;
    if (voided.length === 0) return false;
    await tx.$executeRaw`
      UPDATE license_assignments SET valid_until = NULL
       WHERE id = ${assignmentId}::uuid AND valid_until = ${voided[0].valid_from}::date`;

    return true;
  }
}
