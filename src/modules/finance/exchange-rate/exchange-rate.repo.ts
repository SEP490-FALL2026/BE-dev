import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { addDays, fromDateColumn, toDateColumn, type BusinessDate } from '../../../core/business-date';
import { Prisma, type ExchangeRate, type ExchangeRateSource } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

export interface RecordExchangeRateInput {
  organizationId: string;
  currency: string;
  rateDate: BusinessDate;
  rate: string | Prisma.Decimal;
}

export interface ExchangeRateView {
  id: string;
  currency: string;
  rateDate: BusinessDate;
  rate: string;
  source: ExchangeRateSource;
}

const toView = (row: ExchangeRate): ExchangeRateView => ({
  id: row.id,
  currency: row.currency.trim(),
  rateDate: fromDateColumn(row.rateDate),
  rate: row.rate.toFixed(),
  source: row.source,
});

@Injectable()
export class ExchangeRateRepo {
  constructor(private readonly prisma: PrismaService) {}

  async recordRates(rows: readonly RecordExchangeRateInput[], source: ExchangeRateSource, tx?: DbTx): Promise<number> {
    if (rows.length === 0) return 0;
    const db = tx ?? this.prisma;
    let inserted = 0;
    for (const row of rows) {
      const rate = new Prisma.Decimal(row.rate).toFixed();
      const count = await db.$executeRaw`
        INSERT INTO exchange_rates (id, organization_id, currency, rate_date, rate, source)
        VALUES (${randomUUID()}::uuid, ${row.organizationId}::uuid, ${row.currency}, ${toDateColumn(row.rateDate)}, ${rate}::numeric(20,10), ${source}::"ExchangeRateSource")
        ON CONFLICT (organization_id, currency, rate_date) DO NOTHING
      `;
      inserted += Number(count);
    }
    return inserted;
  }

  /** Latest rate of ANY source (VCB or MANUAL) on or before `onOrBefore` within `lookbackDays` (R3-I1). */
  async rateOn(
    organizationId: string,
    currency: string,
    onOrBefore: BusinessDate,
    lookbackDays = 7,
    tx?: DbTx,
  ): Promise<ExchangeRateView | null> {
    const earliest = addDays(onOrBefore, -lookbackDays);
    const row = await (tx ?? this.prisma).exchangeRate.findFirst({
      where: {
        organizationId,
        currency,
        rateDate: { gte: toDateColumn(earliest), lte: toDateColumn(onOrBefore) },
      },
      orderBy: [{ rateDate: 'desc' }],
    });
    return row ? toView(row) : null;
  }

  async findExact(
    organizationId: string,
    currency: string,
    rateDate: BusinessDate,
    tx?: DbTx,
  ): Promise<ExchangeRateView | null> {
    const row = await (tx ?? this.prisma).exchangeRate.findUnique({
      where: { organizationId_currency_rateDate: { organizationId, currency, rateDate: toDateColumn(rateDate) } },
    });
    return row ? toView(row) : null;
  }

  async list(
    organizationId: string,
    filter: { currency?: string; from?: BusinessDate; to?: BusinessDate },
    skip: number,
    take: number,
  ): Promise<{ rows: ExchangeRateView[]; total: number }> {
    const where: Prisma.ExchangeRateWhereInput = {
      organizationId,
      ...(filter.currency ? { currency: filter.currency } : {}),
      ...(filter.from || filter.to
        ? {
            rateDate: {
              ...(filter.from ? { gte: toDateColumn(filter.from) } : {}),
              ...(filter.to ? { lte: toDateColumn(filter.to) } : {}),
            },
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.exchangeRate.findMany({
        where,
        orderBy: [{ rateDate: 'desc' }, { currency: 'asc' }],
        skip,
        take,
      }),
      this.prisma.exchangeRate.count({ where }),
    ]);
    return { rows: rows.map(toView), total };
  }

  async recentVcbRates(
    organizationId: string,
    currency: string,
    sinceDate: BusinessDate,
    limit = 5,
  ): Promise<Prisma.Decimal[]> {
    const rows = await this.prisma.exchangeRate.findMany({
      where: {
        organizationId,
        currency,
        source: 'VCB',
        rateDate: { gte: toDateColumn(sinceDate) },
      },
      orderBy: [{ rateDate: 'desc' }],
      take: limit,
      select: { rate: true },
    });
    return rows.map((r) => r.rate);
  }

  async existingDates(
    organizationId: string,
    fromDate: BusinessDate,
    toDate: BusinessDate,
  ): Promise<Set<BusinessDate>> {
    const rows = await this.prisma.exchangeRate.findMany({
      where: { organizationId, rateDate: { gte: toDateColumn(fromDate), lte: toDateColumn(toDate) } },
      select: { rateDate: true },
      distinct: ['rateDate'],
    });
    return new Set(rows.map((r) => fromDateColumn(r.rateDate)));
  }

  async supportedCurrencies(): Promise<Set<string>> {
    const rows = await this.prisma.currency.findMany({ select: { code: true } });
    return new Set(rows.map((r) => r.code.trim().toUpperCase()));
  }

  /** Last outbound VCB call timestamp across all 4 audit actions (R4-M5). */
  async lastOutboundCallAt(organizationId: string): Promise<Date | null> {
    const row = await this.prisma.auditEvent.findFirst({
      where: {
        organizationId,
        action: {
          in: [
            'EXCHANGE_RATE.FETCHED',
            'EXCHANGE_RATE.FETCH_FAILED',
            'EXCHANGE_RATE.FETCH_REJECTED',
            'EXCHANGE_RATE.NOT_PUBLISHED',
          ],
        },
      },
      orderBy: [{ occurredAt: 'desc' }],
      select: { occurredAt: true },
    });
    return row?.occurredAt ?? null;
  }

  async notPublishedDates(organizationId: string, since: Date): Promise<Set<BusinessDate>> {
    const rows = await this.prisma.auditEvent.findMany({
      where: { organizationId, action: 'EXCHANGE_RATE.NOT_PUBLISHED', occurredAt: { gte: since } },
      select: { after: true },
    });
    const dates = new Set<BusinessDate>();
    for (const row of rows) {
      const d = (row.after as { rateDate?: unknown } | null)?.rateDate;
      if (typeof d === 'string') dates.add(d);
    }
    return dates;
  }

  async consecutiveRejections(organizationId: string, currency: string): Promise<number> {
    const rows = await this.prisma.auditEvent.findMany({
      where: {
        organizationId,
        action: { in: ['EXCHANGE_RATE.FETCH_REJECTED', 'EXCHANGE_RATE.FETCHED'] },
      },
      orderBy: [{ occurredAt: 'desc' }],
      take: 10,
      select: { action: true, after: true },
    });
    let count = 0;
    for (const row of rows) {
      if (row.action === 'EXCHANGE_RATE.FETCH_REJECTED') {
        if ((row.after as { currency?: unknown } | null)?.currency === currency) count += 1;
      } else {
        break;
      }
    }
    return count;
  }
}
