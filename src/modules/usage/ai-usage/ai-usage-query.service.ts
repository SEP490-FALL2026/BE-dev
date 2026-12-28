import { Injectable } from '@nestjs/common';
import { fromDateColumn, type BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { DevicesApi } from '../../devices/public/devices.api';
import { DeviceNotFoundError } from '../../devices/public/devices.errors';
import { accountGroupOf, type AccountFacts, type AccountGroup } from '../account-usage/account-group.policy';
import { AccountOwnershipService } from '../account-usage/account-ownership.service';
import { AI_TOOL_EXPERIMENTAL } from '../allowlist/allowlist.policy';
import { UsageOverviewScopeService } from '../usage-overview/usage-overview-scope.service';
import type { PersonalUsageDay } from '../public/usage-evidence.types';
import { AiUsageAccountRepo, type UsageAccountDayRow } from './ai-usage-account.repo';
import { AiUsageRepo, type UsageDayRow, type UsageFilter } from './ai-usage.repo';

export interface WireAccount {
  group: AccountGroup;
  email: string | null;
  responses: number;
  totalTokens: number;
}

const EMPTY_FACTS: AccountFacts = {
  owners: [],
  mappedEmployeeId: null,
  mappingEnded: false,
  workEmailEmployeeId: null,
  onCompanyDomain: false,
};

const dayKey = (registrationId: string, tool: string, date: BusinessDate): string =>
  `${registrationId}|${tool}|${date}`;

function toWire(row: UsageDayRow, accounts: readonly WireAccount[]) {
  return {
    date: fromDateColumn(row.usageDate),
    tool: row.tool,
    experimental: AI_TOOL_EXPERIMENTAL.has(row.tool),
    coverage: row.coverage,
    responses: row.responses,
    totalTokens: row.totalTokens,
    active: row.responses >= 1,
    generatedAt: row.generatedAt.toISOString(),
    unattributedResponses: row.responses - row.attributedResponses,
    accounts: [...accounts],
  };
}

const paginationOf = (page: number, pageSize: number, total: number) => ({
  page,
  pageSize,
  totalItems: total,
  totalPages: Math.ceil(total / pageSize),
});

interface UsageQuery {
  from?: string | undefined;
  to?: string | undefined;
  page: number;
  pageSize: number;
}

/**
 * What is read of the counted days of a machine: by the IT Admin the registrations held by the people of the departments they work (`QĐ-111ax`),
 * by the person only the registrations they held.
 */
@Injectable()
export class AiUsageQueryService {
  constructor(
    private readonly usage: AiUsageRepo,
    private readonly accounts: AiUsageAccountRepo,
    private readonly ownership: AccountOwnershipService,
    private readonly devices: DevicesApi,
    private readonly scope: UsageOverviewScopeService,
  ) {}

  /**
   * Throws DeviceNotFoundError. A machine none of whose registrations was held by a person of the scope of the IT Admin is an empty page, not
   * an error (D8).
   */
  async ofDevice(actor: AuthenticatedPrincipal, deviceId: string, query: UsageQuery) {
    if (!(await this.devices.deviceExists(deviceId))) throw new DeviceNotFoundError();
    const registrationIds = await this.scope.registrationIdsOfDevice(actor, deviceId);
    if (registrationIds.length === 0) return { items: [], pagination: paginationOf(query.page, query.pageSize, 0) };
    const { items, total } = await this.readPage({ deviceId, registrationIds, from: query.from, to: query.to }, query);

    return {
      items: items.map(({ wire, registrationId }) => ({ ...wire, registrationId })),
      pagination: paginationOf(query.page, query.pageSize, total),
    };
  }

  /** Throws DeviceNotFoundError, also for a machine the person never held: it does not tell that the machine exists. */
  async ofMyDevice(employeeId: string, deviceId: string, query: UsageQuery) {
    const registrationIds = await this.devices.holderRegistrationIds(deviceId, employeeId);
    if (registrationIds.length === 0) throw new DeviceNotFoundError();
    const { items, total } = await this.readPage({ deviceId, registrationIds, from: query.from, to: query.to }, query);

    return { items: items.map(({ wire }) => wire), pagination: paginationOf(query.page, query.pageSize, total) };
  }

  /** All collected AI usage days (and per-account breakdown) on machines `employeeId` held, for personal-data export. */
  async collectedDaysOf(employeeId: string, tx?: DbTx): Promise<PersonalUsageDay[]> {
    const registrationIds = await this.devices.registrationIdsOfHolders([employeeId], tx);
    if (registrationIds.length === 0) return [];
    const read = async (client: DbTx): Promise<PersonalUsageDay[]> => {
      const rows = await this.usage.allOfRegistrations(registrationIds, client);
      if (rows.length === 0) return [];
      const accountsByDay = await this.classifyAccounts(client, rows);
      return rows.map((row) => {
        const date = fromDateColumn(row.usageDate);
        return {
          date,
          tool: row.tool,
          responses: row.responses,
          totalTokens: row.totalTokens,
          accounts: accountsByDay.get(dayKey(row.registrationId, row.tool, date)) ?? [],
        };
      });
    };

    return tx ? read(tx) : this.usage.inRepeatableRead(read);
  }

  private async readPage(filter: UsageFilter, query: UsageQuery) {
    return this.usage.inRepeatableRead(async (tx) => {
      const { rows, total } = await this.usage.page(filter, (query.page - 1) * query.pageSize, query.pageSize, tx);
      if (rows.length === 0) return { items: [], total };
      const accountsByDay = await this.classifyAccounts(tx, rows);

      return {
        items: rows.map((row) => {
          const date = fromDateColumn(row.usageDate);
          const list = accountsByDay.get(dayKey(row.registrationId, row.tool, date)) ?? [];

          return { wire: toWire(row, list), registrationId: row.registrationId };
        }),
        total,
      };
    });
  }

  private async classifyAccounts(tx: DbTx, rows: readonly UsageDayRow[]): Promise<Map<string, WireAccount[]>> {
    const keys = rows.map((row) => ({
      registrationId: row.registrationId,
      tool: row.tool,
      date: fromDateColumn(row.usageDate),
    }));
    const accountRows = await this.accounts.findForDays(tx, keys);
    if (accountRows.length === 0) return new Map();

    const holders = await this.devices.registrationHolders([...new Set(rows.map((row) => row.registrationId))], tx);
    const holderByReg = new Map(holders.map((h) => [h.registrationId, h.employeeId]));
    const appByDay = new Map(
      rows.map((row) => [dayKey(row.registrationId, row.tool, fromDateColumn(row.usageDate)), row.applicationId]),
    );
    const facts = await this.loadFacts(tx, accountRows, appByDay);

    return this.groupWireAccounts(accountRows, holderByReg, appByDay, facts);
  }

  private async loadFacts(
    tx: DbTx,
    accountRows: readonly UsageAccountDayRow[],
    appByDay: ReadonlyMap<string, string>,
  ): Promise<Map<string, AccountFacts>> {
    const emailKeys: { applicationId: string; email: string }[] = [];
    let minDate: BusinessDate = accountRows[0].date;
    let maxDate: BusinessDate = accountRows[0].date;
    for (const row of accountRows) {
      if (row.date < minDate) minDate = row.date;
      if (row.date > maxDate) maxDate = row.date;
      const appId = appByDay.get(dayKey(row.registrationId, row.tool, row.date));
      if (appId && !row.emailConflicted && row.email !== null) {
        emailKeys.push({ applicationId: appId, email: row.email });
      }
    }

    return emailKeys.length > 0 ? this.ownership.factsOf(emailKeys, { from: minDate, to: maxDate }, tx) : new Map();
  }

  private groupWireAccounts(
    accountRows: readonly UsageAccountDayRow[],
    holderByReg: ReadonlyMap<string, string>,
    appByDay: ReadonlyMap<string, string>,
    facts: ReadonlyMap<string, AccountFacts>,
  ): Map<string, WireAccount[]> {
    const grouped = new Map<string, WireAccount[]>();
    for (const row of accountRows) {
      const k = dayKey(row.registrationId, row.tool, row.date);
      const email = row.emailConflicted ? null : row.email;
      const appId = appByDay.get(k);
      const holderId = holderByReg.get(row.registrationId) ?? '';
      const rowFacts = appId && email !== null ? (facts.get(`${appId}|${email}`) ?? EMPTY_FACTS) : EMPTY_FACTS;
      const { group } = accountGroupOf({ email, date: row.date, holderEmployeeId: holderId, facts: rowFacts });
      const entry: WireAccount = { group, email, responses: row.responses, totalTokens: row.totalTokens };
      const list = grouped.get(k);
      if (list) list.push(entry);
      else grouped.set(k, [entry]);
    }

    return grouped;
  }
}
