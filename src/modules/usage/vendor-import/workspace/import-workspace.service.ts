import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { WorkspaceApi } from '../../../catalog/public/workspace.api';
import { ServingWorkspaceService } from '../../usage-evidence/serving-workspace.service';
import { decideImportWorkspace, type ImportWorkspaceDecision } from './import-workspace.policy';

@Injectable()
export class ImportWorkspaceService {
  constructor(
    private readonly serving: ServingWorkspaceService,
    private readonly workspaces: WorkspaceApi,
  ) {}

  async decide(applicationId: string, given: string | undefined, today: BusinessDate) {
    const serving = await this.servingOf(applicationId, today);
    const decision: ImportWorkspaceDecision = decideImportWorkspace(given, serving);
    return { decision, serving };
  }

  servingOf(applicationId: string, today: BusinessDate, tx?: DbTx): Promise<Array<{ id: string; name: string }>> {
    return this.serving.ofApplication(applicationId, today, tx);
  }

  namesOf(ids: readonly string[]): Promise<Map<string, string>> {
    return this.workspaces.namesOf(ids);
  }
}
