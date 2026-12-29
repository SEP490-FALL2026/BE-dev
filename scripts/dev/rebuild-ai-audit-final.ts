import { readFileSync, writeFileSync } from 'node:fs';
import type { AnalysisContextV2, AnalysisParsedV2 } from '../../src/modules/ai-assist/ai-service/ai-contract-v2.types';
import { loadRunnerAnalysisContext, observeAnalysis } from '../../test/ai-audit/ai-audit-analysis-observations';
import type { AccessRequestFinalOutput, AccessRequestLabel, AuditCall, AuditCaseRow } from './score-ai-audit';
import { isRecord } from './score-ai-audit-metadata';

function invocationError(code: string | null): string {
  if (code === 'PROVIDER_TIMEOUT') return 'AI.PROVIDER_TIMEOUT';
  if (code === 'PROVIDER_UNAVAILABLE' || code === 'NOT_CONFIGURED') return 'AI.PROVIDER_UNAVAILABLE';
  return 'AI.INTERNAL_ERROR';
}

export function rebuildAccessRequestRowFromRaw(
  rawRow: Record<string, unknown>,
  sidecarDir?: string,
  useDeterministicFallback = true,
): AuditCaseRow<AccessRequestFinalOutput> {
  if (rawRow.feature !== 'access_request') {
    throw new Error(`rebuild-ai-audit-final only supports access_request, got ${String(rawRow.feature)}`);
  }
  const id = typeof rawRow.id === 'string' ? rawRow.id : '';
  const businessDate = typeof rawRow.businessDate === 'string' ? rawRow.businessDate : '';
  const label = rawRow.layer4 as AccessRequestLabel | undefined;
  const wire = label?.request?.context as AnalysisContextV2 | undefined;
  if (!id || !businessDate || !label || !wire) {
    throw new Error(`Invalid raw access_request row: ${id || '<missing id>'}`);
  }
  const layer1 = isRecord(rawRow.layer1) ? rawRow.layer1 : {};
  const rawParsed = layer1.parsed;
  const parsed = isRecord(rawParsed) && !('absent' in rawParsed) ? (rawParsed as unknown as AnalysisParsedV2) : null;
  const call: AuditCall = {
    ...(typeof layer1.invocationId === 'string' ? { invocationId: layer1.invocationId } : {}),
    pass: 'single',
    httpStatus: typeof layer1.httpStatus === 'number' ? layer1.httpStatus : null,
    parseStatus: typeof layer1.parseStatus === 'string' ? layer1.parseStatus : null,
    errorCode: typeof layer1.errorCode === 'string' ? layer1.errorCode : null,
    injected: layer1.injected === true,
  };
  const baseContext = loadRunnerAnalysisContext(sidecarDir, label.id, wire);
  const factPeople = new Map(baseContext.factPeople);
  for (const [factId, person] of Object.entries(label.factPeople ?? {})) {
    if (!factPeople.has(factId)) factPeople.set(factId, person);
  }
  const context = { ...baseContext, factPeople };
  const answerInvalid = parsed !== null || call.errorCode?.startsWith('ANSWER_INVALID_') === true;
  const observation = observeAnalysis(label, context, parsed, call, useDeterministicFallback && answerInvalid);
  const status = observation.usable ? 'COMPLETED' : answerInvalid ? 'NO_VALID_OUTPUT' : 'FAILED';
  const errorCode = observation.usable ? null : answerInvalid ? 'AI.OUTPUT_INVALID' : invocationError(call.errorCode);
  return {
    schemaVersion: '2',
    feature: 'access_request',
    id,
    businessDate,
    httpStatus: call.httpStatus,
    parseStatus: call.parseStatus,
    invocation: { providerMode: 'MODEL', status, errorCode },
    textSource: null,
    final: observation.final,
    errorCode,
    clientErrorCode: call.errorCode,
    calls: [call],
  };
}

function readFlag(argv: string[], name: string): string | undefined {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : undefined;
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  const rawPath = readFlag(argv, '--raw');
  const outPath = readFlag(argv, '--out');
  const datasetDir = readFlag(argv, '--dataset-dir');
  const fallback = !argv.includes('--no-fallback');
  if (!rawPath || !outPath) {
    throw new Error(
      'Usage: rebuild-ai-audit-final.ts --raw <raw.jsonl> --out <cases.jsonl> [--dataset-dir <dir>] [--no-fallback]',
    );
  }
  const lines = readFileSync(rawPath, 'utf8')
    .replace(/^\uFEFF/u, '')
    .split(/\r?\n/u)
    .filter((line) => line.trim() !== '');
  const rebuilt = lines.map((line) =>
    JSON.stringify(rebuildAccessRequestRowFromRaw(JSON.parse(line) as Record<string, unknown>, datasetDir, fallback)),
  );
  writeFileSync(outPath, rebuilt.join('\n') + '\n', 'utf8');
  console.log(`Rebuilt ${rebuilt.length} access_request rows -> ${outPath}`);
}
