import { Injectable } from '@nestjs/common';
import { businessDateAt, type BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { UsageFactsRepo } from '../assignment/usage-facts.repo';
import { MySoftwareRepo } from '../my-software/my-software.repo';
import type {
  AccountIdentifierHolder,
  AccountOwner,
  AccountOwnerFilter,
  AssignmentInterval,
  AssignmentIntervalFilter,
  PersonalRight,
} from './licensing-usage.types';

/** The licensing facade for the usage of vendors (`FR-4.8`, `FR-4.9`): what the seats were, never what changes them. */
@Injectable()
export class LicensingUsageApi {
  constructor(
    private readonly facts: UsageFactsRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly catalog: CatalogApi,
    private readonly mySoftware: MySoftwareRepo,
  ) {}

  /**
   * The seats that held a day of `[from, to]` of an application (or the plans named), each with the day it could be used (`QĐ-77n`); the
   * links of a chain of renewals are separate intervals that share the `chainRootId` and the `usableOn` of the first link: a fixed number of
   * statements however many there are.
   */
  async listAssignmentIntervals(filter: AssignmentIntervalFilter, tx?: DbTx): Promise<AssignmentInterval[]> {
    const organization = await this.organizationReads.getOrganization(tx);
    const zone = organization?.timeZone ?? 'UTC';

    return this.facts.intervals(filter, (instant) => businessDateAt(instant, zone), tx);
  }

  /** The people who hold, or held, a seat of the application under these normalized account identifiers. */
  findHoldersByAccountIdentifiers(
    applicationId: string,
    normalizedIdentifiers: readonly string[],
    tx?: DbTx,
  ): Promise<AccountIdentifierHolder[]> {
    return this.facts.holdersOfAccounts(applicationId, normalizedIdentifiers, tx);
  }

  /** The people who hold a seat of the application on `asOf`, each once: who is told that its usage is tracked (`US-08-05`). */
  listCurrentHolders(applicationId: string, asOf: BusinessDate, tx?: DbTx): Promise<string[]> {
    return this.facts.currentHolders(applicationId, asOf, tx);
  }

  /** Personal and machine account owners active on at least one day of `[from, to]`, filtered by email or by employee (`SPEC-5B` §1.3, §5). */
  async listAccountOwners(filter: AccountOwnerFilter, tx?: DbTx): Promise<AccountOwner[]> {
    const targets = 'normalizedIdentifiers' in filter.by ? filter.by.normalizedIdentifiers : filter.by.employeeIds;
    if (filter.applicationIds.length === 0 || targets.length === 0 || filter.from > filter.to) {
      return [];
    }
    const planApplication = new Map<string, string>();
    for (const applicationId of new Set(filter.applicationIds)) {
      for (const plan of await this.catalog.getPlansOfApplication(applicationId, tx)) {
        planApplication.set(plan.id, applicationId);
      }
    }
    if (planApplication.size === 0) return [];

    return this.facts.accountOwners(planApplication, filter, tx);
  }

  /** Personal software rights of one employee for personal-data export. */
  async rightsOf(employeeId: string, tx?: DbTx): Promise<PersonalRight[]> {
    const today = await this.organizationReads.businessToday(new Date(), tx);
    const rows = await this.mySoftware.personalRightsOf(employeeId, today, tx);
    if (rows.length === 0) return [];
    const plans = await this.catalog.getPlanSummariesWithLogo([...new Set(rows.map((r) => r.planId))], tx);
    const byPlan = new Map(plans.map((p) => [p.planId, p]));

    return rows.map((row) => {
      const plan = byPlan.get(row.planId);
      return {
        applicationName: plan?.applicationName ?? '',
        planName: plan?.planName ?? '',
        status: row.status,
        validFrom: row.validFrom,
        validUntil: row.validUntil,
      };
    });
  }
}
