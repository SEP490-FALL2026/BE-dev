import { z } from 'zod';
const SOURCE_REF_PATTERN = /^R[0-9]{3}$/;
const STEP_KINDS = ['NEED_APPROVAL', 'SPEND_APPROVAL'] as const;
const text = (max: number) => z.string().refine((value) => [...value].length <= max);

// Frozen persisted shapes outlive the sending endpoint and its client schemas.
export const legacyQueueContextSchema = z.strictObject({
  generatedAt: z.iso.datetime(),
  requests: z
    .array(
      z.strictObject({
        sourceRef: z.string().regex(SOURCE_REF_PATTERN),
        stepKind: z.enum(STEP_KINDS),
        softwareName: text(120),
        beneficiaryDisplayName: text(120),
        reason: text(1000),
        requestedDurationLabel: text(60).nullable(),
        estimatedCostRef: z
          .string()
          .regex(/^C[0-9]{3}$/)
          .nullable(),
      }),
    )
    .max(20),
});
export const legacyQueueParsedSchema = z.strictObject({
  items: z.array(
    z.strictObject({
      sourceRef: z.string().regex(SOURCE_REF_PATTERN),
      stepKind: z.enum(STEP_KINDS),
      summary: text(400),
    }),
  ),
});
const sourceRef = z.string().regex(SOURCE_REF_PATTERN);

/**
 * What the checks of the backend kept of an answer: how many steps waited when the summary was composed, the step and request each
 * reference stood for (real ids stay in the backend), the lines that passed with the cost written in, and why each other line was
 * rejected.
 */
export const legacyInvocationResultSchema = z.strictObject({
  total: z.number().int().nonnegative(),
  steps: z.array(
    z.strictObject({
      sourceRef,
      stepId: z.string().min(1),
      requestId: z.string().min(1),
      stepKind: z.enum(STEP_KINDS),
    }),
  ),
  accepted: z.array(z.strictObject({ sourceRef, summary: z.string() })),
  rejections: z.array(z.strictObject({ sourceRef, code: z.string().regex(/^[A-Z][A-Z_]*$/) })),
});
export type InvocationResult = z.output<typeof legacyInvocationResultSchema>;
