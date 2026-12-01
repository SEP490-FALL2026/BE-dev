import type { DemoFixture } from '../demo-fixture.types';
import { SHARED_DEMO_V5_CATALOG } from './catalog';
import { SHARED_DEMO_V5_FINANCE } from './finance';
import { ORGANIZATION_V5 } from './organization';
import { BEFORE_SPEND, DRAFTS, GROUPS, SPEND_STATES } from './requests';
import {
  BEFORE_ABRUPT_DEPARTURE,
  FIN_REFUSAL,
  FIN_REFUSAL_SECOND,
  GRANTS_AND_ENDS,
  HOLDINGS,
  TICKET_T02,
} from './requests-extra';
import { SEATS_V5 } from './seats';

/*
 * Shared demo v5 (SEED-TABLE, wave 8). It is registered while it grows (D-13): the parts not written yet are empty so that the real seed of
 * each package can be read against SEED-TABLE §6 before the next one starts. `marker: 'W8'` makes the tag of a Request `[W8-Rnn]`.
 */
export const SHARED_DEMO_V5: DemoFixture = {
  id: 'shared-demo-v5',
  marker: 'W8',
  emailDomain: 'saoviet.example',
  currency: 'VND',
  ...ORGANIZATION_V5,
  ...SHARED_DEMO_V5_CATALOG,
  ...SHARED_DEMO_V5_FINANCE,
  seats: SEATS_V5,
  planTerms: [],
  // The order is the order of sending: the seats the others are compared with first, R41 waits while R19 is judged, then is refused.
  requests: [
    ...HOLDINGS,
    ...TICKET_T02,
    ...GRANTS_AND_ENDS,
    ...GROUPS,
    ...BEFORE_SPEND,
    ...FIN_REFUSAL,
    ...SPEND_STATES,
    ...FIN_REFUSAL_SECOND,
    ...BEFORE_ABRUPT_DEPARTURE,
  ],
  drafts: DRAFTS,
  returns: [],
  // Office keys: 8 bought, 30 activations each; the Visio store stays empty on purpose (R26 waits for IT to enter keys).
  keys: [{ lot: 'm365-office-stock', count: 8, maxActivations: 30 }],
  usageSources: [],
  renewals: [],
  devices: [],
  newDevices: [],
  departmentSubstitutes: [],
  monitoringNotice: {
    collected:
      '[W8] Số lượt phản hồi, tổng token theo công cụ AI và ngày; trạng thái đăng nhập, hạn mức và cửa sổ sử dụng trên máy công ty.',
    notCollected:
      'Không thu nội dung prompt, câu trả lời, mã nguồn, mật khẩu, token đăng nhập hoặc lịch sử duyệt web cá nhân.',
    purpose: 'Đối soát mức sử dụng công cụ AI do công ty cấp và hỗ trợ phân bổ chi phí; dữ liệu demo được mô phỏng.',
    retention: 'Dữ liệu được lưu theo chính sách lưu giữ của công ty và chỉ người có quyền mới được xem.',
    stopRight:
      'Người giữ máy có thể gửi yêu cầu dừng trong Thiết bị của tôi; IT Admin xử lý và xác nhận dừng thu thập.',
    includesToolStatus: true,
    requiresReacknowledgement: true,
  },
  aiSummaries: [],
  retiredApplications: [],
  ghostDecisions: [],
  personnel: [],
  abruptDeparture: { kind: 'OFFBOARDING', employee: 'NV-ENG4' },
  departmentSoftware: [],
  softwareProposals: [],
  // The drafts of v5 are written by S2a (D01, D02, G04); this one only fills the field v4 reads.
  draft: { requester: 'NV-ENG1', plan: 'chatgpt-team', termMonths: 3 },
  saasIssues: [],
  notices: [],
};
