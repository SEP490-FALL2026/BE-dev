import { Injectable, Logger } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { describeForOperator, traceForOperator } from '../../../infrastructure/observability/operator-error';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { AssignmentRepo } from '../assignment/assignment.repo';
import { RevocationService } from '../provisioning/revocation.service';
import { AssignmentNotOpenError } from '../public/licensing.errors';
import type { SystemActor } from '../public/licensing.types';

const PAGE = 200;

@Injectable()
export class RoleRightEndService {
  private readonly logger = new Logger(RoleRightEndService.name);

  constructor(
    private readonly assignments: AssignmentRepo,
    private readonly organization: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
    private readonly revocations: RevocationService,
    private readonly runner: TransactionRunner,
  ) {}

  async sweep(now: Date): Promise<number> {
    const system: SystemActor = { kind: 'SYSTEM', correlationId: `role-right-end:${now.toISOString()}` };
    let afterId: string | null = null;
    let changed = 0;
    for (;;) {
      const page = await this.assignments.openRoleRights(afterId, PAGE);
      for (const { id, employeeId } of page) {
        changed += await this.ask(id, employeeId, system, now);
      }
      if (page.length < PAGE) return changed;
      afterId = page[page.length - 1].id;
    }
  }

  private async ask(id: string, employeeId: string, system: SystemActor, now: Date): Promise<number> {
    try {
      return await this.runner.run(async (tx) => {
        await this.organization.lockEmployeeForShare(tx, employeeId);
        if (await this.identity.lockSpendingApproverAmong(tx, [employeeId])) return 0;
        const reopenFailedClosedUntil = await this.identity.lastSpendingApproverEndedAt(tx, employeeId);

        const result = await this.revocations.open(tx, system, {
          assignmentId: id,
          source: 'ROLE_ENDED',
          decision: {
            decidedByEmployeeId: null,
            decidedRole: 'SYSTEM',
            referenceKind: 'ROLE_RIGHT',
            referenceId: id,
          },
          noReopenAfterFailure: true,
          reopenFailedClosedUntil,
          now,
        });

        return result.created || result.reasonAdded ? 1 : 0;
      });
    } catch (error) {
      if (!(error instanceof AssignmentNotOpenError)) {
        this.logger.error(
          `Opening role-right revocation for ${id} failed: ${describeForOperator(error)}`,
          traceForOperator(error),
        );
      }

      return 0;
    }
  }
}
