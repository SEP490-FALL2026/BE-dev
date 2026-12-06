import { overdueRecipientsOf } from './revocation-overdue-recipient.policy';

describe('overdueRecipientsOf', () => {
  const usableItAdmins = new Set(['claimer', 'responsible', 'other']);

  it('notifies a usable claimer first', () => {
    expect(
      overdueRecipientsOf({ claimerEmployeeId: 'claimer', responsibleEmployeeId: 'responsible', usableItAdmins }),
    ).toEqual(['claimer']);
  });

  it('uses the usable department IT Admin if the claimer is unavailable', () => {
    expect(
      overdueRecipientsOf({ claimerEmployeeId: 'unusable', responsibleEmployeeId: 'responsible', usableItAdmins }),
    ).toEqual(['responsible']);
  });

  it('notifies all usable IT Admins when neither named recipient can receive it', () => {
    expect(overdueRecipientsOf({ claimerEmployeeId: null, responsibleEmployeeId: 'unusable', usableItAdmins })).toEqual(
      [...usableItAdmins],
    );
  });
});
