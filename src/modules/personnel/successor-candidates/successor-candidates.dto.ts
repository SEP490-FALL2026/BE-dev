import { z } from 'zod';
import { businessDate } from '../../../infrastructure/http/dto/business-date.dto';
import { personId } from '../../../infrastructure/http/dto/person-id.dto';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';

const params = z.strictObject({ id: z.uuid().describe('Department whose head may need a successor.') });
const query = z.strictObject({
  leavingEmployeeId: personId().describe('Employee who will leave the department.'),
  on: businessDate.describe(
    'Calendar date (YYYY-MM-DD) for checking the head and the candidates’ department memberships. The date must exist.',
  ),
});
const result = z.strictObject({
  required: z.boolean().describe('Whether the employee heads this department on the requested date.'),
  candidates: z
    .array(
      z.strictObject({
        employeeId: z.uuid().describe('Employee who can be chosen as successor.'),
        employeeCode: z.string().describe('Employee code used to sort the list.'),
        fullName: z.string().describe('Full name of the candidate.'),
      }),
    )
    .describe('All eligible candidates in employee code order. Empty when a successor is unnecessary.'),
});

export type SuccessorCandidatesWire = z.infer<typeof result>;
export class SuccessorCandidatesParamDto extends createZodDto(params) {}
export class SuccessorCandidatesQueryDto extends createZodDto(query) {}
export class SuccessorCandidatesResponseDto extends createZodDto(successEnvelopeSchema(result)) {}
