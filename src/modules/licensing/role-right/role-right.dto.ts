import { z } from 'zod';
import { businessDate, responseBusinessDate } from '../../../infrastructure/http/dto/business-date.dto';
import { personId } from '../../../infrastructure/http/dto/person-id.dto';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { normalizeAccountIdentifier } from '../public/account-identifier.policy';

const lotSource = z.strictObject({ kind: z.literal('LICENSE_LOT'), licenseLotId: z.uuid().toLowerCase() });

export const roleRightGrantSchema = z.strictObject({
  beneficiaryEmployeeId: personId(),
  source: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('SUBSCRIPTION_LINE'), subscriptionLineId: z.uuid().toLowerCase() }),
    lotSource,
  ]),
  accountIdentifier: z
    .string()
    .min(1)
    .max(320)
    .refine((value) => normalizeAccountIdentifier(value).length > 0),
  expectedEndDate: businessDate.optional(),
  evidenceDocumentIds: z
    .array(z.uuid().toLowerCase())
    .min(1)
    .max(3)
    .refine((ids) => new Set(ids).size === ids.length),
});
export class RoleRightGrantDto extends createZodDto(roleRightGrantSchema) {}

export class RoleRightListQueryDto extends createZodDto(
  z.strictObject({
    page: z.coerce.number().int().positive().default(1),
    pageSize: z.coerce.number().int().positive().max(100).default(20),
  }),
) {}

const roleRightItem = z.strictObject({
  assignmentId: z.uuid(),
  evidenceOwnerAssignmentId: z.uuid(),
  holder: z.strictObject({ employeeId: z.uuid(), employeeCode: z.string(), fullName: z.string() }),
  application: z.strictObject({ id: z.uuid(), name: z.string() }),
  plan: z.strictObject({ id: z.uuid(), name: z.string() }),
  source: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('SUBSCRIPTION_LINE'), subscriptionId: z.uuid() }),
    lotSource,
  ]),
  accountIdentifier: z.string(),
  grantedOn: responseBusinessDate,
  validFrom: responseBusinessDate,
  validUntil: responseBusinessDate.nullable(),
});
export type RoleRightItem = z.infer<typeof roleRightItem>;

export class RoleRightGrantedResponseDto extends createZodDto(successEnvelopeSchema(roleRightItem)) {}
export class RoleRightListedResponseDto extends createZodDto(
  successEnvelopeSchema(
    z.strictObject({
      items: z.array(roleRightItem),
      pagination: z.strictObject({
        page: z.number().int().positive(),
        pageSize: z.number().int().positive(),
        totalItems: z.number().int().nonnegative(),
        totalPages: z.number().int().nonnegative(),
      }),
    }),
  ),
) {}
