import { Injectable } from '@nestjs/common';
import { fromDateColumn, type BusinessDate } from '../../../core/business-date';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { HeldTransfer, SweptRef } from './transfer-effect.types';
import {
  snapshotAfterJson,
  snapshotBeforeJson,
  type TransferSnapshotAfter,
  type TransferSnapshotBefore,
} from './transfer-snapshot.json';

/** The effective, unclosed transfer of a person whose old-department rights are being revoked. */
export interface RevokingTransfer {
  id: string;
  fromDepartmentId: string;
  toDepartmentId: string;
  effectiveOn: BusinessDate;
  snapshotBefore: TransferSnapshotBefore | null;
}

/**
 * Reads and writes the lifecycle snapshot and closure of an effective transfer.
 */
@Injectable()
export class TransferEffectRepo {
  constructor(private readonly prisma: PrismaService) {}

  /** The effective, unclosed transfer of the person (phase REVOKING), or null when none; latest if more. */
  async findRevokingOf(employeeId: string, tx?: DbTx): Promise<RevokingTransfer | null> {
    const row = await (tx ?? this.prisma).departmentTransfer.findFirst({
      where: { employeeId, status: 'EFFECTIVE', closedAt: null },
      orderBy: [{ effectiveOn: 'desc' }, { id: 'desc' }],
    });
    if (row === null) return null;

    return {
      id: row.id,
      fromDepartmentId: row.fromDepartmentId,
      toDepartmentId: row.toDepartmentId,
      effectiveOn: fromDateColumn(row.effectiveOn),
      snapshotBefore: snapshotBeforeJson.decode(row.snapshotBefore),
    };
  }

  /** Keeps the picture of the rights before, once. False when it already has one. */
  async keepSnapshot(tx: DbTx, id: string, snapshot: TransferSnapshotBefore): Promise<boolean> {
    const { count } = await tx.departmentTransfer.updateMany({
      where: { id, status: 'EFFECTIVE', snapshotBefore: { equals: Prisma.DbNull } },
      data: { snapshotBefore: snapshotBeforeJson.encode(snapshot) },
    });

    return count === 1;
  }

  /** One page of effective, unclosed transfers whose snapshot was written: ready to open revocations or close. */
  pageInForce(page: SweepPage): Promise<SweptRef[]> {
    return this.page({ snapshotBefore: { not: Prisma.DbNull } }, page);
  }

  /** Reads only the employee id of a transfer before locking, or null when the transfer does not exist. */
  async findEmployeeId(id: string): Promise<string | null> {
    const row = await this.prisma.departmentTransfer.findUnique({ where: { id }, select: { employeeId: true } });

    return row?.employeeId ?? null;
  }

  /** The transfer held `FOR UPDATE` until the transaction ends (the caller holds the employee first), read after the lock; null when it is gone. */
  async lock(tx: DbTx, id: string): Promise<HeldTransfer | null> {
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM department_transfers WHERE id = ${id}::uuid FOR UPDATE`;
    if (locked.length === 0) return null;
    const row = await tx.departmentTransfer.findUnique({ where: { id } });

    return row && toHeld(row);
  }

  /**
   * The transfer of the person that took effect and is not closed, held `FOR UPDATE` until the transaction ends (the caller holds the employee first),
   * the latest if there are more; null when there is none. With `skipLocked` it never waits for a transfer another command holds (null then), which a
   * listener in the transaction of a completion must not do.
   */
  async lockUnclosedOf(
    tx: DbTx,
    employeeId: string,
    options: { skipLocked: boolean } = { skipLocked: false },
  ): Promise<HeldTransfer | null> {
    const locked = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
      SELECT id FROM department_transfers
       WHERE employee_id = ${employeeId}::uuid AND status = 'EFFECTIVE' AND closed_at IS NULL
       ORDER BY effective_on DESC, id DESC LIMIT 1 FOR UPDATE ${options.skipLocked ? Prisma.sql`SKIP LOCKED` : Prisma.empty}`);
    if (locked.length === 0) return null;
    const row = await tx.departmentTransfer.findUnique({ where: { id: locked[0].id } });

    return row && toHeld(row);
  }

  /**
   * The system closes the transfer, once, with no account (`closed_by_system`) and the picture of what became of the rights.
   * False when it was closed meanwhile.
   */
  async close(tx: DbTx, id: string, closing: { at: Date; after: TransferSnapshotAfter }): Promise<boolean> {
    const { count } = await tx.departmentTransfer.updateMany({
      where: { id, status: 'EFFECTIVE', closedAt: null },
      data: {
        closedAt: closing.at,
        closedBySystem: true,
        closedByAppUserId: null,
        snapshotAfter: snapshotAfterJson.encode(closing.after),
      },
    });

    return count === 1;
  }

  private async page(where: Prisma.DepartmentTransferWhereInput, page: SweepPage): Promise<SweptRef[]> {
    return this.prisma.departmentTransfer.findMany({
      where: { status: 'EFFECTIVE', closedAt: null, ...where, ...(page.afterId ? { id: { gt: page.afterId } } : {}) },
      orderBy: { id: 'asc' },
      take: page.take,
      select: { id: true, employeeId: true },
    });
  }
}

/** Where a page of the sweep starts and how long it is. */
export interface SweepPage {
  afterId: string | null;
  take: number;
}

const toHeld = (row: Prisma.DepartmentTransferGetPayload<Record<string, never>>): HeldTransfer => ({
  id: row.id,
  organizationId: row.organizationId,
  employeeId: row.employeeId,
  fromDepartmentId: row.fromDepartmentId,
  toDepartmentId: row.toDepartmentId,
  effectiveOn: fromDateColumn(row.effectiveOn),
  status: row.status,
  closed: row.closedAt !== null,
  snapshotBefore: snapshotBeforeJson.decode(row.snapshotBefore),
});
