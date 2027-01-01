import { z } from 'zod';
import { personId } from '../../infrastructure/http/dto/person-id.dto';
import { successEnvelopeSchema } from '../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../infrastructure/http/dto/zod-dto';

const instant = z.iso.datetime({ offset: true });
const actionList = z.preprocess(
  (value: unknown): unknown => {
    if (Array.isArray(value)) {
      return value.flatMap((entry: unknown): unknown[] => (typeof entry === 'string' ? entry.split(',') : [entry]));
    }
    if (typeof value === 'string') {
      const parts = value.split(',');
      return parts.length === 1 && parts[0] === '' ? [] : parts;
    }
    return value;
  },
  z.array(z.string().min(1).max(100)).min(1).max(20),
);

/**
 * Strict: an unknown parameter (an `organizationId`, say) is refused rather than ignored, so a client
 * can never believe it narrowed or widened the trail in a way the server did not honour.
 */
export const listAuditEventsQuerySchema = z
  .strictObject({
    page: z.coerce.number().int().positive().default(1),
    pageSize: z.coerce.number().int().positive().max(100).default(20),
    resourceType: z.string().min(1).max(100).optional(),
    resourceId: z
      .string()
      .min(1)
      .max(200)
      .meta({ description: 'Needs resourceType: an id is only meaningful for one type of resource.' })
      .optional(),
    actorAppUserId: personId().optional(),
    action: actionList
      .meta({
        description:
          'Comma-separated list of 1 to 20 exact actions (a single value works as before). Cannot be combined with actionPrefix.',
      })
      .optional(),
    actionPrefix: z
      .string()
      .regex(/^[A-Z][A-Z0-9_]*\.$/)
      .max(100)
      .meta({
        description:
          'Action prefix ending with a dot (e.g. ACCESS_REQUEST.) to match that action family. Cannot be combined with action.',
      })
      .optional(),
    occurredFrom: instant
      .meta({
        description:
          'Must be earlier than occurredTo when both are given: the window includes occurredFrom and excludes occurredTo.',
      })
      .optional(),
    occurredTo: instant.optional(),
  })
  .superRefine((query, context) => {
    if (query.resourceId !== undefined && query.resourceType === undefined) {
      context.addIssue({ code: 'custom', path: ['resourceId'], message: 'resourceId requires resourceType.' });
    }
    if (query.action !== undefined && query.actionPrefix !== undefined) {
      context.addIssue({
        code: 'custom',
        path: ['actionPrefix'],
        message: 'action and actionPrefix cannot be combined.',
      });
    }
    if (
      query.occurredFrom !== undefined &&
      query.occurredTo !== undefined &&
      new Date(query.occurredFrom) >= new Date(query.occurredTo)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['occurredFrom'],
        message: 'occurredFrom must be earlier than occurredTo (the window is half-open).',
      });
    }
  });

const auditEventSchema = z.strictObject({
  id: z.uuid(),
  occurredAt: z.iso.datetime(),
  actorKind: z.enum(['USER', 'SYSTEM', 'OPERATOR', 'DEVICE']),
  actorAppUserId: z.uuid().nullable(),
  actorRoles: z.array(z.string()),
  action: z.string(),
  resourceType: z.string(),
  resourceId: z.string(),
  before: z.record(z.string(), z.unknown()).nullable(),
  after: z.record(z.string(), z.unknown()).nullable(),
  correlationId: z.string(),
  operatorReference: z.string().nullable(),
});

const auditEventPageSchema = z.strictObject({
  items: z.array(auditEventSchema),
  pagination: z.strictObject({
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    totalItems: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  }),
});

export class ListAuditEventsQueryDto extends createZodDto(listAuditEventsQuerySchema) {}
export class AuditEventPageResponseDto extends createZodDto(successEnvelopeSchema(auditEventPageSchema)) {}
