import { z } from 'zod';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';

/** Why Finance returns the invoice: what the IT Admin reads to put it right before submitting it again. */
export const purchaseInvoiceReturnSchema = z.strictObject({
  reason: z
    .string()
    .trim()
    .min(1)
    .max(1000)
    .meta({ description: 'Why the invoice is returned. Required; the IT Admin reads it.' }),
});

export class PurchaseInvoiceReturnBodyDto extends createZodDto(purchaseInvoiceReturnSchema) {}

export const purchaseInvoiceConfirmSchema = z
  .strictObject({
    challengeId: z.uuid().optional(),
    code: z.string().trim().min(1).max(16).optional(),
    statementVersion: z.string().trim().min(1).max(64).optional(),
    statementAccepted: z.boolean().optional(),
  })
  .optional()
  .default({});

export class PurchaseInvoiceConfirmBodyDto extends createZodDto(purchaseInvoiceConfirmSchema) {}

export const purchaseInvoiceSigningChallengeSchema = z.strictObject({
  challengeId: z.uuid(),
  expiresAt: z.iso.datetime(),
  resendAvailableAt: z.iso.datetime(),
  sentTo: z.string(),
  statement: z.strictObject({
    version: z.string(),
    text: z.string(),
  }),
});

export class PurchaseInvoiceSigningChallengeResponseDto extends createZodDto(
  successEnvelopeSchema(purchaseInvoiceSigningChallengeSchema),
) {}

const taxAmountInput = z.strictObject({ amount: z.string().max(40) });

/** Reclassifies deductible and non-deductible tax on a submitted invoice while keeping total tax unchanged. */
export const purchaseInvoiceTaxSplitSchema = z.strictObject({
  deductibleTax: taxAmountInput.meta({
    description: 'Reclassified deductible tax in VND (non-negative). Total tax must remain unchanged.',
  }),
  nonDeductibleTax: taxAmountInput.meta({
    description: 'Reclassified non-deductible tax in VND (non-negative). Total tax must remain unchanged.',
  }),
});

export class PurchaseInvoiceTaxSplitBodyDto extends createZodDto(purchaseInvoiceTaxSplitSchema) {}
