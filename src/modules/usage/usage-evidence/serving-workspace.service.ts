import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { WorkspaceApi } from '../../catalog/public/workspace.api';
import { LicensingGhostSeatApi } from '../../licensing/public/licensing-ghost-seat.api';

@Injectable()
export class ServingWorkspaceService {
  constructor(
    private readonly workspaces: WorkspaceApi,
    private readonly licensing: LicensingGhostSeatApi,
  ) {}

  async ofApplication(
    applicationId: string,
    today: BusinessDate,
    tx?: DbTx,
  ): Promise<Array<{ id: string; name: string }>> {
    const serving = await this.workspaces.servingOfApplication(applicationId, today, tx);
    const seats = await this.licensing.listSeatsForRules({ asOf: today, applicationIds: [applicationId] }, tx);
    const known = new Set(serving.map(({ id }) => id));
    const missing = [...new Set(seats.map((seat) => seat.workspaceId))].filter(
      (id): id is string => id !== null && !known.has(id),
    );
    const names = await this.workspaces.namesOf(missing, tx);
    return [...serving, ...[...names].map(([id, name]) => ({ id, name }))].sort((a, b) => a.id.localeCompare(b.id));
  }
}
