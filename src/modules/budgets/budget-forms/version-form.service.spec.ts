import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { ObjectStoragePort } from '../../../infrastructure/object-storage/object-storage.port';
import type { BudgetFactsService } from '../budget/budget-facts.service';
import type { ProposalRepo } from '../budget/proposal.repo';
import type { VersionViewService } from '../budget/version-view.service';
import type { VersionRecord } from '../budget/version.repo';
import type { CycleRecord, CycleRepo } from '../cycle/cycle.repo';
import type { CarriedOverContributions } from '../public/budgets.extension-points';
import { BudgetVersionFormAttachmentInvalidError } from './budget-forms.errors';
import type { VersionFormFile, VersionFormRepo } from './version-form.repo';
import { VersionFormService } from './version-form.service';

const version = {
  id: 'version',
  state: 'DRAFT',
  kind: 'INITIAL',
  detachedAt: null,
  organizationId: 'org',
  costCenterId: 'eng',
  year: 2027,
} as VersionRecord;
const cycle = { id: 'cycle', openedAt: new Date('2026-11-01'), submissionDeadline: '2026-12-01' } as CycleRecord;
const file: VersionFormFile = {
  id: 'form',
  target: 'VERSION',
  status: 'ATTACHED',
  versionId: 'version',
  cycleId: null,
  organizationId: 'org',
  fileName: 'BM-12.xlsx',
  finalObjectKey: 'final/form',
  sizeBytes: 4,
};

function setup() {
  const storage = { readPrefix: jest.fn().mockResolvedValue(Uint8Array.of(1, 2, 3, 4)) };
  const files = { formFileOf: jest.fn().mockResolvedValue(file) };
  const service = new VersionFormService(
    { require: jest.fn().mockResolvedValue(version) } as unknown as VersionViewService,
    {
      today: jest.fn().mockResolvedValue('2026-12-16'),
      costCenter: jest.fn().mockResolvedValue({ code: 'ENG' }),
    } as unknown as BudgetFactsService,
    { findByYear: jest.fn().mockResolvedValue(cycle) } as unknown as CycleRepo,
    {} as ProposalRepo,
    {} as CarriedOverContributions,
    files as unknown as VersionFormRepo,
    storage as unknown as ObjectStoragePort,
  );
  return { service, files, storage };
}

describe('VersionFormService', () => {
  it('reads the workbook before sending and treats a malformed file as a business problem', async () => {
    const { service, storage } = setup();
    const prepared = await service.prepareForSend(version.id, file.id);
    expect(storage.readPrefix).toHaveBeenCalledWith(file.finalObjectKey, file.sizeBytes);
    expect(prepared.read).toMatchObject({ kind: 'UNREADABLE', problem: { kind: 'FILE_UNREADABLE' } });
  });

  it('C-16 refuses removal between reading the workbook and verifying the attachment in the transaction', async () => {
    const { service, files, storage } = setup();
    const prepared = await service.prepareForSend(version.id, file.id);
    files.formFileOf.mockResolvedValueOnce({ ...file, status: 'REMOVED' });
    const tx = {} as DbTx;
    await expect(service.requireCurrentFile(tx, version, cycle, prepared)).rejects.toBeInstanceOf(
      BudgetVersionFormAttachmentInvalidError,
    );
    expect(files.formFileOf).toHaveBeenLastCalledWith(file.id, tx);
    expect(storage.readPrefix).toHaveBeenCalledTimes(1);
  });
});
