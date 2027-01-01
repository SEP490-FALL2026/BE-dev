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
      number: 'W8-HD-CLD-01',
      name: 'Hợp đồng Anthropic (Claude Team)',
      application: 'claude',
      subscriptions: ['claude'],
    },
    { number: 'W8-HD-FIG-01', name: 'Hợp đồng Figma (Professional)', application: 'figma', subscriptions: ['figma'] },
    { number: 'W8-HD-GHB-01', name: 'Hợp đồng GitHub (Team)', application: 'github', subscriptions: ['github'] },
    { number: 'W8-HD-ATL-01', name: 'Hợp đồng Atlassian (Jira)', application: 'jira', subscriptions: ['jira'] },
  ],
  invoices: [
    {
      number: 'W8-INV-01',
      subscription: 'm365',
      quantity: 12,
      serviceMonthOffset: -1,
      target: 'CONFIRMED',
      reading: {
        outcome: 'OK',
        currency: 'VND',
        issuedOn: '{today}',
        period: '{month}',
        quantity: '12',
        unitPrice: '313.000',
        amount: '3.756.000',
      },
    },
    {
      number: 'W8-INV-02',
      subscription: 'jira',
      quantity: 8,
      serviceMonthOffset: -1,
      target: 'CONFIRMED',
      reading: {
        outcome: 'OK',
        currency: '€',
        issuedOn: '{today}',
        period: '{from} - {to}',
        quantity: '8',
        unitPrice: '8.65',
        amount: '69.20',
      },
    },
    {
      number: 'W8-INV-03',
      lot: 'm365-visio-stock',
      quantity: 3,
      target: 'SUBMITTED',
      reading: { outcome: 'UNREADABLE' },
    },
    {
      number: 'W8-INV-04',
      subscription: 'figma',
      quantity: 9,
      target: 'SUBMITTED',
      reading: {
        outcome: 'OK',
        currency: 'VND',
        issuedOn: '{today}',
        period: '{month}',
        quantity: '9',
        unitPrice: '500.000',
        amount: '4.375.000',
      },
    },
    {
      number: 'W8-INV-05',
      subscription: 'claude',
      quantity: 6,
      target: 'SUBMITTED',
      reading: {
        outcome: 'OK',
        currency: 'VND',
        issuedOn: '{today}',
        period: '{month}',
        quantity: '6',
        unitPrice: '625.000',
        amount: '8.750.000',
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
        unitPrice: '625.000',
        amount: '3.750.000',
        note: 'Tiền tệ ghi $ (USD hoặc CAD)',
      },
    },
    {
      number: 'W8-INV-07',
      subscription: 'github',
      quantity: 8,
      target: 'RETURNED',
      reading: {
        outcome: 'OK',
        currency: 'VND',
        issuedOn: '{today}',
        period: '{month}',
        quantity: '7',
        unitPrice: '100.000',
        amount: '700.000',
      },
    },
    {
      number: 'W8-INV-08',
      subscription: 'chatgpt',
      quantity: 5,
      target: 'RETURNED',
      reading: { outcome: 'UNAVAILABLE' },
    },
    { number: 'W8-INV-09', request: 'R39', quantity: 1, target: 'SUBMITTED' },
    { number: 'W8-INV-10', request: 'R25', quantity: 1, target: 'SUBMITTED' },
    {
      number: 'W9-INV-11',
      subscription: 'm365',
      quantity: 12,
      target: 'SUBMITTED',
      nonDeductibleTaxAmount: '375600',
      reading: {
        outcome: 'OK',
        currency: 'VND',
        issuedOn: '{today}',
        period: '{month}',
        quantity: '12',
        unitPrice: '313.000',
        amount: '3.756.000',
        note: 'Thuế GTGT 10%: 375.600 đ; Tổng cộng: 4.131.600 đ',
      },
    },
    {
      number: 'W9-INV-12',
      subscription: 'github',
      quantity: 8,
      target: 'SUBMITTED',
      exchange: {
        currency: 'USD',
        rate: '25000',
        unitPriceAmount: '4.00',
        netOriginalAmount: '32.00',
      },
      reading: {
        outcome: 'OK',
        currency: 'USD',
        issuedOn: '{today}',
        period: '{month}',
        quantity: '8',
        unitPrice: '4.00',
        amount: '32.00',
      },
    },
    // Deliberate quantity discrepancies: W9-INV-13 & W9-INV-16 stay OPEN; W9-INV-14 & W9-INV-15 are closed by Finance (VD-8).
    {
      number: 'W9-INV-13',
      subscription: 'google-workspace',
      quantity: 11,
      serviceMonthOffset: -1,
      target: 'CONFIRMED',
    },
    { number: 'W9-INV-16', subscription: 'canva', quantity: 7, serviceMonthOffset: -1, target: 'CONFIRMED' },
    {
      number: 'W9-INV-14',
      subscription: 'figma',
      quantity: 10,
      serviceMonthOffset: -1,
      target: 'CONFIRMED',
      closeDiscrepancy: {
        outcome: 'EXPLAINED',
        reason: 'Đã đối chiếu với nhà phân phối: bổ sung 1 ghế dùng thử ngắn hạn trong kỳ.',
      },
    },
    {
      number: 'W9-INV-15',
      subscription: 'chatgpt',
      quantity: 6,
      serviceMonthOffset: -1,
      target: 'CONFIRMED',
      closeDiscrepancy: {
        outcome: 'EXPLAINED',
        reason: 'Đã xác nhận chênh lệch 1 ghế chuyển đổi gói trong tháng trước và chốt hồ sơ.',
      },
    },
    {
      number: 'W9-INV-17',
      subscription: 'jira',
      quantity: 8,
      target: 'SUBMITTED',
      unrelatedSeller: true,
      reading: {
        outcome: 'OK',
        currency: 'VND',
        issuedOn: '{today}',
        period: '{month}',
        quantity: '8',
        unitPrice: '212.000',
        amount: '1.696.000',
      },
    },
  ],
};
