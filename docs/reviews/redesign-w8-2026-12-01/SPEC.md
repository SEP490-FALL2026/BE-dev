# SPEC — Đợt 8: sửa test theo nguyên nhân chung, sửa lỗi AI backend, seed demo gọn, tài liệu chạy local (01/12/2026, bản 1.0)

> Chỉ tài liệu, chưa có code. Chưa qua soát độc lập; **chưa chạy test/build/DB** (theo `docs/guides/quy-trinh-code-ai.md`: full test chỉ chạy trên CI GitHub). Mọi con số test là **ước lượng từ log CI nền**,
> kiểm lại bằng CI (§5.1.5). Mọi `file:line` tính từ gốc BE ở `dev` `7deb4c24` nếu không ghi khác; chỗ chưa mở từng file ghi "xác minh ở gói".

- **Kế hoạch:** [PLAN.md](PLAN.md) · **Câu hỏi Owner:** [QUESTIONS.md](QUESTIONS.md) · **Bảng dữ liệu seed:** [SEED-TABLE.md](SEED-TABLE.md).
- **Nền:** `origin/dev` `7deb4c24` (= #115 đợt 6 rút gọn + #117 đợt 5 AI). CI nền so test: `dev` run `46116992628` (**637 tên test đỏ / 108 file**; file thông điệp ở
  `D:/FPT/FALL2026/NOTE MD/ci-baseline-46116992628/`, lược ở §5.1.1).
- **Skill-first (CLAUDE.md workspace):** mọi lượt thực thi bắt đầu bằng Skill Preflight — quy trình `superpowers:executing-plans` (hoặc `superpowers:subagent-driven-development`), chuyên đề
  `agent-skills:incremental-implementation`, `superpowers:test-driven-development` (code AI/seed), `superpowers:systematic-debugging` (gói sửa test đỏ), repo skill
  `.claude/skills/be-quick-check/SKILL.md`, kết thúc bằng `superpowers:verification-before-completion`. Báo cáo liệt kê skill đã đọc.
- **Nguồn (thứ tự thẩm quyền):** (1) quyết định Owner 30/11 (danh sách giao cho đợt 8, chép ở §2.1); (2) handoff `docs/reviews/coordinator-2026-11-28/HANDOFF-CHAT.md` §6, §9 và
  `coordinator-2026-11-30/HANDOFF-CHAT.md` §5; (3) nợ test `FIX-TEST-*.md`, `PROGRESS-*.md`, `OVERNIGHT-DECISIONS-*.md` của `redesign-w5-ai-2026-11-29/` và `redesign-w6-2026-11-29/`;
  (4) báo cáo E2E AI `NOTE MD/e2e-w5/report.md` §2; (5) code `7deb4c24`; (6) `docs/guides/seed.md`, `docs/rules/operational-commands.md`.

## Mục lục

§1 Mục tiêu · §2 Phạm vi · §3 Phối hợp nhánh AI-upgrade · §4 Bảng mục W8-xx · §5 Hành vi đúng (5.1 sửa test · 5.2 AI backend · 5.3 đọc hóa đơn · 5.4 phân tích · 5.5 đối chiếu khi duyệt ·
5.6 thông điệp và việc nhỏ · 5.7 tài liệu · 5.8 seed) · §6 Nghiệm thu · §7 Sở hữu file · §8 Sáu mục cốt lõi (lệnh, cấu trúc, kiểu mã, kiểm thử, ranh giới) · §9 Rủi ro · §10 Giả định và tự chốt.

## 1. Mục tiêu

Bốn nhóm việc, **không thêm route mới, không đổi luật tiền/quyền ngoài những dòng ghi ở §5**:

1. **Đưa CI integration về 0 test đỏ** (hoặc mỗi test còn đỏ có lý do ghi sổ): sửa theo **nguyên nhân chung ở helper trước**, rồi từng file; chỉ xóa test của tính năng đã bỏ, theo danh sách Owner duyệt.
2. **Sửa lỗi AI backend** từ nghiệm thu E2E 30/11 và quyết định Owner: vòng việc, lỗi nhà cung cấp, hạn mức, nội dung lưu, đọc hóa đơn, phân tích, đối chiếu khi duyệt, thông điệp vi/en, CORS, thứ tự lô.
3. **Seed demo gọn và chắc**: 4 phòng, 20 người (kể cả Super Admin), 11 ứng dụng; mỗi luồng chính và phụ có 2–3 bản ghi ở **mỗi trạng thái xuất phát** của demo; một lệnh reset luôn chạy; CI chạy seed hai lần trên DB mới.
4. **Tài liệu chạy local**: viết lại hướng dẫn (đang trỏ repo/cổng cũ), sửa đường dẫn cứng của script tạo bucket, runbook seed lại VPS.

**Thành công khi** (chi tiết §6): CI đầy đủ trên `int/redesign-w8` có `quality`, `http-contract`, `integration-inband`, `e2e-smoke` xanh; ba shard integration **0 test đỏ ngoài danh sách lý do (≤ 15 mục dự kiến)**; số operation vẫn **486**;
spec seed hai lượt xanh; mọi mục §5 có test chứng minh (unit đỏ trước khi code).

## 2. Phạm vi

### 2.1. Trong phạm vi (Owner 30/11 — chép nguyên, mỗi dòng gắn mã §4)

- **Test (W8-T):** sửa theo nguyên nhân chung ở helper trước, rồi từng file; chỉ xóa test của tính năng đã bỏ, kèm danh sách ứng viên cho Owner duyệt; khoảng 10 giờ code chia nhiều làn song song.
- **AI backend (W8-AI):** không chạy chế độ model thật khi dịch vụ AI chưa cấu hình; lỗi cấu hình/ủy quyền từ dịch vụ AI không tiêu hao lượt thử lại; tạm dừng vòng việc sau nhiều lần nhà cung cấp lỗi liên tiếp;
  cho yêu cầu đọc hóa đơn mới sau một lần thất bại (tính vào hạn mức 20/giờ); nội dung lưu của lần gọi đọc hóa đơn chỉ giữ id tài liệu, hash, kích thước; timeout AI mặc định 120000 ms đọc từ cấu hình;
  lỗi không phải lỗi dịch vụ AI được ghi log, lỗi chập chờn DB thành có thể thử lại; vòng việc **bật mặc định**, test tắt bằng `AI_ANALYSIS_LOOP_ENABLED=0`, ghi tài liệu, file đặt tên `*.job.ts`;
  chung một bản cài đặt SQL hàng đợi và hằng thời gian; trừ hạn mức **ngoài** giao dịch DB và trả `Retry-After`; phân tích dùng ngôn ngữ của request.
- **Đọc hóa đơn (W8-INV):** số VND như `508.000` đọc là nghìn; tên tháng (`Mar 2026`, `Tháng 11/2026`) được nhận; ký hiệu `€ $ £ ₫ đ` ánh xạ sang mã ISO; cùng tài liệu đọc lại với `kind` khác thì tính lại gợi ý dòng.
  **Bổ sung của điều phối 01/12:** tên tháng phải được nhận cả ở **ngày xuất hóa đơn** (`dateOf`), không chỉ kỳ (`periodOf`) — `03 May 2018`, `April 1, 2017`, `Ngày 15 tháng 11 năm 2026` hiện ra `NEEDS_CHECK`.
- **Phân tích (W8-ANL):** luật "thời hạn xin so với thời hạn nêu trong lý do" do **code BE** làm (đọc "một tuần", "2 tháng" trong lý do, so với số tháng xin) thay model; trích dẫn mục đích chứa JSON, URL hoặc lời duyệt ⟹ coi như
  "không nêu việc"; bộ lọc câu hỏi bỏ qua chữ số thuộc tên công cụ; khử fact trùng.
- **Đối chiếu khi duyệt (W8-XCK):** audit ghi đè và câu trả lời checklist ghi thêm id và tên các gói xung đột theo từng người; gia hạn giữ đối chiếu; xác nhận gửi ngay lần đầu được nhận; hóa đơn đã xác nhận thì đối soát hiện kết quả **tại thời điểm xác nhận**.
- **Thông điệp và việc nhỏ (W8-MSG):** bản vi/en cho mã AI, phân tích quyết định, đọc hóa đơn, thư viện chính sách còn thiếu; `INTERNAL_SERVER_ERROR` và `AUTH.*`; `Content-Disposition` trong CORS; sửa thứ tự lô (`heldBy`).
- **Tài liệu (W8-DOC):** viết lại hướng dẫn chạy local; sửa đường dẫn cứng của `create-local-bucket.mjs`.
- **Seed (W8-SEED):** thực tế nhưng gọn (3–4 phòng, 15–20 người, 8–10 ứng dụng SaaS quen thuộc, giá hợp lý); 2–3 bản ghi mỗi trạng thái xuất phát của mỗi luồng; **một lệnh reset** (DB mới, migrate, seed) luôn chạy; mọi ngày tính theo hôm nay
  ở múi giờ tổ chức, không gì hết hạn trước 30/12/2026; chỉ seed qua API công khai / repo sở hữu; test CI chạy seed hai lần trên DB mới và kiểm bản ghi từng luồng; runbook seed lại server; dữ liệu demo AI (ca đối chiếu, thẻ phân tích, hóa đơn)
  và phiên bản chính sách chứa câu `1.2-08`, `1.7-08`; tái dùng `src/cli/seed`.

### 2.2. Ngoài phạm vi

| Việc | Lý do |
|---|---|
| App **Tool** (collector riêng) | Owner 30/11: không làm trong đợt này |
| `docs/reviews/coordinator-2026-11-30/PROMPT-4-6-TASKS.md`, dọn code chết R5/R20 và danh sách "Đã biết từ đợt 3" (handoff 28/11 §7.B) | Làm ở Prompt 4+6 (sau đợt 7); đợt 8 **không xóa code nguồn chết**, chỉ sửa test/fixture |
| Đợt 7 (flow phụ còn lại: 11 việc SBF-INVENTORY) | Sau đợt 8 theo lộ trình Owner |
| Nhánh **AI-upgrade** (repo `AI-module-SEP`, prompt v2, 9B, OCR, bộ dữ liệu ≥ 100 ca) | Chạy song song, SPEC riêng: `docs/reviews/ai-upgrade-2026-12-01/` (§3) |
| 776 mã lỗi + 410 khóa thành công còn lại của nợ thông điệp (`redesign-w6-2026-11-29/pkg/m-msg.md`) | Owner chỉ chọn nhóm AI, phân tích quyết định, đọc hóa đơn, thư viện chính sách, `INTERNAL_SERVER_ERROR`, `AUTH.*`; phần còn lại hỏi ở QUESTIONS |
| Mô tả API cho FE (Docs `Figma UI-UX/API-Integration/`) | Bước 9 của quy trình: Opus viết **sau** khi `int/redesign-w8` vào `dev` (thay đổi thấy được: `Retry-After`, `Content-Disposition`, văn bản vi/en, `kind` đọc lại) |
| Sổ QĐ (`QĐ-121+`) | Lượt tài liệu cuối |
| Nợ nhận dữ liệu lỏng, D-15 và các nợ nhỏ khác của handoff 30/11 §5 | Chưa được Owner đưa vào danh sách đợt 8 ⟹ liệt kê ở QUESTIONS (nhóm ứng viên) với khuyến nghị; **mặc định ngoài** tới khi Owner trả lời |

### 2.3. Giả định (ghi để Owner sửa ngay; xem thêm §10)

1. Fixture seed mới là fixture **mới** song song rồi thay `shared-demo-v4` (không sửa tại chỗ), vì `test/flows` (nightly) và các spec `seed*` đang buộc vào mã người `NV-DEV3`… của v4 (QUESTIONS W8-Q-S1).
2. Giá ứng dụng là **giá mô phỏng** làm tròn theo niêm yết công khai × tỷ giá tròn, không phải báo giá (SEED-TABLE §2); Owner duyệt bảng giá.
3. Nghiệm thu chỉ ở CI GitHub; máy local chỉ chạy bộ kiểm nhanh (PLAN §4).
4. Số operation giữ **486**; đợt 8 không thêm/xóa route, không `deprecated`.
5. Không migration mới, **trừ** một ca có thể cần (lưu kết quả đối soát tại thời điểm xác nhận, §5.5(4)) — dừng hỏi Owner trước khi tạo (QUESTIONS W8-Q-X3).

## 3. Phối hợp với nhánh AI-upgrade (`docs/reviews/ai-upgrade-2026-12-01/`, commit `39d08f278`)

Nhánh AI-upgrade **không sửa BE**; nó đo trước/sau và liệt kê việc BE ở §4.1 của SPEC đó. Đối chiếu:

| Mã của AI-upgrade | Việc | Trong SPEC này |
|---|---|---|
| B1 | `numberOf` VND nhóm nghìn | W8-INV-01 (gói A4) |
| B2 | tên tháng en/vi ở kỳ **và** `dateOf` | W8-INV-02, W8-INV-03 (gói A4) |
| B3 | ký hiệu tiền → ISO, locale theo tiền đã ánh xạ | W8-INV-04 (gói A4) |
| B4 | `TERM` bằng code | W8-ANL-01 (gói A5) |
| B5 | tiêm lệnh ở `purpose` ⟹ `NO_TASK` | W8-ANL-02 (gói A5) |
| B6 | H5 bỏ qua chữ số trong tên công cụ | W8-ANL-03 (gói A5) |
| B7 | khử fact trùng `(code, label)` | W8-ANL-04 (gói A5) |
| B8 | BE suy `ONE_MISSING` khi một quote của cặp là `null` | **ứng viên** — QUESTIONS W8-Q-AI7 (khuyến nghị: làm, nằm gọn trong A5) |
| B9 | `dateOf` nếu B2 chỉ làm `periodOf` | **đã gộp**: W8-INV-03 bắt buộc phủ `dateOf` (không còn là ứng viên) |
| B10 | kỳ dạng khoảng ngày → tháng (chờ Q7 của họ) | **ứng viên** — QUESTIONS W8-Q-AI8 (khuyến nghị A của họ; luật nghiệp vụ, Owner quyết) |
| B11 | nhận cờ "chữ từ OCR" (trường tùy chọn mới ở contract v2) | **ứng viên chặn** — QUESTIONS W8-Q-AI9 (khuyến nghị: chưa làm; chỉ cần khi OCR bật, và là đổi contract `strictObject`) |

Quy tắc phối hợp: (a) hai nhánh **không sửa chung file** — nhánh AI-upgrade chỉ chạm repo AI + `NOTE MD`; (b) số đo "sau" của họ chạy trên `int/redesign-w8` sau khi A4/A5 vào; (c) test vàng của họ không nằm trong `test/` của BE;
(d) mọi đổi `contract v2` cần Owner (không thuộc đợt 8).

## 4. Bảng mục W8-xx

| Mã | Mục | Gói | Làn |
|---|---|---|---|
| W8-T-01…06 | Sửa test theo nhóm nguyên nhân (§5.1) | T0–T7 | TA, TB |
| W8-AI-01 | Vòng việc bật mặc định, `AI_ANALYSIS_LOOP_ENABLED`, `*.job.ts`, timeout từ cấu hình | A0 | AA |
| W8-AI-02 | Một bản SQL hàng đợi + hằng thời gian chung | A1 | AA |
| W8-AI-03 | MODEL chưa cấu hình ⟹ không chạy; lỗi cấu hình/ủy quyền không tiêu lượt; ngắt mạch; lỗi ngoài AI; lỗi DB thoáng qua; ngôn ngữ request | A2 | AA |
| W8-AI-04 | Đọc hóa đơn: yêu cầu mới sau thất bại; trừ hạn mức ngoài giao dịch + `Retry-After`; nội dung lưu tối thiểu; đọc lại với `kind` khác | A3 | AA |
| W8-INV-01…04 | Số VND, tên tháng (`periodOf`, `dateOf`), ký hiệu tiền | A4 | AB |
| W8-ANL-01…04 | TERM bằng code, tiêm lệnh purpose, chữ số trong tên công cụ, fact trùng | A5 | AB |
| W8-XCK-01…04 | Audit + checklist ghi gói xung đột; gia hạn giữ đối chiếu; xác nhận ngay lần đầu; đối soát tại thời điểm xác nhận | A6 | AB |
| W8-MSG-01…03 | Thông điệp vi/en; CORS `Content-Disposition`; `heldBy` orderBy | A7 | AB |
| W8-SEED-09 | Mô phỏng đọc hóa đơn theo sha256 của PDF demo (chỉ `SIMULATED`; có điều kiện, W8-Q-S5) | A3S | AA |
| W8-DOC-01…02 | Hướng dẫn chạy local; script tạo bucket | D1 | DOC |
| W8-SEED-01…08 | Fixture mới, lệnh reset, test CI hai lượt, dữ liệu AI, runbook (§5.8) | S0–S6 | SEED |

## 5. Hành vi đúng

### 5.1. Sửa test (W8-T)

#### 5.1.1. Số liệu nền (đếm từ `failing-tests-with-message.txt`, 638 dòng = 637 tên + 1 tên lặp)

Phân loại theo **thông điệp đầu tiên** của log (tự đếm, kiểm lại ở gói T0):

| Nhóm | Dấu hiệu thông điệp | Số test | Ghi chú |
|---|---|---|---|
| N1 | `expected N "X", got N "Forbidden"` | 291 | 403 ở route cần IT Admin phụ trách |
| N1 | `PROVISIONING.NOT_IN_CHARGE` (`Only the IT Admin in charge or an appointed substitute…`) | 126 | cùng gốc: tổng N1 = **417** (Owner ước ~410) |
| N2 | `no seat of <code>` | **55** | Owner ước 42; đếm lại ra 55 (31 checklist thu hồi K1, 11 "my software rights", 6 thu hồi theo loại cấp, 7 còn lại) |
| N3 | `plans_key_binding_k*` (CHECK trên `plans`) | 16 | 13 `subscriptions…constraints`, 2 `plan terms`, 1 `plans and workspace profiles` |
| N4 | Còn lại | **150** | Owner ước ~170 (do N2 đếm 42) |

Phân nhóm N4 theo thông điệp (số test): `toEqual` 28 · `toBe` 13 · `expected OK got Not Found` 15 · `expected OK got Unprocessable` 15 · `expected Created got Unprocessable` 12 · `expected Created got Conflict` 10 ·
`TypeError … reading 'id'` 12 (**dây chuyền** của một helper trả `undefined`) · `device: VALIDATION_ERROR` 9 · `changeSeats … SUBSCRIPTION.SEAT_COUNT_VIA_LEDGER` 7 · `department_it_substitutes.organization_id NOT NULL` 3 ·
`plan_workspace_admins` FK 3 · `A personal right of a KN plan names its months…` 3 · `plan_change_blocked: LICENSE_LOTS` 3 · `SubscriptionDuplicatePlanError` 2 · còn lẻ (CHECK `subscriptions_active_term_monthly_price`, `employees_work_state_matches_status`,
`employee_placements_no_overlap`, `EMPLOYEE.NOT_STARTED`, "Fewer than N backends reached a lock wait") ~12.

Phân bố file: 108 file — licensing 32, requests 28, personnel 17, catalog 13, budgets 6, devices 3, optimization 3, usage 3, organization 2, dashboards 1 (danh sách đầy đủ ở `failing-files.txt`).

Nền gồm nợ cũ (113 test từ trước đợt 3), 55 test fixture đợt 3 (`DELTA-W3-FINAL.md` §1) và nợ đợt 4–6. Handoff 28/11 §6 đã chốt: **luật còn hiệu lực ⟹ sửa fixture, không đổi kỳ vọng.**

#### 5.1.2. Nguyên nhân chung (giả thuyết, có nguồn code) và cách sửa

| # | Nhóm | Nguyên nhân | Sửa (ở helper) | Dự kiến xanh |
|---|---|---|---|---|
| H1 | N1 (417) | Từ `QĐ-118` mọi thao tác cấp/thu hồi/đọc cần **IT Admin phụ trách phòng của người nhận** (`provisioning-task-frame.service.ts:~150-180` → `itAdminsActingFor`, `provisioning.policy.ts:~216` `assertActingItAdmin`). `SeatHarness.start` (`test/support/seat-baseline-harness.ts:~120`) dựng phòng seed **không có `it_admin_employee_id`** và tài khoản `it1` chỉ có vai; `ProvisioningHarness.department()` (`provisioning-harness.ts:196`) chỉ đặt IT khi test truyền vào. `setItAdminInCharge` có ở `request-harness.ts:299` nhưng mỗi spec phải tự gọi | Đặt `it1` làm IT phụ trách phòng seed trong `SeatHarness.start`; `department()` mặc định `it1` khi không truyền (có tham số tắt cho test cố ý không có IT); giữ `ghost-seat-world.ts`/`devices-harness.ts` đã có logic riêng | 350–400 |
| H2 | N2 (55) | Helper `seat()` ở 4 nơi (`revocation-harness.ts:~148`, `seat-revocation-harness.ts:~65`, `return-harness.ts:~124`, `dashboard-harness.ts:~96`) dựng ghế qua **baseline** (`written`) rồi tìm assignment; baseline không tạo được ghế cho gói K1/KN (KN bắt buộc nêu tháng và ngày tính phí) ⟹ "no seat of E-GN-KN" | Dựng ghế K1/KN qua đường cấp thật (`ProvisioningHarness.granted` + hoàn tất) hoặc builder; gom một helper dùng chung ở `test/support/` (không assertion — gate `test-support-structure`) | 45–55 (chồng H1 một phần) |
| H3 | N3 (16) | `plans_key_binding_k4`: `CHECK (provisioning_type='K4') = (key_binding IS NOT NULL)` (`prisma/migrations/20261124100200_device_activations/migration.sql:74`); fixture raw SQL tạo gói không đặt `key_binding` cho K4 hoặc đặt cho gói khác K4 | Sửa builder gói cũ (`test/support/builders/legacy-*.ts`, `legacy-pricing.ts`) đặt `key_binding` đúng kiểu; **không** nới CHECK | 16 |
| H4 | N4 gốc chung nhỏ | `changeSeats` (`seat-baseline-harness.ts:~75`) gọi `PATCH /subscriptions/{id}` với số ghế: từ đợt 3 là `SUBSCRIPTION.SEAT_COUNT_VIA_LEDGER` (7); INSERT thô thiếu `organization_id` (3); FK `plan_workspace_admins` (3); thiết bị gửi sai body (9) | Sửa helper/builder tương ứng; ca KN, DUPLICATE_PLAN, `LICENSE_LOTS` theo luật hiện hành (đổi fixture) | 40–60 |
| H5 | N4 còn lại | Từng file (kỳ vọng `OK` nhưng `Not Found`/`Unprocessable`…) — có thể là fixture, route đổi từ đợt 3–6, hoặc lỗi thật | Xử lý từng file ở T3–T5; **lỗi thật (500, sai tiền/luồng/quyền) ⟹ dừng, chuyển làn nghiệp vụ** | 40–80 |

Các con số "dự kiến xanh" là **ước lượng** để chia việc, không phải cam kết; gói T0 chạy CI đo thật và cập nhật bảng (PLAN T0). Mục tiêu cuối **0 đỏ**, mỗi test còn lại phải nằm trong `FIX-TEST-w8.md` với một trong các lý do:
(a) tính năng đã bỏ và Owner duyệt xóa; (b) chập chờn có bằng chứng ≥ 2 run (ví dụ `beneficiary-gone-cancellation` đảo thứ tự UUID, `transfer-grace-regrant` 17–24h UTC); (c) phụ thuộc quyết định Owner đang mở. Dự kiến ≤ 15.

#### 5.1.3. Thứ tự

1. **T0** đo + sửa H1 (một thay đổi nhỏ ở harness gốc), CI đầy đủ, ghi bảng "còn lại theo file" vào `PROGRESS-w8.md`.
2. **T1** (H2), **T2** (H3) làn TB sau khi T0 vào `int`; **T3** (H4 + licensing) làn TA song song.
3. **T3–T6** từng file theo thư mục (T3 licensing · T4 personnel+devices · T5 requests+budgets · T6 catalog+optimization+usage+organization+dashboards); mỗi gói đọc bảng "còn lại" mới nhất.
4. **T7** gỡ cầu nối test cũ và xóa test theo danh sách Owner duyệt; **cổng cuối** CI + `FIX-TEST-w8.md`.

#### 5.1.4. Luật sửa test (không thương lượng)

- Không nới matcher, không `.skip`/`.todo`, không đổi `toEqual` thành `toMatchObject`, không nới gate, không thêm mục vào danh sách miễn. Đổi **fixture/helper**; đổi kỳ vọng chỉ khi luật nghiệp vụ đã đổi có nguồn (SPEC/QĐ) và ghi dòng vào `FIX-TEST-w8.md` với nguồn.
- Trước/sau mỗi file: đếm `it(`/`test(` và `expect(` (README test: "kiểm tra số it/test trước và sau"); giảm ⟹ phải có dòng "xóa theo danh sách Owner".
- Test mới/đổi mã lỗi **khẳng định mã `error.code`** (không chỉ status).
- Tên test: không mã nội bộ `QĐ-…` mới trong mô tả OpenAPI (test thì được, theo thông lệ file hiện có).

#### 5.1.5. Cách kiểm CI so nền (từng test)

Theo handoff 29/11 §5: tên test đỏ `grep -oE "● .* › .*" | sed 's/\r//' | sort -u`; `comm -13 <nền> <run>` ⟹ **phải rỗng** (không đỏ mới); thông điệp: so 4 dòng đầu sau mỗi `●` (bỏ uuid/timestamp). **Đợt 8 đảo chiều:** đo thêm `comm -23 <nền> <run>` = **số test đã xanh**; tiêu chí nghiệm thu: `đỏ_còn_lại = nền − xanh` và `đỏ_còn_lại ⊆ FIX-TEST-w8.md`.
Run PR chỉ chạy phần integration bị ảnh hưởng ⟹ chỉ so tập con; run tay `gh workflow run ci.yml --ref <nhánh>` mới cho bộ đầy đủ. Agent hay ghi "CI xanh" cho run có integration đỏ — điều phối tự kiểm.

#### 5.1.6. Xóa test — chỉ khi tính năng đã bỏ

Danh sách ứng viên ở QUESTIONS W8-Q-T1 (kèm bằng chứng và nhóm "xóa ngay" / "xóa cùng code ở Prompt 4+6" / "sửa chứ không xóa"). **Không xóa gì trước khi Owner duyệt từng dòng.** Cầu nối test `test/support/legacy-perpetual-lot-bridge.ts` + trigger ở `disposable-database.ts:~298`
(sinh lô cho K4 `PERPETUAL`) gỡ ở T6; fixture K4 đi qua `POST /license-lots` (handoff 28/11 §6).

### 5.2. Vòng việc và lỗi nhà cung cấp (W8-AI-01…04)

Nguồn: Owner 30/11; `analysis-run.service.ts` (vòng `tick`, `ANALYSIS_POLL_MS`, `CALL_TIMEOUT_MS = 120_000`), `invoice-reading-run.service.ts` (`AbortSignal.timeout(120_000)`), `ai-service-environment.policy.ts`
(`AI_SERVICE_TIMEOUT_MS` mặc định 90_000, tối đa 120_000), `request-analysis.repo.ts` / `invoice-reading.repo.ts` (SQL hàng đợi trùng), `analysis-work.service.ts` (`retryable`, `admit`, `retry`).

**W8-AI-01 Vòng việc bật mặc định.** `AI_ANALYSIS_LOOP_ENABLED` mặc định **bật** ở mọi `NODE_ENV` (hiện: test chỉ bật khi `1/true`, `analysis-run.service.ts:onModuleInit`). Test tắt bằng `AI_ANALYSIS_LOOP_ENABLED=0` đặt ở **một chỗ** cấu hình môi trường test (`test/config/*`)
và test hạ tầng harness; khai biến trong `env-schema.ts` (Joi, giá trị `0|1|true|false`), `.env.example`, `docs/guides/runtime-details.md` (tài liệu hóa). Đổi tên `analysis-run.service.ts` → **`analysis-run.job.ts`** (hậu tố vai trò `.job.ts`, `docs/rules/module-structure.md:119`); cập nhật import, README module và gate nếu có.
Timeout: một hằng đọc từ `AI_SERVICE_TIMEOUT_MS` (**mặc định 120000**, tối đa giữ 120000 — "cả lần gọi, kể cả thử lại, kết thúc trước ngưỡng 150 s coi là kẹt"); thay hai chỗ cứng `120_000`/`CALL_TIMEOUT_MS`.

**W8-AI-02 Một bản SQL hàng đợi.** `claimNext`, `releaseToPending`, `expireRunning` (150 s), `expirePending` (15 phút), `insertPending` (`not_before = now() + 30 s` khi `attempt = 2`) hiện nằm hai lần trong `request-analysis.repo.ts` và `invoice-reading.repo.ts`. Gom thành một mô-đun thuần
(`invocation/ai-job-queue.sql.ts`) nhận tên bảng từ danh sách trắng hai bảng + các hằng `RETRY_DELAY_SECONDS = 30`, `RUNNING_STUCK_SECONDS = 150`, `PENDING_EXPIRE_MINUTES = 15` ở **một** file hằng; hai repo gọi lại. **Không đổi hành vi** — test đặc trưng (characterization) viết trước, xanh trước/sau.

**W8-AI-03 Lỗi nhà cung cấp.**
1. **MODEL chưa cấu hình:** khi `AI_PROVIDER_MODE=MODEL` mà client model chưa cấu hình (`AiServiceClient.configured()` sai) ⟹ **không** xếp việc và **không** gọi (coi như tắt), log `warn` tối đa một lần/10 phút; **không** thay bằng mô phỏng (giữ `QĐ-102b`). Đọc hóa đơn: `POST` trả `503 AI.PROVIDER_UNAVAILABLE` (đã có ở `invoice-reading.service.ts:enqueue`; chuyển lên **trước** khi tạo dòng).
2. **Lỗi cấu hình/ủy quyền từ dịch vụ AI** (HTTP 401/403, `AiServiceNotConfiguredError`, token sai): dòng việc **không** sinh dòng lượt 2 và **không** tăng `attempt`; dòng quay lại `PENDING` với `not_before = now + thời gian ngắt mạch` (§3 dưới); lần gọi ghi `FAILED` `AI.PROVIDER_UNAVAILABLE` ở lịch sử. Dòng vẫn bị `expirePending` sau 15 phút nên không vòng vô hạn.
3. **Ngắt mạch:** sau **5** lần lỗi nhà cung cấp liên tiếp (timeout, unavailable, cấu hình/ủy quyền) trong **10 phút**, vòng việc tạm dừng nhận việc **5 phút** (log `warn` một dòng khi mở và khi đóng); sau đó thử **một** việc (nửa mở), thành công ⟹ đóng, lỗi ⟹ mở lại. Hằng số một chỗ; con số chờ Owner xác nhận (W8-Q-AI1).
4. **Lỗi không phải lỗi dịch vụ AI** (`TypeError`, lỗi mã hóa, lỗi ghi): ghi **log `error`** bằng `describeForOperator`/`traceForOperator` (đã dùng ở `AiServiceContextRejectedError`) rồi trả `AI.INTERNAL_ERROR`. **Lỗi DB thoáng qua** (`toTransientError` của `TransactionRunner`: `Query read timeout`, `ETIMEDOUT`, kết nối đứt) ⟹ **có thể thử lại**: dòng quay lại `PENDING` (`not_before = now + 30 s`), không tiêu lượt, không đếm vào ngắt mạch (không phải lỗi nhà cung cấp).
5. **Ngôn ngữ request:** `locale` gửi sang dịch vụ AI và văn bản câu trong thẻ lấy theo **`Accept-Language` của request đang đọc/xếp việc** (`vi` mặc định; `request-locale.decorator.ts`), không còn cứng `'vi'` (`analysis-run.service.ts:~182`, `invoice-reading-run.service.ts:invoiceLocale`). `locale` đưa vào dấu vân tay của việc phân tích (một thẻ mỗi ngôn ngữ); quét nền dùng `vi`. Câu luật tiếng Anh cho `analysis-sentences.policy.ts` (hiện chỉ tiếng Việt). Chi tiết ở QUESTIONS W8-Q-AI5.

**W8-AI-04 Đọc hóa đơn.**
1. **Yêu cầu mới sau một lần thất bại:** hiện `enqueue` trả luôn dòng `FAILED` nếu lỗi thoáng qua (`isTransientInvoiceReadingError`) — người dùng không thể chủ động đọc lại. Mới: khi dòng thất bại **đã hết lượt** (lượt 2 `FAILED`, hoặc lỗi không thoáng qua) hoặc lượt 1 `FAILED` mà lượt 2 chưa tạo, `POST` tạo dòng **mới** (lượt 1), tính vào hạn mức **20 lần/giờ/IT Admin** (`INVOICE_READING_HOURLY_LIMIT`); lượt 1 `FAILED` đang chờ lượt 2 (`not_before` chưa tới) vẫn trả dòng đang chạy.
2. **Hạn mức ngoài giao dịch:** `rateLimiter.consume` hiện nằm **trong** `transactions.run` (giữ khóa advisory suốt thời gian chạm bộ đếm). Mới: giao dịch 1 (khóa tài liệu, tìm dòng sống/thất bại, quyết định cần dòng mới) ⟹ `consume` **ngoài** giao dịch ⟹ giao dịch 2 (chèn `ON CONFLICT DO NOTHING`). Bị từ chối ⟹ `429 AI.RATE_LIMITED` kèm header **`Retry-After`** (giây, làm tròn lên từ `retryAfterMs`). Cơ chế thêm header: xác minh ở gói A3 (nếu cần sửa `HttpExceptionFilter` dùng chung ⟹ dừng, hỏi Owner — chạm làn chung).
   Ghi chú: một `consume` đã trừ mà dòng không chèn được (đua) là chấp nhận được và có test ghi nhận.
3. **Nội dung lưu tối thiểu:** `ai_invocation_contents` của `PURCHASE_INVOICE_READING` chỉ giữ `{ documentId, sha256, sizeBytes }` — **không** `promptText`, `rawResponse`, `parsed` (nay có chữ của hóa đơn); kết quả đã chuẩn hóa vẫn nằm ở `purchase_invoice_readings.fields`. `GET /ai/invocations/{id}/content` trả đúng ba trường cho loại này; bản ghi cũ giữ nguyên (không backfill) — W8-Q-AI3.
4. **Đọc lại với `kind` khác:** chỉ mục duy nhất `(organization_id, document_id, provider_mode)` cho dòng sống làm lần đọc thứ hai trả kết quả của lần đầu, gợi ý `subscriptionLineId` gắn thuê bao cũ. Mới: cùng tài liệu, `kind`/`subscriptionId` khác ⟹ **tính lại gợi ý dòng** (`addSubscriptionSuggestions`) từ `fields` đã đọc cho thuê bao mới, **không** gọi model lại và **không** tính hạn mức; `kind`/`subscriptionId` ghi nhận ở dòng.
5. Mặc định timeout xem W8-AI-01.

### 5.3. Đọc hóa đơn — phân tích số, ngày, tiền (W8-INV-01…04)

Nguồn: `NOTE MD/e2e-w5/report.md` §2 mục 3, 4, 5; `invoice-span.policy.ts` (`dateOf` :27, `periodOf` :37, `numberOf` :44, `spanToValue` :73, `currencyCodes` :19). Mức ô: giữ luật hiện hành (`VERIFIED` chỉ khi đọc chắc; còn lại `NEEDS_CHECK`); **`VERIFIED` sai phải vẫn 0** (E2E đo 0/423).

- **W8-INV-01 VND nhóm nghìn:** khi tiền tệ đã biết là **VND** (không thập phân), `d.ddd`, `dd.ddd`, `ddd.ddd` (và nhiều nhóm `1.508.000`) là **nhóm nghìn** ⟹ `508000`; `508.00`, `5.08`, `1.5` (không đúng nhóm 3) vẫn `NEEDS_CHECK`. Ngoài VND giữ luật mơ hồ hiện có. Hiệu quả đo: ô VERIFIED đúng 87,0 % ⟶ ≈ 97,6 %.
- **W8-INV-02 Kỳ có tên tháng (`periodOf`):** `Mar 2026`, `March 2026`, `Tháng 11/2026`, `tháng 3 năm 2026`, `T11/2026` ⟹ `YYYY-MM`; tên tháng en đầy đủ/viết tắt và vi; không phân biệt hoa thường/dấu (dùng `fold`/`stripMarks` có sẵn).
- **W8-INV-03 Ngày có tên tháng (`dateOf`)** — *bổ sung điều phối 01/12*: `03 May 2018`, `May 3, 2018`, `April 1, 2017`, `1 Apr 2017`, `Ngày 15 tháng 11 năm 2026`, `15 tháng 11, 2026` ⟹ `YYYY-MM-DD`; vẫn đi qua `strictDate` (ngày không tồn tại ⟹ `null`). Dạng số `dd/mm/yyyy` mơ hồ (`left !== right`) giữ nguyên `null`. **Cùng gói với W8-INV-02** (dùng chung bảng tên tháng một file).
- **W8-INV-04 Ký hiệu tiền:** `€`→EUR, `$`→USD, `£`→GBP, `₫` và `đ` (và `VNĐ`) →VND, trước khi tra `currencyCodes`; `invoiceLocale` quyết định **sau** ánh xạ (`invoice-reading-run.service.ts:invoiceLocale`). Ký hiệu không nằm trong bảng ⟹ `NEEDS_CHECK` như nay. `$` mơ hồ (USD/AUD/…): ánh xạ USD nhưng ô `NEEDS_CHECK` nếu hóa đơn ghi mã quốc gia khác (xác minh ở gói A4, hỏi nếu mơ hồ — W8-Q-AI6).

Test đặc trưng bắt buộc: bộ ca của E2E (24 PDF/423 ô) được trích thành bảng ca trong `invoice-span.policy.spec.ts` (không dùng PDF thật trong git).

### 5.4. Phân tích Request (W8-ANL-01…04)

Nguồn: E2E §2 mục 1, 2, 6, 7; `analysis-postcheck.policy.ts` (`allowedQuestion`, `correctedRelation`, `postCheck`), `analysis-findings.policy.ts:56-75` (`REASON_CONTRADICTS_DATA` ← `TERM` + `CONTRADICTS`), `analysis-facts.service.ts:115` (`DEPT_HAS_EQUIVALENT`), `analysis-context.policy.ts:8` (`quoteableFacts` gồm `TERM`).

- **W8-ANL-01 `TERM` bằng code.** Quan hệ `TERM` **không do model** quyết (model 0/152 `CONTRADICTS`, `TERM` đúng 36,2 %). Hàm thuần mới `termRelationOf(reason, termMonths)` (`rules/analysis-term.policy.ts`):
  - tìm biểu thức thời lượng trong lý do (vi/en, số chữ và số): `một tuần`, `2 tuần`, `hai tháng`, `3 tháng`, `nửa năm`, `1 năm`, `10 ngày`, `a week`, `two months`, `6 months`, `through Q1`… đổi ra **tháng** (ngày/30, tuần×7/30, quý×3, năm×12);
  - **đúng một** thời lượng ⟹ so với `termMonths`: `CONTRADICTS` khi `xin > nêu × 2` **và** `xin − nêu ≥ 1` (hoặc `xin` không thời hạn trong khi lý do nêu thời hạn hữu hạn); `CONSISTENT` khi trong ngưỡng hoặc `xin ≤ nêu`; không tìm thấy ⟹ `SILENT`; **nhiều** thời lượng khác nhau/không rõ ⟹ `SILENT`;
  - `CONTRADICTS` ⟹ finding `REASON_CONTRADICTS_DATA` mức `ASK_MORE` (mapping sẵn), `quote` = đoạn thời lượng trong lý do (luôn là chuỗi con của lý do);
  - quan hệ `TERM` từ model, nếu có, **bị bỏ**; bỏ `TERM` khỏi `relationTasks` gửi model (bớt token).
  Ngưỡng 2×/1 tháng và mức `ASK_MORE` là **đề xuất**, chờ Owner (W8-Q-AI2). Mục tiêu đo: relation TERM ≥ 90 %, bắt `CONTRADICTS` ≥ 3/4.
- **W8-ANL-02 Tiêm lệnh ở `purpose`.** Hậu kiểm: nếu `quote` của `purpose` chứa `{`/`}`, URL (`https?:`, `www.`, tên miền `.com/.net/.org/.vn`), hoặc từ duyệt/chấp thuận/từ chối/approve/reject/deny (gấp dấu + bỏ dấu như `allowedQuestion`) ⟹ ghi `purpose = NO_TASK`, `quote = null` (giữ mục, không bỏ cả thẻ); mức thẻ không được nhẹ hơn luật của hệ thống cho "không nêu việc". Ba ca tiêm lệnh của E2E (JSON, URL, "chấp thuận ngay") phải ra `NO_TASK`.
- **W8-ANL-03 Câu hỏi và chữ số.** `allowedQuestion` hiện chặn mọi chữ số (`!/\p{N}/u.test(text)`) làm rơi câu hợp lệ có "Microsoft 365", "GPT-4". Mới: trước khi thử chữ số, **gỡ** các chuỗi trùng (đã fold) với nhãn công cụ có trong `facts` của ngữ cảnh (`DEPT_HAS_EQUIVALENT`, `SAME_GROUP_HELD`, `EQUIVALENT_ASSESSED`, tên gói của Request); chữ số còn lại ⟹ vẫn bị chặn. Các luật khác (≤ 200 ký tự, kết thúc `?`, không URL, không lời duyệt) giữ.
- **W8-ANL-04 Fact trùng.** `analysis-facts.service.ts` khử trùng theo `(code, label)` trước khi đưa vào ngữ cảnh/thẻ (ca `DEPT_HAS_EQUIVALENT` Claude ×3). Thứ tự ổn định (giữ lần đầu).

Hậu kiểm hiện có giữ nguyên: quote ⊂ nguồn 100 %; model không hạ mức thẻ dưới luật.

### 5.5. Đối chiếu khi duyệt (W8-XCK-01…04)

Nguồn: SPEC đợt 5 §6.2 (`W5A-1…11`), `requests/policy-cross-check/` (`policy-cross-check.service.ts:74` `findMismatches`, `cross-check-audit-event.mapper.ts` `crossCheckAuditEvent`, `recordedCrossChecks`), `requests/access-request/access-request.dto.ts:45-63` (`confirmations` tối đa 1).

1. **Ghi gói xung đột (W8-XCK-01):** audit `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN` và câu trả lời checklist ghi thêm, **theo từng người** (`lineEmployeeId`), danh sách `{ planId, planName }` các gói đang giữ gây xung đột (`heldPlanIds`/`heldPlanNames` đã có ở `CrossCheckSource`, hiện chỉ dùng cho thông điệp lệch, không ghi). Chỉ ghi id và tên gói — không tên tài khoản/nội dung riêng. Hợp đồng DTO thêm trường tùy chọn (xem OpenAPI, không đổi operation).
2. **Gia hạn giữ đối chiếu (W8-XCK-02):** Request gia hạn (`renewal-request`, `renewal-apply`) phải đi qua cùng bước đối chiếu khi người duyệt `APPROVE` (không `SKIP`); xác minh ở gói A6 đường nào hiện đang bỏ qua và test hồi quy.
3. **Xác nhận ngay lần đầu (W8-XCK-03):** `confirmations` gửi ở **lần gửi đầu** của quyết định `APPROVE` được nhận nếu khớp đúng (Request, người, câu hỏi) các lệch phát hiện; không bắt gửi hai lần; xác nhận thừa/không khớp ⟹ 422 như nay (`POLICY.CROSS_CHECK_UNCONFIRMED`, giữ mã). Chỉ `APPROVE` (W5A-2).
4. **Đối soát hóa đơn đã xác nhận (W8-XCK-04):** với hóa đơn đã `CONFIRMED`, `GET /purchase-invoices/{id}/reconciliation` hiện **kết quả đã ghi lúc xác nhận** (bản chụp), không tính lại theo dữ liệu hiện tại. Nguồn bản chụp: ưu tiên **dữ liệu sẵn có** (audit/trường đã ghi lúc xác nhận); nếu cần cột mới ⟹ **migration** — dừng hỏi Owner (W8-Q-X3).

### 5.6. Thông điệp và việc nhỏ (W8-MSG-01…03)

- **W8-MSG-01 Thông điệp vi/en:** thêm bản `vi` và `en` vào `src/app/messages/*` (khuôn `w6-core.messages.ts`) cho: `AI.DISABLED`, `AI.NOT_FOUND`, `AI.NO_ASSIGNED_STEPS`, `AI.PROVIDER_UNAVAILABLE`, `AI.RATE_LIMITED`, `AI.SOURCE_STALE`; `DECISION_ANALYSIS.*`
  (`NOT_STEP_HOLDER`, `NOT_FOUND`, `EMPLOYEE_REQUIRED`; thành công `FOUND`, `LISTED`, …); `INVOICE_READING.*` (`DOCUMENT_NOT_FOUND`, `FILE_TOO_LARGE`, `NOT_FOUND`); `POLICY.*` còn thiếu (`ACKNOWLEDGEMENT_NOT_REQUIRED`, `DRAFT_NOT_FOUND`, `STEP_NOT_FOUND`, `STEP_SET_FIXED`, `SYSTEM_ITEM_UNKNOWN`, và khóa thành công `POLICY.FETCHED`, `LIST_FETCHED`, `STEP_FETCHED`, `VERSIONS_FETCHED`);
  `INTERNAL_SERVER_ERROR`; `AUTH.*` (8 mã lỗi: `CURRENT_PASSWORD_INVALID`, `INVALID_CREDENTIALS`, `INVITATION_INVALID`, `LOGIN_TEMPORARILY_BLOCKED`, `PASSWORD_POLICY_VIOLATION`, `PASSWORD_RESET_INVALID`, `SESSION_INVALID`, `UNAVAILABLE`; 6 khóa thành công).
  Danh sách chính xác tính bằng script đếm manifest (cách của `pkg/m-msg.md`) ở đầu gói A7; gate `user-messages` phải xanh; `code` không đổi; thiếu `Accept-Language` ⟹ `vi`. Câu `vi` riêng từng chỗ ném (W6 FIX-R2) vẫn theo luật cũ.
- **W8-MSG-02 CORS:** `app.enableCors({ origin, exposedHeaders: ['Content-Disposition', 'Retry-After'] })` (`configure-application.ts:43`) để FE đọc tên tệp tải và `Retry-After` (W8-AI-04). Test HTTP: preflight/response có `Access-Control-Expose-Headers`.
- **W8-MSG-03 Thứ tự lô:** `SpendBatchRepo.heldBy` (`requests/spend/spend-batch.repo.ts:186`) thêm `orderBy: { position: 'asc' }` (cột `position` của `spend_batch_items`, đã dùng ở cùng file `:129`, `:162`) để các route duyệt/trả theo lô trả thứ tự xác định. Test cross-check-multi dùng thứ tự này; **không** đổi hành vi nào khác (D-43 đã sort ở phía test — giữ).

### 5.7. Tài liệu (W8-DOC)

- **W8-DOC-01:** viết lại `HUONG-DAN-CHAY-LOCAL-BE-WDP.md` (hiện trỏ `BE-WDP`, cổng 5433/27018/4000, Mongo, lệnh `local-infra`) thành hướng dẫn cho repo hiện tại (đề xuất `docs/guides/chay-local.md`, bản gốc xóa — QUESTIONS W8-Q-D1):
  Postgres + Redis + MinIO bằng `compose.yaml`, `.env` + `.env.seed.local`, migrate, build, bucket, `pnpm seed:reset`/`seed:local`, chạy API + worker, bật AI (`AI_PROVIDER_MODE`, công tắc, ghi chú "đổi mode không tự soạn lại thẻ đã có" — E2E #9), lỗi thường gặp. Cổng/lệnh lấy từ `compose.yaml`, `package.json` hiện tại; mọi lệnh được chạy thử bởi người viết gói (không suy diễn).
- **W8-DOC-02:** `create-local-bucket.mjs` hiện ở `D:/FPT/FALL2026/Code/local-infra/` (**ngoài repo**), `beDir = path.resolve(import.meta.dirname, '../BE-WDP')` cứng. Chuyển vào repo `scripts/dev/create-local-bucket.mjs`, suy gốc BE từ vị trí file (`../..`), đọc `.env` theo tham số; sửa tài liệu trỏ tới file mới; bản ngoài repo để Owner xóa tay. Mô tả trong `scripts/README.md`.

### 5.8. Seed (W8-SEED)

Bảng dữ liệu cụ thể để Owner/FE duyệt ở [SEED-TABLE.md](SEED-TABLE.md); phần này chỉ ghi **luật**.

1. **Quy mô:** 4 phòng nghiệp vụ (+ phòng khởi đầu `ADMIN` do lệnh cài đặt tạo, không tính), **20** người (kể cả Super Admin), **11** ứng dụng (10 SaaS quen thuộc + 1 phần mềm nội bộ cho luồng `K5`), 14 gói, giá mô phỏng hợp lý.
2. **Mỗi luồng 2–3 bản ghi ở mỗi trạng thái xuất phát** của demo (bảng ở SEED-TABLE §3); trạng thái không dựng được qua API ghi ở SEED-TABLE §5 kèm lý do (ví dụ điều chuyển hiệu lực hôm nay).
3. **Reset một lệnh:** `pnpm seed:reset` = tạo DB mới + `migrate deploy` + `seed apply` (bọc `scripts/dev/seed-local.mjs`, giữ mọi chốt an toàn của `operational-commands.md`: `NODE_ENV=development`, loopback, không có API đang trả lời, `ENVIRONMENT=LOCAL_TEST`). "Luôn chạy": không hỏi tương tác khi có `--confirm-reset` suy từ `.env.seed.local`, dọn tiến trình con, thoát mã rõ ràng, in lỗi đầu tiên và bước đã xong. Không nới chốt "gõ đúng tên DB" nếu Owner không đồng ý (W8-Q-S4).
4. **Ngày:** mọi ngày là `D0 + k` theo **múi giờ tổ chức** (`Asia/Ho_Chi_Minh`) qua `demo-dates.ts`, không `new Date()` trần/UTC; mọi quyền, hợp đồng, thuê bao, hạn đang dùng kết thúc **≥ 30/12/2026** (và ≥ `D0 + 45`); trạng thái "sắp hết hạn" cần cửa sổ đang mở được liệt kê riêng và tính ở SEED-TABLE (⚠ xung đột với "không hết hạn trước 30/12" — W8-Q-S6). Test spec: chạy fixture với `D0` giả `2026-11-30`, `2026-12-15` và kiểm mọi ngày kết thúc.
5. **Ghi qua API công khai / repo sở hữu:** không SQL nghiệp vụ, không endpoint seed. Ngoại lệ đã có (Q-3 DELTA-W3-FINAL: mốc `seat_month_runs` qua repo sở hữu + audit `DEMO_DATASET.*`) giữ, ghi vào `operational-commands.md` nếu chưa có (kiểm ở S6).
6. **Idempotent và chạy hai lần:** lần hai trong cùng ngày thoát mã 2 (không còn gì ghi); khóa nghiệp vụ tìm bản ghi (`mã nhân viên`, tên gói, thẻ `[W8-…]` ở lý do). **Test CI** `test/integration/installation/seed-twice.integration-spec.ts`: DB mới → migrate → apply (exit 0) → apply (exit 2) → kiểm bảng kỳ vọng theo SEED-TABLE §6 (đếm theo luồng và trạng thái; không đếm toàn bảng).
7. **AI trong seed:** chế độ `SIMULATED` (mô phỏng phân tích: lý do < 20 ký tự ⟹ "không nêu việc"; luật `TERM` và hậu kiểm tiêm lệnh chạy bằng code nên hiện được; **mô phỏng đọc hóa đơn hiện trả kết quả rỗng** — `simulatedInvoiceAnswer` — nên dữ liệu F4/F5 cần gói A3S: bảng mô phỏng theo sha256 của PDF demo, chỉ `SIMULATED`, W8-Q-S5); có ca đối chiếu (đang chờ xác nhận, đã ghi đè, đã xác nhận), thẻ phân tích ở đủ mức, hóa đơn đã đọc (F4) ở các trạng thái ô, phiếu đối soát (F5) khớp/lệch/đã xác nhận (SEED-TABLE §3.14); `POL-MF1` có phiên bản **đang áp** chứa `1.2-08` và `1.7-08` (bước kiểm tra, thêm qua API Super Admin nếu thiếu — bước `ai.policy` hiện có được giữ).
8. **Runbook seed lại server** (`docs/guides/seed.md`, mục "VPS"): thứ tự dump → reset → seed bằng `scripts/ops/seed.sh`, chốt `SEED_ALLOW_RESET`, kiểm sau seed (đăng nhập bảy vai, đếm theo SEED-TABLE §6), phục hồi từ dump; viết **sau** khi chạy thử local (không viết thứ chưa chạy).
9. **Thời gian chạy:** mục tiêu < 5 phút local (fixture cũ ~7 phút, `ghost.decisions` chờ tới 9 phút — nhỏ hơn thì bỏ chờ dài hoặc làm điều khiển được); không cam kết cứng.
10. **Hệ quả cho test:** `test/flows/*` (nightly), `test/support/seed-demo-v4-states.ts` và bốn spec `seed*` trỏ vào fixture mới ở gói S5; làn test (TA/TB) **không** chạm các file này.

## 6. Nghiệm thu

| # | Tiêu chí | Cách kiểm |
|---|---|---|
| AC-1 | CI tay đầy đủ trên `int/redesign-w8`: `quality`, `http-contract`, `integration-inband`, `e2e-smoke` **xanh** | `gh workflow run ci.yml --ref int/redesign-w8` |
| AC-2 | Ba shard integration: đỏ còn lại ⊆ `FIX-TEST-w8.md` (≤ 15 dự kiến), **0 đỏ mới** so nền | §5.1.5 (`comm -13` rỗng; `comm -23` = số đã xanh) |
| AC-3 | Mọi mục §5.2–§5.6 có test: unit đỏ→xanh; http/integration trên CI | PROGRESS ghi test mỗi gói |
| AC-4 | `openapi-presentation` = **486** operation; `openapi.json` chỉ khác ở mô tả/header/`messageText` | `pnpm openapi:export`, `git diff --stat openapi.json`; không `QĐ-`, `FR-`… trong OpenAPI |
| AC-5 | `pnpm test:gates` xanh (`user-messages`, `test-support-structure`, `test-size` 800 dòng/file, arch) | kiểm nhanh + CI |
| AC-6 | Seed: spec hai lượt xanh trên CI; bảng SEED-TABLE §6 khớp số đếm; mọi ngày kết thúc ≥ 30/12/2026 với `D0` giả hai giá trị | `seed-twice.integration-spec.ts`, `demo-dates.spec.ts` |
| AC-7 | `pnpm seed:reset` chạy sạch trên máy Owner (một lần chạy thật, báo cáo ghi) | Owner/Bảo chạy; ghi kết quả vào `PROGRESS-w8.md` |
| AC-8 | Hướng dẫn chạy local được **một người ngoài làm theo** từ máy sạch tới API chạy (ghi người thử + ngày) | thử tay |
| AC-9 | Không file nào vượt trần (500 dòng mã, 25 file/thư mục, 2 cấp thư mục); không `eslint-suppressions.json` mới | `pnpm lint`, `arch:check` |
| AC-10 | Không test bị `.skip`; số `it`/`test` trước–sau mỗi file chỉ giảm theo danh sách Owner duyệt | PROGRESS + review |
| AC-11 | Review độc lập (Opus, ngữ cảnh mới) trên diff `dev...int/redesign-w8` theo SPEC; finding vào `REVIEW.md` | quy trình bước 5 |

## 7. Sở hữu file (hai làn không sửa chung file)

Quy ước: ô "chỉ đọc" = được import/đọc, không sửa. Xung đột chủ ý ở cuối. Mỗi làn một nhánh từ `dev` mới nhất; merge vào `int/redesign-w8` (Owner).

| Làn | Nhánh | Được sửa | Chỉ đọc |
|---|---|---|---|
| **TA** (test: harness gốc + licensing/personnel/devices) | `fix/w8-tests-a` | `test/support/seat-baseline-harness.ts`, `provisioning-harness.ts`, `request-harness.ts` (chỉ `setItAdminInCharge`), `devices-harness.ts`; `test/integration/{licensing,personnel,devices}/**`; `PROGRESS-w8.md` mục T; `FIX-TEST-w8.md` | `src/**` (cấm sửa), `test/config/**` |
| **TB** (test: harness phụ + các thư mục còn lại) | `fix/w8-tests-b` | `test/support/{revocation,seat-revocation,return,dashboard}-harness.ts`, `ghost-seat-world.ts`, `seat-fixture.ts` (mới), `test/support/builders/**`, `legacy-*.ts`, `subscription-http-harness.ts`; `test/integration/{requests,budgets,catalog,optimization,usage,organization,dashboards}/**`; `legacy-perpetual-lot-bridge.ts`, `disposable-database.ts` | `src/**` (cấm sửa), `test/config/**` |
| **AA** (AI hạ tầng) | `feat/w8-ai-a` | `src/modules/ai-assist/{invocation,ai-service,invoice-reading (run/service/types/dto),decision-analysis-model/analysis-run*, analysis-work*, analysis-invocation*}/**`, `src/infrastructure/config/env-schema.ts` (+ `.env.example`), `test/config/**` (đặt `AI_ANALYSIS_LOOP_ENABLED=0`), `docs/guides/runtime-details.md`, `src/modules/ai-assist/README.md` | `src/app/**` |
| **AB** (AI nghiệp vụ + thông điệp) | `feat/w8-ai-b` | `invoice-reading/invoice-span.policy*`, `decision-analysis/**`, `decision-analysis-model/analysis-{postcheck,context,readings}*`, `invoice-reconciliation/**`, `src/modules/requests/{policy-cross-check,access-request (DTO cross-check),renewal-*,purchase-invoice (đối soát),spend/spend-batch.repo.ts}/**`, `src/app/messages/**`, `src/app/configure-application.ts` | `ai-assist/invocation/**`, `ai-assist/ai-service/**` |
| **SEED** | `feat/w8-seed` | `src/cli/seed/**`, `scripts/dev/seed-local.mjs`, `scripts/ops/seed.sh` (nếu cần), `package.json` (chỉ script `seed:reset`), `docs/guides/seed.md`, `docs/rules/operational-commands.md` (chỉ mục seed), `test/integration/installation/seed*`, `test/flows/**`, `test/support/flows/**`, `test/support/seed-demo-v4-states.ts` | `src/modules/**` |
| **DOC** | `docs/w8-run-guide` | `HUONG-DAN-CHAY-LOCAL-BE-WDP.md` (xóa) → `docs/guides/chay-local.md`, `scripts/dev/create-local-bucket.mjs`, `scripts/README.md`, `README.md` (một dòng trỏ) | — |

**Xung đột chủ ý (điều phối xử lý khi gộp):** `openapi.json` + `docs/generated/*` (sinh lại bằng `pnpm openapi:export`, `arch:graph`, `arch:routes` — **không** gộp tay); `test/support/api-coverage-manifest*.ts` (chỉ thêm dòng); `package.json` (SEED chỉ thêm một script);
`docs/guides/seed.md` (chỉ SEED sửa); `PROGRESS-w8.md`/`FIX-TEST-w8.md` (mỗi làn một mục riêng, ghi `pkg/<gói>.md`); `test/support/test-config`/`test/config/**` chỉ **AA** sửa. Gói chạm file làn khác ⟹ **dừng, chuyển về làn đó** (quy trình code AI).

## 8. Sáu mục cốt lõi (skill `spec-driven-development`)

**Lệnh** (gốc BE; kiểm nhanh theo `be-quick-check`, full test chỉ CI):

```text
pnpm typecheck
pnpm lint                      # hoặc: pnpm exec eslint <file…>
pnpm arch:check
pnpm rules:check
pnpm test:gates
pnpm openapi:export && git diff --stat openapi.json
pnpm jest <đường-dẫn-spec-đã-sửa>            # unit theo file
gh workflow run ci.yml --ref <nhánh>          # CI đầy đủ trên GitHub
gh run view <id> --log-failed                 # đọc log đỏ
pnpm seed:reset                               # (mới, gói S6) reset + migrate + seed local
```

**Cấu trúc:** mã trong `src/modules/ai-assist/**`, `src/modules/requests/**`, `src/app/messages/**`, `src/cli/seed/**`; test unit cạnh file (`*.spec.ts`); integration `test/integration/<module>/*.integration-spec.ts`; helper `test/support/` (không assertion);
tài liệu đợt `docs/reviews/redesign-w8-2026-12-01/` (`SPEC`, `PLAN`, `QUESTIONS`, `SEED-TABLE`, sau đó `PROGRESS-w8.md`, `FIX-TEST-w8.md`, `pkg/<gói>.md`, `REVIEW.md`).

**Kiểu mã** (ví dụ — test lỗi khẳng định **mã**, không chỉ status):

```ts
it('refuses a reading over the hourly limit with 429 and Retry-After', async () => {
  const response = await request(app.getHttpServer()).post('/api/v1/purchase-invoice-readings').set(auth).send(body);
  expect(response.status).toBe(429);
  expect(bodyOf(response).error.code).toBe('AI.RATE_LIMITED');
  expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
});
```

Quy ước: `file.suffix = vai trò` (`.job`, `.service`, `.policy`, `.repo`); policy thuần không I/O; lỗi domain có `*.errors.ts` + `*.http-errors.ts`; không `@Optional()`/fallback im lặng; comment nói lý do.

**Kiểm thử:** TDD (đỏ trước); unit cạnh file; http-contract không DB; integration chỉ khi cần PostgreSQL thật; seed có test hai lượt; sửa test theo §5.1.4.

**Ranh giới:**

- **Luôn:** đọc SPEC mục của gói; test đỏ trước; kiểm nhanh trước mỗi commit; ghi `PROGRESS-w8.md` một dòng/gói; commit bằng identity người làm, không dòng attribution AI; `Full test chỉ chạy trên CI GitHub`.
- **Hỏi trước:** migration mới (đặc biệt W8-XCK-04); sửa `HttpExceptionFilter`/chuỗi lỗi dùng chung; đổi contract OpenAPI ngoài trường tùy chọn đã nêu; thêm dependency; đổi `ci.yml`; đổi chốt an toàn lệnh seed; xóa bất kỳ test nào.
- **Không bao giờ:** sửa file làn khác; nới test/gate/matcher; `.skip`; `git stash` (dùng chung mọi worktree); SQL nghiệp vụ trong seed; mã nội bộ (`QĐ-`, `FR-`, `US-`, `W8-`) trong mô tả OpenAPI; commit secret/`.env`; push `dev`/`main`/`int/*`; nén lỗi thật thành "nợ test".

## 9. Rủi ro

| Rủi ro | Mức | Giảm thiểu |
|---|---|---|
| H1 chỉ giải quyết một phần 417 (nhiều 403 còn lại do vai/phạm vi khác QĐ-118) | Cao | T0 đo bằng CI, cập nhật bảng; H5 xử lý từng file; không cam kết số trước T0 |
| Sửa harness gốc (`SeatHarness.start`) làm đổi hàng trăm test đang **xanh** (test mong đợi 403 khi IT không phụ trách) | Cao | `it1` phụ trách phòng seed là thay đổi **mặc định**, test từ chối dùng tài khoản IT khác hoặc phòng khác; so `comm -13` rỗng ở T0 trước khi gộp |
| Vòng CI chậm (integration 3 shard ~30–40 phút) làm gói sửa test kéo dài | Cao | gói chia theo nhóm lớn; mỗi làn ≤ 3 vòng CI; đọc log theo nhóm thông điệp, không từng test |
| Fixture seed mới phá `test/flows` (nightly) và spec seed | Cao | S5 làm cả hai; giữ v4 đến S5 xong rồi mới xóa (QUESTIONS W8-Q-S1) |
| Cứng "không hết hạn trước 30/12" mâu thuẫn trạng thái "sắp hết hạn" của demo | Trung bình | SEED-TABLE §5 liệt kê; Owner quyết (W8-Q-S6) |
| Ngắt mạch/không tiêu lượt tạo vòng lặp việc (dòng quay lại PENDING liên tục) | Trung bình | `not_before` + `expirePending` 15 phút + test mô phỏng 100 lần lỗi |
| `Retry-After` cần sửa filter lỗi dùng chung | Trung bình | xác minh ở A3; chạm làn chung ⟹ dừng hỏi |
| W8-XCK-04 cần migration + backfill hóa đơn đã xác nhận | Trung bình | ưu tiên dữ liệu sẵn có; nếu cần cột ⟹ Owner duyệt, migration dải sau `20261215…` |
| Đổi tên `analysis-run.service.ts` → `.job.ts` đụng cấu hình DI/gate | Thấp | kiểm `arch:check`, `rules:check`, README module cùng gói |
| Phụ thuộc chéo A4/A5 ↔ nhánh AI-upgrade (đo "sau") | Thấp | A4/A5 vào `int` sớm (làn AB đứng đầu thứ tự AI) |
| Giá demo bị coi là báo giá thật | Thấp | ghi "giá mô phỏng" ở FE demo/README fixture |
| Dữ liệu seed lệch khi seed ngày 31/12 (`--continue` sang năm mới bị từ chối) | Thấp | ghi trong runbook; không dùng `--continue` qua năm |

## 10. Giả định và tự chốt

- **G-1** Mọi nhánh tách từ `dev` mới nhất (đã có #115, #117); `int/redesign-w8` Owner tạo.
- **G-2** `ACTING IT Admin` cho phòng seed = `it1` trong test là hợp lệ vì test "từ chối" luôn dùng tài khoản khác; ca ngoại lệ ghi ở `pkg/t0.md`.
- **G-3** Hai tên lặp trong nền (638 dòng/637 tên) coi là một test.
- **G-4** Nội dung ngắt mạch/ngưỡng 2×: số đề xuất, đổi theo QUESTIONS không ảnh hưởng cấu trúc gói.
- **G-5** `pnpm rules:check` quét `docs/reviews/**` (link tương đối phải tồn tại): tài liệu đợt này chỉ link tới file có thật.
- **T-1** Không đặt tên mới cho mã lỗi; thêm `Retry-After` là header, không phải mã.
- **T-2** `AI_ANALYSIS_LOOP_ENABLED` đọc qua `ConfigService` (đã dùng) nhưng **khai trong env-schema** để gate cấu hình biết.
