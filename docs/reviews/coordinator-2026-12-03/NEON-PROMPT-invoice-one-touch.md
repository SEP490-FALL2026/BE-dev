# Prompt code — gói "Hóa đơn một chạm + Finance ký có cam kết (OTP email) + nhắc Finance" (invoice-one-touch, SPEC/PLAN 2.1)

> Owner dán nguyên văn **Phần (a)** cho Neon ngay. **Phần (b)** chỉ dán khi điều phối báo các điều kiện mở đã đủ (Owner trả Q-2 xác nhận, Q-10…Q-14; PR #132 merge).

---

## Phần (a) — giao ngay

Bạn code gói **invoice-one-touch** cho đồ án SaaS-Sentry: BE (NestJS + Prisma + PostgreSQL) và AI service (FastAPI, Python). Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm,
lệnh, commit message.

### Đọc trước (đủ, theo thứ tự)

Tài liệu ở `D:/FPT/FALL2026/Code/specs-1203/docs/reviews/` (worktree tài liệu, **chưa có trên `origin/dev`** — đọc theo đường dẫn tuyệt đối):

1. `coordinator-2026-12-03/DECISIONS.md` mục "Owner chốt 03/12 — gói hóa đơn một chạm".
2. `invoice-one-touch-2026-12-03/SPEC.md` **2.1** — đọc đủ; trọng tâm cho phần (a): §2 (giả định), §3.2 (AI), §3.3 (luật ô), §3.4 (đích), §4 (ký, OTP, thư, Audit), §5 (nhắc), §6 (migration), §10 (test), §15 (ranh giới).
3. `invoice-one-touch-2026-12-03/PLAN.md` **2.1** — Global Constraints, Review Focus, task B1, B2, B3, B7, B8, B9, B11, B12, I1a, AI1, AI2.
4. `invoice-one-touch-2026-12-03/REVIEW-opus.md` (cả "Lượt 2"), `REVIEW-APPLIED.md`, `OPEN-QUESTIONS.md`.
5. Skill: `superpowers:executing-plans`, `superpowers:test-driven-development`, `agent-skills:incremental-implementation`, `superpowers:systematic-debugging` khi đỏ lạ,
   `superpowers:verification-before-completion`; migration theo `/create-migration`; kiểm nhanh theo skill `be-quick-check`; B8–B9 đọc thêm `agent-skills:security-and-hardening`.
   Đầu báo cáo liệt kê skill đã đọc/dùng.

### Nhánh và worktree

- **BE:** worktree **riêng**, không đụng working tree chính:
  `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin` rồi
  `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add ../be-invoice-one-touch -b feat/invoice-one-touch origin/dev`.
  Chép SPEC/PLAN/REVIEW vào `docs/reviews/invoice-one-touch-2026-12-03/` của worktree (commit `docs(invoice): spec and plan 2.1`) để người review đọc cùng nhánh.
  Bước 0: `pnpm install --frozen-lockfile && pnpm typecheck` xanh; ghi sha gốc + `ls prisma/migrations | tail -3` vào `docs/reviews/invoice-one-touch-2026-12-03/PROGRESS.md`.
  Migration cuối của `dev` mới hơn `20261221…` ⟹ đổi ngày migration, giữ hậu tố.
- **AI:** repo `D:/FPT/FALL2026/Code/AI-module-SEP`. **Cổng trước khi làm AI1–AI2:** `git fetch origin` rồi kiểm `origin/main` **còn `inv-prompt-v1`**
  (`git grep -n "PROMPT_VERSION" origin/main -- src/ai_service/prompts`) **và** nhánh `fix/ocr-deskew` đã gỡ thay đổi prompt (không còn `invoice_extraction_v2.py`, không còn
  `inv-prompt-v2` trên `origin/fix/ocr-deskew`). Chưa đủ ⟹ **không** làm AI1–AI2, ghi "chặn" trong báo cáo. Đủ ⟹ nhánh `feat/inv-prompt-v3` từ `origin/main` (nếu deskew đã merge) hoặc
  từ `origin/fix/ocr-deskew` (nếu chưa merge, ghi rõ gốc). `uv run pytest -q --basetemp=./.pytest_temp` xanh trước khi sửa.

### Việc phải làm (phần a)

Theo thứ tự PLAN, **chỉ** các task sau:

| Lane | Task | Ghi chú |
| --- | --- | --- |
| BE | **B1** hợp đồng `inv-schema-v1\|v2`, giả lập v2, golden v2 ở **ba** thư mục (giống từng byte), gate đếm theo thư mục | tạo golden ở đây; AI1 chép nguyên tệp |
| BE | **B2** ô có lý do, giữ giá trị, số âm (cả nhánh VND `:154-155`), `taxTotal`, `taxLines`, hai kiểm thuế có dung sai | |
| BE | **B3** đích khi đọc (`requestId?`, `licenseLotId?` — chỉ ràng hai khóa mới), gợi ý dòng | |
| BE | **B7** migration ba bảng (mã OTP, bản ghi quyết định, bản ghi tỷ giá) + ma trận vai | bảng tỷ giá tạo luôn để không phải thêm migration sau; chưa dùng tới ở phần (a) |
| BE | **B8** câu cam kết, mã OTP, route gửi mã (một giao dịch khóa hóa đơn), thư mã, helper `signPurchaseInvoice`, registry OpenAPI | |
| BE | **B9** ký có body trong **một** giao dịch (giả mã SPEC §4.4), bản ghi bất biến, biên nhận, **chuyển 12 file test ký cũ cùng commit** | không commit đỏ |
| BE | **B11** tham số `PURCHASE_INVOICE_CONFIRM_WORKING_DAYS` (nhóm `BUDGET`, Super Admin), luật hạn, `confirmDueOn`/`confirmOverdue` + lọc | |
| BE | **B12** mã `PURCHASE_INVOICE_CONFIRM_OVERDUE` + quét theo giờ | |
| BE | **I1a** lọc người nhận (`MAIL_ALLOWED_RECIPIENTS` / `_DOMAINS`, production bắt buộc một trong hai) + Mailpit local (`compose.yaml` profile `mail`) | **không** đụng VPS |
| AI | **AI1** `inv-schema-v2` (`taxLines`, số âm/ngoặc, `INVOICE_MAX_TOKENS = 1800`), golden v2 chép từ BE B1 | sau cổng AI |
| AI | **AI2** `inv-prompt-v3` (`invoice_extraction_v3.py`) gộp G5/A3 + luật `unitPrice` null + `taxLines` + dòng âm, hai ví dụ | sau cổng AI |

**Không** làm ở phần (a): B4, B5, B6, B10, B13, S1, S2, I1b, AI3, AI4, D1, D2. Không `modal deploy`.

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
  sau B12 + I1a (lượt 3, phải xanh mọi job).
- AI: `uv run pytest -q --basetemp=./.pytest_temp`, `ruff check`, `ruff format --check` mỗi task.
- I1a: kiểm tay Mailpit local nhận thư đặt lại mật khẩu khi chạy worker (ghi `PROGRESS.md`).
- Không in token/secret; không chép email/tên thật vào test/seed.

### Commit, push

- Commit **nhỏ** theo task, message tiếng Anh, **không** dòng attribution/co-author. Ví dụ: `feat(invoice): accept inv-schema-v2 with tax lines (inv B1)`,
  `feat(invoice): Finance signs with statement and emailed code in one transaction (inv B9)`, AI: `feat(invoice): tax lines in the invoice answer (inv AI1)`.
- Push `feat/invoice-one-touch` (BE) và `feat/inv-prompt-v3` (AI). **Không** mở PR, **không** merge/push `dev`/`main`, **không** deploy.
- SPEC im lặng ⟹ chọn phương án an toàn nhất theo SPEC, ghi `OVERNIGHT-DECISIONS-invoice.md`. Dừng và hỏi nếu phải xóa test/code chưa duyệt, đổi nghiệp vụ ngoài SPEC, hoặc phá dữ liệu.

### Báo cáo lại cho điều phối (Claude)

Theo **từng task** (B1, B2, B3, B7, B8, B9, B11, B12, I1a, AI1, AI2): trạng thái (xong / dở / chặn + lý do), hash commit, file chính đã đổi, lệnh kiểm đã chạy + kết quả. Thêm:

- Kết quả cổng AI (sha `origin/main`, `origin/fix/ocr-deskew`, `PROMPT_VERSION` thấy được) và gốc nhánh AI đã chọn.
- Từng lượt CI (link run, số job xanh/đỏ, spec đỏ còn lại + nguyên nhân); test integration 10 lần sai song song và hai lần gửi mã song song: kết quả.
- Danh sách kiểm tra cũ của luồng ký đã giữ (B9).
- Nội dung `OVERNIGHT-DECISIONS-invoice.md`; `git log --oneline origin/dev..HEAD` (BE) và `origin/main..HEAD` (AI).

---

## Phần (b) — chờ Owner / điều kiện mở

Dán khi điều phối xác nhận **điều kiện mở** của từng task. Cùng nhánh, cùng luật, cùng cách kiểm và báo cáo như phần (a).

| Task | Điều kiện mở | Ghi chú |
| --- | --- | --- |
| **B4** loại dòng + dạng hóa đơn + bộ mẫu chung (`test/fixtures/invoice-samples/` có đáp án JSON) | Owner đọc SPEC 2.1 §3.7 (luật theo dạng) không phản đối; Q-11 không chặn (thiếu mẫu thật thì ghi "chưa phủ") | test bắt buộc R2-C1 (so khớp từ nguyên vẹn, giữ dấu) |
| **B5** tỷ giá: bật `exchange_rates`, route, quy đổi + phí thẻ | Owner **xác nhận Q-2** (diễn giải tự quy đổi theo bảng tỷ giá Finance nhập) + trả **Q-10**, **Q-14** | Q-14 = A ⟹ bỏ tham số `FX_CARD_FEE_PERCENT` |
| **B6** `prefill` | B4, B5 xong **và PR #132 (`fix/seed-v5-no-tax`) đã merge vào `dev`** ⟹ rebase `feat/invoice-one-touch` lên `origin/dev` trước | dùng hình `taxProfileOf` `MISSING` mới |
| **B10** khối `confirmation`/`returned`/`exchange` + `exchange` khi nộp (đối chiếu bảng, `netOriginal`, thứ tự kiểm) | B5, B9 xong; Q-14 đã trả | |
| **S2** xuất PDF mẫu EV từ bộ mẫu chung | B4 xong | |
| **I1b** SMTP thật trên VPS (tài liệu + **Owner** cấu hình `.env.app`, gửi thử) | Owner trả **Q-12** (provider), **Q-13** (hai hộp thư thật khác nhau, hộp Finance có 2FA) | Neon chỉ viết tài liệu; Owner làm trên VPS |
| **S1** seed v5b ký qua mã, tỷ giá, `W9-INV-11/12`, hai email demo (`SEED_DEMO_FINANCE_EMAIL`, `SEED_DEMO_IT_EMAIL`) | B6, B10, B12, I1b xong; Q-13 đã trả | **không** lùi `submitted_at`; seed thật hai lượt trên DB Docker tạm |
| **AI3** bộ eval EV-01…EV-14 (+ mẫu thật Q-11) + báo cáo | AI2 + B4 (đáp án JSON) xong; **Owner chạy eval trên Modal** | ngưỡng SPEC §3.2.3 |
| **AI4** deploy AI v3 | **CK-AI:** B1 đã merge + deploy **và** báo cáo AI3 đạt ngưỡng — chỉ Owner `modal deploy` | rollback: lùi AI về v1 trước khi lùi BE |
| **B13** CI đủ + review Opus + nghiệm thu | mọi task trên xong | điều phối làm review |
