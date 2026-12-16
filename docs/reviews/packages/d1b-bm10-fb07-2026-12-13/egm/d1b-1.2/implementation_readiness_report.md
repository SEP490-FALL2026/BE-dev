# Stage 9 — Implementation Readiness — Đợt 1b SPEC 1.2 (13/12/2026)

DetailedRange 185-240. Reviewer Sonnet: `egm-style`, `egm-implementation-readiness`, `egm-codebase-details`.

## egm-style — 0 Blocker, 5 Major, 4 Nit

- **F1 — điều kiện bắt đầu:** viết thành (a) chuỗi trong tin nhắn + (b) `git grep` ≥ 1 dòng; dòng log liệt kê lý do "thiếu (a)" / "thiếu (b)".
- **F2 — khối Skill:** tách danh sách: mọi task 3 skill; U5 theo `create-migration` trừ "SQL tay, không `db:migrate:dev`", gọi `prisma-migration-reviewer` sau khi viết; lệnh
  kiểm chỉ SPEC Đợt 1 §8, không `be-quick-check`.
- **F3 — luật 1:** thứ tự "không tự chọn ⟹ ghi `D-n` ⟹ bỏ qua riêng mục đó ⟹ làm tiếp; không xong được ⟹ dừng phiên".
- **F4 — lệnh nightly:** PLAN U8 thiếu `--ref`; "CI xanh hoặc §9" là "hoặc" ⟹ viết "CI xanh; đỏ ⟹ SPEC Đợt 1 §9 rồi mới sang U7".
- **F5 — bảng PLAN:** dùng "đến" cho khoảng, "⟹" cho trình tự; VD-39a..g thuộc task nào; tên nhánh `mut/d1b-MUT-6`; "Tổng MUT = 9".
- **Nit:** "không ghi vào `coord-1204`"; câu "Báo cáo" thiếu động từ, `<số D-n>` = tổng số; thư mục checkout BE; thuật ngữ gửi/ký ban hành thống nhất (đã khớp).

## egm-implementation-readiness — CHƯA SẴN SÀNG: 1 Blocker, 9 Major, 9 Nit

Khẳng định đúng: đường dẫn, `budgets/budget` 25 tệp, `budgets/version` 24 tệp (đếm lại), slot migration, `readPrefix`, `requireOpenCycle`, `BudgetAttachmentRepo.find`,
`HTTP_TOO_MANY_REQUESTS`, `BUDGET.CURRENCY_NOT_REPORTING`.

- **B1 — nối nộp/nộp lại chưa đặc tả:** `ProposalSender.send` kiểm mọi thứ trong một giao dịch (`proposal-sender.service.ts:61-98`: `requireHeadedCostCenter`, `costCenterInUse`,
  `yearIsOpen`, `requireOpenCycle` khóa `SHARE`); `resubmit` (`proposal.service.ts:55-77`) dùng `ownedUnlocked`/`ownedLocked`. Chưa nói hàm kiểm không khóa nào, chỗ điều phối,
  `ProposalSendInput` (`:23-31`) thêm trường `form` thế nào để tới `proposals.insert`; `proposal.service.ts`, `proposal-sender.service.ts` không có trong danh sách sửa.
- **M1** — thiếu tệp: `version-issuance.controller.ts:126` (dựng `{ versions }`), `budget-proposal-template.policy.spec.ts`, `docs/generated/routes.md` (`pnpm arch:routes`,
  `arch:docs:check`), `budgets/README.md`, registry `api-collection-registry-nested.ts` + `-events*.ts`, `src/cli/seed/steps/file-builders.ts`; thêm `pnpm format:check`.
- **M2** — hàm kiểm + kiểu trả về chưa đặt tên; `amountMinor` lấy ô tệp hay tính lại; `expected`/`actual` theo từng `kind`; VD-33 có truyền số đề nghị không.
- **M3** — `form-check`: `requestedAmount` là đối tượng `{ amount: string }` (`budget.dto.ts:28`), không phải chuỗi; hình `lines[]`; khi nào `formTotalMinor` null; tệp hỏng trả 200
  kèm `FILE_UNREADABLE` hay 422.
- **M4** — ánh xạ lỗi kho lưu trữ khi nộp (`ObjectTooLargeError`, NotFound — chỉ dò theo tên ở adapter `:157`, `ObjectStorageUnavailableError`).
- **M5** — API Đợt 1 cho khoản chờ chưa có tên ổn định; `VersionService` chưa inject `CarriedOverContributions`; hàm thuần sàn chưa đặt tên; `issue` đã `lockYears` trong
  cùng giao dịch (`version-issuance.service.ts:114`) — `warnings` đọc bằng `tx` hay không, nhánh `WRONG`.
- **M6** — bước gate `api-collection` không làm được: nêu đúng tệp registry, nội dung mục, quy tắc số `LD-n`.
- **M7** — U4 sửa ~25 tệp test gửi `formAttachmentId` trước khi U5 đổi DTO strict ⟹ không kiểm được giữa chừng; chữ ký helper `bm10-file.ts` (cần kho + số tiền;
  `import-template.service` là service Nest có DI); hai tệp cùng tên `budget-files.ts` (test/support và seed).
- **M8** — VD-31/VD-32 mức integration chưa gán task; VD-39d trải hai lớp; MUT CI cần SHA xanh có U7 ⟹ thêm Mốc CI 2 sau U7.
- **M9** — dời zip guard: giữ/bỏ export nào ở data-import, `Buffer` ⟹ `Uint8Array`, luật "giữ kỳ vọng test import" vs dời spec.
- **Nit:** số dòng registry lệch 3 (dùng tên); nội dung registry `budgetProposalFormCheck`; chữ vi đặt đâu (budgets chỉ có en); nhãn thật dài (`Đơn giá / seat / tháng (VND,
  chưa thuế)`, `Lý do cần`) — khớp nhãn đầy đủ đã chuẩn hóa; `superRefine` cho cả hai schema; kiểm thứ tự migration lúc bắt đầu; `PROGRESS.md` ở checkout của coder;
  MUT-6..8 có thể chạy máy qua spec hàm thuần; `format:check`, `test:discovery`; **seed "dòng cân" đã hợp lệ** (`withBalance`: seats 1, months 1, giá = phần thiếu) ⟹ không cần sửa
  trừ khi gây `LINE_MISMATCH`.

## egm-codebase-details — 1 Blocker, 11 Major, 7 Nit (checkout chưa có A2; không thấy tham chiếu tới bảng A2 đã xóa)

- **B1 — `proposal-form-check.service.ts` gãy `arch:check`:** `.dependency-cruiser.cjs:108-116` chỉ cho vào nhóm `form` qua `*-form.(service|policy|types).ts` ⟹ đổi thành
  `proposal-form.service.ts`; không import `proposal-form-reader.policy.ts` từ ngoài nhóm; đăng ký `budgets.module.ts`.
- **M1 — helper test không ghi được kho:** `uploadedProposalFile(sql, employeeId)` chỉ SQL (`test/support/budget-files.ts:11-27`, `size_bytes` 1000 cứng); `BudgetHarness` không
  ghi đè `OBJECT_STORAGE` ⟹ chữ ký mới nhận kho + số tiền, ghi `.xlsx` vào `FakeObjectStorage`, `size_bytes` = độ dài thật; ghi đè kho ở harness; dùng `ImportTemplateService.build`
  như `budget-proposal-template.policy.spec.ts:41-47`; VD-41b cần bộ đếm đọc ở fake.
- **M2 — test sẽ đỏ chưa liệt kê:** `budget-baseline-version.integration-spec.ts:113-136, 179-195` gửi phiên bản `belowCarriedOver` mong 200 ⟹ nay 409.
- **M3 — JSONB cần codec:** `docs/rules/database-business.md:31-51` bắt buộc `<tên>.json.ts` qua `nullableJsonColumn` (`json-column.ts:44`), gate cấm ép kiểu
  (`module-layout.gate-spec.ts:489-674`); mẫu `version-history-snapshot.json.ts`.
- **M4 — `formLines`:** (a) `proposalSchema` (`budget.dto.ts:163`) là phản hồi chung của nộp/nộp lại/rút/trả về ⟹ `formLines` lộ ở POST — tách schema chi tiết hay chấp nhận;
  (b) danh sách `ProposalRepo.page` đọc cả bản ghi ⟹ `docs/rules/api-contract.md:94-98` (luật 5, 6) bắt danh sách chỉ chọn trường tóm tắt ⟹ 2 cột hoặc biểu thức SQL — **hỏi Owner**.
- **M5 — gate `api-collection`:** tệp sự kiện chính đã chạm giới hạn ⟹ tệp mới `api-collection-registry-events-d1b.ts`; `finding` phải là `LD-<n>` có sẵn dạng, `item` là thư mục
  có thật (`api-collection-contract.gate-spec.ts:302-312, 383-388`); hằng số `PROPOSAL_FORM_LINES_MAX = 200` làm `bound` + `.max()`.
- **M6 — tệp sinh:** `openapi.json`, `docs/generated/routes.md` (`arch:docs:check` trong `pnpm check`).
- **M7 — tệp/chữ thiếu:** `budget-versions.controller.ts:203, 246, 254` (mô tả + ví dụ 409), `version-issuance.controller.ts:97`, `budget.dto.ts:26`, `proposal-sender.service.ts:22`,
  `budgets/README.md:90, 97-100, 144`, `budget-proposals.controller.ts:70-77` (ví dụ 422).
- **M8 — hàm kiểm "không khóa" hiện đều khóa/nhận `tx`:** `requireOpenCycle` (`proposal-sender.service.ts:52-59`, `lockByYear … 'SHARE'`), `requireHeadedCostCenter` ⟹ nêu biến thể
  không khóa (vd `CycleRepo.byYear` + `proposalWorkRefusal`).
- **M9 — chữ vi không có chỗ ở** (budgets không có tệp messages; `budget.errors.ts` chỉ en) — **hỏi Owner**; lỗi kho chưa ánh xạ (`ObjectStorageUnavailableError` ⟹ 503 qua
  `toUnavailableApiException`; NotFound/quá lớn ⟹ `FILE_UNREADABLE`).
- **M10 — seed "dòng cân" đúng sẵn** (`file-builders.ts:66-89`, tổng = số đề nghị `:136`) ⟹ không sửa; thêm `formAttachmentId` ở `budget.steps.ts:83-88` + stub spec `:288-289, 386`.
- **M11 — zip guard:** `Buffer` ⟹ `Buffer.from`; `openWorkbook` gồm kiểm chữ ký `PK\x03\x04` (`:164`) + bắt lỗi `load` (`:168-173`) cho VD-35; spec nào dời.
- **Nit:** số dòng registry lệch 3; `budgetVersionIssue` ở `openapi-example-route-codes-brv2.ts:80`; `budgets/version` 24 tệp ở checkout này; import lớp lỗi mới ở
  `budget.http-errors.ts:15-56`; chữ "is not parsed" (`budget-proposal-template.policy.spec.ts:12`, `.policy.ts:5`); `superRefine` cả hai schema + `budget.dto.spec.ts`; chỗ ở khóa
  bộ nhớ (mẫu `license-key.http-errors.ts:41`).
