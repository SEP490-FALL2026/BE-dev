import { addWorkingDays } from '../../../core/working-days';
import { dayOffset } from '../demo-dates';
import { SHARED_DEMO_V5 as F } from './shared-demo-v5';

/**
 * FIX-1 D (VD-15): every open demo record milestone must be either already settled (<= D0, locked/effective)
 * or >= D0 + 3 business days across any weekday/weekend seed date, so seeding the evening before or morning of demo
 * never causes background jobs on D0+1..D0+2 to flip open demo states.
 */
describe('shared dataset v5: demo window stability (FIX-1 D, VD-15)', () => {
  const sampleDates = ['2026-12-04', '2026-12-05', '2026-12-07', '2026-12-09'];

  it.each(sampleDates)('VD-15: keeps all open milestones >= D0 + 3 business days or settled on %s', (today) => {
    const minOpenDate = addWorkingDays(today, 3, new Set());

    // Budget cycle deadlines: submission is locked (< D0, offset <= 0) or >= D0 + 3b; decision >= D0 + 3b.
    for (const [label, cycle] of [
      ['cycle', F.cycle],
      ['nextCycle', F.nextCycle],
    ] as const) {
      if (cycle.submissionOffsetDays > 0) {
        expect([label, 'submission', dayOffset(today, cycle.submissionOffsetDays) >= minOpenDate]).toEqual([
          label,
          'submission',
          true,
        ]);
      }
      expect([label, 'decision', dayOffset(today, cycle.decisionOffsetDays) >= minOpenDate]).toEqual([
        label,
        'decision',
        true,
      ]);
    }

    // Personnel events: open future transfers, planned offboardings, and long leave returns >= D0 + 3b.
    for (const event of F.personnel) {
      if (event.kind === 'TRANSFER' && event.effectiveInDays > 0) {
        expect([event.employee, dayOffset(today, event.effectiveInDays) >= minOpenDate]).toEqual([
          event.employee,
          true,
        ]);
      }
      if (event.kind === 'OFFBOARDING' && event.lastDayInWorkingDays !== undefined) {
        expect([event.employee, event.lastDayInWorkingDays >= 3]).toEqual([event.employee, true]);
      }
      if (event.kind === 'LONG_LEAVE') {
        expect([event.employee, dayOffset(today, event.returnInDays) >= minOpenDate]).toEqual([event.employee, true]);
      }
    }

    // Subscriptions: renewal date >= D0 + 3b.
    for (const sub of F.subscriptions) {
      if (sub.renewalInDays !== undefined) {
        expect([sub.key, dayOffset(today, sub.renewalInDays) >= minOpenDate]).toEqual([sub.key, true]);
      }
    }

    // Open personnel notices (PENDING_VERIFICATION): proposedOn <= D0 or >= D0 + 3b.
    for (const notice of F.notices) {
      if (notice.handling === undefined && notice.proposedInDays > 0) {
        expect([notice.key, dayOffset(today, notice.proposedInDays) >= minOpenDate]).toEqual([notice.key, true]);
      }
    }

    // Usage exemption durations >= 5 calendar days (>= 3b).
    for (const decision of F.ghostDecisions) {
      if (decision.choice === 'EXEMPT' && decision.exemptDays !== undefined) {
        expect([decision.holder, dayOffset(today, decision.exemptDays) >= minOpenDate]).toEqual([
          decision.holder,
          true,
        ]);
      }
    }
  });
});
