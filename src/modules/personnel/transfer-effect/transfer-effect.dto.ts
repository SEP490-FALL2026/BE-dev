import { z } from 'zod';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';

/** The most old rights of one person a transfer lists (`API-LIST-DETAIL.1`: the rights of one person are bounded). */
export const OLD_RIGHTS_MAX = 200;

/** Where a transfer stands: waiting, revoking old rights, closed by the system, or cancelled. */
export const transferPhaseSchema = z.enum(['PENDING', 'REVOKING', 'CLOSED', 'CANCELLED']);

const named = z.strictObject({ id: z.uuid(), name: z.string() });

/** One right of the old department: what it is, whether it is still held, and the task that takes it away. */
export const oldRightSchema = z.strictObject({
  assignmentId: z.uuid(),
  application: named,
  plan: named,
  provisioningType: z.string(),
  /** `HELD` the person still has it and no task works on it, `REVOKING` a task takes it away, `ENDED` the person does not hold it any more. */
  state: z.enum(['HELD', 'REVOKING', 'ENDED']),
  revocation: z.strictObject({ taskId: z.uuid(), status: z.string() }).nullable(),
});

/** What went back to the budget of the old department the day the transfer took effect, by currency in the smallest unit as a string. */
export const releasedMoneySchema = z.strictObject({ currency: z.string(), amountMinor: z.string() });

const snapshotRight = z.strictObject({
  assignmentId: z.uuid(),
  applicationName: z.string(),
  planName: z.string(),
  provisioningType: z.string(),
  effectiveFrom: z.string(),
  validUntil: z.string().nullable(),
});

/** The picture of the rights the day the transfer took effect and, once it is closed, what became of each. */
export const transferSnapshotSchema = z.strictObject({
  before: z.strictObject({ takenOn: z.string(), rights: z.array(snapshotRight).max(OLD_RIGHTS_MAX) }).nullable(),
  after: z
    .strictObject({
      takenOn: z.string(),
      rights: z
        .array(z.strictObject({ assignmentId: z.uuid(), outcome: z.enum(['REVOKED', 'ENDED']) }))
        .max(OLD_RIGHTS_MAX),
    })
    .nullable(),
});

export type OldRightWire = z.infer<typeof oldRightSchema>;
export type TransferSnapshotWire = z.infer<typeof transferSnapshotSchema>;

const department = z.strictObject({ id: z.uuid(), code: z.string(), name: z.string() });

/** The effective, unclosed transfer of the signed-in person: departments, effective date, and old-department rights being revoked. */
export const myTransferSchema = z
  .strictObject({
    id: z.uuid(),
    from: z.strictObject({ department }),
    to: z.strictObject({ department }),
    effectiveOn: z.string(),
    rights: z.array(oldRightSchema).max(OLD_RIGHTS_MAX),
  })
  .nullable();

export type MyTransferWire = z.infer<typeof myTransferSchema>;

export class MyTransferResponseDto extends createZodDto(successEnvelopeSchema(myTransferSchema)) {}
