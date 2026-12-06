import { z } from 'zod';
import { jsonColumn } from '../../../infrastructure/database/json-column';

const answerSchema = z.strictObject({
  itemCode: z.string().min(1).max(30),
  answer: z.enum(['YES', 'NO', 'NOT_CHECKED']),
  check: z.enum(['SYSTEM', 'PERSON']),
  systemResult: z.enum(['PASS', 'FAIL', 'NOT_CHECKED']).optional(),
  confirmedNote: z.string().min(1).max(500).nullable().optional(),
  heldPlans: z.array(z.strictObject({ planId: z.uuid(), planName: z.string() })).optional(),
});

export type DecisionChecklistAnswer = z.output<typeof answerSchema>;

/** The answers of a decision; old rows keep their original three fields. */
export const checklistAnswersJson = jsonColumn({
  table: 'decision_checklists',
  column: 'answers',
  schema: z.array(answerSchema),
  encode: (answers) => answers,
});
