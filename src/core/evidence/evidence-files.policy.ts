import { EvidenceFileInvalidError, EvidenceFileRequiredError } from './evidence.errors';

export function requireEvidenceFiles(
  ids: readonly string[] | undefined,
  spec: { field: string; purpose: string; maxFiles: number },
): void {
  if (!ids?.length) throw new EvidenceFileRequiredError(spec.field, spec.purpose, spec.maxFiles);
}

/** Canonical UUID order also provides a consistent lock order across callers. */
export function assertEvidenceFileList(
  ids: readonly string[] | undefined,
  maxFiles: number,
  invalid: (problem: 'TOO_MANY' | 'DUPLICATE') => Error = (problem) => new EvidenceFileInvalidError(problem),
): string[] {
  if (!ids) return [];
  if (ids.length > maxFiles) throw invalid('TOO_MANY');
  const canonical = ids.map((id) => id.toLowerCase());
  if (new Set(canonical).size !== ids.length) throw invalid('DUPLICATE');
  return canonical.sort();
}
