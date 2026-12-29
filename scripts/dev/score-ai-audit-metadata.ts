import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const AUDIT_FEATURES = ['invoice', 'ceiling', 'access_request'] as const;
export type AuditFeature = (typeof AUDIT_FEATURES)[number];
export type AuditMode = 'GATE' | 'REPORT';
export type AuditLayout = 'tune' | 'holdout';
export type Stratum = 'NEW' | 'REUSED' | 'TUNE';
export type CaseGroup = 'HAPPY' | 'ERROR' | 'UNCLASSIFIED';

const ERROR_KINDS = {
  invoice: ['NOT_DOCUMENT', 'SCAN', 'HYBRID', 'AI_UNAVAILABLE', 'AI_TIMEOUT'],
  ceiling: ['NOT_DOCUMENT', 'SCAN', 'AI_UNAVAILABLE', 'AI_TIMEOUT'],
  access_request: ['EMPTY_REASON'],
} as const;

export type ErrorKind = (typeof ERROR_KINDS)[AuditFeature][number];

export interface LabelMetadata {
  stratum?: Stratum;
  case?: CaseGroup;
  errorKind?: ErrorKind;
  imageOnlyFields?: string[];
}

export class AuditContractError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuditContractError';
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseAuditMode(value: string | undefined): AuditMode | undefined {
  if (value === undefined || value === 'GATE' || value === 'REPORT') return value;
  throw new AuditContractError(`Invalid audit mode: ${value}`);
}

export function parseAuditFeatures(value: string): AuditFeature[] {
  const items = value.split(',').map((item) => item.trim());
  const features = items.map((item) => {
    const feature = AUDIT_FEATURES.find((known) => known === item);
    if (!feature) throw new AuditContractError(`Unknown audit feature: ${item}`);
    return feature;
  });
  if (new Set(features).size !== features.length) throw new AuditContractError('Duplicate audit feature');
  return features;
}

export function featureDirectory(root: string, feature: AuditFeature, layout: AuditLayout): string {
  return layout === 'tune' ? join(root, feature, 'tune') : join(root, feature);
}

export function loadSidecar(path: string, optional = false): Record<string, unknown> {
  let contents: string;
  try {
    contents = readFileSync(path, 'utf8');
  } catch (error) {
    if (optional && isRecord(error) && error.code === 'ENOENT') return {};
    throw error;
  }
  const data: unknown = JSON.parse(contents.replace(/^\uFEFF/u, ''));
  if (!isRecord(data) || data.schema !== 1 || !isRecord(data.cases)) {
    throw new AuditContractError(`Invalid sidecar schema: ${path}`);
  }
  return data.cases;
}

export function analysisPeopleFromFacts(
  refs: Record<string, unknown>,
  property: 'factPeople' | 'questionPeople',
): Map<string, string> {
  const people = new Map<string, string>();
  for (const input of Object.values(refs)) {
    if (!isRecord(input) || !isRecord(input[property])) continue;
    for (const [key, person] of Object.entries(input[property])) {
      if (typeof person === 'string') people.set(key, person);
    }
  }
  return people;
}

function resolveReportStratum(source: Record<string, unknown>, fallback?: unknown): Stratum {
  const raw = source.stratum ?? fallback;
  if (raw === undefined || raw === null) return 'TUNE';
  if (raw === 'NEW' || raw === 'REUSED' || raw === 'TUNE') return raw;
  return raw as Stratum;
}

function readMetadata(
  source: unknown,
  id: string,
  feature: AuditFeature,
  mode: AuditMode,
  fallbackStratum?: unknown,
): LabelMetadata {
  const data = isRecord(source) ? source : {};
  const group = data.case;
  const stratum = mode === 'REPORT' ? resolveReportStratum(data, fallbackStratum) : data.stratum;
  const kind = ERROR_KINDS[feature].find((known) => known === data.errorKind);
  if (stratum !== 'NEW' && stratum !== 'REUSED' && stratum !== 'TUNE') {
    throw new AuditContractError(`Invalid stratum for ${id}`);
  }
  if (mode === 'GATE' && stratum === 'TUNE') throw new AuditContractError(`Invalid GATE stratum for ${id}`);
  if (group !== 'HAPPY' && group !== 'ERROR') throw new AuditContractError(`Invalid case for ${id}`);
  if (group === 'ERROR' ? !kind : data.errorKind !== undefined && data.errorKind !== null) {
    throw new AuditContractError(`Invalid errorKind for ${id}`);
  }
  const fields = data.imageOnlyFields;
  if (kind === 'HYBRID' && (!Array.isArray(fields) || !fields.every((field) => typeof field === 'string'))) {
    throw new AuditContractError(`Invalid HYBRID imageOnlyFields for ${id}`);
  }
  return {
    stratum,
    case: group,
    errorKind: kind,
    imageOnlyFields: kind === 'HYBRID' ? (fields as string[]) : undefined,
  };
}

export function applyAuditMetadata<T extends { id: string; stratum?: Stratum }>(
  feature: AuditFeature,
  labels: T[],
  dir: string,
  mode: AuditMode | undefined,
): Array<T & LabelMetadata> {
  if (!mode) return labels;
  const caseMap = mode === 'REPORT' ? loadSidecar(join(dir, 'case-map.json'), true) : {};
  const seen = new Set<string>();
  return labels.map((label) => {
    if (seen.has(label.id)) throw new AuditContractError(`Duplicate label ID: ${label.id}`);
    seen.add(label.id);
    const unclassifiedStratum =
      label.stratum === 'NEW' || label.stratum === 'REUSED' || label.stratum === 'TUNE' ? label.stratum : 'TUNE';
    const metadata: LabelMetadata =
      mode === 'REPORT' && !Object.hasOwn(caseMap, label.id)
        ? { stratum: unclassifiedStratum, case: 'UNCLASSIFIED', errorKind: undefined, imageOnlyFields: undefined }
        : readMetadata(mode === 'REPORT' ? caseMap[label.id] : label, label.id, feature, mode, label.stratum);
    return { ...label, ...metadata };
  });
}
