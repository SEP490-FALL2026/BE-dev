import { emptyIds, type DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 as fixture } from '../fixture/shared-demo-v5';
import { demoSteps } from '../seed-steps';
import { linkingBody, recordingBody, rejectionBody, noticeMove, noticeBody } from './notices.steps';

const ctx = { fixture, today: '2026-11-18' } as unknown as DemoRunContext;
const spec = (key: string) => fixture.notices.find((notice) => notice.key === key)!;

describe('personnel notices', () => {
  it('sends two notices that wait, two linked to recorded events, and two rejected', () => {
    expect(fixture.notices.map(({ key, sender, employee, handling }) => [key, sender, employee, handling])).toEqual([
      ['N01', 'NV-ENGH', 'NV-ENG5', undefined],
      ['N02', 'NV-DESH', 'NV-DES4', 'LINK'],
      ['N03', 'NV-DESH', 'NV-DES3', 'REJECT'],
      ['N04', 'NV-DESH', 'NV-DES2', undefined],
      ['N05', 'NV-FINH', 'NV-FIN2', 'LINK'],
      ['N06', 'NV-ENGH', 'NV-ENG2', 'REJECT'],
    ]);
  });
  it('leaves the extra departure notice pending with a date relative to the seed day', () => {
    expect(noticeBody(ctx, spec('N04'), 'e-des2')).toMatchObject({
      employeeId: 'e-des2',
      kind: 'DEPARTURE',
      proposedOn: '2026-11-28',
    });
    expect(noticeMove(spec('N04'), 'PENDING_VERIFICATION')).toBe('PRESENT');
  });
  it('links to the real event, records verification, and tags a rejection', () => {
    const link = linkingBody(ctx, spec('N02'), 'transfer-1');
    expect(link).toMatchObject({
      eventId: 'transfer-1',
      verification: { method: 'DIRECT_CONTACT' },
    });
    expect(link.verification.reference).toContain('[W8-N02]');
    expect(rejectionBody(ctx, spec('N03')).reason).toContain('[W8-N03]');
  });
  it('records a leave and its HR basis on today, with an approved return five days later (a notice the dataset does not use, kept for the route)', () => {
    expect(recordingBody(ctx, spec('N01'))).toMatchObject({
      grounds: { type: 'HR_DECISION', issuedOn: '2026-11-18' },
      event: { startedOn: '2026-11-18', approvedReturnOn: '2026-11-23' },
    });
  });
  it('sends the notice of a transfer to the department the person goes to, and tags every note', () => {
    const departmentIds = emptyIds();
    departmentIds.departments.set('FIN', 'dep-fin');
    const withIds = { ...ctx, ids: departmentIds };
    expect(noticeBody(withIds, spec('N02'), 'e-1')).toMatchObject({
      employeeId: 'e-1',
      kind: 'DEPARTMENT_TRANSFER_OUT',
      targetDepartmentId: 'dep-fin',
      proposedOn: '2026-11-19',
    });
    const notice = noticeBody(ctx, spec('N03'), 'e-2');
    expect(notice).toMatchObject({ employeeId: 'e-2', kind: 'DEPARTURE', proposedOn: '2026-11-21' });
    expect(notice.note).toMatch(/^\[W8-N03\]/);
  });
  it('handles a pending notice once, accepts recorded or rejected targets, and detects changed decisions', () => {
    expect(noticeMove(spec('N01'), 'PENDING_VERIFICATION')).toBe('PRESENT');
    expect(noticeMove(spec('N02'), 'PENDING_VERIFICATION')).toBe('HANDLE');
    expect(noticeMove(spec('N02'), 'RECORDED')).toBe('PRESENT');
    expect(noticeMove(spec('N03'), 'REJECTED')).toBe('PRESENT');
    expect(noticeMove(spec('N03'), 'RECORDED')).toBe('CONFLICT');
  });
  it('runs after the personnel events the notices are about', () => {
    const keys = demoSteps(fixture).map(({ key }) => key);
    expect(keys.indexOf('personnel.notices')).toBeGreaterThan(keys.indexOf('personnel.events'));
    expect(keys).not.toContain('personnel.notice');
  });
});
