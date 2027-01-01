import { z } from 'zod';
import { InvalidEmailError, normalizeEmail } from '../../../core/email';
import { personId } from '../../../infrastructure/http/dto/person-id.dto';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { businessDateSchema } from '../../../infrastructure/http/dto/business-date.dto';

/** An address the one email rule cannot reduce (for example a name that is only a "+tag") can never be matched, so it is refused here. */
function canBeNormalized(email: string): boolean {
  try {
    normalizeEmail(email);

    return true;
  } catch (error) {
    if (error instanceof InvalidEmailError) return false;
    throw error;
  }
}

const employmentType = z.enum(['STAFF', 'CONTRACTOR', 'FREELANCER', 'INTERN']);

const WORK_EMAIL_DESCRIPTION =
  'An email address; surrounding whitespace is trimmed before it is checked. The part before any +tag must not be empty: ' +
  'an address that cannot be normalized for matching is refused.';

/**
 * The department and the job title are only bounded here, and may be missing: a missing or unknown department, a too long title
 * is a reason of the row (`DEPARTMENT_REQUIRED`, `JOB_TITLE_TOO_LONG`, ...), reported with the others, not a malformed request. The
 * job title is optional free text (`QĐ-87e`): none is not a fault. The Cost Center is never sent: it follows from the department,
 * and a department with none takes people in.
 */
export const createEmployeeBodySchema = z.strictObject({
  employeeCode: z.string().trim().meta({
    minLength: 3,
    maxLength: 20,
    pattern: '^[A-Z0-9]+(-[A-Z0-9]+)*$',
    description:
      '3 to 20 ASCII letters or digits in hyphen-separated groups; lowercase is accepted and converted to uppercase, e.g. nv-0001 becomes NV-0001.',
  }),
  fullName: z.string().trim().min(1).max(200),
  workEmail: z
    .string()
    .trim()
    .max(254)
    .pipe(z.email())
    .refine(canBeNormalized, { message: 'workEmail cannot be normalized.' })
    .meta({ format: 'email', description: WORK_EMAIL_DESCRIPTION })
    .nullish(),
  employmentType,
  hireDate: businessDateSchema('hireDate must be a real date as YYYY-MM-DD.'),
  contractEndDate: businessDateSchema('contractEndDate must be a real date as YYYY-MM-DD.')
    .meta({
      description:
        'A date that must exist, as YYYY-MM-DD: the last day of the contract of a contractor, a freelancer or an intern, not before the hire date; null or omitted for none. Staff has none (EMPLOYEE.ROW_INVALID, CONTRACT_END_NOT_APPLICABLE). A time of use that runs past it is cut there.',
    })
    .nullish(),
  departmentCode: z
    .string()
    .meta({
      minLength: 2,
      maxLength: 20,
      pattern: '^[A-Z0-9]+(-[A-Z0-9]+)*$',
      description:
        '2 to 20 ASCII letters or digits in hyphen-separated groups; lowercase is accepted and converted to uppercase, e.g. p-eng becomes P-ENG; null or omitted for unplaced.',
    })
    .nullish(),
  jobTitle: z.string().max(1000).nullish(),
});

/**
 * What the Super Admin may correct of a record that exists (`US-02-02` AC-19, `QĐ-87a`): the official fields, among them the free-text
 * job title (`null` clears it), with no HR basis to give (`QĐ-93f`). Any other field, among them the department and the status, is refused as unknown.
 */
export const updateEmployeeBodySchema = z.strictObject({
  fullName: z.string().trim().min(1).max(200).optional(),
  workEmail: z
    .string()
    .trim()
    .max(254)
    .pipe(z.email())
    .refine(canBeNormalized, { message: 'workEmail cannot be normalized.' })
    .meta({ format: 'email', description: WORK_EMAIL_DESCRIPTION })
    .nullable()
    .optional(),
  employmentType: employmentType.optional(),
  hireDate: businessDateSchema('hireDate must be a real date as YYYY-MM-DD.').optional(),
  contractEndDate: businessDateSchema('contractEndDate must be a real date as YYYY-MM-DD.')
    .meta({
      description:
        'A date that must exist, as YYYY-MM-DD: the last day of the contract of a contractor, a freelancer or an intern; null clears it. Refused for staff, before the hire date, and when a change of kind to staff leaves one (EMPLOYEE.ROW_INVALID: CONTRACT_END_NOT_APPLICABLE, CONTRACT_END_BEFORE_HIRE).',
    })
    .nullable()
    .optional(),
  jobTitle: z.string().max(1000).nullable().optional(),
});
export const employeeIdParamSchema = z.strictObject({ id: personId() });

const employeeWorkState = z.enum(['WORKING', 'ON_LONG_LEAVE', 'HANDING_OVER', 'LEFT']);

const employeeSchema = z.strictObject({
  id: z.uuid(),
  employeeCode: z.string(),
  fullName: z.string(),
  workEmail: z.string().nullable(),
  employmentType,
  hireDate: z.string(),
  contractEndDate: z.string().nullable(),
  status: z.literal('ACTIVE'),
  workState: employeeWorkState,
  memberSince: z.string().nullable(),
  department: z.strictObject({ id: z.uuid(), code: z.string(), name: z.string() }).nullable(),
  unplaced: z.boolean(),
  jobTitle: z.string().nullable(),
});

export const firstPlacementBodySchema = z.strictObject({
  departmentId: z.uuid(),
  effectiveFrom: businessDateSchema('effectiveFrom must be a real date as YYYY-MM-DD.'),
});
/**
 * The correction of the first placement (`QĐ-113e`): a department and/or a day, and the reason, which is kept in the Audit Trail. A body with
 * neither the department nor the day is refused by the service (EMPLOYEE.UPDATE_EMPTY).
 */
export const correctFirstPlacementBodySchema = z.strictObject({
  departmentId: z.uuid().optional(),
  effectiveFrom: businessDateSchema('effectiveFrom must be a real date as YYYY-MM-DD.').optional(),
  reason: z.string().normalize('NFC').trim().min(1).max(500),
});
export class CorrectFirstPlacementBodyDto extends createZodDto(correctFirstPlacementBodySchema) {}
export class FirstPlacementBodyDto extends createZodDto(firstPlacementBodySchema) {}

export class CreateEmployeeBodyDto extends createZodDto(createEmployeeBodySchema) {}
export class EmployeeResponseDto extends createZodDto(successEnvelopeSchema(employeeSchema)) {}
export class UpdateEmployeeBodyDto extends createZodDto(updateEmployeeBodySchema) {}
export class EmployeeIdParamDto extends createZodDto(employeeIdParamSchema) {}

const maintainedEmployeeSchema = z.strictObject({
  id: z.uuid(),
  employeeCode: z.string(),
  fullName: z.string(),
  workEmail: z.string().nullable(),
  employmentType,
  hireDate: z.string(),
  contractEndDate: z.string().nullable(),
  jobTitle: z.string().nullable(),
  status: z.enum(['ACTIVE', 'TERMINATED']),
  workState: employeeWorkState,
});
export class MaintainedEmployeeResponseDto extends createZodDto(successEnvelopeSchema(maintainedEmployeeSchema)) {}
