import { Injectable, type OnModuleInit } from '@nestjs/common';
import { fromDateColumn, toDateColumn, type BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { YearStartTransferReader } from '../../requests/public/requests.extension-points';
import type { TransferReleaseInput } from '../../requests/public/requests.types';
import { snapshotBeforeJson } from './transfer-snapshot.json';

@Injectable()
export class YearStartTransfersListener implements OnModuleInit {
  static readonly binds = [YearStartTransferReader] as const;

  constructor(private readonly yearStart: YearStartTransferReader) {}

  onModuleInit(): void {
    this.yearStart.add('effective-transfers', this);
  }

  async appliedFrom(tx: DbTx, organizationId: string, fromDate: BusinessDate): Promise<TransferReleaseInput[]> {
    const transfers = await tx.departmentTransfer.findMany({
      where: { organizationId, status: 'EFFECTIVE', effectiveOn: { gte: toDateColumn(fromDate) } },
      select: { id: true, effectiveOn: true, snapshotBefore: true },
      orderBy: [{ effectiveOn: 'asc' }, { id: 'asc' }],
    });
    return transfers.flatMap((transfer): TransferReleaseInput[] => {
      const before = snapshotBeforeJson.decode(transfer.snapshotBefore);
      if (!before) return [];
      const rights = before.rights.flatMap<TransferReleaseInput['rights'][number]>(
        ({ assignmentId, provisioningType }) =>
          provisioningType === 'K1' || provisioningType === 'K2' ? [{ assignmentId, provisioningType }] : [],
      );
      return rights.length > 0
        ? [{ transferId: transfer.id, effectiveOn: fromDateColumn(transfer.effectiveOn), rights }]
        : [];
    });
  }
}
