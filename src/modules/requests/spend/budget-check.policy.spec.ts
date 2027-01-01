import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import { BudgetCheckRepo } from './budget-check.repo';
import { checkBudget, codesOf, costInDong, wireRouteOf, type YearBudget, type YearSlice } from './budget-check.policy';

/** Base 100, reserve 10, spent 40, held 20 and 15 waiting to be decided: 25 left of the base and 35 with the reserve. */
const budget = (over: Partial<YearBudget> = {}): YearBudget => ({
  versionId: 'v-1',
  baseMinor: 100n,
  reserveMinor: 10n,
  heldMinor: 20n,
  spentMinor: 40n,
  ...over,
});

const check = (costMinor: bigint, slice: Partial<YearSlice> = {}) =>
  checkBudget({
    slice: { year: 2026, costMinor, budget: budget(), pendingMinor: 15n, ...slice },
    applyReserveCap: false,
  });

describe('the check of the budget of a request (BR-MF1-06e..g)', () => {
  describe('BR-MF1-06g: three outcomes on the base and the reserve of the approved version', () => {
    it.each([
      [25n, 'WITHIN_BASE', null],
      [26n, 'USES_RESERVE', 1n],
      [35n, 'USES_RESERVE', 10n],
    ] as const)('a cost of %s is %s, over the base by %s', (cost, outcome, overBase) => {
      const result = check(cost);

      expect(result.outcome).toBe(outcome);
      expect(result.overBaseByMinor).toBe(overBase);
      expect(result.blockReasons).toEqual([]);
      expect(result.route).toBe('SPEND_APPROVAL');
    });

    it('BR-MF1-06g: one more than what is left with the reserve is blocked, over the reserve by 1', () => {
      const result = check(36n);

      expect(result).toMatchObject({
        outcome: 'BLOCKED',
        blockReasons: ['OVER_RESERVE'],
        overBaseByMinor: 11n,
        overByMinor: 1n,
        route: 'BLOCKED',
      });
    });

    it('BR-MF1-06e: the two levels of what is left count what is spent, held and waiting, and the reserve is added for the second', () => {
      const [year] = check(1n).years;

      expect(year).toMatchObject({
        baseMinor: 100n,
        reserveMinor: 10n,
        spentMinor: 40n,
        heldMinor: 20n,
        pendingMinor: 15n,
        remainingBaseMinor: 25n,
        remainingWithReserveMinor: 35n,
        code: 'BUDGET_OK',
      });
    });
  });

  describe('BR-MF1-06g(3)(ii): the Cost Center has no approved version of the year', () => {
    it('is blocked with NO_APPROVED_BUDGET and has no figure of a budget (that is not a budget of 0)', () => {
      const result = check(1n, { budget: null });

      expect(result).toMatchObject({ outcome: 'BLOCKED', blockReasons: ['NO_APPROVED_BUDGET'], overByMinor: null });
      expect(result.years[0]).toMatchObject({
        code: 'NO_ACTIVE_BUDGET',
        baseMinor: null,
        remainingBaseMinor: null,
        pendingMinor: 15n,
      });
    });
  });

  it('reports fresh cost evidence on a new budget check', () => {
    expect(check(10n)).toMatchObject({ outcome: 'WITHIN_BASE', staleCostEvidence: false });
  });

  describe('BR-MF1-07f: what is left may be negative', () => {
    it('is blocked for a request of 1 when what is left with the reserve is already negative', () => {
      expect(check(1n, { budget: budget({ heldMinor: 60n }) })).toMatchObject({
        outcome: 'BLOCKED',
        blockReasons: ['OVER_RESERVE'],
      });
    });
  });

  describe('A5-2 (QĐ-109b): a request that costs nothing this year', () => {
    it('is within the base whatever is left, even when it is negative: nothing is deducted and it still reaches the approver', () => {
      const result = check(0n, { budget: budget({ heldMinor: 90n }) });

      expect(result).toMatchObject({
        outcome: 'WITHIN_BASE',
        blockReasons: [],
        overBaseByMinor: null,
        overByMinor: null,
      });
      expect(result.years[0].remainingWithReserveMinor).toBe(-35n);
      expect(result.route).toBe('SPEND_APPROVAL');
    });

    it('is still blocked when the year has no approved version', () => {
      expect(check(0n, { budget: null }).blockReasons).toEqual(['NO_APPROVED_BUDGET']);
    });
  });

  describe('W3-08: running uncommitted K2 cost is deducted from remaining base and remaining with reserve', () => {
    it('SPEC-B1 case 13: base 132.000.000, spent 60.000.000, held 50.000.000, pending 10.000.000, runningUncommitted 4.500.000 -> remaining 7.500.000 (same for submission and approval)', () => {
      const slice: YearSlice = {
        year: 2027,
        costMinor: 7_500_000n,
        pendingMinor: 10_000_000n,
        budget: {
          versionId: 'v-2027',
          baseMinor: 132_000_000n,
          reserveMinor: 0n,
          heldMinor: 50_000_000n,
          spentMinor: 60_000_000n,
          runningUncommittedMinor: 4_500_000n,
        },
      };

      const onSubmission = checkBudget({ slice, applyReserveCap: false });
      const onApproval = checkBudget({ slice, applyReserveCap: false });

      expect(onSubmission.years[0].remainingBaseMinor).toBe(7_500_000n);
      expect(onSubmission.years[0].remainingWithReserveMinor).toBe(7_500_000n);
      expect(onSubmission.outcome).toBe('WITHIN_BASE');
      expect(onApproval).toEqual(onSubmission);

      const overByOne = checkBudget({
        slice: { ...slice, costMinor: 7_500_001n },

        applyReserveCap: false,
      });
      expect(overByOne.outcome).toBe('BLOCKED');
      expect(overByOne.blockReasons).toEqual(['OVER_RESERVE']);
      expect(overByOne.overByMinor).toBe(1n);
    });

    it('deducts runningUncommittedMinor before applying reserve when base is exceeded', () => {
      const result = check(21n, {
        budget: budget({ runningUncommittedMinor: 5n }),
      });

      expect(result.years[0].remainingBaseMinor).toBe(20n);
      expect(result.years[0].remainingWithReserveMinor).toBe(30n);
      expect(result.outcome).toBe('USES_RESERVE');
      expect(result.overBaseByMinor).toBe(1n);
    });
  });

  describe('the codes a check carries', () => {
    it('gives the data first, then the code of the year', () => {
      const historical = { ...check(36n), staleCostEvidence: true };
      expect(codesOf(historical)).toEqual(['STALE_COST_EVIDENCE', 'INSUFFICIENT_BUDGET']);
      expect(codesOf(check(1n))).toEqual(['BUDGET_OK']);
    });
  });
});

describe('budget-lite H2 (Owner 03/12, Q-9 = B): on its first check a request takes at most 20 % of the reserve', () => {
  const M = 1_000_000n;
  /** Base 200, reserve 20 (cap 4), nothing held or waiting; money in millions unless written whole. */
  const first = (
    used: bigint,
    costMinor: bigint,
    over: Partial<{ reserve: bigint; others: bigint; exempted: bigint; pending: bigint; judged: boolean }> = {},
  ) =>
    checkBudget({
      slice: {
        year: 2026,
        costMinor,
        pendingMinor: over.pending ?? 0n,
        budget: budget({ baseMinor: 200n * M, reserveMinor: over.reserve ?? 20n * M, spentMinor: used, heldMinor: 0n }),
      },
      applyReserveCap: over.judged ?? true,
      otherTicketCostMinor: over.others,
      exemptedTicketCostMinor: over.exempted,
    });

  const CAP = ['RESERVE_DRAW_OVER_CAP'];
  const OVER = ['OVER_RESERVE'];

  // Cases a to g of SPEC §3.2; in g the 13 of the earlier item are already in what is left of the base: 200 - 190 - 13.
  it.each([
    ['case a: within the base', 190n * M, 8n * M, {}, 'WITHIN_BASE', [], null],
    ['case b: within the cap', 190n * M, 12n * M, {}, 'USES_RESERVE', [], 2n * M],
    ['case c: over the cap', 190n * M, 15n * M, {}, 'BLOCKED', CAP, 5n * M],
    ['case d: over the reserve, not the cap too', 190n * M, 35n * M, {}, 'BLOCKED', OVER, null],
    ['case e: base already over', 203n * M, 2n * M, {}, 'USES_RESERVE', [], 2n * M],
    ['case f: base already over, over the cap', 203n * M, 4_500_000n, {}, 'BLOCKED', CAP, 4_500_000n],
    ['case g: other ticket items count', 203n * M, 2n * M, { others: 13n * M }, 'BLOCKED', CAP, 5n * M],
    ['a check made again', 190n * M, 15n * M, { judged: false }, 'USES_RESERVE', [], null],
    ['a reserve of nothing', 190n * M, 11n * M, { reserve: 0n }, 'BLOCKED', OVER, null],
    ['the whole cap, odd reserve', 200n * M, 4n * M, { reserve: 20_000_003n }, 'USES_RESERVE', [], 4n * M],
    ['one over the cap, odd reserve', 200n * M, 4_000_001n, { reserve: 20_000_003n }, 'BLOCKED', CAP, 4_000_001n],
    ['a cost of nothing', 250n * M, 0n, {}, 'WITHIN_BASE', [], null],
  ] as const)('%s', (_, used, cost, over, outcome, blockReasons, reserveDrawMinor) => {
    expect(first(used, cost, over)).toMatchObject({ outcome, blockReasons, reserveDrawMinor });
  });

  it('says how far over the base, never over the reserve, when only the cap blocks', () => {
    expect(first(190n * M, 15n * M)).toMatchObject({ overBaseByMinor: 5n * M, overByMinor: null, route: 'BLOCKED' });
  });

  it('VD-S6j: 0-cost item this year stays WITHIN_BASE with no cap block even when ticket items exceed cap and base is negative', () => {
    const result = first(200n * M, 0n, {
      reserve: 100n * M,
      pending: 10n * M,
      others: 30n * M,
      exempted: 30n * M,
    });
    expect(result).toMatchObject({
      outcome: 'WITHIN_BASE',
      blockReasons: [],
      overBaseByMinor: null,
      reserveDrawMinor: null,
    });
  });

  it('SPEC S6: exempted ticket items push a within-base item over cap (overBaseByMinor stays null) or keep it WITHIN_BASE within cap', () => {
    expect(first(190n * M, 2n * M, { others: 13n * M, exempted: 13n * M })).toMatchObject({
      outcome: 'BLOCKED',
      blockReasons: CAP,
      overBaseByMinor: null,
      overByMinor: null,
      reserveDrawMinor: 5n * M,
    });
    expect(first(190n * M, 2n * M, { reserve: 100n * M, others: 15n * M, exempted: 15n * M })).toMatchObject({
      outcome: 'WITHIN_BASE',
      blockReasons: [],
      overBaseByMinor: null,
      reserveDrawMinor: null,
    });
    expect(first(190n * M, 35n * M, { others: 15n * M, exempted: 15n * M })).toMatchObject({
      outcome: 'BLOCKED',
      blockReasons: OVER,
      reserveDrawMinor: null,
    });
  });
});

describe('the route of a check on the wire: the review by Finance is gone (AUDIT §3)', () => {
  it('tells a check made before that went to Finance as the spend approval it led to, or as blocked', () => {
    expect(wireRouteOf('FINANCE_REVIEW', 'WITHIN_BASE')).toBe('SPEND_APPROVAL');
    expect(wireRouteOf('FINANCE_REVIEW', 'USES_RESERVE')).toBe('SPEND_APPROVAL');
    expect(wireRouteOf('FINANCE_REVIEW', 'BLOCKED')).toBe('BLOCKED');
  });

  it('keeps the two routes of today as they are', () => {
    expect(wireRouteOf('BLOCKED', 'BLOCKED')).toBe('BLOCKED');
    expect(wireRouteOf('SPEND_APPROVAL', 'USES_RESERVE')).toBe('SPEND_APPROVAL');
  });
});

describe('QĐ-111an, S-1: the cost of a request is its amount in dong, as it stands', () => {
  it('takes an amount in dong as the cost, with nothing to convert', () => {
    expect(costInDong({ amountMinor: 254_000n, currency: 'VND' })).toEqual({ amountMinor: 254_000n, currency: 'VND' });
  });

  it('judges no amount left in another currency: nothing converts it, so the request has no cost to check', () => {
    expect(costInDong({ amountMinor: 1_000n, currency: 'USD' })).toBeNull();
  });
});

// D-11
describe('BudgetCheckRepo.pendingForItem SQL scope (QĐ-117k(1))', () => {
  const CC_ID = '00000000-0000-4000-8000-0000000000c1';
  const REQ_2 = '00000000-0000-4000-8000-000000000002';
  const TICKET_1 = '00000000-0000-4000-8000-000000000101';
  const TICKET_2 = '00000000-0000-4000-8000-000000000102';

  interface SqlNode {
    strings: readonly string[];
    values: readonly unknown[];
  }

  function flattenSql(part: SqlNode): { text: string; values: unknown[] } {
    let text = part.strings[0] ?? '';
    const flatValues: unknown[] = [];
    for (let i = 0; i < part.values.length; i += 1) {
      const val = part.values[i];
      if (val !== null && typeof val === 'object' && 'strings' in val && 'values' in val) {
        const sub = flattenSql(val as SqlNode);
        text += sub.text;
        flatValues.push(...sub.values);
      } else {
        text += '?';
        flatValues.push(val);
      }
      text += part.strings[i + 1] ?? '';
    }
    return { text, values: flatValues };
  }

  const buildRepo = () => {
    const captured: SqlNode[] = [];
    const queryRaw = jest.fn((strings: TemplateStringsArray, ...values: unknown[]) => {
      captured.push({ strings, values });
      return Promise.resolve([{ cost_center_id: CC_ID, year: 2026, total: 1_500_000n }]);
    });
    const repo = new BudgetCheckRepo({ $queryRaw: queryRaw } as unknown as PrismaService);
    return { repo, captured };
  };

  it('pendingFor emits no ticket exclusion and carries prior-year pending into currentYear via GREATEST', async () => {
    const { repo, captured } = buildRepo();

    expect(await repo.pendingFor(CC_ID, 2026, REQ_2, 2026)).toBe(1_500_000n);
    const { text, values } = flattenSql(captured[0]);

    expect(text).not.toContain('IS DISTINCT FROM');
    expect(text).not.toContain('ticket_position');
    expect(text).toContain('CROSS JOIN (SELECT ?::int AS year) cur');
    expect(text.match(/GREATEST\(y\.year, cur\.year\)/g)).toHaveLength(3);
    expect(values).toEqual([2026, CC_ID, 2026, REQ_2, REQ_2]);
  });

  it('pendingForItem with ticket = null (standalone) omits ticket exclusion', async () => {
    const { repo, captured } = buildRepo();

    await repo.pendingForItem(CC_ID, 2026, { id: REQ_2, ticket: null }, 2026);
    const { text, values } = flattenSql(captured[0]);

    expect(text).not.toContain('IS DISTINCT FROM');
    expect(values).toEqual([2026, CC_ID, 2026, REQ_2, REQ_2]);
  });

  it('pendingForItem with ticket emits same-ticket earlier-position exclusion only on branch 2', async () => {
    const { repo, captured } = buildRepo();

    await repo.pendingForItem(CC_ID, 2026, { id: REQ_2, ticket: { id: TICKET_1, position: 2 } }, 2026);
    const { text, values } = flattenSql(captured[0]);

    expect(text).toContain("s.kind = 'SPEND_APPROVAL' AND s.state IN ('PENDING', 'WAITING')");
    expect(text).toContain("r.state = 'AWAITING_SPEND_SUBMISSION' AND latest.outcome = 'USES_RESERVE'");
    expect(text).toContain("s.kind = 'SPEND_APPROVAL'");
    expect(text).toContain("a.decision = 'RETURNED'");
    expect(text).toContain('a.decided_at > latest.ran_at');
    expect(text).toContain('r.ticket_id IS DISTINCT FROM ?::uuid OR r.ticket_position >= ?::int');
    expect(values).toEqual([2026, CC_ID, 2026, REQ_2, REQ_2, TICKET_1, 2]);
  });

  it('pendingFor excludes approver-returned USES_RESERVE requests after latest.ran_at without adding bound params (QĐ-117k(2))', async () => {
    const { repo, captured } = buildRepo();

    await repo.pendingFor(CC_ID, 2026, null, 2027);
    const { text, values } = flattenSql(captured[0]);

    expect(text).toContain('JOIN access_request_steps s ON s.id = a.step_id');
    expect(text).toContain("AND s.kind = 'SPEND_APPROVAL'");
    expect(text).toContain("AND a.decision = 'RETURNED'");
    expect(text).toContain('AND a.decided_at > latest.ran_at');
    expect(values).toEqual([2027, CC_ID, 2026, null, null]);
  });

  it.each([
    {
      name: 'excludes earlier item of same ticket',
      row: { ticketId: TICKET_1, ticketPosition: 1 },
      caller: { ticketId: TICKET_1, position: 2 },
      included: false,
    },
    {
      name: 'includes later item of same ticket',
      row: { ticketId: TICKET_1, ticketPosition: 3 },
      caller: { ticketId: TICKET_1, position: 2 },
      included: true,
    },
    {
      name: 'includes item of another ticket',
      row: { ticketId: TICKET_2, ticketPosition: 1 },
      caller: { ticketId: TICKET_1, position: 2 },
      included: true,
    },
    {
      name: 'includes standalone item (ticket_id = NULL)',
      row: { ticketId: null, ticketPosition: null },
      caller: { ticketId: TICKET_1, position: 2 },
      included: true,
    },
  ])('predicate semantics: $name', ({ row, caller, included }) => {
    const matchesPredicate =
      row.ticketId !== caller.ticketId || (row.ticketPosition !== null && row.ticketPosition >= caller.position);
    expect(matchesPredicate).toBe(included);
  });
});
