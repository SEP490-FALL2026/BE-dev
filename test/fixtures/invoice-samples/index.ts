import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type {
  InvoiceParsedV2,
  InvoiceTextSource,
} from '../../../src/modules/ai-assist/ai-service/ai-contract-v2.types';
import type {
  InvoiceLayout,
  LineKind,
  PrefillWarning,
} from '../../../src/modules/ai-assist/invoice-reading/prefill/invoice-prefill.types';

export interface InvoiceSampleFixture {
  id: string;
  constructed: boolean;
  vendor: string;
  description: string;
  text: string;
  locale: 'vi' | 'en';
  textSource: InvoiceTextSource;
  parsed: InvoiceParsedV2;
  expected: {
    layouts: InvoiceLayout[];
    lineKinds: LineKind[];
    currency: string | null;
    subtotal: string | null;
    taxTotal: string | null;
    total: string | null;
    warnings: PrefillWarning[];
    prefillBody?: Record<string, unknown>;
  };
}

export function loadInvoiceSamples(): InvoiceSampleFixture[] {
  const raw = readFileSync(join(__dirname, 'samples.json'), 'utf8');
  return JSON.parse(raw) as InvoiceSampleFixture[];
}
