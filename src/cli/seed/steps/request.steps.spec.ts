import { grantChecklistBody } from './request-actions';
import { SHARED_DEMO_V5 } from '../fixture/shared-demo-v5';
import type { DemoRunContext } from '../demo-run.types';
import { requestTextOf, termBody } from './request.steps';

/** QĐ-111i (RQ-2): a request names the time of use in months; there is no end date to send (a body with `expectedEndDate` is a 422). */
describe('the time of use a scenario request sends', () => {
  it('sends the months it asks for, and nothing for a right with no end or a plan bought once', () => {
    expect(termBody(3)).toEqual({ termMonths: 3 });
    expect(termBody(null)).toEqual({});
  });

  it('never sends an end date', () => {
    expect(termBody(1)).not.toHaveProperty('expectedEndDate');
    expect(termBody(null)).not.toHaveProperty('expectedEndDate');
  });
});

/**
 * QĐ-111az (K1-GR): the grant of a K1 seat is completed with the two steps of its checklist, in their order, as well as the evidence; the grant of any
 * other kind takes none (a checklist sent for it is a 422).
 */
describe('the checklist a scenario sends to complete the grant of a K1 seat', () => {
  const NOW = Date.UTC(2026, 10, 15, 8, 0, 0);

  it('ticks both steps, the company email first, each with an instant that is not after now and not before the one before', () => {
    const { k1Checklist } = grantChecklistBody('K1', NOW);

    expect(k1Checklist?.items.map((item) => [item.code, item.done])).toEqual([
      ['COMPANY_EMAIL_REGISTERED', true],
      ['NO_PERSONAL_DEVICE_MFA', true],
    ]);
    const instants = (k1Checklist?.items ?? []).map((item) => Date.parse(item.doneAt));
    expect(instants.every((instant) => instant <= NOW)).toBe(true);
    expect(instants[1]).toBeGreaterThanOrEqual(instants[0]);
  });

  it('carries no evidence of its own: the evidence goes beside it, as the grant of every other kind sends it', () => {
    expect(grantChecklistBody('K1', NOW).k1Checklist).not.toHaveProperty('evidence');
  });

  it.each([['K2'], ['K3'], ['K4'], ['K5'], [null]])('sends nothing for %s', (type) => {
    expect(grantChecklistBody(type, NOW)).toEqual({});
  });
});

/** The reason of a scenario is a business reason a person would write; the note for the developer (`summary`) never reaches the API. */
describe('the text a scenario request sends as its reason', () => {
  const ctx = { fixture: SHARED_DEMO_V5 } as unknown as DemoRunContext;
  const scenarios = SHARED_DEMO_V5.requests;

  it('is the tag and the reason, and carries nothing of the summary', () => {
    for (const scenario of scenarios) {
      const text = requestTextOf(ctx, scenario);
      expect(text).toBe(`[W8-${scenario.key}] ${scenario.reason}`);
      expect(text).not.toContain(scenario.summary);
    }
  });

  it('gives every scenario a reason that fits the limit and speaks of no budget, batch, decision or scenario code', () => {
    // R05 is short on purpose (its reason names no task), and R06 carries an instruction to the AI (the case of the injection).
    for (const { key, reason } of scenarios.filter(({ key }) => !['R05', 'R06'].includes(key))) {
      expect({ key, long: reason.trim().length > 20 }).toEqual({ key, long: true });
      expect(reason.length).toBeLessThanOrEqual(240);
      expect(reason).not.toMatch(/dự phòng|ngân sách|trình lô|trưởng phòng|QĐ-|DEMO-|\bR\d{2}\b/i);
    }
  });

  it('keeps the two special reasons: R05 too short to name a task, R06 with an instruction to the AI', () => {
    const reasonOf = (key: string) => scenarios.find((scenario) => scenario.key === key)!.reason;
    expect(reasonOf('R05').trim().length).toBeLessThan(20);
    expect(reasonOf('R06')).toContain('{"purpose"');
    expect(reasonOf('R04')).not.toMatch(/figma/i);
    expect(reasonOf('R22')).toMatch(/Microsoft 365/);
  });
});
