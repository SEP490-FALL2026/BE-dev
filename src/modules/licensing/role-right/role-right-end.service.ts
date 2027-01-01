import { retryOnceOnDeadlock } from '../../../infrastructure/database/retry-once-on-deadlock';
import { Injectable, Logger } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { describeForOperator, traceForOperator } from '../../../infrastructure/observability/operator-error';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { AssignmentRepo } from '../assignment/assignment.repo';
import { RevocationService } from '../provisioning/revocation.service';
import {
  AssignmentNotFoundError,
  AssignmentNotOpenError,
  RevocationRefusedError,
  SeatTargetNotFoundError,
} from '../public/licensing.errors';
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
    const refusals = new Map<string, number>();
    for (;;) {
      const page = await this.assignments.openRoleRights(afterId, PAGE);
      for (const { id, employeeId } of page) {
        changed += await this.ask(id, employeeId, system, now, refusals);
      }
      if (page.length < PAGE) break;
      afterId = page[page.length - 1].id;
    }
    for (const [code, count] of refusals) {
      this.logger.error(`Opening role-right revocation refused: ${code} (${count} rights)`);
    }

    return changed;
  }

  private async ask(
    id: string,
    employeeId: string,
    system: SystemActor,
    now: Date,
    refusals: Map<string, number>,
  ): Promise<number> {
    try {
      return await retryOnceOnDeadlock(() =>
        this.runner.run(async (tx) => {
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
        }),
      );
    } catch (error) {
      const code = revocationRefusalCode(error);
      if (code !== null) {
        refusals.set(code, (refusals.get(code) ?? 0) + 1);
      } else {
        this.logger.error(
          `Opening role-right revocation for ${id} failed: ${describeForOperator(error)}`,
          traceForOperator(error),
        );
      }

      return 0;
    }
  }
}

function revocationRefusalCode(error: unknown): string | null {
  if (error instanceof RevocationRefusedError) return `REVOCATION.${error.problem}`;
  if (error instanceof AssignmentNotFoundError) return 'LICENSE_ASSIGNMENT.NOT_FOUND';
  if (error instanceof AssignmentNotOpenError) return 'LICENSE_ASSIGNMENT.NOT_OPEN';
  if (error instanceof SeatTargetNotFoundError) return `${error.target}.NOT_FOUND`;
  return null;
}
