import { SHARED_DEMO_V5 as F } from './shared-demo-v5';

const seatsOf = (subscription: string) => F.seats.filter((seat) => seat.subscription === subscription);
const subscription = (key: string) => F.subscriptions.find((candidate) => candidate.key === key)!;

/** SEED-TABLE §2: "Mua" (bought), "Giữ sau seed" (held), "Trống" (free) for the seven single-plan K2 subscriptions. */
const TABLE: Record<string, { bought: number; held: number; free: number; completed: number; returned: number }> = {
  m365: { bought: 12, held: 10, free: 2, completed: 1, returned: 0 },
  'google-workspace': { bought: 10, held: 6, free: 4, completed: 4, returned: 1 },
  figma: { bought: 9, held: 8, free: 1, completed: 2, returned: 0 },
  canva: { bought: 6, held: 3, free: 3, completed: 1, returned: 1 },
  github: { bought: 8, held: 6, free: 2, completed: 0, returned: 0 },
  jira: { bought: 8, held: 6, free: 2, completed: 1, returned: 0 },
  chatgpt: { bought: 5, held: 4, free: 1, completed: 1, returned: 0 },
};

describe('shared dataset v5: the baseline seats (SEED-TABLE §2, §3.10)', () => {
  it('adds the three TC-2 traps outside ENG without taking a seat from existing requests', () => {
    for (const [subscriptionKey, holder] of [
      ['jira', 'NV-ITA2'],
      ['m365', 'NV-DES2'],
      ['figma', 'NV-ITA1'],
    ]) {
      expect(seatsOf(subscriptionKey).filter((seat) => seat.holder === holder)).toHaveLength(1);
      expect(F.people.find((person) => person.code === holder)?.department).not.toBe('ENG');
      const sub = subscription(subscriptionKey);
      const plan = sub.plan ?? sub.lines?.[0]?.plan;
      expect(
        F.requests.some(
          (request) =>
            request.plan === plan && (request.requester === holder || request.beneficiaries?.includes(holder)),
        ),
      ).toBe(false);
      expect(TABLE[subscriptionKey].free).toBeGreaterThanOrEqual(0);
    }
    expect(seatsOf('figma').find((seat) => seat.holder === 'NV-ITA1')?.grantedDaysAgo).toBe(40);
  });
  it.each(Object.entries(TABLE))('%s: bought, held and free add up as the table says', (key, row) => {
    const baseline = seatsOf(key).length;
    const sub = subscription(key);
    const bought = sub.lines
      ? sub.lines.reduce((sum, line) => sum + (line.quantity ?? 0), 0)
      : baseline + (sub.freeAfterBaseline ?? 0);
    expect(bought).toBe(row.bought);
    // Held after the seed: the baseline rows plus the Requests that complete, less the return that completes.
    expect(baseline + row.completed - row.returned).toBe(row.held);
    expect(bought - (baseline + row.completed - row.returned)).toBe(row.free);
  });

  it('leaves three free Google Workspace seats after reserving the emergency seat', () => {
    expect(TABLE['google-workspace'].bought - TABLE['google-workspace'].held - 1).toBe(3);
  });

  it('puts every seat in a subscription of the fixture, held by one person of the fixture, once', () => {
    const people = new Set(F.people.map((person) => person.code));
    const seen = new Set<string>();
    for (const seat of F.seats) {
      expect(F.subscriptions.some((candidate) => candidate.key === seat.subscription)).toBe(true);
      expect(people.has(seat.holder)).toBe(true);
      const id = `${seat.subscription}:${seat.holder}`;
      expect(seen.has(id)).toBe(false);
      seen.add(id);
    }
  });

  it('gives the person who leaves suddenly the Figma and GitHub seats', () => {
    expect(
      F.seats
        .filter((seat) => seat.holder === 'NV-ENG4')
        .map((seat) => seat.subscription)
        .sort(),
    ).toEqual(['figma', 'github']);
  });

  it('gives the person who leaves suddenly today a Google Workspace seat, and the transferred person a Canva seat', () => {
    const held = (code: string) =>
      F.seats
        .filter((seat) => seat.holder === code)
        .map((seat) => seat.subscription)
        .sort();

    expect(held('NV-ENG6')).toEqual(['google-workspace']);
    expect(held('NV-ITO1')).toEqual(['canva']);
  });

  it('keeps the traps of the optimization rules: FIN1 Figma is 5 days old, ENG5 Jira and FINH Figma and DESH Canva exist', () => {
    expect(seatsOf('figma').find((seat) => seat.holder === 'NV-FIN1')?.grantedDaysAgo).toBe(5);
    // DES3 holds no Thiết kế seat before R38 and R37 are sent: the cross-check of the others stays silent (D-18).
    expect(seatsOf('figma').map((seat) => seat.holder)).not.toContain('NV-DES3');
    expect(seatsOf('jira').map((seat) => seat.holder)).toContain('NV-ENG5');
    expect(seatsOf('figma').map((seat) => seat.holder)).toContain('NV-FINH');
    expect(seatsOf('canva').map((seat) => seat.holder)).toContain('NV-DESH');
  });
});
