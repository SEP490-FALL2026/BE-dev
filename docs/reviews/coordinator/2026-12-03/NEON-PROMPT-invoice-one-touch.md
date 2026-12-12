# Prompt code — gói "Hóa đơn một chạm + Finance ký có cam kết (OTP email) + nhắc Finance" (invoice-one-touch, SPEC/PLAN 2.4)

> **Người làm: Owner (qua Neon)**

> Owner dán nguyên văn **Phần (a)** cho Neon ngay. Owner đã trả mọi câu hỏi (Q-1…Q-14, "Owner chốt lần 2" và "lần 4"). **Phần (b)** chỉ còn S1 (sau B6/B10/B12), CK-AI và nghiệm thu. PR #132 **đã merge** vào `dev`.

---

## Phần (a) — giao ngay

Bạn code gói **invoice-one-touch** cho đồ án SaaS-Sentry: BE (NestJS + Prisma + PostgreSQL) và AI service (FastAPI, Python). Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm,
lệnh, commit message.

### Đọc trước (đủ, theo thứ tự)

Tài liệu ở `D:/FPT/FALL2026/Code/specs-1203/docs/reviews/` (worktree tài liệu, **chưa có trên `origin/dev`** — đọc theo đường dẫn tuyệt đối).
Nếu máy không có worktree đó: tài liệu nằm trên nhánh `origin/docs/specs-2026-12-03` (**không** có trên `origin/dev`) — đọc bằng
`git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin` rồi
`git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add D:/FPT/FALL2026/Code/specs-read origin/docs/specs-2026-12-03` (chỉ đọc), hoặc từng file bằng
`git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management show origin/docs/specs-2026-12-03:docs/reviews/<đường dẫn>`.

Danh sách:

1. `coordinator/2026-12-03/DECISIONS.md` mục "Owner chốt 03/12 — gói hóa đơn một chạm" cùng các tiểu mục **lần 2, lần 3, lần 4** (lần sau thắng lần trước).
2. `packages/invoice-one-touch-2026-12-03/SPEC.md` **2.4** — đọc đủ; trọng tâm cho phần (a): §2 (giả định), §3.2 (AI), §3.3 (luật ô), §3.4 (đích), §3.6 (tỷ giá VCB), §3.7 (dạng hóa đơn), §4 (ký, OTP, thư, Audit), §5 (nhắc), §6 (migration), §10 (test), §15 (ranh giới).
3. `packages/invoice-one-touch-2026-12-03/PLAN.md` **2.4** — Global Constraints, Review Focus, task B1, B2, B3, B4, B5, B6, B7, B8, B9, B10, B11, B12, I1a, I1b (phần tài liệu), S2, AI1, AI2, AI3 (phần mẫu).
4. `packages/invoice-one-touch-2026-12-03/REVIEW-opus.md` (cả "Lượt 2"), `REVIEW-APPLIED.md`, `OPEN-QUESTIONS.md`.
5. Skill: `superpowers:executing-plans`, `superpowers:test-driven-development`, `agent-skills:incremental-implementation`, `superpowers:systematic-debugging` khi đỏ lạ,
   `superpowers:verification-before-completion`; migration theo `/create-migration`; kiểm nhanh theo skill `be-quick-check`; B8–B9 đọc thêm `agent-skills:security-and-hardening`.
   Đầu báo cáo liệt kê skill đã đọc/dùng.

### Nhánh và worktree

- **BE:** worktree **riêng**, không đụng working tree chính:
  `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin` rồi
  `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add D:/FPT/FALL2026/Code/be-invoice-one-touch -b feat/invoice-one-touch origin/dev`.
  Chép SPEC/PLAN/REVIEW vào `docs/reviews/packages/invoice-one-touch-2026-12-03` của worktree (commit `docs(invoice): spec and plan 2.4`) để người review đọc cùng nhánh.
  Bước 0 (PR #132 đã merge — không còn cổng chờ): `pnpm install --frozen-lockfile && pnpm typecheck` xanh; ghi sha gốc + `ls prisma/migrations | tail -3` vào `docs/reviews/packages/invoice-one-touch-2026-12-03/PROGRESS.md`.
  Migration cuối của `dev` mới hơn `20261221…` ⟹ đổi ngày migration, giữ hậu tố.
- **AI:** repo `D:/FPT/FALL2026/Code/AI-module-SEP`. **Cổng trước khi làm AI1–AI2:** `git fetch origin` rồi kiểm `origin/main` **còn `inv-prompt-v1`**
  (`git grep -n "PROMPT_VERSION" origin/main -- src/ai_service/prompts`) **và** nhánh `fix/ocr-deskew` đã gỡ thay đổi prompt (không còn `invoice_extraction_v2.py`, không còn
  `inv-prompt-v2` trên `origin/fix/ocr-deskew`). Chưa đủ ⟹ **không** làm AI1–AI2, ghi "chặn" trong báo cáo. Đủ ⟹ nhánh `feat/inv-prompt-v3` từ `origin/main` (nếu deskew đã merge) hoặc
  từ `origin/fix/ocr-deskew` (nếu chưa merge, ghi rõ gốc). `uv run pytest -q --basetemp=./.pytest_temp` xanh trước khi sửa.

### Việc phải làm (phần a)

Theo thứ tự PLAN, **chỉ** các task sau:

| Lane  | Task                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Ghi chú                                                                         |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| BE    | **B1** hợp đồng `inv-schema-v1\|v2`, giả lập v2, golden v2 ở **ba** thư mục (giống từng byte), gate đếm theo thư mục                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | tạo golden ở đây; AI1 chép nguyên tệp                                           |
| BE    | **B2** ô có lý do, giữ giá trị, số âm (cả nhánh VND `:154-155`), `taxTotal`, `taxLines`, hai kiểm thuế có dung sai                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |                                                                                 |
| BE    | **B3** đích khi đọc (`requestId?`, `licenseLotId?` — chỉ ràng hai khóa mới), gợi ý dòng                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |                                                                                 |
| BE    | **B7** migration ba bảng (mã OTP, bản ghi quyết định, bản ghi tỷ giá) + ma trận vai                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | bảng tỷ giá tạo luôn để không phải thêm migration sau; chưa dùng tới ở phần (a) |
| BE    | **B8** câu cam kết, mã OTP, route gửi mã (một giao dịch khóa hóa đơn), thư mã, helper `signPurchaseInvoice`, registry OpenAPI                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |                                                                                 |
| BE    | **B9** ký có body trong **một** giao dịch (giả mã SPEC §4.4), bản ghi bất biến, biên nhận, **chuyển 12 file test ký cũ cùng commit**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | không commit đỏ                                                                 |
| BE    | **B11** tham số `PURCHASE_INVOICE_CONFIRM_WORKING_DAYS` (nhóm `BUDGET`, Super Admin), luật hạn, `confirmDueOn`/`confirmOverdue` + lọc                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |                                                                                 |
| BE    | **B12** mã `PURCHASE_INVOICE_CONFIRM_OVERDUE` + quét theo giờ                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |                                                                                 |
| BE    | **I1a** lọc người nhận: `MAIL_ALLOWED_RECIPIENTS` **bắt buộc mỗi khi `SMTP_HOST` không phải máy cục bộ** (`localhost`/`127.0.0.1`/`::1`/`mailpit` so sau chuẩn hóa, **hoặc khi có `SMTP_USER`/`SMTP_PASSWORD`** — R4-M1; mọi `NODE_ENV` — R3-I3), chặn trước khi gửi; luật hủy `.example` là lớp chính (**giữ `@saoviet.example`**); Mailpit local (`compose.yaml` profile `mail`)                                                                                                                                                                                                                                                | **không** đụng VPS                                                              |
| BE    | **B4** loại dòng (so khớp từ nguyên vẹn, **giữ dấu** tiếng Việt) + dạng hóa đơn + bộ mẫu chung `test/fixtures/invoice-samples/` có **đáp án JSON** (EV-01…EV-17, EV-15…17 là mẫu dựng)                                                                                                                                                                                                                                                                                                                                                                                                                                            | test bắt buộc R2-C1                                                             |
| BE    | **B5** tỷ giá VCB: migration enum `VCB` (riêng), job **trong tiến trình** theo khuôn thật `nightly-maintenance.timer.ts` (không BullMQ) + **bù tối đa 10 ngày thiếu** lúc khởi động (≥ 5 phút/request), `boundedFetch` (`redirect: 'error'`, đọc luồng 64 KiB), parser JSON + XML dự phòng an toàn, trung vị ±20 %, route **chỉ đọc**, **chọn tỷ giá theo mọi nguồn + ghi `source`** (R3-I1), tham số **`FX_CARD_FEE_BP` `int 0..500`** (R3-I2), `convertToVnd` ; **R4-I2**: bù bỏ qua cuối tuần/ngày nghỉ, nguồn trả ngày sớm hơn ⟹ Audit `NOT_PUBLISHED` không hỏi lại, lượt 17:00 cũng bù; mốc 5 phút tính mọi lần gọi (R4-M5) | test **không** gọi VCB thật                                                     |
| BE    | **B6** `prefill` (luật ô, dạng hóa đơn, thuế **luôn không khấu trừ** — không đọc hồ sơ, quy đổi tỷ giá, kỳ chờ của đích)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | sau B4, B5; nhánh đã gồm PR #132                                                |
| BE    | **B10** khối `confirmation`/`returned`/`exchange` + `exchange` khi nộp (đối chiếu bảng, `netOriginal`, thứ tự kiểm SPEC §3.6(4)); thân `exchange.cardFeeBp` **`int 0..500`**, cột `card_fee_bp` (R4-M3)                                                                                                                                                                                                                                                                                                                                                                                                                           | sau B5, B9                                                                      |
| SEED  | **S2** xuất PDF mẫu từ bộ mẫu chung (`pnpm seed:invoice-samples`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | sau B4                                                                          |
| INFRA | **I1b** phần tài liệu: `docs/guides/containers.md` — VPS giữ **Resend**, `MAIL_ALLOWED_RECIPIENTS` bắt buộc, `EXCHANGE_RATE_SYNC_ENABLED`; **Owner** tự cấu hình `.env.app` và gửi thử                                                                                                                                                                                                                                                                                                                                                                                                                                            | sau I1a                                                                         |
| AI    | **AI1** `inv-schema-v2` (`taxLines`, số âm/ngoặc, `INVOICE_MAX_TOKENS = 1800`), golden v2 chép từ BE B1                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | sau cổng AI                                                                     |
| AI    | **AI2** `inv-prompt-v3` (`invoice_extraction_v3.py`) gộp G5/A3 + luật `unitPrice` null + `taxLines` + dòng âm, hai ví dụ                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | sau cổng AI                                                                     |
| AI    | **AI3** phần mẫu: chép bộ mẫu + đáp án từ BE B4 vào `tests/invoice_samples.py`, lệnh eval chấm theo đáp án                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | **Owner** chạy eval trên Modal; không deploy                                    |

**Không** làm ở phần (a): B13, S1, AI4, D1, D2. Không `modal deploy`.

### Cách làm

- **TDD:** mỗi task viết test đỏ (giá trị chính xác lấy từ SPEC §10 / PLAN), chạy thấy đỏ, rồi code, rồi xanh.
- **LUẬT CỨNG (guard rules):** (1) không đổi nghiệp vụ ngoài SPEC — lệch ⟹ ghi `D-n cần Owner` vào `OVERNIGHT-DECISIONS-invoice.md`, giữ hành vi cũ; (2) refactor giữ **mọi**
  kiểm tra cũ của luồng ký (khóa hàng, `NOT_SUBMITTED`, `SAME_PERSON`, `selfBeneficiary`, bản chụp F5, `settle`, `tell`) và liệt kê trong commit message của B9; (3) spec đặt cạnh
  file, test lỗi **assert `error.code`** (và `details`); không nới test/gate/manifest để xanh; không xóa test chưa duyệt.
- **Bảo mật OTP:** mã thô không vào DB/log/Audit/response (có test assert chuỗi); thư mã `actionTokenHash = null`; thứ tự khóa hóa đơn ⟹ mã ở cả gửi và ký.
- Khóa mới trong JSON bản đọc luôn **tùy chọn**; bản đọc cũ phải parse.
- Hợp đồng đổi (ký cần body) và chuyển test **cùng commit**; package hỏng ⟹ lưu patch WIP, khôi phục file của package đó, không commit đỏ.

### Kiểm tra

- Mỗi task BE: `pnpm typecheck` · `pnpm exec eslint <file đã đổi>` · `pnpm rules:check` · `pnpm arch:check` · `pnpm jest <spec unit liên quan>`; task có route ⟹
  `pnpm test:http -- <tên>`; task migration/gate ⟹ `pnpm test:gates`, `pnpm prisma:validate`, drift sạch theo `/create-migration`; đổi API ⟹ `pnpm openapi:export`.
- **Không chạy full suite local** (integration/e2e/flows). Integration chạy trên **CI GitHub**: `gh workflow run ci.yml --ref feat/invoice-one-touch` sau B3 (lượt 1), sau B9 (lượt 2),
  sau B12 + I1a (lượt 3), sau B5 + B10 + B4 (lượt 4, phải xanh mọi job).
- AI: `uv run pytest -q --basetemp=./.pytest_temp`, `ruff check`, `ruff format --check` mỗi task.
- I1a: kiểm tay Mailpit local nhận thư đặt lại mật khẩu khi chạy worker (ghi `PROGRESS.md`).
- Không in token/secret; không chép email/tên thật vào test/seed.

### Commit, push

- Commit **nhỏ** theo task, message tiếng Anh, **không** dòng attribution/co-author. Ví dụ: `feat(invoice): accept inv-schema-v2 with tax lines (inv B1)`,
  `feat(invoice): Finance signs with statement and emailed code in one transaction (inv B9)`, AI: `feat(invoice): tax lines in the invoice answer (inv AI1)`.
- Push `feat/invoice-one-touch` (BE) và `feat/inv-prompt-v3` (AI). **Không** mở PR, **không** merge/push `dev`/`main`, **không** deploy.
- SPEC im lặng ⟹ chọn phương án an toàn nhất theo SPEC, ghi `OVERNIGHT-DECISIONS-invoice.md`. Dừng và hỏi nếu phải xóa test/code chưa duyệt, đổi nghiệp vụ ngoài SPEC, hoặc phá dữ liệu.

### Báo cáo lại cho điều phối (Claude)

Theo **từng task** của phần (a): trạng thái (xong / dở / chặn + lý do), hash commit, file chính đã đổi, lệnh kiểm đã chạy + kết quả. Thêm:

- Kết quả cổng AI (sha `origin/main`, `origin/fix/ocr-deskew`, `PROMPT_VERSION` thấy được) và gốc nhánh AI đã chọn.
- Từng lượt CI (link run, số job xanh/đỏ, spec đỏ còn lại + nguyên nhân); test integration 10 lần sai song song và hai lần gửi mã song song: kết quả.
- Danh sách kiểm tra cũ của luồng ký đã giữ (B9).
- Nội dung `OVERNIGHT-DECISIONS-invoice.md`; `git log --oneline origin/dev..HEAD` (BE) và `origin/main..HEAD` (AI).

---

## Phần (b) — còn chờ

Dán khi điều phối xác nhận điều kiện. Cùng nhánh, cùng luật, cùng cách kiểm và báo cáo như phần (a).

| Task                                                                                                                                                                                                                                                    | Điều kiện mở                                                                                              | Ghi chú                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| **S1** seed v5b ký qua mã, tỷ giá `MANUAL` cho 10 ngày **trước hôm nay** (ghi trong tiến trình, không gọi mạng), `W9-INV-11/12`; mọi tài khoản giữ `@saoviet.example`, chỉ `NV-FIN1`/`NV-ITA2` đổi qua `SEED_DEMO_FINANCE_EMAIL` / `SEED_DEMO_IT_EMAIL` | B6, B10, B12 xong (không chờ I1b)                                                                         | không lùi `submitted_at`; seed thật hai lượt trên DB Docker tạm |
| **AI4** deploy AI v3                                                                                                                                                                                                                                    | **CK-AI:** B1 đã merge + deploy **và** báo cáo eval AI3 đạt ngưỡng SPEC §3.2.3 — chỉ Owner `modal deploy` | rollback: lùi AI về v1 trước khi lùi BE                         |
| **B13** CI đủ + review Opus + nghiệm thu                                                                                                                                                                                                                | mọi task trên xong                                                                                        | điều phối review                                                |
