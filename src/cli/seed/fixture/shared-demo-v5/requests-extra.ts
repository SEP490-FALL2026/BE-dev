import type { DemoRequestScenario } from '../demo-fixture.types';

const r = (scenario: DemoRequestScenario): DemoRequestScenario => scenario;

/*
 * MF-1 of SEED-TABLE §3.1–§3.4, the Requests that are granted, ended or decided in more than one moment (S2b). `HOLDINGS` comes first in the
 * order the fixture sends them: the seats the others are compared with (X1, X2, X3) must exist before those are decided, and the budget of a
 * department counts what the completed ones hold before it judges the later ones.
 *
 * Not seedable (SEED-TABLE §5, reported by the real run):
 * - R46, R47 `AWAITING_IT_CLOSE`: a single Request can be withdrawn only before its first decision, so it is never withdrawn after its grant
 *   failed (`withdrawal.policy.ts`); only the line of a group has that state. The total of single Requests is 48 (ERRATA 13).
 * - R36 (Office key on a machine) is written with the devices (S3b1): its grant names a machine.
 */

/** Seats granted from the pool, the K1 seat of the person who leaves suddenly, the overrides of the cross-check (R37, R38) and the group G01. */
export const HOLDINGS: DemoRequestScenario[] = [
  r({
    key: 'R32',
    requester: 'NV-ENG2',
    plan: 'claude-team-standard',
    termMonths: null,
    target: 'COMPLETED',
    grant: 'POOL',
    reason: 'Hỗ trợ rà soát mã nguồn và soạn tài liệu kỹ thuật hằng ngày cùng nhóm kỹ thuật.',
    summary: 'Cấp từ kho; X2: ENG2 giữ Claude Team (nhóm Trợ lý AI) rồi xin ChatGPT ở R05.',
  }),
  r({
    key: 'R31',
    requester: 'NV-ENG1',
    plan: 'claude-team-standard',
    termMonths: null,
    target: 'COMPLETED',
    grant: 'POOL',
    reason: 'Hỗ trợ phân tích yêu cầu và viết tài liệu kỹ thuật cho nhóm sản phẩm.',
    summary: 'Cấp từ kho; về sau ENG1 hoàn trả ghế (chờ thu hồi) và báo lỗi Claude.',
  }),
  r({
    key: 'R33',
    requester: 'NV-DES1',
    plan: 'figma-professional',
    termMonths: null,
    target: 'COMPLETED',
    grant: 'POOL',
    reason: 'Dựng và bàn giao thiết kế giao diện cho các dự án của phòng thiết kế.',
    summary: 'Cấp từ kho; X1: DES1 giữ Figma (nhóm Thiết kế) rồi xin Canva ở R04.',
  }),
  r({
    key: 'R34',
    requester: 'NV-ENG3',
    plan: 'm365-business-standard',
    termMonths: null,
    target: 'COMPLETED',
    grant: 'POOL',
    reason: 'Soạn tài liệu, bảng tính và gửi nhận thư công việc với các phòng khác.',
    summary: 'Cấp từ kho; X3: ENG3 giữ Microsoft 365 rồi xin Google Workspace ở R22.',
  }),
  r({
    key: 'R38',
    requester: 'NV-DES3',
    plan: 'figma-professional',
    termMonths: null,
    target: 'COMPLETED',
    grant: 'POOL',
    reason: 'Thiết kế giao diện và nguyên mẫu sản phẩm cho chiến dịch cuối năm của phòng thiết kế.',
    summary: 'Cấp từ kho trước R37: DES3 chưa giữ gói Thiết kế nào nên không có xác nhận đối chiếu.',
  }),
  r({
    key: 'R37',
    requester: 'NV-DES3',
    plan: 'canva-teams',
    termMonths: null,
    target: 'COMPLETED',
    grant: 'POOL',
    reason: 'Làm ấn phẩm nhanh từ mẫu có sẵn, bổ sung cho phần thiết kế giao diện đã có trong Figma.',
    summary:
      'Hai lần duyệt (bước 1.2 và 1.7) đều kèm xác nhận đối chiếu vì DES3 đã giữ Figma (nhóm Thiết kế): hai audit ghi đè (D-18).',
  }),
  r({
    key: 'R39',
    requester: 'NV-ENG4',
    readAs: 'NV-ENGH',
    plan: 'chatgpt-plus',
    termMonths: 3,
    target: 'COMPLETED',
    grant: 'PURCHASE',
    reason: 'Tra cứu tài liệu, soạn thảo và giải thích đoạn mã khó khi phát triển tính năng mới.',
    summary: 'Gói K1 mua khi cấp: người nghỉ đột ngột nên có checklist thu hồi K1.',
  }),
  r({
    key: 'R24',
    requester: 'NV-ENG1',
    plan: 'm365-business-standard',
    termMonths: null,
    target: 'AWAITING_EXECUTION',
    grant: 'POOL',
    reason: 'Soạn tài liệu và gửi nhận thư công việc bằng bộ công cụ văn phòng của công ty.',
    summary: 'Chờ IT cấp từ kho (tác vụ QUEUED); kho Microsoft 365 còn ghế.',
  }),
  r({
    key: 'R54',
    requester: 'NV-ENGH',
    plan: 'chatgpt-plus',
    termMonths: 3,
    target: 'COMPLETED',
    grant: 'PURCHASE',
    reason: 'Tra cứu tài liệu kỹ thuật và hỗ trợ phân tích lỗi phần mềm trong ba tháng.',
    summary: 'Gói K1 mua khi cấp cho NV-ENGH; làm quyền nguồn cho kịch bản đổi gói sang Team (R55).',
  }),
  r({
    key: 'G01',
    requester: 'NV-ENGH',
    beneficiaries: ['NV-ENG1', 'NV-ENG2'],
    plan: 'gws-business-standard',
    termMonths: null,
    target: 'COMPLETED',
    grant: 'POOL',
    reason: 'Dùng chung lịch, thư mục và tài liệu với khách hàng bên ngoài trong dự án mới.',
    summary: 'Request nhóm của trưởng phòng cho hai kỹ sư, cấp từ kho.',
  }),
];

/** The ticket T02 of ENG3: one in the queue of the head, one waiting for the spending approver; the second carries the override of step 1.2 (X3). */
export const TICKET_T02: DemoRequestScenario[] = [
  r({
    key: 'R15',
    requester: 'NV-ENG3',
    plan: 'claude-team-standard',
    termMonths: null,
    target: 'AWAITING_SPEND_SUBMISSION',
    ticket: 'T02',
    reason: 'Hỗ trợ viết kịch bản kiểm thử tự động và rà soát lỗi của hệ thống.',
    summary: 'Phiếu T02: nằm trong hàng chờ trình lô của trưởng phòng.',
  }),
  r({
    key: 'R22',
    requester: 'NV-ENG3',
    plan: 'gws-business-standard',
    termMonths: null,
    target: 'AWAITING_SPEND_DECISION',
    ticket: 'T02',
    reason:
      'Cần Google Workspace để dùng chung lịch và tài liệu với khách bên ngoài; đã có Microsoft 365 nhưng khách chỉ mở được bản Google.',
    summary:
      'Phiếu T02: bước 1.2 đã duyệt kèm xác nhận đối chiếu (đã giữ Microsoft 365); còn bước chi 1.7 sắp bị chặn (X3).',
  }),
];

/** The ones granted and waiting to be granted, being granted, failed, refused or withdrawn. */
export const GRANTS_AND_ENDS: DemoRequestScenario[] = [
  r({
    key: 'R25',
    requester: 'NV-ENG2',
    plan: 'antigravity-ai-pro',
    termMonths: 3,
    target: 'AWAITING_EXECUTION',
    grant: 'PURCHASE',
    reason: 'Tra cứu tài liệu kỹ thuật và viết nháp mã mẫu bằng Google AI Pro trong ba tháng của dự án.',
    summary: 'Gói K1: IT mua khi cấp, chờ IT.',
  }),
  r({
    key: 'R26',
    requester: 'NV-DES3',
    plan: 'm365-visio-2024',
    termMonths: null,
    target: 'AWAITING_EXECUTION',
    grant: 'PURCHASE',
    reason: 'Vẽ sơ đồ luồng người dùng và sơ đồ hệ thống cho tài liệu thiết kế.',
    summary: 'Gói K4 theo tài khoản: kho khóa chưa nhập, IT mua và nhập khóa khi cấp.',
  }),
  r({
    key: 'R27',
    requester: 'NV-ENG3',
    plan: 'github-team',
    termMonths: null,
    target: 'AWAITING_EXECUTION',
    reason: 'Quản lý mã nguồn kịch bản kiểm thử tự động và chạy CI cho dự án trọng điểm.',
    summary: 'Đã duyệt đủ, chờ IT cấp.',
  }),
  r({
    key: 'R28',
    requester: 'NV-ENG2',
    plan: 'figma-professional',
    termMonths: null,
    target: 'AWAITING_EXECUTION',
    reason: 'Xem thông số thiết kế giao diện và xuất tài nguyên cho phần phát triển ứng dụng.',
    summary: 'Đã duyệt đủ, chờ IT cấp.',
  }),
  r({
    key: 'R29',
    requester: 'NV-DES1',
    plan: 'claude-team-standard',
    termMonths: null,
    target: 'EXECUTING',
    task: 'IN_PROGRESS',
    grant: 'POOL',
    reason: 'Hỗ trợ biên tập nội dung giao diện và tài liệu bàn giao thiết kế.',
    summary: 'IT đã nhận tác vụ cấp (IN_PROGRESS).',
  }),
  r({
    key: 'R30',
    requester: 'NV-ENG2',
    plan: 'github-team',
    termMonths: null,
    target: 'EXECUTING',
    grant: 'POOL',
    reason: 'Xem xét mã và quản lý nhánh cho dự án cổng thanh toán.',
    summary: 'Tác vụ cấp đang chờ IT nhận (QUEUED); trạng thái RETRY_SCHEDULED chỉ có với tác vụ của bộ kết nối.',
  }),
  r({
    key: 'R55',
    requester: 'NV-ENGH',
    plan: 'chatgpt-team',
    switchFrom: 'R54',
    termMonths: null,
    target: 'COMPLETED',
    grant: 'POOL',
    reason: 'Chuyển sang dùng không gian làm việc chung của nhóm kỹ thuật với khả năng chia sẻ hội thoại.',
    summary:
      'Đổi gói từ R54 (ChatGPT Plus → Team) và cấp từ kho; để lại một tác vụ thu hồi PLAN_SWITCH mở trên màn IT.',
  }),
  r({
    key: 'R35',
    requester: 'NV-ENG2',
    plan: 'jira-standard',
    termMonths: null,
    target: 'COMPLETED',
    grant: 'POOL',
    reason: 'Theo dõi lỗi và công việc của các sprint trong dự án cổng thanh toán.',
    summary: 'Cấp từ kho; về sau ENG2 hoàn trả ghế Jira (chờ thu hồi) và báo lỗi.',
  }),
  r({
    key: 'R40',
    requester: 'NV-DES3',
    plan: 'gws-business-standard',
    termMonths: null,
    target: 'REJECTED',
    rejectAt: 'NEED',
    reason: 'Dùng chung tài liệu với khách bằng bản Google Workspace thay cho bộ đang dùng.',
    summary: 'Trưởng phòng từ chối ở bước nhu cầu.',
  }),
  r({
    key: 'R42',
    requester: 'NV-ENG3',
    plan: 'figma-professional',
    termMonths: null,
    target: 'WITHDRAWN',
    reason: 'Xem bản thiết kế và để lại nhận xét trực tiếp trên giao diện của nhóm thiết kế.',
    summary: 'Người xin tự rút khi còn chờ trưởng phòng, chưa có quyết định nào (QĐ-113d).',
  }),
  r({
    key: 'R43',
    requester: 'NV-DES1',
    plan: 'jira-standard',
    termMonths: null,
    target: 'WITHDRAWN_AFTER_RETURN',
    reason: 'Theo dõi các đầu việc thiết kế liên phòng ban trên bảng dự án.',
    summary: 'Bị trưởng phòng trả về bổ sung rồi người xin tự rút.',
  }),
  r({
    key: 'R44',
    requester: 'NV-ENG1',
    plan: 'canva-teams',
    termMonths: null,
    target: 'FAILED',
    grant: 'POOL',
    reason: 'Làm hình minh họa cho tài liệu hướng dẫn sản phẩm của nhóm kỹ thuật.',
    summary: 'Cấp thất bại: tác vụ đóng ở trạng thái CLOSED_FAILED.',
  }),
  r({
    key: 'R45',
    requester: 'NV-DES2',
    plan: 'jira-standard',
    termMonths: null,
    target: 'FAILED',
    grant: 'POOL',
    reason: 'Theo dõi yêu cầu thiết kế của các phòng và trạng thái bàn giao.',
    summary: 'Cấp thất bại: tác vụ đóng ở trạng thái CLOSED_FAILED.',
  }),
  // The two people of the demo of the day of the seed (MF-2 and MF-3): the person who leaves suddenly and nobody has touched (NV-ENG6) and the person whose
  // transfer takes effect today (NV-ITO1). Both send before the event of their personnel is recorded; a job closes R52 and R53 afterwards.
  r({
    key: 'R51',
    requester: 'NV-ENG6',
    readAs: 'NV-ENGH',
    plan: 'chatgpt-plus',
    termMonths: 3,
    target: 'COMPLETED',
    grant: 'PURCHASE',
    reason: 'Tra cứu tài liệu, soạn thảo và giải thích đoạn mã khó khi làm tính năng mới trong ba tháng.',
    summary: 'Gói K1 mua khi cấp: ENG6 nghỉ đột ngột nên có quyền K1 chưa thu hồi (ca MF-2 chưa ai xử lý).',
  }),
  r({
    key: 'R52',
    requester: 'NV-ENG6',
    readAs: 'NV-ENGH',
    plan: 'github-team',
    termMonths: null,
    target: 'AWAITING_EXECUTION',
    grant: 'POOL',
    closedBySystem: 'SYSTEM_BENEFICIARY_LEFT',
    reason: 'Quản lý mã nguồn và kịch bản xử lý dữ liệu của nhóm kỹ thuật.',
    summary:
      'Chờ IT cấp; ENG6 nghỉ đột ngột nên lượt quét mốc chặn của hệ thống đóng Request (SYSTEM_BENEFICIARY_LEFT), có thể đã đóng khi demo.',
  }),
  // Two K4 ACCOUNT key grants in ENG (plenty of room, non-tight) so `license_keys` has >= 2 ASSIGNED keys (VD-8).
  r({
    key: 'R56',
    requester: 'NV-ENGH',
    plan: 'm365-visio-2024',
    termMonths: null,
    target: 'COMPLETED',
    grant: 'PURCHASE',
    reason: 'Vẽ sơ đồ kiến trúc hệ thống và luồng xử lý dịch vụ của phòng Kỹ thuật.',
    summary: 'Mua và cấp khóa Visio K4 theo tài khoản (license_keys ASSIGNED #1).',
  }),
  r({
    key: 'R57',
    requester: 'NV-ENG1',
    plan: 'm365-visio-2024',
    termMonths: null,
    target: 'COMPLETED',
    grant: 'PURCHASE',
    reason: 'Vẽ sơ đồ kịch bản kiểm thử tích hợp và luồng dữ liệu cho dự án mới.',
    summary: 'Mua và cấp khóa Visio K4 theo tài khoản (license_keys ASSIGNED #2).',
  }),
  r({
    key: 'R58',
    requester: 'NV-ITA1',
    plan: 'gws-business-standard',
    termMonths: null,
    target: 'COMPLETED',
    grant: 'POOL',
    reason: 'Quản trị Google Workspace và kiểm tra quyền truy cập tài liệu dùng chung.',
    summary: 'Cấp từ kho cho quản trị viên ITO; đối chiếu quyền Microsoft 365 đang giữ.',
  }),
  r({
    key: 'R59',
    requester: 'NV-ITA2',
    plan: 'gws-business-standard',
    termMonths: null,
    target: 'COMPLETED',
    grant: 'POOL',
    reason: 'Quản lý nhóm thư và hỗ trợ khôi phục quyền truy cập Google Workspace.',
    summary: 'Cấp từ kho cho quản trị viên ITO.',
  }),
  r({
    key: 'R53',
    requester: 'NV-ITO1',
    plan: 'jira-standard',
    termMonths: null,
    target: 'PENDING',
    closedBySystem: 'SYSTEM_BENEFICIARY_TRANSFERRED',
    reason: 'Theo dõi đầu việc vận hành và lỗi hệ thống nội bộ trên bảng công việc chung.',
    summary:
      'Chờ trưởng phòng ITO duyệt; điều chuyển sang ENG hiệu lực hôm nay đóng Request (SYSTEM_BENEFICIARY_TRANSFERRED).',
  }),
];

/**
 * The spending approver refuses R41 in a second moment: while it waits (counted against the budget of Finance) R19 is judged and blocked,
 * as it could not be if R41 were already refused. The two entries share the key; the second is the step that comes after R19.
 */
export const FIN_REFUSAL: DemoRequestScenario[] = [
  r({
    key: 'R41',
    requester: 'NV-FIN2',
    plan: 'canva-teams',
    termMonths: null,
    target: 'AWAITING_SPEND_DECISION',
    reason: 'Thiết kế biểu đồ và tài liệu báo cáo tài chính trình ban lãnh đạo.',
    summary: 'Chờ Người duyệt chi (lượt đầu); lượt sau Người duyệt chi từ chối.',
  }),
];

export const FIN_REFUSAL_SECOND: DemoRequestScenario[] = [
  r({
    key: 'R41',
    phase: 2,
    requester: 'NV-FIN2',
    plan: 'canva-teams',
    termMonths: null,
    target: 'REJECTED',
    rejectAt: 'SPEND',
    reason: 'Thiết kế biểu đồ và tài liệu báo cáo tài chính trình ban lãnh đạo.',
    summary: 'Người duyệt chi từ chối.',
  }),
];

/** The three Requests of the person who leaves suddenly, sent before the departure is recorded: a job cancels them (SEED-TABLE §3.7). */
export const BEFORE_ABRUPT_DEPARTURE: DemoRequestScenario[] = [
  r({
    key: 'R48',
    requester: 'NV-ENG4',
    readAs: 'NV-ENGH',
    plan: 'canva-teams',
    termMonths: null,
    target: 'PENDING',
    reason: 'Làm hình minh họa và ảnh bìa cho tài liệu kỹ thuật của dự án.',
    summary: 'Gửi trước khi ghi nghỉ đột ngột; IT Admin đóng lại sau khi người thụ hưởng nghỉ việc (xem lượt sau).',
  }),
  r({
    key: 'R49',
    requester: 'NV-ENG4',
    readAs: 'NV-ENGH',
    plan: 'chatgpt-team',
    switchFrom: 'R39',
    termMonths: null,
    target: 'PENDING',
    reason: 'Soạn tài liệu kỹ thuật và rà soát mã bằng trợ lý AI của nhóm.',
    summary:
      'Đổi gói từ R39; gửi trước khi ghi nghỉ đột ngột nên IT Admin đóng lại và không mở thu hồi (xem lượt sau).',
  }),
  r({
    key: 'R50',
    requester: 'NV-ENG4',
    readAs: 'NV-ENGH',
    plan: 'jira-standard',
    termMonths: null,
    target: 'PENDING',
    reason: 'Theo dõi đầu việc và lỗi của dự án trên bảng công việc chung của nhóm.',
    summary: 'Gửi trước khi ghi nghỉ đột ngột; IT Admin đóng lại sau khi người thụ hưởng nghỉ việc (xem lượt sau).',
  }),
];

/** The same three Requests after the departure is recorded: the IT Admin closes them because the person they were for left (`CANCELLED`). */
export const AFTER_ABRUPT_DEPARTURE: DemoRequestScenario[] = BEFORE_ABRUPT_DEPARTURE.map((scenario) => ({
  ...scenario,
  phase: 2,
  target: 'CANCELLED' as const,
  summary: 'Người thụ hưởng nghỉ đột ngột: IT Admin đóng Request (BENEFICIARY_LEFT).',
}));
