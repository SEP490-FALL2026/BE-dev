import { Inject, Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { BudgetCostCenterNotFoundError, BudgetVersionNotEditableError } from '../budget/budget.errors';
import { isEditable } from '../budget/budget.policy';
import { ProposalRepo } from '../budget/proposal.repo';
import { VersionViewService } from '../budget/version-view.service';
import { CarriedOverContributions } from '../public/budgets.extension-points';
import { addVersionFormSheet, carriedFormRows } from './version-form-template.policy';

export const VERSION_FORM_DEPARTMENT = Symbol('VERSION_FORM_DEPARTMENT');
export type VersionFormDepartment = (costCenterId: string) => Promise<{ code: string; name: string } | null>;

@Injectable()
export class VersionFormTemplateService {
  constructor(
    private readonly versions: VersionViewService,
    private readonly proposals: ProposalRepo,
    private readonly carriedOver: CarriedOverContributions,
    @Inject(VERSION_FORM_DEPARTMENT) private readonly departmentOf: VersionFormDepartment,
  ) {}

  async forVersion(id: string): Promise<{ fileName: string; bytes: Buffer }> {
    const version = await this.versions.require(id);
    if (!isEditable(version.state)) throw new BudgetVersionNotEditableError(version.state);

    const [department, proposal, carried] = await Promise.all([
      this.departmentOf(version.costCenterId),
      version.proposalId ? this.proposals.findById(version.proposalId) : null,
      this.carriedOver.rowsOf(version.year),
    ]);
    if (!department) throw new BudgetCostCenterNotFoundError();
    const workbook = new ExcelJS.Workbook();
    await addVersionFormSheet(workbook, {
      year: version.year,
      versionId: id,
      costCenterCode: department.code,
      departmentName: department.name,
      reserveMinor: version.reserveMinor,
      carriedRows: carriedFormRows(carried, version.costCenterId),
      proposalLines: proposal?.formLines?.lines ?? [],
    });
    return {
      fileName: `BM-12_${department.code}_${version.year}.xlsx`,
      bytes: Buffer.from(await workbook.xlsx.writeBuffer()),
    };
  }
}
