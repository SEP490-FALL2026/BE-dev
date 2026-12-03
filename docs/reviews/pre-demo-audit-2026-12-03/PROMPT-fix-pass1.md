# Prompt sửa — rà soát trước demo lượt 1 (pre-demo-fix-pass1)

> **Người làm: Owner (lane 3 — Claude Code Sonnet hoặc Codex).** Dán nguyên văn. Phiên bản: **pre-demo-fix-pass1 1.1** (đã qua 1 review Opus độc lập). Demo 07/12/2026 —
> xong trước **05/12 tối**.

Bạn sửa các lỗi của lượt 1 rà soát trước demo. Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, commit message.

## Đọc trước

1. Báo cáo: `docs/reviews/pre-demo-audit-2026-12-03/AUDIT-PASS1.md` trên nhánh `origin/docs/coordinator-2026-12-03c`
   (`git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin` rồi
   `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management show origin/docs/coordinator-2026-12-03c:docs/reviews/pre-demo-audit-2026-12-03/AUDIT-PASS1.md`).
   Mục §3 (phát hiện, file:line) và §4 (bảng seed).
2. Luật repo: `AGENTS.md`, `docs/rules/module-structure.md`, `docs/rules/operational-commands.md` (seed), `test/README.md`.
3. Skill: `superpowers:executing-plans`, `superpowers:test-driven-development`, `superpowers:systematic-debugging` khi đỏ lạ, `superpowers:verification-before-completion`; repo skill `be-quick-check`.

Worktree mới từ `origin/dev`: `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add -b fix/pre-demo-pass1 D:/FPT/FALL2026/Code/pre-demo-pass1 origin/dev`.

**Song song với các lane khác** (Neon đổi gói `feat/plan-switch`; 3 lane ngân sách `feat/budget-lite-*`; gói tool-vendor/MF-5 sau này): chỉ sửa file nêu dưới. Ngoại lệ có tên:
F2 sửa `src/modules/optimization/ghost-seat/ghost-seat-revocation.listener.ts` và repo ghost seat (vùng MF-5) — gói tool-vendor/MF-5 làm **sau** và rebase theo nhánh này. Seed chỉ
**thêm**, không đổi bản ghi hiện có trừ W9-INV-11/12 và thuê bao GitHub (thêm `originalPrice`). Ai merge sau thì rebase theo `dev`.

## LUẬT CỨNG

1. Không đổi nghiệp vụ ngoài mục dưới đây, dù thấy hay hơn ⟹ ghi `D-n "cần Owner"` vào `docs/reviews/pre-demo-audit-2026-12-03/DECISIONS-pass1.md`, giữ hành vi cũ.
2. Refactor: liệt kê mọi kiểm tra cũ (guard, đọc lại sau khóa, mã lỗi) trong commit message và giữ hết.
3. Unit spec cạnh file nó test; test lỗi assert `error.code`.
4. Không nới test/gate/manifest; không xóa test. Đỏ ⟹ lưu vá WIP, khôi phục file, không commit code đỏ; không `git stash` chéo worktree.
5. Tự đọc `git diff` và kiểm từng mục trước khi ghi `xong`.
6. Kiểm nhanh theo `be-quick-check` (typecheck, lint file đổi, `arch:check`, `rules:check`, `test:gates`, `openapi:export` không drift, jest file đụng tới), spec seed liên quan
   (`src/cli/seed/**.spec.ts`). Integration spec **viết** cho F2 nhưng **chạy trên CI**; local chỉ chạy unit spec. Không chạy `pnpm check`, `test:http`, integration/e2e đầy đủ local.
   Push nhánh mình; `gh workflow run ci.yml --ref fix/pre-demo-pass1`. Không PR, không push `dev`/`main`, không deploy.
7. Commit nhỏ, tiếng Anh, không attribution AI.
8. Chạy qua đêm: cần chọn ⟹ phương án an toàn nhất, ghi `DECISIONS-pass1.md` (quyết định, lý do, cách lùi), làm tiếp; chỉ dừng khi phải xóa test/code, đổi nghiệp vụ, push `dev`/`main`.

## Việc (theo thứ tự)

### F1 — PD1-01 hai hóa đơn seed báo lệch giả (Important, seed)

`src/cli/seed/fixture/shared-demo-v5/documents.ts:139-178`. Luật so khớp `purchase-invoice-match.policy.ts` (số lượng với số đã mua; đơn giá với **giá gốc** thuê bao nếu có) và
cờ vượt `isOverApprovedInvoice` (`purchase-invoice-charge.policy.ts`) — đúng thiết kế, **không sửa policy**.

- **W9-INV-11 (Zoom, VND):** thuê bao mua 6 (`seats.ts:20-21`) ⟹ `quantity` 6, `reading.quantity` '6', `amount` '2.400.000'; `nonDeductibleTaxAmount` '240000';
  `note` "Thuế GTGT 10%: 240.000 đ; Tổng cộng: 2.640.000 đ". Giá 400.000 giữ nguyên (net 2.400.000 bằng trần pool, không bị cờ vượt).
- **W9-INV-12 (GitHub, USD):** thuê bao GitHub hiện **không có** `originalPrice` (chỉ lệch `QUANTITY` 4 vs 8). **Giữ `unitPrice` 100000 VND**; thêm vào thuê bao GitHub trong
  `catalog.ts` trường `originalPrice: { amount: '3.75', currency: 'USD' }` (fixture đã hỗ trợ — `catalog.steps.ts:348`; API chỉ lưu, không quy đổi ⟹ ngân sách, seat-tháng, kho,
  ước tính chi phí không đổi). Hóa đơn: `quantity` 8; `exchange.unitPriceAmount` '3.75'; `netOriginalAmount` '30.00' (bỏ dòng proration); `reading` quantity '8', unitPrice '3.75',
  amount '30.00', `note` bỏ proration. (Net 8 × 3,75 × 26.350 = 790.500 đ ≤ trần pool 800.000 đ.) Cập nhật `demo-documents.steps.spec.ts:91`.
- **Test:** spec seed thuần (không DB) lấy số kỳ vọng **từ chính fixture** (số đang giữ + `freeAfterBaseline`, giá VND, `originalPrice`) — không hard-code 6/8 — rồi khẳng định
  `matchPurchaseInvoice(...).result === 'MATCHED'` **và** `isOverApprovedInvoice(...) === false` cho W9-INV-11/12.

### F2 — PD1-03 G2 không gắn tác vụ thu hồi mở từ hồ sơ nghỉ việc (Important, code, cỡ S, không migration)

`src/modules/optimization/ghost-seat/ghost-seat-revocation.listener.ts:41-43`: listener bỏ qua `moment = 'OPENED'` và chỉ tìm bản ghi theo `task.id` ⟹ G2 của người nghỉ (có trước khi
IT mở tác vụ từ hồ sơ nghỉ việc) không được gắn ⟹ hồ sơ đóng mà bảng ghost seat còn G2 `OPEN` tới lượt quét kỳ sau.

Sửa (chỉ **G2**, không G3/G4 — gắn G3/G4 sẽ bỏ qua quyết định của trưởng phòng):

- Ở `OPENED`: **bỏ qua** mọi khuyến nghị có `id` nằm trong `event.reasons[].referenceId` với `referenceKind === RECLAIM_REFERENCE_KIND` (đường MF-5 `BoardReclaimService.reclaim`
  tự gắn — tránh ghi trùng và mất `byInCharge`).
- Chuỗi seat: `listSeatsForRules({ employeeIds: [task.employeeId] })` lấy seat có `assignmentId === task.assignmentId` ⟹ `chainRootId`.
- Thêm repo `lockUnclosedG2OfChain` (`FOR UPDATE SKIP LOCKED`), điều kiện đúng như `alreadyRecommended` (`state === 'OPEN'`, `revocationTaskId === null`, nhóm G2); gọi
  `markReclaimDecided(...)` với người thực hiện của sự kiện (actor null ⟹ `SYSTEM`). Nhánh `AFTER_WORK`/`CLOSED_FAILED` hiện có giữ nguyên.
- Test: unit spec listener (local); integration spec (CI): người có G2 `OPEN` ⟹ ghi nghỉ việc ⟹ IT mở tác vụ từ hồ sơ ⟹ G2 gắn tác vụ ngay ⟹ hoàn tất ⟹ G2 đóng; board reclaim MF-5
  ra **đúng 1** audit `RECLAIM_OPENED` có `byInCharge`; tác vụ `CLOSED_FAILED` giữ hành vi hiện có.

### F3 — PD1-05 README seed

`src/cli/seed/fixture/shared-demo-v5/README.md`: §10 số hóa đơn `SUBMITTED` và mọi số đổi do F1/F4; mục **biến môi trường demo**: `SEED_DEMO_FINANCE_EMAIL`, `SEED_DEMO_IT_EMAIL`, và
`MAIL_ALLOWED_RECIPIENTS` phải chứa hai hộp thư này (OTP ký hóa đơn, lời mời DES4); ghi chú **chạy `seed:reset` sáng ngày demo** (ngày tương đối — PD1-02, liệt kê mốc trong
AUDIT-PASS1 §3); "`originalPrice` chỉ có sau `seed:reset`" (`--continue` không cập nhật thuê bao đã có); "hóa đơn Request VND trên `github-team` sẽ bị cờ `UNIT_PRICE`".

### F4 — Seed bổ sung (chỉ phần fixture đã hỗ trợ)

Chỉ **thêm**, ngày tương đối, qua bước seed/API hiện có:

- Phiếu lỗi SaaS: +3 (+1 `IN_PROGRESS`, +1 `RESOLVED`, +1 trùng).
- Thông báo BM-09: +1 `PENDING_VERIFICATION` (nghỉ việc). (Nếu thêm `RECORDED`: chọn người không có quyền, không thuộc kịch bản nào, loại `DEPARTMENT_TRANSFER_OUT`; không dùng
  `LONG_LEAVE`.)
- Phiếu lệch hóa đơn SBF-11a: +1 hóa đơn `CONFIRMED` lệch số lượng có chủ đích trên thuê bao **chưa có hóa đơn trong tháng** (vd. `google-workspace` quantity 11 vs 10 đã mua) ⟹ ký xong
  tự mở phiếu.
- **Không làm** (ghi D-n, để lượt 2): hồ sơ nghỉ việc đã đóng, điều chuyển đã hiệu lực/hủy, tác vụ thu hồi `IN_PROGRESS`/`CLOSED_FAILED` (fixture chưa có đường, đổi số ghế/G2/ngân
  sách); nghỉ dài đã ghi và hồ sơ bẫy TC-2 (gói tool-vendor/MF-5).
- **Số đếm:** cập nhật đúng các số đổi trong `EXPECTED_COUNTS` (`test/integration/installation/seed-rerun.integration-spec.ts`), `test/support/seed-demo-v5-states.ts` và
  `test/integration/_serial/seed-check-runtime.integration-spec.ts` nếu có; mỗi số ghi D-n kèm lý do; không đổi assert khác; số đo lấy từ CI.

Không làm: PD1-04 (đường ngoài kịch bản); PD1-02/PD1-06 là việc vận hành của Owner.

## Báo cáo (một lần) — ghi đè `D:/FPT/FALL2026/NOTE MD/logs-pre-demo.txt`

Theo từng mục F1…F4: xong/dở/chặn, hash, file chính, test mới (tên + chứng minh điều gì), lệnh kiểm + kết quả; link CI cuối + từng job; D-n mới; `git log --oneline origin/dev..HEAD`.
