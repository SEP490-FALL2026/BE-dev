import { randomUUID } from 'node:crypto';
import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { addDays, businessDateAt, type BusinessDate } from '../../../core/business-date';
import { isWorkingDay, type NonWorkingDates } from '../../../core/working-days';
import { Prisma } from '../../../generated/prisma/client';
import type { EnvironmentVariables } from '../../../infrastructure/config/env-schema';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../audit/public/audit.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { boundedFetch } from './bounded-fetch.policy';
import { ExchangeRateRepo } from './exchange-rate.repo';
import { parseVcbJson, type ParsedVcbRates } from './vcb-json-parser.policy';
import { parseVcbXml } from './vcb-xml-parser.policy';

export const MIN_VND_RATE = new Prisma.Decimal(1);
export const MAX_VND_RATE = new Prisma.Decimal(1_000_000);
export const MAX_DEVIATION_RATIO = new Prisma.Decimal('0.20');
export const MIN_CALL_SPACING_MS = 5 * 60 * 1000;
export const BACKFILL_DAYS = 10;

export function medianOf(values: readonly Prisma.Decimal[]): Prisma.Decimal {
  const sorted = [...values].sort((a, b) => a.comparedTo(b));
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : sorted[mid - 1].plus(sorted[mid]).div(2);
}

export function isRateWithinBounds(
  candidate: Prisma.Decimal,
  recentVcb: readonly Prisma.Decimal[],
): { ok: true } | { ok: false; reason: 'OUT_OF_RANGE' | 'DEVIATION_EXCEEDED' } {
  if (candidate.lessThan(MIN_VND_RATE) || candidate.greaterThan(MAX_VND_RATE)) {
    return { ok: false, reason: 'OUT_OF_RANGE' };
  }
  if (recentVcb.length > 0) {
    const median = medianOf(recentVcb);
    const ratio = candidate.minus(median).abs().div(median);
    if (ratio.greaterThan(MAX_DEVIATION_RATIO)) {
      return { ok: false, reason: 'DEVIATION_EXCEEDED' };
    }
  }
  return { ok: true };
}

export type NonWorkingDatesReader = (from: BusinessDate, to: BusinessDate) => Promise<NonWorkingDates>;

export interface ExchangeRateSyncDeps {
  fetchFn?: typeof fetch;
  now?: () => Date;
}

@Injectable()
export class ExchangeRateSyncService implements OnModuleDestroy {
  private readonly logger = new Logger(ExchangeRateSyncService.name);
  private readonly deps: ExchangeRateSyncDeps = {};
  private lastCallAt: Date | null = null;
  private destroyed = false;
  private pendingSleep?: { timer: NodeJS.Timeout; resolve: () => void };

  constructor(
    private readonly runner: TransactionRunner,
    private readonly repo: ExchangeRateRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly audit: AuditApi,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  cancel(): void {
    this.destroyed = true;
    if (this.pendingSleep) {
      clearTimeout(this.pendingSleep.timer);
      const { resolve } = this.pendingSleep;
      this.pendingSleep = undefined;
      resolve();
    }
  }

  onModuleDestroy(): void {
    this.cancel();
  }

  /** For unit/integration tests injecting a fake HTTP fetch or clock. */
  withDeps(deps: ExchangeRateSyncDeps): this {
    Object.assign(this.deps, deps);
    this.lastCallAt = null;
    return this;
  }

  private now(): Date {
    return this.deps.now ? this.deps.now() : new Date();
  }

  private sleep(ms: number): Promise<void> {
    if (this.destroyed || ms <= 0) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        this.pendingSleep = undefined;
        resolve();
      }, ms);
      this.pendingSleep = { timer, resolve };
    });
  }

  async syncDailyAndBackfill(
    getNonWorkingDates?: NonWorkingDatesReader,
  ): Promise<{ recorded: number; skipped: number }> {
    if (this.destroyed) return { recorded: 0, skipped: 0 };
    const org = await this.organizationReads.getOrganization();
    if (!org || this.destroyed) return { recorded: 0, skipped: 0 };
    const today = businessDateAt(this.now(), org.timeZone);
    const daily = await this.syncDate(org.id, today, 'DAILY');
    if (this.destroyed) return daily;
    const backfill = await this.backfillMissing(org.id, today, getNonWorkingDates);
    return { recorded: daily.recorded + backfill.recorded, skipped: daily.skipped + backfill.skipped };
  }

  async syncDate(
    organizationId: string,
    targetDate: BusinessDate,
    mode: 'DAILY' | 'BACKFILL',
  ): Promise<{ recorded: number; skipped: number }> {
    const lastCall = await this.lastOutboundCallAt(organizationId);
    if (lastCall && this.now().getTime() - lastCall.getTime() < MIN_CALL_SPACING_MS) {
      return { recorded: 0, skipped: 1 };
    }
    const parsed = await this.fetchVcbRates(organizationId, targetDate, mode);
    if (!parsed) return { recorded: 0, skipped: 1 };

    const dateCheck = this.validateDate(parsed.rateDate, targetDate, mode);
    if (dateCheck === 'NOT_PUBLISHED') {
      await this.auditSystem(organizationId, 'EXCHANGE_RATE.NOT_PUBLISHED', { rateDate: targetDate });
      return { recorded: 0, skipped: 1 };
    }
    if (dateCheck === 'REJECT') {
      await this.auditSystem(organizationId, 'EXCHANGE_RATE.FETCH_REJECTED', {
        currency: 'ALL',
        reason: 'DATE_OUT_OF_RANGE',
      });
      return { recorded: 0, skipped: 1 };
    }
    return this.persistValidatedRates(organizationId, parsed);
  }

  async backfillMissing(
    organizationId: string,
    today: BusinessDate,
    getNonWorkingDates?: NonWorkingDatesReader,
  ): Promise<{ recorded: number; skipped: number }> {
    const from = addDays(today, -BACKFILL_DAYS);
    const to = addDays(today, -1);
    const [existing, notPublished, nonWorking] = await Promise.all([
      this.repo.existingDates(organizationId, from, to),
      this.notPublishedDates(organizationId, new Date(this.now().getTime() - 30 * 86_400_000)),
      getNonWorkingDates ? getNonWorkingDates(from, to) : Promise.resolve(new Set<BusinessDate>()),
    ]);

    const missing: BusinessDate[] = [];
    for (let offset = BACKFILL_DAYS; offset >= 1; offset -= 1) {
      const day = addDays(today, -offset);
      if (!isWorkingDay(day, nonWorking)) continue;
      if (existing.has(day) || notPublished.has(day)) continue;
      missing.push(day);
    }

    let recorded = 0;
    let skipped = 0;
    for (const day of missing.slice(0, BACKFILL_DAYS)) {
      if (this.destroyed) break;
      const lastCall = await this.lastOutboundCallAt(organizationId);
      if (lastCall) {
        const waitMs = lastCall.getTime() + MIN_CALL_SPACING_MS - this.now().getTime();
        if (waitMs > 0) {
          await this.sleep(waitMs);
          if (this.destroyed) break;
        }
      }
      const res = await this.syncDate(organizationId, day, 'BACKFILL');
      recorded += res.recorded;
      skipped += res.skipped;
    }
    return { recorded, skipped };
  }

  private async fetchVcbRates(
    organizationId: string,
    targetDate: BusinessDate,
    mode: 'DAILY' | 'BACKFILL',
  ): Promise<ParsedVcbRates | null> {
    const jsonBase = this.config.get('EXCHANGE_RATE_JSON_URL', { infer: true });
    const xmlUrl = this.config.get('EXCHANGE_RATE_XML_URL', { infer: true });
    const jsonUrl = `${jsonBase}${jsonBase.includes('?') ? '&' : '?'}date=${targetDate}`;
    const allowHttp =
      Boolean(this.deps.fetchFn) ||
      (this.config.get('NODE_ENV', { infer: true }) !== 'production' &&
        ['127.0.0.1', 'localhost', '::1'].includes(new URL(jsonBase).hostname));

    try {
      const body = await boundedFetch(jsonUrl, {
        expectedHost: new URL(jsonBase).hostname,
        expectedContentTypes: ['application/json'],
        allowHttp,
        fetchFn: this.deps.fetchFn,
      });
      this.lastCallAt = this.now();
      return parseVcbJson(body);
    } catch (jsonErr) {
      if (mode === 'BACKFILL') {
        this.lastCallAt = this.now();
        await this.auditSystem(organizationId, 'EXCHANGE_RATE.FETCH_FAILED', {
          rateDate: targetDate,
          code: jsonErr instanceof Error ? jsonErr.name : 'FETCH_ERROR',
        });
        return null;
      }
      try {
        const xmlBody = await boundedFetch(xmlUrl, {
          expectedHost: new URL(xmlUrl).hostname,
          expectedContentTypes: ['xml'],
          allowHttp,
          fetchFn: this.deps.fetchFn,
        });
        this.lastCallAt = this.now();
        return parseVcbXml(xmlBody);
      } catch (xmlErr) {
        this.lastCallAt = this.now();
        this.logger.warn(`VCB daily fetch failed (JSON + XML fallback) for ${targetDate}`);
        await this.auditSystem(organizationId, 'EXCHANGE_RATE.FETCH_FAILED', {
          rateDate: targetDate,
          code: xmlErr instanceof Error ? xmlErr.name : 'FETCH_ERROR',
        });
        throw xmlErr;
      }
    }
  }

  private validateDate(
    sourceDate: BusinessDate,
    targetDate: BusinessDate,
    mode: 'DAILY' | 'BACKFILL',
  ): 'OK' | 'NOT_PUBLISHED' | 'REJECT' {
    const minDate = addDays(targetDate, -3);
    if (mode === 'BACKFILL') {
      if (sourceDate === targetDate) return 'OK';
      if (sourceDate < targetDate && sourceDate >= minDate) return 'NOT_PUBLISHED';
      return 'REJECT';
    }
    return sourceDate >= minDate && sourceDate <= targetDate ? 'OK' : 'REJECT';
  }

  private async persistValidatedRates(
    organizationId: string,
    parsed: ParsedVcbRates,
  ): Promise<{ recorded: number; skipped: number }> {
    const supported = await this.repo.supportedCurrencies();
    const since = addDays(parsed.rateDate, -30);
    const accepted: Array<{ organizationId: string; currency: string; rateDate: BusinessDate; rate: Prisma.Decimal }> =
      [];
    let skipped = 0;

    for (const item of parsed.rates) {
      if (!supported.has(item.currency) || item.currency === 'VND') {
        skipped += 1;
        continue;
      }
      const candidate = new Prisma.Decimal(item.sell);
      const recent = await this.repo.recentVcbRates(organizationId, item.currency, since, 5);
      const check = isRateWithinBounds(candidate, recent);
      if (!check.ok) {
        skipped += 1;
        await this.auditSystem(organizationId, 'EXCHANGE_RATE.FETCH_REJECTED', {
          currency: item.currency,
          reason: check.reason,
        });
        const consecutive = await this.consecutiveRejections(organizationId, item.currency);
        if (consecutive >= 3) {
          await this.auditSystem(organizationId, 'EXCHANGE_RATE.FETCH_REJECTED_REPEATEDLY', {
            currency: item.currency,
            count: consecutive,
          });
        }
        continue;
      }
      accepted.push({ organizationId, currency: item.currency, rateDate: parsed.rateDate, rate: candidate });
    }

    const recorded = await this.repo.recordRates(accepted, 'VCB');
    await this.auditSystem(organizationId, 'EXCHANGE_RATE.FETCHED', {
      rateDate: parsed.rateDate,
      recorded,
      skipped,
      recordedCurrencies: accepted.map((a) => a.currency).join(','),
    });
    return { recorded, skipped };
  }

  private async lastOutboundCallAt(organizationId: string): Promise<Date | null> {
    const dbLast = await this.runner.run((tx) =>
      this.audit.latestActionAt(tx, organizationId, [
        'EXCHANGE_RATE.FETCHED',
        'EXCHANGE_RATE.FETCH_FAILED',
        'EXCHANGE_RATE.FETCH_REJECTED',
        'EXCHANGE_RATE.NOT_PUBLISHED',
      ]),
    );
    if (!dbLast) return this.lastCallAt;
    if (!this.lastCallAt) return dbLast;
    return dbLast.getTime() >= this.lastCallAt.getTime() ? dbLast : this.lastCallAt;
  }

  private async notPublishedDates(organizationId: string, since: Date): Promise<Set<BusinessDate>> {
    const rows = await this.runner.run((tx) =>
      this.audit.recentOrganizationActions(tx, organizationId, ['EXCHANGE_RATE.NOT_PUBLISHED'], { since, limit: 100 }),
    );
    const dates = new Set<BusinessDate>();
    for (const row of rows) {
      const d = (row.after as { rateDate?: unknown } | null)?.rateDate;
      if (typeof d === 'string') dates.add(d);
    }
    return dates;
  }

  private async consecutiveRejections(organizationId: string, currency: string): Promise<number> {
    const rows = await this.runner.run((tx) =>
      this.audit.recentOrganizationActions(
        tx,
        organizationId,
        ['EXCHANGE_RATE.FETCH_REJECTED', 'EXCHANGE_RATE.FETCHED'],
        { limit: 50 },
      ),
    );
    let count = 0;
    for (const row of rows) {
      if (row.action === 'EXCHANGE_RATE.FETCH_REJECTED') {
        if ((row.after as { currency?: unknown } | null)?.currency === currency) count += 1;
      } else {
        const recorded = (row.after as { recordedCurrencies?: unknown } | null)?.recordedCurrencies;
        if (typeof recorded === 'string' && recorded.split(',').includes(currency)) break;
      }
    }
    return count;
  }

  private async auditSystem(
    organizationId: string,
    action:
      | 'EXCHANGE_RATE.FETCHED'
      | 'EXCHANGE_RATE.FETCH_FAILED'
      | 'EXCHANGE_RATE.FETCH_REJECTED'
      | 'EXCHANGE_RATE.FETCH_REJECTED_REPEATEDLY'
      | 'EXCHANGE_RATE.NOT_PUBLISHED',
    after: Record<string, string | number | boolean>,
  ): Promise<void> {
    await this.runner.run((tx) =>
      this.audit.record(tx, {
        organizationId,
        actorKind: 'SYSTEM',
        action,
        resourceType: 'EXCHANGE_RATE',
        resourceId: organizationId,
        before: null,
        after,
        correlationId: randomUUID(),
      }),
    );
  }
}
