import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../../catalog/public/catalog.api';
import { LicensingUsageApi } from '../../../licensing/public/licensing-usage.api';
import { detectableGroups, rowMeaningOf } from '../../vendor-source/vendor-source.policy';
import type { SourceRecord } from '../../vendor-source/vendor-source.types';
import { judgeRoster } from '../confirmation/vendor-import-confirmation.policy';
import { VendorImportMatchService, type RowJudgement } from '../match/vendor-import-match.service';
import type { ParsedReport } from '../parse/vendor-import-parse.types';
import { UsageImportFileError } from '../vendor-import.errors';
import { VendorImportRepo } from '../vendor-import.repo';
import type { ReportRow, StoredImportSummary, StoredRow } from '../vendor-import.types';
import { ImportWorkspaceService } from '../workspace/import-workspace.service';

const toStored = (row: ReportRow, judgement: RowJudgement): StoredRow => ({
  lineNumber: row.lineNumber,
  identifierRaw: row.identifierRaw,
  identifierNormalized: row.identifierNormalized,
  cells: { days: row.days },
  outcome: row.errors.length > 0 ? 'INVALID' : judgement.outcome,
  employeeId: judgement.employeeId,
  matchMethod: judgement.method,
  errors: row.errors,
});

/** Whether a row was judged the same when the preview is made again: the same outcome, the same person, the same way. */
export function sameJudgement(
  before: Pick<StoredRow, 'outcome' | 'employeeId' | 'matchMethod'>,
  after: Pick<StoredRow, 'outcome' | 'employeeId' | 'matchMethod'>,
): boolean {
  return (
    before.outcome === after.outcome &&
    before.employeeId === after.employeeId &&
    before.matchMethod === after.matchMethod
  );
}

/**
 * The preview of a report (`US-08-02` AC-1): every row judged against the people and the seats as they are, and what the report says as a
 * whole. Nothing is written. The confirmation makes the same judgement again under its locks and refuses when any row would now be judged
 * differently.
 */
@Injectable()
export class VendorImportPreviewService {
  constructor(
    private readonly matches: VendorImportMatchService,
    private readonly licensingUsage: LicensingUsageApi,
    private readonly repo: VendorImportRepo,
    private readonly catalog: CatalogApi,
    private readonly workspaces: ImportWorkspaceService,
  ) {}

  async chooseWorkspace(applicationId: string, given: string | undefined, today: BusinessDate) {
    const { decision, serving } = await this.workspaces.decide(applicationId, given, today);
    if (!decision.ok) throw new UsageImportFileError(decision.problem);
    return { workspaceId: decision.workspaceId, serving };
  }

  async requireRoster(
    input: {
      source: SourceRecord;
      rosterImportId: string | null;
      coverageTo: BusinessDate;
      workspaceId: string | null;
      serving: readonly { id: string }[];
    },
    tx?: DbTx,
  ): Promise<void> {
    const { source, rosterImportId, coverageTo } = input;
    const { reportShape, template, capabilities, evidenceDirection, applicationId } = source;
    const sourceNeedsRoster =
      rowMeaningOf(reportShape, template, capabilities) === 'ACTIVE_IN_WINDOW' &&
      evidenceDirection === 'POSITIVE_AND_NEGATIVE';
    const roster = sourceNeedsRoster && rosterImportId ? await this.repo.rosterCandidate(rosterImportId, tx) : null;
    const problem = judgeRoster({
      sourceNeedsRoster,
      rosterImportIdGiven: rosterImportId !== null,
      roster,
      applicationId,
      coverageTo,
      workspaceId: input.workspaceId,
      serving: input.serving,
    });
    if (problem) throw new UsageImportFileError(problem.code, problem.reason ? { reason: problem.reason } : {});
  }

  /** The rows of a report as they will be kept, with the summary. */
  async preview(
    input: { source: SourceRecord; parsed: ParsedReport; today: BusinessDate; trackingNoticeRequired: boolean },
    tx?: DbTx,
  ): Promise<{ rows: StoredRow[]; summary: StoredImportSummary }> {
    const { source, parsed } = input;
    const emergency = await this.emergencySet(source.applicationId, tx);
    const judgements = await this.matches.judge(
      { applicationId: source.applicationId, identifierType: source.identifierType },
      parsed.rows.map((row) => ({
        identifierNormalized: row.identifierNormalized,
        notAPerson: row.notAPerson || emergency.has(row.identifierNormalized.trim().toLowerCase()),
        invalid: row.errors.length > 0,
      })),
      tx,
    );
    const rows = parsed.rows.map((row, index) => toStored(row, judgements[index]));

    return {
      rows,
      summary: await this.summarize({ ...input, rows }, tx),
    };
  }

  /** The judgement of rows already kept, made now: what the confirmation compares with what the preview said. */
  async rejudge(
    source: SourceRecord,
    stored: readonly StoredRow[],
    tx?: DbTx,
  ): Promise<Array<StoredRow & { candidates: string[] }>> {
    const emergency = await this.emergencySet(source.applicationId, tx);
    const judgements = await this.matches.judge(
      { applicationId: source.applicationId, identifierType: source.identifierType },
      stored.map((row) => ({
        identifierNormalized: row.identifierNormalized,
        notAPerson: row.outcome === 'NOT_A_PERSON' || emergency.has(row.identifierNormalized.trim().toLowerCase()),
        invalid: row.outcome === 'INVALID',
      })),
      tx,
    );

    return stored.map((row, index) => ({
      ...row,
      outcome: judgements[index].outcome,
      employeeId: judgements[index].employeeId,
      matchMethod: judgements[index].method,
      candidates: judgements[index].candidates,
    }));
  }

  private async emergencySet(applicationId: string, tx?: DbTx): Promise<Set<string>> {
    const identities = await this.catalog.getEmergencyAccountIdentitiesOfApplication(applicationId, tx);

    return new Set(identities.map((id) => id.trim().toLowerCase()));
  }

  private async summarize(
    input: {
      source: SourceRecord;
      parsed: ParsedReport;
      today: BusinessDate;
      trackingNoticeRequired: boolean;
      rows: StoredRow[];
    },
    tx?: DbTx,
  ): Promise<StoredImportSummary> {
    const { source, parsed, rows } = input;
    const rowMeaning = rowMeaningOf(source.reportShape, source.template, source.capabilities);
    const count = (outcome: StoredRow['outcome']) => rows.filter((row) => row.outcome === outcome).length;
    const byCode: Record<string, number> = {};
    for (const row of rows) for (const error of row.errors) byCode[error.code] = (byCode[error.code] ?? 0) + 1;
    const matchedPeople = [
      ...new Set(rows.flatMap((row) => (row.outcome === 'MATCHED' && row.employeeId ? [row.employeeId] : []))),
    ];
    const seats =
      matchedPeople.length === 0
        ? []
        : await this.licensingUsage.listAssignmentIntervals(
            {
              applicationId: source.applicationId,
              employeeIds: matchedPeople,
              from: parsed.window.from,
              to: parsed.window.to,
            },
            tx,
          );

    return {
      window: parsed.window,
      totalRows: rows.length,
      matched: count('MATCHED'),
      unmatched: count('UNMATCHED'),
      ambiguous: count('AMBIGUOUS'),
      notAPerson: count('NOT_A_PERSON'),
      invalid: count('INVALID'),
      byCode,
      distinctIdentifiers: new Set(
        rows.filter((row) => row.outcome !== 'INVALID').map((row) => row.identifierNormalized),
      ).size,
      affectedSeats: new Set(seats.map((seat) => seat.chainRootId)).size,
      rowMeaning,
      detectableGroups: detectableGroups(source.capabilities, source.evidenceDirection, rowMeaning),
      activityDefinition: source.activityDefinition,
      warnings: parsed.warnings,
      unmappedEventTypes: parsed.unmappedEventTypes,
      trackingNoticeRequired: input.trackingNoticeRequired,
      recordedOn: input.today,
    };
  }
}
