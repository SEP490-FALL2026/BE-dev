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
 * trần năm 6 tỷ, dự phòng kho 300 triệu. Kỳ Y+1 mở với ba đề xuất đã nộp, rồi được khóa (không phiên bản, không kỳ Y+2). Thẻ "[W8]" trong lý do để nhận ra dữ liệu demo.
 */
export const SHARED_DEMO_V5_FINANCE: Pick<
  DemoFixture,
  'taxProfiles' | 'cycle' | 'nextCycle' | 'budgets' | 'nextYear' | 'budgetLines' | 'budgetAdjustments'
> = {
  // Owner 02/12/2026: v5 khai không hồ sơ thuế nào. Nhà cung cấp chưa có hồ sơ thì không ước tính thuế: thẻ duyệt, màn xem trước, thuê bao và route ước tính
  // trả `NO_PROFILE` với số thuế ước tính bằng 0 (Owner 03/12/2026, thay một phần `QĐ-60b`); kiểm tra ngân sách và khoản cam kết vẫn theo giá chưa thuế (`QĐ-97d`); Finance ghi dòng thuế theo chứng từ khi xác nhận hóa đơn.
  taxProfiles: [],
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
  budgets: [
    {
      department: 'ENG',
      base: '90000000',
      reserve: { percent: 7, reason: 'Finance chốt dự phòng theo kế hoạch gia hạn của phòng Kỹ thuật.' },
      note: '[W8] phiên bản APPROVED năm Y; dự phòng 7 % (số lẻ)',
    },
    { department: 'DES', base: '52000000', tight: true, note: '[W8] sát mức: dùng dự phòng, có Request bị chặn' },
    { department: 'FIN', base: '14000000', tight: true, note: '[W8] nhỏ: có Request bị chặn' },
    {
      department: 'ITO',
      base: '25000000',
      light: 'GREEN',
      reserve: { percent: 0, reason: 'Phòng vận hành IT không để dự phòng.' },
      note: '[W8] từ baseline (không có trưởng phòng); phiên bản không có dự phòng',
    },
  ],
  // Kỳ Y+1 (Owner 02/12/2026, Y4): mở khi seed, ba trưởng phòng ENG, DES, FIN đã nộp BM-10 (chờ Finance); seed rồi khóa kỳ (`lockBudgetCycle`, hạn nộp lùi về hôm qua)
  // để Finance lập phiên bản và gửi Người duyệt chi ngay trong ngày. Không phiên bản nào, không kỳ Y+2. ITO không có trưởng phòng nên không có BM-10: Finance dựng từ baseline.
  nextYear: [
    { department: 'ENG', requestedAmount: '100000000', base: '100000000', stage: 'PROPOSAL_SUBMITTED' },
    { department: 'DES', requestedAmount: '60000000', base: '60000000', stage: 'PROPOSAL_SUBMITTED' },
    // FIN asks for what its baseline seats cost for a year (`fromBaselineSeats`), so approving next year never shows a negative remaining by construction.
    { department: 'FIN', requestedAmount: '0', base: '0', stage: 'PROPOSAL_SUBMITTED', fromBaselineSeats: true },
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
