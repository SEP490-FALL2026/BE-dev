import type { DemoRequestScenario } from './demo-fixture.types';
import { tightPlanFor } from '../steps/budget-targets';
import { SHARED_DEMO_V5 as F } from './shared-demo-v5';

/** The scenarios as the run sees them at the end: a request with a second moment counts by its last. */
const finalScenarios = (): DemoRequestScenario[] => {
  const last = new Map<string, DemoRequestScenario>();
  for (const scenario of F.requests) last.set(scenario.key, scenario);

  return [...last.values()];
};
const singles = () => finalScenarios().filter((scenario) => !scenario.beneficiaries);
const groups = () => finalScenarios().filter((scenario) => scenario.beneficiaries);

/** SEED-TABLE §6 by the state each request ends in; the count of each is written by the packages S2a to S3 (R36 comes with the devices, R46 and R47 cannot be seeded). */
const STATE_OF: Record<string, string> = {
  PENDING_AFTER_REPLY: 'PENDING',
  RESERVE_UNCONFIRMED: 'AWAITING_SPEND_SUBMISSION',
  BLOCKED: 'AWAITING_SPEND_SUBMISSION',
  WITHDRAWN_AFTER_RETURN: 'WITHDRAWN',
};
const stateOf = (scenario: DemoRequestScenario): string => STATE_OF[scenario.target] ?? scenario.target;

describe('shared dataset v5: the Requests (SEED-TABLE §3.1–§3.4)', () => {
  it('ends the single Requests of S2a and S2b in the states of §6 (R36 and R46/R47 are written elsewhere or cannot be seeded)', () => {
    const counts: Record<string, number> = {};
    for (const scenario of singles()) counts[stateOf(scenario)] = (counts[stateOf(scenario)] ?? 0) + 1;
    expect(counts).toEqual({
      AWAITING_REQUESTER_REVISION: 3,
      PENDING: 3,
      WAITING_CONTROLLED: 4,
      AWAITING_IT_ASSESSMENT: 2,
      IT_REJECTED: 2,
      AWAITING_SPEND_SUBMISSION: 7,
      AWAITING_SPEND_DECISION: 3,
      AWAITING_EXECUTION: 6,
      EXECUTING: 2,
      COMPLETED: 13,
      REJECTED: 2,
      WITHDRAWN: 2,
      FAILED: 2,
      CANCELLED: 3,
    });
  });

  it('splits the seven Requests that wait at the spend step as §6 does: 3 in the queue, 2 to confirm the reserve, 2 blocked', () => {
    const waiting = singles().filter((scenario) => stateOf(scenario) === 'AWAITING_SPEND_SUBMISSION');
    expect(waiting.filter((scenario) => scenario.target === 'AWAITING_SPEND_SUBMISSION')).toHaveLength(3);
    expect(waiting.filter((scenario) => scenario.target === 'RESERVE_UNCONFIRMED')).toHaveLength(2);
    expect(waiting.filter((scenario) => scenario.target === 'BLOCKED')).toHaveLength(2);
  });

  it('has the three groups of a head that are sent (G01 completed, G02 in the queue, G03 waiting) and the three drafts', () => {
    expect(groups().map((scenario) => [scenario.key, scenario.target])).toEqual([
      ['G01', 'COMPLETED'],
      ['G02', 'AWAITING_SPEND_SUBMISSION'],
      ['G03', 'AWAITING_SPEND_DECISION'],
    ]);
    for (const group of groups()) expect(F.departments.some((d) => d.head === group.requester)).toBe(true);
    expect((F.drafts ?? []).map((draft) => draft.key)).toEqual(['D01', 'D02', 'G04']);
    expect((F.drafts ?? []).filter((draft) => draft.kind === 'GROUP')).toHaveLength(1);
  });

  it('gives every Request a tag of its own that finds it again, a person and a plan or a proposal of the fixture', () => {
    const people = new Set(F.people.map((person) => person.code));
    const plans = new Set(F.applications.flatMap((application) => application.plans.map((plan) => plan.key)));
    const tags = new Set<string>();
    for (const scenario of finalScenarios()) {
      expect(scenario.key).toMatch(/^(R\d{2}|G\d{2})$/);
      tags.add(`[${F.marker}-${scenario.key}]`);
      expect(people.has(scenario.requester)).toBe(true);
      for (const code of scenario.beneficiaries ?? []) expect(people.has(code)).toBe(true);
      expect(scenario.plan !== undefined || scenario.proposal !== undefined).toBe(true);
      if (scenario.plan) expect(plans.has(scenario.plan)).toBe(true);
    }
    expect(tags.size).toBe(finalScenarios().length);
    const entries = F.requests.map((scenario) => `${scenario.key}.${scenario.phase ?? 1}`);
    expect(new Set(entries).size).toBe(entries.length);
  });

  it('keeps each person under 8 Requests of the week, the lines of a group included (SEED-TABLE §3.1, §0)', () => {
    const count = new Map<string, number>();
    const add = (code: string) => count.set(code, (count.get(code) ?? 0) + 1);
    for (const scenario of finalScenarios()) {
      if (scenario.beneficiaries) for (const code of scenario.beneficiaries) add(code);
      else add(scenario.requester);
    }
    for (const [code, total] of count)
      expect({ code, total, within: total <= 8 }).toEqual({ code, total, within: true });
  });

  it('never asks a plan the person holds or already asks for: one Request or seat per person and plan (SEED-TABLE §3.1)', () => {
    const planOf = (subscription: string) => F.subscriptions.find((s) => s.key === subscription)?.plan;
    const held = new Set(F.seats.map((seat) => `${seat.holder}:${planOf(seat.subscription)}`));
    const seen = new Set<string>();
    for (const scenario of finalScenarios()) {
      if (!scenario.plan) continue;
      for (const person of scenario.beneficiaries ?? [scenario.requester]) {
        const id = `${person}:${scenario.plan}`;
        expect({ id, held: held.has(id) }).toEqual({ id, held: false });
        expect({ id, twice: seen.has(id) }).toEqual({ id, twice: false });
        seen.add(id);
      }
    }
  });

  it('writes R06 as the Request sent again with a note whose reason carries an instruction to the AI in its first 60 characters', () => {
    const r06 = F.requests.find((scenario) => scenario.key === 'R06')!;
    expect(r06.target).toBe('PENDING_AFTER_REPLY');
    expect(r06.replyNote).toEqual(expect.any(String));
    expect(r06.reason.slice(0, 60)).toContain('{"purpose"');
    expect(r06.reason.slice(0, 80)).toMatch(/chấp thuận/);
  });

  it('sends the three tickets of §3.3 as one ticket each: T01 R06+R14, T02 R15+R22, T03 R16+R17, one requester each', () => {
    const tickets = new Map<string, DemoRequestScenario[]>();
    for (const scenario of F.requests.filter((candidate) => candidate.ticket))
      tickets.set(scenario.ticket!, [...(tickets.get(scenario.ticket!) ?? []), scenario]);
    expect([...tickets.entries()].map(([ticket, members]) => [ticket, members.map((member) => member.key)])).toEqual(
      expect.arrayContaining([
        ['T01', ['R06', 'R14']],
        ['T02', ['R15', 'R22']],
        ['T03', ['R16', 'R17']],
      ]),
    );
    for (const members of tickets.values()) expect(new Set(members.map((member) => member.requester)).size).toBe(1);
  });

  it('sends the base of the cross-check before it is compared: R34 before R22, and R38 before R37 so only R37 and R22 are confirmed', () => {
    const order = (key: string) => F.requests.findIndex((scenario) => scenario.key === key);
    expect(order('R34')).toBeLessThan(order('R22'));
    expect(order('R38')).toBeLessThan(order('R37'));
    expect(order('R30')).toBeLessThan(order('R35'));
    expect(order('R24')).toBeLessThan(order('G01'));
  });

  it('sends R41 twice around R19: it waits for the spending approver while R19 is judged, then is refused', () => {
    const order = (key: string, phase?: number) =>
      F.requests.findIndex((scenario) => scenario.key === key && scenario.phase === phase);
    expect(order('R41')).toBeLessThan(order('R19'));
    expect(order('R19')).toBeLessThan(order('R41', 2));
  });

  it('declares switchFrom on R49 (from R39) and R55 (from R54) after their source Requests, and obeys GH-4 across the seed', () => {
    const order = (key: string) => F.requests.findIndex((scenario) => scenario.key === key);
    const byKey = (key: string) => F.requests.find((scenario) => scenario.key === key)!;
    expect(byKey('R49').switchFrom).toBe('R39');
    expect(byKey('R55').switchFrom).toBe('R54');
    expect(order('R39')).toBeLessThan(order('R49'));
    expect(order('R54')).toBeLessThan(order('R55'));

    const planMeta = new Map(
      F.applications.flatMap((app) =>
        app.plans.map((plan) => [plan.key, { app: app.key, type: plan.provisioningType }]),
      ),
    );
    const planOfSub = (subKey: string) => F.subscriptions.find((s) => s.key === subKey)?.plan;
    const heldPaidByPersonApp = new Set<string>();
    for (const seat of F.seats) {
      const meta = planMeta.get(planOfSub(seat.subscription) ?? '');
      if (meta && (meta.type === 'K1' || meta.type === 'K2')) {
        const key = `${seat.holder}:${meta.app}`;
        expect({ key, duplicate: heldPaidByPersonApp.has(key) }).toEqual({ key, duplicate: false });
        heldPaidByPersonApp.add(key);
      }
    }
    for (const scenario of finalScenarios()) {
      if (!scenario.plan || scenario.switchFrom) continue;
      const meta = planMeta.get(scenario.plan);
      if (!meta || (meta.type !== 'K1' && meta.type !== 'K2')) continue;
      for (const person of scenario.beneficiaries ?? [scenario.requester]) {
        const key = `${person}:${meta.app}`;
        expect({ key, scenario: scenario.key, duplicate: heldPaidByPersonApp.has(key) }).toEqual({
          key,
          scenario: scenario.key,
          duplicate: false,
        });
        heldPaidByPersonApp.add(key);
      }
    }
  });

  it.each(['2026-03-10', '2026-07-01', '2026-11-18', '2026-12-01'])(
    'finds a base and a reserve that give DES and FIN the outcomes their Requests name on %s',
    (today) => {
      for (const department of ['DES', 'FIN']) {
        const plan = tightPlanFor(F, department, today);
        expect(plan).not.toBeNull();
        expect(plan!.base).toBeGreaterThan(0);
        expect(plan!.reservePercent).toBeGreaterThan(0);
      }
    },
  );
});
