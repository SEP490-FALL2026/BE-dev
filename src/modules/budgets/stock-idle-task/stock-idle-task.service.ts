import { Injectable } from '@nestjs/common';
import { pageOf, type Page } from '../../../core/application/pagination';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { BudgetFactsService, budgetAuditEvent } from '../budget/budget-facts.service';
import type { StockIdleTaskOutcomeInput, StockIdleTaskQueryInput, StockIdleTaskWire } from './stock-idle-task.dto';
import {
  StockIdleTaskAlreadyDoneError,
  StockIdleTaskNotAssigneeError,
  StockIdleTaskNotFoundError,
} from './stock-idle-task.errors';
import { StockIdleTaskRepo, type StockIdleTaskRecord } from './stock-idle-task.repo';
import { StockSubjectService } from './stock-subject.service';

/** Reading the stock idle tasks and recording what the assignee decided (budget-lite H5). Recording changes no seat and no purchase. */
@Injectable()
export class StockIdleTaskService {
  constructor(
    private readonly repo: StockIdleTaskRepo,
    private readonly facts: BudgetFactsService,
    private readonly subjects: StockSubjectService,
    private readonly audit: AuditApi,
    private readonly runner: TransactionRunner,
  ) {}

  async list(actor: AuthenticatedPrincipal, filter: StockIdleTaskQueryInput): Promise<Page<StockIdleTaskWire>> {
    const { rows, total } = await this.repo.page({
      organizationId: await this.facts.organizationId(),
      state: filter.state,
      month: filter.month === undefined ? undefined : `${filter.month}-01`,
      assigneeEmployeeId: filter.mine ? actor.employeeId : undefined,
      skip: (filter.page - 1) * filter.pageSize,
      take: filter.pageSize,
    });

    return pageOf(await this.wires(rows), total, filter.page, filter.pageSize);
  }

  async recordOutcome(
    actor: AuthenticatedPrincipal,
    id: string,
    input: StockIdleTaskOutcomeInput,
  ): Promise<StockIdleTaskWire> {
    const organizationId = await this.facts.organizationId();
    const done = await this.runner.run(async (tx) => {
      const task = await this.repo.lockById(tx, id);
      if (task === null || task.organizationId !== organizationId) throw new StockIdleTaskNotFoundError();
      if (task.assigneeEmployeeId !== actor.employeeId) throw new StockIdleTaskNotAssigneeError();
      if (task.state === 'DONE') throw new StockIdleTaskAlreadyDoneError();
      const written = await this.repo.markDone(tx, id, {
        outcome: input.outcome,
        note: input.note,
        doneByEmployeeId: actor.employeeId,
        doneAt: new Date(),
      });
      const after = { state: 'DONE', outcome: input.outcome, note: input.note };
      await this.audit.record(
        tx,
        budgetAuditEvent(actor, organizationId, 'STOCK_IDLE_TASK.DONE', 'STOCK_IDLE_TASK', id, after, {
          state: 'OPEN',
        }),
      );

      return written;
    });
    const [wire] = await this.wires([done]);

    return wire;
  }

  private async wires(rows: readonly StockIdleTaskRecord[]): Promise<StockIdleTaskWire[]> {
    const names = await this.subjects.namesOf(rows);
    const people = await this.facts.people(rows.flatMap((row) => [row.assigneeEmployeeId, row.doneByEmployeeId]));
    const today = await this.facts.today(new Date());

    return rows.map((row) => ({
      id: row.id,
      subject: {
        kind: row.subjectKind,
        id: row.subjectId,
        applicationName: names.get(row.subjectId)?.applicationName ?? null,
        planName: names.get(row.subjectId)?.planName ?? null,
      },
      month: row.month.slice(0, 7),
      ratioPercent: row.ratioPercent,
      assignee: people.get(row.assigneeEmployeeId) ?? null,
      dueOn: row.dueOn,
      overdue: row.state === 'OPEN' && row.dueOn < today,
      state: row.state,
      outcome: row.outcome,
      note: row.note,
      doneBy: row.doneByEmployeeId === null ? null : (people.get(row.doneByEmployeeId) ?? null),
      doneAt: row.doneAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    }));
  }
}
