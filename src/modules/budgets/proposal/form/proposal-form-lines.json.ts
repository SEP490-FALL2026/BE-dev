import { nullableJsonColumn } from '../../../../infrastructure/database/json-column';
import { PROPOSAL_FORM_TEXT_MAX, proposalFormLinesSchema } from '../../budget/budget.dto';

export const createProposalFormLinesCodec = (table: string, column: string) =>
  nullableJsonColumn({
    table,
    column,
    schema: proposalFormLinesSchema,
    encode: ({ attachmentId, lines, linesTotalMinor }) => ({
      attachmentId,
      linesTotalMinor,
      lines: lines.map((line) => ({
        ...line,
        software: line.software.slice(0, PROPOSAL_FORM_TEXT_MAX),
        plan: line.plan.slice(0, PROPOSAL_FORM_TEXT_MAX),
        reason: line.reason.slice(0, PROPOSAL_FORM_TEXT_MAX),
      })),
    }),
  });

export const proposalFormLinesJson = createProposalFormLinesCodec('budget_proposals', 'form_lines');
