export const carryPeriodStart = '2026-12-01';

export const carryCases = [
  { validFrom: '2026-11-05', grantedOn: '2026-11-05', validUntil: null, nextFrom: '2026-12-01', cancelled: false },
  { validFrom: '2026-11-25', grantedOn: '2026-12-10', validUntil: null, nextFrom: '2026-12-10', cancelled: false },
  { validFrom: '2026-12-01', grantedOn: null, validUntil: null, nextFrom: '2026-12-01', cancelled: true },
  { validFrom: '2026-12-10', grantedOn: null, validUntil: null, nextFrom: '2026-12-10', cancelled: true },
  { validFrom: '2026-12-10', grantedOn: '2026-12-12', validUntil: null, nextFrom: '2026-12-12', cancelled: false },
  { validFrom: '2026-11-25', grantedOn: '2026-12-10', validUntil: '2026-12-08', nextFrom: null, cancelled: false },
  {
    validFrom: '2026-11-25',
    grantedOn: '2026-12-10',
    validUntil: '2026-12-25',
    nextFrom: '2026-12-10',
    cancelled: false,
  },
  { validFrom: '2026-12-10', grantedOn: '2026-12-10', validUntil: '2026-12-25', nextFrom: null, cancelled: false },
] as const;
