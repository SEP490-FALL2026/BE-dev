import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import request from 'supertest';
import { AccountRateLimiter } from '../../src/infrastructure/security/account-rate-limit';
import {
  type AccessRequestAnalysisRequestV2,
  type AnalysisContextV2,
  type InvoiceExtractionResponseV2,
  type InvoiceParsedV2,
  type CeilingDecisionParsedV2,
} from '../../src/modules/ai-assist/ai-service/ai-contract-v2.types';
import { HttpAiServiceClient } from '../../src/modules/ai-assist/ai-service/ai-service-client.service';
import { AiServiceClients } from '../../src/modules/ai-assist/ai-service/ai-service-clients.service';
import {
  AiServiceAnswerInvalidError,
  AiServiceContextRejectedError,
  AiServiceDocumentUnreadableError,
  AiServiceNotConfiguredError,
  AiServiceTimeoutError,
  AiServiceUnavailableError,
} from '../../src/modules/ai-assist/ai-service/ai-service.errors';
import { InvoiceReadingInvocationService } from '../../src/modules/ai-assist/invoice-reading/invoice-reading-invocation.service';
import { InvoiceReadingRunService } from '../../src/modules/ai-assist/invoice-reading/invoice-reading-run.service';
import { OperatingParametersApi } from '../../src/modules/operating-parameters/public/operating-parameters.api';
import {
  loadLabelsFile,
  type AccessRequestFinalOutput,
  type AccessRequestLabel,
  type AuditCall,
  type AuditCaseRow,
  type AuditCell,
  type AuditFeature,
  type AuditLayout,
  type CeilingFinalOutput,
  type CeilingLabel,
  type InvoiceFinalOutput,
  type InvoiceLabel,
} from '../../scripts/dev/score-ai-audit';
import {
  applyAuditMetadata,
  AUDIT_FEATURES,
  featureDirectory,
  parseAuditFeatures,
  parseAuditMode,
  type AuditMode,
} from '../../scripts/dev/score-ai-audit-metadata';
import { BudgetAttachmentHarness } from '../support/budget-attachment-harness';
import { ACCOUNT_PASSWORD, type ApiAccount } from '../support/api-accounts';
import { signIn } from '../support/builders/account.builder';
import { loadRunnerAnalysisContext, observeAnalysis } from './ai-audit-analysis-observations';
import {
  callsForInvocation,
  checkInvoiceSourceText,
  chooseInvoicePass,
  observeCeiling,
  observeInvoice,
  type InvoiceSourceCheck,
} from './ai-audit-document-observations';
import { injectedClient } from './ai-audit-injected-client';
import { needsRefresh } from './ai-audit-session';
import { putOperatingParameter } from '../support/operating-parameter-http';
import { pretendBusinessToday } from '../support/pretend-today';

const SCHEMA_VERSION = '2';
const FIXED_BUSINESS_DATE = '2026-12-18';
const CEILING_SEED_YEAR = 2027;

interface RunnerConfig {
  mode?: AuditMode;
  baseUrl: string;
  token: string;
  datasetRoot: string;
  layout: AuditLayout;
  outDir: string;
  rawDir: string | null;
  run: string;
  features: AuditFeature[];
}

interface RawLabelsFile {
  businessDate?: string;
  cases: Array<Record<string, unknown>>;
}

interface CapturedCall<TParsed = unknown> {
  invocationId?: string;
  injected: boolean;
  locale?: 'vi' | 'en';
  sourceText?: string;
  httpStatus: number | null;
  parseStatus: string | null;
  textSource: 'PDF_TEXT' | 'OCR' | null;
  latencyMs: number | null;
  promptTokens: number | null;
  completionTokens: number | null;
  errorCode: string | null;
  parsed?: TParsed | null;
}

function readConfig(): RunnerConfig {
  const baseUrl = process.env.AI_SERVICE_BASE_URL?.trim();
  const token = process.env.AI_SERVICE_TOKEN?.trim();
  const datasetRoot = process.env.AI_AUDIT_DATASET_ROOT?.trim();
  const layout = process.env.AI_AUDIT_LAYOUT?.trim();
  const outDir = process.env.AI_AUDIT_OUT_DIR?.trim();
  const rawDirEnv = process.env.AI_AUDIT_RAW_DIR?.trim();
  const run = process.env.AI_AUDIT_RUN?.trim();
  if (!baseUrl || !token) throw new Error('AI_SERVICE_BASE_URL and AI_SERVICE_TOKEN must be set');
  if (!datasetRoot) throw new Error('AI_AUDIT_DATASET_ROOT must be set');
  if (layout !== 'tune' && layout !== 'holdout') throw new Error('AI_AUDIT_LAYOUT must be tune or holdout');
  if (!outDir) throw new Error('AI_AUDIT_OUT_DIR must be set');
  if (!run || !/^[123]$/u.test(run)) throw new Error('AI_AUDIT_RUN must be 1, 2, or 3');

  const rawFeatures = process.env.AI_AUDIT_FEATURES?.trim();
  const features = rawFeatures ? parseAuditFeatures(rawFeatures) : [...AUDIT_FEATURES];
  return {
    mode: parseAuditMode(process.env.AI_AUDIT_MODE?.trim()),
    baseUrl,
    token,
    datasetRoot: resolve(datasetRoot),
    layout,
    outDir: resolve(outDir),
    rawDir: rawDirEnv ? resolve(rawDirEnv) : null,
    run,
    features,
  };
}

function featureDirOf(cfg: RunnerConfig, feature: AuditFeature): string {
  return featureDirectory(cfg.datasetRoot, feature, cfg.layout);
}

function sha256File(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function verifyManifest(dir: string, manifestPath: string): Map<string, string> {
  const manifestLines = readFileSync(manifestPath, 'utf8')
    .replace(/^\uFEFF/u, '')
    .split(/\r?\n/u)
    .map((l) => l.trim())
    .filter((l) => l !== '');
  if (manifestLines.length === 0) throw new Error(`Empty MANIFEST.sha256: ${manifestPath}`);

  const manifestEntries = new Map<string, string>();
  for (const line of manifestLines) {
    const match = /^([a-f0-9]{64})\s+\*?(.+)$/iu.exec(line);
    if (!match) throw new Error(`Malformed MANIFEST.sha256 line in ${manifestPath}: ${line}`);
    const expectedHash = match[1].toLowerCase();
    const relPath = match[2].replace(/\\/gu, '/');
    const absPath = join(dir, relPath);
    if (!existsSync(absPath)) throw new Error(`Manifest file missing: ${absPath}`);
    const actualHash = sha256File(absPath);
    if (actualHash !== expectedHash) {
      throw new Error(
        `MANIFEST.sha256 mismatch for ${relPath} in ${manifestPath}: expected ${expectedHash}, got ${actualHash}`,
      );
    }
    manifestEntries.set(relPath, expectedHash);
  }
  return manifestEntries;
}

function verifyMetadataManifests(dir: string, manifestEntries: ReadonlyMap<string, string>): void {
  const extraPath = join(dir, 'EXTRA-MANIFEST.sha256');
  const extra = existsSync(extraPath) ? verifyManifest(dir, extraPath) : new Map<string, string>();
  for (const file of ['case-map.json', 'analysis-facts.json']) {
    if (existsSync(join(dir, file)) && !extra.has(file) && !manifestEntries.has(file)) {
      throw new Error(`Audit metadata is missing from the manifest: ${file}`);
    }
  }
}

function verifyManifestAndDataset(
  cfg: RunnerConfig,
  feature: AuditFeature,
): {
  dir: string;
  businessDate: string;
  labels: Array<InvoiceLabel | CeilingLabel | AccessRequestLabel>;
} {
  const dir = featureDirOf(cfg, feature);
  const labelsPath = join(dir, 'labels.json');
  const manifestPath = join(dir, 'MANIFEST.sha256');
  if (!existsSync(labelsPath)) throw new Error(`Missing labels.json: ${labelsPath}`);
  if (!existsSync(manifestPath)) throw new Error(`Missing MANIFEST.sha256: ${manifestPath}`);

  const manifestEntries = verifyManifest(dir, manifestPath);
  if (!manifestEntries.has('labels.json')) throw new Error(`MANIFEST.sha256 in ${feature} does not cover labels.json`);
  if (cfg.mode) verifyMetadataManifests(dir, manifestEntries);

  // 2. Validate labels schema, unique IDs, non-empty cases, and referenced files
  const labels = applyAuditMetadata(feature, loadLabelsFile(feature, labelsPath), dir, cfg.mode);
  if (labels.length === 0) throw new Error(`Empty cases array in ${labelsPath}`);
  const seen = new Set<string>();
  for (const item of labels) {
    if (seen.has(item.id)) throw new Error(`Duplicate id "${item.id}" in ${labelsPath}`);
    seen.add(item.id);
    if (feature === 'invoice' || feature === 'ceiling') {
      const file = (item as unknown as { file?: unknown }).file;
      if (typeof file !== 'string' || file.trim() === '') {
        throw new Error(`Missing "file" for case "${item.id}" in ${labelsPath}`);
      }
      const rel = `files/${file}`.replace(/\\/gu, '/');
      const full = join(dir, rel);
      if (!existsSync(full)) throw new Error(`Missing dataset file "${full}" for case "${item.id}"`);
      if (!manifestEntries.has(rel)) {
        throw new Error(`MANIFEST.sha256 in ${feature} does not cover "${rel}"`);
      }
    }
  }

  const raw = JSON.parse(readFileSync(labelsPath, 'utf8').replace(/^\uFEFF/u, '')) as RawLabelsFile;
  const businessDate = feature === 'invoice' ? (raw.businessDate as string) : FIXED_BUSINESS_DATE;
  return { dir, businessDate, labels };
}

function classifyClientError(error: unknown): { httpStatus: number | null; errorCode: string } {
  if (error instanceof AiServiceDocumentUnreadableError) return { httpStatus: 422, errorCode: 'DOCUMENT_UNREADABLE' };
  if (error instanceof AiServiceContextRejectedError)
    return { httpStatus: error.status, errorCode: error.serviceCode ?? 'CONTEXT_REJECTED' };
  if (error instanceof AiServiceUnavailableError)
    return { httpStatus: error.status, errorCode: error.serviceCode ?? 'PROVIDER_UNAVAILABLE' };
  if (error instanceof AiServiceTimeoutError) return { httpStatus: 504, errorCode: 'PROVIDER_TIMEOUT' };
  if (error instanceof AiServiceAnswerInvalidError)
    return { httpStatus: 200, errorCode: `ANSWER_INVALID_${error.reason}` };
  if (error instanceof AiServiceNotConfiguredError) return { httpStatus: null, errorCode: 'NOT_CONFIGURED' };
  return { httpStatus: null, errorCode: 'INTERNAL_ERROR' };
}

function analysisInvocationError(code: string | null): string {
  if (code === 'PROVIDER_TIMEOUT') return 'AI.PROVIDER_TIMEOUT';
  if (code === 'PROVIDER_UNAVAILABLE' || code === 'NOT_CONFIGURED') return 'AI.PROVIDER_UNAVAILABLE';
  return 'AI.INTERNAL_ERROR';
}

function captureAuditCall(call: CapturedCall): AuditCall {
  return {
    ...(call.invocationId ? { invocationId: call.invocationId } : {}),
    pass: call.locale === 'vi' || call.locale === 'en' ? call.locale : 'single',
    httpStatus: call.httpStatus,
    errorCode: call.errorCode,
    parseStatus: call.parseStatus,
    injected: call.injected,
  };
}

function toCell(field: { value: string | number | null; status: string }): AuditCell {
  return {
    value: field.value === null ? null : String(field.value),
    status: field.status as AuditCell['status'],
  };
}

const h = new BudgetAttachmentHarness();

describe('AI audit dataset runner (C2: invoice, ceiling, access_request)', () => {
  let cfg: RunnerConfig;
  let preflight: Map<
    AuditFeature,
    { dir: string; businessDate: string; labels: Array<InvoiceLabel | CeilingLabel | AccessRequestLabel> }
  >;
  let businessDay: ReturnType<typeof pretendBusinessToday>;
  const sessionIssuedAt = new Map<string, number>();

  async function refreshSessionIfNeeded(account: ApiAccount): Promise<void> {
    const now = Date.now();
    const issuedAt = sessionIssuedAt.get(account.email) ?? 0;
    if (!needsRefresh(issuedAt, now)) return;
    account.accessToken = await signIn(h.ctx, account.email, ACCOUNT_PASSWORD);
    sessionIssuedAt.set(account.email, Date.now());
  }

  const setParam = (key: string, value: string) =>
    putOperatingParameter(h.server(), { Authorization: `Bearer ${h.admin}` }, key, value).expect(200);

  async function attachCeilingPdf(year: number, bytes: Buffer, fileName: string): Promise<string> {
    const declared = await request(h.server())
      .post(`/api/v1/budget-cycles/${year}/attachments`)
      .set(h.as(h.finance))
      .send({ fileName, contentType: 'application/pdf', sizeBytes: bytes.byteLength, purpose: 'CEILING' })
      .expect(201);
    const id = h.dataOf<{ attachment: { id: string } }>(declared).attachment.id;
    await h.putObject(id, { contentLength: bytes.byteLength, contentType: 'application/pdf', content: bytes });
    await h.completeAttachment(id, h.finance).expect(200);
    return id;
  }

  async function uploadInvoiceFile(bytes: Buffer, fileName: string, mediaType: string): Promise<string> {
    const id = randomUUID();
    const key = `documents/kept-${id}`;
    h.storage.put(key, { contentLength: bytes.byteLength, contentType: mediaType, content: bytes });
    await h.ctx.sql.query(
      `INSERT INTO document_attachments
         (id, organization_id, purpose, status, file_name, content_type, size_bytes, object_key, final_object_key, uploaded_by_app_user_id)
       VALUES ($1, $2, 'PURCHASE_DOCUMENT', 'PENDING_ATTACH', $3, $4, $5, $6, $7, $8)`,
      [id, h.seed.organizationId, fileName, mediaType, bytes.byteLength, `documents/new-${id}`, key, h.it1.appUserId],
    );
    return id;
  }

  beforeAll(async () => {
    cfg = readConfig();
    preflight = new Map();
    // Validate ALL selected datasets + manifests BEFORE starting app or calling model
    for (const feature of cfg.features) {
      preflight.set(feature, verifyManifestAndDataset(cfg, feature));
    }
    mkdirSync(cfg.outDir, { recursive: true });
    if (cfg.rawDir) mkdirSync(cfg.rawDir, { recursive: true });

    await h.start({
      env: {
        AI_SERVICE_BASE_URL: cfg.baseUrl,
        AI_SERVICE_TOKEN: cfg.token,
        AI_ANALYSIS_LOOP_ENABLED: '0',
      },
      providerOverrides: [
        {
          token: AccountRateLimiter,
          useValue: { consume: () => Promise.resolve({ allowed: true, retryAfterMs: 0 }) },
        },
      ],
    });
    businessDay = pretendBusinessToday(h.ctx.app, FIXED_BUSINESS_DATE);
    const issuedAt = Date.now();
    sessionIssuedAt.set(h.it1.email, issuedAt);
    sessionIssuedAt.set(h.finance.email, issuedAt);
    await setParam('AI_ENABLED', 'ON');
    await setParam('AI_APPROVER_ASSIST_ENABLED', 'ON');
    await setParam('AI_INVOICE_READING_ENABLED', 'ON');
    await setParam('AI_PROVIDER_MODE', 'MODEL');
  }, 240_000);

  afterAll(async () => {
    jest.restoreAllMocks();
    await h.stop();
  });

  it('applies dataset businessDate to OperatingParametersApi.today() before running cases', async () => {
    const paramsApi = h.ctx.app.get(OperatingParametersApi);
    const invoiceDate = preflight.get('invoice')?.businessDate ?? FIXED_BUSINESS_DATE;
    businessDay.mockResolvedValue(invoiceDate);
    expect(await paramsApi.today()).toBe(invoiceDate);

    businessDay.mockResolvedValue(FIXED_BUSINESS_DATE);
    expect(await paramsApi.today()).toBe(FIXED_BUSINESS_DATE);
  });

  it('runs invoice dataset via production HTTP + InvoiceReadingRunService and writes JSONL', async () => {
    const data = preflight.get('invoice');
    if (!data) return;

    businessDay.mockResolvedValue(data.businessDate);
    expect(await h.ctx.app.get(OperatingParametersApi).today()).toBe(data.businessDate);

    const invoiceRunner = h.ctx.app.get(InvoiceReadingRunService);
    const rows: Array<AuditCaseRow<InvoiceFinalOutput>> = [];
    const rawRows: Array<Record<string, unknown>> = [];
    const sourceFailures: Array<{ id: string } & InvoiceSourceCheck> = [];
    const callsByInvocation = new Map<string, Array<CapturedCall<InvoiceParsedV2>>>();
    const injectionByReading = new Map<string, HttpAiServiceClient>();
    const injectionByInvocation = new Map<string, HttpAiServiceClient>();

    // eslint-disable-next-line @typescript-eslint/unbound-method
    const origAdmit = InvoiceReadingInvocationService.prototype.admit;
    const admitSpy = jest.spyOn(InvoiceReadingInvocationService.prototype, 'admit').mockImplementation(async function (
      this: InvoiceReadingInvocationService,
      row,
      source,
    ) {
      const invocationId = await origAdmit.call(this, row, source);
      const inj = injectionByReading.get(row.id);
      if (invocationId && inj) injectionByInvocation.set(invocationId, inj);
      return invocationId;
    });

    // eslint-disable-next-line @typescript-eslint/unbound-method
    const origReadInvoice = HttpAiServiceClient.prototype.readInvoice;
    const spy = jest.spyOn(HttpAiServiceClient.prototype, 'readInvoice').mockImplementation(async function (
      this: HttpAiServiceClient,
      req,
      sig,
    ): Promise<InvoiceExtractionResponseV2> {
      const invocationId = req.invocationId;
      const injection = injectionByInvocation.get(invocationId);
      const list = callsByInvocation.get(invocationId) ?? [];
      callsByInvocation.set(invocationId, list);
      try {
        const res = await origReadInvoice.call(injection ?? this, req, sig);
        list.push({
          invocationId,
          locale: req.locale,
          injected: Boolean(injection),
          httpStatus: 200,
          parseStatus: res.parseStatus,
          textSource: res.textSource ?? null,
          latencyMs: res.latencyMs,
          promptTokens: res.usage.promptTokens,
          completionTokens: res.usage.completionTokens,
          errorCode: null,
          parsed: res.parsed ?? null,
        });
        return res;
      } catch (error) {
        const c = classifyClientError(error);
        list.push({
          invocationId,
          locale: req.locale,
          injected: Boolean(injection),
          httpStatus: c.httpStatus,
          parseStatus: null,
          textSource: null,
          latencyMs: null,
          promptTokens: null,
          completionTokens: null,
          errorCode: c.errorCode,
          parsed: null,
        });
        throw error;
      }
    });

    function recordInvoiceRaw(
      label: InvoiceLabel,
      callsForCase: Array<CapturedCall<InvoiceParsedV2>>,
      final: InvoiceFinalOutput | null,
      businessDate: string,
    ): void {
      if (!cfg.rawDir) return;
      const calls = callsForCase.flatMap((call) =>
        call.locale
          ? [
              {
                ...captureAuditCall(call),
                locale: call.locale,
                parsed: call.parsed ?? null,
                textSource: call.textSource,
              },
            ]
          : [],
      );
      rawRows.push({
        feature: 'invoice',
        id: label.id,
        businessDate,
        ...observeInvoice(label, calls, final, businessDate),
      });
    }

    try {
      for (const rawLabel of data.labels as Array<InvoiceLabel & { file: string; mediaType?: string }>) {
        await refreshSessionIfNeeded(h.it1);
        const injection = injectedClient(rawLabel.errorKind);
        let readingId: string | undefined;
        let activeCalls: Array<CapturedCall<InvoiceParsedV2>> = [];
        try {
          const bytes = readFileSync(join(data.dir, 'files', rawLabel.file));
          const mediaType = rawLabel.mediaType ?? 'application/pdf';
          const documentId = await uploadInvoiceFile(bytes, rawLabel.file, mediaType);

          const postRes = await request(h.server())
            .post('/api/v1/purchase-invoice-readings')
            .set(h.as(h.it1))
            .send({ documentId, kind: 'REQUEST' });

          if (postRes.status !== 202) {
            rows.push({
              schemaVersion: SCHEMA_VERSION,
              calls: [],
              feature: 'invoice',
              id: rawLabel.id,
              businessDate: data.businessDate,
              httpStatus: postRes.status,
              parseStatus: null,
              invocation: { providerMode: null, status: null, errorCode: null },
              textSource: null,
              final: null,
              errorCode: (postRes.body as { error?: { code?: string } })?.error?.code ?? `HTTP_${postRes.status}`,
            });
            recordInvoiceRaw(rawLabel, [], null, data.businessDate);
            continue;
          }

          readingId = h.dataOf<{ readingId: string }>(postRes).readingId;
          if (injection) injectionByReading.set(readingId, injection);
          for (let tick = 0; tick < 5; tick += 1) {
            await invoiceRunner.runOnce(new AbortController().signal);
            const st = await h.ctx.sql.query<{ status: string }>(
              'SELECT status FROM purchase_invoice_readings WHERE id = $1',
              [readingId],
            );
            if (st.rows[0]?.status !== 'PENDING' && st.rows[0]?.status !== 'RUNNING') break;
          }

          const getRes = await request(h.server())
            .get(`/api/v1/purchase-invoice-readings/${readingId}`)
            .set(h.as(h.it1))
            .expect(200);
          const { reading } = h.dataOf<{
            reading: {
              status: string;
              errorCode: string | null;
              textSource: 'PDF_TEXT' | 'OCR' | null;
              result: {
                fields: Record<string, { value: string | null; status: string }>;
                lines: Array<Record<string, { value: string | null; status: string }>>;
                taxLines?: Array<Record<string, { value: string | null; status: string }>>;
              } | null;
            };
          }>(getRes);

          const inv = await h.ctx.sql.query<{
            invocation_id: string | null;
            provider_mode: string | null;
            status: string | null;
            error_code: string | null;
          }>(
            `SELECT r.invocation_id, i.provider_mode, i.status, i.error_code
               FROM purchase_invoice_readings r
               LEFT JOIN ai_invocations i ON i.id = r.invocation_id
              WHERE r.id = $1`,
            [readingId],
          );
          const invRow = inv.rows[0];
          activeCalls = callsForInvocation(callsByInvocation, invRow?.invocation_id ?? null);
          const invoiceCalls = activeCalls.flatMap((call) =>
            call.locale ? [{ ...call, locale: call.locale, parsed: call.parsed ?? null }] : [],
          );
          const selectedLocale = chooseInvoicePass(invoiceCalls, data.businessDate);
          const selected =
            (selectedLocale ? activeCalls.find((call) => call.locale === selectedLocale) : undefined) ??
            activeCalls[0] ??
            null;
          const sourceCheck = checkInvoiceSourceText(
            rawLabel,
            reading.textSource ?? selected?.textSource ?? null,
            selected?.parsed?.sourceText ?? null,
            Boolean(selected?.injected),
          );
          if (sourceCheck) sourceFailures.push({ id: rawLabel.id, ...sourceCheck });

          const fin: InvoiceFinalOutput | null = reading.result
            ? {
                header: {
                  vendorInvoiceNumber: toCell(reading.result.fields.vendorInvoiceNumber),
                  issuedOn: toCell(reading.result.fields.issuedOn),
                  currency: toCell(reading.result.fields.currency),
                  subtotal: toCell(reading.result.fields.subtotal),
                  taxTotal: toCell(reading.result.fields.taxTotal),
                  total: toCell(reading.result.fields.total),
                },
                lines: reading.result.lines.map((l) => ({
                  description: toCell(l.description),
                  quantity: toCell(l.quantity),
                  unitPrice: toCell(l.unitPrice),
                  amount: toCell(l.amount),
                  period: toCell(l.period),
                })),
                taxLines: (reading.result.taxLines ?? []).map((t) => ({
                  label: toCell(t.label),
                  rate: toCell(t.rate),
                  amount: toCell(t.amount),
                })),
                derived: {
                  servicePeriodMonth: toCell(reading.result.fields.servicePeriodMonth),
                  quantity: toCell(reading.result.fields.quantity),
                  unitPriceOriginal: toCell(reading.result.fields.unitPriceOriginal),
                  netAmount: toCell(reading.result.fields.netAmount),
                  nonDeductibleTax: toCell(reading.result.fields.nonDeductibleTax),
                  paymentSource: toCell(reading.result.fields.paymentSource),
                },
              }
            : null;

          rows.push({
            schemaVersion: SCHEMA_VERSION,
            calls: activeCalls.map(captureAuditCall),
            feature: 'invoice',
            id: rawLabel.id,
            businessDate: data.businessDate,
            httpStatus: selected?.httpStatus ?? null,
            parseStatus: selected?.parseStatus ?? null,
            invocation: {
              providerMode: invRow?.provider_mode ?? null,
              status: invRow?.status ?? null,
              errorCode: invRow?.error_code ?? null,
            },
            textSource: reading.textSource ?? selected?.textSource ?? null,
            final: fin,
            errorCode: reading.errorCode ?? selected?.errorCode ?? null,
            clientErrorCode: selected?.errorCode ?? null,
            readingStatus: reading.status,
          });
          recordInvoiceRaw(rawLabel, activeCalls, fin, data.businessDate);
        } catch (error) {
          const c = classifyClientError(error);
          rows.push({
            schemaVersion: SCHEMA_VERSION,
            calls: activeCalls.map(captureAuditCall),
            feature: 'invoice',
            id: rawLabel.id,
            businessDate: data.businessDate,
            httpStatus: c.httpStatus,
            parseStatus: null,
            invocation: { providerMode: null, status: null, errorCode: null },
            textSource: null,
            final: null,
            errorCode: c.errorCode,
          });
          recordInvoiceRaw(rawLabel, activeCalls, null, data.businessDate);
        } finally {
          if (readingId) injectionByReading.delete(readingId);
        }
      }
    } finally {
      spy.mockRestore();
      admitSpy.mockRestore();
    }

    const outPath = join(cfg.outDir, `invoice-run${cfg.run}.cases.jsonl`);
    writeFileSync(outPath, rows.map((r) => JSON.stringify(r)).join('\n') + '\n', 'utf8');
    if (cfg.rawDir) {
      writeFileSync(
        join(cfg.rawDir, `invoice-run${cfg.run}.raw.jsonl`),
        rawRows.map((r) => JSON.stringify(r)).join('\n') + '\n',
        'utf8',
      );
    }
    expect(rows).toHaveLength(data.labels.length);
    expect(sourceFailures).toEqual([]);
  }, 1_800_000);

  it('runs ceiling dataset via production POST check + GET cycle (year 2027) and writes JSONL', async () => {
    const data = preflight.get('ceiling');
    if (!data) return;

    businessDay.mockResolvedValue(FIXED_BUSINESS_DATE);
    expect(await h.ctx.app.get(OperatingParametersApi).today()).toBe(FIXED_BUSINESS_DATE);
    await h.openedCycle(CEILING_SEED_YEAR);

    const rows: Array<AuditCaseRow<CeilingFinalOutput>> = [];
    const rawRows: Array<Record<string, unknown>> = [];
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const origReadCeiling = HttpAiServiceClient.prototype.readCeilingDecision;
    let lastCall: CapturedCall<CeilingDecisionParsedV2> | null = null;
    let ceilingInjection: HttpAiServiceClient | undefined;
    const spy = jest.spyOn(HttpAiServiceClient.prototype, 'readCeilingDecision').mockImplementation(async function (
      this: HttpAiServiceClient,
      req,
      sig,
    ) {
      try {
        const res = await origReadCeiling.call(ceilingInjection ?? this, req, sig);
        lastCall = {
          injected: Boolean(ceilingInjection),
          httpStatus: 200,
          parseStatus: res.parseStatus,
          textSource: 'PDF_TEXT',
          sourceText: res.sourceText,
          latencyMs: res.latencyMs,
          promptTokens: res.usage.promptTokens,
          completionTokens: res.usage.completionTokens,
          errorCode: null,
          parsed: cfg.rawDir ? (res.parsed ?? null) : undefined,
        };
        return res;
      } catch (error) {
        const c = classifyClientError(error);
        lastCall = {
          injected: Boolean(ceilingInjection),
          httpStatus: c.httpStatus,
          parseStatus: null,
          textSource: null,
          latencyMs: null,
          promptTokens: null,
          completionTokens: null,
          errorCode: c.errorCode,
          parsed: null,
        };
        throw error;
      }
    });

    function recordCeilingRaw(label: CeilingLabel, final: CeilingFinalOutput | null): void {
      if (!cfg.rawDir) return;
      const call = lastCall
        ? {
            ...captureAuditCall(lastCall),
            parsed: lastCall.parsed ?? null,
            sourceText: lastCall.sourceText ?? null,
          }
        : null;
      rawRows.push({
        feature: 'ceiling',
        id: label.id,
        businessDate: FIXED_BUSINESS_DATE,
        ...observeCeiling(label, call, final),
      });
    }

    try {
      let prevAttachmentId: string | null = null;
      for (const rawLabel of data.labels as Array<CeilingLabel & { file: string }>) {
        await refreshSessionIfNeeded(h.finance);
        lastCall = null;
        ceilingInjection = injectedClient(rawLabel.errorKind);
        try {
          if (prevAttachmentId) {
            await request(h.server())
              .post(`/api/v1/budget-cycles/${CEILING_SEED_YEAR}/attachments/${prevAttachmentId}/removal`)
              .set(h.as(h.finance))
              .expect(200);
            prevAttachmentId = null;
          }
          const bytes = readFileSync(join(data.dir, 'files', rawLabel.file));
          const attachmentId = await attachCeilingPdf(CEILING_SEED_YEAR, bytes, rawLabel.file);
          prevAttachmentId = attachmentId;

          const checkRes = await request(h.server())
            .post(`/api/v1/budget-cycles/${CEILING_SEED_YEAR}/ceiling-document-ai-check`)
            .set(h.as(h.finance));

          const inv = await h.ctx.sql.query<{
            provider_mode: string | null;
            status: string | null;
            error_code: string | null;
          }>(
            `SELECT provider_mode, status, error_code
               FROM ai_invocations
              WHERE feature = 'CEILING_DOCUMENT_READING'
                AND source_revision LIKE $1
              ORDER BY created_at DESC
              LIMIT 1`,
            [`CEILING_PDF:${attachmentId}:%`],
          );
          const invRow = inv.rows[0];

          const cycleRes = await request(h.server())
            .get(`/api/v1/budget-cycles/${CEILING_SEED_YEAR}`)
            .set(h.as(h.finance))
            .expect(200);
          const pdf = h.dataOf<{
            ceilingDocument: {
              pdf:
                | { attachmentId: string; unreadable: true }
                | {
                    attachmentId: string;
                    unreadable: false;
                    year: { value: number | null; status: string };
                    ceilingAmountMinor: { value: string | null; status: string };
                    signedOn: { value: string | null; status: string };
                  }
                | null;
            } | null;
          }>(cycleRes).ceilingDocument?.pdf;

          const matchedPdf = pdf && pdf.attachmentId === attachmentId ? pdf : null;
          const fin: CeilingFinalOutput | null =
            matchedPdf && !matchedPdf.unreadable
              ? {
                  year: toCell(matchedPdf.year),
                  ceilingAmountMinor: toCell(matchedPdf.ceilingAmountMinor),
                  signedOn: toCell(matchedPdf.signedOn),
                }
              : matchedPdf?.unreadable
                ? { unreadable: true }
                : null;

          const callSnap = lastCall as CapturedCall<CeilingDecisionParsedV2> | null;
          const errCode =
            checkRes.status !== 200
              ? ((checkRes.body as { error?: { code?: string } })?.error?.code ?? `HTTP_${checkRes.status}`)
              : (callSnap?.errorCode ?? null);

          rows.push({
            schemaVersion: SCHEMA_VERSION,
            calls: lastCall ? [captureAuditCall(lastCall)] : [],
            feature: 'ceiling',
            id: rawLabel.id,
            businessDate: FIXED_BUSINESS_DATE,
            httpStatus: checkRes.status,
            parseStatus: callSnap?.parseStatus ?? null,
            invocation: {
              providerMode: invRow?.provider_mode ?? null,
              status: invRow?.status ?? null,
              errorCode: invRow?.error_code ?? null,
            },
            textSource: matchedPdf && !matchedPdf.unreadable ? 'PDF_TEXT' : null,
            final: fin,
            errorCode: errCode,
            clientErrorCode: callSnap?.errorCode ?? null,
          });
          recordCeilingRaw(rawLabel, fin);
        } catch (error) {
          const c = classifyClientError(error);
          rows.push({
            schemaVersion: SCHEMA_VERSION,
            calls: lastCall ? [captureAuditCall(lastCall)] : [],
            feature: 'ceiling',
            id: rawLabel.id,
            businessDate: FIXED_BUSINESS_DATE,
            httpStatus: c.httpStatus,
            parseStatus: null,
            invocation: { providerMode: null, status: null, errorCode: null },
            textSource: null,
            final: null,
            errorCode: c.errorCode,
          });
          recordCeilingRaw(rawLabel, null);
        }
      }
    } finally {
      spy.mockRestore();
    }

    const outPath = join(cfg.outDir, `ceiling-run${cfg.run}.cases.jsonl`);
    writeFileSync(outPath, rows.map((r) => JSON.stringify(r)).join('\n') + '\n', 'utf8');
    if (cfg.rawDir) {
      writeFileSync(
        join(cfg.rawDir, `ceiling-run${cfg.run}.raw.jsonl`),
        rawRows.map((r) => JSON.stringify(r)).join('\n') + '\n',
        'utf8',
      );
    }
    expect(rows).toHaveLength(data.labels.length);
  }, 1_800_000);

  it('runs access_request dataset via production analyzeAccessRequest + postCheck + toStoredReadings and writes JSONL', async () => {
    const data = preflight.get('access_request');
    if (!data) return;

    businessDay.mockResolvedValue(FIXED_BUSINESS_DATE);
    expect(await h.ctx.app.get(OperatingParametersApi).today()).toBe(FIXED_BUSINESS_DATE);

    const clients = h.ctx.app.get(AiServiceClients);
    const modelClient = clients.forMode('MODEL');
    const rows: Array<AuditCaseRow<AccessRequestFinalOutput>> = [];
    const rawRows: Array<Record<string, unknown>> = [];

    for (const rawLabel of data.labels as Array<
      AccessRequestLabel & { request: { locale: 'vi' | 'en'; context: AnalysisContextV2 } }
    >) {
      const context = loadRunnerAnalysisContext(data.dir, rawLabel.id, rawLabel.request.context);
      const reqPayload: AccessRequestAnalysisRequestV2 = {
        contractVersion: '2',
        invocationId: randomUUID(),
        locale: cfg.mode ? 'vi' : rawLabel.request.locale,
        context: context.wire,
      };
      let call: AuditCall;
      let response: Awaited<ReturnType<typeof modelClient.analyzeAccessRequest>> | undefined;
      try {
        response = await modelClient.analyzeAccessRequest(reqPayload, AbortSignal.timeout(clients.timeoutMs()));
        call = { pass: 'single', httpStatus: 200, parseStatus: response.parseStatus, errorCode: null, injected: false };
      } catch (error) {
        const failure = classifyClientError(error);
        call = { ...failure, pass: 'single', parseStatus: null, injected: false };
      }
      const answerInvalid = response !== undefined || call.errorCode?.startsWith('ANSWER_INVALID_') === true;
      const observation = observeAnalysis(
        rawLabel,
        context,
        response?.parsed ?? null,
        call,
        Boolean(cfg.mode) && answerInvalid,
      );
      const status = observation.usable ? 'COMPLETED' : answerInvalid ? 'NO_VALID_OUTPUT' : 'FAILED';
      const errorCode = observation.usable
        ? null
        : answerInvalid
          ? 'AI.OUTPUT_INVALID'
          : analysisInvocationError(call.errorCode);
      rows.push({
        schemaVersion: SCHEMA_VERSION,
        feature: 'access_request',
        id: rawLabel.id,
        businessDate: FIXED_BUSINESS_DATE,
        httpStatus: call.httpStatus,
        parseStatus: call.parseStatus,
        invocation: { providerMode: 'MODEL', status, errorCode },
        textSource: null,
        final: observation.final,
        errorCode,
        clientErrorCode: call.errorCode,
        calls: [call],
      });
      if (cfg.rawDir) {
        rawRows.push({ feature: 'access_request', id: rawLabel.id, businessDate: FIXED_BUSINESS_DATE, ...observation });
      }
    }

    const outPath = join(cfg.outDir, `access_request-run${cfg.run}.cases.jsonl`);
    writeFileSync(outPath, rows.map((r) => JSON.stringify(r)).join('\n') + '\n', 'utf8');
    if (cfg.rawDir) {
      writeFileSync(
        join(cfg.rawDir, `access_request-run${cfg.run}.raw.jsonl`),
        rawRows.map((r) => JSON.stringify(r)).join('\n') + '\n',
        'utf8',
      );
    }
    expect(rows).toHaveLength(data.labels.length);
  }, 1_800_000);
});
