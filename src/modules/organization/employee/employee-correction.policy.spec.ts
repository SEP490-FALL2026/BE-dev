import {
  contractEndReason,
  correctionOf,
  workEmailToCheck,
  type CorrectionCurrent,
} from './employee-correction.policy';

describe('employee-correction.policy (what a correction of the official fields changes and refuses, QĐ-82m, QĐ-87a, QĐ-87e)', () => {
  const current: CorrectionCurrent = {
    fullName: 'Nguyễn Văn A',
    workEmail: 'a@example.com',
    employmentType: 'STAFF',
    hireDate: '2026-12-01',
    jobTitle: null,
  };
  const facts = { today: '2026-10-30', workEmailTaken: false };

  describe('the end of the contract of a person with a term (R-38, INV-07)', () => {
    const intern: CorrectionCurrent = { ...current, employmentType: 'INTERN', contractEndDate: '2027-01-31' };

    it('says why a contract end cannot be kept: staff has none, and it is never before the hire date', () => {
      const base = { employmentType: 'INTERN' as const, hireDate: '2026-12-01', contractEndDate: '2027-01-31' };

      expect(contractEndReason(base)).toBeNull();
      expect(contractEndReason({ ...base, contractEndDate: '2026-12-01' })).toBeNull();
      expect(contractEndReason({ ...base, contractEndDate: '2026-11-30' })).toBe('CONTRACT_END_BEFORE_HIRE');
      expect(contractEndReason({ ...base, contractEndDate: null })).toBeNull();
      expect(contractEndReason({ ...base, employmentType: 'STAFF' })).toBe('CONTRACT_END_NOT_APPLICABLE');
      expect(contractEndReason({ ...base, employmentType: 'STAFF', contractEndDate: null })).toBeNull();
    });

    it('gives a person with a term the end of their contract, and notes it after the hire date', () => {
      const result = correctionOf(
        { ...current, employmentType: 'CONTRACTOR' },
        { contractEndDate: '2027-02-28', hireDate: '2026-12-15' },
        facts,
      );

      expect(Object.keys(result.changes)).toEqual(['hireDate', 'contractEndDate']);
      expect(result.changes).toEqual({ hireDate: '2026-12-15', contractEndDate: '2027-02-28' });
      expect(result.before).toEqual({ hireDate: '2026-12-01', contractEndDate: null });
      expect(result.reasons).toEqual([]);
    });

    it('clears it with null, and changes nothing when it is the day already on the record', () => {
      expect(correctionOf(intern, { contractEndDate: null }, facts).changes).toEqual({ contractEndDate: null });
      expect(correctionOf(intern, { contractEndDate: '2027-01-31' }, facts).changes).toEqual({});
    });

    it('refuses an end for staff, a change to staff that keeps one, an end before the hire date and a hire date moved past it', () => {
      expect(correctionOf(current, { contractEndDate: '2027-01-31' }, facts).reasons).toEqual([
        { field: 'contractEndDate', code: 'CONTRACT_END_NOT_APPLICABLE' },
      ]);
      expect(correctionOf(intern, { employmentType: 'STAFF' }, facts).reasons).toEqual([
        { field: 'contractEndDate', code: 'CONTRACT_END_NOT_APPLICABLE' },
      ]);
      expect(correctionOf(intern, { employmentType: 'STAFF', contractEndDate: null }, facts).reasons).toEqual([]);
      expect(correctionOf(intern, { contractEndDate: '2026-11-30' }, facts).reasons).toEqual([
        { field: 'contractEndDate', code: 'CONTRACT_END_BEFORE_HIRE' },
      ]);
      expect(correctionOf(intern, { hireDate: '2027-02-15' }, facts).reasons).toEqual([
        { field: 'contractEndDate', code: 'CONTRACT_END_BEFORE_HIRE' },
      ]);
    });
  });

  describe('correctionOf', () => {
    it('changes nothing when every value given is the one on the record, and keeps the email as it was typed', () => {
      const result = correctionOf(
        current,
        { fullName: 'Nguyễn Văn A', workEmail: ' A@Example.com ', jobTitle: '' },
        facts,
      );

      expect(result.changes).toEqual({});
      expect(result.before).toEqual({});
      expect(result.reasons).toEqual([]);
      expect(result.typedWorkEmail).toBe('A@Example.com');
    });

    it('notes what was and what is, field by field, in the order of the screen', () => {
      const result = correctionOf(
        current,
        { jobTitle: '  Kế toán ', hireDate: '2026-11-15', workEmail: null, employmentType: 'INTERN', fullName: 'B' },
        facts,
      );

      expect(Object.keys(result.changes)).toEqual(['fullName', 'employmentType', 'workEmail', 'hireDate', 'jobTitle']);
      expect(result.changes).toEqual({
        fullName: 'B',
        employmentType: 'INTERN',
        workEmail: null,
        hireDate: '2026-11-15',
        jobTitle: 'Kế toán',
      });
      expect(result.before).toEqual({
        fullName: 'Nguyễn Văn A',
        employmentType: 'STAFF',
        workEmail: 'a@example.com',
        hireDate: '2026-12-01',
        jobTitle: null,
      });
      expect(result.reasons).toEqual([]);
    });

    it('refuses a work email somebody else has, and still notes it as the change asked for', () => {
      const result = correctionOf(current, { workEmail: 'b@example.com' }, { ...facts, workEmailTaken: true });

      expect(result.reasons).toEqual([{ field: 'workEmail', code: 'WORK_EMAIL_TAKEN' }]);
      expect(result.changes).toEqual({ workEmail: 'b@example.com' });
    });

    it.each([
      ['a hire date that has come cannot move', '2026-10-30', '2026-12-01', 'HIRE_DATE_LOCKED'],
      ['a hire date that is past cannot move', '2026-10-01', '2026-12-01', 'HIRE_DATE_LOCKED'],
      ['a new hire date cannot be in the past', '2026-12-01', '2026-10-29', 'HIRE_DATE_IN_PAST'],
    ])('refuses it: %s', (_label, hireDate, asked, code) => {
      const result = correctionOf({ ...current, hireDate }, { hireDate: asked }, facts);

      expect(result.reasons).toEqual([{ field: 'hireDate', code }]);
      expect(result.changes).toEqual({});
    });

    it('VD-S12f keeps HIRE_DATE_LOCKED on PATCH /employees/:id when hireDate has passed', () => {
      const result = correctionOf(
        { ...current, hireDate: '2026-12-16' },
        { hireDate: '2026-12-15' },
        { today: '2026-12-31', workEmailTaken: false },
      );

      expect(result.reasons).toEqual([{ field: 'hireDate', code: 'HIRE_DATE_LOCKED' }]);
      expect(result.changes).toEqual({});
    });

    it('lets a hire date that has not come move to today or later', () => {
      expect(correctionOf(current, { hireDate: '2026-10-30' }, facts).changes).toEqual({ hireDate: '2026-10-30' });
    });

    it('bounds the job title by characters of its display form, clears it when blank, and leaves a title the same as it is', () => {
      const titled = { ...current, jobTitle: 'Kế toán' };

      expect(correctionOf(current, { jobTitle: 'x'.repeat(256) }, facts).reasons).toEqual([
        { field: 'jobTitle', code: 'JOB_TITLE_TOO_LONG' },
      ]);
      expect(correctionOf(current, { jobTitle: 'x'.repeat(255) }, facts).reasons).toEqual([]);
      expect(correctionOf(titled, { jobTitle: '   ' }, facts).changes).toEqual({ jobTitle: null });
      expect(correctionOf(titled, { jobTitle: 'Kế  toán' }, facts).changes).toEqual({});
    });
  });

  describe('workEmailToCheck', () => {
    it.each([
      ['no email asked', undefined, 'a@example.com', null],
      ['the same email in another case', 'A@EXAMPLE.com', 'a@example.com', null],
      ['the email cleared', null, 'a@example.com', null],
      ['an email that does not read as one', 'nope', 'a@example.com', null],
      ['another email', ' B@Example.com ', 'a@example.com', 'b@example.com'],
      ['an email on a record without one', 'b@example.com', null, 'b@example.com'],
    ])('is %s', (_label, asked, onRecord, expected) => {
      expect(workEmailToCheck(asked, onRecord)).toBe(expected);
    });
  });
});
