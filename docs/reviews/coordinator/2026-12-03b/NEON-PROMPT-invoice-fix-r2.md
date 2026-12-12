# Prompt sửa lượt 2 — invoice-one-touch (sau review Opus lượt 2, 03/12)

> **Người làm: Owner (qua Neon).** Dán nguyên văn. Chạy qua đêm được. Phiên bản: SPEC/PLAN **2.4**, AI prompt **`inv-prompt-v3`** (không đổi phiên bản prompt AI ở lượt này).
> Prompt đã qua 1 review Opus độc lập (03/12) và đã áp các sửa của review đó.

Bạn sửa gói **invoice-one-touch** theo review lượt 2. Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, commit message.

## Đọc trước

1. Review lượt 2: `docs/reviews/coordinator/2026-12-03b/REVIEW-CODE-invoice-r2-opus.md` trên nhánh `origin/docs/coordinator-2026-12-03b`
   (`git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin` rồi
   `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management show origin/docs/coordinator-2026-12-03b:docs/reviews/coordinator/2026-12-03b/REVIEW-CODE-invoice-r2-opus.md`).
   Mục §3 có `file:line`, đường kích hoạt, đề xuất sửa cho R2-I1, R2-I2, R2-M1…M3.
2. Mọi luật của prompt gốc `docs/reviews/coordinator/2026-12-03/NEON-PROMPT-invoice-one-touch.md` và prompt lượt 1 `NEON-PROMPT-invoice-fix-r1.md` (cùng nhánh) — **giữ nguyên**.
3. Skill: `superpowers:receiving-code-review`, `superpowers:test-driven-development`, `superpowers:systematic-debugging` khi đỏ lạ, `superpowers:verification-before-completion`.

Nhánh BE `feat/invoice-one-touch` (worktree `D:/FPT/FALL2026/Code/be-invoice-one-touch`), AI `feat/inv-prompt-v3` (worktree `D:/FPT/FALL2026/Code/ai-invoice-one-touch`).

**Trước khi làm — dọn thay đổi chưa commit ở worktree BE** (4 file: `purchase-invoice-signing.service.spec.ts`, `purchase-invoice-verify-signing.service.ts`,
`test/integration/_serial/seed-check-runtime.integration-spec.ts`, `test/integration/installation/seed-rerun.integration-spec.ts`). Không phần nào đáng giữ
(`verify-signing.service.ts` chạy `Promise.all` song song trên cùng một `tx`; spec đổi sang `consumeChallenge` không tồn tại — repo chỉ có `markConsumed`).

```text
git -C D:/FPT/FALL2026/Code/be-invoice-one-touch diff --output=D:/FPT/FALL2026/Code/be-invoice-one-touch-wip-2026-12-03.patch
git -C D:/FPT/FALL2026/Code/be-invoice-one-touch restore -- <4 file trên>
git -C D:/FPT/FALL2026/Code/be-invoice-one-touch status --short   # phải rỗng
git -C D:/FPT/FALL2026/Code/be-invoice-one-touch pull --ff-only
```

Không áp lại vá; R2-M3 làm mới từ đầu. Repo AI: `.pytest_temp/` đang được track — `git add` từng file, **không** commit `.pytest_temp/`.

## LUẬT CỨNG

1. Không đổi nghiệp vụ ngoài SPEC 2.4 "Hành vi đúng", dù thấy hay hơn ⟹ ghi D-n "cần Owner", giữ hành vi cũ.
2. Refactor/gộp: liệt kê mọi kiểm tra (guard, đọc lại sau khóa, mã lỗi) của code cũ trong commit message và giữ hết.
3. Unit spec đặt cạnh file nó test; test lỗi assert `error.code`, không chỉ HTTP status.
4. Không nới test/gate/manifest để xanh; **không xóa test** đã có. Gói đỏ ⟹ lưu vá WIP, khôi phục file của gói đó, không commit code đỏ; không `git stash` chéo worktree.
5. Tự đọc `git diff` file nghiệp vụ và kiểm từng mục dưới đây trước khi ghi `xong`; không `xong` khi còn dở.
6. Kiểm nhanh BE theo skill `be-quick-check` (typecheck, lint, arch:check, rules:check, test:gates, openapi:export không drift, jest file đụng tới). Không chạy `pnpm check`,
   `test:http`, integration/e2e đầy đủ local. AI: chạy đủ `uv run pytest -q`, `uv run ruff check`, `uv run ruff format --check` (repo AI **không có CI GitHub**).
   Push nhánh mình; không PR, không push `dev`/`main`, không deploy.
7. Commit nhỏ, không attribution AI.

## Việc phải làm (theo thứ tự)

### Bắt buộc (Important)

- **R2-I1 worker tắt gọn khi đang bù ngày** (`src/worker/exchange-rate-sync.timer.ts:54-59`, `src/modules/finance/exchange-rate/exchange-rate-sync.service.ts:68-98`).
  Nguyên nhân: Nest 11 `callDestroyHook` (`nest-application-context.js:259-266`) hủy module **gốc trước**, nên `ExchangeRateSyncTimer.onModuleDestroy` (WorkerModule)
  `await this.active` trong khi `ExchangeRateSyncService.onModuleDestroy` (FinanceModule) chưa chạy ⟹ service còn ngủ 5 phút/ngày bù ⟹ quá `stop_grace_period: 40s`
  (`docker-compose.prod.yml:103`) ⟹ SIGKILL, hook đóng DB/Redis/BullMQ không chạy.
  Sửa: thêm `ExchangeRateSyncService.cancel()` (dùng chung logic với `onModuleDestroy`: đặt `destroyed`, xóa `pendingSleep`, resolve) và facade
  `FinanceApi.cancelExchangeRateSync()` gọi nó; timer (chỉ thấy `FinanceApi`) gọi hàm này **trước** `await this.active`. Vòng bù phải thoát sau khi hủy: không gọi `fetchFn` thêm,
  không ghi Audit `FETCH_FAILED`, không ném lỗi khiến timer lên lịch thử lại.
  Test (hai file):
  - `exchange-rate-sync.timer.spec.ts`: `active` treo tới khi cancel được gọi ⟹ `onModuleDestroy()` xong; assert cancel được gọi trước khi chờ.
  - `exchange-rate-sync.service.spec.ts` (đồng hồ giả, `withDeps({ fetchFn })`): service đang ngủ trong vòng bù ⟹ `cancel()` ⟹ `syncDailyAndBackfill` xong **không cần đẩy đồng hồ**,
    `fetchFn` không bị gọi thêm, không có Audit `FETCH_FAILED`.
- **R2-I2 PDF eval giữ dấu tiếng Việt** (AI `tests/pdf_factory.py`: `_to_latin1` `:12-18` bỏ dấu; font `Helvetica`/`WinAnsiEncoding` `:44`).
  Repo AI không có thư viện dựng PDF nhúng TTF (runtime: `pypdf`, `pypdfium2`, `pillow`; dev: `jsonschema`, `pytest`, `pytest-asyncio`, `ruff`).
  Sửa: viết tay trong `pdf_factory.py` font `Type0`/`CIDFontType2`, `/Identity-H`, `FontFile2`, `CIDToGIDMap` dựng từ bảng `cmap` format 4 của font (đọc bằng `struct`), và **bắt buộc
  có `/ToUnicode`** (pypdf rút chữ có dấu nhờ bảng này). Font TrueType có đủ dấu tiếng Việt **và glyph `₫`**, giấy phép cho phép phân phối (vd. DejaVu Sans / Noto Sans), đặt ở
  `tests/fixtures/fonts/` kèm file giấy phép. Dự phòng nếu viết tay không xong: `fpdf2` chỉ trong nhóm dev ⟹ ghi D-n.
  **Giữ byte cũ:** `make_pdf` còn dùng ở `test_invoice_app.py`, `test_pdf_isolation.py`, `test_invoice_ocr.py` và `write_fixtures` (sinh `tests/fixtures/invoices/*.pdf`) ⟹ chỉ dùng
  font Unicode khi dòng có ký tự ngoài latin-1 (hoặc hàm riêng cho `sample_pdf`); chạy `python -m tests.invoice_samples` không được làm đổi file PDF đã commit. Giữ `make_pdf_without_text`.
  Test:
  - Với **cả 17** mẫu EV: chữ rút bằng `pdf_text.extract_pdf_text(sample_pdf(s)).text` (chuẩn NFC) chứa mọi span của `expected.parsed`, lấy bằng `_spans` của `eval/eval_invoice_v3.py`.
  - Chạy `judge_invoice_v3` với `sourceText` = chữ rút được ⟹ `verifiedWrong == 0` và `outside == []`.
  - Không đổi `samples.json` (SHA-256 BE = AI = `6e71e52d02de51994413cbcafd00b5fa08a20ac7916803db7120e092569c9344`).

### Sửa nhỏ (Minor)

- **R2-M1 dòng không đạt điều kiện PLAN** (`invoice-layout.policy.ts:162`; spec `invoice-layout.policy.spec.ts`). Hiện bị xếp `USAGE` (lệch SPEC §3.7.2 — dòng không thỏa điều kiện số
  học xét tiếp như dòng hàng; SPEC không có loại cho dòng còn lại).
  **Mặc định (phương án A) trừ khi Owner ghi khác ở đầu prompt:** giữ loại `PLAN` nhưng không lấy số lượng/đơn giá khi không đạt điều kiện (để `missing`, không mang lý do `USAGE_LINES`).
  Assert trong spec: `'Tax'` về lại `PLAN` (như commit `aa7fba20b`, trước khi `fe40abba2` đổi thành `USAGE`); `'Zero qty line'`, `'Zero amount line'` (`:58-59`) cũng `PLAN`.
  Dòng PLAN không đạt vẫn đếm vào D1/D2 ⟹ đích SUBSCRIPTION ra `MIXED_LINES`, để trống ô (policy `:198-199`) — thêm test cho ca này và ca biên lai chỉ có tổng
  ("Canva Teams 300.000₫", `quantity` `NOT_FOUND`) ⟹ không ra `USAGE_LINES`. Nếu đáp án mẫu EV nào bị đổi ⟹ **dừng mục này**, ghi D-n, không sửa `samples.json`. Ghi D-11.
- **R2-M2 khôi phục 4 test đã xóa** trong `src/infrastructure/security/account-rate-limit.spec.ts` (bản `origin/dev`, các test ở dòng 20, 29, 38, 47), đặt cạnh 3 test M-4 mới.
  Giữ nguyên assert; chỉ sửa phần khởi tạo nếu constructor M-4 đã đổi.
- **R2-M3 bỏ nhánh chỉ để hợp mock**:
  - `purchase-invoice-signing.service.ts:42-48`: chuyển field injection `@Optional()` `CatalogApi`, `OrganizationReadApi` thành tham số constructor bắt buộc; bỏ `this.catalog ?` /
    `this.organizationReads ?` (`:103-104`); sửa mọi `new PurchaseInvoiceSigningService(` trong spec.
  - `purchase-invoice-verify-signing.service.ts:46,204-210`: bỏ `@Optional()` và các nhánh `typeof … === 'function'`; sửa mock cho đủ hàm.
  - Thêm `tx?: DbTx` cho `CatalogApi.getVendorName` (`catalog.api.ts:331`) và repo `nameOf` (theo mẫu `getPlanSummaries(ids, tx?)`); truyền `tx` ở `signing.service.ts:103` và
    `verify-signing.service.ts:204`; các lần đọc trong `tx` chạy **tuần tự** (không `Promise.all` trên một `tx`).
- **R2-N1 (nhỏ, làm nếu kịp):** OpenAPI `purchaseInvoiceConfirm` khai thân không bắt buộc; `by.role` dùng enum. Sau sửa chạy `pnpm openapi:export`, commit `openapi.json`.

Không làm ở lượt này: M-2 phần `targetExists` cho thuê bao không dòng (lý thuyết), M-7, R2-N2.

## Kiểm tra và CI

Kiểm nhanh từng việc như LUẬT CỨNG 6. Xong hết: `gh workflow run ci.yml --ref feat/invoice-one-touch` (BE) — mọi job xanh. Miễn trừ duy nhất: `seed-rerun.integration-spec.ts`
đỏ **đúng** lệch `EXCLUDED 20→22 / INACTIVE 5→3` (nợ test theo giờ đã biết; lệch khác là đỏ thật, phải sửa). AI: kết quả `pytest`/`ruff` đủ bộ local.
Không cần rebase lên `dev` ở lượt này (điều phối xử lý thứ tự migration khi mở PR).

## Chạy qua đêm

Cần chọn ⟹ phương án an toàn nhất theo SPEC 2.4, ghi `OVERNIGHT-DECISIONS-invoice.md` (D-11 trở đi: quyết định, lý do, cách lùi), làm tiếp. Chỉ dừng khi phải xóa test/code
chưa duyệt, đổi nghiệp vụ ngoài SPEC, push `dev`/`main`, phá dữ liệu.

## Báo cáo (một lần) — ghi đè `D:/FPT/FALL2026/NOTE MD/logs-invoice.txt`

Theo từng mã (dọn WIP, R2-I1, R2-I2, R2-M1…M3, R2-N1): xong/dở/chặn, hash, file chính, test mới (tên + chứng minh điều gì), lệnh kiểm + kết quả; link CI BE cuối + job;
kết quả `pytest`/`ruff` AI; SHA-256 `samples.json` (BE = AI); D-n mới; `git log --oneline origin/dev..HEAD` (BE) và `origin/main..HEAD` (AI).
