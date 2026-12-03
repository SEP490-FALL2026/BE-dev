import { z } from 'zod';
import { businessDateAt, isBusinessDate, type BusinessDate } from '../../../core/business-date';

export interface ParsedVcbRates {
  rateDate: BusinessDate;
  rates: Array<{ currency: string; sell: string }>;
}

const RATE_NUMBER = /^\d{1,7}(?:\.\d{1,4})?$/;

const vcbJsonItemSchema = z.strictObject({
  currencyName: z.string().optional(),
  currencyCode: z.string().trim().length(3),
  cash: z.string().optional(),
  transfer: z.string().optional(),
  sell: z.string(),
  icon: z.string().optional(),
});

const vcbJsonPayloadSchema = z.strictObject({
  Count: z.number().int().nonnegative().optional(),
  Date: z.string().min(1),
  UpdatedDate: z.string().optional(),
  Data: z.array(vcbJsonItemSchema),
});

function parseVcbDate(raw: string): BusinessDate | null {
  const trimmed = raw.trim();
  const ymd = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  if (ymd && isBusinessDate(ymd[1])) return ymd[1];
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return null;
  return businessDateAt(new Date(parsed), 'Asia/Ho_Chi_Minh');
}

export function parseVcbJson(raw: string): ParsedVcbRates {
  const parsedJson: unknown = JSON.parse(raw);
  const payload = vcbJsonPayloadSchema.parse(parsedJson);
  const rateDate = parseVcbDate(payload.Date);
  if (!rateDate) throw new Error(`Invalid VCB JSON Date: ${payload.Date}`);

  const rates: Array<{ currency: string; sell: string }> = [];
  for (const item of payload.Data) {
    const currency = item.currencyCode.toUpperCase();
    const sell = item.sell.trim().replaceAll(',', '');
    if (currency === 'VND' || sell === '-' || sell === '0' || sell === '0.00') continue;
    if (!RATE_NUMBER.test(sell) || Number(sell) <= 0) continue;
    rates.push({ currency, sell });
  }
  return { rateDate, rates };
}
