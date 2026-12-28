import { normalizeDisplayName } from '../../../core/display-name';
import { searchKey } from '../../../core/search-key';
import { z } from 'zod';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { repeatedItem, SOFTWARE_NOTE_MAX } from './department-software.policy';

/** At most this many places are added, and as many taken out, by one call (SPEC P16). */
export const SOFTWARE_LIST_CHANGES_MAX = 50;

const idParamSchema = z.strictObject({ id: z.uuid() });

const pageQuery = {
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(50),
};
const pageQuerySchema = z.strictObject(pageQuery);

/** A text of one to `SOFTWARE_NOTE_MAX` characters once trimmed, with no NUL: no text column keeps one, so the statement would fail and answer 500. */
const plainText = z
  .string()
  .trim()
  .min(1)
  .max(SOFTWARE_NOTE_MAX)
  .refine((value) => !value.includes('\u0000'), 'The text holds a character no text keeps.');

const noteSchema = plainText;

/** A place of the catalog the IT Admin adds: an application, alone or with one of its plans, and a note for the people who read the list. */
const placeToAddSchema = z.strictObject({
  applicationId: z.uuid(),
  planId: z.uuid().nullish(),
  note: noteSchema.nullish(),
});

/**
 * What the IT Admin in charge changes in the list, in one call: places to add (at most 50) and entries to take out (at most 50); the
 * removals are done first, so one call can replace a place with a new note. Empty, or the same place twice, is refused here; whether the
 * place is in the catalog and whether it is already listed is judged against the data.
 */
export const softwareListChangesBodySchema = z
  .strictObject({
    add: z.array(placeToAddSchema).max(SOFTWARE_LIST_CHANGES_MAX).optional(),
    remove: z.array(z.uuid()).max(SOFTWARE_LIST_CHANGES_MAX).optional(),
  })
  .superRefine((body, context) => {
    const add = body.add ?? [];
    const remove = body.remove ?? [];
    if (add.length === 0 && remove.length === 0) {
      context.addIssue({ code: 'custom', path: [], message: 'Give a place to add or an entry to take out.' });
    }
    if (repeatedItem(add.map((place) => ({ applicationId: place.applicationId, planId: place.planId ?? null })))) {
      context.addIssue({ code: 'custom', path: ['add'], message: 'The same place is given twice.' });
    }
    if (new Set(remove).size !== remove.length) {
      context.addIssue({ code: 'custom', path: ['remove'], message: 'The same entry is given twice.' });
    }
  });

const reasonSchema = plainText;

const boundedText = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((value) => !value.includes('\u0000'), 'The text holds a character no text keeps.');

const optionalBoundedText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((value) => !value.includes('\u0000'), 'The text holds a character no text keeps.')
    .nullish();

const httpsUrlSchema = boundedText(500).refine((value) => {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}, 'Must be an https URL.');

const dataClassSchema = z.enum(['NONE', 'INTERNAL', 'PERSONAL', 'SENSITIVE']);
const controlLevelSchema = z.enum(['FULL', 'PARTIAL', 'UNCONTROLLABLE']);
const securityEvidenceSchema = z.enum(['SOC2', 'ISO27001', 'OTHER', 'NONE']);

export const catalogProposalBodySchema = z.strictObject({
  kind: z.literal('CATALOG').optional(),
  applicationId: z.uuid(),
  planId: z.uuid().nullish(),
  reason: reasonSchema,
});

export const newApplicationProposalBodySchema = z.strictObject({
  kind: z.literal('NEW_APPLICATION'),
  softwareName: z
    .string()
    .transform(normalizeDisplayName)
    .pipe(boundedText(200))
    .refine((name) => searchKey(name).length > 0, 'The normalized software name is empty.'),
  homepageUrl: httpsUrlSchema,
  vendorName: boundedText(200),
  purpose: boundedText(2000),
  expectedUsers: z.number().int().min(1).max(10000),
  dataClass: dataClassSchema,
  needsSso: z.boolean(),
  integrationNote: optionalBoundedText(1000),
  alternativesConsidered: boundedText(2000),
  internalSoftware: z.boolean(),
  expectedPlanNote: optionalBoundedText(500),
  referenceUrl: z.union([httpsUrlSchema, z.literal('').transform(() => undefined)]).nullish(),
  reason: reasonSchema,
});

/** The proposal of the head: a place of the catalog (default CATALOG) or a NEW_APPLICATION for IT review (SPEC P18, R2). */
export const softwareProposalBodySchema = z.union([catalogProposalBodySchema, newApplicationProposalBodySchema]);

export const newApplicationAcceptanceBodySchema = z.strictObject({
  applicationId: z.uuid(),
  planId: z.uuid(),
  review: z.strictObject({
    adminConsole: z.boolean(),
    sso: z.boolean(),
    memberExport: z.boolean(),
    controlLevel: controlLevelSchema,
    securityEvidence: securityEvidenceSchema,
    dataLocation: boundedText(200),
    securityOpinion: optionalBoundedText(2000),
  }),
});

export const newApplicationAcceptanceOpenApiSchema = (() => {
  const schema = z.toJSONSchema(newApplicationAcceptanceBodySchema, {
    target: 'openapi-3.0',
    io: 'input',
  }) as Record<string, unknown>;
  delete schema.$schema;

  return schema;
})();

export const departmentSoftwareAcceptanceExamples = {
  CATALOG: { summary: 'Chấp nhận đề xuất từ danh mục', value: {} },
  NEW_APPLICATION: {
    summary: 'Chấp nhận đề xuất phần mềm mới',
    value: {
      applicationId: '37f4cd09-277b-45aa-832f-af1991d5a3bf',
      planId: '486977bb-649b-44be-9c74-a2b4a26afc52',
      review: {
        adminConsole: true,
        sso: true,
        memberExport: true,
        controlLevel: 'FULL',
        securityEvidence: 'SOC2',
        dataLocation: 'Singapore',
      },
    } satisfies z.input<typeof newApplicationAcceptanceBodySchema>,
  },
};

/** The rejection of a proposal: the reason is required (`QĐ-110t`). */
export const softwareProposalRejectionBodySchema = z.strictObject({ reason: reasonSchema });

export const softwareProposalListQuerySchema = z.strictObject({
  ...pageQuery,
  departmentId: z.uuid().optional(),
  state: z.enum(['PENDING', 'ACCEPTED', 'REJECTED']).optional(),
});

export const softwareEntrySchema = z.strictObject({
  entryId: z.uuid(),
  applicationId: z.uuid(),
  applicationName: z.string(),
  applicationLogoUrl: z.string().nullable().meta({
    description:
      'The https link to the logo image that the IT Admin pasted, or null. The server never checks it: it may be broken, so show the first letter of the name when the image does not load.',
  }),
  planId: z.uuid().nullable(),
  planName: z.string().nullable(),
  note: z.string().nullable(),
  addedAt: z.string(),
});

const personSchema = z.strictObject({ employeeId: z.uuid(), employeeCode: z.string(), fullName: z.string() });

const newApplicationIntakeWireSchema = z.strictObject({
  softwareName: z.string(),
  homepageUrl: z.string(),
  vendorName: z.string(),
  purpose: z.string(),
  expectedUsers: z.number().int(),
  dataClass: dataClassSchema,
  needsSso: z.boolean(),
  integrationNote: z.string().nullable(),
  alternativesConsidered: z.string(),
  internalSoftware: z.boolean(),
  expectedPlanNote: z.string().nullable(),
  referenceUrl: z.string().nullable(),
});

const newApplicationReviewWireSchema = z.strictObject({
  adminConsole: z.boolean(),
  sso: z.boolean(),
  memberExport: z.boolean(),
  controlLevel: controlLevelSchema,
  securityEvidence: securityEvidenceSchema,
  dataLocation: z.string(),
  securityOpinion: z.string().nullable(),
});

export const softwareProposalSchema = z.strictObject({
  proposalId: z.uuid(),
  kind: z.enum(['CATALOG', 'NEW_APPLICATION']),
  department: z.strictObject({ id: z.uuid(), code: z.string(), name: z.string() }),
  applicationId: z.uuid().nullable(),
  applicationName: z.string().nullable(),
  applicationLogoUrl: z.string().nullable().meta({
    description:
      'The https link to the logo image that the IT Admin pasted, or null. The server never checks it: it may be broken, so show the first letter of the name when the image does not load.',
  }),
  planId: z.uuid().nullable(),
  planName: z.string().nullable(),
  reason: z.string(),
  intake: newApplicationIntakeWireSchema.nullable(),
  review: newApplicationReviewWireSchema.nullable(),
  state: z.enum(['PENDING', 'ACCEPTED', 'REJECTED']),
  proposedBy: personSchema,
  proposedAt: z.string(),
  decidedAt: z.string().nullable(),
  decisionReason: z.string().nullable(),
});

const paginationSchema = z.strictObject({
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

export type SoftwareEntryWire = z.output<typeof softwareEntrySchema>;
export type SoftwareProposalWire = z.output<typeof softwareProposalSchema>;

export type SoftwareProposalBodyInput = z.output<typeof softwareProposalBodySchema>;
export type NewApplicationAcceptanceBodyInput = z.output<typeof newApplicationAcceptanceBodySchema>;

function namedZodDto<T extends z.ZodType>(name: string, schema: T) {
  const dto = createZodDto(schema);
  Object.defineProperty(dto, 'name', { value: name });

  return dto;
}

export class DepartmentSoftwareIdParamDto extends createZodDto(idParamSchema) {}
export class DepartmentSoftwareQueryDto extends createZodDto(pageQuerySchema) {}
export class DepartmentSoftwareChangesBodyDto extends createZodDto(softwareListChangesBodySchema) {}
export const DepartmentSoftwareProposalBodyDto = namedZodDto(
  'DepartmentSoftwareProposalBodyDto',
  softwareProposalBodySchema,
);
export type DepartmentSoftwareProposalBodyDto = z.infer<typeof softwareProposalBodySchema>;
export class DepartmentSoftwareRejectionBodyDto extends createZodDto(softwareProposalRejectionBodySchema) {}
export class DepartmentSoftwareProposalQueryDto extends createZodDto(softwareProposalListQuerySchema) {}

export class DepartmentSoftwareListResponseDto extends createZodDto(
  successEnvelopeSchema(
    z.strictObject({ departmentId: z.uuid(), items: z.array(softwareEntrySchema), pagination: paginationSchema }),
  ),
) {}
export class MyDepartmentSoftwareListResponseDto extends createZodDto(
  successEnvelopeSchema(
    z.strictObject({
      departmentId: z.uuid().nullable(),
      items: z.array(softwareEntrySchema),
      pagination: paginationSchema,
    }),
  ),
) {}
export class DepartmentSoftwareChangesResponseDto extends createZodDto(
  successEnvelopeSchema(
    z.strictObject({
      added: z.array(softwareEntrySchema).max(SOFTWARE_LIST_CHANGES_MAX),
      removed: z.array(z.uuid()).max(SOFTWARE_LIST_CHANGES_MAX),
    }),
  ),
) {}
export class DepartmentSoftwareProposalResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ proposal: softwareProposalSchema })),
) {}
export class DepartmentSoftwareAcceptanceResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ proposal: softwareProposalSchema, entryId: z.uuid() })),
) {}
export class DepartmentSoftwareProposalListResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ items: z.array(softwareProposalSchema), pagination: paginationSchema })),
) {}
