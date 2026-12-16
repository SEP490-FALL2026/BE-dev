import { OffboardingHarness, type CaseWire } from '../../support/offboarding-harness';
import { pretendBusinessToday } from '../../support/pretend-today';

const h = new OffboardingHarness();

describe('the revocation deadline on an offboarding case detail', () => {
  beforeAll(async () => h.start(), 300_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  it('B-37 returns December 18 as the deadline when December 18 is the last working day', async () => {
    const today = '2026-12-15';
    pretendBusinessToday(h.ctx.app, today);
    jest.spyOn(h, 'today').mockReturnValue(today);
    const department = await h.departmentWithUnit('P-D2B-DEADLINE');
    await h.setItAdminInCharge(department, { employeeId: h.it1.employeeId, account: h.it1 });
    const person = await h.worker(department, 'D2B-DEADLINE');
    const record = await h.recordedCase(person, { lastWorkingDay: '2026-12-18' });

    const detail = h.dataOf<CaseWire>(await h.readCase(record.id).expect(200));

    expect(detail.revocation.dueOn).toBe('2026-12-18');
  }, 120_000);
});
