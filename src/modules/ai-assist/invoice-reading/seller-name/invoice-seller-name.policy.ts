import type { InvoiceTextSource } from '../../ai-service/ai-contract-v2.types';
import { spanToValue, type Field } from '../invoice-span.policy';

/**
 * Verifies the seller name span verbatim against sourceText (SPEC H2).
 * OCR output is downgraded to NEEDS_CHECK just like other extracted fields.
 */
export function sellerNameField(
  span: { text: string } | null,
  sourceText: string,
  textSource: InvoiceTextSource,
): Field {
  const field = spanToValue(span, 'text', 'en', sourceText);
  return textSource === 'OCR' && field.status === 'VERIFIED'
    ? { ...field, status: 'NEEDS_CHECK', reason: 'OCR' }
    : field;
}
