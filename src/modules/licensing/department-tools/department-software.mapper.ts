import type { SoftwareEntryWire, SoftwareProposalWire } from './department-software.dto';
import type { SoftwareEntry, SoftwareProposal } from './department-software.types';

/** What the catalog and the organization call the things a place and a proposal name: only the words, never a price or a subscription. */
export interface SoftwareNames {
  applications: ReadonlyMap<string, { name: string; logoUrl: string | null }>;
  plans: ReadonlyMap<string, string>;
  people: ReadonlyMap<string, { employeeCode: string; fullName: string }>;
  departments: ReadonlyMap<string, { code: string; name: string }>;
}

/** A foreign key guarantees the names exist; one that does not is a fault of the data, not an answer. */
function named<T>(map: ReadonlyMap<string, T>, id: string, what: string): T {
  const found = map.get(id);
  if (found === undefined) throw new Error(`The ${what} ${id} of the software list is not known.`);

  return found;
}

export function toEntryWire(entry: SoftwareEntry, names: SoftwareNames): SoftwareEntryWire {
  return {
    entryId: entry.id,
    applicationId: entry.applicationId,
    applicationName: named(names.applications, entry.applicationId, 'application').name,
    applicationLogoUrl: named(names.applications, entry.applicationId, 'application').logoUrl,
    planId: entry.planId,
    planName: entry.planId === null ? null : named(names.plans, entry.planId, 'plan'),
    note: entry.note,
    addedAt: entry.addedAt.toISOString(),
  };
}

export function toProposalWire(proposal: SoftwareProposal, names: SoftwareNames): SoftwareProposalWire {
  const department = named(names.departments, proposal.departmentId, 'department');
  const proposer = named(names.people, proposal.proposedByEmployeeId, 'employee');
  const app = proposal.applicationId === null ? null : named(names.applications, proposal.applicationId, 'application');

  return {
    proposalId: proposal.id,
    kind: proposal.kind,
    department: { id: proposal.departmentId, code: department.code, name: department.name },
    applicationId: proposal.applicationId,
    applicationName: app?.name ?? null,
    applicationLogoUrl: app?.logoUrl ?? null,
    planId: proposal.planId,
    planName: proposal.planId === null ? null : named(names.plans, proposal.planId, 'plan'),
    reason: proposal.reason,
    intake: proposal.intake
      ? {
          softwareName: proposal.intake.softwareName,
          homepageUrl: proposal.intake.homepageUrl,
          vendorName: proposal.intake.vendorName,
          purpose: proposal.intake.purpose,
          expectedUsers: proposal.intake.expectedUsers,
          dataClass: proposal.intake.dataClass,
          needsSso: proposal.intake.needsSso,
          integrationNote: proposal.intake.integrationNote,
          alternativesConsidered: proposal.intake.alternativesConsidered,
          internalSoftware: proposal.intake.internalSoftware,
          expectedPlanNote: proposal.intake.expectedPlanNote,
          referenceUrl: proposal.intake.referenceUrl,
        }
      : null,
    review: proposal.review ? { ...proposal.review } : null,
    state: proposal.state,
    proposedBy: {
      employeeId: proposal.proposedByEmployeeId,
      employeeCode: proposer.employeeCode,
      fullName: proposer.fullName,
    },
    proposedAt: proposal.proposedAt.toISOString(),
    decidedAt: proposal.decidedAt?.toISOString() ?? null,
    decisionReason: proposal.decisionReason,
  };
}
