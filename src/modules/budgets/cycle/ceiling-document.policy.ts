import type { CeilingDocumentCheck } from './ceiling-document-check.json';

export const CEILING_DOCUMENT_WARNINGS_MAX = 8;
export const CEILING_DOCUMENT_WARNING_CODES = [
  'CEILING_FILE_UNREADABLE',
  'CEILING_FILE_YEAR_MISMATCH',
  'CEILING_FILE_AMOUNT_MISMATCH',
  'CEILING_FILE_RESERVE_MISMATCH',
  'CEILING_UNREADABLE',
  'CEILING_AMOUNT_MISMATCH',
  'CEILING_YEAR_MISMATCH',
  'CEILING_NEEDS_CHECK',
] as const;

interface CeilingCycle {
  year: number;
  annualCeilingMinor: bigint;
  sharedPoolReserveMinor: bigint | null;
}
type WarningCode = (typeof CEILING_DOCUMENT_WARNING_CODES)[number];

const warning = (code: WarningCode, expected: string | null = null, actual: string | null = null) => ({
  code,
  expected,
  actual,
});

function xlsxWarnings(part: CeilingDocumentCheck['xlsx'], cycle: CeilingCycle) {
  if (!part) return [];
  if (part.unreadable) return [warning('CEILING_FILE_UNREADABLE')];

  const values = [
    ['CEILING_FILE_YEAR_MISMATCH', String(cycle.year), String(part.year)],
    ['CEILING_FILE_AMOUNT_MISMATCH', String(cycle.annualCeilingMinor), part.ceilingMinor],
    ['CEILING_FILE_RESERVE_MISMATCH', String(cycle.sharedPoolReserveMinor ?? 0n), part.reserveMinor],
  ] as const;
  return values.flatMap(([code, expected, actual]) => (expected === actual ? [] : [warning(code, expected, actual)]));
}

function pdfWarnings(part: CeilingDocumentCheck['pdf'], cycle: CeilingCycle, aiTrusted: boolean) {
  if (!part) return [];
  if (part.unreadable) return [warning('CEILING_UNREADABLE')];
  if (!aiTrusted || part.providerMode !== 'MODEL') return [warning('CEILING_NEEDS_CHECK')];

  const values = [
    ['CEILING_AMOUNT_MISMATCH', String(cycle.annualCeilingMinor), part.ceilingAmountMinor],
    ['CEILING_YEAR_MISMATCH', String(cycle.year), part.year],
  ] as const;
  const warnings = values.flatMap(([code, expected, field]) => {
    if (field.status !== 'VERIFIED' || field.value === null || String(field.value) === expected) return [];
    return [warning(code, expected, String(field.value))];
  });
  if (values.some(([, , field]) => field.status !== 'VERIFIED' || field.value === null))
    warnings.push(warning('CEILING_NEEDS_CHECK'));
  return warnings;
}

export function ceilingDocumentWarnings(check: CeilingDocumentCheck, cycle: CeilingCycle, aiTrusted: boolean) {
  return [...xlsxWarnings(check.xlsx, cycle), ...pdfWarnings(check.pdf, cycle, aiTrusted)];
}

export function ceilingDocumentOf(
  cycle: CeilingCycle & { ceilingDocumentCheck?: CeilingDocumentCheck | null },
  aiTrusted: boolean,
) {
  const check = cycle.ceilingDocumentCheck;
  return check ? { ...check, warnings: ceilingDocumentWarnings(check, cycle, aiTrusted) } : null;
}
