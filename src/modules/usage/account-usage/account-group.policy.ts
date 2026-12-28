import type { BusinessDate } from '../../../core/business-date';
import type { AccountOwner } from '../../licensing/public/licensing-usage.types';

export type AccountGroup = 'OWN' | 'COLLEAGUE' | 'OTHER' | 'UNKNOWN';

export interface AccountFacts {
  /** Personal and machine rights of this application, with their days. */
  owners: readonly AccountOwner[];
  /** The mapping in force of this email at this application (identifier type EMAIL), whatever its method. */
  mappedEmployeeId: string | null;
  /** The IT Admin ended a mapping of this email at this application: the work email no longer ties it (`FR-4.6`). */
  mappingEnded: boolean;
  /** The person whose work email it is, whoever they are. */
  workEmailEmployeeId: string | null;
  onCompanyDomain: boolean;
}

export interface AccountGroupInput {
  /** Normalized; null when unknown or conflicted. */
  email: string | null;
  date: BusinessDate;
  holderEmployeeId: string;
  facts: AccountFacts;
}

export interface AccountGroupResult {
  group: AccountGroup;
  creditedEmployeeIds: readonly string[];
}

const isEffectiveOn = (owner: AccountOwner, date: BusinessDate): boolean =>
  owner.from <= date && (owner.until === null || date < owner.until);

const groupForPerson = (employeeId: string, holderEmployeeId: string): AccountGroupResult => ({
  group: employeeId === holderEmployeeId ? 'OWN' : 'COLLEAGUE',
  creditedEmployeeIds: [employeeId],
});

const activeRightsOn = (
  owners: readonly AccountOwner[],
  date: BusinessDate,
): { personalOwners: string[]; hasMachineRight: boolean } => {
  const personalOwners: string[] = [];
  let hasMachineRight = false;
  for (const owner of owners) {
    if (!isEffectiveOn(owner, date)) continue;
    if (owner.isMachineAccount) hasMachineRight = true;
    else if (!personalOwners.includes(owner.employeeId)) personalOwners.push(owner.employeeId);
  }

  return { personalOwners, hasMachineRight };
};

/**
 * Classifies one account breakdown row on a device held by `holderEmployeeId` on `date` (`SPEC-DOT-5 §1(2)`).
 * Single source of truth shared by device usage GET, MF-5 usage evidence, and collector negation events.
 */
export function accountGroupOf(input: AccountGroupInput): AccountGroupResult {
  const { email, date, holderEmployeeId, facts } = input;
  if (email === null) return { group: 'UNKNOWN', creditedEmployeeIds: [holderEmployeeId] };

  const { personalOwners, hasMachineRight } = activeRightsOn(facts.owners, date);
  if (personalOwners.includes(holderEmployeeId)) return { group: 'OWN', creditedEmployeeIds: [holderEmployeeId] };
  if (personalOwners.length > 0) return { group: 'COLLEAGUE', creditedEmployeeIds: personalOwners };
  if (hasMachineRight) return { group: 'COLLEAGUE', creditedEmployeeIds: [] };
  if (facts.mappedEmployeeId !== null) return groupForPerson(facts.mappedEmployeeId, holderEmployeeId);
  if (facts.workEmailEmployeeId !== null && !facts.mappingEnded) {
    return groupForPerson(facts.workEmailEmployeeId, holderEmployeeId);
  }
  if (facts.onCompanyDomain) return { group: 'UNKNOWN', creditedEmployeeIds: [holderEmployeeId] };

  return { group: 'OTHER', creditedEmployeeIds: [] };
}
