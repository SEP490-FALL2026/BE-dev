import { z } from 'zod';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { confirmationChallengeSchema, confirmationFieldsShape } from '../../identity-access/public/confirmation.types';
import { versionSchema } from '../budget/budget.dto';

/** The most versions one code issues. */
export const ISSUE_VERSIONS_MAX = 50;

const versionIds = z
  .array(z.uuid())
  .min(1)
  .max(ISSUE_VERSIONS_MAX)
  .refine((ids) => new Set(ids.map((id) => id.toLowerCase())).size === ids.length, {
    message: 'A version is named once.',
  })
  .meta({
    uniqueItems: true,
    description:
      'The versions to issue, each APPROVED_AWAITING_ISSUE: one to fifty, each named once. The order does not matter.',
  });

export const versionIssueChallengeBodySchema = z.strictObject({ versionIds });
export const versionIssueBodySchema = z.strictObject({ versionIds, ...confirmationFieldsShape });

export class VersionIssueChallengeBodyDto extends createZodDto(versionIssueChallengeBodySchema) {}
export class VersionIssueBodyDto extends createZodDto(versionIssueBodySchema) {}
export class VersionIssueChallengeResponseDto extends createZodDto(
  successEnvelopeSchema(confirmationChallengeSchema),
) {}
export class VersionIssueResponseDto extends createZodDto(
  successEnvelopeSchema(
    z.strictObject({
      versions: z.array(versionSchema).max(ISSUE_VERSIONS_MAX),
      warnings: z
        .array(
          z.strictObject({
            versionId: z.uuid(),
            shortfallMinor: z.string().meta({ description: 'Positive shortfall in minor currency units.' }),
          }),
        )
        .max(ISSUE_VERSIONS_MAX),
    }),
  ),
) {}
