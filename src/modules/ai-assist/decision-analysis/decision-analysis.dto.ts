import { z } from 'zod';
import { personId } from '../../../infrastructure/http/dto/person-id.dto';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { ANALYSIS_LEVELS, FINDING_CODES } from './decision-analysis.types';

const level = z.enum(ANALYSIS_LEVELS);
const status = z.enum(['OFF', 'PENDING', 'DONE', 'FAILED']);
const stepKind = z.enum(['NEED', 'SPEND']);
const findingCode = z.enum(FINDING_CODES);
const counts = z.strictObject({ done: z.number().int(), total: z.number().int() });
const policyPassed = z.strictObject({ passed: z.number().int(), total: z.number().int() });
const check = z.strictObject({
  questionCode: z.string(),
  result: z.enum(['PASS', 'FAIL', 'SYSTEM_CHECKED']),
  factCode: z.string().nullable(),
});
const finding = z.strictObject({
  code: findingCode,
  level,
  confidence: z.enum(['HIGH', 'MEDIUM', 'INSUFFICIENT']),
  sentence: z.string(),
  factCode: z.string().nullable(),
  aiReading: z
    .strictObject({ relation: z.string(), quote: z.string().nullable(), quoteB: z.string().nullable() })
    .nullable(),
});
const fact = z.strictObject({
  code: z.string(),
  label: z.string(),
  sourceKind: z.string(),
  sourceRoute: z.string().nullable(),
  computedAt: z.iso.datetime(),
});
const question = z.strictObject({ findingCode, text: z.string(), byModel: z.boolean() });
const identity = {
  analysisId: z.uuid().nullable(),
  level,
  levelLabel: z.string().optional(),
  modelStatus: status,
  simulated: z.boolean(),
  provisional: z.boolean(),
  sourcesChecked: counts,
  policyPassed,
  invocationId: z.uuid().nullable(),
};
const single = z.strictObject({
  ...identity,
  requestId: z.uuid(),
  employeeId: z.uuid().optional(),
  stepId: z.uuid(),
  stepKind,
  policyChecks: z.array(check).max(4),
  findings: z.array(finding).max(5),
  facts: z.array(fact).max(24),
  questions: z.array(question).max(2),
});
const requestId = { requestId: z.uuid() };
const ticket = z.strictObject({
  ...identity,
  ticketId: z.uuid(),
  policyChecks: z.array(check.extend(requestId)).max(24),
  findings: z.array(finding.extend(requestId)).max(5),
  facts: z.array(fact.extend(requestId)).max(24),
  questions: z.array(question.extend(requestId)).max(2),
  pairs: z
    .array(
      z.strictObject({
        requestIdA: z.uuid(),
        requestIdB: z.uuid(),
        relation: z.string(),
        quoteA: z.string().nullable(),
        quoteB: z.string().nullable(),
      }),
    )
    .max(6),
});
const listItem = z.strictObject({
  requestId: z.uuid(),
  employeeId: z.uuid().nullable(),
  stepKind,
  ticketRef: z.uuid().nullable(),
  level,
  levelLabel: z.string().optional(),
  provisional: z.boolean(),
  mainFinding: z.strictObject({ code: findingCode, label: z.string() }).nullable(),
  policyPassed,
});
const list = z.strictObject({
  items: z.array(listItem).max(20),
  pagination: z.strictObject({
    page: z.number().int(),
    pageSize: z.number().int().max(20),
    totalItems: z.number().int(),
    totalPages: z.number().int(),
  }),
  truncated: z.boolean(),
});
const levels = z
  .string()
  .transform((value) => [...new Set(value.split(','))])
  .pipe(z.array(level).min(1).max(3));

export class DecisionAnalysisIdDto extends createZodDto(z.strictObject({ id: z.uuid() })) {}
export class DecisionAnalysisLineQueryDto extends createZodDto(z.strictObject({ employeeId: personId().optional() })) {}
export class DecisionAnalysisQueryDto extends createZodDto(
  z.strictObject({
    page: z.coerce.number().int().min(1).max(1_000_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(20).default(20),
    level: levels.optional(),
  }),
) {}
export class DecisionAnalysisResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ analysis: single })),
) {}
export class TicketDecisionAnalysisResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ analysis: ticket })),
) {}
export class DecisionAnalysisListResponseDto extends createZodDto(successEnvelopeSchema(list)) {}

export class DecisionAnalysisFeedbackBodyDto extends createZodDto(
  z
    .strictObject({
      findingCode: findingCode.optional(),
      factCode: z.string().trim().min(1).max(40).optional(),
      verdict: z.enum(['USEFUL', 'WRONG']),
      note: z.string().trim().min(1).max(500).optional(),
    })
    .refine((body) => (body.findingCode === undefined) !== (body.factCode === undefined)),
) {}

export class DecisionAnalysisFeedbackResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ feedbackId: z.uuid() })),
) {}
