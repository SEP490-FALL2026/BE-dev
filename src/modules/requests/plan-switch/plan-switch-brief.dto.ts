import { z } from 'zod';

export const planSwitchBriefSchema = z.strictObject({
  fromAssignmentId: z.uuid(),
  fromPlan: z.strictObject({ id: z.uuid(), name: z.string() }),
});

export type PlanSwitchBrief = z.infer<typeof planSwitchBriefSchema>;
