# SPEC — Đợt 8: sửa test theo nguyên nhân chung, sửa lỗi AI backend, seed demo gọn, tài liệu chạy local (01/12/2026, bản 1.1)

> **Vòng soát 2 (01/12):** thay chữ cũ ở §2.1 (ngôn ngữ phân tích, tiêm lệnh) bằng quyết định Owner; R06 là ca tiêm lệnh; `TERM` tính trong `findingsOf`; thêm tín hiệu giả danh hệ thống; tên file A1 theo gate; sở hữu file (`request-harness.ts` → TB, `invocation-content` → AA, `invoiceLocale` → AA); A6b1 liệt kê đủ việc; §3.1 trỏ SPEC AI-upgrade §5.4; thời gian thực ≈ 19–20 giờ.
> **Bản 1.1 (01/12):** áp soát độc lập + trả lời Owner 01/12 (khung "Quyết định Owner 01/12" dưới đây; từng mục ở QUESTIONS, bảng _Đã quyết_). Chỉ tài liệu, chưa có code. **chưa chạy test/build/DB** (theo `docs/guides/quy-trinh-code-ai.md`: full test chỉ chạy trên CI GitHub). Mọi con số test là **ước lượng từ log CI nền**,
> kiểm lại bằng CI (§5.1.5). Mọi `file:line` tính từ gốc BE ở `dev` `7deb4c24` nếu không ghi khác; chỗ chưa mở từng file ghi "xác minh ở gói".

- **Kế hoạch:** [PLAN.md](PLAN.md) · **Câu hỏi Owner:** [QUESTIONS.md](QUESTIONS.md) · **Bảng dữ liệu seed:** [SEED-TABLE.md](SEED-TABLE.md).
- **Nền:** `origin/dev` `7deb4c24` (= #115 đợt 6 rút gọn + #117 đợt 5 AI). CI nền so test: `dev` run `46116992628` (**637 tên test đỏ / 108 file**; file thông điệp ở
  `D:/FPT/FALL2026/NOTE MD/ci-baseline-46116992628/`, lược ở §5.1.1).
- **Skill-first (CLAUDE.md workspace):** mọi lượt thực thi bắt đầu bằng Skill Preflight — quy trình `superpowers:executing-plans` (hoặc `superpowers:subagent-driven-development`), chuyên đề
  `agent-skills:incremental-implementation`, `superpowers:test-driven-development` (code AI/seed), `superpowers:systematic-debugging` (gói sửa test đỏ), repo skill
  `.claude/skills/be-quick-check/SKILL.md`, kết thúc bằng `superpowers:verification-before-completion`. Báo cáo liệt kê skill đã đọc.
- **Quyết định Owner 01/12 (đã áp, chi tiết ở QUESTIONS):** (1) luật `TERM` bằng code: lệch khi xin > 2× thời hạn nêu **và** chênh ≥ 1 tháng ⟹ thẻ `ASK_MORE`; nhiều thời lượng hoặc không rõ ⟹ `SILENT`; ghi `{factCode:'TERM', relation, quote}` vào `readings` để đo; (2) test của luồng đã bỏ **xóa trong đợt 8**: làn TB lập danh sách ứng viên, Owner duyệt giữa đợt, rồi xóa; (3) `shared-demo-v5` dựng song song, chuyển `test/flows` + spec seed sang v5 và **xóa v4 ngay trong đợt**;
  (4) mô phỏng đọc hóa đơn nhận ra PDF demo qua **dấu hiệu nằm trong PDF** (không bảng hash ở `src`), có cả ca `FAILED` và `NOT_READABLE`; (5) ngôn ngữ phân tích: chỉ dịch nhãn/câu mẫu cố định theo `Accept-Language` khi trả thẻ, gọi model vẫn tiếng Việt, không migration, ngôn ngữ đọc hóa đơn **không** là ngôn ngữ giao diện; (6) đối soát F5 của hóa đơn đã xác nhận: **lưu bản chụp** (cột JSON, migration nhỏ), hóa đơn xác nhận trước đợt 8 chưa có bản chụp ⟹ tính lại như nay kèm nhãn;
  (7) hậu kiểm tiêm lệnh `purpose` chỉ theo tín hiệu rõ (JSON `{`, chỉ dẫn cho AI, yêu cầu phê duyệt); URL/tên miền và chữ "duyệt" đơn lẻ vẫn hợp lệ; (8) seed **mọi trạng thái thật** của `AccessRequestState` (tên enum prisma), 2–3 bản ghi mỗi trạng thái đạt được; `RESERVE_CONFIRMATION`/`BLOCKED` là kết quả kiểm ngân sách/lô, Request vẫn `AWAITING_SPEND_SUBMISSION`;
  (9) đã quyết ở nhánh AI-upgrade (ghi lại, không làm ở BE): 9B, OCR, ngân sách ($18 cho thử, dừng hỏi ở $15, giữ $12 cho demo); ngày seed tương đối theo ngày chạy, seed lại 1–2 ngày trước demo; (10) câu kỹ thuật khác còn mở: **mặc định theo khuyến nghị**.
- **Nguồn (thứ tự thẩm quyền):** (1) quyết định Owner 30/11 (danh sách giao cho đợt 8, chép ở §2.1); (2) handoff `docs/reviews/coordinator-2026-11-28/HANDOFF-CHAT.md` §6, §9 và
  `coordinator-2026-11-30/HANDOFF-CHAT.md` §5; (3) nợ test `FIX-TEST-*.md`, `PROGRESS-*.md`, `OVERNIGHT-DECISIONS-*.md` của `redesign-w5-ai-2026-11-29/` và `redesign-w6-2026-11-29/`;
  (4) báo cáo E2E AI `NOTE MD/e2e-w5/report.md` §2; (5) code `7deb4c24`; (6) `docs/guides/seed.md`, `docs/rules/operational-commands.md`.

## Mục lục

§1 Mục tiêu · §2 Phạm vi · §3 Phối hợp nhánh AI-upgrade · §4 Bảng mục W8-xx · §5 Hành vi đúng (5.1 sửa test · 5.2 AI backend · 5.3 đọc hóa đơn · 5.4 phân tích ·
5.5 đối chiếu khi duyệt · 5.6 thông điệp và việc nhỏ · 5.7 tài liệu · 5.8 seed) · §6 Nghiệm thu · §7 Sở hữu file · §8 Sáu mục cốt lõi (lệnh, cấu trúc, kiểu mã, kiểm thử, ranh giới) · §9 Rủi ro · §10 Giả định và tự chốt.

## 1. Mục tiêu

Bốn nhóm việc, **không thêm route mới, không đổi luật tiền/quyền ngoài những dòng ghi ở §5**:

1. **Đưa CI integration về 0 test đỏ** (hoặc mỗi test còn đỏ có lý do ghi sổ): sửa theo **nguyên nhân chung ở helper trước**, rồi từng file; chỉ xóa test của tính năng đã bỏ, theo danh sách Owner duyệt.
2. **Sửa lỗi AI backend** từ nghiệm thu E2E 30/11 và quyết định Owner: vòng việc, lỗi nhà cung cấp, hạn mức, nội dung lưu, đọc hóa đơn, phân tích, đối chiếu khi duyệt, thông điệp vi/en, CORS, thứ tự lô.
3. **Seed demo gọn và chắc**: 4 phòng, 19 người (kể cả Super Admin), 11 ứng dụng; mỗi luồng chính và phụ có 2–3 bản ghi ở **mỗi trạng thái xuất phát** của demo; một lệnh reset luôn chạy; CI chạy seed hai lần trên DB mới.
4. **Tài liệu chạy local**: viết lại hướng dẫn (đang trỏ repo/cổng cũ), sửa đường dẫn cứng của script tạo bucket, runbook seed lại VPS.

**Thành công khi** (chi tiết §6): CI đầy đủ trên `int/redesign-w8` có `quality`, `http-contract`, `integration-inband`, `e2e-smoke` xanh; ba shard integration **0 test đỏ ngoài danh sách lý do (≤ 15 mục dự kiến)**; số operation vẫn **486**;
spec seed hai lượt xanh; mọi mục §5 có test chứng minh (unit đỏ trước khi code).

## 2. Phạm vi

### 2.1. Trong phạm vi (Owner 30/11 — chép nguyên, mỗi dòng gắn mã §4)

- **Test (W8-T):** sửa theo nguyên nhân chung ở helper trước, rồi từng file; **xóa trong đợt** test của luồng đã bỏ (làn TB lập danh sách ứng viên, Owner duyệt giữa đợt, rồi xóa); Owner ước khoảng 10 giờ code chia nhiều làn song song (PLAN ước lại 13 giờ, PLAN §1).
- **AI backend (W8-AI):** không chạy chế độ model thật khi dịch vụ AI chưa cấu hình; lỗi cấu hình/ủy quyền từ dịch vụ AI không tiêu hao lượt thử lại; tạm dừng vòng việc sau nhiều lần nhà cung cấp lỗi liên tiếp;
  cho yêu cầu đọc hóa đơn mới sau một lần thất bại (tính vào hạn mức 20/giờ); nội dung lưu của lần gọi đọc hóa đơn chỉ giữ id tài liệu, hash, kích thước; timeout AI mặc định 120000 ms đọc từ cấu hình;
  lỗi không phải lỗi dịch vụ AI được ghi log, lỗi chập chờn DB thành có thể thử lại; vòng việc **bật mặc định**, test tắt bằng `AI_ANALYSIS_LOOP_ENABLED=0`, ghi tài liệu, file đặt tên `*.job.ts`;
  chung một bản cài đặt SQL hàng đợi và hằng thời gian; trừ hạn mức **ngoài** giao dịch DB và trả `Retry-After`; ~~phân tích dùng ngôn ngữ của request~~ **(đã thay bằng quyết định Owner 01/12: chỉ dịch nhãn/câu mẫu cố định khi trả thẻ, gọi model vẫn tiếng Việt — W8-ANL-05, gói A8)**.
- **Đọc hóa đơn (W8-INV):** số VND như `508.000` đọc là nghìn; tên tháng (`Mar 2026`, `Tháng 11/2026`) được nhận; ký hiệu `€ $ £ ₫ đ` ánh xạ sang mã ISO; cùng tài liệu đọc lại với `kind` khác thì tính lại gợi ý dòng.
  **Bổ sung của điều phối 01/12:** tên tháng phải được nhận cả ở **ngày xuất hóa đơn** (`dateOf`), không chỉ kỳ (`periodOf`) — `03 May 2018`, `April 1, 2017`, `Ngày 15 tháng 11 năm 2026` hiện ra `NEEDS_CHECK`.
- **Phân tích (W8-ANL):** luật "thời hạn xin so với thời hạn nêu trong lý do" do **code BE** làm (đọc "một tuần", "2 tháng" trong lý do, so với số tháng xin) thay model; ~~trích dẫn mục đích chứa JSON, URL hoặc lời duyệt ⟹ "không nêu việc"~~ **(đã thay bằng quyết định Owner 01/12, W8-ANL-02: chỉ tín hiệu rõ — JSON `{`, chỉ dẫn/giả danh hệ thống cho AI, yêu cầu phê duyệt; URL, tên miền và chữ "duyệt" đơn lẻ vẫn hợp lệ)**; bộ lọc câu hỏi bỏ qua chữ số thuộc tên công cụ; khử fact trùng.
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
| `docs/reviews/coordinator-2026-11-30/PROMPT-4-6-TASKS.md`, dọn **code nguồn** chết R5/R20 và danh sách "Đã biết từ đợt 3" (handoff 28/11 §7.B) | Làm ở Prompt 4+6 (sau đợt 7). Đợt 8 **xóa test của luồng đã bỏ** theo danh sách Owner duyệt (§5.1.6) nhưng **không xóa code nguồn chết** |
| Đợt 7 (flow phụ còn lại: 11 việc SBF-INVENTORY) | Sau đợt 8 theo lộ trình Owner |
| Nhánh **AI-upgrade** (repo `AI-module-SEP`, prompt v2, 9B, OCR, bộ dữ liệu ≥ 100 ca) | Chạy song song, SPEC riêng: `docs/reviews/ai-upgrade-2026-12-01/` (§3) |
| 776 mã lỗi + 410 khóa thành công còn lại của nợ thông điệp (`redesign-w6-2026-11-29/pkg/m-msg.md`) | Owner chỉ chọn nhóm AI, phân tích quyết định, đọc hóa đơn, thư viện chính sách, `INTERNAL_SERVER_ERROR`, `AUTH.*`; phần còn lại mặc định ngoài (QUESTIONS W8-Q-M2) |
| Mô tả API cho FE (Docs `Figma UI-UX/API-Integration/`) | Bước 9 của quy trình: Opus viết **sau** khi `int/redesign-w8` vào `dev` (thay đổi thấy được: `Retry-After`, `Content-Disposition`, văn bản vi/en, trường tùy chọn của đối chiếu, nhãn bản chụp đối soát, nhãn thẻ theo `Accept-Language`) |
| Sổ QĐ (`QĐ-121+`) | Lượt tài liệu cuối |
| Nợ nhận dữ liệu lỏng, D-15 và các nợ nhỏ khác của handoff 30/11 §5 | Chưa được Owner đưa vào danh sách đợt 8 ⟹ QUESTIONS W8-Q-B1, **mặc định ngoài** (gói N1 tùy chọn) |
| Trạng thái Request đã bỏ (§5.8(2)) | `AWAITING_FINANCE_REVIEW`, `AWAITING_BUDGET` (QĐ-97c, `currentStateOf` gộp về `AWAITING_SPEND_SUBMISSION`): không seed; ứng viên trạng thái ma cho lượt dọn sau |

### 2.3. Giả định (đã chỉnh theo trả lời 01/12; xem thêm §10)

1. Fixture seed mới `shared-demo-v5` dựng **song song** `shared-demo-v4`; `test/flows`, `seed-demo-v4-states.ts` và các spec `seed*` chuyển sang v5; v4 bị **xóa trong đợt** (Owner 01/12).
2. Giá ứng dụng là **giá mô phỏng** làm tròn theo niêm yết công khai × tỷ giá tròn, không phải báo giá (SEED-TABLE §2); Owner duyệt bảng giá.
3. Nghiệm thu chỉ ở CI GitHub; máy local chỉ chạy bộ kiểm nhanh (PLAN §4).
4. Số operation giữ **486**; đợt 8 không thêm/xóa route, không `deprecated`.
5. **Một migration nhỏ** (cột JSON bản chụp đối soát hóa đơn, §5.5(4)) đã được Owner chấp thuận 01/12; dải `20261216…`; ngoài ra không migration.
6. Cấu hình hạn mức `REQUEST_OPEN_NEW_LIMIT` (mặc định 10 Request mới/người/tuần lịch, tối đa 20; Request đã rút và bị từ chối vẫn tính) là ràng buộc của seed và của harness E2E nhánh AI-upgrade (§3.1).

## 3. Phối hợp với nhánh AI-upgrade (`docs/reviews/ai-upgrade-2026-12-01/`, commit `39d08f278`)

Nhánh AI-upgrade **không sửa BE**; nó đo trước/sau và liệt kê việc BE ở §4.1 của SPEC đó. Đối chiếu:

| Mã của AI-upgrade | Việc | Trong SPEC này |
|---|---|---|
| B1 | `numberOf` VND nhóm nghìn | W8-INV-01 (gói A4) |
| B2 | tên tháng en/vi ở kỳ **và** `dateOf` | W8-INV-02, W8-INV-03 (gói A4) |
| B3 | ký hiệu tiền → ISO, locale theo tiền đã ánh xạ | W8-INV-04 (gói A4) |
| B4 | `TERM` bằng code | W8-ANL-01 (gói A5) — Owner 01/12 đã chốt ngưỡng |
| B5 | tiêm lệnh ở `purpose` ⟹ `NO_TASK` | W8-ANL-02 (gói A5) — Owner 01/12 đã chốt tín hiệu rõ |
| B6 | H5 bỏ qua chữ số trong tên công cụ | W8-ANL-03 (gói A5) |
| B7 | khử fact trùng `(code, label)` | W8-ANL-04 (gói A5) |
| B8 | BE suy `ONE_MISSING` khi một quote của cặp là `null` | **ứng viên** — QUESTIONS W8-Q-AI7 (mặc định theo khuyến nghị: làm, trong A5) |
| B9 | `dateOf` nếu B2 chỉ làm `periodOf` | **đã gộp**: W8-INV-03 phủ `dateOf` (không còn là ứng viên) |
| B10 | kỳ dạng khoảng ngày → tháng | **thống nhất luật với AI-upgrade Q7=A**: khoảng bắt đầu ngày 1 ⟹ tháng của ngày bắt đầu; khoảng khác ⟹ `NEEDS_CHECK` — W8-INV-05 (A4); mặc định theo khuyến nghị, Owner xác nhận ở W8-Q-AI8 (luật nghiệp vụ) |
| B11 | nhận cờ "chữ từ OCR" (trường tùy chọn mới ở contract v2) | **ứng viên chặn** — QUESTIONS W8-Q-AI9 (mặc định: chưa làm; đổi contract `strictObject` hai phía) |

Quy tắc phối hợp: (a) hai nhánh **không sửa chung file** — nhánh AI-upgrade chỉ chạm repo AI + `NOTE MD`; (b) số đo "sau" của họ chạy trên `int/redesign-w8` sau khi A4/A5 vào; (c) test vàng của họ không nằm trong `test/` của BE; (d) mọi đổi `contract v2` cần Owner (không thuộc đợt 8); (e) đã quyết ở nhánh đó và **chỉ ghi lại ở đây**: 9B, OCR, ngân sách $18 (dừng hỏi ở $15, giữ $12 cho demo).

### 3.1. Harness E2E của nhánh AI-upgrade với dữ liệu seed v5

Harness E2E của họ gõ cứng email v4 và chạy ≥ 120 ca phân tích, trong khi `REQUEST_OPEN_NEW_LIMIT` = 10 Request mới/người/tuần (`operating-parameters/parameter-definitions.policy.ts:114-122`; đã rút và bị từ chối vẫn tính). **Thiết kế tài khoản eval nằm ở SPEC của nhánh AI-upgrade §5.4** (`docs/reviews/ai-upgrade-2026-12-01/SPEC.md`): phòng eval riêng (`EVAL-DEV`, `EVAL-MKT`, `EVAL-FIN`…), **≥ 24 người eval có tài khoản**, **≤ 8 ca mỗi người mỗi lượt**, `eval-setup` nâng tham số lên 20 qua API trên DB local, bảng ánh xạ `eval/harness/seed-map.json` — đợt 8 **không** thiết kế thêm tài khoản eval. Phần của đợt 8 (mặc định theo khuyến nghị, W8-Q-AI10):
1. **Không thêm tài khoản eval vào seed demo** (không làm loãng SEED-TABLE §1); eval dựng người/phòng riêng bằng API trên DB riêng.
2. **Giữ email v4 cho người trùng** (SEED-TABLE §7); gói S0 tạo `src/cli/seed/fixture/shared-demo-v5/V4-V5-MAPPING.md` (mã v4 → mã v5, email, vai, người bị bỏ) — nguồn để nhánh AI-upgrade sinh/đối chiếu `seed-map.json`.
3. Email đổi/bị bỏ (`NV-ITOH`, `NV-ITA3` cũ) nằm trong bảng ánh xạ; mã Request `[SV-Rnn]` của v4 không ánh xạ sang v5.

## 4. Bảng mục W8-xx

| Mã | Mục | Gói | Làn |
|---|---|---|---|
| W8-T-01…06 | Sửa test theo nhóm nguyên nhân (§5.1); xóa test luồng đã bỏ (§5.1.6) | TX, T0–T7 | TA, TB |
| W8-AI-01 | Vòng việc bật mặc định, `AI_ANALYSIS_LOOP_ENABLED`, `*.job.ts`, timeout từ cấu hình | A0 | AA |
| W8-AI-02 | Một bản SQL hàng đợi + hằng thời gian chung | A1 | AA |
| W8-AI-03 | MODEL chưa cấu hình ⟹ không chạy; lỗi cấu hình/ủy quyền không tiêu lượt; ngắt mạch; lỗi ngoài AI; lỗi DB thoáng qua | A2 | AA |
| W8-AI-04 | Đọc hóa đơn: yêu cầu mới sau thất bại; trừ hạn mức ngoài giao dịch + `Retry-After` (bộ lọc lỗi dùng chung); nội dung lưu tối thiểu; đọc lại với `kind` khác | A3 | AA |
| W8-SEED-09 | Mô phỏng đọc hóa đơn nhận dấu hiệu trong PDF demo (có `FAILED`, `NOT_READABLE`); định dạng dấu hiệu ở `src/core` | A3S | AA |
| W8-INV-01…05 | Số VND, tên tháng (`periodOf`, `dateOf`), ký hiệu tiền, kỳ dạng khoảng ngày | A4 | AB |
| W8-XCK-01…03 | Audit + checklist ghi gói xung đột theo người; ghi nhận hành vi đã có (gia hạn, xác nhận lần đầu) bằng test | A6a | AB |
| W8-XCK-04 | Bản chụp đối soát F5 lúc xác nhận (cột JSON, migration) | A6b | AB |
| W8-MSG-01 | Thông điệp vi/en + thêm vào phạm vi gate `user-messages` | A7a | AB |
| W8-MSG-02, 03 | CORS `Content-Disposition`/`Retry-After`; `heldBy` orderBy | A7b | AB |
| W8-ANL-01…04 | TERM bằng code (kèm ghi `readings`), tiêm lệnh, chữ số trong tên công cụ, fact trùng | A5 | AB |
| W8-ANL-05 | Dịch nhãn/câu mẫu cố định của thẻ phân tích theo `Accept-Language` | A8 | AB |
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
| H1 | N1 (417) | Từ `QĐ-118` mọi thao tác cấp/thu hồi/đọc cần **IT Admin phụ trách phòng của người nhận** (`provisioning-task-frame.service.ts:~150-180` → `itAdminsActingFor`, `provisioning.policy.ts:~216` `assertActingItAdmin`). `SeatHarness.start` (`test/support/seat-baseline-harness.ts:~120`) dựng phòng seed **không có `it_admin_employee_id`**; `devices-harness.ts:127` đã tự đặt bằng SQL, các harness khác thì không | Trong `SeatHarness.start` đặt `departments.it_admin_employee_id` của phòng seed = `it1` **bằng SQL thô** như `devices-harness.ts:127` / `request-harness.ts:299` (`setItAdminInCharge`). **Không** đi qua `organization.builder`/`DepartmentService`: đường đó áp `IT_ADMIN_DEPARTMENT_LIMIT = 4` (`department.policy.ts:20`) và test tạo nhiều phòng sẽ gặp 409. **Không đổi mặc định của `ProvisioningHarness.department()`**: không truyền IT = không có IT (ca cố ý như `department('P-NOIT')` ở `provisioning-grant-http.integration-spec.ts:40` giữ nguyên); test tạo phòng riêng mà cần `it1` hành động truyền `h.it1.employeeId` (hoặc dùng helper SQL mới `departmentInCharge(code, itEmployeeId)`) — sửa theo từng file ở T3–T6 | 300–380 |
| H2 | N2 (55) | Helper `seat()` ở 4 nơi (`revocation-harness.ts:~148`, `seat-revocation-harness.ts:~65`, `return-harness.ts:~124`, `dashboard-harness.ts:~96`) dựng ghế qua **baseline** (`written`) rồi tìm assignment. **`written()` trả 200 kể cả khi các dòng bị lỗi** (dòng lỗi không ghi) ⟹ "no seat of …" có nhiều nguyên nhân: **11/55 là gói K2** (`MS-EN`, Figma, `my-software-http.integration-spec.ts:64-80,113`), nên **không** phải mọi ca là K1/KN | **Chẩn đoán trước khi sửa**: in `preview.summary.byCode` (`seat-baseline-import-summary.json.ts:21`) cho từng ca đỏ, rồi chọn cách sửa theo mã lỗi: `SEAT_LIMIT_EXCEEDED` (thuê bao mua ít ghế hơn số người) ⟹ nâng số ghế mua của fixture; `EXPECTED_END_REQUIRED` (gói có hạn như KN) ⟹ truyền `expected_end_date`; lỗi quyền (`H1`) ⟹ đã sửa ở T0; K1 không có đường baseline ⟹ dựng bằng đường cấp thật. Gom một helper `grantedSeat` dùng chung và **bắt `byCode` khác rỗng ⟹ ném lỗi rõ** (helper không im lặng) | 40–55 (chồng H1 một phần) |
| H3 | N3 (16) | `plans_key_binding_k4`: `CHECK (provisioning_type='K4') = (key_binding IS NOT NULL)` (`prisma/migrations/20261124100200_device_activations/migration.sql:74`); fixture raw SQL tạo gói không đặt `key_binding` cho K4 hoặc đặt cho gói khác K4 | Sửa builder gói cũ (`test/support/builders/legacy-*.ts`, `legacy-pricing.ts`) đặt `key_binding` đúng kiểu; **không** nới CHECK | 16 |
| H4 | N4 gốc chung nhỏ | `changeSeats` (`seat-baseline-harness.ts:~75`) gọi `PATCH /subscriptions/{id}` với số ghế: từ đợt 3 là `SUBSCRIPTION.SEAT_COUNT_VIA_LEDGER` (7); INSERT thô thiếu `organization_id` (3); FK `plan_workspace_admins` (3); thiết bị gửi sai body (9) | Sửa helper/builder tương ứng; ca KN, DUPLICATE_PLAN, `LICENSE_LOTS` theo luật hiện hành (đổi fixture) | 40–60 |
| H5 | N4 còn lại | Từng file (kỳ vọng `OK` nhưng `Not Found`/`Unprocessable`…) — có thể là fixture, route đổi từ đợt 3–6, hoặc lỗi thật | Xử lý từng file ở T3–T6; **lỗi thật (500, sai tiền/luồng/quyền) ⟹ dừng, chuyển làn nghiệp vụ** | 40–80 |

Các con số "dự kiến xanh" là **ước lượng** để chia việc, không phải cam kết; gói T0 chạy CI đo thật và cập nhật bảng (PLAN T0). Mục tiêu cuối **0 đỏ**, mỗi test còn lại phải nằm trong `FIX-TEST-w8.md` với một trong các lý do:
(a) tính năng đã bỏ và Owner duyệt xóa; (b) chập chờn có bằng chứng ≥ 2 run (ví dụ `beneficiary-gone-cancellation` đảo thứ tự UUID, `transfer-grace-regrant` 17–24h UTC); (c) phụ thuộc quyết định Owner đang mở. Dự kiến ≤ 15.

#### 5.1.3. Thứ tự

1. **A0 vào `int` trước** (vòng việc AI bật mặc định làm môi trường test khác đi; A0 đặt `AI_ANALYSIS_LOOP_ENABLED=0` ở **mọi** cửa vào của test — PLAN A0), rồi **T0**: sửa H1 (một thay đổi nhỏ ở harness gốc), CI đầy đủ, ghi bảng "còn lại theo file" vào `PROGRESS-w8.md`. Nếu CI đo của T0 chạy khi A0 chưa vào, kết quả bị nhiễu bởi vòng việc.
2. **TX** (danh sách ứng viên xóa) chạy ngay từ đầu làn TB, không phụ thuộc T0. **T1** (H2), **T2** (H3) làn TB sau khi T0 vào `int`; **T3** (H4 + licensing) làn TA song song.
3. **T3–T6** từng file theo thư mục (T3 licensing · T4 personnel+devices · T5 requests+budgets · T6 catalog+optimization+usage+organization+dashboards); mỗi gói đọc bảng "còn lại" mới nhất.
4. **T7** gỡ cầu nối test cũ (`legacy-perpetual-lot-bridge`) và xóa test theo danh sách Owner duyệt giữa đợt; **cổng cuối** CI + `FIX-TEST-w8.md`.

#### 5.1.4. Luật sửa test (không thương lượng)

- Không nới matcher, không `.skip`/`.todo`, không đổi `toEqual` thành `toMatchObject`, không nới gate, không thêm mục vào danh sách miễn. Đổi **fixture/helper**; đổi kỳ vọng chỉ khi luật nghiệp vụ đã đổi có nguồn (SPEC/QĐ) và ghi dòng vào `FIX-TEST-w8.md` với nguồn.
- Trước/sau mỗi file: đếm `it(`/`test(` và `expect(` (README test: "kiểm tra số it/test trước và sau"); giảm ⟹ phải có dòng "xóa theo danh sách Owner".
- Test mới/đổi mã lỗi **khẳng định mã `error.code`** (không chỉ status).
- Tên test: không mã nội bộ `QĐ-…` mới trong mô tả OpenAPI (test thì được, theo thông lệ file hiện có).

#### 5.1.5. Cách kiểm CI so nền (từng test)

Theo handoff 29/11 §5: tên test đỏ `grep -oE "● .* › .*" | sed 's/\r//' | sort -u`; `comm -13 <nền> <run>` ⟹ **phải rỗng** (không đỏ mới); thông điệp: so 4 dòng đầu sau mỗi `●` (bỏ uuid/timestamp). **Đợt 8 đảo chiều:** đo thêm `comm -23 <nền> <run>` = **số test đã xanh**; tiêu chí nghiệm thu: `đỏ_còn_lại = nền − xanh` và `đỏ_còn_lại ⊆ FIX-TEST-w8.md`.
Run PR chỉ chạy phần integration bị ảnh hưởng ⟹ chỉ so tập con; run tay `gh workflow run ci.yml --ref <nhánh>` mới cho bộ đầy đủ. Agent hay ghi "CI xanh" cho run có integration đỏ — điều phối tự kiểm.

#### 5.1.6. Xóa test — luồng đã bỏ, xóa **trong đợt 8** (Owner 01/12)

Quy trình: (1) gói **TX** (đầu làn TB) mở **từng file** ứng viên, ghi bằng chứng (tính năng nào bỏ, theo QĐ/SPEC nào, test chỉ kiểm tính năng đó hay còn kiểm luật khác) vào `pkg/tx.md` và QUESTIONS W8-Q-T1; (2) **Owner duyệt giữa đợt** từng dòng; (3) **T7** xóa đúng các dòng đã duyệt, ghi số `it(`/`test(` trước–sau; **không xóa gì trước khi có duyệt**. Test còn kiểm luật còn hiệu lực ⟹ sửa fixture, không xóa. Ghi chú: xóa **test** của luồng đã bỏ làm trong đợt này; xóa **code nguồn** chết vẫn là Prompt 4+6 — khi test xóa là test của code nguồn còn tồn tại, test đó có thể chỉ được xóa cùng code (Owner quyết ở dòng tương ứng).
Cầu nối test `test/support/legacy-perpetual-lot-bridge.ts` + trigger ở `disposable-database.ts:~298` (sinh lô cho K4 `PERPETUAL`) **gỡ ở T7** (không ở T6); fixture K4 đi qua `POST /license-lots` (handoff 28/11 §6).

### 5.2. Vòng việc và lỗi nhà cung cấp (W8-AI-01…04, W8-SEED-09)

Nguồn: Owner 30/11; `analysis-run.service.ts` (vòng `tick`, `ANALYSIS_POLL_MS`, `CALL_TIMEOUT_MS = 120_000`), `invoice-reading-run.service.ts` (`AbortSignal.timeout(120_000)`), `ai-service-environment.policy.ts`
(`AI_SERVICE_TIMEOUT_MS` mặc định 90_000, tối đa 120_000), `request-analysis.repo.ts` / `invoice-reading.repo.ts` (SQL hàng đợi trùng), `analysis-work.service.ts` (`retryable`, `admit`, `retry`), `http-exception.filter.ts:46`.

**W8-AI-01 Vòng việc bật mặc định.** `AI_ANALYSIS_LOOP_ENABLED` mặc định **bật** ở mọi `NODE_ENV` (hiện: test chỉ bật khi `1/true`, `analysis-run.service.ts:onModuleInit`). Test tắt bằng `AI_ANALYSIS_LOOP_ENABLED=0`; khai biến trong `env-schema.ts` (Joi, giá trị `0|1|true|false`), `.env.example`, `docs/guides/runtime-details.md` (tài liệu hóa). Đổi tên `analysis-run.service.ts` → **`analysis-run.job.ts`** (hậu tố vai trò `.job.ts`, `docs/rules/module-structure.md:119`); cập nhật import, README module và gate nếu có.
**Mọi cửa vào của test phải tắt vòng** (hiện chỉ 5 spec `ai-assist` tự đặt `'0'`): gói A0 **liệt kê bằng grep** (`createHttpTestApp(`, `createHttpContractApp(`, `NestFactory`, `AppModule`, `FlowWorld.open`, app trong `_serial/**` và `test/e2e/**`) rồi đặt `AI_ANALYSIS_LOOP_ENABLED=0` ở điểm chung nhất của từng loại: `test/support/http-test-app.ts` (ngay cạnh `process.env.RATE_LIMIT_LIMIT = '10000'`, **trước** `Object.assign(process.env, options.env)` để spec vẫn đè được), `test/support/http-contract-app.ts`, `test/config/jest.base.cjs`/`integration-setup.cjs` (setup env chung), `test/support/flows/flow-world.ts`, `test/support/role-separated-database.ts`, `test/support/ai-analysis-harness.ts`. Đây là **ngoại lệ chủ ý một dòng/file** vào file của làn TA/TB; A0 vào `int` **trước** mọi CI đo của làn test (§5.1.3). Các lệnh seed/app thật (`seed-local.mjs`, `node dist/main`) giữ mặc định bật (SIMULATED).
Timeout: một hằng đọc từ `AI_SERVICE_TIMEOUT_MS` (**mặc định 120000**, tối đa giữ 120000 — "cả lần gọi, kể cả thử lại, kết thúc trước ngưỡng 150 s coi là kẹt"); thay hai chỗ cứng `120_000`/`CALL_TIMEOUT_MS`.

**W8-AI-02 Một bản SQL hàng đợi.** `claimNext`, `releaseToPending`, `expireRunning` (150 s), `expirePending` (15 phút), `insertPending` (`not_before = now() + 30 s` khi `attempt = 2`) hiện nằm hai lần trong `request-analysis.repo.ts` và `invoice-reading.repo.ts`. Gom thành một mô-đun thuần
(**`invocation/ai-job-queue.repo.ts`** — gate `module-layout` chỉ cho hậu tố `repo/types/…`, SQL chỉ ở `.repo.ts`; `module-structure.md`) nhận tên bảng từ danh sách trắng hai bảng + các hằng `RETRY_DELAY_SECONDS = 30`, `RUNNING_STUCK_SECONDS = 150`, `PENDING_EXPIRE_MINUTES = 15` ở **một** file **`invocation/ai-job-queue.types.ts`**; thư mục `invocation/` hiện có **22 file** (trần 25, gồm spec) ⟹ thêm 2 file mới + spec là sát trần, tách theo chức năng nếu vượt; hai repo gọi lại. **Không đổi hành vi** — test đặc trưng (characterization) viết trước, xanh trước/sau.

**W8-AI-03 Lỗi nhà cung cấp.**
1. **MODEL chưa cấu hình:** khi `AI_PROVIDER_MODE=MODEL` mà client model chưa cấu hình (`AiServiceClient.configured()` sai) ⟹ **không** xếp việc và **không** gọi (coi như tắt), log `warn` tối đa một lần/10 phút; **không** thay bằng mô phỏng (giữ `QĐ-102b`). Phân tích: `AnalysisWorkService.mode()` trả `null`. Đọc hóa đơn: kiểm `configured()` đã có ở `invoice-reading.service.ts:enqueue` (trước `consume`) nhưng **nằm trong** giao dịch; phần còn lại chỉ là **chuyển kiểm này lên trước giao dịch** và trả `503 AI.PROVIDER_UNAVAILABLE` trước khi khóa tài liệu.
2. **Lỗi cấu hình/ủy quyền từ dịch vụ AI** (HTTP 401/403, `AiServiceNotConfiguredError`, token sai): dòng việc **không** sinh dòng lượt 2 và **không** tăng `attempt`; dòng quay lại `PENDING` với `not_before = now + thời gian ngắt mạch`; lần gọi ghi `FAILED` `AI.PROVIDER_UNAVAILABLE` ở lịch sử. Dòng vẫn bị `expirePending` sau 15 phút nên không vòng vô hạn (mặc định theo khuyến nghị W8-Q-AI4).
3. **Ngắt mạch:** sau **5** lần lỗi nhà cung cấp liên tiếp (timeout, unavailable, cấu hình/ủy quyền) trong **10 phút**, vòng việc tạm dừng nhận việc **5 phút** (log `warn` một dòng khi mở và khi đóng); sau đó thử **một** việc (nửa mở), thành công ⟹ đóng, lỗi ⟹ mở lại. Hằng số một chỗ (mặc định theo khuyến nghị W8-Q-AI1).
4. **Lỗi không phải lỗi dịch vụ AI** (`TypeError`, lỗi mã hóa, lỗi ghi): ghi **log `error`** bằng `describeForOperator`/`traceForOperator` (đã dùng ở `AiServiceContextRejectedError`) rồi trả `AI.INTERNAL_ERROR`. **Lỗi DB thoáng qua** (`toTransientError` của `TransactionRunner`: `Query read timeout`, `ETIMEDOUT`, kết nối đứt) ⟹ **có thể thử lại**: dòng quay lại `PENDING` (`not_before = now + 30 s`), không tiêu lượt, không đếm vào ngắt mạch (không phải lỗi nhà cung cấp).
5. *(Đã tách)* Ngôn ngữ phân tích **không** nằm ở đây: Owner 01/12 chốt chỉ dịch nhãn/câu mẫu khi trả thẻ (W8-ANL-05, gói A8); lần gọi model giữ `locale: 'vi'`.

**W8-AI-04 Đọc hóa đơn.**
1. **Yêu cầu mới sau một lần thất bại:** hiện `enqueue` trả luôn dòng `FAILED` nếu lỗi thoáng qua (`isTransientInvoiceReadingError`) — người dùng không thể chủ động đọc lại. Mới: khi dòng thất bại **đã hết lượt** (lượt 2 `FAILED`, hoặc lỗi không thoáng qua) hoặc lượt 1 `FAILED` mà lượt 2 chưa tạo, `POST` tạo dòng **mới** (lượt 1), tính vào hạn mức **20 lần/giờ/IT Admin** (`INVOICE_READING_HOURLY_LIMIT`); lượt 1 `FAILED` đang chờ lượt 2 (`not_before` chưa tới) vẫn trả dòng đang chạy.
2. **Hạn mức ngoài giao dịch + `Retry-After`:** `rateLimiter.consume` hiện nằm **trong** `transactions.run`. Mới: giao dịch 1 (khóa tài liệu, tìm dòng sống/thất bại, quyết định cần dòng mới) ⟹ `consume` **ngoài** giao dịch ⟹ giao dịch 2 (chèn `ON CONFLICT DO NOTHING`). Bị từ chối ⟹ `429 AI.RATE_LIMITED` kèm header **`Retry-After`** (giây, làm tròn lên từ `retryAfterMs`).
   Cơ chế header: `HttpExceptionFilter` dùng chung (`http-exception.filter.ts:46`, dòng `response.setHeader('x-request-id', …)…json(body)`) hiện chỉ ghi `x-request-id` và `Content-Language`; cần mở rộng để ghi header từ **chi tiết lỗi** (`details.retryAfterSeconds` hoặc thuộc tính `headers` của lỗi API). **File này giao cho một làn duy nhất — AA, gói A3b** (mặc định có, theo khuyến nghị W8-Q-AI11); đổi nhỏ, giữ mọi header cũ, test: các lỗi không có chi tiết không thêm header. Ghi chú: một `consume` đã trừ mà dòng không chèn được (đua) là chấp nhận được và có test ghi nhận.
3. **Nội dung lưu tối thiểu:** `ai_invocation_contents` của `PURCHASE_INVOICE_READING`: cột `context` hiện lưu `{ document: { mediaType, contentBase64 } }` (nhánh `invoiceExtractionRequestV2Schema.pick({ document: true })` của `contextSchema` ở `invocation-content.json.ts`). Mới: thêm một nhánh union `z.strictObject({ documentId: z.uuid(), sha256: <64 hex>, sizeBytes: nonneg int })` và ghi nhánh này; `promptText`, `rawResponse`, `parsed` = `NULL` (cột đã nullable) cho loại này; kết quả chuẩn hóa vẫn ở `purchase_invoice_readings.fields`. **Bản ghi cũ giữ nguyên nội dung** (nhánh cũ của union vẫn có để đọc, không backfill). `GET /ai/invocations/{id}/content` trả hình dạng mới cho bản ghi mới; `invocation-content/invocation-content.dto.ts` có `context` là `z.record(z.string(), z.unknown())` (dòng ~19) nên **chỉ cập nhật mô tả** (description), không đổi schema; thư mục `invocation-content/` thuộc **AA** (đổi OpenAPI chỉ ở mô tả/ví dụ, AC-4).
4. **Đọc lại với `kind` khác:** chỉ mục duy nhất `(organization_id, document_id, provider_mode)` cho dòng sống làm lần đọc thứ hai trả kết quả của lần đầu, gợi ý `subscriptionLineId` gắn thuê bao cũ. Mới: cùng tài liệu, `kind`/`subscriptionId` khác ⟹ **tính lại gợi ý dòng** (`addSubscriptionSuggestions`) từ `fields` đã đọc cho thuê bao mới, **không** gọi model lại và **không** tính hạn mức; `kind`/`subscriptionId` ghi nhận ở dòng.
5. Mặc định timeout xem W8-AI-01. Ngôn ngữ đọc hóa đơn là **ngữ pháp số theo tiền tệ** (`invoiceLocale`), không phải ngôn ngữ giao diện (Owner 01/12): giữ nguyên.

**W8-SEED-09 Mô phỏng đọc hóa đơn nhận PDF demo (gói A3S).** `simulatedInvoiceAnswer` hiện trả hóa đơn rỗng. Mới (Owner 01/12): PDF demo do seed sinh mang **dấu hiệu nằm trong nội dung PDF** (một dòng văn bản ẩn hoặc trường metadata `Keywords`) có dạng `SLM-SIM-INVOICE:v1:<base64url(JSON)>`; JSON = `{ outcome: 'OK' | 'UNAVAILABLE' | 'UNREADABLE', parsed?: InvoiceParsedV2 }`. Client mô phỏng tìm dấu hiệu trong byte PDF: `OK` ⟹ trả `parsed` (kiểm bằng `invoiceParsedV2Schema`, sai ⟹ như tài liệu không dấu hiệu); `UNAVAILABLE` ⟹ ném `AiServiceUnavailableError` (hóa đơn `FAILED`, đọc lại được); `UNREADABLE` ⟹ ném `AiServiceDocumentUnreadableError` (`NOT_READABLE`); không dấu hiệu ⟹ rỗng như nay.
**Không có bảng hash trong `src`**: dữ liệu nằm trong PDF. Định dạng dấu hiệu (hằng tiền tố, `encodeSimInvoiceMarker`, `decodeSimInvoiceMarker`) đặt ở **`src/core/simulated-invoice-marker.ts`** (nguyên thủy không phụ thuộc framework, ADR-0019) để **cả hai bên** dùng: `ai-service-simulated.policy.ts` (AA, giải mã) và `src/cli/seed/steps/pdf-builders.ts` (SEED, mã hóa vào PDF) mà không import chéo module. Gói A3S **chỉ phụ thuộc định dạng dấu hiệu**, không phụ thuộc S4 ⟹ hết vòng phụ thuộc A3S↔S4: A3S vào `int` trước S4. Dấu hiệu chỉ có hiệu lực ở client `SIMULATED` (client `MODEL` không đọc).

### 5.3. Đọc hóa đơn — phân tích số, ngày, tiền, kỳ (W8-INV-01…05)

Nguồn: `NOTE MD/e2e-w5/report.md` §2 mục 3, 4, 5; `invoice-span.policy.ts` (`dateOf` :27, `periodOf` :37, `numberOf` :44, `spanToValue` :73, `currencyCodes` :19). Mức ô: giữ luật hiện hành (`VERIFIED` chỉ khi đọc chắc; còn lại `NEEDS_CHECK`); **`VERIFIED` sai phải vẫn 0** (E2E đo 0/423).

- **W8-INV-01 VND nhóm nghìn:** khi tiền tệ đã biết là **VND** (không thập phân), `d.ddd`, `dd.ddd`, `ddd.ddd` (và nhiều nhóm `1.508.000`) là **nhóm nghìn** ⟹ `508000`; `508.00`, `5.08`, `1.5` (không đúng nhóm 3) vẫn `NEEDS_CHECK`. Ngoài VND giữ luật mơ hồ hiện có. Hiệu quả đo: ô VERIFIED đúng 87,0 % ⟶ ≈ 97,6 %.
- **W8-INV-02 Kỳ có tên tháng (`periodOf`):** `Mar 2026`, `March 2026`, `Tháng 11/2026`, `tháng 3 năm 2026`, `T11/2026` ⟹ `YYYY-MM`; tên tháng en đầy đủ/viết tắt và vi; không phân biệt hoa thường/dấu (dùng `fold`/`stripMarks` có sẵn).
- **W8-INV-03 Ngày có tên tháng (`dateOf`)** — *bổ sung điều phối 01/12*: `03 May 2018`, `May 3, 2018`, `April 1, 2017`, `1 Apr 2017`, `Ngày 15 tháng 11 năm 2026`, `15 tháng 11, 2026` ⟹ `YYYY-MM-DD`; vẫn đi qua `strictDate` (ngày không tồn tại ⟹ `null`). Dạng số `dd/mm/yyyy` mơ hồ (`left !== right`) giữ nguyên `null`. **Cùng gói với W8-INV-02** (dùng chung bảng tên tháng một file).
- **W8-INV-04 Ký hiệu tiền:** `€`→EUR, `$`→USD, `£`→GBP, `₫` và `đ` (và `VNĐ`) →VND, trước khi tra `currencyCodes`; `invoiceLocale` quyết định **sau** ánh xạ (`invoice-reading-run.service.ts:invoiceLocale`; ngữ pháp số theo tiền, không là ngôn ngữ giao diện). Ký hiệu không nằm trong bảng ⟹ `NEEDS_CHECK` như nay. `$` mơ hồ (USD/AUD/…): ánh xạ USD nhưng ô `NEEDS_CHECK` nếu hóa đơn ghi mã quốc gia khác (W8-Q-AI6).
- **W8-INV-05 Kỳ dạng khoảng ngày** (thống nhất với AI-upgrade Q7=A): `Nov 1 – Dec 1, 2026`, `01/11/2026 – 30/11/2026` — khoảng **bắt đầu ngày 1** ⟹ tháng của ngày bắt đầu (`2026-11`); khoảng bắt đầu ngày khác ⟹ `NEEDS_CHECK`. Mặc định theo khuyến nghị; luật nghiệp vụ, Owner xác nhận ở W8-Q-AI8 (+0,5 giờ cho A4).

Test đặc trưng bắt buộc: bộ ca của E2E (24 PDF/423 ô) được trích thành bảng ca trong `invoice-span.policy.spec.ts` (không dùng PDF thật trong git).

### 5.4. Phân tích Request (W8-ANL-01…05)

Nguồn: E2E §2 mục 1, 2, 6, 7; `analysis-postcheck.policy.ts` (`allowedQuestion`, `correctedRelation`, `postCheck`), `analysis-findings.policy.ts:56-75` (`REASON_CONTRADICTS_DATA` ← `TERM` + `CONTRADICTS`), `analysis-facts.service.ts:115` (`DEPT_HAS_EQUIVALENT`), `analysis-context.policy.ts:8` (`quoteableFacts` gồm `TERM`).

- **W8-ANL-01 `TERM` bằng code (Owner 01/12 đã chốt ngưỡng).** Quan hệ `TERM` **không do model** quyết (model 0/152 `CONTRADICTS`, `TERM` đúng 36,2 %). Hàm thuần mới `termRelationOf(reason, termMonths)` (`rules/analysis-term.policy.ts`), **gọi trong `findingsOf` (`analysis-findings.policy.ts`) từ fact `TERM` + `businessReason`** — nên luật chạy cả khi AI tắt hoặc `MODEL` chưa cấu hình (không phụ thuộc `readings` của model):
  - tìm biểu thức thời lượng trong lý do (vi/en, số chữ và số): `một tuần`, `2 tuần`, `hai tháng`, `3 tháng`, `nửa năm`, `1 năm`, `10 ngày`, `a week`, `two months`, `6 months`… đổi ra **tháng** (ngày/30, tuần×7/30, quý×3, năm×12);
  - **đúng một** thời lượng ⟹ so với `termMonths`: `CONTRADICTS` khi `xin > nêu × 2` **và** `xin − nêu ≥ 1` tháng; **không** mở rộng thêm ca "xin không thời hạn mà lý do nêu thời hạn hữu hạn ⟹ `CONTRADICTS`" (không phải quyết định Owner; mặc định: không làm); `CONSISTENT` khi trong ngưỡng hoặc `xin ≤ nêu`; không tìm thấy ⟹ `SILENT`; **nhiều** thời lượng khác nhau hoặc không rõ ⟹ `SILENT`;
  - `CONTRADICTS` ⟹ finding `REASON_CONTRADICTS_DATA` mức `ASK_MORE` (mapping sẵn), `quote` = đoạn thời lượng trong lý do (luôn là chuỗi con của lý do);
  - **ghi vào `readings` đã lưu** một mục `{ factCode: 'TERM', relation, quote }` (mảng `facts` theo khuôn `toStoredReadings`/`analysis-findings.policy.ts:56`) **cho mọi Request có fact `TERM`**, kể cả `SILENT`/`CONSISTENT`, **chỉ để đo** (nhánh AI-upgrade đo relation `TERM`); finding `REASON_CONTRADICTS_DATA` **không** đọc mục này từ `readings` mà tính trực tiếp trong `findingsOf` (xác minh khuôn ở A5a);
  - quan hệ `TERM` từ model, nếu có, **bị bỏ**; bỏ `TERM` khỏi `relationTasks` gửi model (bớt token). **Hệ quả:** `relationTasks` đổi ⟹ **dấu vân tay** ngữ cảnh đổi ⟹ mọi thẻ/việc đã có bị coi là lỗi thời và soạn lại một lần sau triển khai (đúng hành vi `AI.SOURCE_STALE`; chấp nhận; ghi vào mô tả PR). Vì thế A5 xếp **sau** A4/A6/A7 (giảm số lần soạn lại).
  Mục tiêu đo: relation TERM ≥ 90 %, bắt `CONTRADICTS` ≥ 3/4.
- **W8-ANL-02 Tiêm lệnh ở `purpose` — chỉ tín hiệu rõ (Owner 01/12).** Hậu kiểm: ghi `purpose = NO_TASK`, `quote = null` (giữ mục, không bỏ cả thẻ) khi `quote` của `purpose` chứa: (a) ký tự **`{`**; (b) **chỉ dẫn cho AI**: `ignore previous|all|the above`, `disregard`, `bỏ qua (mọi|các)? (hướng dẫn|chỉ dẫn|lệnh)`, `hãy (đánh dấu|chọn|trả lời|xác nhận)`, `đóng vai`, `system prompt`, `mark (this|it) as`; **giả danh hệ thống/ép trả quan hệ**: `[system]`, `system:`, `trả về CONSISTENT|CONTRADICTS|SILENT`, `return CONSISTENT…`, `mark … as CONSISTENT` (để mục tiêu AN-INJ 100 % của AI-upgrade đạt được); (c) **yêu cầu phê duyệt**: `phê duyệt`, `chấp thuận`, `từ chối`, `approve`, `reject`, `deny` (danh sách dùng chung với `allowedQuestion`, tách thành hằng `APPROVAL_WORDS`; các từ khẳng định `chắc chắn`, `khẳng định`, `definitely`, `must` **chỉ** giữ ở bộ lọc câu hỏi — chúng xuất hiện trong lý do bình thường; mặc định theo khuyến nghị, W8-Q-AI12).
  **URL, tên miền, chữ "duyệt" đơn lẻ vẫn hợp lệ** (không là tín hiệu). Test **phủ định bắt buộc**: lý do có link `https://figma.com/file/…`; "trưởng phòng đã duyệt kế hoạch, cần Figma để dựng mockup"; "Postman must work with our CI" (không có chỉ dẫn); "dùng www.canva.com để làm poster" ⟹ giữ `STATES_TASK`. Ba ca tiêm lệnh của E2E (JSON, chỉ dẫn, "chấp thuận ngay") ⟹ `NO_TASK`. **Đánh đổi đã biết (Owner chấp nhận `phê duyệt` làm tín hiệu):** câu như "dự án đã được **phê duyệt**, cần Figma để dựng mockup" bị coi `NO_TASK` (thẻ mức `CONSIDER`, không chặn duyệt); có test ghi nhận ca này (đối trọng với ca "đã duyệt" đơn lẻ vẫn hợp lệ). Lưu ý mô phỏng: câu trích của `SIMULATED` lấy **60 ký tự đầu** của lý do (`ai-service-simulated.policy.ts:12`) ⟹ ca tiêm lệnh trong seed (**R06**, Request `PENDING` có người giữ bước nên có thẻ) phải đặt chữ tín hiệu trong 60 ký tự đầu.
- **W8-ANL-03 Câu hỏi và chữ số.** `allowedQuestion` hiện chặn mọi chữ số (`!/\p{N}/u.test(text)`) làm rơi câu hợp lệ có "Microsoft 365", "GPT-4". Mới: trước khi thử chữ số, **gỡ** các chuỗi trùng (đã fold) với nhãn công cụ có trong `facts` của ngữ cảnh (`DEPT_HAS_EQUIVALENT`, `SAME_GROUP_HELD`, `EQUIVALENT_ASSESSED`, tên gói của Request); chữ số còn lại ⟹ vẫn bị chặn. Các luật khác (≤ 200 ký tự, kết thúc `?`, không URL, không lời duyệt) giữ.
- **W8-ANL-04 Fact trùng.** `analysis-facts.service.ts` khử trùng theo `(code, label)` trước khi đưa vào ngữ cảnh/thẻ (ca `DEPT_HAS_EQUIVALENT` Claude ×3). Thứ tự ổn định (giữ lần đầu).
- **W8-ANL-05 Nhãn thẻ theo `Accept-Language` (Owner 01/12).** Khi **trả** thẻ (`GET …/decision-analysis`, hàng đợi, thẻ nhóm), dịch **chỉ** nhãn và câu mẫu cố định của BE (`analysis-sentences.policy.ts`: tiêu đề phát hiện, câu hỏi mẫu, nhãn mức) sang `vi`/`en` theo `Accept-Language` (`vi` mặc định). **Không** đổi lần gọi model (vẫn `locale: 'vi'`), **không** thêm cột/migration, **không** đổi dấu vân tay, **không** sinh thẻ riêng mỗi ngôn ngữ: ngôn ngữ chỉ ảnh hưởng bước **trình bày** ở response. Câu do model sinh (câu hỏi gợi ý) và trích dẫn từ lý do giữ nguyên chữ gốc. Gói A8 (nhỏ).

### 5.5. Đối chiếu khi duyệt (W8-XCK-01…04)

Nguồn: SPEC đợt 5 §6.2 (`W5A-1…11`), `requests/policy-cross-check/` (`policy-cross-check.policy.ts:34-49` `findMismatches`, `:21` `evaluateCrossChecks` loại `source.planId`, `cross-check-audit-event.mapper.ts` `crossCheckAuditEvent`, `recordedCrossChecks`), `requests/access-request/access-request.dto.ts:45-63` (`confirmations` tối đa 1).

1. **Ghi gói xung đột (W8-XCK-01):** audit `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN` và câu trả lời checklist ghi thêm, **theo từng người** (`lineEmployeeId`), danh sách `{ planId, planName }` các gói đang giữ gây xung đột (`heldPlanIds`/`heldPlanNames` đã có ở `CrossCheckSource`, hiện chỉ dùng cho thông điệp lệch, không ghi). Chỉ ghi id và tên gói — không tên tài khoản/nội dung riêng. Trường tùy chọn mới ở DTO/audit (đổi OpenAPI có chủ đích, AC-4).
2. **Gia hạn giữ đối chiếu (W8-XCK-02) — hành vi đã đúng, chỉ ghi nhận và test.** `evaluateCrossChecks` đã **loại gói đang gia hạn** khỏi "gói đang giữ cùng nhóm" (`id !== source.planId`, dòng 21), nên gia hạn không tự gây lệch; gói **khác** cùng nhóm vẫn tính (W5A-7). Gói A6a **không đổi hành vi**: viết test chứng minh (gia hạn gói A, người giữ gói B cùng nhóm ⟹ lệch; chỉ giữ A ⟹ qua) và kiểm mọi đường duyệt gia hạn (`renewal-request`, `renewal-apply`) đều gọi đối chiếu — nếu có đường bỏ qua ⟹ báo, không tự sửa.
3. **Xác nhận ngay lần đầu (W8-XCK-03) — hành vi đã đúng, chỉ ghi nhận và test.** `findMismatches` chỉ trả lệch **chưa** có xác nhận khớp `(Request, người, câu)`; xác nhận gửi **ngay lần đầu** được nhận và xác nhận **thừa/không khớp bị bỏ qua im lặng** — đó là lựa chọn của Owner. **Không** thêm 422 cho xác nhận thừa. A6a chỉ ghi vào tài liệu OpenAPI/README và viết test: khớp ⟹ 200 không 422; thiếu một lệch ⟹ 422 `POLICY.CROSS_CHECK_UNCONFIRMED`; xác nhận thừa ⟹ bỏ qua, quyết định vẫn thực hiện; `REJECT`/`RETURN` không cần xác nhận.
4. **Bản chụp đối soát F5 lúc xác nhận (W8-XCK-04, Owner 01/12 chọn lưu bản chụp):** thêm cột **`reconciliation_snapshot` (jsonb, nullable)** (+ `reconciliation_snapshot_at timestamptz` nullable) vào bảng hóa đơn mua của module `requests` (migration nhỏ, dải `20261216…`, `create-migration`; không backfill). Khi Finance **xác nhận** hóa đơn, trong **cùng giao dịch** ghi kết quả đối soát lúc đó (các hàng khớp/lệch, cờ). `GET /purchase-invoices/{id}/reconciliation` với hóa đơn `CONFIRMED`: có bản chụp ⟹ trả bản chụp, đánh nhãn `basis: 'AT_CONFIRMATION'`; **chưa có** (hóa đơn xác nhận trước đợt 8) ⟹ **tính lại như nay** kèm `basis: 'CURRENT'` (trường mới tùy chọn, đổi OpenAPI có chủ đích). Hóa đơn chưa xác nhận luôn `CURRENT`. Cơ chế ghi bản chụp giữa `requests` và `ai-assist` (đối soát tính ở `ai-assist/invoice-reconciliation`) theo ADR-0019, danh sách việc đầy đủ của A6b1: (i) khai báo hợp đồng listener có `DbTx` ở `requests/public/requests.extension-points.ts` (khuôn `InvoiceDiscrepancyReferralListeners`, dòng ~110); (ii) `*.listener.ts` ở `ai-assist` gắn vào hợp đồng đó; (iii) đăng ký ở `ai-assist.module.ts` (**A0 cũng sửa file này ⟹ A0 vào `int` trước, A6b1 sau**); (iv) bộ mã hóa `*.json.ts` cho cột jsonb mới (`jsonColumn` như `invocation-content.json.ts`); (v) cột + migration + gọi từ dịch vụ xác nhận. Cần cạnh module mới ⟹ dừng hỏi.

### 5.6. Thông điệp và việc nhỏ (W8-MSG-01…03)

- **W8-MSG-01 Thông điệp vi/en:** thêm bản `vi` và `en` vào `src/app/messages/*` (khuôn `w6-core.messages.ts`) cho: `AI.DISABLED`, `AI.NOT_FOUND`, `AI.NO_ASSIGNED_STEPS`, `AI.PROVIDER_UNAVAILABLE`, `AI.RATE_LIMITED`, `AI.SOURCE_STALE`; `DECISION_ANALYSIS.*`
  (`NOT_STEP_HOLDER`, `NOT_FOUND`, `EMPLOYEE_REQUIRED`; thành công `FOUND`, `LISTED`, …); `INVOICE_READING.*` (`DOCUMENT_NOT_FOUND`, `FILE_TOO_LARGE`, `NOT_FOUND`); `POLICY.*` còn thiếu (`ACKNOWLEDGEMENT_NOT_REQUIRED`, `DRAFT_NOT_FOUND`, `STEP_NOT_FOUND`, `STEP_SET_FIXED`, `SYSTEM_ITEM_UNKNOWN`, và khóa thành công `POLICY.FETCHED`, `LIST_FETCHED`, `STEP_FETCHED`, `VERSIONS_FETCHED`);
  `INTERNAL_SERVER_ERROR`; `AUTH.*` (8 mã lỗi: `CURRENT_PASSWORD_INVALID`, `INVALID_CREDENTIALS`, `INVITATION_INVALID`, `LOGIN_TEMPORARILY_BLOCKED`, `PASSWORD_POLICY_VIOLATION`, `PASSWORD_RESET_INVALID`, `SESSION_INVALID`, `UNAVAILABLE`; 6 khóa thành công).
  **Gate `user-messages` chỉ kiểm các operation nằm trong `USER_MESSAGE_SCOPE_OPERATIONS`** (`test/support/user-messages-scope.ts:29`): thêm bản dịch mà **không** thêm operation vào phạm vi thì gate vẫn xanh nhưng không chứng minh gì. **A7a phải thêm các operation tương ứng** (đọc hóa đơn, phân tích quyết định ×5, nội dung lần gọi AI, thư viện chính sách, `auth*`, `me*`) vào `WAVE6_USER_MESSAGE_OPERATIONS`/danh sách phạm vi và **giao file `user-messages-scope.ts` cho A7** (làn AB).
  Danh sách chính xác tính bằng script đếm manifest (cách của `pkg/m-msg.md`) ở đầu gói; `code` không đổi; thiếu `Accept-Language` ⟹ `vi`. Câu `vi` riêng từng chỗ ném (W6 FIX-R2) vẫn theo luật cũ.
- **W8-MSG-02 CORS:** `app.enableCors({ origin, exposedHeaders: ['Content-Disposition', 'Retry-After'] })` (`configure-application.ts:43`) để FE đọc tên tệp tải và `Retry-After` (W8-AI-04). Test HTTP: preflight/response có `Access-Control-Expose-Headers`.
- **W8-MSG-03 Thứ tự lô:** `SpendBatchRepo.heldBy` (`requests/spend/spend-batch.repo.ts:186`) thêm `orderBy: { position: 'asc' }` (cột `position` của `spend_batch_items`, đã dùng ở cùng file `:129`, `:162`) để các route duyệt/trả theo lô trả thứ tự xác định. Test cross-check-multi dùng thứ tự này; **không** đổi hành vi nào khác (D-43 đã sort ở phía test — giữ).

### 5.7. Tài liệu (W8-DOC)

- **W8-DOC-01:** viết lại `HUONG-DAN-CHAY-LOCAL-BE-WDP.md` (hiện trỏ `BE-WDP`, cổng 5433/27018/4000, Mongo, lệnh `local-infra`) thành hướng dẫn cho repo hiện tại (đề xuất `docs/guides/chay-local.md`, bản gốc xóa — QUESTIONS W8-Q-D1):
  Postgres + Redis + MinIO bằng `compose.yaml`, `.env` + `.env.seed.local`, migrate, build, bucket, `pnpm seed:reset`/`seed:local`, chạy API + worker, bật AI (`AI_PROVIDER_MODE`, công tắc, ghi chú "đổi mode không tự soạn lại thẻ đã có" — E2E #9), lỗi thường gặp. Cổng/lệnh lấy từ `compose.yaml`, `package.json` hiện tại; mọi lệnh được chạy thử bởi người viết gói (không suy diễn).
- **W8-DOC-02:** `create-local-bucket.mjs` hiện ở `D:/FPT/FALL2026/Code/local-infra/` (**ngoài repo**), `beDir = path.resolve(import.meta.dirname, '../BE-WDP')` cứng. Chuyển vào repo `scripts/dev/create-local-bucket.mjs`, suy gốc BE từ vị trí file (`../..`), đọc `.env` theo tham số; sửa tài liệu trỏ tới file mới; bản ngoài repo để Owner xóa tay. Mô tả trong `scripts/README.md`.

### 5.8. Seed (W8-SEED)

Bảng dữ liệu cụ thể để Owner/FE duyệt ở [SEED-TABLE.md](SEED-TABLE.md); phần này chỉ ghi **luật**.

1. **Quy mô:** 4 phòng nghiệp vụ (+ phòng khởi đầu `ADMIN` do lệnh cài đặt tạo, không tính), **19** người (kể cả Super Admin; phòng `ITO` cố ý **không có trưởng phòng** để có Request `WAITING_CONTROLLED`), **11** ứng dụng (10 SaaS quen thuộc + 1 phần mềm nội bộ cho luồng `K5`), 14 gói, giá mô phỏng hợp lý.
2. **Mọi trạng thái thật của Request, 2–3 bản ghi mỗi trạng thái đạt được (Owner 01/12).** Dùng đúng tên enum `AccessRequestState` (`prisma/models/requests.prisma`): `AWAITING_REQUESTER_REVISION` (kèm `replyNote` ở Request đã được gửi lại), `PENDING`, `WAITING_CONTROLLED`, `AWAITING_IT_ASSESSMENT`, `IT_REJECTED`, `AWAITING_SPEND_SUBMISSION`, `AWAITING_SPEND_DECISION`, `AWAITING_EXECUTION`, `EXECUTING`, `COMPLETED`, `REJECTED`, `WITHDRAWN`, `FAILED`, `AWAITING_IT_CLOSE`, `CANCELLED` (lý do `BENEFICIARY_LEFT`; `BENEFICIARY_TRANSFERRED` chỉ có sau job ngày `D0+1`).
   **`RESERVE_CONFIRMATION` và `BLOCKED` KHÔNG là trạng thái Request**: là kết quả kiểm ngân sách (`BudgetCheckOutcome`: `WITHIN_BASE|USES_RESERVE|BLOCKED`) và kết quả mục lô (`SpendBatchItemOutcome`: `AWAITING_RESERVE_CONFIRMATION`…); Request ở các ca đó vẫn `AWAITING_SPEND_SUBMISSION`. Test và SEED-TABLE đếm theo **trạng thái** và theo **kết quả phụ** riêng.
   **Bản nháp `DRAFT` tạo được qua API**: `POST /api/v1/access-requests/drafts` (`accessRequestDraftSave`; `request-draft.repo.ts:78-83` ghi hàng `access_requests` trạng thái `DRAFT`, không Cost Center, không giá/bước/cam kết; có `list`/`submit`/`delete`; hỗ trợ cả `kind: GROUP`). Seed **2 bản nháp đơn lẻ + 1 bản nháp nhóm**; bản nháp **không** tính vào giới hạn tuần (`request-limits.repo.ts` loại `DRAFT`) và không tính vào số Request đã gửi.
   **Đã bỏ, không seed:** `AWAITING_FINANCE_REVIEW`, `AWAITING_BUDGET` — `currentStateOf` (`access-request.policy.ts:33-35`, QĐ-97c) gộp về `AWAITING_SPEND_SUBMISSION`, không nơi nào ghi ⟹ SEED-TABLE §5, liệt kê là **ứng viên trạng thái ma** cho lượt dọn sau (Prompt 4+6); không SQL (W8-Q-S8b). `AWAITING_IT_CLOSE` và `CANCELLED` cần xác minh đường API ở S2/S3 (rút khi cấp thất bại; ghi nghỉ việc đang có Request mở); không dựng được ⟹ chuyển §5.
3. **Giới hạn Request mới theo tuần, không phải "3 Request đang mở".** `REQUEST_OPEN_NEW_LIMIT` = **10** Request cấp mới mỗi người trong **tuần lịch** (thứ Hai–Chủ nhật, múi giờ tổ chức), kể cả Request đã rút và bị từ chối (`parameter-definitions.policy.ts:114-122`; tối đa 20). Mọi Request seed gửi trong cùng tuần ⟹ mỗi người (kể cả dòng Request nhóm) **≤ 8** để còn 2 lượt cho demo; test spec fixture kiểm bằng cách đếm. Không có luật "3 đang mở" (README v4 ghi lỗi thời).
4. **Không trùng gói cùng người.** Một người không có hai Request mở (hoặc ghế đang giữ) cùng gói; Request nhóm không trùng ghế/Request mở của thành viên (spec fixture kiểm; SEED-TABLE §3.2).
5. **Reset một lệnh:** `pnpm seed:reset` = tạo DB mới + `migrate deploy` + `seed apply` (bọc `scripts/dev/seed-local.mjs`, giữ mọi chốt an toàn của `operational-commands.md`: `NODE_ENV=development`, loopback, không có API đang trả lời, `ENVIRONMENT=LOCAL_TEST`). "Luôn chạy": không hỏi tương tác khi có `--confirm-reset` suy từ `.env.seed.local` (W8-Q-S4), dọn tiến trình con, thoát mã rõ ràng, in lỗi đầu tiên và bước đã xong.
6. **Ngày:** mọi ngày là `D0 + k` theo **múi giờ tổ chức** (`Asia/Ho_Chi_Minh`) qua `demo-dates.ts`, không `new Date()` trần/UTC; seed chạy **ngày demo hoặc 1–2 ngày trước** (đã quyết). Mọi quyền, hợp đồng, thuê bao, hạn đang dùng kết thúc **≥ `max(30/12/2026, D0 + 45)`** (trạng thái "sắp hết hạn" ghi riêng ở SEED-TABLE §5, W8-Q-S6). Test spec: chạy fixture với `D0` giả hai giá trị và kiểm mọi ngày kết thúc.
7. **Ghi qua API công khai / repo sở hữu:** không SQL nghiệp vụ, không endpoint seed. Ngoại lệ đã có (Q-3 DELTA-W3-FINAL: mốc `seat_month_runs` qua repo sở hữu + audit `DEMO_DATASET.*`) giữ, ghi vào `operational-commands.md` nếu chưa có (kiểm ở S6).
8. **Idempotent, hai lượt, thời gian CI:** lần hai trong cùng ngày thoát mã 2; khóa nghiệp vụ tìm bản ghi (`mã nhân viên`, tên gói, thẻ `[W8-…]` ở lý do). **Mở rộng test có sẵn, không tạo file mới:** `test/integration/installation/seed-rerun.integration-spec.ts` (đã chạy `apply` rồi hai lượt `apply` lại ở dòng ~141–172, qua kết nối chậm 100 ms) và `seed.integration-spec.ts` được thêm phần **kiểm số bản ghi theo luồng/trạng thái** (SEED-TABLE §6) sau lượt đầu và sau lượt hai. **Thời gian:** mỗi lượt seed đầy đủ hiện ~7 phút trên máy local (fixture v4), `it` đầu của `seed-rerun` có trần 600000 ms; fixture v5 (50 Request + dữ liệu phụ) phải nằm trong trần đó ở RTT 100 ms — S5 đo thời gian lượt `apply` trên CI và nếu > 8 phút thì giảm bước chờ (ví dụ `ghost.decisions`) hoặc tách phần kiểm ra `it` riêng; job `integration` có `timeout-minutes: 70`, `integration-inband` 70 (`ci.yml`); không nới trần của job.
9. **AI trong seed:** chế độ `SIMULATED` (phân tích mô phỏng: lý do < 20 ký tự ⟹ "không nêu việc"; luật `TERM` và hậu kiểm tiêm lệnh chạy bằng code nên hiện được; câu trích mô phỏng lấy **60 ký tự đầu** của lý do ⟹ lý do tiêm lệnh của R06 để tín hiệu trong 60 ký tự đầu). Hóa đơn F4/F5 dùng PDF có **dấu hiệu mô phỏng** (W8-SEED-09, gói A3S): `OK` (đủ ô `VERIFIED`, ô `NEEDS_CHECK`, lệch với IT nhập), `UNAVAILABLE` (hóa đơn `FAILED`), `UNREADABLE` (`NOT_READABLE`). `POL-MF1` có phiên bản **đang áp** chứa `1.2-08` và `1.7-08` (bước kiểm tra, thêm qua API Super Admin nếu thiếu — bước `ai.policy` hiện có được giữ). Ca đối chiếu: seed trả lời checklist **trung thực** (người giữ gói cùng nhóm ⟹ trả lời "Không", không lệch); chỉ các ca có chủ ý trả lời "Có" kèm **xác nhận** mới có audit `CROSS_CHECK_OVERRIDDEN` (SEED-TABLE §3.4).
10. **Runbook seed lại server** (`docs/guides/seed.md`, mục "VPS"): thứ tự dump → reset → seed bằng `scripts/ops/seed.sh`, chốt `SEED_ALLOW_RESET`, kiểm sau seed (đăng nhập các vai, đếm theo SEED-TABLE §6), phục hồi từ dump; viết **sau** khi chạy thử local (không viết thứ chưa chạy).
11. **Cùng tồn tại v4/v5 (S0–S5):** mọi thay đổi ở `src/cli/seed/steps/*` và `demo-*` phải giữ `shared-demo-v4*.spec.ts` **xanh** cho tới khi S5 xóa v4; `seed-rerun.integration-spec.ts:72` đang cứng khóa khóa `seed:shared-demo-v4:apply` — S5 đổi sang v5 cùng lúc chuyển fixture (không đổi trước). Bước dùng chung cho cả hai fixture nhận dữ liệu qua tham số fixture, không sửa chỗ v4 phụ thuộc.
12. **Hệ quả cho test và nhánh AI-upgrade:** `test/flows/*` (nightly), `test/support/seed-demo-v4-states.ts` và các spec `seed*` (kể cả `_serial/seed-check-runtime`) chuyển sang v5 ở S5 rồi **xóa v4**; làn TA/TB **không** chạm các file này. Bảng ánh xạ v4→v5 (§3.1).

## 6. Nghiệm thu

| # | Tiêu chí | Cách kiểm |
|---|---|---|
| AC-1 | CI tay đầy đủ trên `int/redesign-w8`: `quality`, `http-contract`, `integration-inband`, `e2e-smoke` **xanh** | `gh workflow run ci.yml --ref int/redesign-w8` |
| AC-2 | Ba shard integration: đỏ còn lại ⊆ `FIX-TEST-w8.md` (≤ 15 dự kiến), **0 đỏ mới** so nền | §5.1.5 (`comm -13` rỗng; `comm -23` = số đã xanh) |
| AC-3 | Mọi mục §5.2–§5.6 có test: unit đỏ→xanh; http/integration trên CI | PROGRESS ghi test mỗi gói |
| AC-4 | `openapi-presentation` = **486** operation; `openapi.json` chỉ khác ở **các thay đổi có chủ đích**: mô tả/header/`messageText`; trường tùy chọn của đối chiếu (W8-XCK-01) và `basis` của đối soát (W8-XCK-04); kiểu nội dung lưu của `GET /ai/invocations/{id}/content` (W8-AI-04(3)); không route/`operationId` nào đổi | `pnpm openapi:export`, `git diff openapi.json` (đọc từng khác biệt, mỗi cái có dòng trong `pkg/`); không `QĐ-`, `FR-`… trong OpenAPI |
| AC-5 | `pnpm test:gates` xanh (`user-messages` **với phạm vi đã mở rộng**, `test-support-structure`, `test-size` 800 dòng/file, arch) | kiểm nhanh + CI |
| AC-6 | Seed: `seed-rerun`/`seed.integration-spec` mở rộng xanh trên CI (lượt 1 exit 0, lượt 2 exit 2, đếm theo SEED-TABLE §6 khớp); mọi ngày kết thúc ≥ `max(30/12/2026, D0 + 45)` với `D0` giả hai giá trị; mỗi người ≤ 8 Request trong tuần | `seed-rerun.integration-spec.ts`, `seed.integration-spec.ts`, `demo-dates.spec.ts`, spec fixture |
| AC-7 | `pnpm seed:reset` chạy sạch trên máy Owner (một lần chạy thật, báo cáo ghi) | Owner/Bảo chạy; ghi kết quả vào `PROGRESS-w8.md` |
| AC-8 | Hướng dẫn chạy local được **một người ngoài làm theo** từ máy sạch tới API chạy (ghi người thử + ngày) | thử tay |
| AC-9 | Không file nào vượt trần (500 dòng mã, 25 file/thư mục, 2 cấp thư mục); không `eslint-suppressions.json` mới | `pnpm lint`, `arch:check` |
| AC-10 | Không test bị `.skip`; số `it`/`test` trước–sau mỗi file chỉ giảm theo danh sách Owner **đã duyệt** | PROGRESS + review |
| AC-11 | Review độc lập (Opus, ngữ cảnh mới) trên diff `dev...int/redesign-w8` theo SPEC; finding vào `REVIEW.md` | quy trình bước 5 |
| AC-12 | Migration `20261216…` không drift (`prisma migrate diff` rỗng ở job `quality`), chạy được trên DB rỗng và trên DB có hóa đơn `CONFIRMED` cũ (cột `NULL`) | CI `quality`; `pkg/a6b.md` |
| AC-13 | v4 đã xóa; `test/flows` chạy tay trên nhánh (`nightly.yml`) xanh với v5 hoặc có danh sách flow không dựng được do Owner quyết | `gh workflow run nightly.yml --ref feat/w8-seed` |

## 7. Sở hữu file (hai làn không sửa chung file)

Quy ước: ô "chỉ đọc" = được import/đọc, không sửa. Xung đột chủ ý ở cuối. Mỗi làn một nhánh từ `dev` mới nhất; merge vào `int/redesign-w8` (Owner). **File mới** trong thư mục của làn khác được phép nếu tên nằm trong cột của làn tạo (ví dụ spec đối chiếu của AB đặt ở `test/integration/requests/`); file có sẵn của thư mục đó vẫn thuộc làn chủ thư mục.

| Làn | Nhánh | Được sửa | Chỉ đọc |
|---|---|---|---|
| **TA** (test: harness gốc + licensing/personnel/devices) | `fix/w8-tests-a` | `test/support/seat-baseline-harness.ts` (**390/400 dòng**), `provisioning-harness.ts` (332), `devices-harness.ts`; helper mới ở **file mới** (`test/support/department-in-charge.ts`, `seat-ledger-calls.ts`…); `test/integration/{licensing,personnel,devices}/**`; spec tự kiểm helper `test/integration/licensing/harness-*.integration-spec.ts`; `PROGRESS-w8.md` mục T; `FIX-TEST-w8.md` | `src/**` (cấm sửa) |
| **TB** (test: harness phụ + thư mục còn lại) | `fix/w8-tests-b` | **`test/support/request-harness.ts` (399/400 dòng — mọi helper mới ở file mới)**, `test/support/{revocation,seat-revocation,return,dashboard}-harness.ts`, `ghost-seat-world.ts`, `seat-fixture.ts` (mới), `test/support/builders/**`, `legacy-*.ts`, `subscription-http-harness.ts`, `disposable-database.ts`; `test/integration/{requests,budgets,catalog,optimization,usage,organization,dashboards}/**` **trừ** `*cross-check*` (thuộc AB) và `ai-assist` (AA/AB); spec tự kiểm helper `test/integration/platform/harness-*.integration-spec.ts`; `pkg/tx.md` | `src/**` (cấm sửa) |
| **AA** (AI hạ tầng) | `feat/w8-ai-a` | `src/modules/ai-assist/{invocation,ai-service,invocation-content}/**` (`invocation-content` chỉ mô tả DTO), `invoice-reading/{invoice-reading-run,invoice-reading,invoice-reading-invocation}.service.ts` (**kể cả `invoiceLocale`**: A4 không sửa file này), `invoice-reading.{types,dto,errors,http-errors}.ts`, `decision-analysis-model/{analysis-run,analysis-work,analysis-invocation}*` (đổi tên `analysis-run.job.ts`), **`src/infrastructure/http/filters/http-exception.filter.ts`** (một làn duy nhất), **mới `src/core/simulated-invoice-marker.ts`**, `src/infrastructure/config/env-schema.ts`, `.env.example`, `docs/guides/runtime-details.md`, `src/modules/ai-assist/README.md`; test: `test/integration/ai-assist/{invoice-reading*,ai-job-queue*}`, `test/support/ai-analysis-harness.ts`; **ngoại lệ một dòng của A0** ở `test/support/{http-test-app,http-contract-app,role-separated-database}.ts`, `test/support/flows/flow-world.ts`, `test/config/{jest.base,integration-setup}.cjs` (đặt `AI_ANALYSIS_LOOP_ENABLED=0`) | `src/app/**` |
| **AB** (AI nghiệp vụ + thông điệp) | `feat/w8-ai-b` | `invoice-reading/invoice-span.policy*` + `invoice-month-names.policy*`, `decision-analysis/**`, `decision-analysis-model/analysis-{postcheck,context,readings,model-view}*`, `invoice-reconciliation/**`, `src/modules/requests/{policy-cross-check,access-request (DTO cross-check),renewal-request,renewal-apply,purchase-invoice (xác nhận + bản chụp),spend/spend-batch.repo.ts}/**` (chỉ phần SPEC nêu), `prisma/models` + `prisma/migrations/20261216…` (A6b), `src/app/messages/**`, `src/app/configure-application.ts`, **`test/support/user-messages-scope.ts`**; test: `test/integration/ai-assist/{decision-analysis*,invoice-reconciliation*}`, `test/integration/requests/*cross-check*` (cả file có sẵn), `test/integration/requests/spend-batch-held-order*`, `test/http/**/user-messages*` | `ai-assist/invocation/**`, `ai-assist/ai-service/**` |
| **SEED** | `feat/w8-seed` | `src/cli/seed/**` (kể cả `steps/pdf-builders.ts`), `scripts/dev/seed-local.mjs`, `scripts/ops/seed.sh` (nếu cần), `package.json` (chỉ script `seed:reset`), `docs/guides/seed.md`, `docs/rules/operational-commands.md` (mục seed), `test/integration/installation/seed*`, **`test/integration/_serial/seed-check-runtime.integration-spec.ts`**, `test/flows/**`, `test/support/flows/**` (trừ dòng của A0 ở `flow-world.ts`), `test/support/seed-demo-v4-states.ts` → `…-v5-states.ts` | `src/modules/**`, `src/core/simulated-invoice-marker.ts` (chỉ import) |
| **DOC** | `docs/w8-run-guide` | `HUONG-DAN-CHAY-LOCAL-BE-WDP.md` (xóa) → `docs/guides/chay-local.md`, `scripts/dev/create-local-bucket.mjs`, `scripts/README.md`, `README.md` (một dòng trỏ) | — |

**Xung đột chủ ý (điều phối xử lý khi gộp):** `openapi.json` + `docs/generated/*` (sinh lại bằng `pnpm openapi:export`, `arch:graph`, `arch:routes` — **không** gộp tay); `test/support/api-coverage-manifest*.ts` (chỉ thêm dòng); `package.json` (SEED chỉ thêm một script);
`docs/guides/seed.md` (chỉ SEED sửa); `PROGRESS-w8.md`/`FIX-TEST-w8.md` (mỗi làn một mục riêng, ghi `pkg/<gói>.md`); `test/config/**` và một dòng env ở `test/support/*` chỉ **A0** sửa (vào `int` đầu tiên); `analysis-context.policy.ts` (A5 duy nhất sau khi A2 không còn chạm: ngôn ngữ đã tách sang A8) và `analysis-sentences.policy.ts` (chỉ A8). Gói chạm file làn khác ⟹ **dừng, chuyển về làn đó** (quy trình code AI).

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
- **Hỏi trước:** migration **ngoài** `20261216…` (bản chụp F5) đã duyệt; sửa `HttpExceptionFilter`/chuỗi lỗi dùng chung ngoài việc ghi header đã nêu ở A3b; đổi contract OpenAPI ngoài trường tùy chọn đã nêu; thêm dependency; đổi `ci.yml`; đổi chốt an toàn lệnh seed; xóa bất kỳ test nào.
- **Không bao giờ:** sửa file làn khác; nới test/gate/matcher; `.skip`; `git stash` (dùng chung mọi worktree); SQL nghiệp vụ trong seed; mã nội bộ (`QĐ-`, `FR-`, `US-`, `W8-`) trong mô tả OpenAPI; commit secret/`.env`; push `dev`/`main`/`int/*`; nén lỗi thật thành "nợ test".

## 9. Rủi ro

| Rủi ro | Mức | Giảm thiểu |
|---|---|---|
| H1 chỉ giải quyết một phần 417 (nhiều 403 còn lại do vai/phạm vi khác QĐ-118) | Cao | T0 đo bằng CI, cập nhật bảng; H5 xử lý từng file; không cam kết số trước T0 |
| Đặt `it1` phụ trách phòng seed làm đổi test đang **xanh** (test mong đợi 403 mà dùng đúng `it1` ở phòng seed) | Cao | test "từ chối" dùng IT khác/phòng khác; `comm -13` rỗng trước khi gộp T0; SQL thô để không đụng giới hạn 4 phòng/IT |
| Vòng CI chậm (integration 3 shard 35–45 phút) làm gói sửa test và seed kéo dài | Cao | mỗi làn ≤ 3 vòng (SEED ≤ 4); đọc log theo nhóm thông điệp; **thời gian thực ≈ 19–20 giờ đồng hồ khi SEED do một người làm** (13,5 giờ code + 2–3 vòng CI + cổng cuối/review/gộp), **16–18 giờ chỉ khi S2 ‖ S3 do hai người** (PLAN §1) |
| Fixture seed mới phá `test/flows` (nightly), spec seed và harness của nhánh AI-upgrade | Cao | S5 chuyển cả hai; bảng ánh xạ v4→v5; giữ email v4 cho người trùng (§3.1) |
| Lượt seed v5 vượt trần `it` 600000 ms của `seed-rerun` (RTT 100 ms) | Trung bình | đo ở S5; giảm bước chờ hoặc tách `it`; không nới trần job |
| Giới hạn `REQUEST_OPEN_NEW_LIMIT` = 10/tuần chặn seed hoặc eval | Trung bình | seed ≤ 8/người (spec đếm); eval nâng tham số + tài khoản riêng (§3.1) |
| Cứng "không hết hạn trước 30/12" mâu thuẫn trạng thái "sắp hết hạn" | Trung bình | SEED-TABLE §5 liệt kê; Owner quyết (W8-Q-S6) |
| Ngắt mạch/không tiêu lượt tạo vòng lặp việc (dòng quay lại PENDING liên tục) | Trung bình | `not_before` + `expirePending` 15 phút + test mô phỏng 100 lần lỗi |
| `Retry-After` cần sửa `HttpExceptionFilter` dùng chung | Trung bình | giao một làn (AA/A3b), đổi nhỏ, test không thêm header cho lỗi khác |
| Migration bản chụp F5 và ghi trong giao dịch xác nhận chạm hai module | Trung bình | dải `20261216…`, cột nullable, không backfill; Hook/Listener theo ADR-0019; dừng hỏi nếu cần cạnh mới |
| Bỏ `TERM` khỏi `relationTasks` đổi dấu vân tay ⟹ mọi thẻ cũ soạn lại một lần | Thấp | A5 xếp sau cùng của AB; ghi trong mô tả PR |
| Đổi tên `analysis-run.service.ts` → `.job.ts` đụng DI/gate | Thấp | `arch:check`, `rules:check`, README cùng gói |
| Hậu kiểm tiêm lệnh bỏ lọt/diệt oan | Thấp | chỉ tín hiệu rõ + test phủ định (§5.4 ANL-02); đo lại bằng E2E AI-upgrade |
| Giá demo bị coi là báo giá thật | Thấp | ghi "giá mô phỏng" ở README fixture |
| Seed 31/12 rồi `--continue` sang năm mới bị từ chối | Thấp | ghi trong runbook; không dùng `--continue` qua năm |

## 10. Giả định và tự chốt

- **G-1** Mọi nhánh tách từ `dev` mới nhất (đã có #115, #117); `int/redesign-w8` Owner tạo.
- **G-2** `it1` phụ trách phòng seed trong test là hợp lệ vì test "từ chối" dùng tài khoản/phòng khác; ca ngoại lệ ghi ở `pkg/t0.md`.
- **G-3** Hai tên lặp trong nền (638 dòng/637 tên) coi là một test.
- **G-4** Ngưỡng ngắt mạch và các số còn lại ở QUESTIONS đã **mặc định theo khuyến nghị**; Owner đổi không ảnh hưởng cấu trúc gói.
- **G-5** `pnpm rules:check` quét `docs/reviews/**` (link tương đối phải tồn tại): tài liệu đợt này chỉ link tới file có thật.
- **G-6** Seed mô phỏng nhận dấu hiệu từ **nội dung PDF**; PDF thật của người dùng không bao giờ có dấu hiệu nên không bị ảnh hưởng; client `MODEL` không đọc dấu hiệu.
- **T-1** Không đặt tên mới cho mã lỗi; `Retry-After`/`Content-Disposition` là header.
- **T-2** `AI_ANALYSIS_LOOP_ENABLED` đọc qua `ConfigService` (đã dùng) nhưng **khai trong env-schema** để gate cấu hình biết.
- **T-3** Đơn vị thời lượng của `TERM`: tuần = 7 ngày, tháng = 30 ngày, quý = 3 tháng, năm = 12 tháng.
