import type { DemoBudgetLine, DemoFixture } from '../demo-fixture.types';

const line = (
  software: string,
  plan: string,
  seats: number,
  monthlyPrice: number,
  months: number,
  reason: string,
): DemoBudgetLine => ({ software, plan, seats, monthlyPrice, months, reason });

/*
 * Ngân sách đợt 8 (SEED-TABLE §2, §3.9): mỗi Cost Center một phiên bản APPROVED của năm Y (ENG 90tr, DES 52tr, FIN 14tr, ITO 25tr),
 * trần năm 6 tỷ, dự phòng kho 300 triệu. Kỳ Y+1 mở với bốn trạng thái đề xuất. Thẻ "[W8]" trong lý do để nhận ra dữ liệu demo.
 */
export const SHARED_DEMO_V5_FINANCE: Pick<
  DemoFixture,
  | 'taxProfiles'
  | 'cycle'
  | 'nextCycle'
  | 'afterNextCycle'
  | 'budgets'
  | 'nextYear'
  | 'budgetLines'
  | 'budgetAdjustments'
> = {
  taxProfiles: [
    { application: 'figma', group: 'T2', lines: [{ taxType: 'VAT', ratePercent: '10', deductible: true }] },
    { application: 'm365', group: 'T2', lines: [{ taxType: 'VAT', ratePercent: '10', deductible: true }] },
    { application: 'adobe', group: 'T2', lines: [{ taxType: 'VAT', ratePercent: '10', deductible: true }] },
    { application: 'jira', group: 'T2', lines: [{ taxType: 'VAT', ratePercent: '10', deductible: true }] },
    { application: 'zoom', group: 'T3', lines: [{ taxType: 'VAT', ratePercent: '10', deductible: true }] },
  ],
  cycle: {
    annualCeiling: '6000000000',
    sharedPoolReserve: '300000000',
    submissionOffsetDays: 0,
    decisionOffsetDays: 10,
    open: true,
  },
  nextCycle: {
    annualCeiling: '500000000',
    sharedPoolReserve: '50000000',
    submissionOffsetDays: 0,
    decisionOffsetDays: 45,
    open: true,
  },
  afterNextCycle: {
    annualCeiling: '600000000',
    sharedPoolReserve: '60000000',
    submissionOffsetDays: 365,
    decisionOffsetDays: 380,
    open: true,
  },
  budgets: [
    { department: 'ENG', base: '90000000', note: '[W8] phiên bản APPROVED năm Y' },
    { department: 'DES', base: '52000000', tight: true, note: '[W8] sát mức: dùng dự phòng, có Request bị chặn' },
    { department: 'FIN', base: '14000000', tight: true, note: '[W8] nhỏ: có Request bị chặn' },
    { department: 'ITO', base: '25000000', light: 'GREEN', note: '[W8] từ baseline (không có trưởng phòng)' },
  ],
  // Kỳ Y+1 (đã khóa vì có phiên bản đã gửi): ENG đã trình (SUBMITTED), FIN gửi CEO (VERSION_SENT), ITO từ baseline (VERSION_SENT).
  // DES bị Finance trả (RETURNED) nằm ở kỳ Y+2, kỳ còn mở, để trưởng phòng sửa và gửi lại được (đề xuất chỉ gửi lại khi kỳ mở).
  nextYear: [
    { department: 'ENG', requestedAmount: '100000000', base: '100000000', stage: 'PROPOSAL_SUBMITTED' },
    {
      department: 'DES',
      afterNext: true,
      requestedAmount: '60000000',
      base: '60000000',
      stage: 'PROPOSAL_RETURNED',
      reason: 'Cần giải trình thêm dòng Figma trước khi lập phiên bản.',
    },
    // FIN and ITO ask for what their baseline seats cost for a year (`fromBaselineSeats`), so approving next year never shows a negative remaining by construction.
    { department: 'FIN', requestedAmount: '0', base: '0', stage: 'VERSION_SENT', fromBaselineSeats: true },
    // ITO has no head: Finance builds its version from the baseline once the cycle is locked (D-14).
    { department: 'ITO', requestedAmount: '0', base: '0', stage: 'VERSION_SENT', fromBaselineSeats: true },
  ],
  // SBF-11 (SEED-TABLE §3.9, ENG and DES): the supplement waits for the spending approver; the transfer was approved. There is no draft of an adjustment
  // any more (asking sends it), so the row "DRAFT" of the table has no state to stand for.
  budgetAdjustments: [
    {
      key: 'ADJ-ENG',
      kind: 'SUPPLEMENT',
      to: 'ENG',
      amount: '5000000',
      reason: 'Bổ sung cho gia hạn Jira và GitHub của phòng Kỹ thuật.',
    },
    {
      key: 'ADJ-DES',
      kind: 'TRANSFER',
      from: 'ENG',
      to: 'DES',
      amount: '5000000',
      reason: 'Chuyển phần Kỹ thuật chưa dùng sang phòng Thiết kế cho gói Adobe.',
      decision: 'APPROVE',
    },
  ],
  budgetLines: {
    ENG: [line('Microsoft 365', 'Business Standard', 9, 320000, 12, '[W8] nhu cầu phòng')],
    DES: [line('Figma', 'Professional', 6, 375000, 12, '[W8] thiết kế')],
    FIN: [line('Microsoft 365', 'Business Standard', 2, 320000, 12, '[W8] kế toán')],
    ITO: [line('Jira', 'Standard', 5, 190000, 12, '[W8] vận hành IT')],
  },
};
