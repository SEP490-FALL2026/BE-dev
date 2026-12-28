import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { InvalidEmailError, normalizeEmail } from '../../../core/email';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { isCompanyAccount, normalizeAccountIdentifier } from '../../licensing/public/account-identifier.policy';
import { LicensingUsageApi } from '../../licensing/public/licensing-usage.api';
import type { AccountOwner } from '../../licensing/public/licensing-usage.types';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { IdentityRepo } from '../identity/identity.repo';
import type { AccountFacts } from './account-group.policy';

const IDENTIFIERS_PER_STATEMENT = 10_000;

const slicesOf = (items: readonly string[]): string[][] => {
  const result: string[][] = [];
  for (let i = 0; i < items.length; i += IDENTIFIERS_PER_STATEMENT) {
    result.push(items.slice(i, i + IDENTIFIERS_PER_STATEMENT));
  }

  return result;
};

const factKey = (applicationId: string, email: string): string => `${applicationId}|${email}`;

const safeNormalizeWorkEmail = (raw: string | null | undefined): string | null => {
  if (!raw) return null;
  try {
    return normalizeEmail(raw);
  } catch (err) {
    if (err instanceof InvalidEmailError) return null;
    throw err;
  }
};

/**
 * Loads the ownership, identity-mapping, work-email, and company-domain facts needed by `accountGroupOf`.
 * Contains no classification rules of its own.
 */
@Injectable()
export class AccountOwnershipService {
  constructor(
    private readonly licensingUsage: LicensingUsageApi,
    private readonly identity: IdentityRepo,
    private readonly organizationReads: OrganizationReadApi,
  ) {}

  async factsOf(
    keys: readonly { applicationId: string; email: string }[],
    span: { from: BusinessDate; to: BusinessDate },
    tx?: DbTx,
  ): Promise<Map<string, AccountFacts>> {
    const result = new Map<string, AccountFacts>();
    if (keys.length === 0) return result;

    const emailsByApp = new Map<string, Set<string>>();
    const allEmails = new Set<string>();
    for (const key of keys) {
      const email = normalizeAccountIdentifier(key.email);
      let set = emailsByApp.get(key.applicationId);
      if (!set) {
        set = new Set<string>();
        emailsByApp.set(key.applicationId, set);
      }
      set.add(email);
      allEmails.add(email);
    }

    const appIds = [...emailsByApp.keys()];
    const uniqueEmails = [...allEmails];
    const ownersByKey = await this.loadOwnersByKey(appIds, uniqueEmails, span, tx);
    const workEmailOwner = await this.loadWorkEmailOwners(uniqueEmails, tx);
    const companyDomains = await this.organizationReads.getCompanyEmailDomains(tx);

    for (const [applicationId, emailSet] of emailsByApp) {
      const appEmails = [...emailSet];
      const mappings = await this.identity.mappingsInForce(applicationId, 'EMAIL', appEmails, tx);
      const ended = await this.identity.identifiersWithEndedMapping(applicationId, 'EMAIL', appEmails, tx);
      for (const email of appEmails) {
        const k = factKey(applicationId, email);
        result.set(k, {
          owners: ownersByKey.get(k) ?? [],
          mappedEmployeeId: mappings.get(email)?.employeeId ?? null,
          mappingEnded: ended.has(email),
          workEmailEmployeeId: workEmailOwner.get(email) ?? null,
          onCompanyDomain: isCompanyAccount(email, companyDomains),
        });
      }
    }

    return result;
  }

  async emailsOf(
    employeeIds: readonly string[],
    applicationId: string,
    span: { from: BusinessDate; to: BusinessDate },
    tx?: DbTx,
  ): Promise<Map<string, readonly string[]>> {
    const uniqueIds = [...new Set(employeeIds)];
    const bucket = new Map<string, Set<string>>(uniqueIds.map((id) => [id, new Set<string>()]));
    if (uniqueIds.length === 0) return new Map();

    const add = (employeeId: string, email: string | null) => {
      if (!email) return;
      bucket.get(employeeId)?.add(email);
    };

    const owners = await this.licensingUsage.listAccountOwners(
      { applicationIds: [applicationId], from: span.from, to: span.to, by: { employeeIds: uniqueIds } },
      tx,
    );
    for (const owner of owners) {
      if (!owner.isMachineAccount) add(owner.employeeId, normalizeAccountIdentifier(owner.normalizedIdentifier));
    }

    const mapped = await this.identity.emailMappingsOf(uniqueIds, applicationId, tx);
    for (const row of mapped) add(row.employeeId, normalizeAccountIdentifier(row.normalizedIdentifier));

    const people = await this.organizationReads.getEmployees(uniqueIds, tx);
    for (const person of people) add(person.id, safeNormalizeWorkEmail(person.workEmail));

    const out = new Map<string, readonly string[]>();
    for (const [id, emails] of bucket) out.set(id, [...emails]);

    return out;
  }

  private async loadOwnersByKey(
    applicationIds: readonly string[],
    uniqueEmails: readonly string[],
    span: { from: BusinessDate; to: BusinessDate },
    tx?: DbTx,
  ): Promise<Map<string, AccountOwner[]>> {
    const byKey = new Map<string, AccountOwner[]>();
    for (const slice of slicesOf(uniqueEmails)) {
      const rows = await this.licensingUsage.listAccountOwners(
        { applicationIds, from: span.from, to: span.to, by: { normalizedIdentifiers: slice } },
        tx,
      );
      for (const row of rows) {
        const k = factKey(row.applicationId, normalizeAccountIdentifier(row.normalizedIdentifier));
        const list = byKey.get(k);
        if (list) list.push(row);
        else byKey.set(k, [row]);
      }
    }

    return byKey;
  }

  private async loadWorkEmailOwners(uniqueEmails: readonly string[], tx?: DbTx): Promise<Map<string, string>> {
    const byEmail = new Map<string, string>();
    for (const slice of slicesOf(uniqueEmails)) {
      const people = await this.organizationReads.getEmployeesByWorkEmails(slice, tx);
      for (const person of people) byEmail.set(person.normalizedWorkEmail, person.id);
    }

    return byEmail;
  }
}
