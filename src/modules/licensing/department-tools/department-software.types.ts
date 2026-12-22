import type { DepartmentSoftwareItem } from './department-software.policy';

/** A place of the list of a department (`QĐ-110s`), as the table keeps it. */
export interface SoftwareEntry extends DepartmentSoftwareItem {
  id: string;
  organizationId: string;
  departmentId: string;
  note: string | null;
  addedAt: Date;
}

export type ProposalState = 'PENDING' | 'ACCEPTED' | 'REJECTED';
export type ProposalKind = 'CATALOG' | 'NEW_APPLICATION';
export type ProposalDataClass = 'NONE' | 'INTERNAL' | 'PERSONAL' | 'SENSITIVE';
export type ProposalControlLevel = 'FULL' | 'PARTIAL' | 'UNCONTROLLABLE';
export type ProposalSecurityEvidence = 'SOC2' | 'ISO27001' | 'OTHER' | 'NONE';

export interface NewApplicationIntake {
  softwareName: string;
  normalizedSoftwareName: string;
  homepageUrl: string;
  vendorName: string;
  purpose: string;
  expectedUsers: number;
  dataClass: ProposalDataClass;
  needsSso: boolean;
  integrationNote: string | null;
  alternativesConsidered: string;
  internalSoftware: boolean;
  expectedPlanNote: string | null;
  referenceUrl: string | null;
}

export interface NewApplicationReview {
  adminConsole: boolean;
  sso: boolean;
  memberExport: boolean;
  controlLevel: ProposalControlLevel;
  securityEvidence: ProposalSecurityEvidence;
  dataLocation: string;
  securityOpinion: string | null;
}

/** The proposal of the head of a department to add a place or propose a new application (`QĐ-110t`, R2), as the table keeps it. */
export interface SoftwareProposal {
  id: string;
  organizationId: string;
  departmentId: string;
  kind: ProposalKind;
  applicationId: string | null;
  planId: string | null;
  reason: string;
  intake: NewApplicationIntake | null;
  review: NewApplicationReview | null;
  state: ProposalState;
  proposedByEmployeeId: string;
  proposedAt: Date;
  decidedAt: Date | null;
  decisionReason: string | null;
}

/** A place to add to the list, with the note that goes with it. */
export interface SoftwareEntryDraft extends DepartmentSoftwareItem {
  note: string | null;
}

/** What the caller of a list of proposals asks for: the departments in scope (null = all of them), one department, one state. */
export interface ProposalFilter {
  departmentIds: readonly string[] | null;
  departmentId?: string;
  state?: ProposalState;
}
