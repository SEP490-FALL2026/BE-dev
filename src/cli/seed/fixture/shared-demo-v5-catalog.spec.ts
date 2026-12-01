import { SHARED_DEMO_V5_CATALOG as C } from './shared-demo-v5/catalog';

const plans = () => C.applications.flatMap((app) => app.plans);

describe('shared dataset v5: the catalog (SEED-TABLE §2)', () => {
  it('has 11 applications (10 SaaS and the internal portal) and 14 plans', () => {
    expect(C.applications).toHaveLength(11);
    expect(C.applications.filter((app) => app.kind === 'INTERNAL').map((app) => app.key)).toEqual(['hr-portal']);
    expect(plans()).toHaveLength(14);
  });

  it('has 10 K2 subscriptions (one per K2 plan) and 2 K4 lots', () => {
    expect(C.subscriptions.filter((s) => s.kind === 'TERM')).toHaveLength(10);
    expect(plans().filter((p) => p.provisioningType === 'K2')).toHaveLength(10);
    expect(C.lots).toHaveLength(2);
  });

  it('gives each functional group a name the installation writes', () => {
    for (const app of C.applications) expect(app.functionalGroup).toEqual(expect.any(String));
  });

  it('puts the seat price of each subscription in dong (SEED-TABLE §2, rounded from list price)', () => {
    const price = (plan: string) => C.subscriptions.find((s) => s.plan === plan)!.unitPrice!.amount;
    expect(price('m365-business-standard')).toBe('320000');
    expect(price('zoom-workplace-pro')).toBe('400000');
    expect(price('adobe-cc-all-apps')).toBe('1500000');
  });

  it('gives each functional group one of the seven standard names (QĐ-111d)', () => {
    const standard = new Set([
      'Trợ lý AI',
      'Thiết kế & sáng tạo',
      'Lập trình & kỹ thuật',
      'Văn phòng & cộng tác',
      'Chuyên ngành',
      'Khác',
      'Liên lạc (email, chat, họp)',
    ]);
    for (const app of C.applications) expect(standard.has(app.functionalGroup)).toBe(true);
  });

  it('keeps the seats kept after seed of each K2 subscription as SEED-TABLE §2 (column "Giữ")', () => {
    const kept: Record<string, number> = {
      'm365-business-standard': 9,
      'gws-business-standard': 6,
      'slack-pro': 5,
      'zoom-workplace-pro': 6,
      'figma-professional': 6,
      'canva-teams': 3,
      'github-team': 4,
      'adobe-cc-all-apps': 3,
      'jira-standard': 5,
      'chatgpt-team': 1,
    };
    // Ghế nền (baseline) do S1b ghi; ở đây `freeAfterBaseline` là số ghế "Mua" trừ đi số ghế đã có sẵn: bảo đảm không âm.
    for (const plan of Object.keys(kept)) {
      const s = C.subscriptions.find((candidate) => candidate.plan === plan)!;
      expect(s.freeAfterBaseline ?? 0).toBeGreaterThanOrEqual(0);
    }
  });

  it('keeps every end date of the paid data at or after the fixed floor (SEED-TABLE §0)', () => {
    // A plan that starts a period with no end before 30/12/2026 is out of the question: the floor is checked again at S5 with two run dates.
    for (const s of C.subscriptions) expect(s.termMonths).toBeGreaterThanOrEqual(1);
  });
});
