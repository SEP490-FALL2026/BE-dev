import { z } from 'zod';
import { BudgetProposalState, BudgetVersionState } from '../../../generated/prisma/client';
import { responseBusinessDate } from '../../../infrastructure/http/dto/business-date.dto';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';

export class DepartmentCyclesParamDto extends createZodDto(z.strictObject({ id: z.uuid() })) {}
export class DepartmentCyclesQueryDto extends createZodDto(
  z.strictObject({
    page: z.coerce.number().int().positive().default(1),
    pageSize: z.coerce.number().int().positive().max(100).default(20),
  }),
) {}

const cycle = z.strictObject({
  year: z.number().int(),
  costCenter: z.strictObject({ id: z.uuid(), code: z.string() }),
  cycleState: z.enum(['OPEN', 'LOCKED']),
  submissionDeadline: responseBusinessDate,
  decisionDeadline: responseBusinessDate,
  proposalState: z.enum(BudgetProposalState).nullable(),
  latestVersionState: z.enum(BudgetVersionState).nullable(),
});

export class DepartmentCyclesResponseDto extends createZodDto(
  successEnvelopeSchema(
    z.strictObject({
      items: z.array(cycle),
      pagination: z.strictObject({
        page: z.number().int().positive(),
        pageSize: z.number().int().positive(),
        totalItems: z.number().int().nonnegative(),
        totalPages: z.number().int().nonnegative(),
      }),
    }),
  ),
) {}
