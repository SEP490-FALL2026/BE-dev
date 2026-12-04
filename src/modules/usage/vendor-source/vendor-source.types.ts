import type { RowMeaning } from '../public/usage-evidence.types';

export type { RowMeaning } from '../public/usage-evidence.types';

export const IDENTIFIER_TYPES = ['EMAIL', 'USERNAME', 'ACCOUNT_ID'] as const;
export type UsageIdentifierType = (typeof IDENTIFIER_TYPES)[number];

export const REPORT_SHAPES = ['AGGREGATE', 'EVENT'] as const;
export type UsageReportShape = (typeof REPORT_SHAPES)[number];

export const EVENT_CLASS_MAPPINGS = ['VALUE', 'PASSIVE', 'AUTH_ONLY', 'IGNORED'] as const;
export type EventClassMapping = (typeof EVENT_CLASS_MAPPINGS)[number];

export type DefinitionStrictness = 'STRICT' | 'LOOSE';
export type EvidenceDirection = 'POSITIVE_ONLY' | 'POSITIVE_AND_NEGATIVE';

export const ROW_MEANINGS = [
  'EVENT_LOG',
  'LAST_ACTIVITY',
  'ACTIVE_DATES',
  'ACTIVE_IN_WINDOW',
  'MEMBER_LIST',
] as const satisfies readonly RowMeaning[];

/**
 * How the columns of a vendor CSV report (and the fields of a JSON one) are read: the name of the column of each thing the import needs.
 * `AGGREGATE` reads the days the person was active (`activeDates`) or the last one (`lastActivityDate`); `EVENT` reads one event on each
 * line (`date`, `eventType`) and sorts it by `eventClasses`.
 */
export interface SourceTemplate {
  columns: {
    identifier: string;
    activeDates?: string;
    lastActivityDate?: string;
    date?: string;
    eventType?: string;
    activityAmount?: string;
  };
  eventClasses: Record<string, EventClassMapping>;
  /** A reported amount must exceed this threshold to count as activity. Defaults to zero. */
  activityThreshold?: number;
  /** How a date with slashes is read (`FR-4.2`); absent: dates are `YYYY-MM-DD`, with or without a time. */
  dateFormat?: DateFormat;
}

/** The orders a date of a report may be written in. */
export const DATE_FORMATS = ['YYYY-MM-DD', 'DD/MM/YYYY', 'MM/DD/YYYY'] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

/** What the vendor can tell (`FR-4.4`): the matrix of capabilities the IT Admin declares. */
export interface SourceCapabilities {
  memberList: boolean;
  lastActivity: boolean;
  eventDetail: boolean;
  maxHistoryDays: number | null;
}

export type DetectableGroup = 'G1' | 'G2' | 'G3' | 'G4';

/** The groups a source can detect are `G1` to `G4`: an answer never lists more. */
export const MAX_DETECTABLE_GROUPS = 4;

export interface SourceRecord {
  id: string;
  organizationId: string;
  applicationId: string;
  name: string;
  identifierType: UsageIdentifierType;
  reportShape: UsageReportShape;
  template: SourceTemplate;
  timeZone: string;
  activityDefinition: string;
  definitionStrictness: DefinitionStrictness;
  evidenceDirection: EvidenceDirection;
  capabilities: SourceCapabilities;
  retiredAt: Date | null;
  createdByAppUserId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewSource {
  organizationId: string;
  applicationId: string;
  name: string;
  identifierType: UsageIdentifierType;
  reportShape: UsageReportShape;
  template: SourceTemplate;
  timeZone: string;
  activityDefinition: string;
  definitionStrictness: DefinitionStrictness;
  evidenceDirection: EvidenceDirection;
  capabilities: SourceCapabilities;
  createdByAppUserId: string;
}

export interface SourceView extends SourceRecord {
  applicationName: string;
  rowMeaning: RowMeaning;
  detectableGroups: DetectableGroup[];
  limitation: string | null;
  canConcludeAbsence: boolean;
}

/** Whether a source still reads reports (`ACTIVE`) or was retired (`RETIRED`). */
export type SourceStatus = 'ACTIVE' | 'RETIRED';

/** A source as a contract shows it (`US-04-13` AC-15): what it is called, of which application and its status; nothing of how it reads a report. */
export interface ContractSourceView {
  id: string;
  name: string;
  applicationId: string;
  applicationName: string;
  status: SourceStatus;
}
