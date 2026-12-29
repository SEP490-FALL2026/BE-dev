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
    annualCeiling: '150000000',
    sharedPoolReserve: '34000000',
    submissionOffsetDays: 0,
    decisionOffsetDays: 10,
    open: true,
  },
  nextCycle: {
    annualCeiling: '342000000',
    sharedPoolReserve: '27000000',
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
      note: '[W8] phiên bản không có dự phòng',
    },
    {
      department: 'HCN',
      base: '12000000',
      reserve: { percent: 0, reason: 'Phòng Hành chính - Nhân sự không để dự phòng.' },
      note: '[W8] từ baseline (không có trưởng phòng)',
    },
  ],
  // Kỳ Y+1: mọi phòng tính từ ghế đang giữ (`fromBaselineSeats`) + dự phòng 10% (VD-2);
  // 5 Cost Centers phủ đủ 3 trạng thái phiên bản Y+1: SENT (3), DRAFT (1), CHANGES_REQUESTED (1).
  nextYear: [
    { department: 'ENG', requestedAmount: '0', base: '0', stage: 'SENT', fromBaselineSeats: true },
    { department: 'DES', requestedAmount: '0', base: '0', stage: 'SENT', fromBaselineSeats: true },
    { department: 'FIN', requestedAmount: '0', base: '0', stage: 'DRAFT', fromBaselineSeats: true },
    { department: 'ITO', requestedAmount: '0', base: '0', stage: 'SENT', fromBaselineSeats: true },
    { department: 'HCN', requestedAmount: '0', base: '0', stage: 'CHANGES_REQUESTED', fromBaselineSeats: true },
  ],
  // SBF-11 (budget-review-v2): three transfers Finance made with the code of the mail. ENG has the room; FIN is tight and gives only what its room covers. No department
  // changed its Cost Center, so none is for that reason. The two transfers made from the requests of the heads are in `budget-adjustment-requests.steps.ts`.
  budgetAdjustments: [
    {
      key: 'ADJ-DES',
      kind: 'TRANSFER',
      from: 'ENG',
      to: 'DES',
      amount: '5000000',
      reason: 'Chuyển phần Kỹ thuật chưa dùng sang phòng Thiết kế cho gói Figma.',
    },
    {
      key: 'ADJ-FIN',
      kind: 'TRANSFER',
      from: 'FIN',
      to: 'DES',
      amount: '200000',
      reason: 'Chuyển phần Tài chính chưa dùng sang phòng Thiết kế cho gói Canva.',
    },
    {
      key: 'ADJ-ENG',
      kind: 'TRANSFER',
      from: 'ENG',
      to: 'FIN',
      amount: '500000',
      reason: 'Chuyển từ phòng Kỹ thuật cho công cụ đối soát của phòng Tài chính.',
    },
  ],
  budgetLines: {
    ENG: [line('Microsoft 365', 'Business Standard', 9, 313000, 12, '[W8] nhu cầu phòng')],
    DES: [line('Figma', 'Professional (Full seat)', 6, 500000, 12, '[W8] thiết kế')],
    FIN: [line('Microsoft 365', 'Business Standard', 2, 313000, 12, '[W8] kế toán')],
    HCN: [line('Microsoft 365', 'Business Standard', 1, 313000, 12, '[W8] hồ sơ nhân sự')],
    ITO: [line('Jira', 'Standard', 5, 212000, 12, '[W8] vận hành IT')],
  },
};
