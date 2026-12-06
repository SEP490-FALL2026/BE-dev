# OVERNIGHT-DECISIONS — làn SEED, đợt 8

Quy ước: mỗi mục `D-n` có câu hỏi, phương án, phương án đã chọn và lý do, file:line, cách hoàn tác. Mục đánh dấu **CHỜ OWNER DUYỆT**.

## D-1 — Email của NV-DES4 (CHỜ OWNER DUYỆT)

- **Câu hỏi:** SEED-TABLE §1 ghi NV-DES4 `(chưa kích hoạt)` không email; §7 ghi "giữ email v4 cho người còn tồn tại". Email nào dùng?
- **Phương án:** (a) `khoi.nguyen@` theo v4 (cùng người, cùng mã); (b) email mới `quoc.dang@` theo bản đầu của tôi (người khác).
- **Đã chọn:** (a). Lý do: SEED-TABLE §7 là quy tắc ghi thẩm quyền; SEED-TABLE §7 dòng NV-DES4 ghi "cùng mã, người khác" nhưng §1 mô tả NV-DES4 là người điều chuyển DES→FIN, không khớp người mới; giữ email v4 an toàn cho harness cũ.
- **Vị trí:** `src/cli/seed/fixture/shared-demo-v5/organization.ts` (dòng NV-DES4), `V4-V5-MAPPING.md`.
- **Hoàn tác:** đổi email một dòng trong `organization.ts` và mapping.

## D-2 — NV-CEO thuộc phòng FIN (CHỜ OWNER DUYỆT)

- **Câu hỏi:** v4 đặt NV-CEO ở BOD; SEED-TABLE §1 không có phòng BOD, phòng Người duyệt chi không nêu rõ.
- **Phương án:** (a) FIN (nơi SEED-TABLE §1 đặt "Người duyệt chi" trong bảng vai); (b) phòng ADMIN.
- **Đã chọn:** (a). Lý do: SEED-TABLE §1 chỉ có 4 phòng (ENG, DES, FIN, ITO); ADMIN chỉ là phòng của Super Admin.
- **Vị trí:** `organization.ts` dòng NV-CEO.
- **Hoàn tác:** đổi `department` của NV-CEO.

## D-3 — Lệch số người: fixture 18 người, SEED-TABLE 19 (CHỜ OWNER DUYỆT)

- **Câu hỏi:** SEED-TABLE §1 đếm 19 người gồm Super Admin; fixture không tự tạo Super Admin.
- **Đã chọn:** fixture 18 người + NV-SA do installation (đúng cách v4). Đếm 19 được kiểm ở S5.
- **Hoàn tác:** không cần.

## D-5 — Chưa đăng ký shared-demo-v5 vào DEMO_FIXTURES (tự chốt)

- **Câu hỏi:** S0a có nên đăng ký v5 vào registry `DEMO_FIXTURES` ngay?
- **Phương án:** (a) đăng ký ngay (fixture chưa đủ mọi trường `DemoFixture`, lệnh `--fixture shared-demo-v5` sẽ ghi dở dang); (b) chỉ đăng ký ở S5, khi đủ dữ liệu.
- **Đã chọn:** (b). Lý do: `DemoFixture` ~40 trường bắt buộc; đăng ký sớm có thể ghi dở dang lên DB người dùng. Spec `shared-demo-v5-registry.spec.ts` kiểm v4 còn và v5 chưa đăng ký.
- **Hoàn tác:** thêm một dòng `[SHARED_DEMO_V5.id]` vào `DEMO_FIXTURES` ở S5.

## D-6 — Khuôn fixture v5 lấy từ v4, không viết lại (tự chốt, 02/12)

- **Phát hiện:** `src/cli/seed/fixture/shared-demo-v4/` đã có 13 module (catalog, devices, requests, requests-extra, usage, usage-extra, finance,
  renewals, software-list, organization…) ghép trong `index.ts`. Phần lớn `steps/*.ts` nhận `fixture` làm tham số (generic); v4 chỉ hard-code trong spec
  (`import { SHARED_DEMO_V4 as fixture }`).
- **Phương án:** (a) viết v5 từ con số trống; (b) lấy cấu trúc v4 làm khuôn, đổi dữ liệu theo SEED-TABLE, giữ tên module và cách ghép.
- **Đã chọn:** (b). Giữ v4 nguyên; v5 là thư mục song song `shared-demo-v5/`.
- **Hoàn tác:** xóa `shared-demo-v5/` và các spec `shared-demo-v5-*.spec.ts`.

## D-7 — Giao song song A/B/C/D cho subagent: chưa làm trong phiên này (tự chốt)

- **Lý do:** brief yêu cầu mỗi agent viết dữ liệu có ràng buộc chéo (người, gói, ghế, Request) theo SEED-TABLE, rồi dựng
  bộ kiểm trên máy (không seed thật, không CI trước khi push). Ghép 4 phần chưa chạy được vào `DemoFixture` (~40 trường) có nguy cơ sai số đếm §6 mà không ai thấy
  đến khi CI mốc 1. Làm tuần tự từng gói, mỗi gói kiểm bằng spec, an toàn hơn.
- **Hoàn tác:** không áp dụng; làm lại theo cụm A/B/C/D khi có phiên kế tiếp.

## D-8 — Nhóm chức năng của v5 truyền thẳng, không qua `groupOf` của v4 (tự chốt, 02/12)

- **Câu hỏi:** `groupOf` (catalog-kit v4) tra bảng cố định; ứng dụng v5 (Google Workspace, Adobe, Zoom…) không có trong bảng đó ⟹ ném lỗi.
- **Phương án:** (a) thêm ứng dụng v5 vào bảng v4 (sửa fixture cũ, vi phạm "v4 giữ nguyên"); (b) truyền tên nhóm chuẩn trực tiếp trong `catalog.ts` v5.
- **Đã chọn:** (b). Tên nhóm lấy từ `functional-group-standard.policy.ts` (7 nhóm chuẩn), không đổi installation.
- **Vị trí:** `src/cli/seed/fixture/shared-demo-v5/catalog.ts` (hàm `app`).
- **Hoàn tác:** không cần; v4 không đổi.

## D-9 — Giá và nhóm theo SEED-TABLE §2 (tự chốt)

- **Câu hỏi:** SEED-TABLE §2 có "Giữ sau seed" và "Mua" nhưng `DemoSubscription` không có `purchased`; số ghế nền do S1b.
- **Đã chọn:** S1a chỉ ghi giá (VND/tháng), `freeAfterBaseline` theo cột "Giữ" làm mức tham chiếu; ghế nền thật do `DemoSeat` của S1b. Nếu cột "Giữ" khác "Mua − Trống", chốt ở S1b.
- **Hoàn tác:** đổi số trong `catalog.ts`.

## D-10 — Đèn "RED" của FIN không đặt cố định (tự chốt, S1b)

- **Câu hỏi:** SEED-TABLE §3.9 ghi FIN `RED`, nhưng `DemoBudget.light` chỉ có `UNDER | GREEN | YELLOW`.
- **Đã chọn:** không đặt `light` cho FIN; đèn RED là kết quả tính từ số liệu (base 14tr nhỏ so với chi). Spec `shared-demo-v5-finance` kiểm đúng điều này.
- **Vị trí:** `shared-demo-v5/finance.ts` (budgets), `shared-demo-v5-finance.spec.ts`.
- **Hoàn tác:** thêm `light` cho FIN nếu đèn tính không ra RED ở S5.

## D-11 — Số tiền kỳ Y+1 để 0 (tự chốt, S1b)

- **Câu hỏi:** SEED-TABLE §3.9 không nêu số tiền của các đề xuất Y+1 (chỉ trạng thái).
- **Đã chọn:** `base: '0'` cho cả 4 đề xuất Y+1; số thật do Finance nhập khi chạy seed (không ảnh hưởng số đếm §6).
- **Hoàn tác:** đặt số trong `nextYear` ở `finance.ts`.

## D-12 — Dừng S2a ở spec đỏ, chưa viết `requests.ts` (tự chốt, 02/12)

- **Trạng thái:** `shared-demo-v5-requests.spec.ts` đã viết và đỏ đúng lý do (thiếu `shared-demo-v5/requests.ts`).
- **Lý do chưa viết dữ liệu:** 50 Request đơn lẻ + 3 nhóm + 3 phiếu + 2 nháp phụ thuộc ngữ nghĩa API (chuỗi trạng thái, quyền từng người,
  giới hạn tuần 10, kiểm ngân sách), không kiểm được bằng spec tĩnh. Viết tuyến tính mà không chạy được seed thật sẽ đoán trạng thái và
  dễ sai §3.1 (ví dụ `AWAITING_IT_CLOSE`, `CANCELLED` phụ thuộc job).
- **Phương án đã cân nhắc:** (a) viết hết 50 Request ngay (rủi ro cao); (b) viết trước các ca ít phụ thuộc (đối chiếu, nhóm) rồi kiểm (chọn cho phiên kế tiếp).
- **Đã chọn:** dừng ở spec đỏ; ghi rõ cho phiên sau. Không commit spec đỏ (CI không được thấy code đỏ).
- **Hoàn tác:** không áp dụng.

## D-4 — S4 dừng chờ A3S

- **Câu hỏi:** prompt yêu cầu S4 sau khi merge `origin/int/redesign-w8` có A3S; int chưa có.
- **Đã chọn:** dừng S4, làm các gói khác trước. Không merge `feat/w8-ai`.
- **Hoàn tác:** không áp dụng.

## D-13 — Đăng ký `shared-demo-v5` ngay, phần chưa viết là mảng rỗng (Owner duyệt vòng seed thật 02/12; đảo D-5)

- **Câu hỏi:** đăng ký v5 vào `DEMO_FIXTURES` ở S5 (D-5) hay ngay bây giờ để chạy seed thật sau mỗi gói?
- **Đã chọn:** đăng ký ngay; `seed-steps.ts` bỏ các bước chỉ chạy được với dữ liệu v4 (`V4_ONLY_STEPS`) cho v5, mỗi gói lấy tên bước của mình ra khỏi tập này.
  `seed-rerun.integration-spec.ts` vẫn khóa v4 tới S5. `marker: 'W8'` ⟹ thẻ Request `[W8-Rnn]`.
- **Hoàn tác:** bỏ dòng v5 khỏi `DEMO_FIXTURES`.

## D-14 — Ngân sách ITO (không trưởng phòng) dựng từ baseline qua API, nguồn `BASELINE_NO_PROPOSAL` (tự chốt)

- **Câu hỏi:** SEED-TABLE §3.9 cần phiên bản `BASELINE_NO_HEAD` cho ITO; chỉ job hạn nộp (`cycle-deadline.service.ts`) ghi giá trị đó.
- **Phương án:** (a) chờ job (không có hôm nay); (b) `POST /budget-versions { source: 'BASELINE' }` sau khi khóa kỳ — sinh `BASELINE_NO_PROPOSAL`, cùng luồng và cùng cờ `noProposalSubmitted`.
- **Đã chọn:** (b), cho cả năm `Y` (APPROVED) và `Y+1` (SENT). **Cần Owner biết:** tên nguồn khác SEED-TABLE nhưng nghĩa nghiệp vụ như nhau.
- **Vị trí:** `steps/budget.steps.ts` (`baselineTurn`, `headlessResult`). **Hoàn tác:** bỏ ITO khỏi `budgets` và `nextYear`.

## D-15 — Đề xuất ngân sách `RETURNED` là bước riêng của Finance (tự chốt)

- SEED-TABLE §3.9 "Đề xuất RETURNED (Finance trả kèm lý do)" khác `VERSION_RETURNED` (Người duyệt chi trả phiên bản). Thêm stage `PROPOSAL_RETURNED`
  (`POST /budget-proposals/:id/return`); DES năm `Y+1`. Hoàn tác: đổi stage DES về `VERSION_RETURNED`.

## D-16 — Ghế nền tính từ cột Mua/Giữ/Trống (tự chốt, S1b ghế nền; sửa D-9)

- `freeAfterBaseline` = Mua − số dòng ghế nền; Giữ = ghế nền + Request cấp xong − hoàn trả hoàn tất (FIN2·Slack). Spec `shared-demo-v5-seats.spec.ts` kiểm bảng.
  Người giữ ghế nền chọn tránh trùng gói với Request cùng người (SEED-TABLE §3.1). Hoàn tác: sửa `seats.ts` và `catalog.ts`.

## D-17 — Cờ `--fixture` cho `seed-local.mjs` (tự chốt, thuộc S6a)

- Wrapper không nhận `--fixture`; thêm cờ chuyển nguyên id (chỉ `[a-z0-9-]`) cho `apply`, `check` bỏ qua. Test `seed-local.test.mjs` có ca mới.

## D-18 — Audit ghi đè đối chiếu là 5, không phải 3 (tự chốt, S2b; CẦN OWNER biết)

- **Câu hỏi:** SEED-TABLE §3.4/§6 muốn đúng 3 audit `CROSS_CHECK_OVERRIDDEN` (R22 bước 1.2, R37 bước 1.2, R38 bước 1.7) và trả lời "trung thực" ở mọi ca khác.
- **Sự thật đo được (seed thật):** API từ chối trả lời `NO` khi duyệt (`POLICY.CHECKLIST_HAS_NO`), nên người giữ gói cùng nhóm chỉ duyệt được bằng `YES` kèm xác nhận ⟹ mỗi lần
  duyệt (bước 1.2 và 1.7) với người đang giữ gói cùng nhóm là một audit ghi đè. Không thể có ghi đè chỉ ở một bước cho Request hai bước.
- **Đã chọn:** sắp thứ tự gửi để mọi ca khác không lệch (R38 trước R37, R24 trước G01…); còn lại tự nhiên: R22 (1.2) 1, R37 (1.2 và 1.7) 2, R35 (1.2 và 1.7, vì R30 cùng ENG2
  đang được cấp ghế GitHub, cùng nhóm Lập trình) 2 ⟹ **5**. Số 3 của §6 không đạt được với dữ liệu đã duyệt; bỏ ca `overrides`/trả lời trung thực khỏi engine.
- **Hoàn tác / phương án khác:** đổi nhóm chức năng của GitHub sang nhóm khác (bỏ 2 audit của R35) hoặc đổi người của R30; cần Owner chọn.

## D-19 — Ngân sách DES, FIN dựng từ chuỗi kiểm thật (tự chốt)

- DES/FIN đặt `tight: true`: `tightPlanFor` (`budget-targets.ts`) dò cơ sở ngân sách + % dự phòng để từng Request, theo đúng thứ tự gửi của fixture, ra đúng kết quả kiểm
  (trong mức nền / dùng dự phòng / bị chặn). Đã kiểm với 4 ngày giả (03-10, 07-01, 11-18, 12-01) bằng spec. Kết quả thật ngày 01/12:
  DES base 13.890.000 dự phòng 6 %: R17, R18 `USES_RESERVE`, R20 `BLOCKED`; FIN base 10.850.000: R19 `BLOCKED`. Bỏ `light` cố định của DES (D-10 mở rộng).
- R41 chạy hai lượt (phase 1 chờ Người duyệt chi, phase 2 từ chối) để R19 bị chặn khi R41 còn tính vào ngân sách; không có cách khác vì R41 (Adobe) đắt hơn R19 (ChatGPT Team).
- **Hoàn tác:** đặt lại `base` cố định trong `finance.ts`.

## D-20 — `AWAITING_IT_CLOSE` của Request đơn lẻ không dựng được (SEED-TABLE §5, ERRATA 13)

- Request đơn lẻ chỉ rút được trước quyết định đầu (`withdrawal.policy.ts`), nên không có đường tới `AWAITING_IT_CLOSE` sau khi cấp thất bại; chỉ **dòng** của Request nhóm có
  trạng thái đó (`group-line-withdrawer.service.ts`). R46, R47 bỏ ⟹ tổng đơn lẻ 48. Chưa thử dựng dòng nhóm (không bắt buộc theo ERRATA 13).

## D-21 — Tác vụ cấp của `EXECUTING`: cả hai `IN_PROGRESS`, không `RETRY_SCHEDULED` (tự chốt)

- `RETRY_SCHEDULED` chỉ do bộ kết nối ghi (`provisioning-failure.service.ts`: `channel === 'CONNECTOR'`); IT cấp tay không tạo được. R29 và R30 đều `IN_PROGRESS` (POST `/provisioning-tasks` nhận ngay).
  `AWAITING_EXECUTION` (5) chưa có tác vụ nào: IT tạo tác vụ khi cấp.

## D-22 — Bẫy ghế mới 5 ngày chuyển từ DES3·Figma sang FIN1·Figma (tự chốt)

- Để R38 duyệt trước R37 mà không phải xác nhận đối chiếu vì DES3 chưa giữ gói Thiết kế (D-18). Hoàn tác: trả ghế DES3·Figma, chấp nhận thêm 2 audit ghi đè.

## D-23 — `reply` của Request: R06 đi qua phiếu T01 (tự chốt)

- R06 và R14 gửi một lần bằng `POST /request-tickets` (T01); R15/R22 (T02), R16/R17 (T03) tương tự. Engine thêm `ticket`, `phase`, `PENDING_AFTER_REPLY`, `replyNote`.

## D-24 — Nguồn usage cho Slack và Zoom không tạo được; bẫy và ca G4 chuyển sang ứng dụng khác (tự chốt, S3a; CẦN OWNER biết)

- **Sự thật đo được:** `POST /usage-sources` cho ứng dụng nhóm "Liên lạc" trả `422 USAGE_SOURCE.COMMUNICATION_APP`. Vì vậy SEED-TABLE §3.10 "FIN2·Zoom 65 ngày" và "FINH·Slack định danh chưa khớp" không dựng được.
- **Đã chọn:** G4 thứ ba là **FIN1·Jira 65 ngày** (trưởng phòng FIN miễn trừ 90 ngày); bẫy "định danh chưa khớp" là **CEO·Figma** (tệp Figma có dòng định danh lạ, CEO không có dòng).
  Nguồn usage: Figma, Canva, Adobe, Jira và một nguồn quá cũ (GitHub, 10 ngày) = 5 thay vì "3 + 1 cũ".
- **Kết quả thật:** G3 ×2 (DESH·Adobe, ENG5·Jira), G4 ×3 (FINH·Figma `RECLAIM_DECIDED`, DESH·Canva chờ quyết, FIN1·Jira `CLOSED/EXEMPTED`), G2 ×3 (ENG4). Bẫy ghế mới và định danh lạ không sinh khuyến nghị.
- **Hoàn tác:** thêm lại nguồn Zoom/Slack nếu luật đổi.

## D-25 — Hủy Request vì người thụ hưởng nghỉ việc dựng được qua IT Admin (S3a)

- SEED-TABLE nói `CANCELLED` chỉ có do job sau `D0+1`. API `POST /access-requests/:id/cancellation` (IT Admin, `cause: BENEFICIARY_LEFT`) đóng được ngay sau khi ghi nghỉ đột ngột: R48–R50 gửi
  trước (`PENDING`), sau đó IT Admin ENG đóng (`requests.R4x.2`, đặt sau bước nghỉ đột ngột). `CANCELLED` = 3 đạt §6.

## D-26 — ENG4: ghi khóa tài khoản và mở thu hồi do IT Admin (S3a)

- Ghi nghỉ `BLOCK_NOW` chưa tạo tác vụ thu hồi. Thêm bước `personnel.abrupt-revocations` (chỉ v5): IT Admin phụ trách phòng gọi `POST /offboarding-cases/:id/revocations` kèm `accountLock`
  ⟹ 3 tác vụ `REVOKE` (Figma, GitHub, ChatGPT Plus K1) `QUEUED` đúng §3.7. Cộng một tác vụ REVOKE của FINH·Figma (ân hạn) = 4 tác vụ thu hồi mở trên toàn seed (§6 chỉ đếm 3 của ENG4).

## D-27 — R36 (Office như một Request của ENG1) không dựng được; khóa Office chạy bằng IT sau các Request (S3b1)

- `POST /provisioning-tasks` và phiếu từ chối gói gắn máy (`ProvisioningPlanBoundToDeviceError`, `PLAN_BOUND_TO_DEVICE`) ⟹ Request cho gói `DEVICE_KEY` không cấp được.
  R36 bỏ: `COMPLETED` đơn lẻ còn 8 (SEED-TABLE 9). Khóa Office chạy bằng `POST /devices/:id/activations` ở bước đăng ký máy (sau mọi Request, để đối chiếu của các lần duyệt trước không thấy khóa):
  SV-LT-001, SV-LT-002 và máy mới SV-NEW-0002, SV-NEW-0003 = 4 lượt kích hoạt (SEED-TABLE "4 khóa đã gắn máy"). Lượt `INITIAL` không dùng (sẽ thêm audit ghi đè cho ENG1, ENG2).

## D-28 — Máy và thu thập usage (S3b1)

- Catalog v5 không có ứng dụng Windows và Claude: máy không có gói đi kèm; allowlist chỉ `CODEX` → ChatGPT; thu thập usage Codex cho SV-LT-001, SV-LT-002. Năm máy cũ (LT-001…005), bốn máy mới (NEW-0001…0004):
  ACTIVE đã ký/xác nhận 2, chờ xác nhận 1 (DES1), yêu cầu dừng `OPEN` 1 (DES3), `RETIRED` 1 (ENG5), kho 2, hỏng còn người giữ 1 (DES2), chờ thu 1 (ENG4); 2 tác vụ trả máy `OPEN`.

## D-29 — Gia hạn SBF-20: chỉ `OUTCOME_RECORDED` dựng được; dùng Zoom `VENDOR_REFUSED` (S3b1)

- `PROPOSED` và `DECIDED` là trạng thái cũ (API hiện chỉ ghi `OUTCOME_RECORDED` một lần). Jira (bản SEED-TABLE) giảm 8 → 4 ghế nhưng đang giữ 5 ghế (ENG2 còn hoàn trả chờ) ⟹ `EXCESS_NOT_REVOKED`; Adobe/Jira
  `AS_DECIDED` kèm kỳ sau bị `PERIOD_REFUSED` với gói theo tháng. Chọn Zoom (6/6 ghế, đã đến điểm điều chỉnh vì `renewalInDays: 5`), kết quả `VENDOR_REFUSED`, không kỳ sau. Cần Owner biết: 1 gia hạn (không 3).
- Báo lỗi SaaS: NEW 2, IN_PROGRESS 1, WAITING_PROVIDER 1, RESOLVED 1 (đúng §3.15). Hoàn trả: chờ thu hồi 2, hoàn tất 1.

## D-30 — Thông báo BM-09, đề xuất danh sách, chính sách, bàn giao IT (S3b2)

- BM-09: N01 ENG5 nghỉ dài `PENDING_VERIFICATION`; N02 DES4 điều chuyển gắn vào sự kiện điều chuyển đã ghi ⟹ `RECORDED`; N03 DES3 nghỉ việc `REJECTED`. Kiểu `DEPARTMENT_TRANSFER_OUT` thêm vào `DemoNotice`.
- Đề xuất danh sách phần mềm: ENG và DES, 2 chờ / 2 chấp nhận / 1 từ chối (thêm kết quả `ACCEPTED`, `POST …/acceptance`).
- Chính sách: `POL-MF1` có `1.2-08`/`1.7-08` (bước `ai.policy`); `POL-MF2` xuất bản lại yêu cầu xác nhận lại; bước mới `policy.acknowledgements` cho mọi tài khoản đăng nhập được xác nhận,
  trừ ENG1 và DES1 (`myAcknowledgement` của `GET /policies`). Tài khoản khóa (ENG5) và người bị chặn truy cập (ENG4) bị bỏ qua.
- Bàn giao IT ITA3 → ITA1: do chính bản ghi nghỉ việc của ITA3 sinh ra (`it_admin_handovers` 1 bản chưa xác nhận, 10 workspace, 11 ứng dụng, 1 thuê bao); không cần bước riêng.
  Phòng ITO làm thay tạm (`department-substitutes`) không có trong SEED-TABLE nên không seed.

## D-31 — `pnpm seed:reset` (S6a; CẦN OWNER chạy một lần thật, AC-7)

- Thêm cờ `--reset` cho `scripts/dev/seed-local.mjs` và script `seed:reset`: xác nhận đúng tên database lấy từ `.env.seed.local`, **chỉ** khi `ENVIRONMENT=LOCAL_TEST` có trong tệp (ví dụ mẫu đã thêm dòng đó);
  giữ mọi chốt cũ (`NODE_ENV=development`, host loopback, cổng API không trả lời, bản cài đặt đã ghi `LOCAL_TEST`, hai mật khẩu qua stdin). Không nới "gõ đúng tên": `--reset` và `--confirm-reset` loại trừ nhau.
- Đã chạy thật trên DB tạm: DB trống ⟹ `pnpm seed:reset -- --fixture shared-demo-v5` exit 0 trong 123 s. **Chưa chạy được nhánh reset DB có dữ liệu:** `prisma migrate reset` từ chối khi bị gọi bởi tác nhân AI
  ("Prisma Migrate detected that it was invoked by Claude Code"), cần biến đồng ý của người dùng; seed không tự đặt. Owner chạy `pnpm seed:reset` trên máy của mình để hoàn tất AC-7.
- Đổi dấu phân cách `--` của pnpm được chấp nhận ở mọi vị trí.

## D-32 — S5: flow cũ dùng người đã bỏ; nightly không kiểm được nhánh này

- `nightly.yml` hard-code `ref: dev` ở bước checkout (log run `46586169761`: `ref: dev`), nên `gh workflow run nightly.yml --ref feat/w8-seed` chạy **mã của `dev`**, không phải của nhánh seed:
  kết quả nightly (flows: 17 test hỏng, trùng tập hỏng của `dev`; mutation hỏng; integration chưa xong) **không** đo được tác động của lane seed. Các flow trên v5 vì vậy chỉ được kiểm khi nhánh vào `dev`
  (hoặc khi Owner đổi ref của workflow); không chạy flows cục bộ (quy tắc). **CẦN OWNER** quyết định cách chạy flows cho nhánh này.
- Đã sửa trong nhánh theo dữ liệu v5, không nới kiểm tra: `mf1-request-contract` (trưởng phòng sai là NV-DESH), `mf1-group-request` (hai nhân viên tạo trong flow, Zoom, nhà thầu NV-CTR1 tạo trong flow vì v5 không có nhà thầu),
  `planId`/`subscriptionOf` nhận cả tên gói đầy đủ `Ứng dụng Gói`. Đã chạy bước duyệt nhu cầu nhóm bằng API thật trên DB seed v5 (Jira, Zoom: 200).
- Còn tham chiếu người/dữ liệu của v4: `mf2-abrupt-departure` (NV-MKT2, 4 test đang `skip`), `mf3-transfer` (NV-SALH, NV-CTR1, đang `skip`), `mf1-request-contract` (gói Mailchimp, Cổng Nhân sự không có trong v5); các test này
  đã hỏng hoặc `skip` trên `dev` trước nhánh này (baseline nightly 29/11), cần vòng viết lại flow riêng.
- `seed-check-runtime.integration-spec` và `seed.integration-spec` (phòng `DES` thay `OPS`) sửa theo số đếm thật của v5 sau khi CI báo (run `46578316209`).
- Giới hạn thời gian: seed v5 đầy đủ 120–190 s trên máy local, dưới giới hạn 600000 ms của `it` seed tích hợp; giữ nguyên giới hạn.

## Vòng SR2 (02/12/2026, sau review Opus r1 `review-seed-opus-r1.md`; điều phối chốt, Owner có thể đảo)

### D-33 — Đề xuất ngân sách `RETURNED` của DES nằm ở kỳ Y+2 đang mở (SR2-I2)

- **Câu hỏi:** DES `PROPOSAL_RETURNED` ở năm Y+1, nhưng seed khóa kỳ Y+1 để gửi phiên bản FIN/ITO; `POST /budget-proposals/:id/resubmission` cần kỳ đang mở (409 `BUDGET_CYCLE.LOCKED`), nên ca "DESH sửa gửi lại" (SEED-TABLE §3.9) không làm được.
- **Đã chọn:** điều phối chốt: đặt đề xuất `RETURNED` của DES vào kỳ Y+2 (`afterNext: true`, kỳ còn mở). Kỳ Y+1 còn 3 mục: ENG `SUBMITTED`, FIN và ITO `SENT`. Hệ quả cho flow: DESH đã có đề xuất ở Y+2, nên flow gửi BM-10 Y+2 bằng người khác hoặc gửi lại đề xuất bị trả (`mf4-budget`).
- **Hoàn tác:** bỏ `afterNext: true` ở `finance.ts` (DES về Y+1, mất khả năng gửi lại).

### D-34 — Chạy lại ngày D0+1 phải exit 2 và không ghi gì (SR2-I3)

- **Câu hỏi:** PLAN §2 mục 9 và S5 đòi lượt hai exit 2 kể cả qua nửa đêm; code thật: bước collector kiểm `usage` đúng ngày `ctx.today`, sang D0+1 thì coi là chưa có và enroll lại máy, gửi thêm usage (exit 0).
- **Đã chọn:** sửa code theo PLAN (điều phối chốt): `collector.steps.ts` coi usage của **ngày bất kỳ** của đủ các công cụ của máy là "đã có". Thêm ca đơn vị (usage ngày hôm trước và ngày chạy ⟹ `present`, không gọi enroll/usage) và ca `seed-calendar.integration-spec` chạy lại sau nửa đêm (đồng hồ giả, `exitCode 2`, không bước nào khác `present`, số dòng không đổi).
- **Đo thật:** seed đầy đủ exit 0; `--continue` cùng ngày exit 2; `--continue` với đồng hồ lệch +1 ngày (tệp nạp `Date` cho cả API, worker và CLI qua `NODE_OPTIONS`, giống cách test tích hợp chỉ giả `Date`) exit 2, "ĐÃ CÓ 103", không ghi gì. Giới hạn: đồng hồ của PostgreSQL không lệch (test tích hợp cũng vậy).
- **Hoàn tác:** đổi lại điều kiện `hasUsage` thành `row.date === ctx.today` và sửa PLAN §2.9 (lượt hai D0+1 được phép ghi thêm usage).

### D-35 — Mở rộng `seed-rerun` theo SEED-TABLE §6 (SR2-I4)

- Thêm vào `datasetCounts` (lượt 1 và lượt 2 phải bằng `EXPECTED_COUNTS`): thiết bị theo trạng thái (ACTIVE 2, AWAITING_ACKNOWLEDGEMENT 1, STOP_REQUESTED 1, IN_STOCK 2, BROKEN 1, AWAITING_RETURN 1, RETIRED 1), `POL-MF1` bản đang áp có `1.2-08` và `1.7-08`, Request R06 có `replyNote`, số người bị gọi tên quá 8 Request (0), số ngày kết thúc của thuê bao/ghế nhỏ hơn `max(30/12, D0+45)` (0), ứng dụng đã ngừng (1), điều chỉnh ngân sách (PENDING 1, APPROVED 1). Số ứng dụng và gói đếm phần đang dùng (11 và 14) cạnh 1 ứng dụng đã ngừng. Không bỏ và không nới ca nào.

### D-36 — Thuê bao theo tháng kết thúc ≥ `max(30/12, D0+45)`; điểm điều chỉnh chưa qua trừ Zoom (SR2-I5)

- **Đã chọn:** `monthlyDates` đặt `endDate` = ngày muộn hơn giữa `31/12` (hoặc ngày trước ngày thanh toán nếu sang năm sau) và `max(30/12, D0+45)`. Seed 01/12 cho `endDate = 15/01/2027` (trước đây 31/12 < D0+45). Spec fixture dùng `subscriptionTerms` với bốn ngày chạy giả (`2026-11-30`, `2026-12-01`, `2026-12-15`, `2027-03-10`) và kiểm ngày kết thúc thật; ca "kept seats" (bảng không dùng) thay bằng ca "mua" (ghế nền + ghế trống = cột Mua của §2).
- **Ngoại lệ có chủ ý:** điểm điều chỉnh (7 ngày trước ngày thanh toán của gói tháng) phải chưa qua trên mọi thuê bao **trừ Zoom**, vì `POST /subscription-renewals` chỉ nhận từ điểm điều chỉnh (409 `BEFORE_ADJUSTMENT_POINT`), nên kết quả gia hạn `OUTCOME_RECORDED` của Zoom (D-29) cần Zoom đã tới điểm. Các thuê bao khác `renewalInDays: 20` (điểm ở D0+13).
- **Hoàn tác:** bỏ `endFloorOf` trong `catalog.steps.ts`.

### D-37 — Phần SEED-TABLE đã dựng thêm và phần còn thiếu, ghi rõ (SR2-I6)

- **Dựng thêm:** (a) ứng dụng đã ngừng: thêm ứng dụng thứ 12 "Skype for Business" (một gói K2, không thuê bao, không ghế) ngoài 11 của §2; `catalog.retirement` chạy (`retiredApplications: ['skype']`). (b) Điều chỉnh ngân sách SBF-11: bước mới `demo.budget-adjustments` (`budget-adjustments.steps.ts`) theo `fixture.budgetAdjustments`: bổ sung ENG `PENDING`, chuyển ENG → DES `APPROVED`. §3.9 ghi "DRAFT, SENT" nhưng điều chỉnh hiện chỉ có `PENDING/APPROVED/REJECTED` (xin là gửi) nên ánh xạ thành `PENDING` và `APPROVED`.
- **Còn thiếu so với SEED-TABLE (không im lặng):** đèn kỳ chốt ENG/DES/FIN/ITO (`demo.budget-reviews` cần hóa đơn S4 và chốt tháng); phiên bản `CHANGES_REQUESTED` lịch sử của năm Y (không tạo thêm được phiên bản cũ sau khi phiên bản năm đã `APPROVED`; `REJECTED` đã bỏ ở QĐ-111ad); hợp đồng PDF, hóa đơn W8-INV, thẻ phân tích (S4, chờ A3S). Mỗi mục có dòng trong README v5 ("Không dựng được qua API").

### D-38 — `seed:reset` an toàn hơn (SR2-M1, M2)

- Từ chối `--reset` khi `check` exit 1 (bắt `--confirm-reset <tên>` gõ tay: trường hợp địa chỉ loopback là đường hầm tới DB dùng chung mà schema hỏng làm `check` không đọc được `ENVIRONMENT`); in tên database và chờ 3 giây (`delay` tiêm được) trước `migrate reset`; test thêm: `NODE_ENV` khác `development` với `--reset`, `check` exit 1, thứ tự chờ.

### D-39 — `hasLaterPhase` không được che xung đột (SR2-M3)

- Ca đơn vị chứng minh lỗi thật (R41 kẹt ở `AWAITING_SPEND_SUBMISSION/BLOCKED` vẫn báo `present`). Sửa: lượt đầu chỉ `present` khi vị trí hiện tại đạt đích của một pha sau (`reachedByLaterPhase`), ngược lại vẫn là `conflict`.

### D-40 — Bỏ bước chết của v4 (SR2-M4)

- Xóa: `catalog.seat-purchases` (R61), `demo.out-of-process`, `demo.machine-account`, `demo.renewal` (Postman R33), `requests.draft` (một bản nháp của v4, trường `draft`), `personnel.department-substitutes` (v5 không seed người làm thay, D-30) cùng spec và trường fixture. Giữ trong tập `WAITS_FOR_S4` các bước S4 sẽ viết lại (`ai.short-reason`, `ai.analysis-levels`, `demo.contracts`, `demo.purchase-invoices`, `demo.budget-reviews`).

### D-41 — `nightly.yml` nhận `ref` (SR2-I7)

- `workflow_dispatch.inputs.ref` (mặc định `dev`, kiểu string) dùng ở ba bước checkout (`ref: ${{ inputs.ref || 'dev' }}`); lịch chạy Chủ nhật vẫn `dev`. Không đổi gì khác. Chạy: `gh workflow run nightly.yml --ref feat/w8-seed -f ref=feat/w8-seed`.

### D-42 — Gộp `origin/int/redesign-w8` (3130e03da: làn TEST + làn AI) vào nhánh seed

- Gộp tự động, **không có xung đột** (int không chạm `src/cli/seed/**`, `test/flows/**` hay `test/support/flows/**` của nhánh này). Làm S4 đầy đủ sau khi gộp (A3S `src/core/simulated-invoice-marker.ts` đã có). Hoàn tác: `git revert -m 1` commit gộp (mất S4).

### D-43 — S4 đầy đủ: hợp đồng, hóa đơn W8-INV-01…10, bộ đọc mô phỏng, thẻ phân tích

- Fixture mới `shared-demo-v5/documents.ts` (kiểu `DemoContract`, `DemoInvoice`, `DemoInvoiceReading`): 5 hợp đồng PDF, 10 hóa đơn (CONFIRMED 4, SUBMITTED 4, RETURNED 2). PDF dựng bằng `withSimInvoiceMarker` từ `src/core` (chỉ `src/core`, không import `ai-assist`); bộ đọc `POST /purchase-invoice-readings` gọi **trước** khi nộp hóa đơn rồi chờ xong (COMPLETED 6, FAILED 1 sau 2 lần thử, NOT_READABLE 1); hóa đơn xác nhận có bản chụp đối soát (4/4, gồm INV-01 từ đọc thật).
- Thứ tự: `ai.policy` và `ai.switches` chạy **trước** mọi Request (thẻ phân tích chỉ sinh khi công tắc bật); số audit ghi đè vẫn **5**. Bước `ai.analysis-levels` chờ thẻ hết "tạm thời" rồi đếm theo mức (ASK_MORE 5, CONSIDER 1, NO_ISSUE_FOUND 2 trên 8 dòng); bỏ ca `ai.short-reason` (Request v4 của ENG3).
- "Mua seat" của SEED-TABLE (INV-02 Jira, INV-06 Canva): không Request nào của v5 mua ghế lẻ ⟹ hóa đơn của kỳ thuê bao. `demo.budget-reviews` (đèn kỳ chốt) vẫn không chạy (cần cả năm chi tiêu).
- Test tích hợp seed (`seed`, `seed-rerun`, `seed-calendar`, `seed-bootstrap`, `_serial/seed-check-runtime`) và mẫu flows bật `AI_ANALYSIS_LOOP_ENABLED=1` (vòng việc AI chạy để bộ đọc và thẻ có người xử lý). Rủi ro: lượt seed dài hơn (5–7 phút local) so với trần 600000 ms của `it`; đo ở CI.

### D-44 — Bỏ mọi dữ liệu chi ngoài quy trình khỏi v5 (Owner 02/12)

- Đã bỏ: bước `demo.out-of-process` và hằng `OUT_OF_PROCESS_SPENT` (đã xóa ở M-4), hàm `receiptPdf`/`ReceiptSpec` (biên nhận ngoài quy trình) cùng spec, lời nhắc trong `file-kit.ts`; không hóa đơn `OOP-`, không ca ngoài quy trình. Ngân sách chỉ đến từ chu trình đề xuất → phiên bản → duyệt (và baseline cho phòng không trưởng).
- Còn lại, **Owner đã duyệt 02/12/2026 (D-44 = A)**, ghi ở `docs/rules/operational-commands.md`: `lockBudgetCycle` (đặt hạn nộp về hôm qua để khóa kỳ, bắt buộc để gửi phiên bản; qua `DemoAccountsApi`) và `markClosedSeatMonths` (dấu tháng đã đóng `seat_month_runs`, ngoại lệ đã ghi trong SPEC/`operational-commands.md`; không ghi tiền nhưng ảnh hưởng đèn): bỏ cái nào thì ngân sách chặt DES/FIN và đèn kỳ chốt đổi.

### D-45 — Ngân sách Y+1 của FIN và ITO tính từ ghế nền × 12 tháng (Owner 02/12)

- `DemoNextYear.fromBaselineSeats`: số tiền của BM-10 và base phiên bản = tổng giá tháng của ghế K2 nền của phòng × 12 (`nextYearBaselineAmount` trong `budget-targets.ts`, cùng cách `baseFor` đếm ghế). Đo 01/12/2026: FIN 56.100.000, ITO 70.560.000 (trước 20.000.000 và 25.000.000); ENG (100.000.000, `SUBMITTED`) giữ nguyên. Ngân sách chặt năm hiện hành của DES/FIN giữ như thiết kế. Việc sửa phép tính "running-uncommitted" Y+1 nằm ở nhánh `fix/w8-budget-next-year`, không đổi `src/modules/**`.

### D-46 — MF-5: usage từ file thật của hãng và kênh Tool (Owner 02/12, thay Q1 "chờ")

- Nguồn M365 (`Exchange Last Activity Date`, mọi người giữ có dòng gần trừ hai ca), Jira (header thật; ô trống và `Never`), Figma (nhật ký sự kiện, giả định log đầy đủ), Adobe và ChatGPT Members (roster), GitHub (roster xuất 10 ngày trước ⟹ STALE), Canva không nguồn; sinh bởi `steps/vendor-files.ts`, tạo/nhập/xác nhận qua API. Ca: G3 ENG5·Jira và ITA2·M365 (ITO không trưởng ⟹ `WAITING_FOR_HEAD`), G4 DESH·M365 79 ngày, FINH·Figma 95 ngày, FIN1·Jira 65 ngày. **Đo thật khớp** (bảng từng ghế ở README §8, SEED-TABLE §3.10).
- `Never` không đọc được như ngày (dòng bị loại khỏi nhập, người đó vắng ⟹ G3): BE hiện không có cách đọc từ "Never" là chưa từng dùng. **Chờ gói tool-vendor:** Leaderboard ChatGPT (`Tokens > 0` trong cửa sổ, `ACTIVE_IN_WINDOW`), ghép Members + Leaderboard, XLSX, kênh theo tài khoản. Collector: Codex gửi cho SV-LT-001 và SV-LT-002 (body như Tool: `responses`, `totalTokens`, `PARTIAL`; một lượt một ngày vì BE chỉ nhận từ lúc xác nhận), SV-LT-002 còn gửi Claude Code ngoài allowlist ⟹ `COLLECTOR_UNLISTED`. **Không dựng được** ca collector STALE (> 14 ngày) qua API.
- G3 đầu tiên của Q1 (DESH·Adobe) chuyển sang ITA2·M365 vì một người giữ một chuỗi ghế chỉ một kết quả (review `tool-vendor-2026-12-02` mục Q1).

### D-47 — Không seed phần mềm nội bộ (Owner 02/12)

- Bỏ ứng dụng `hr-portal` (Cổng Nhân sự Nội bộ, `INTERNAL`) và gói K5 `hr-portal-access` (P14). Request R27 (FIN2) và R28 (DESH) và R50 (ENG4) chuyển sang gói SaaS giữ nguyên trạng thái: R27 ENG3·Zoom `AWAITING_EXECUTION`, R28 ENG2·Adobe `AWAITING_EXECUTION`, R50 ENG4·Jira `PENDING` ⟹ `CANCELLED`. Số đếm theo trạng thái không đổi; ứng dụng 10 + 1 đã ngừng, gói 13. Flow `mf1-request-contract` đổi ca "IT Admin tự cấp" sang gói Canva (trưởng phòng ITO duyệt nhu cầu, trình lô, Người duyệt chi). Hoàn tác: thêm lại ứng dụng và ba Request cũ trong `catalog.ts`, `requests-extra.ts`.
