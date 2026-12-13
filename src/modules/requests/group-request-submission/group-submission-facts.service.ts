import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import {
  checkTermMonths,
  monthsUntilYearEnd,
  termRunWithFlagOf,
  type TermRefusal,
  type TermRun,
} from '../../../core/term-limit';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { RequestPartyEligibilityApi } from '../../identity-access/public/request-party-eligibility.api';
import { RequestPartyIneligibleError } from '../../identity-access/public/request-party.errors';
import { LicensingApi } from '../../licensing/public/licensing.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { EmployeeNotStartedError } from '../../organization/public/organization.errors';
import { AccessRequestRepo } from '../access-request/access-request.repo';
import type { PricingRecord } from '../access-request/access-request.types';
import { RequestFactsService, type Assessment, type RequestSettings } from '../access-request/request-facts.service';
import type { LimitVerdict } from '../request-limits/request-limits.policy';
import { RequestLimitsService, type LimitSettings } from '../request-limits/request-limits.service';
import { PlanSwitchFactsService } from '../plan-switch/plan-switch-facts.service';
import {
  checkGroupPlan,
  checkLineCount,
  checkLines,
  type LineCountRefusals,
  type LineFacts,
  type PlanRefusal,
  type RefusedLine,
} from '../group-request/group-request.policy';

/**
 * What a request that is fine for the plan can still refuse a person for: they have a term and the group gives no months, or none for a right
 * with no end, or their contract ended before the term begins.
 */
const personTermRefusal = (refusal: TermRefusal | null): LineFacts['termRefusal'] =>
  refusal === 'TERM_REQUIRED' || refusal === 'TERM_LONG_TERM_NOT_ALLOWED' || refusal === 'TERM_CONTRACT_ENDED'
    ? refusal
    : null;

export interface GroupLineInput {
  employeeId: string;
}

export interface GroupSubmissionInput {
  senderEmployeeId: string;
  planId: string;
  /** The time of use of every person named, in months; null for no end, undefined when the form says nothing (`QĐ-111i`). */
  termMonths: number | null | undefined;
  lines: readonly GroupLineInput[];
  now: Date;
  settings: RequestSettings;
  /** GH-2 as read before the transaction opened. */
  limitSettings: LimitSettings;
  /** Sending locks the department of the sender and the people named against change until commit; checking locks nothing. */
  lockPeople: boolean;
}

/** Everything a request for a group is judged by on the day it is sent, read once: the check and the sending are the same read. */
export interface GroupJudgement {
  today: BusinessDate;
  /** The plan, the department of the sender and who the routing table gives the need step to, as for a request of one person. */
  assessed: Assessment;
  senderIsHead: boolean;
  /** Who heads the department of the sender on the day, whether or not they can still act. */
  headEmployeeId: string | null;
  planRefusal: PlanRefusal | null;
  count: LineCountRefusals;
  refused: RefusedLine[];
  /** The people named, each once, in the order they were named. */
  lines: GroupLineInput[];
  /** What the request costs for the people named, each priced for their own end: a person with a term is cut at the end of the contract (R-38). */
  pricing: PricingRecord;
  /** What is wrong with the time of use for the request as a whole (the kind of plan); the person who has a term is judged on their line. */
  termRefusal: TermRefusal | null;
  /** The time of use that is kept on the request: the months, or null for K4. */
  termMonths: number | null;
  termUntilYearEnd: boolean;
  /** The run the time of use has for each person named, from today (R-38, R-39). */
  runs: Map<string, TermRun>;
  /** GH-1/GH-2 of each person named (`BR-MF1-01`, `QĐ-106g`). */
  limits: Map<string, LimitVerdict>;
}

/**
 * Reads what a request for a group is judged by (`US-05-17` AC-2, AC-8, AC-12 to AC-15): the plan and the department of the
 * sender as for a request of one person, then each person named: where they are, whether they work here, their email and end day,
 * whether they hold the plan or have a request for it open. It writes nothing
 * and decides nothing: `POST /group-requests/check` shows it, and the sending refuses or records.
 */
@Injectable()
export class GroupSubmissionFactsService {
  constructor(
    private readonly organizationReads: OrganizationReadApi,
    private readonly licensing: LicensingApi,
    private readonly assessment: RequestFactsService,
    private readonly requests: AccessRequestRepo,
    private readonly requestParties: RequestPartyEligibilityApi,
    private readonly limits: RequestLimitsService,
    private readonly planSwitch: PlanSwitchFactsService,
  ) {}

  /**
   * A sender who can never be a party of a Request (the spending approver) is refused with the answer of every route that sends one,
   * before any department is read (`D-S21`). Sending judges under the lock of the account, the check judges without one.
   * Throws RequestPartyIneligibleError.
   */
  async requireEligibleSender(tx: DbTx, senderEmployeeId: string, options: { lock: boolean }): Promise<void> {
    const parties = { requesterEmployeeId: senderEmployeeId, beneficiaryEmployeeIds: [senderEmployeeId] };
    if (options.lock) return this.requestParties.assertEligible(tx, parties);

    const block = await this.requestParties.blockOf(parties, tx);
    if (block !== null) throw new RequestPartyIneligibleError(block);
  }

  /** Throws AccessRequestNoDepartmentError, AccessRequestPlanNotFoundError and AccessRequestApplicationRetiredError. */
  async judge(tx: DbTx, input: GroupSubmissionInput): Promise<GroupJudgement> {
    const assessed = await this.assessment.assess(tx, {
      employeeId: input.senderEmployeeId,
      planId: input.planId,
      now: input.now,
      settings: input.settings,
      lockDepartment: input.lockPeople,
    });
    const { today, unit, target, routing } = assessed;
    // The kind of plan decides the time of use of the request; the sender's own employment is not what a group is judged by.
    const termRefusal = checkTermMonths({
      kind: target.provisioningType,
      referenceCommitmentMonths: target.referenceCommitmentMonths,
      termMonths: input.termMonths,
      fixedTermPerson: false,
    });
    const termUntilYearEnd = termRefusal === null && target.provisioningType !== 'K4' && input.termMonths === undefined;
    const termMonths =
      termRefusal !== null
        ? null
        : typeof input.termMonths === 'number'
          ? input.termMonths
          : termUntilYearEnd
            ? monthsUntilYearEnd(today)
            : null;
    const headEmployeeId = routing.departmentHeadEmployeeId;
    const senderIsHead = headEmployeeId === input.senderEmployeeId;
    if (senderIsHead && !assessed.policy.chain.includes('NEED'))
      assessed.policy = { ...assessed.policy, chain: ['NEED', ...assessed.policy.chain] };

    const planRefusal = checkGroupPlan(target);
    const requested = input.lines.map((line) => line.employeeId);
    const count = checkLineCount({ senderIsHead, requested });
    const lines = input.lines
      .filter((line, index) => requested.indexOf(line.employeeId) === index)
      .map((line) => ({ employeeId: line.employeeId }));
    const ids = lines.map((line) => line.employeeId);

    const people = await this.organizationReads.getEmployees(ids, tx);
    const units = await this.organizationReads.getOwningUnits(ids, today, tx);
    const withoutUnit = ids.filter((id) => !units.has(id));
    if (withoutUnit.length > 0) {
      const notStarted = await this.organizationReads.notStartedAmong(withoutUnit, today, tx);
      const firstNotStarted = withoutUnit.find((id) => notStarted.has(id));
      if (firstNotStarted) throw new EmployeeNotStartedError(firstNotStarted);
    }
    const open = await this.requests.openRequestHolders(tx, input.planId, ids);
    const known = new Map(people.map((person) => [person.id, person]));
    // The employees are locked first and their accounts after (employee, then account); checking locks nothing (`D-S21`).
    if (input.lockPeople) {
      for (const line of lines) {
        if (known.has(line.employeeId)) await this.organizationReads.lockEmployeeForShare(tx, line.employeeId);
      }
    }
    const party = await this.requestParties.ineligibleAmong(ids, tx, { lockForShare: input.lockPeople });
    const limits = await this.limits.judge(tx, {
      employeeIds: ids,
      planId: input.planId,
      now: input.now,
      settings: input.limitSettings,
    });
    const facts: LineFacts[] = [];
    for (const line of lines) {
      const verdict = limits.get(line.employeeId);
      const person = known.get(line.employeeId);
      const own = units.get(line.employeeId);
      facts.push({
        employeeId: line.employeeId,
        departmentId: person ? (own?.departmentId ?? null) : null,
        active: person?.status === 'ACTIVE',
        workEmail: person?.workEmail ?? null,
        employmentType: person?.employmentType ?? 'STAFF',
        hireDate: person?.hireDate ?? today,
        holdsAccess: person ? await this.holds(tx, line.employeeId, input.planId) : false,
        hasOpenRequest: open.has(line.employeeId) || verdict?.refusal === 'HAS_OPEN_REQUEST',
        holdsOtherPlan: person ? await this.holdsOtherPlan(tx, line.employeeId, input.planId, today) : false,
        openLimitReached: verdict?.refusal === 'OPEN_LIMIT_REACHED',
        isDepartmentHead: headEmployeeId !== null && line.employeeId === headEmployeeId,
        termRefusal: personTermRefusal(
          termRefusal === null
            ? checkTermMonths({
                kind: target.provisioningType,
                referenceCommitmentMonths: target.referenceCommitmentMonths,
                termMonths: input.termMonths,
                fixedTermPerson: (person?.employmentType ?? 'STAFF') !== 'STAFF',
                contractEndDate: person?.contractEndDate ?? null,
                termStart: today,
              })
            : null,
        ),
        spendingApprover: party.get(line.employeeId) === 'SPENDING_APPROVER',
      });
    }

    const runs = new Map<string, TermRun>(
      lines.map((line) => [
        line.employeeId,
        termRunWithFlagOf({
          start: today,
          months: termMonths,
          contractEndDate: known.get(line.employeeId)?.contractEndDate ?? null,
          termUntilYearEnd,
        }),
      ]),
    );
    // The price is of the people named, each for their own end, and only a plan a group may take is priced as one (`AC-5`).
    const pricing =
      planRefusal === null
        ? await this.assessment.priceFor(tx, {
            planId: input.planId,
            free: false,
            provisioningType: target.provisioningType,
            beneficiaries: lines.length,
            checkDate: today,
            endDate: null,
            endsByPerson: lines.map((line) => runs.get(line.employeeId)?.end ?? null),
            endIsDerived: true,
          })
        : assessed.pricing;

    return {
      today,
      assessed,
      senderIsHead,
      headEmployeeId,
      planRefusal,
      count,
      refused: checkLines(unit.departmentId, facts),
      lines,
      pricing,
      termRefusal,
      termMonths,
      termUntilYearEnd,
      runs,
      limits,
    };
  }

  private async holds(tx: DbTx, employeeId: string, planId: string): Promise<boolean> {
    const { total } = await this.licensing.getSeatsHeldInPlans(employeeId, [planId], { skip: 0, take: 1 }, tx);

    return total > 0;
  }

  private async holdsOtherPlan(tx: DbTx, employeeId: string, planId: string, today: BusinessDate): Promise<boolean> {
    const { facts } = await this.planSwitch.otherPlanFacts(tx, {
      employeeId,
      planId,
      today,
      switchFromAssignmentId: null,
    });

    return facts.held.length > 0 || facts.openOtherPlanRequest !== null;
  }
}
