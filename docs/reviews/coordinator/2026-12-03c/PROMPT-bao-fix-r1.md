# Prompt sửa lượt 1 — gói F-1 và gói bằng chứng IT có tệp (sau review Opus 03/12)

> **Người làm: Bảo** (tự code hoặc dán cho Neon/Codex). Phiên bản: **bao-fix-r1 1.1** (đã qua 1 review Opus). Hai nhánh, làm **tuần tự**: phần A (bằng chứng IT) trước vì cần
> merge sớm, rồi phần B (F-1). Demo 07/12/2026 — xong trước **04/12 tối**.

Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, commit message.

## Đọc trước

- Review: `docs/reviews/packages/it-evidence-file-2026-12-03/REVIEW-CODE-opus.md`, `docs/reviews/packages/f1-boundary-month-2026-12-03/REVIEW-CODE-opus.md` (trên `origin/dev` sau khi PR tài
  liệu merge; hoặc bản trên máy điều phối `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/<thư mục>/REVIEW-CODE-opus.md`).
- SPEC/PLAN từng gói và prompt gốc `docs/reviews/coordinator/2026-12-03/NEON-PROMPT-it-evidence-file.md`, `NEON-PROMPT-f1-boundary.md` — mọi luật giữ nguyên.
- Skill theo bước: nhận review `superpowers:receiving-code-review`; code `superpowers:executing-plans` + `superpowers:test-driven-development`; đỏ lạ
  `superpowers:systematic-debugging`; trước khi báo xong `superpowers:verification-before-completion`; repo skill `be-quick-check`.

## LUẬT CỨNG

1. Không đổi nghiệp vụ ngoài SPEC ⟹ ghi `D-n "cần Owner"` vào file DECISIONS/PROGRESS của gói, giữ hành vi cũ.
2. Refactor giữ mọi kiểm tra cũ (liệt kê trong commit message).
3. Test lỗi assert `error.code`; spec cạnh file.
4. Không nới test/gate/manifest, không xóa test, không `.skip`/`.only`. Đỏ ⟹ lưu vá WIP, không commit code đỏ; không `git stash` chéo worktree.
5. Tự đọc `git diff` và kiểm từng mục dưới đây trước khi ghi `xong`.
6. Kiểm nhanh theo `be-quick-check`; không chạy `pnpm check`, `test:http`, integration/e2e đầy đủ local. CI GitHub sau commit cuối: `gh workflow run ci.yml --ref <nhánh>`.
7. Commit nhỏ, tiếng Anh, **có phần mô tả** (lý do mỗi test cũ bị đổi), không attribution AI. Push nhánh mình; **không force push**; không PR, không push `dev`/`main`, không deploy.
8. Đồng bộ `dev` bằng **`git merge origin/dev`** (không rebase). File sinh (`openapi.json`, `docs/generated/*`): **không sửa tay** — xung đột thì lấy bản `dev` rồi chạy lại
   `pnpm openapi:export && pnpm arch:routes && pnpm arch:graph`; `openapi.json` tự gộp được vẫn phải xuất lại.

## Phần A — `feat/it-evidence-file-required` (làm trước)

1. **I-1 gộp `dev`:** `git fetch origin && git merge origin/dev`. Xung đột `docs/generated/routes.md`, `docs/generated/module-graph.md` theo luật 8;
   `test/http/platform/openapi-presentation.http-spec.ts` lấy bản `dev` rồi áp lại phần của gói. Số operation sau gộp **492** (base 486 + `dev` 2: `exchange-rates`,
   `confirmation-challenges` + gói 4 route `evidence-files`) — thêm dòng chú thích `// 492 …`.
2. **Test mới của `dev` gọi hoàn tất không tệp:** `test/integration/requests/step-sla-grant.integration-spec.ts:87-91` (`completeGrantTask` gửi `{ evidence: 'Done' }`, dùng ở
   `:180`, `:417`) ⟹ kèm tệp bằng chứng như các test của gói (`insertProvisioningEvidenceFor` / harness sẵn có). Grep mọi test khác trên `dev` mới gọi route bắt buộc tệp mà không kèm tệp.
3. **M-1:** thêm test HTTP/integration ca thiếu tệp ⟹ 422 `EVIDENCE_FILE_REQUIRED` (assert `error.code` + `details`) cho `deviceRetire`, `deviceConditionChange`
   (`devices-lifecycle.integration-spec.ts`); `deviceVoid` và mua ghế nhánh thường (`seat-purchases.http-spec.ts`) thêm ít nhất một test integration/HTTP ngoài unit.
4. **M-2 OpenAPI:** route chỉ bắt buộc tệp **theo điều kiện** (R1/R2, G1–G3, S1, B3 theo review) ⟹ truyền tham số `condition` của `evidenceDocumentIdsField`
   (`evidence-files.dto.ts:4`) để mô tả ghi rõ điều kiện; khôi phục phần mô tả bị cắt ở `subscriptionRenewalRecordOutcome` và các mô tả 422 review nêu; bỏ dòng trống thừa trong
   `examples` ở `revocation-tasks.controller.ts:50`.
5. **Seed phiếu lỗi SaaS:** nhánh `fix/pre-demo-pass1` (Codex) dùng `S06` `IN_PROGRESS`, `S07` `RESOLVED`, `S08` `DUPLICATE` (ENG1·Slack trùng S01) — `shared-demo-v5/service.ts:46-60`.
   Đổi phiếu `S06` của nhánh này thành **`S09`** với **nội dung khác S08** (vd. DES1·Figma trùng S02). Nhánh nào gộp sau giữ cả hai danh sách, đếm
   `{NEW 2, IN_PROGRESS 2, WAITING_PROVIDER 1, RESOLVED 2, DUPLICATE 2}` (cập nhật `service.ts`, README seed, `saas-issues.steps.spec.ts`, `EXPECTED_COUNTS` của `seed-rerun`).
6. CI xanh mọi job sau commit cuối (`seed-rerun` đỏ đúng lệch `EXCLUDED 20→22 / INACTIVE 5→3` là nợ đã biết). Chạy thêm nightly: flows đỏ 7 ca `mf4-budget`/`mf1-request-contract`
   phải khớp run đối chứng `47051386855` (không thêm ca đỏ mới).
7. **Chỉ liệt kê trong báo cáo (không sửa nhánh người khác):** sau khi nhánh này vào `dev`, `feat/plan-switch` cần `new ProvisioningHarness(24)` ở
   `plan-switch-provisioning.integration-spec.ts:6`; `fix/pre-demo-pass1` cần kèm tệp ở `ghost-seat-offboarding.integration-spec.ts:50,83,116`. Nhánh cũ
   `feat/provisioning-evidence-files` không còn dùng (điều phối đóng).

## Phần B — `fix/f1-boundary-month`

1. **I-1 thư mục `licensing/seat-history/`: GIỮ.** Gate `test/gates/module-layout.gate-spec.ts:26` (`MAX_FILES_PER_DIRECTORY = 25`, tính cả spec); `licensing/assignment/` trên `dev` đã 25
   file, thêm 2 spec cạnh repo thành 27 ⟹ phải chuyển. Ghi D-n kèm bằng chứng này vào `DECISIONS-CODER.md`; **không** làm file re-export. Trong báo cáo liệt kê 3 chỗ trên
   `feat/plan-switch` sẽ gãy khi gộp: `provisioning-holder.service.ts:18`, `provisioning-replacement.service.ts:6`, `revocation-open/live-successor.repo.spec.ts:2`
   (điều phối báo Neon).
2. **I-2 `grantedSeatsOf` áp cho `K1` — Owner chốt sửa trọn (phương án C, 03/12):** giữ F-3 cho cả `K1` (sửa chữ AC-9/§6.4 cho đúng) **và** sửa luôn lỗi chung "lượt 01/01
   giữ thừa 1 tháng `K1`": với seat `K1` **không có số năm sau đã lưu**, `priceSeatsByEnd`/`requestAmountOf` hiện đếm tháng cuốn **từ 01/01** tới ngày hết
   (`monthsBeginningIn({ start: 01/01, end })`) nên tháng cuốn đã tính ở năm cũ bị giữ lại. Đúng là: đếm các **tháng cuốn neo theo ngày bắt đầu tính tiền của seat** (ngày cấp/ngày
   R1 bắt đầu tính) mà **ngày bắt đầu của tháng cuốn rơi vào năm mới** và trước ngày hết. Ví dụ giá 600.000/tháng: (1) R1 cấp 16/11, 3 tháng (tháng cuốn 16/11, 16/12, 16/01) ⟹
   01/01 giữ **600.000**; (2) R1 cấp 16/10, 3 tháng, hết 15/01 (tháng cuốn 16/10, 16/11, 16/12) ⟹ 01/01 giữ **0**; (3) `K1` không gia hạn, cấp 20/12 không ngày hết ⟹ đếm tháng
   cuốn bắt đầu từ 20/01 trong năm mới như luật hiện hành của `K1` không thời hạn (kiểm lại với `QĐ-104a`/`QĐ-111ak`, không đổi số của ca này nếu luật đã đúng).
   Dùng hàm tháng cuốn sẵn có trong `src/core/term-limit.ts` (thêm tham số neo nếu cần), áp **chung** cho seat `K1` tiếp tục và không tiếp tục; `K2` giữ nguyên.
   Test: unit cho 3 ca trên + ca R2 Request tiếp tục áp `EXTEND` tháng 12 với R1 có lưu số năm sau ⟹ 01/01 giữ R1 tới `previousExpectedEndDate`; integration 1 ca lượt 01/01 thật.
   Test cũ đổi số vì sửa lỗi này: ghi từng test + lý do trong `PROGRESS.md`. Nếu dữ liệu seat **không có** ngày neo tháng cuốn (cần thêm cột/migration) ⟹ **dừng mục này**, ghi
   D-n, làm phương án A (giữ code, sửa chữ AC-9, 1 unit test) và báo điều phối.
3. **AC-5:** thêm integration kiểm audit `NO_CURRENT_YEAR_COMMITMENT` và chi phí đang chạy năm hiện hành trong suite F-1.
4. **AC-6:** thêm ca §6.3 (quyền cũ hết 01/04 ⟹ lượt 01/01 tính tới tháng 4).
5. **M-1/M-2:** sửa `PROGRESS.md` (tên file test đúng; AC-5 ghi đúng sau khi thêm test) và ghi **danh sách test cũ bị đổi + lý do** (thay cho phần mô tả commit còn thiếu, dùng làm
   mô tả PR). **M-4 (nếu kịp):** integration cho Request tiếp tục của Request tiếp tục (S8).
6. `git merge origin/dev`; `docs/generated/module-graph.md` theo luật 8. CI xanh mọi job sau commit cuối.

## Báo cáo (một lần) — ghi đè `D:/FPT/FALL2026/NOTE MD/logs-bao-fix-r1.txt`

Theo từng mục A1…A7, B1…B6: xong/dở/chặn, hash, file chính, test mới (tên + chứng minh gì), lệnh kiểm + kết quả; link CI cuối mỗi nhánh + từng job (và nightly của A); D-n mới;
`git log --oneline origin/dev..HEAD` mỗi nhánh.
