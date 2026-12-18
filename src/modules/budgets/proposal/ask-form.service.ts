import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { BudgetAttachmentNotAttachableError } from '../attachment/budget-attachment.errors';
import type { ProposalFormLines } from '../budget/budget.dto';
import { ProposalFormService, type UploadedForm } from './form/proposal-form.service';

export interface AskFormProblem {
  kind: string;
  row: number | null;
  column: string | null;
  expected: string | null;
  actual: string | null;
}

export type AskFormCheckResult =
  { ok: true; formLines: ProposalFormLines } | { ok: false; problems: readonly AskFormProblem[]; truncated: boolean };

/** Validates an ASK transfer request's BM-10 workbook outside the write transaction (SPEC §4.6). */
@Injectable()
export class AskFormService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly forms: ProposalFormService,
  ) {}

  async check(
    actor: AuthenticatedPrincipal,
    formAttachmentId: string,
    amountMinor: bigint,
  ): Promise<AskFormCheckResult> {
    const form = await this.runner.run(async (tx) => {
      await this.forms.requireVnd(tx);
      const found = await this.forms.uploadedFormOf(actor.employeeId, formAttachmentId, 'ADJUSTMENT_REQUEST', tx);
      if (!found) throw new BudgetAttachmentNotAttachableError([formAttachmentId]);
      return found;
    });

    return this.checkWorkbook(form, amountMinor);
  }

  async checkReviewExplanation(
    actor: AuthenticatedPrincipal,
    formAttachmentId: string,
    amountMinor: bigint,
    lineId: string,
  ): Promise<AskFormCheckResult> {
    const form = await this.runner.run(async (tx) => {
      await this.forms.requireVnd(tx);
      const found =
        (await this.forms.uploadedFormOf(actor.employeeId, formAttachmentId, 'REVIEW_EXPLANATION', tx)) ??
        (await this.forms.attachedFormOf(tx, formAttachmentId, 'REVIEW_EXPLANATION', lineId));
      if (!found) throw new BudgetAttachmentNotAttachableError([formAttachmentId]);
      return found;
    });
    return this.checkWorkbook(form, amountMinor);
  }

  private async checkWorkbook(form: UploadedForm, amountMinor: bigint): Promise<AskFormCheckResult> {
    const checked = await this.forms.read(form, amountMinor);
    if (checked.problems.length > 0 || checked.formTotalMinor === null) {
      return { ok: false, problems: checked.problems, truncated: checked.truncated };
    }

    return {
      ok: true,
      formLines: {
        attachmentId: form.id,
        lines: checked.lines,
        linesTotalMinor: checked.linesTotalMinor,
      },
    };
  }
}
