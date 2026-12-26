import { carryCases, carryPeriodStart } from '../../../../test/support/d6-carry-cases';
import { carryStartOf, seatsToCarry } from './assignment.policy';

describe('VD-G7c policy for renewal carry dates', () => {
  it.each(carryCases.map((row, index) => [index + 1, row] as const))('checks case %s', (_index, row) => {
    const seat = {
      validFrom: row.validFrom,
      grantedOn: row.grantedOn,
      validUntil: row.validUntil,
      expectedEndDate: null,
    };
    const held = seatsToCarry([seat], carryPeriodStart);
    expect(held).toEqual(row.nextFrom === null ? [] : [seat]);
    if (row.nextFrom !== null) expect(carryStartOf(seat, carryPeriodStart)).toBe(row.nextFrom);
  });
});
