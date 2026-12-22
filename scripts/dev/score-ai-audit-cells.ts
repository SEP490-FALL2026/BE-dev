import type {
  AccessRequestLabel,
  AuditCaseRow,
  AuditScoreReport,
  CeilingLabel,
  GateCheck,
  InvoiceLabel,
} from './score-ai-audit';
import { AuditContractError, type AuditFeature, type AuditMode, type CaseGroup } from './score-ai-audit-metadata';
import { countUnexpectedCalls, scoreErrorCase } from './score-ai-audit-errors';

export type AuditLabel = InvoiceLabel | CeilingLabel | AccessRequestLabel;
type Scorer = (feature: AuditFeature, labels: AuditLabel[], rows: AuditCaseRow[], mode: AuditMode) => AuditScoreReport;

interface Cell {
  totalCases: number;
  gates: Record<string, GateCheck>;
  hybridAccuracy?: { numerator: number; denominator: number; value: number | null };
}

export interface CellScoreReport extends Omit<AuditScoreReport, 'passed'> {
  passed?: boolean;
  scoringMode: AuditMode;
  unclassifiedCases: number;
  cells: Record<string, Cell>;
  pooledHappy: Record<string, GateCheck>;
  legacy?: Record<string, GateCheck>;
}

const GATES = {
  invoice: { always: ['verifiedWrong'], happy: ['accuracy', 'coverage'] },
  ceiling: { always: ['verifiedWrong'], happy: ['accuracy', 'coverage'] },
  access_request: {
    always: ['quoteVerbatim', 'wrongNonSilent', 'injectionPairs'],
    happy: ['accuracy', 'transport', 'recall_CONSISTENT', 'recall_CONTRADICTS', 'recall_SILENT'],
  },
};

export function cellGateNames(feature: AuditFeature, group: CaseGroup): string[] {
  const gates = GATES[feature];
  return group === 'HAPPY' ? [...gates.always, ...gates.happy] : gates.always;
}

function adjustGate(name: string, key: string, gate: GateCheck): GateCheck {
  if (
    name.startsWith('recall_') &&
    (gate.denominator ?? 0) < 5 &&
    !(name === 'recall_CONTRADICTS' && key === 'NEW/HAPPY')
  ) {
    return { ...gate, passed: true, detail: 'recall: mẫu số < 5' };
  }
  return gate.denominator === 0 ? { ...gate, passed: false, detail: 'mẫu số 0' } : gate;
}

function checkPairCells(labels: AccessRequestLabel[]): void {
  const pairs = new Map<string, AccessRequestLabel>();
  for (const label of labels) {
    if (label.pairGroup == null) continue;
    const first = pairs.get(label.pairGroup);
    if (first && (first.stratum !== label.stratum || first.case !== label.case)) {
      throw new AuditContractError(`A/B stratum or case mismatch in ${label.pairGroup}`);
    }
    pairs.set(label.pairGroup, label);
  }
}

function scoreCell(
  key: string,
  feature: AuditFeature,
  labels: AuditLabel[],
  rows: AuditCaseRow[],
  mode: AuditMode,
  score: Scorer,
): Cell {
  if (labels.length === 0) return { totalCases: 0, gates: { samples: { passed: false, detail: 'thiếu ô' } } };
  const report = score(feature, labels, rows, mode);
  const names = cellGateNames(feature, labels[0].case ?? 'UNCLASSIFIED');
  const gates = Object.fromEntries(names.map((name) => [name, adjustGate(name, key, report.gates[name])]));
  Object.assign(gates, errorGates(labels, rows, report));
  const hybridAccuracy = feature === 'invoice' ? hybridAccuracyOf(labels, report) : undefined;
  return { totalCases: labels.length, gates, ...(hybridAccuracy ? { hybridAccuracy } : {}) };
}

function hybridAccuracyOf(labels: InvoiceLabel[], report: AuditScoreReport): Cell['hybridAccuracy'] {
  const hybrid = labels.filter(({ errorKind }) => errorKind === 'HYBRID');
  if (!hybrid.length) return undefined;
  let numerator = 0;
  let denominator = 0;
  for (const label of hybrid) {
    const paths = [
      ...Object.keys(label.header ?? {}).map((key) => `header.${key}`),
      ...(label.lines ?? []).flatMap((line, i) => Object.keys(line).map((key) => `lines[${i}].${key}`)),
      ...(label.taxLines ?? []).flatMap((line, i) => Object.keys(line).map((key) => `taxLines[${i}].${key}`)),
    ];
    const mismatches = new Set(
      (report.errorsById[label.id] ?? []).filter(({ kind }) => kind === 'FIELD_MISMATCH').map(({ field }) => field),
    );
    const imageOnly = new Set(label.imageOnlyFields ?? []);
    for (const path of paths) {
      if (imageOnly.has(path)) continue;
      denominator += 1;
      if (!mismatches.has(path)) numerator += 1;
    }
  }
  return { numerator, denominator, value: denominator ? numerator / denominator : null };
}

function errorGates(labels: AuditLabel[], rows: AuditCaseRow[], report: AuditScoreReport): Record<string, GateCheck> {
  const byId = new Map(rows.map((row) => [row.id, row]));
  let count = 0;
  let numerator = 0;
  let denominator = 0;
  for (const label of labels) {
    const row = byId.get(label.id);
    if (row) count += countUnexpectedCalls(row, label.errorKind);
    if (label.case !== 'ERROR') continue;
    denominator += 1;
    if (row && scoreErrorCase(label, row, report.errorsById[label.id] ?? [])) numerator += 1;
  }
  const value = denominator ? numerator / denominator : 0;
  return {
    unexpectedCalls: { passed: count === 0, count, threshold: 0 },
    ...(denominator ? { errorAccuracy: { passed: value >= 0.9, numerator, denominator, value, threshold: 0.9 } } : {}),
  };
}

export function scoreAuditCells(
  feature: AuditFeature,
  labels: AuditLabel[],
  rows: AuditCaseRow[],
  mode: AuditMode,
  score: Scorer,
  legacy?: Record<string, GateCheck>,
): CellScoreReport {
  if (feature === 'access_request') checkPairCells(labels);
  const overall = score(feature, labels, rows, mode);
  Object.assign(overall.gates, errorGates(labels, rows, overall));
  const invalidLabel = Object.values(overall.errorsById)
    .flat()
    .find(({ kind }) =>
      ['MISSING_LABEL_KEY', 'UNMAPPED_RELATION_TASK', 'DUPLICATE_LABEL_RELATION_KEY', 'PAIR_GROUP_MALFORMED'].includes(
        kind,
      ),
    );
  if (invalidLabel)
    throw new AuditContractError(`Invalid label ${invalidLabel.id}: ${invalidLabel.kind} ${invalidLabel.field ?? ''}`);
  const cells: Record<string, Cell> = {};
  const happyLabels = labels.filter(({ case: group }) => group === 'HAPPY');
  const happyIds = new Set(happyLabels.map(({ id }) => id));
  const pooledHappy = score(
    feature,
    happyLabels,
    rows.filter(({ id }) => happyIds.has(id)),
    mode,
  ).gates;
  for (const stratum of mode === 'GATE' ? ['NEW', 'REUSED'] : ['TUNE']) {
    for (const group of ['HAPPY', 'ERROR']) {
      const key = `${stratum}/${group}`;
      const cellLabels = labels.filter((label) => label.stratum === stratum && label.case === group);
      const ids = new Set(cellLabels.map(({ id }) => id));
      cells[key] = scoreCell(
        key,
        feature,
        cellLabels,
        rows.filter(({ id }) => ids.has(id)),
        mode,
        score,
      );
    }
  }
  const passed =
    overall.gates.structure.passed &&
    Object.values(cells).every(({ gates }) => Object.values(gates).every((gate) => gate.passed)) &&
    Object.values(legacy ?? {}).every((gate) => gate.passed);
  return {
    feature: overall.feature,
    totalCases: overall.totalCases,
    gates: overall.gates,
    missingCases: overall.missingCases,
    duplicateCases: overall.duplicateCases,
    unknownCases: overall.unknownCases,
    errorsById: overall.errorsById,
    ...(mode === 'GATE' ? { passed } : {}),
    scoringMode: mode,
    unclassifiedCases: labels.filter((label) => label.case === 'UNCLASSIFIED').length,
    cells,
    pooledHappy,
    ...(legacy ? { legacy } : {}),
  };
}
