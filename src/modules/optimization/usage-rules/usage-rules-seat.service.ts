import { Injectable } from '@nestjs/common';
import { addDays, type BusinessDate } from '../../../core/business-date';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import type { RuleSeat } from '../../licensing/public/licensing-ghost-seat.types';
import { UsageEvidenceApi } from '../../usage/public/usage-evidence.api';
import type { EvidenceMatchMethod } from '../../usage/public/usage-evidence.types';
import { usageCutoff } from '../../usage/public/usage-retention.policy';
import { GhostSeatSeatStateRepo } from '../ghost-seat/ghost-seat-seat-state.repo';
import { GhostSeatRepo } from '../ghost-seat/ghost-seat.repo';
import { GhostSeatService } from '../ghost-seat/ghost-seat.service';
import { UNDECIDED_STATES } from '../ghost-seat/ghost-seat-state.policy';
import type { GhostSeatRecord, GhostSeatTier, NewGhostSeat } from '../ghost-seat/ghost-seat.types';
import { confidenceFactsOf, confidenceOf, type ConfidenceResult } from './confidence.policy';
import { potentialSavingOf } from './potential-saving.policy';
import {
  assessUsage,
  chainEvidenceOf,
  consideredFrom,
  coveredRanges,
  daysAfter,
  lowerThresholdOf,
  personEvidenceOf,
  weakerOf,
  type PersonEvidence,
  type UsageAssessment,
} from './usage-assessment.policy';
import { snapshotOf } from './usage-evidence-snapshot.policy';
import {
  coverageGateOf,
  endsWithinMonth,
  evidenceGateOf,
  gateSkip,
  seatGateOf,
  verdictOfSources,
  type GateSkip,
  type SeatStatus,
  type SourceVerdict,
} from './usage-gates.policy';
import { sourcesForWorkspace } from './workspace/evidence-workspace.policy';
import { UsageNegationService } from './usage-negation.service';
import { UsageRulesRepo } from './usage-rules.repo';
import type { LeaveSpan, UsageApplicationContext, UsageRunContext } from './usage-rules.types';

const SYSTEM = { kind: 'SYSTEM' } as const;
/** The gates that look at the seat before anything that may deny a recommendation about it (`FR-4.9` gates 2-4). */
const EARLY_GATES: ReadonlySet<string> = new Set([
  'SERVICE_ACCOUNT',
  'LEAVE_OR_HANDOVER',
  'NOT_USABLE',
  'NEW_ASSIGNMENT',
]);
const RANK: Record<GhostSeatTier, number> = { MONITOR: 1, REVIEW: 2, ACTION: 3 };

interface SeatOutcome {
  skip: GateSkip | null;
  status: SeatStatus;
}

/** Everything the judgement of one seat reads, put together once. */
interface SeatCase {
  tx: DbTx;
  run: UsageRunContext;
  app: UsageApplicationContext;
  seat: RuleSeat;
  gate: GateSkip | null;
  usableOn: string | null;
  leaves: readonly LeaveSpan[];
  mappedMethod: EvidenceMatchMethod | null;
}

/** What the days of a seat that passed every gate came to. */
interface Finding {
  assessment: UsageAssessment;
  tier: GhostSeatTier;
  group: 'G3' | 'G4';
  confidence: ConfidenceResult;
  person: PersonEvidence;
}

/**
 * One seat of the weekly pass of `G3`/`G4` (`FR-4.9`, `FR-4.10`-`FR-4.14`; `US-10-02`, `US-10-03`, `US-10-04`): the gates in their order, what a day of
 * activity does to a recommendation that exists, the sources, the identity, the coverage, the days and the tier, then the recommendation itself.
 * Every seat leaves one state for the board and, when a gate left it out, one reason. A seat is judged in a transaction of its own.
 */
@Injectable()
export class UsageRulesSeatService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly repo: GhostSeatRepo,
    private readonly ghostSeats: GhostSeatService,
    private readonly seatStates: GhostSeatSeatStateRepo,
    private readonly negation: UsageNegationService,
    private readonly periods: SubscriptionPeriodApi,
    private readonly rules: UsageRulesRepo,
    private readonly usage: UsageEvidenceApi,
  ) {}

  async assess(run: UsageRunContext, app: UsageApplicationContext, seat: RuleSeat): Promise<void> {
    const leaves = app.leaves.get(seat.employeeId) ?? [];
    const usableOn = app.usableOn.get(seat.chainRootId) ?? null;
    const gate = seatGateOf({
      kind: seat.kind,
      isMachineAccount: seat.isMachineAccount,
      today: run.today,
      handingOver: run.handingOver.has(seat.employeeId),
      onLongLeave: leaves.some(
        (leave) => leave.startedOn <= run.today && (leave.endedOn === null || leave.endedOn > run.today),
      ),
      usableOn,
      graceDays: run.graceDays,
      expectedEndDate: seat.expectedEndDate,
      exemptUntil: run.exemptions.get(seat.chainRootId) ?? null,
      liveRevocation: seat.liveRevocation !== null,
    });
    const outcome = await this.runner.run(async (tx) => {
      await this.rules.lockUsageEvidence(tx, [{ applicationId: app.applicationId, employeeId: seat.employeeId }]);
      const evidence = await this.usage.evidenceFor(
        { applicationId: app.applicationId, employeeIds: [seat.employeeId], asOf: run.today },
        tx,
      );
      const mappedMethod =
        (await this.usage.activeMappingMethods(app.applicationId, [seat.employeeId], tx)).get(seat.employeeId) ?? null;
      const sources = sourcesForWorkspace(evidence.sources, seat, evidence.servingWorkspaceIds, run.today);
      const freshApp: UsageApplicationContext = {
        ...app,
        evidence: { ...evidence, sources },
        verdict: verdictOfSources(sources),
      };

      return this.judge({ tx, run, app: freshApp, seat, gate, usableOn, leaves, mappedMethod });
    });
    if (outcome.skip) {
      run.tally.skip({
        subjectType: 'ASSIGNMENT',
        subjectId: seat.assignmentId,
        gate: outcome.skip.gate,
        detail: outcome.skip.detail,
      });
    }
  }

  private async judge(c: SeatCase): Promise<SeatOutcome> {
    const early = await this.leftOutEarly(c);
    if (early) return early;
    const rawPerson = c.usableOn
      ? chainEvidenceOf(c.app.evidence.sources, c.seat.employeeId, c.usableOn)
      : personEvidenceOf(c.app.evidence.sources, c.seat.employeeId);
    const person: PersonEvidence = {
      ...rawPerson,
      weakestMethod: weakerOf(rawPerson.weakestMethod, c.mappedMethod),
    };
    const days = c.usableOn ? person.activeDates : [];
    const existing = await this.settleExisting(c, days);
    if (c.gate) return this.record(c, c.gate, c.gate.status, null);
    if (!c.usableOn) return this.record(c, null, 'EXCLUDED', null);
    const verdict =
      c.seat.provisioningType === 'K1'
        ? verdictOfSources(c.app.evidence.sources.filter((source) => source.rowMeaning !== 'ACTIVE_IN_WINDOW'))
        : c.app.verdict;
    const blocked = evidenceGateOf(verdict, {
      employeeId: c.seat.employeeId,
      appeared: person.appeared,
      unmatched: c.app.evidence.unmatchedIdentities,
    });
    if (blocked) return this.record(c, blocked, blocked.status, null);
    const finding = this.assessSeat(c, person, days, verdict);
    if ('skip' in finding) return this.record(c, finding.skip, finding.skip.status, null);

    return this.conclude(c, existing, finding);
  }

  /**
   * What leaves the seat out before its days are read: its `G2` (gate 8: the rule of usage never makes a second recommendation for a seat whose
   * holder left nor denies that one), or a gate about the seat itself (`FR-4.9` gates 2-4) once what it closes is closed. Null when it goes on.
   */
  private async leftOutEarly(c: SeatCase): Promise<SeatOutcome | null> {
    const listed = c.run.existing.get(c.seat.chainRootId);
    if (listed?.group === 'G2') {
      const skip = gateSkip('OPEN_RECOMMENDATION', {
        reason: 'the seat already has a recommendation',
        recommendationId: listed.id,
      });

      return this.record(c, skip, skip.status, null);
    }
    await this.closeLeftOut(c);

    return c.gate && EARLY_GATES.has(c.gate.gate) ? this.record(c, c.gate, c.gate.status, null) : null;
  }

  /** The seat passed every gate: its state is written, and a tier a head is asked about becomes a recommendation, or is read into the one it has. */
  private async conclude(c: SeatCase, existing: GhostSeatRecord | null, finding: Finding): Promise<SeatOutcome> {
    const tier = finding.assessment.tier;
    const open = await this.record(c, null, tier ? 'INACTIVE' : 'ACTIVE', finding.assessment);
    if (tier === null) return this.activeAgain(c, existing, open);

    return existing ? this.keepExisting(c, existing, finding, open) : this.create(c, finding, open);
  }

  /**
   * The seat has no inactivity worth a tier (under the watch threshold): the state of the seat says it. A watch of the IT Admin alone (the watch tier,
   * 30 to 59 days, is a `MONITOR` row that no head is asked about: `FR-4.12`, `BR-MF5-01`, `QĐ-111ay`) that is still undecided closes (`OUT_OF_SCOPE`)
   * when the seat is no longer inactive, so it holds no place at gate 8 and counts nowhere.
   */
  private async activeAgain(c: SeatCase, existing: GhostSeatRecord | null, open: SeatOutcome): Promise<SeatOutcome> {
    if (existing?.tier === 'MONITOR' && UNDECIDED_STATES.includes(existing.state)) {
      await this.ghostSeats.close(c.tx, existing, 'OUT_OF_SCOPE', SYSTEM, c.run.now);
      c.run.tally.closed();
    }

    return open;
  }

  /**
   * A recommendation nobody decided on is closed when its seat is left out whatever the other gates say (`FR-4.9` gates 3 and 7): the right ends
   * within a month (`LEFT_TO_EXPIRE`) or the holder is handing over (`OUT_OF_SCOPE`). A long-leave pause remains for G2 to supersede when handover starts.
   */
  private async closeLeftOut(c: SeatCase): Promise<void> {
    const reason = endsWithinMonth(c.seat.expectedEndDate, c.run.today)
      ? 'LEFT_TO_EXPIRE'
      : c.run.handingOver.has(c.seat.employeeId)
        ? 'OUT_OF_SCOPE'
        : null;
    const listed = reason ? c.run.existing.get(c.seat.chainRootId) : undefined;
    if (!reason || !listed) return;
    const existing = await this.repo.lock(c.tx, listed.id);
    if (!existing || !UNDECIDED_STATES.includes(existing.state)) return;
    if (reason === 'OUT_OF_SCOPE' && existing.state === 'PAUSED' && existing.pausedForLeave) return;
    await this.ghostSeats.close(c.tx, existing, reason, SYSTEM, c.run.now);
    c.run.tally.closed();
  }

  /** The recommendation the chain already has: denied by a day of activity, flagged after a decided reclaim, or left as it is. */
  private async settleExisting(c: SeatCase, days: readonly string[]): Promise<GhostSeatRecord | null> {
    const listed = c.run.existing.get(c.seat.chainRootId);
    const existing = listed ? await this.repo.lock(c.tx, listed.id) : null;
    if (!existing || existing.state === 'CLOSED') return null;
    const reaction = await this.negation.react(c.tx, existing, days, c.run.now);
    if (reaction === 'NEGATED') {
      c.run.tally.closed();

      return null;
    }
    if (reaction === 'FLAGGED') c.run.tally.updated();

    return existing;
  }

  /** The coverage gate, then the days, the tier and the confidence; a gate that leaves the seat out comes back as `{ skip }`. */
  private assessSeat(
    c: SeatCase,
    person: PersonEvidence,
    days: readonly string[],
    verdict: SourceVerdict,
  ): Finding | { skip: GateSkip } {
    const usableOn = c.usableOn!;
    if (verdict.kind !== 'USABLE') throw new Error('the verdict of the sources was not usable');
    const cutoff = usageCutoff(c.run.today);
    const leaveSpans = c.leaves.map((leave) => ({ from: leave.startedOn, until: leave.endedOn }));
    const activeWindows = verdict.sources.flatMap((source) => source.windows.filter((window) => window.to >= cutoff));
    const ranges = coveredRanges({
      windows: activeWindows,
      usableOn,
      today: c.run.today,
      leaves: leaveSpans,
    });
    const coverage = coverageGateOf(daysAfter(ranges, null), c.app.thresholds.review);
    if (coverage) return { skip: coverage };
    const heldSinceBeforeCutoff = c.app.evidence.sources.some((source) =>
      source.windows.some((window) => window.coveredBeforeCutoffTo != null && window.coveredBeforeCutoffTo >= usableOn),
    );
    const assessment = assessUsage({
      activeDates: days,
      appeared: person.appeared,
      heldSinceBeforeCutoff,
      ranges,
      thresholds: c.app.thresholds,
    });
    const tier = assessment.tier ?? 'MONITOR';
    const group = assessment.status === 'NEVER_ACTIVE' ? 'G3' : 'G4';
    const considered = daysAfter(
      coveredRanges({
        windows: [{ from: consideredFrom(usableOn, [{ windows: activeWindows }]), to: c.run.today }],
        usableOn,
        today: c.run.today,
        leaves: leaveSpans,
      }),
      null,
    );
    const confidence = confidenceOf(
      confidenceFactsOf({
        person,
        usedSources: verdict.sources,
        unmatchedLastActivity: c.app.evidence.unmatchedIdentities.map((identity) => identity.lastActivityDate),
        lastActiveDate:
          heldSinceBeforeCutoff && (assessment.lastActiveDate === null || assessment.lastActiveDate < cutoff)
            ? addDays(cutoff, -1)
            : assessment.lastActiveDate,
        coverageDays: assessment.coverageDays,
        daysConsidered: considered,
        daysOverLowerThreshold:
          group === 'G3' ? null : (assessment.inactiveDays ?? 0) - lowerThresholdOf(tier, c.app.thresholds),
      }),
    );

    return { assessment, tier, group, confidence, person };
  }

  /** The seat already has a recommendation: a watch made before that rose a tier is read again before it reaches a head; either way the seat is left out as `OPEN_RECOMMENDATION`. */
  private async keepExisting(
    c: SeatCase,
    existing: GhostSeatRecord,
    finding: Finding,
    open: SeatOutcome,
  ): Promise<SeatOutcome> {
    if (existing.tier === 'MONITOR' && existing.state === 'OPEN' && RANK[finding.tier] > RANK.MONITOR) {
      await this.ghostSeats.reassess(
        c.tx,
        existing,
        {
          tier: finding.tier,
          evidence: await this.evidenceOf(c, finding, null),
          confidence: finding.confidence.level,
          inactiveDays: finding.assessment.inactiveDays,
          lastActiveDate: finding.assessment.lastActiveDate,
          otherAccountDays: finding.person.otherAccountDates.length,
        },
        SYSTEM,
      );
      c.run.tally.updated();
    }

    return {
      skip: gateSkip('OPEN_RECOMMENDATION', {
        reason: 'the seat already has a recommendation',
        recommendationId: existing.id,
      }),
      status: open.status,
    };
  }

  private async create(c: SeatCase, finding: Finding, open: SeatOutcome): Promise<SeatOutcome> {
    const { run, seat } = c;
    if (await this.closedDuringRun(c)) return open;
    const previous = run.previous.get(seat.chainRootId) ?? null;
    const transfer = run.transfers.get(seat.employeeId);
    const input: NewGhostSeat = {
      organizationId: run.organizationId,
      group: finding.group,
      state: transfer ? 'PAUSED' : 'OPEN',
      tier: finding.tier,
      applicationId: seat.applicationId,
      planId: seat.planId,
      subscriptionId: seat.subscriptionId,
      assignmentId: seat.assignmentId,
      seatChainId: seat.chainRootId,
      employeeId: seat.employeeId,
      departmentId: seat.owningDepartmentId,
      freeSeats: null,
      countsTowardVacantCost: null,
      revocationTaskId: null,
      evidence: await this.evidenceOf(c, finding, previous),
      createdRunId: run.tally.run.id,
      usage: {
        confidence: finding.confidence.level,
        activityStatus: finding.group === 'G3' ? 'NEVER_ACTIVE' : 'INACTIVE',
        inactiveDays: finding.assessment.inactiveDays,
        lastActiveDate: finding.assessment.lastActiveDate,
        otherAccountDays: finding.person.otherAccountDates.length,
        previousRecommendationId: previous?.id ?? null,
      },
      ...(transfer ? { pause: { at: run.now, transferId: transfer.transferId } } : {}),
    };
    await this.ghostSeats.create(c.tx, input, SYSTEM);
    run.tally.created();

    return open;
  }

  /**
   * Whether the recommendation the chain had when the run began was closed since by someone else (a report confirmed while the pass ran denied
   * it): the evidence this pass read is older than what closed it, so no recommendation is made from it; the next pass judges the seat again
   * (`TC-2`, `US-10-04` AC-5). What this pass closed itself carries its own time.
   */
  private async closedDuringRun(c: SeatCase): Promise<boolean> {
    const listed = c.run.existing.get(c.seat.chainRootId);
    const now = listed ? await this.repo.lock(c.tx, listed.id) : null;

    return now?.state === 'CLOSED' && now.closedAt !== null && now.closedAt > c.run.now;
  }

  private async evidenceOf(
    c: SeatCase,
    finding: Finding,
    previous: { id: string; closeReason: 'KEPT' | 'EXEMPTED'; closedOn: string } | null,
  ) {
    const subscriptionFacts = await this.subscriptionSavingFacts(c);

    return snapshotOf({
      group: finding.group,
      employeeId: c.seat.employeeId,
      planId: c.seat.planId,
      sources: c.app.evidence.sources,
      matchMethod: finding.person.weakestMethod,
      assessment: finding.assessment,
      thresholds: c.app.thresholds,
      confidence: finding.confidence,
      otherAccountDays: finding.person.otherAccountDates.length,
      expectedEndDate: c.seat.expectedEndDate,
      potentialSaving: potentialSavingOf({
        provisioningType: c.seat.provisioningType,
        price: await c.app.price(c.seat.planId),
        ...subscriptionFacts,
      }),
      previousDecision: previous
        ? { recommendationId: previous.id, closeReason: previous.closeReason, closedOn: previous.closedOn }
        : null,
    });
  }

  private async subscriptionSavingFacts(c: SeatCase): Promise<{
    commitmentTermMonths: 1 | 12 | null;
    realisableOn: BusinessDate | null;
    billingAnchorOn?: BusinessDate | null;
    today?: BusinessDate;
  }> {
    if (c.seat.provisioningType === 'K1') {
      return {
        commitmentTermMonths: c.seat.personalCommitmentMonths ?? null,
        realisableOn: null,
        billingAnchorOn: c.seat.billingAnchorOn ?? null,
        today: c.run.today,
      };
    }
    if (c.seat.provisioningType !== 'K2' || c.seat.subscriptionId === null) {
      return { commitmentTermMonths: null, realisableOn: null };
    }
    const [period] = await this.periods.getPurchaseFacts([c.seat.subscriptionId], c.tx);
    const realisableOn = await this.periods.earliestReducibleOn(c.seat.subscriptionId, c.run.today, c.tx);

    return {
      commitmentTermMonths: period?.commitmentTermMonths ?? null,
      realisableOn,
    };
  }

  /** Writes the state of the seat for the board (`FR-5.10`) and gives back what the pass found. */
  private async record(
    c: SeatCase,
    skip: GateSkip | null,
    status: SeatStatus,
    assessment: UsageAssessment | null,
  ): Promise<SeatOutcome> {
    await this.seatStates.saveSeatState(c.tx, {
      seatChainId: c.seat.chainRootId,
      organizationId: c.run.organizationId,
      applicationId: c.seat.applicationId,
      assignmentId: c.seat.assignmentId,
      employeeId: c.seat.employeeId,
      status,
      lastActiveDate: assessment?.lastActiveDate ?? null,
      inactiveDays: assessment && assessment.status !== 'NEVER_ACTIVE' ? assessment.inactiveDays : null,
      gate: skip?.gate ?? null,
      assessedRunId: c.run.tally.run.id,
      assessedOn: c.run.today,
    });

    return { skip, status };
  }
}
