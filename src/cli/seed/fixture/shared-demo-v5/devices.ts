import type { DemoDevice, DemoFixture, DemoNewDevice } from '../demo-fixture.types';

/*
 * The company machines (SEED-TABLE §3.11). The old ones are entered through the initial record before the seat baseline closes; the new ones
 * after the Requests. No Windows plan comes with a machine (the catalog of v5 has none), and the Office key a machine runs is written from the
 * registry step on, after the Requests, so the cross-check of an earlier approval never sees it (D-18). R36 (the Office key as a Request of ENG1)
 * is refused by the API for a plan bound to a machine, so the key of SV-LT-001 is run by IT instead (D-27).
 */
const old = (
  n: number,
  rest: Omit<DemoDevice, 'assetCode' | 'deviceType' | 'serialNumber' | 'bundled'>,
): DemoDevice => ({
  assetCode: `SV-LT-00${n}`,
  deviceType: 'LAP',
  serialNumber: `SV-SN-LT-00${n}`,
  bundled: [],
  ...rest,
});

export const DEVICES: DemoDevice[] = [
  old(1, {
    holder: 'NV-ENG1',
    signature: true,
    acknowledge: true,
    tools: ['CODEX', 'ANTIGRAVITY_CLI'],
    history: 'FULL',
    handedOverDaysAgo: 60,
    laterKeyOf: 'm365-office-stock',
  }),
  old(2, {
    holder: 'NV-ENG2',
    signature: true,
    acknowledge: true,
    tools: ['CODEX', 'CLAUDE_CODE'],
    history: 'FULL',
    handedOverDaysAgo: 60,
    laterKeyOf: 'm365-office-stock',
  }),
  // Handed over with its record signed (BM-06), waiting for the holder to confirm.
  old(3, { holder: 'NV-DES1', signature: true, acknowledge: false }),
  // The holder asked to stop the collection: the request waits for IT.
  old(4, { holder: 'NV-DES3', signature: true, acknowledge: true, stop: 'OPEN' }),
  old(5, { holder: 'NV-ENG5', signature: false, acknowledge: false, retire: true }),
  old(6, {
    holder: 'NV-ITA1',
    signature: true,
    acknowledge: true,
    tools: ['CODEX', 'ANTIGRAVITY_CLI'],
    history: 'FULL',
    handedOverDaysAgo: 60,
  }),
  old(7, {
    holder: 'NV-ENGH',
    signature: true,
    acknowledge: true,
    tools: ['CODEX'],
    history: 'FULL',
    handedOverDaysAgo: 60,
  }),
  old(8, {
    holder: 'NV-DESH',
    signature: true,
    acknowledge: true,
    tools: ['ANTIGRAVITY_CLI'],
    history: 'STALE',
    handedOverDaysAgo: 60,
  }),
  old(9, {
    holder: 'NV-FIN1',
    signature: true,
    acknowledge: true,
    tools: ['ANTIGRAVITY_CLI', 'CODEX'],
    history: 'FULL',
    handedOverDaysAgo: 60,
  }),
];

/**
 * Bought after the baseline (the system gives the code): two in the stock, one of them running Office; one broken and still held by DES2;
 * the last is handed to the person who leaves suddenly, so his departure finds an open registration to take back.
 */
export const NEW_DEVICES: DemoNewDevice[] = [
  { hostname: 'SV-NEW-0001', serialNumber: 'SV-SN-NEW-0001', deviceType: 'LAP', bundled: [] },
  {
    hostname: 'SV-NEW-0002',
    serialNumber: 'SV-SN-NEW-0002',
    deviceType: 'LAP',
    bundled: [],
    keyOf: 'm365-office-stock',
  },
  {
    hostname: 'SV-NEW-0003',
    serialNumber: 'SV-SN-NEW-0003',
    deviceType: 'LAP',
    bundled: [],
    holder: 'NV-DES2',
    keyOf: 'm365-office-stock',
    condition: 'BROKEN',
  },
  {
    hostname: 'SV-NEW-0004',
    serialNumber: 'SV-SN-NEW-0004',
    deviceType: 'LAP',
    bundled: [],
    holder: 'NV-ENG4',
  },
  // The machine of the person who leaves suddenly and nobody has handled: the return task is open and due today.
  {
    hostname: 'SV-NEW-0005',
    serialNumber: 'SV-SN-NEW-0005',
    deviceType: 'LAP',
    bundled: [],
    holder: 'NV-ENG6',
  },
];

/** Exact pre-5B demo monitoring notice so `devices.notice` can upgrade it cleanly without masking custom notices. */
export const PREVIOUS_DEMO_MONITORING_NOTICE = {
  collected:
    'Số lượt phản hồi và tổng token theo công cụ AI và ngày; trạng thái đăng nhập, hạn mức và cửa sổ sử dụng trên máy công ty. Tại máy, bộ thu thập đọc và lưu 30 ngày email tài khoản AI và số dùng theo ngày để hiển thị cho bạn; email không gửi lên hệ thống. Bộ thu thập gửi mỗi ngày lúc 17:00 (tối đa 7 ngày gần nhất) và có thể sửa cấu hình của Claude Code và Antigravity để đếm lượt dùng.',
  notCollected:
    'Không gửi khỏi máy nội dung prompt, câu trả lời, mã nguồn, mật khẩu, token đăng nhập hoặc lịch sử duyệt web; bộ thu thập chỉ đọc tại máy để đếm.',
  purpose: 'Đối soát mức sử dụng công cụ AI do công ty cấp và hỗ trợ phân bổ chi phí; dữ liệu demo được mô phỏng.',
  retention:
    'Số dùng theo ngày trên hệ thống lưu 6 tháng; bằng chứng đã đưa vào một khuyến nghị lưu theo khuyến nghị đó. Chỉ IT Admin và chính bạn xem chi tiết.',
  stopRight:
    'Người giữ máy gửi yêu cầu dừng trong Thiết bị của tôi; IT Admin xác nhận dừng thì hệ thống thôi nhận dữ liệu và bộ thu thập xóa dữ liệu chờ gửi. Bản hiện tại của bộ thu thập vẫn có thể ghi tại máy tới khi gỡ; chọn xóa dữ liệu khi gỡ để xóa dữ liệu đã lưu tại máy.',
  includesToolStatus: true,
  includesAccountIdentity: false,
} as const;

/** First 5B demo monitoring notice before the R1 disclosure update (SPEC-DOT-5 §13.1 clause 2). */
export const FIRST_5B_DEMO_MONITORING_NOTICE = {
  collected:
    'Số lượt phản hồi và tổng token theo công cụ AI và ngày; trạng thái đăng nhập, hạn mức và cửa sổ sử dụng trên máy công ty. Bộ thu thập đọc và gửi kèm email tài khoản AI cùng số dùng theo từng tài khoản để đối soát tài khoản công ty với tài khoản ngoài công ty; tại máy lưu 30 ngày để hiển thị cho bạn. Bộ thu thập gửi mỗi ngày lúc 17:00 (tối đa 7 ngày gần nhất) và có thể sửa cấu hình của Claude Code và Antigravity để đếm lượt dùng.',
  notCollected: PREVIOUS_DEMO_MONITORING_NOTICE.notCollected,
  purpose: PREVIOUS_DEMO_MONITORING_NOTICE.purpose,
  retention:
    'Số dùng theo ngày trên hệ thống lưu 6 tháng (và xóa sau 30 ngày kể từ ngày làm việc cuối khi người giữ máy nghỉ việc); bằng chứng đã đưa vào một khuyến nghị lưu theo khuyến nghị đó. Chỉ IT Admin và chính bạn xem chi tiết.',
  stopRight: PREVIOUS_DEMO_MONITORING_NOTICE.stopRight,
  includesToolStatus: true,
  includesAccountIdentity: true,
} as const;

/** Legacy 14-day notice prior to Tool 1.5.18 (still had `includesToolStatus: true`). */
export const SECOND_5B_DEMO_MONITORING_NOTICE = {
  collected:
    'Số lượt phản hồi và tổng token theo công cụ AI và ngày; trạng thái đăng nhập, hạn mức và cửa sổ sử dụng trên máy công ty. Bộ thu thập đọc và gửi kèm email tài khoản AI cùng số dùng theo từng tài khoản để đối soát tài khoản công ty với tài khoản ngoài công ty; tại máy lưu số dùng 30 ngày để hiển thị cho bạn và lưu bảng mã tài khoản ⟷ email tới khi gỡ ghi danh. Bộ thu thập gửi mỗi ngày lúc 17:00 (tối đa 14 ngày gần nhất) và có thể sửa cấu hình của Claude Code và Antigravity để đếm lượt dùng.',
  notCollected: PREVIOUS_DEMO_MONITORING_NOTICE.notCollected,
  purpose: PREVIOUS_DEMO_MONITORING_NOTICE.purpose,
  retention:
    'Số dùng theo ngày trên hệ thống lưu 6 tháng (và xóa sau 30 ngày kể từ ngày làm việc cuối khi người giữ máy nghỉ việc); bằng chứng đã đưa vào một khuyến nghị lưu theo khuyến nghị đó. Bạn và IT Admin phụ trách thấy chi tiết và email tài khoản AI (nếu bạn dùng tài khoản công ty của đồng nghiệp trên máy mình thì bạn và IT Admin phụ trách bạn thấy email đó); trưởng phòng chỉ thấy trạng thái hoạt động, ngày hoạt động gần nhất, căn cứ khuyến nghị và số ngày chỉ dùng tài khoản ngoài công ty, không thấy email hay số lượt/token chi tiết.',
  stopRight: PREVIOUS_DEMO_MONITORING_NOTICE.stopRight,
  includesToolStatus: true,
  includesAccountIdentity: true,
} as const;

/** Legacy fixture notices that `devices.notice` may upgrade automatically without overwriting custom org notices. */
export const UPGRADEABLE_DEMO_MONITORING_NOTICES = [
  PREVIOUS_DEMO_MONITORING_NOTICE,
  FIRST_5B_DEMO_MONITORING_NOTICE,
  SECOND_5B_DEMO_MONITORING_NOTICE,
] as const;

export const DEVICES_V5: Pick<DemoFixture, 'devices' | 'newDevices' | 'monitoringNotice'> = {
  devices: DEVICES,
  newDevices: NEW_DEVICES,
  monitoringNotice: {
    collected:
      'Số lượt phản hồi và tổng token theo công cụ AI và ngày trên máy công ty. Bộ thu thập đọc và gửi kèm email tài khoản AI cùng số dùng theo từng tài khoản để đối soát tài khoản công ty với tài khoản ngoài công ty; tại máy lưu số dùng 30 ngày để hiển thị cho bạn và lưu bảng mã tài khoản ⟷ email tới khi gỡ ghi danh. Bộ thu thập gửi khi bạn đồng ý từng lượt; khi bạn bật tự gửi, bộ thu thập gửi mỗi ngày lúc 17:00 (tối đa 14 ngày gần nhất). Bộ thu thập có thể sửa cấu hình của Claude Code và Antigravity để đếm lượt dùng.',
    notCollected:
      'Không gửi khỏi máy nội dung prompt, câu trả lời, mã nguồn, mật khẩu, token đăng nhập hoặc lịch sử duyệt web; bộ thu thập chỉ đọc tại máy để đếm.',
    purpose: 'Đối soát mức sử dụng công cụ AI do công ty cấp và hỗ trợ phân bổ chi phí; dữ liệu demo được mô phỏng.',
    retention:
      'Số dùng theo ngày trên hệ thống lưu 6 tháng (và xóa sau 30 ngày kể từ ngày làm việc cuối khi người giữ máy nghỉ việc); bằng chứng đã đưa vào một khuyến nghị lưu theo khuyến nghị đó. Bạn và IT Admin phụ trách thấy chi tiết và email tài khoản AI (nếu bạn dùng tài khoản công ty của đồng nghiệp trên máy mình thì bạn và IT Admin phụ trách bạn thấy email đó); trưởng phòng chỉ thấy trạng thái hoạt động, ngày hoạt động gần nhất, căn cứ khuyến nghị và số ngày chỉ dùng tài khoản ngoài công ty, không thấy email hay số lượt/token chi tiết.',
    stopRight:
      'Người giữ máy gửi yêu cầu dừng trong Thiết bị của tôi; IT Admin xác nhận dừng thì hệ thống thôi nhận dữ liệu, bộ thu thập dừng đọc, dừng ghi tại máy và không gửi nữa. Gỡ cài đặt bộ thu thập luôn xóa dữ liệu đã lưu tại máy.',
    includesToolStatus: false,
    includesAccountIdentity: true,
    requiresReacknowledgement: true,
  },
};
