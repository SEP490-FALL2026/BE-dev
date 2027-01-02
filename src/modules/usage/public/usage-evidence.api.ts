import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { AiUsageQueryService } from '../ai-usage/ai-usage-query.service';
import { UsageEvidenceService } from '../usage-evidence/usage-evidence.service';
import { UsageEmployeeViewService } from '../usage-overview/usage-employee-view.service';
import type {
  ApplicationUsageEvidence,
  EvidenceMatchMethod,
  EvidenceRequest,
  PersonalUsageDay,
  PersonalVendorUsage,
} from './usage-evidence.types';

/**
 * The one door to the usage of an application for the rules of wasted seats (`G3`, `G4`; `FR-4.12`, `FR-4.14a`): what vendors reported and what
 * the collectors sent, as days tied to people when read, with how old each source is and whether its silence can mean not used. Reads only.
 * Only days and the metadata of a source come out: never the volume of use, a token or an event (`QĐ-101i`).
 */
@Injectable()
export class UsageEvidenceApi {
  constructor(
    private readonly evidence: UsageEvidenceService,
    private readonly aiUsage: AiUsageQueryService,
    private readonly employeeUsage: UsageEmployeeViewService,
  ) {}

  /**
   * The vendor sources with a confirmed report and the collector, each with what it says of the people asked: the days of activity no later
   * report took over, whether the person appears at all (a login alone is not activity), the weakest way an identifier was tied to them and
   * the day a tie changed; and the identifiers of the application nobody is tied to, which conclude nothing. A source older than its kind
   * allows is `stale`, but the activity it shows is still returned (a positive fact does not expire).
   */
  evidenceFor(request: EvidenceRequest, tx?: DbTx): Promise<ApplicationUsageEvidence> {
    return this.evidence.evidenceFor(request, tx);
  }

  /** Weakest active mapping method (`ended_at IS NULL`) per employee for `applicationId` (`VD-N1t`). */
  activeMappingMethods(
    applicationId: string,
    employeeIds: readonly string[],
    tx?: DbTx,
  ): Promise<Map<string, EvidenceMatchMethod>> {
    return this.evidence.activeMappingMethods(applicationId, employeeIds, tx);
  }

  /** How many findings of activity with no seat to cover the day are open (`FR-4.8`): the count the IT Admin dashboard shows. */
  openFindingCount(tx?: DbTx): Promise<number> {
    return this.evidence.openFindingCount(tx);
  }

  /** Collected AI usage days (and per-account breakdown) for personal-data export. */
  collectedDaysOf(employeeId: string, tx?: DbTx): Promise<PersonalUsageDay[]> {
    return this.aiUsage.collectedDaysOf(employeeId, tx);
  }

  /** Vendor-reported usage within the 6-month retention window for personal-data export (N17). */
  vendorUsageOf(employeeId: string, today: BusinessDate, tx?: DbTx): Promise<PersonalVendorUsage[]> {
    return this.employeeUsage.personalVendorUsage(employeeId, today, tx);
  }
}
