import type ExcelJS from 'exceljs';
import { cellText, integerCell, normalizeLabel } from '../../../infrastructure/spreadsheet/cells';
import { BUDGET_VERSION_FORM_TEMPLATE as layout } from './version-form-template.policy';
import {
  VERSION_FORM_PROBLEMS_MAX,
  VERSION_FORM_WARNINGS_MAX,
  type VersionFormCheck,
  type VersionFormFacts,
  type VersionFormLine,
  type VersionFormProblem,
  type VersionFormRead,
  type VersionFormRow,
  type VersionFormWarning,
} from './version-form.types';

type ReadForm = Extract<VersionFormRead, { kind: 'READ' }>;
type CurrentLine = { lineCode: string; software: string | null; plan: string | null; amountMinor: bigint | null };

function formatSoftwarePlan(software: string, plan: string | null): string {
  const trimmedSoftware = software.trim().slice(0, 200);
  const trimmedPlan = (plan ?? '').trim().slice(0, 200);
  return trimmedPlan ? `${trimmedSoftware} · ${trimmedPlan}` : trimmedSoftware;
}

function lineKey(code: string): string {
  return code.startsWith('CP-') ? `CS-${code.slice(3)}` : code;
}

function sourceOf(code: string): VersionFormLine['source'] {
  if (code.startsWith('CS-')) return 'CARRIED_OVER';
  if (code.startsWith('CP-')) return 'PENDING_SPEND';
  if (code.startsWith('BM10-')) return 'PROPOSAL';
  return 'FINANCE_ADDED';
}

function problem(
  kind: VersionFormProblem['kind'],
  fields: Omit<Partial<VersionFormProblem>, 'kind'>,
): VersionFormProblem {
  return { kind, row: null, column: null, expected: null, actual: null, ...fields };
}

function warning(
  code: VersionFormWarning['code'],
  lineCode: string | null,
  expected: bigint | null,
  actual: bigint | null,
  reason: string | null = null,
): VersionFormWarning {
  return { code, lineCode, expected: expected?.toString() ?? null, actual: actual?.toString() ?? null, reason };
}

function headerProblems(read: ReadForm, facts: VersionFormFacts): VersionFormProblem[] {
  const values = [String(facts.year), facts.costCenterCode, null, facts.versionId];
  return read.fields.flatMap(({ row, label, value, present }, index) => {
    const expected = values[index];
    if (present && (expected === null || value === expected)) return [];
    return [problem('HEADER_MISMATCH', { row, column: label, expected, actual: value })];
  });
}

function amountOf(cell: ExcelJS.CellValue): bigint | null {
  const amount = integerCell(cell);
  return amount !== null && amount >= 0n ? amount : null;
}

function finalOf(line: VersionFormRow, problems: VersionFormProblem[]): bigint | null {
  const column = layout.columns[8];
  const amount = amountOf(line.final);
  if (amount !== null) return amount;

  const actual = cellText(line.final).trim() || null;
  const empty = line.final == null || (typeof line.final === 'string' && actual === null);
  problems.push(problem(empty ? 'REQUIRED_EMPTY' : 'WRONG_TYPE', { row: line.row, column, actual }));
  return null;
}

function mismatch(
  kind: 'BASE_MISMATCH' | 'RESERVE_MISMATCH',
  expected: bigint,
  actual: bigint,
  row: number | null = null,
): VersionFormProblem {
  return problem(kind, { row, column: layout.columns[8], expected: String(expected), actual: String(actual) });
}

function checkReserve(read: ReadForm, expected: bigint, problems: VersionFormProblem[]): void {
  const reserve = amountOf(read.reserve);
  if (reserve === null) {
    problems.push(
      problem('WRONG_TYPE', {
        row: read.reserveRow,
        column: layout.columns[8],
        actual: cellText(read.reserve).trim() || null,
      }),
    );
  } else if (reserve !== expected) {
    problems.push(mismatch('RESERVE_MISMATCH', expected, reserve, read.reserveRow));
  }
}

function checkLineCode(
  line: VersionFormRow,
  requested: bigint | null,
  seen: Set<string>,
  problems: VersionFormProblem[],
): boolean {
  if (!line.lineCode) return false;
  const key = lineKey(line.lineCode);
  const duplicate = seen.has(key);
  if (requested === null || duplicate) {
    problems.push(problem('UNKNOWN_LINE_CODE', { row: line.row, column: layout.columns[0], actual: line.lineCode }));
  }
  seen.add(key);
  return duplicate;
}

function checkLineText(line: VersionFormRow, needsReason: boolean, problems: VersionFormProblem[]): void {
  if (!line.software) problems.push(problem('REQUIRED_EMPTY', { row: line.row, column: layout.columns[2] }));
  if (needsReason && !line.reason) {
    problems.push(problem('REASON_REQUIRED', { row: line.row, column: layout.columns[9] }));
  }
}

function lineWarning(line: VersionFormLine, final: bigint, requested: bigint | null, duplicate: boolean) {
  if (!line.lineCode) return warning('FINANCE_ADDED_LINE', null, null, final, line.reason);
  if (duplicate || requested === null || final === requested) return null;

  const code = line.source === 'PROPOSAL' ? 'PROPOSAL_LINE_CHANGED' : 'CARRIED_OVER_CHANGED';
  return warning(code, line.lineCode, requested, final, line.reason);
}

function nameChangedWarning(line: VersionFormRow, current: CurrentLine, duplicate: boolean): VersionFormWarning | null {
  if (!line.lineCode || duplicate || current.amountMinor === null || !line.software) return null;
  const sameSoftware = normalizeLabel(line.software) === normalizeLabel(current.software ?? '');
  const samePlan = normalizeLabel(line.plan) === normalizeLabel(current.plan ?? '');
  if (sameSoftware && samePlan) return null;

  return {
    code: 'LINE_NAME_CHANGED',
    lineCode: line.lineCode,
    expected: formatSoftwarePlan(current.software ?? '', current.plan),
    actual: formatSoftwarePlan(line.software, line.plan),
    reason: line.reason.slice(0, 500) || null,
  };
}

function checkLine(
  line: VersionFormRow,
  current: CurrentLine,
  seen: Set<string>,
  problems: VersionFormProblem[],
  warnings: VersionFormWarning[],
): VersionFormLine | null {
  const { lineCode, software, plan } = line;
  const requested = current.amountMinor;
  const source = sourceOf(current.lineCode);
  const final = finalOf(line, problems);
  const duplicate = checkLineCode(line, requested, seen, problems);
  const changed = requested !== null && final !== null && final !== requested;
  checkLineText(line, !lineCode || (source === 'PROPOSAL' && changed), problems);
  if (final === null) return null;

  const checked: VersionFormLine = {
    lineCode: lineCode || null,
    source,
    software: software.slice(0, 200),
    plan: plan.slice(0, 200),
    requestedMinor: requested?.toString() ?? null,
    finalMinor: final.toString(),
    reason: line.reason.slice(0, 500) || null,
  };
  const result = lineWarning(checked, final, requested, duplicate);
  if (result) warnings.push(result);
  const nameWarning = nameChangedWarning(line, current, duplicate);
  if (nameWarning) warnings.push(nameWarning);
  return checked;
}

function checkLines(
  read: ReadForm,
  facts: VersionFormFacts,
  problems: VersionFormProblem[],
  warnings: VersionFormWarning[],
) {
  const current = new Map<string, CurrentLine>(
    facts.carriedOver.map((line) => [
      lineKey(line.lineCode),
      { lineCode: line.lineCode, software: line.software, plan: line.plan, amountMinor: line.amountMinor },
    ]),
  );
  for (const line of facts.proposalLines) {
    const lineCode = `BM10-${line.row}`;
    current.set(lineCode, {
      lineCode,
      software: line.software,
      plan: line.plan,
      amountMinor: BigInt(line.amountMinor),
    });
  }
  const seen = new Set<string>();
  const lines: VersionFormLine[] = [];
  let total = 0n;

  for (const line of read.rows) {
    const systemLine = current.get(lineKey(line.lineCode)) ?? {
      lineCode: line.lineCode,
      software: null,
      plan: null,
      amountMinor: null,
    };
    const checked = checkLine(line, systemLine, seen, problems, warnings);
    if (!checked) continue;
    lines.push(checked);
    total += BigInt(checked.finalMinor);
  }

  for (const [key, { lineCode, amountMinor }] of current) {
    if (!seen.has(key)) {
      warnings.push(
        warning(
          sourceOf(lineCode) === 'PROPOSAL' ? 'PROPOSAL_LINE_CUT' : 'CARRIED_OVER_MISSING',
          lineCode,
          amountMinor,
          null,
        ),
      );
    }
  }
  if (lines.length === read.rows.length && total !== facts.baseMinor) {
    problems.push(mismatch('BASE_MISMATCH', facts.baseMinor, total));
  }
  return { lines, total };
}

export function checkVersionForm(read: VersionFormRead, facts: VersionFormFacts): VersionFormCheck {
  const amounts = { baseMinor: facts.baseMinor.toString(), reserveMinor: facts.reserveMinor.toString() };
  if (read.kind === 'UNREADABLE') {
    return { ...amounts, problems: [read.problem], truncated: false, warnings: [], lines: [], suggestedBaseMinor: '0' };
  }
  const problems = headerProblems(read, facts);
  const warnings: VersionFormWarning[] = [];
  const { lines, total } = checkLines(read, facts, problems, warnings);
  checkReserve(read, facts.reserveMinor, problems);
  if (read.poolReserve !== null && facts.poolReserveMinor !== null && read.poolReserve !== facts.poolReserveMinor) {
    warnings.push(warning('POOL_RESERVE_CHANGED', null, facts.poolReserveMinor, read.poolReserve));
  }
  problems.sort((left, right) => (left.row ?? 0) - (right.row ?? 0) || left.kind.localeCompare(right.kind));
  warnings.sort(
    (left, right) => left.code.localeCompare(right.code) || (left.lineCode ?? '').localeCompare(right.lineCode ?? ''),
  );

  return {
    ...amounts,
    lines,
    warnings: warnings.slice(0, VERSION_FORM_WARNINGS_MAX),
    suggestedBaseMinor: total.toString(),
    problems: problems.slice(0, VERSION_FORM_PROBLEMS_MAX),
    truncated: problems.length > VERSION_FORM_PROBLEMS_MAX,
  };
}
