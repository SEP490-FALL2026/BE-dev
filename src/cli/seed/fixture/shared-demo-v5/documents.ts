import type { DemoFixture } from '../demo-fixture.types';

/*
 * The vendor contracts and the purchase invoices W8-INV-01…10 (SEED-TABLE §3.12, §3.14). Four invoices are confirmed (01, 02, 03, 09), four wait for
 * Finance (04, 05, 06, 10), two were returned (07, 08). The simulated reader finds, in the marker of each PDF:
 * - 04, 05: everything, in Vietnamese figures in dong, equal to what IT enters ⟹ every field `VERIFIED`, the reconciliation matches;
 * - 06, 02: a field to check (`$` with another currency code on the page; a period that starts on the 2nd; a currency that is not dong);
 * - 01, 07: figures that differ from what IT enters (the reconciliation shows the difference; 01 was confirmed, so Finance's sheet is the snapshot of
 *   that day); 08: the service is unavailable ⟹ the reading fails; 03: the PDF cannot be read ⟹ `NOT_READABLE`; 09, 10: nobody asked for a reading.
 * An invoice that pays for seats bought one by one (SEED-TABLE "mua seat") is an invoice of the period here: no Request of the dataset buys seats.
 * W9-INV-11/12 wait for the one-touch demo without a mismatch; W9-INV-13 is confirmed with one deliberate quantity discrepancy (SBF-11a).
 */
export const DOCUMENTS_V5: Pick<DemoFixture, 'contracts' | 'invoices'> = {
  contracts: [
    {
      number: 'W8-HD-MS-01',
      name: 'Hợp đồng Microsoft (365 và Office)',
      application: 'm365',
      subscriptions: ['m365'],
      lots: ['m365-office-stock', 'm365-visio-stock'],
    },
    {
      number: 'W8-HD-ADB-01',
      name: 'Hợp đồng Adobe (Creative Cloud for teams)',
      application: 'adobe',
      subscriptions: ['adobe'],
    },
    { number: 'W8-HD-FIG-01', name: 'Hợp đồng Figma (Professional)', application: 'figma', subscriptions: ['figma'] },
    { number: 'W8-HD-SLK-01', name: 'Hợp đồng Slack (Pro)', application: 'slack', subscriptions: ['slack'] },
    { number: 'W8-HD-ATL-01', name: 'Hợp đồng Atlassian (Jira)', application: 'jira', subscriptions: ['jira'] },
  ],
  invoices: [
    {
      number: 'W8-INV-01',
      subscription: 'm365',
      quantity: 12,
      target: 'CONFIRMED',
      reading: {
        outcome: 'OK',
        currency: 'VND',
        issuedOn: '{today}',
        period: '{month}',
        quantity: '10',
        unitPrice: '320.000',
        amount: '3.200.000',
      },
    },
    {
      number: 'W8-INV-02',
      subscription: 'jira',
      quantity: 8,
      target: 'CONFIRMED',
      reading: {
        outcome: 'OK',
        currency: '€',
        issuedOn: '{today}',
        period: '{from} - {to}',
        quantity: '8',
        unitPrice: '7.60',
        amount: '60.80',
      },
    },
    {
      number: 'W8-INV-03',
      lot: 'm365-visio-stock',
      quantity: 3,
      target: 'CONFIRMED',
      reading: { outcome: 'UNREADABLE' },
    },
    {
      number: 'W8-INV-04',
      subscription: 'figma',
      quantity: 8,
      target: 'SUBMITTED',
      reading: {
        outcome: 'OK',
        currency: 'VND',
        issuedOn: '{today}',
        period: '{month}',
        quantity: '8',
        unitPrice: '375.000',
        amount: '3.000.000',
      },
    },
    {
      number: 'W8-INV-05',
      subscription: 'adobe',
      quantity: 4,
      target: 'SUBMITTED',
      reading: {
        outcome: 'OK',
        currency: 'VND',
        issuedOn: '{today}',
        period: '{month}',
        quantity: '4',
        unitPrice: '1.500.000',
        amount: '6.000.000',
      },
    },
    {
      number: 'W8-INV-06',
      subscription: 'canva',
      quantity: 6,
      target: 'SUBMITTED',
      reading: {
        outcome: 'OK',
        currency: '$',
        issuedOn: '03 May 2018',
        period: '{month}',
        quantity: '6',
        unitPrice: '250.000',
        amount: '1.500.000',
        note: 'Tiền tệ ghi $ (USD hoặc CAD)',
      },
    },
    {
      number: 'W8-INV-07',
      subscription: 'slack',
      quantity: 10,
      target: 'RETURNED',
      reading: {
        outcome: 'OK',
        currency: 'VND',
        issuedOn: '{today}',
        period: '{month}',
        quantity: '9',
        unitPrice: '220.000',
        amount: '1.980.000',
      },
    },
    {
      number: 'W8-INV-08',
      subscription: 'chatgpt',
      quantity: 3,
      target: 'RETURNED',
      reading: { outcome: 'UNAVAILABLE' },
    },
    { number: 'W8-INV-09', request: 'R39', quantity: 1, target: 'CONFIRMED' },
    { number: 'W8-INV-10', request: 'R25', quantity: 1, target: 'SUBMITTED' },
    {
      number: 'W9-INV-11',
      subscription: 'zoom',
      quantity: 6,
      target: 'SUBMITTED',
      nonDeductibleTaxAmount: '240000',
      reading: {
        outcome: 'OK',
        currency: 'VND',
        issuedOn: '{today}',
        period: '{month}',
        quantity: '6',
        unitPrice: '400.000',
        amount: '2.400.000',
        note: 'Thuế GTGT 10%: 240.000 đ; Tổng cộng: 2.640.000 đ',
      },
    },
    {
      number: 'W9-INV-12',
      subscription: 'github',
      quantity: 8,
      target: 'SUBMITTED',
      exchange: {
        currency: 'USD',
        rate: '26350',
        unitPriceAmount: '3.75',
        netOriginalAmount: '30.00',
      },
      reading: {
        outcome: 'OK',
        currency: 'USD',
        issuedOn: '{today}',
        period: '{month}',
        quantity: '8',
        unitPrice: '3.75',
        amount: '30.00',
      },
    },
    // SBF-11a: the first invoice of this pool deliberately bills one seat more than bought.
    { number: 'W9-INV-13', subscription: 'google-workspace', quantity: 11, target: 'CONFIRMED' },
  ],
};
