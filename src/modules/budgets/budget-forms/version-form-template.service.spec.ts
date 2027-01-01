import { Logger } from '@nestjs/common';
import ExcelJS from 'exceljs';
import type { BudgetFactsService } from '../budget/budget-facts.service';
import { BudgetCostCenterNotFoundError } from '../budget/budget.errors';
import type { ProposalRepo } from '../budget/proposal.repo';
import type { VersionViewService } from '../budget/version-view.service';
import type { CycleRepo } from '../cycle/cycle.repo';
import type { CarriedOverContributions } from '../public/budgets.extension-points';
import type { VersionFormRepo } from './version-form.repo';
import { VersionFormTemplateService } from './version-form-template.service';

const year = 2027;
const workbookVersion = (costCenterId: string) => ({
  id: `version-${costCenterId}`,
  costCenterId,
  year,
  proposalId: null,
  reserveMinor: 0n,
});

function setup(costCenters: string[]) {
  const departmentOf = jest.fn().mockResolvedValue(null);
  const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const service = new VersionFormTemplateService(
    {} as VersionViewService,
    {} as ProposalRepo,
    { rowsOf: jest.fn().mockResolvedValue([]) } as unknown as CarriedOverContributions,
    departmentOf,
    {
      findByYear: jest.fn().mockResolvedValue({ organizationId: 'org', sharedPoolReserveMinor: 5_000_000n }),
    } as unknown as CycleRepo,
    { draftsForCycle: jest.fn().mockResolvedValue(costCenters.map(workbookVersion)) } as unknown as VersionFormRepo,
    { organizationId: jest.fn().mockResolvedValue('org') } as unknown as BudgetFactsService,
  );
  return { service, departmentOf, warn };
}

describe('VersionFormTemplateService', () => {
  afterEach(() => jest.restoreAllMocks());

  it('C-R5 warns and skips versions whose departments are unavailable', async () => {
    const { service, departmentOf, warn } = setup(['warehouse', 'unreadable', 'eng']);
    departmentOf
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error('Department lookup failed'))
      .mockResolvedValueOnce({ code: 'ENG', name: 'Engineering' });

    const { bytes } = await service.forCycle(year);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(Uint8Array.from(bytes).buffer);
    expect(workbook.worksheets.map(({ name }) => name)).toEqual(['BM-12 ENG', 'Kho']);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('version-warehouse'));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('version-unreadable'));
  });

  it('C-R5 preserves the existing error when every candidate lacks a department', async () => {
    const { service, warn } = setup(['warehouse']);
    await expect(service.forCycle(year)).rejects.toBeInstanceOf(BudgetCostCenterNotFoundError);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('C-X3 reports a missing Cost Center when one lookup returns null and another rejects', async () => {
    const { service, departmentOf, warn } = setup(['warehouse', 'unreadable']);
    departmentOf.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('Department lookup failed'));

    await expect(service.forCycle(year)).rejects.toBeInstanceOf(BudgetCostCenterNotFoundError);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no department'));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Department lookup failed'));
  });

  it('returns the first department lookup error when all of them reject', async () => {
    const { service, departmentOf, warn } = setup(['warehouse', 'engineering']);
    const firstError = new Error('Warehouse lookup failed');
    departmentOf.mockRejectedValueOnce(firstError).mockRejectedValueOnce(new Error('Engineering lookup failed'));

    await expect(service.forCycle(year)).rejects.toBe(firstError);
    expect(warn).toHaveBeenCalledTimes(2);
  });
});
