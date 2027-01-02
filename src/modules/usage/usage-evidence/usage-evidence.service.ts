import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { DevicesApi } from '../../devices/public/devices.api';
import { accountGroupOf, type AccountFacts } from '../account-usage/account-group.policy';
import { AccountOwnershipService } from '../account-usage/account-ownership.service';
import { ageDaysOf, isStale, vendorFreshnessOf } from '../public/evidence-freshness.policy';
import type {
  ApplicationUsageEvidence,
  EmployeeEvidence,
  EvidenceMatchMethod,
  EvidenceRequest,
  EvidenceSource,
  RowMeaning,
} from '../public/usage-evidence.types';
import { canConcludeAbsence, detectableGroupsOf, distinctSorted, weakestMethod } from './usage-evidence.policy';
import {
  UsageEvidenceRepo,
  type CollectorAccountRow,
  type CollectorDay,
  type VendorDay,
  type VendorSourceFacts,
} from './usage-evidence.repo';
import { ServingWorkspaceService } from './serving-workspace.service';

type RegistrationHolder = {
  registrationId: string;
  employeeId: string;
  validFrom: Date;
  validUntil: Date | null;
};

const dayOf = (date: Date): BusinessDate => date.toISOString().slice(0, 10);
const dayKey = (registrationId: string, tool: string, date: BusinessDate): string =>
  `${registrationId}|${tool}|${date}`;
const factKey = (applicationId: string, email: string): string => `${applicationId}|${email}`;
const EMPTY_FACTS: AccountFacts = {
  owners: [],
  mappedEmployeeId: null,
  mappingEnded: false,
  workEmailEmployeeId: null,
  onCompanyDomain: false,
};

const holderOn = (
  holdersByReg: ReadonlyMap<string, RegistrationHolder>,
  registrationId: string,
  date: BusinessDate,
): RegistrationHolder | null => {
  const holder = holdersByReg.get(registrationId);
  if (!holder) return null;
  if (date < dayOf(holder.validFrom)) return null;
  if (holder.validUntil !== null && date > dayOf(holder.validUntil)) return null;

  return holder;
};

/**
 * One answer to "what does the usage of this application say of these people on this day" for the rules of wasted seats (`G3`, `G4`): the
 * vendors and the collector through one door, in a fixed number of statements. Days only, tied to people when read; never a volume.
 */
@Injectable()
export class UsageEvidenceService {
  constructor(
    private readonly repo: UsageEvidenceRepo,
    private readonly devices: DevicesApi,
    private readonly ownership: AccountOwnershipService,
    private readonly workspaces: ServingWorkspaceService,
  ) {}

  async evidenceFor(request: EvidenceRequest, tx?: DbTx): Promise<ApplicationUsageEvidence> {
    const { applicationId, asOf } = request;
    const employeeIds = [...new Set(request.employeeIds)];
    // One statement at a time: the client of a transaction runs one query at a time.
    const sources = await this.repo.vendorSources(applicationId, asOf, tx);
    const days = await this.repo.vendorDays(applicationId, employeeIds, asOf, tx);
    const changes = await this.repo.mappingChanges(applicationId, employeeIds, tx);
    const mappingMethods = await this.repo.activeMappingMethods(applicationId, employeeIds, tx);
    const unmatched = await this.repo.unmatched(applicationId, tx);
    const serving = await this.workspaces.ofApplication(applicationId, asOf, tx);
    const evidence: EvidenceSource[] = sources.map((source) =>
      this.vendor(source, days, employeeIds, changes, mappingMethods, asOf),
    );
    const collector = await this.collector(applicationId, employeeIds, asOf, tx);
    if (collector) evidence.push(collector);

    return {
      applicationId,
      asOf,
      servingWorkspaceIds: serving.map(({ id }) => id),
      sources: evidence,
      unmatchedIdentities: unmatched.map((item) => ({
        status: item.status,
        lastActivityDate: item.lastActivityDate,
        candidateEmployeeIds: item.candidateEmployeeIds,
      })),
    };
  }

  /** How many findings of activity with no seat are open: the figure of the IT Admin dashboard (Q-84). */
  openFindingCount(tx?: DbTx): Promise<number> {
    return this.repo.countOpenFindings(tx);
  }

  private vendor(
    source: VendorSourceFacts,
    days: readonly VendorDay[],
    employeeIds: readonly string[],
    changes: ReadonlyMap<string, BusinessDate>,
    mappingMethods: ReadonlyMap<string, EvidenceMatchMethod>,
    asOf: BusinessDate,
  ): EvidenceSource {
    const mine = days.filter((day) => day.sourceId === source.id);

    return {
      kind: 'VENDOR',
      rowMeaning: source.rowMeaning,
      sourceId: source.id,
      name: source.name,
      windows: source.windows,
      ...vendorFreshnessOf(source.windows, asOf),
      strictness: source.strictness,
      activityDefinition: source.activityDefinition,
      canConcludeAbsence: canConcludeAbsence('VENDOR', source),
      detectableGroups: detectableGroupsOf(source),
      employees: employeeIds
        .map((employeeId) => this.employeeOfVendor(employeeId, mine, changes, mappingMethods, source.rowMeaning))
        .filter(
          (employee) => employee.appeared || employee.mappingChangedOn !== null || employee.weakestMethod !== null,
        ),
    };
  }

  private employeeOfVendor(
    employeeId: string,
    days: readonly VendorDay[],
    changes: ReadonlyMap<string, BusinessDate>,
    mappingMethods: ReadonlyMap<string, EvidenceMatchMethod>,
    rowMeaning: RowMeaning,
  ): EmployeeEvidence {
    const own = days.filter((day) => day.employeeId === employeeId);
    const mappedMethod = mappingMethods.get(employeeId);
    const authOnly = own
      .filter((day) => day.eventClass === 'AUTH_ONLY')
      .map((day) => day.date)
      .sort();

    return {
      employeeId,
      activeDates: distinctSorted(own.filter((day) => day.eventClass !== 'AUTH_ONLY').map((day) => day.date)),
      otherAccountDates: [],
      appeared: own.length > 0,
      lastAuthOnlyDate: rowMeaning !== 'MEMBER_LIST' && authOnly.length > 0 ? authOnly[authOnly.length - 1] : null,
      weakestMethod: weakestMethod([...own.map((day) => day.method), ...(mappedMethod ? [mappedMethod] : [])]),
      mappingChangedOn: changes.get(employeeId) ?? null,
    };
  }

  /**
   * The collector as a source: days credited to each person from their own devices (`OWN`/`UNKNOWN`) and from any
   * other device in the organization where their candidate email was credited, plus `OTHER`-only days on held devices.
   */
  private async collector(
    applicationId: string,
    employeeIds: readonly string[],
    asOf: BusinessDate,
    tx?: DbTx,
  ): Promise<EvidenceSource | null> {
    const coverage = await this.repo.collectorCoverage(applicationId, asOf, tx);
    if (!coverage) return null;
    const registrations = await this.repo.collectorRegistrations(applicationId, tx);
    const allHolders = await this.devices.registrationHolders(registrations, tx);
    const holdersByReg = new Map(allHolders.map((holder) => [holder.registrationId, holder]));
    const employeeSet = new Set(employeeIds);
    const heldRegIds = allHolders
      .filter((holder) => employeeSet.has(holder.employeeId))
      .map((holder) => holder.registrationId);

    const days = await this.repo.collectorDays(applicationId, heldRegIds, asOf, tx);
    const holderAccounts = await this.repo.collectorAccountsForDays(applicationId, heldRegIds, asOf, tx);
    const candidateEmails = await this.ownership.emailsOf(employeeIds, applicationId, coverage, tx);
    const allCandidateEmails = [...new Set([...candidateEmails.values()].flat())];
    const externalAccounts = await this.repo.collectorExternalAccountRows(applicationId, allCandidateEmails, asOf, tx);
    const factsMap = await this.loadAccountFacts(applicationId, holderAccounts, externalAccounts, coverage, tx);

    const activeByEmp = new Map<string, Set<BusinessDate>>(employeeIds.map((id) => [id, new Set()]));
    const otherByEmp = new Map<string, Set<BusinessDate>>(employeeIds.map((id) => [id, new Set()]));

    this.classifyHeldDays({
      applicationId,
      days,
      holderAccounts,
      holdersByReg,
      factsMap,
      employeeSet,
      activeByEmp,
      otherByEmp,
    });
    this.classifyExternalRows({
      applicationId,
      externalAccounts,
      holdersByReg,
      factsMap,
      employeeSet,
      activeByEmp,
    });

    const ageDays = ageDaysOf(coverage.to, asOf);

    return {
      kind: 'COLLECTOR',
      rowMeaning: null,
      sourceId: null,
      name: 'collector',
      coverage,
      windows: [{ ...coverage, workspaceId: null, coveredBeforeCutoffTo: null }],
      ageDays,
      stale: isStale('COLLECTOR', ageDays),
      strictness: null,
      activityDefinition: null,
      canConcludeAbsence: false,
      detectableGroups: ['G1', 'G2', 'G3', 'G4'],
      employees: this.buildCollectorEmployees(employeeIds, activeByEmp, otherByEmp),
    };
  }

  private async loadAccountFacts(
    applicationId: string,
    holderAccounts: readonly CollectorAccountRow[],
    externalAccounts: readonly CollectorAccountRow[],
    span: { from: BusinessDate; to: BusinessDate },
    tx?: DbTx,
  ): Promise<Map<string, AccountFacts>> {
    const emails = new Set<string>();
    for (const row of holderAccounts) if (row.email !== null) emails.add(row.email);
    for (const row of externalAccounts) if (row.email !== null) emails.add(row.email);
    if (emails.size === 0) return new Map();

    return this.ownership.factsOf(
      [...emails].map((email) => ({ applicationId, email })),
      span,
      tx,
    );
  }

  private classifyHeldDays(input: {
    applicationId: string;
    days: readonly CollectorDay[];
    holderAccounts: readonly CollectorAccountRow[];
    holdersByReg: ReadonlyMap<string, RegistrationHolder>;
    factsMap: ReadonlyMap<string, AccountFacts>;
    employeeSet: ReadonlySet<string>;
    activeByEmp: Map<string, Set<BusinessDate>>;
    otherByEmp: Map<string, Set<BusinessDate>>;
  }): void {
    const byDay = this.groupAccountsByDay(input.holderAccounts);
    for (const day of input.days) {
      if (day.responses <= 0) continue;
      const holder = holderOn(input.holdersByReg, day.registrationId, day.date);
      if (!holder || !input.employeeSet.has(holder.employeeId)) continue;
      const active = input.activeByEmp.get(holder.employeeId);
      const other = input.otherByEmp.get(holder.employeeId);
      if (day.responses - day.attributedResponses > 0) active?.add(day.date);
      this.classifyHeldDayRows(
        input.applicationId,
        day.date,
        holder.employeeId,
        byDay.get(dayKey(day.registrationId, day.tool, day.date)) ?? [],
        input.factsMap,
        active,
        other,
      );
    }
  }

  private groupAccountsByDay(rows: readonly CollectorAccountRow[]): Map<string, CollectorAccountRow[]> {
    const byDay = new Map<string, CollectorAccountRow[]>();
    for (const row of rows) {
      const k = dayKey(row.registrationId, row.tool, row.date);
      const list = byDay.get(k);
      if (list) list.push(row);
      else byDay.set(k, [row]);
    }

    return byDay;
  }

  private classifyHeldDayRows(
    applicationId: string,
    date: BusinessDate,
    holderEmployeeId: string,
    rows: readonly CollectorAccountRow[],
    factsMap: ReadonlyMap<string, AccountFacts>,
    active: Set<BusinessDate> | undefined,
    other: Set<BusinessDate> | undefined,
  ): void {
    for (const row of rows) {
      const facts = row.email === null ? EMPTY_FACTS : (factsMap.get(factKey(applicationId, row.email)) ?? EMPTY_FACTS);
      const { group } = accountGroupOf({ email: row.email, date, holderEmployeeId, facts });
      if (group === 'OWN' || group === 'UNKNOWN') active?.add(date);
      else if (group === 'OTHER') other?.add(date);
    }
  }

  private classifyExternalRows(input: {
    applicationId: string;
    externalAccounts: readonly CollectorAccountRow[];
    holdersByReg: ReadonlyMap<string, RegistrationHolder>;
    factsMap: ReadonlyMap<string, AccountFacts>;
    employeeSet: ReadonlySet<string>;
    activeByEmp: Map<string, Set<BusinessDate>>;
  }): void {
    for (const row of input.externalAccounts) {
      if (row.email === null || row.responses <= 0) continue;
      const holder = holderOn(input.holdersByReg, row.registrationId, row.date);
      if (!holder) continue;
      const facts = input.factsMap.get(factKey(input.applicationId, row.email)) ?? EMPTY_FACTS;
      const { creditedEmployeeIds } = accountGroupOf({
        email: row.email,
        date: row.date,
        holderEmployeeId: holder.employeeId,
        facts,
      });
      for (const creditedId of creditedEmployeeIds) {
        if (input.employeeSet.has(creditedId)) input.activeByEmp.get(creditedId)?.add(row.date);
      }
    }
  }

  private buildCollectorEmployees(
    employeeIds: readonly string[],
    activeByEmp: ReadonlyMap<string, ReadonlySet<BusinessDate>>,
    otherByEmp: ReadonlyMap<string, ReadonlySet<BusinessDate>>,
  ): EmployeeEvidence[] {
    const out: EmployeeEvidence[] = [];
    for (const employeeId of employeeIds) {
      const activeSet = activeByEmp.get(employeeId) ?? new Set<BusinessDate>();
      const otherSet = otherByEmp.get(employeeId) ?? new Set<BusinessDate>();
      const activeDates = [...activeSet].sort();
      const otherAccountDates = [...otherSet].filter((day) => !activeSet.has(day)).sort();
      const appeared = activeDates.length > 0;
      if (!appeared && otherAccountDates.length === 0) continue;
      out.push({
        employeeId,
        activeDates,
        otherAccountDates,
        appeared,
        lastAuthOnlyDate: null,
        weakestMethod: null,
        mappingChangedOn: null,
      });
    }

    return out;
  }
}
