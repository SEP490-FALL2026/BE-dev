import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { versionFormLinesJson } from './version-form-lines.json';
import { versionFormWarningsJson } from './version-form-warnings.json';
import type { VersionFormLine, VersionFormWarning } from './version-form.types';

const formFileSelect = {
  id: true,
  target: true,
  status: true,
  versionId: true,
  cycleId: true,
  organizationId: true,
  fileName: true,
  finalObjectKey: true,
  sizeBytes: true,
} as const;

interface FormRecord {
  attachmentId: string;
  checkedAt: Date;
  lines: VersionFormLine[];
  warnings: VersionFormWarning[];
}

@Injectable()
export class VersionFormRepo {
  constructor(private readonly prisma: PrismaService) {}

  formFileOf(id: string, tx?: DbTx) {
    return (tx ?? this.prisma).budgetAttachment.findUnique({ where: { id }, select: formFileSelect });
  }

  ceilingFileOf(cycleId: string, extension: 'xlsx' | 'pdf', tx?: DbTx) {
    return (tx ?? this.prisma).budgetAttachment.findFirst({
      where: {
        cycleId,
        target: 'CYCLE',
        status: 'ATTACHED',
        fileName: { endsWith: `.${extension}`, mode: 'insensitive' },
      },
      orderBy: { id: 'asc' },
      select: formFileSelect,
    });
  }

  async isFormInUse(tx: DbTx, attachmentId: string): Promise<boolean> {
    return (
      (await tx.budgetVersion.count({
        where: { formAttachmentId: attachmentId, state: { notIn: ['DRAFT', 'CHANGES_REQUESTED'] } },
        take: 1,
      })) > 0
    );
  }

  draftsForCycle(organizationId: string, year: number) {
    return this.prisma.budgetVersion.findMany({
      where: { organizationId, year, state: { in: ['DRAFT', 'CHANGES_REQUESTED'] }, detachedAt: null, kind: 'INITIAL' },
      select: { id: true, year: true, costCenterId: true, proposalId: true, reserveMinor: true },
      orderBy: { id: 'asc' },
    });
  }

  async record(tx: DbTx, versionId: string, form: FormRecord): Promise<void> {
    await tx.budgetVersion.update({
      where: { id: versionId },
      data: {
        formAttachmentId: form.attachmentId,
        formLines: versionFormLinesJson.encode(form.lines),
        formWarnings: versionFormWarningsJson.encode({
          schemaVersion: 1,
          checkedAt: form.checkedAt.toISOString(),
          items: form.warnings,
        }),
      },
    });
  }

  async clear(tx: DbTx, versionId: string): Promise<void> {
    await tx.budgetVersion.update({
      where: { id: versionId },
      data: {
        formAttachmentId: null,
        formLines: versionFormLinesJson.encode(null),
        formWarnings: versionFormWarningsJson.encode(null),
      },
    });
  }

  async formCheckOf(versionId: string) {
    const row = await this.prisma.budgetVersion.findUnique({
      where: { id: versionId },
      select: { formAttachmentId: true, formLines: true, formWarnings: true },
    });
    if (!row?.formAttachmentId) return null;
    const warnings = versionFormWarningsJson.decode(row.formWarnings);
    if (!warnings) return null;
    return {
      attachmentId: row.formAttachmentId,
      checkedAt: warnings.checkedAt,
      lines: versionFormLinesJson.decode(row.formLines),
      warnings: warnings.items,
    };
  }
}

export type VersionFormFile = NonNullable<Awaited<ReturnType<VersionFormRepo['formFileOf']>>>;
