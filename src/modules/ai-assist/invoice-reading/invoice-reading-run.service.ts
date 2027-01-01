import { Injectable, Logger } from '@nestjs/common';
import { describeForOperator, traceForOperator } from '../../../infrastructure/observability/operator-error';
import { createHash } from 'node:crypto';
import type { BusinessDate } from '../../../core/business-date';
import { Prisma } from '../../../generated/prisma/client';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import { fold, stripMarks } from '../invocation/text-fold.policy';
import { classifyInvoiceLine } from './prefill/invoice-prefill.service';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import {
  INVOICE_MAX_BYTES,
  type InvoiceExtractionRequestV2,
  type InvoiceExtractionResponseV2,
  type InvoiceParsedV2,
  type InvoiceTextSource,
} from '../ai-service/ai-contract-v2.types';
import { AiServiceClients } from '../ai-service/ai-service-clients.service';
import {
  AiServiceAnswerInvalidError,
  AiServiceContextRejectedError,
  AiServiceDocumentUnreadableError,
  AiServiceNotConfiguredError,
  AiServiceTimeoutError,
  AiServiceUnavailableError,
  isProviderConfigurationFailure,
} from '../ai-service/ai-service.errors';
import type { AiServiceClient } from '../ai-service/ai-service.types';
import {
  BREAKER_PAUSE_MS,
  type BreakerGrantedPermit,
  type ProviderBreaker,
} from '../ai-service/provider-breaker.policy';
import { AI_JOB_TIMING } from '../invocation/ai-job-queue.types';
import { isTransientJobDatabaseError } from '../invocation/ai-job-queue.repo';
import { INVOICE_READING_FEATURE, type InvoiceCallResult, type InvoiceCallSource } from './invoice-reading.types';
import { InvoiceReadingRepo, type InvoiceReadingRecord } from '../invocation/invoice-reading.repo';
import { ProviderModeService } from '../invocation/provider-mode.service';
import { InvoiceReadingInvocationService } from './invoice-reading-invocation.service';
import { InvoiceSourceUnavailable } from './invoice-reading.errors';
import { signConflictOf, subscriptionOf } from './invoice-reading.types';
import { emptyInvoice, mapInvoice, spanToValue, type MappedInvoice } from './invoice-span.policy';
import { printsEnglishMoney } from './repair/invoice-repair.policy';
import { sellerNameField } from './seller-name/invoice-seller-name.policy';

const EN_THOUSANDS = /(?<![\d.,])[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?(?!\d|[.,]\d)/u;
const VI_THOUSANDS = /(?<![\d.,])[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?(?!\d|[.,]\d)/u;

export function invoiceLocale(parsed: InvoiceParsedV2 | null): InvoiceExtractionRequestV2['locale'] {
  if (!parsed) return 'vi';
  if (printsEnglishMoney(parsed)) return 'en';
  if (VI_THOUSANDS.test(parsed.sourceText)) return 'vi';
  if (EN_THOUSANDS.test(parsed.sourceText)) return 'en';
  const currency = spanToValue(parsed.header.currency, 'currency', 'vi', parsed.sourceText);
  return currency.status === 'VERIFIED' && currency.value !== 'VND' ? 'en' : 'vi';
}

type MoneyCell = { status: string; value: string | null; reason?: string } | undefined;

function verifiedMoneyMatches(first: MoneyCell, second: MoneyCell): boolean {
  if (first?.status !== 'VERIFIED' || first.value === null) return true;
  return second?.status === 'VERIFIED' && second.value !== null && new Prisma.Decimal(first.value).equals(second.value);
}

function verifiedFieldCompatible(first: MoneyCell, second: MoneyCell): boolean {
  if (first?.status !== 'VERIFIED' || second?.status !== 'VERIFIED') return true;
  return first.value === second.value;
}

function moneyPairsOf(first: MappedInvoice, second: MappedInvoice): Array<[MoneyCell, MoneyCell]> {
  return [
    [first.fields.subtotal, second.fields.subtotal],
    [first.fields.taxTotal, second.fields.taxTotal],
    [first.fields.total, second.fields.total],
    ...first.lines.flatMap((line, i): Array<[MoneyCell, MoneyCell]> => [
      [line.unitPrice, second.lines[i]?.unitPrice],
      [line.amount, second.lines[i]?.amount],
    ]),
    ...(first.taxLines ?? []).map((tax, i): [MoneyCell, MoneyCell] => [tax.amount, second.taxLines?.[i]?.amount]),
  ];
}

function hasNegativeMoney(invoice: MappedInvoice): boolean {
  const cells: MoneyCell[] = [
    invoice.fields.subtotal,
    invoice.fields.taxTotal,
    invoice.fields.total,
    ...invoice.lines.flatMap((line) => [line.unitPrice, line.amount]),
    ...(invoice.taxLines ?? []).map((tax) => tax.amount),
  ];
  return cells.some((cell) => cell != null && cell.value !== null && new Prisma.Decimal(cell.value).lessThan(0));
}

/** Lượt hai gỡ được nghi ngờ dấu khi có ít nhất một ô tiền âm và điền được mọi ô lượt một bỏ trống vì AMBIGUOUS. */
function settlesSignConflict(first: MappedInvoice, second: MappedInvoice): boolean {
  if (!hasNegativeMoney(second)) return false;
  return moneyPairsOf(first, second).every(
    ([a, b]) => a == null || a.value !== null || a.reason !== 'AMBIGUOUS' || (b != null && b.value !== null),
  );
}

export function canPreferSecondPass(first: MappedInvoice, second: MappedInvoice): boolean {
  if (!verifiedFieldCompatible(first.fields.issuedOn, second.fields.issuedOn)) return false;
  if (!verifiedFieldCompatible(first.fields.vendorInvoiceNumber, second.fields.vendorInvoiceNumber)) return false;
  return moneyPairsOf(first, second).every(([a, b]) => verifiedMoneyMatches(a, b));
}

/** Lượt được chọn không có tên hãng chắc chắn thì lấy tên đã chắc chắn của lượt kia, khi hai lượt cùng nguồn chữ (D01-1, D01-5). */
function withVerifiedSellerName(chosen: InvoiceCallResult, other: InvoiceCallResult): InvoiceCallResult {
  const name = other.fields?.fields.sellerName;
  if (!chosen.fields || chosen.textSource !== other.textSource || name?.status !== 'VERIFIED') return chosen;
  if (chosen.fields.fields.sellerName?.status === 'VERIFIED') return chosen;
  return { ...chosen, fields: { ...chosen.fields, fields: { ...chosen.fields.fields, sellerName: name } } };
}

function chooseSecondPassResult(
  first: InvoiceExtractionResponseV2,
  firstResult: InvoiceCallResult,
  secondResult: InvoiceCallResult,
  businessDate: BusinessDate,
  document: InvoiceCallSource['document'],
): InvoiceCallResult {
  if (!firstResult.fields || !secondResult.fields) return firstResult;
  const firstInEnglish = completedReading(first, 'en', businessDate, document);
  if (
    firstInEnglish.fields &&
    signConflictOf(firstInEnglish) &&
    !signConflictOf(secondResult) &&
    !settlesSignConflict(firstInEnglish.fields, secondResult.fields)
  ) {
    return withVerifiedSellerName(firstInEnglish, secondResult);
  }
  if (!canPreferSecondPass(firstResult.fields, secondResult.fields)) {
    return withVerifiedSellerName(firstResult, secondResult);
  }
  return withVerifiedSellerName(secondResult, firstResult);
}

function failure(code: string, state: 'FAILED' | 'NOT_READABLE' = 'FAILED'): InvoiceCallResult {
  return { state, fields: null, outcome: { status: 'FAILED', errorCode: code, metadata: null, content: null } };
}

function invalidAnswer(): InvoiceCallResult {
  return {
    state: 'COMPLETED',
    fields: emptyInvoice(),
    outcome: { status: 'NO_VALID_OUTPUT', errorCode: 'AI.OUTPUT_INVALID', metadata: null, content: null },
  };
}

async function readInvoiceForDocument(
  client: AiServiceClient,
  request: InvoiceExtractionRequestV2,
  signal: AbortSignal,
): Promise<InvoiceExtractionResponseV2> {
  const response = await client.readInvoice(request, signal);
  if (request.document.mediaType !== 'application/pdf' && response.textSource !== 'OCR') {
    throw new AiServiceAnswerInvalidError('SHAPE');
  }
  return response;
}

function completedReading(
  response: InvoiceExtractionResponseV2,
  locale: InvoiceExtractionRequestV2['locale'],
  businessDate: BusinessDate,
  document: InvoiceCallSource['document'],
): InvoiceCallResult {
  const textSource: InvoiceTextSource = response.textSource === 'OCR' ? 'OCR' : 'PDF_TEXT';
  const parsed = response.parseStatus === 'OK' ? response.parsed : null;
  const fields = parsed ? mapInvoice(parsed, locale, businessDate, textSource) : emptyInvoice();
  if (parsed) {
    fields.fields.sellerName = sellerNameField(parsed.header.sellerName, parsed.sourceText, textSource);
  }
  return {
    state: 'COMPLETED',
    textSource,
    fields,
    outcome: {
      status: parsed ? 'COMPLETED' : 'NO_VALID_OUTPUT',
      errorCode: parsed ? null : 'AI.OUTPUT_INVALID',
      metadata: {
        modelId: response.modelId,
        modelRevision: response.modelRevision,
        promptVersion: response.promptVersion,
        schemaVersion: response.schemaVersion,
        configFingerprint: createHash('sha256').update(document.contentBase64).digest('hex'),
        latencyMs: response.latencyMs,
        promptTokens: response.usage.promptTokens,
        completionTokens: response.usage.completionTokens,
      },
      content: null,
    },
  };
}

function classify(error: unknown): InvoiceCallResult {
  if (error instanceof AiServiceDocumentUnreadableError) return failure('AI.SOURCE_UNREADABLE', 'NOT_READABLE');
  if (error instanceof AiServiceAnswerInvalidError) return invalidAnswer();
  if (error instanceof AiServiceTimeoutError) return failure('AI.PROVIDER_TIMEOUT');
  if (error instanceof AiServiceContextRejectedError) return failure('AI.INTERNAL_ERROR');
  return failure(
    error instanceof AiServiceUnavailableError || error instanceof AiServiceNotConfiguredError
      ? 'AI.PROVIDER_UNAVAILABLE'
      : 'AI.INTERNAL_ERROR',
  );
}

@Injectable()
export class InvoiceReadingRunService {
  private readonly logger = new Logger(InvoiceReadingRunService.name);
  private lastSweepAt = Number.NEGATIVE_INFINITY;
  private lastCallAt = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly catalog: CatalogApi,
    private readonly identity: IdentityAccessApi,
    private readonly parameters: OperatingParametersApi,
    private readonly providers: ProviderModeService,
    private readonly readings: InvoiceReadingRepo,
    private readonly clients: AiServiceClients,
    private readonly invocation: InvoiceReadingInvocationService,
    private readonly subscriptionPeriods: SubscriptionPeriodApi,
  ) {}

  async mode() {
    const [master, feature] = await Promise.all([
      this.parameters.getValue('AI_ENABLED'),
      this.parameters.getValue('AI_INVOICE_READING_ENABLED'),
    ]);
    return master === 'ON' && feature === 'ON' ? this.providers.current(INVOICE_READING_FEATURE) : null;
  }

  async runOnce(
    signal: AbortSignal,
    breaker?: ProviderBreaker,
    permit: BreakerGrantedPermit = 'CLOSED',
    providerMode?: 'SIMULATED',
  ): Promise<boolean> {
    if (signal.aborted) return false;
    await this.sweep();
    const row = await this.readings.claimNext(providerMode);
    if (!row) return false;
    await this.run(row, signal, breaker, permit);
    return true;
  }

  async runWithOpenCircuit(signal: AbortSignal): Promise<boolean> {
    if (signal.aborted) return false;
    await this.readings.failPendingModelReadings();
    return this.runOnce(signal, undefined, 'CLOSED', 'SIMULATED');
  }

  private async sweep(): Promise<void> {
    const now = Date.now();
    if (now - this.lastSweepAt >= 30_000) {
      await this.invocation.expire(new Date(now));
      this.lastSweepAt = now;
    }
  }

  private async run(
    row: InvoiceReadingRecord,
    signal: AbortSignal,
    breaker?: ProviderBreaker,
    permit: BreakerGrantedPermit = 'CLOSED',
  ) {
    if (signal.aborted) {
      await this.readings.releaseToPending(row.id);
      return;
    }
    try {
      await this.readSourceAndRun(row, signal, breaker, permit);
    } catch (error) {
      if (isTransientJobDatabaseError(error)) {
        this.classified(error);
        await this.readings.releaseToPending(row.id, undefined, AI_JOB_TIMING.retryDelaySeconds);
        return;
      }
      if (!(error instanceof InvoiceSourceUnavailable)) throw error;
      await this.invocation.failBeforeCalling(row, 'AI.SOURCE_UNREADABLE');
    }
  }

  private async readSourceAndRun(
    row: InvoiceReadingRecord,
    signal: AbortSignal,
    breaker?: ProviderBreaker,
    permit: BreakerGrantedPermit = 'CLOSED',
  ) {
    const mode = await this.mode();
    if (!mode || mode !== row.providerMode) {
      await this.invocation.failBeforeCalling(row, 'AI.SOURCE_STALE');
      return;
    }
    const source = await this.source(row);
    if (signal.aborted) {
      await this.readings.releaseToPending(row.id);
      return;
    }
    const invocationId = await this.invocation.admit(row, source);
    if (invocationId === null) return;
    const result = await this.call(row, invocationId, source.document, signal, breaker, permit);
    const stopped = signal.aborted;
    const suggest = (latest: InvoiceReadingRecord, fields: ReturnType<typeof emptyInvoice>, tx: DbTx) =>
      this.addSubscriptionSuggestions(latest.organizationId, subscriptionOf(latest), fields, tx);
    try {
      await this.invocation.finish(
        row,
        source,
        invocationId,
        stopped ? failure('AI.PROVIDER_UNAVAILABLE') : result,
        stopped,
        suggest,
      );
    } catch (error) {
      if (!isTransientJobDatabaseError(error)) throw error;
      const deferral = { ...this.classified(error), deferSeconds: AI_JOB_TIMING.retryDelaySeconds };
      await this.invocation.finish(row, source, invocationId, deferral, stopped, suggest);
    }
  }

  private async source(row: InvoiceReadingRecord): Promise<InvoiceCallSource> {
    const [file, employees] = await Promise.all([
      this.catalog.readPurchaseDocument(row.requestedByAppUserId, row.documentId),
      this.identity.employeeIdsOfAccounts([row.requestedByAppUserId]),
    ]);
    const employeeId = employees.get(row.requestedByAppUserId);
    if (!file || file.organizationId !== row.organizationId || !employeeId || file.sizeBytes > INVOICE_MAX_BYTES) {
      throw new InvoiceSourceUnavailable();
    }
    const bytes = await file.readBytes(INVOICE_MAX_BYTES).catch(() => {
      throw new InvoiceSourceUnavailable();
    });
    if (bytes.length !== file.sizeBytes) throw new InvoiceSourceUnavailable();
    return {
      actor: { appUserId: row.requestedByAppUserId, employeeId, roles: ['IT_ADMIN'], sessionId: row.id },
      document: { mediaType: file.mediaType, contentBase64: Buffer.from(bytes).toString('base64') },
    };
  }

  private async call(
    row: InvoiceReadingRecord,
    id: string,
    document: InvoiceCallSource['document'],
    stop: AbortSignal,
    breaker?: ProviderBreaker,
    permit: BreakerGrantedPermit = 'CLOSED',
  ): Promise<InvoiceCallResult> {
    const signal = AbortSignal.any([stop, AbortSignal.timeout(this.clients.timeoutMs())]);
    const client = this.clients.forMode(row.providerMode);
    const now = Date.now();
    try {
      const businessDate = await this.parameters.today();
      if (row.providerMode === 'MODEL' && now - this.lastCallAt >= 60_000)
        void client.warmup(signal).catch(() => undefined);
      this.lastCallAt = now;
      const input = { contractVersion: '2', invocationId: id, document } as const;
      const first = await readInvoiceForDocument(client, { ...input, locale: 'vi' }, signal);
      const firstResult = completedReading(first, 'vi', businessDate, document);
      const sameMode =
        invoiceLocale(first.parsed) === 'en' &&
        (await this.mode().then(
          (next) => next === row.providerMode,
          () => false,
        ));
      if (sameMode) {
        return await this.trySecondPass({
          client,
          input,
          signal,
          stop,
          providerMode: row.providerMode,
          businessDate,
          first,
          firstResult,
          breaker,
          permit,
        });
      }
      if (row.providerMode === 'MODEL') breaker?.recordSuccess(permit);
      return firstResult;
    } catch (error) {
      return this.failedCall(error, stop, row.providerMode === 'MODEL' ? breaker : undefined, permit);
    }
  }

  private async trySecondPass(ctx: {
    client: AiServiceClient;
    input: {
      readonly contractVersion: '2';
      readonly invocationId: string;
      readonly document: InvoiceCallSource['document'];
    };
    signal: AbortSignal;
    stop: AbortSignal;
    providerMode: InvoiceReadingRecord['providerMode'];
    businessDate: BusinessDate;
    first: InvoiceExtractionResponseV2;
    firstResult: InvoiceCallResult;
    breaker: ProviderBreaker | undefined;
    permit: BreakerGrantedPermit;
  }): Promise<InvoiceCallResult> {
    const { client, input, signal, stop, providerMode, businessDate, first, firstResult, breaker, permit } = ctx;
    try {
      const second = await readInvoiceForDocument(client, { ...input, locale: 'en' }, signal);
      if (providerMode === 'MODEL') breaker?.recordSuccess(permit);
      if (second.parseStatus !== 'OK' || second.parsed === null || !firstResult.fields) return firstResult;
      const secondResult = completedReading(second, 'en', businessDate, input.document);
      return chooseSecondPassResult(first, firstResult, secondResult, businessDate, input.document);
    } catch (error) {
      if (!stop.aborted && providerMode === 'MODEL') breaker?.recordCallError(error, Date.now(), permit);
      return firstResult;
    }
  }

  private failedCall(
    error: unknown,
    stop: AbortSignal,
    breaker?: ProviderBreaker,
    permit: BreakerGrantedPermit = 'CLOSED',
  ): InvoiceCallResult {
    if (!stop.aborted) breaker?.recordCallError(error, Date.now(), permit);
    const result = this.classified(error);
    if (isProviderConfigurationFailure(error)) return { ...result, deferSeconds: BREAKER_PAUSE_MS / 1000 };
    if (isTransientJobDatabaseError(error)) return { ...result, deferSeconds: AI_JOB_TIMING.retryDelaySeconds };
    return result;
  }

  private classified(error: unknown): InvoiceCallResult {
    const result = classify(error);
    if (error instanceof AiServiceContextRejectedError) {
      this.logger.error(
        `The AI service rejected an invoice reading context (status=${error.status} code=${error.serviceCode ?? 'none'}): ${describeForOperator(error)}`,
        traceForOperator(error),
      );
    } else if (result.outcome.errorCode === 'AI.INTERNAL_ERROR') {
      this.logger.error(
        `The invoice reading call did not complete: ${describeForOperator(error)}`,
        traceForOperator(error),
      );
    }
    return result;
  }

  async addSubscriptionSuggestions(
    organizationId: string,
    subscriptionId: string | undefined,
    fields: ReturnType<typeof emptyInvoice>,
    tx?: DbTx,
  ) {
    for (const line of fields.lines) delete line.subscriptionLineId;
    if (!subscriptionId || fields.lines.length === 0) return;
    const lines = (await this.subscriptionPeriods.linesOfSubscription(subscriptionId, tx)).filter(
      (line) => line.organizationId === organizationId && line.closedOn === null,
    );
    const plans = await this.catalog.getPlanSummaries(
      lines.map((line) => line.planId),
      tx,
    );
    const exactNames = new Map(plans.map((plan) => [plan.planId, fold(plan.planName, true).trim()]));
    const foldedNames = new Map(plans.map((plan) => [plan.planId, stripMarks(fold(plan.planName, true)).trim()]));
    const ctx = this.classificationContextOf(fields);
    const kinds = fields.lines.map((line) => classifyInvoiceLine(line, ctx));
    const planAssignedCount = new Map<string, number>();

    fields.lines.forEach((line, idx) => {
      const kind = kinds[idx];
      if (kind !== 'PLAN' && kind !== 'PRORATION') return;
      const candidate = this.matchSubscriptionLine(line, lines, exactNames, foldedNames);
      if (!candidate) return;
      line.subscriptionLineId = candidate;
      if (kind === 'PLAN') planAssignedCount.set(candidate, (planAssignedCount.get(candidate) ?? 0) + 1);
    });

    fields.lines.forEach((line, idx) => {
      if (
        kinds[idx] === 'PLAN' &&
        line.subscriptionLineId &&
        (planAssignedCount.get(line.subscriptionLineId) ?? 0) > 1
      ) {
        delete line.subscriptionLineId;
      }
    });
  }

  private classificationContextOf(fields: ReturnType<typeof emptyInvoice>) {
    const periods = fields.lines.map((l) => l.period.value).filter((p): p is string => p !== null);
    return {
      subtotal: fields.fields.subtotal?.value ?? fields.fields.netAmount.value,
      taxTotal: fields.fields.taxTotal?.value ?? null,
      total: fields.fields.total?.value ?? null,
      taxLineAmounts: (fields.taxLines ?? []).flatMap((t) => (t.amount.value ? [t.amount.value] : [])),
      primaryPeriod: periods.sort().at(-1) ?? null,
      cycleMonths: 1,
    };
  }

  private matchSubscriptionLine(
    line: ReturnType<typeof emptyInvoice>['lines'][number],
    openLines: ReadonlyArray<{ id: string; planId: string }>,
    exactNames: ReadonlyMap<string, string>,
    foldedNames: ReadonlyMap<string, string>,
  ): string | null {
    if (!line.description.value || line.description.reason === 'AMBIGUOUS') return null;
    if (line.amount.value !== null && Number(line.amount.value) <= 0) return null;
    const description = fold(line.description.value, true).trim();
    const exact = openLines.filter((item) => exactNames.get(item.planId) === description);
    if (exact.length === 1) return exact[0].id;
    const foldedDesc = stripMarks(description);
    if (!foldedDesc) return null;
    const contained = openLines.filter((item) => {
      const name = foldedNames.get(item.planId);
      return Boolean(name) && (foldedDesc.includes(name!) || name!.includes(foldedDesc));
    });
    return contained.length === 1 ? contained[0].id : null;
  }
}
