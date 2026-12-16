import { Test } from '@nestjs/testing';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { VersionFormService } from '../budget-forms/version-form.service';
import { BudgetYearLockRepo } from '../budget/budget-year-lock.repo';
import { ProposalRepo } from '../budget/proposal.repo';
import { VersionRepo } from '../budget/version.repo';
import { VersionViewService } from '../budget/version-view.service';
import { CarriedOverContributions, type CarriedOverRow } from '../public/budgets.extension-points';
import { VersionAccessService } from './version-access.service';
import { VersionFigures } from './version-figures.service';
import { VersionService } from './version.service';
import { VersionTrail } from './version-trail.service';

it('VD-48b: refuses to send when the total is one dong below the floor with pending requests', async () => {
  const tx = {} as DbTx;
  const actor = { employeeId: 'finance' } as AuthenticatedPrincipal;
  const version = {
    id: 'version',
    kind: 'INITIAL',
    costCenterId: 'cc',
    year: 2027,
    baseMinor: 2_000_000n,
    reserveMinor: 499_999n,
  };
  const setSent = jest.fn().mockResolvedValue(undefined);
  const carriedOver = new CarriedOverContributions();
  const rows = jest
    .spyOn(carriedOver, 'rowsOf')
    .mockResolvedValue([
      { costCenterId: 'cc', group: 'APPROVED', amountMinor: 2_000_000n } as CarriedOverRow,
      { costCenterId: 'cc', group: 'PENDING_SPEND', amountMinor: 500_000n } as CarriedOverRow,
    ]);
  const module = await Test.createTestingModule({
    providers: [
      VersionService,
      {
        provide: VersionFormService,
        useValue: {
          prepareForSend: jest.fn().mockResolvedValue({ file: { target: 'VERSION' } }),
          requireCurrentFile: jest.fn(),
        },
      },
      { provide: CarriedOverContributions, useValue: carriedOver },
      { provide: TransactionRunner, useValue: { run: (work: (inner: DbTx) => Promise<unknown>) => work(tx) } },
      { provide: VersionRepo, useValue: { findById: () => Promise.resolve(version), setSent } },
      { provide: ProposalRepo, useValue: {} },
      { provide: VersionViewService, useValue: { wire: () => Promise.resolve(version) } },
      {
        provide: VersionAccessService,
        useValue: {
          begin: jest.fn(),
          usableApproverLocked: jest.fn(),
          lockCycleOf: jest.fn(),
          lockEditable: () => Promise.resolve(version),
          requireExplained: jest.fn(),
          requireWithinAnnualCeiling: jest.fn(),
          requireIn: () => Promise.resolve(version),
        },
      },
      { provide: BudgetYearLockRepo, useValue: { lock: jest.fn() } },
      { provide: VersionFigures, useValue: {} },
      { provide: VersionTrail, useValue: { sent: jest.fn() } },
    ],
  }).compile();
  const service = module.get(VersionService);

  await expect(service.send(actor, version.id, 'bm12')).rejects.toMatchObject({
    name: 'BudgetBelowCarriedOverWithPendingError',
    details: {
      carriedOverMinor: 2_000_000n,
      pendingCarriedOverMinor: 500_000n,
      totalMinor: 2_500_000n,
      shortfallMinor: 1n,
    },
  });
  expect(rows).toHaveBeenCalledWith(2027, tx);
  expect(setSent).not.toHaveBeenCalled();
});
