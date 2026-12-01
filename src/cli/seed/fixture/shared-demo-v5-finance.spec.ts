import { SHARED_DEMO_V5_FINANCE as F } from './shared-demo-v5/finance';

describe('shared dataset v5: the budget (SEED-TABLE §2, §3.9)', () => {
  it('has the annual ceiling 6,0 tỷ and the warehouse reserve 300 triệu on the cycle of the year', () => {
    expect(F.cycle.annualCeiling).toBe('6000000000');
    expect(F.cycle.sharedPoolReserve).toBe('300000000');
  });

  it('gives one approved budget of the year per cost centre, with the amounts of SEED-TABLE §2', () => {
    const base = (dept: string) => F.budgets.find((b) => b.department === dept)!.base;
    expect(F.budgets).toHaveLength(4);
    expect(base('ENG')).toBe('90000000');
    expect(base('DES')).toBe('52000000');
    expect(base('FIN')).toBe('14000000');
    expect(base('ITO')).toBe('25000000');
  });

  it('opens the cycle of the next year (Y+1) with one proposal per state of §3.9', () => {
    const states = F.nextYear.map((n) => n.stage).sort();
    expect(F.nextCycle.open).toBe(true);
    // ENG: proposal waiting for Finance; DES: proposal given back by Finance; FIN: version sent; ITO: version built from the baseline.
    expect(states).toEqual(['PROPOSAL_RETURNED', 'PROPOSAL_SUBMITTED', 'VERSION_SENT', 'VERSION_SENT']);
  });

  it('builds the ITO budget of the next year from the baseline: the department has no head (D-14)', () => {
    const ito = F.nextYear.find((n) => n.department === 'ITO');
    expect(ito?.stage).toBe('VERSION_SENT');
    expect(F.budgets.find((b) => b.department === 'ITO')?.light).toBe('GREEN');
  });

  it('sets the light of DES (YELLOW); FIN and ENG take their light from the figures, not from a fixed light (SEED-TABLE §3.9)', () => {
    // Đèn kỳ chốt "RED" của FIN là kết quả tính từ số liệu (base nhỏ), không phải `light` ghi cố định: fixture không đặt `light` cho FIN.
    expect(F.budgets.find((b) => b.department === 'DES')?.light).toBe('YELLOW');
    expect(F.budgets.find((b) => b.department === 'FIN')?.light).toBeUndefined();
  });

  it('keeps the budget file of each department with lines in the BM-10 file (same keys as the budgets)', () => {
    for (const b of F.budgets) expect(F.budgetLines[b.department]).toBeDefined();
  });
});
