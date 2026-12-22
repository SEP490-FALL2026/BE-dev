import { Inject, Injectable, Logger } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { assertZipUncompressedSize } from '../../../infrastructure/spreadsheet/zip-guard';
import { BudgetFactsService } from '../budget/budget-facts.service';
import {
  BudgetCostCenterNotFoundError,
  BudgetCycleFormTooLargeError,
  BudgetCycleNotFoundError,
  BudgetVersionNotEditableError,
} from '../budget/budget.errors';
import { isEditable } from '../budget/budget.policy';
import { ProposalRepo } from '../budget/proposal.repo';
import { VersionViewService } from '../budget/version-view.service';
import type { VersionRecord } from '../budget/version.repo';
import { CycleRepo } from '../cycle/cycle.repo';
import { CarriedOverContributions, type CarriedOverRow } from '../public/budgets.extension-points';
import { addVersionFormSheet, carriedFormRows, versionFormSheetName } from './version-form-template.policy';
import { VersionFormRepo } from './version-form.repo';
import {
  VERSION_FORM_MAX_BYTES,
  VERSION_FORM_MAX_UNCOMPRESSED_BYTES,
  type VersionFormTemplateInput,
} from './version-form.types';

export const VERSION_FORM_DEPARTMENT = Symbol('VERSION_FORM_DEPARTMENT');
type FormDepartment = { code: string; name: string };
export type VersionFormDepartment = (costCenterId: string) => Promise<FormDepartment | null>;
type TemplateVersion = Pick<VersionRecord, 'id' | 'costCenterId' | 'year' | 'proposalId' | 'reserveMinor'>;

@Injectable()
export class VersionFormTemplateService {
  private readonly logger = new Logger(VersionFormTemplateService.name);

  constructor(
    private readonly versions: VersionViewService,
    private readonly proposals: ProposalRepo,
    private readonly carriedOver: CarriedOverContributions,
    @Inject(VERSION_FORM_DEPARTMENT) private readonly departmentOf: VersionFormDepartment,
    private readonly cycles: CycleRepo,
    private readonly forms: VersionFormRepo,
    private readonly facts: BudgetFactsService,
  ) {}

  async forVersion(id: string): Promise<{ fileName: string; bytes: Buffer }> {
    const version = await this.versions.require(id);
    if (!isEditable(version.state)) throw new BudgetVersionNotEditableError(version.state);

    const carried = await this.carriedOver.rowsOf(version.year);
    const department = await this.departmentOf(version.costCenterId);
    if (!department) throw new BudgetCostCenterNotFoundError();
    const input = await this.inputOf(version, carried, department);
    const workbook = new ExcelJS.Workbook();
    await addVersionFormSheet(workbook, input);
    return {
      fileName: `BM-12_${input.costCenterCode}_${version.year}.xlsx`,
      bytes: Buffer.from(await workbook.xlsx.writeBuffer()),
    };
  }

  async forCycle(year: number): Promise<{ fileName: string; bytes: Buffer }> {
    const cycle = await this.cycles.findByYear(await this.facts.organizationId(), year);
    if (!cycle) throw new BudgetCycleNotFoundError();
    const [versions, carried] = await Promise.all([
      this.forms.draftsForCycle(cycle.organizationId, year),
      this.carriedOver.rowsOf(year),
    ]);
    const departments = await Promise.allSettled(versions.map((version) => this.departmentOf(version.costCenterId)));
    const inputs = await Promise.all(
      departments.flatMap((result, index) => {
        const version = versions[index];
        if (result.status === 'fulfilled' && result.value) return [this.inputOf(version, carried, result.value)];
        const reason = result.status === 'rejected' ? String(result.reason) : 'no department';
        this.logger.warn(
          `Skipping BM-12 sheet for version ${version.id} (Cost Center ${version.costCenterId}): ${reason}`,
        );
        return [];
      }),
    );
    if (versions.length && !inputs.length) {
      if (departments.every((result) => result.status === 'rejected')) throw departments[0].reason;
      throw new BudgetCostCenterNotFoundError();
    }
    inputs.sort((left, right) => left.costCenterCode.toLowerCase().localeCompare(right.costCenterCode.toLowerCase()));

    const workbook = new ExcelJS.Workbook();
    const names = new Set<string>();
    for (const input of inputs) {
      await addVersionFormSheet(workbook, input, versionFormSheetName(input.costCenterCode, names));
    }
    const pool = workbook.addWorksheet('Kho');
    pool.getColumn(1).width = 28;
    pool.getColumn(2).width = 22;
    pool.getCell('A1').value = 'Dự phòng kho dùng chung';
    pool.getCell('A3').value = 'Dự phòng kho:';
    pool.getCell('B3').value = cycle.sharedPoolReserveMinor === null ? null : Number(cycle.sharedPoolReserveMinor);
    const bytes = Buffer.from(await workbook.xlsx.writeBuffer());
    if (bytes.byteLength > VERSION_FORM_MAX_BYTES) throw new BudgetCycleFormTooLargeError();
    try {
      assertZipUncompressedSize(bytes, VERSION_FORM_MAX_UNCOMPRESSED_BYTES);
    } catch {
      throw new BudgetCycleFormTooLargeError();
    }
    return { fileName: `BM-12_${year}_ca-ky.xlsx`, bytes };
  }

  private async inputOf(
    version: TemplateVersion,
    carried: CarriedOverRow[],
    department: FormDepartment,
  ): Promise<VersionFormTemplateInput> {
    const proposal = version.proposalId ? await this.proposals.findById(version.proposalId) : null;
    return {
      year: version.year,
      versionId: version.id,
      costCenterCode: department.code,
      departmentName: department.name,
      reserveMinor: version.reserveMinor,
      carriedRows: carriedFormRows(carried, version.costCenterId),
      proposalLines: proposal?.formLines?.lines ?? [],
    };
  }
}
