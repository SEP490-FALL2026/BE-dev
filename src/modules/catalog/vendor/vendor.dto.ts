import { z } from 'zod';
import { normalizeDisplayName } from '../../../core/display-name';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';

/**
 * The shape and the sizes the profile policy keeps (at most twenty lines, a name of at most 100 characters, counted as the
 * policy keeps it) are checked here, so a body over them is a `VALIDATION_ERROR`. Whether a tax name is empty or repeated, or a rate is a percentage
 * of at most two decimals between 0 and 100, is judged by the profile policy and answers with its own
 * `VENDOR_TAX_PROFILE.*` code. Money is text, never a JSON number (ADR-0007).
 */
const group = z.enum(['T1', 'T2', 'T3']);
const payer = z.enum(['VENDOR_COLLECTS', 'BUYER_REMITS']);

const MAX_TAX_TYPE_LENGTH = 100;
/** A tax name is counted as the profile policy keeps it (accents composed, the blanks at its ends dropped, runs of blanks collapsed), not as it is typed. */
const taxType = z
  .string()
  .superRefine((value, context) => {
    if (normalizeDisplayName(value).length > MAX_TAX_TYPE_LENGTH) {
      context.addIssue({
        code: 'too_big',
        origin: 'string',
        maximum: MAX_TAX_TYPE_LENGTH,
        inclusive: true,
        input: value,
      });
    }
  })
  .meta({
    description: `At most ${MAX_TAX_TYPE_LENGTH} characters counted after the blanks at its ends are dropped, runs of blanks are collapsed to one and accents are composed (NFC); it is kept that way.`,
  });

export const declareTaxProfileBodySchema = z.strictObject({
  group: group.optional(),
  lines: z.array(z.strictObject({ taxType, ratePercent: z.string().max(20), deductible: z.boolean() })).max(20),
});

const pageQuery = {
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
};
export const listVendorsQuerySchema = z.strictObject({
  search: z.string().max(100).optional(),
  taxProfile: z.enum(['DECLARED', 'MISSING']).optional(),
  ...pageQuery,
});
export const historyQuerySchema = z.strictObject(pageQuery);
export const taxEstimateQuerySchema = z.strictObject({
  netAmount: z.string().max(40),
  currency: z.string().regex(/^[A-Z]{3}$/),
});
export const vendorIdParamSchema = z.strictObject({ id: z.uuid() });

const lineSchema = z.strictObject({
  taxType: z.string(),
  ratePercent: z.string(),
  deductible: z.boolean(),
  payer,
});
const profileSchema = z.strictObject({
  group,
  lines: z.array(lineSchema),
  version: z.number().int().positive(),
  declaredBy: z.uuid(),
  declaredAt: z.iso.datetime(),
});
const vendorSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  dictionaryGroupId: z.uuid().nullable(),
  taxProfileStatus: z.enum(['DECLARED', 'MISSING']),
  taxGroup: group.nullable(),
});
const pagination = z.strictObject({
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});
const taxProfileResponseSchema = z.strictObject({
  vendorId: z.uuid(),
  status: z.enum(['DECLARED', 'MISSING']),
  profile: profileSchema.nullable(),
});
const noProfile = 'null when the vendor has no tax profile (basis NO_PROFILE).';
const zeroNoProfile = '"0" when the vendor has no tax profile (basis NO_PROFILE, Owner 03/12/2026).';
const estimateSchema = z.strictObject({
  basis: z.enum(['PROFILE', 'NO_PROFILE']).meta({
    description:
      'PROFILE: estimated by the profile Finance declared. NO_PROFILE: the vendor has none, so no tax is guessed and every tax amount is "0".',
  }),
  label: z.enum(['ESTIMATE', 'NO_PROFILE']),
  group: group.nullable().meta({ description: `The tax group of the profile; ${noProfile}` }),
  currency: z.string(),
  netAmount: z.string(),
  taxAmount: z.string().meta({ description: `The estimated tax; ${zeroNoProfile}` }),
  deductibleTaxAmount: z.string().meta({ description: `The deductible part of the tax; ${zeroNoProfile}` }),
  nonDeductibleTaxAmount: z.string().meta({ description: `The part of the tax that is a real cost; ${zeroNoProfile}` }),
  estimatedCost: z.string().meta({
    description: `The price before tax plus the non-deductible tax; equal to netAmount when basis is NO_PROFILE.`,
  }),
  lines: z
    .array(lineSchema.extend({ taxAmount: z.string() }))
    .meta({ description: 'Empty when the vendor has no tax profile.' }),
});

export class DeclareTaxProfileBodyDto extends createZodDto(declareTaxProfileBodySchema) {}
export class ListVendorsQueryDto extends createZodDto(listVendorsQuerySchema) {}
export class TaxProfileHistoryQueryDto extends createZodDto(historyQuerySchema) {}
export class TaxEstimateQueryDto extends createZodDto(taxEstimateQuerySchema) {}
export class VendorIdParamDto extends createZodDto(vendorIdParamSchema) {}
export class VendorPageResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ items: z.array(vendorSchema), pagination })),
) {}
export class TaxProfileResponseDto extends createZodDto(successEnvelopeSchema(taxProfileResponseSchema)) {}
export class DeclaredTaxProfileResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ profile: profileSchema, changed: z.boolean() })),
) {}
export class TaxProfileHistoryResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ items: z.array(profileSchema), pagination })),
) {}
export class TaxEstimateResponseDto extends createZodDto(successEnvelopeSchema(estimateSchema)) {}
