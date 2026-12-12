# PLAN 1.2 — Đợt Đ1: số liệu khớp

> Theo [SPEC 1.2](SPEC.md). Một nhánh `feat/d1-so-lieu` từ `origin/dev`, một người code (Neon), làm **tuần tự** 7 task. Mỗi task: code ⟹ tự đọc
> diff theo SPEC ⟹ kiểm nhanh ⟹ commit ⟹ một dòng `PROGRESS.md`.

| Task | Phần SPEC | Việc | VD | Cỡ |
| --- | --- | --- | --- | --- |
| T1 | 4.5 | Trần kho mặc định 30 % | VD-42 → VD-44 | S |
| T2 | 4.3 (1–3) | Bỏ "Dùng lâu dài", mặc định số tháng, câu thông báo, chữ AI, mẫu BM-10 cột *Số tháng*, seed | VD-18 → VD-26, VD-26a | M |
| T3 | 4.3 (4) | Migration quyền/Request cũ không hạn | VD-27 → VD-30 | S–M |
| T4 | 4.1, 4.7 | Tiền trả về khi điều chuyển: phép tính chung, `moneyBack`, ảnh chụp, lịch sử; `grantStage` + `grantSummary` | VD-1 → VD-7, VD-45 → VD-46 | M |
| T5 | 4.2, 4.8 | Chuyển năm: chặn `BELOW_CARRIED_OVER`, `pendingCarriedOver`, route đối chiếu, chặn gửi/ký ban hành khi còn khoản chờ | VD-8 → VD-17, VD-47 → VD-50 | M |
| T6 | 4.4 | BM-10: đọc, kiểm, `form-check`, cột `form_lines` | VD-31 → VD-41 (gồm VD-39a → VD-39d) | M–L |
| T7 | 7, 8 | `openapi:export`, đột biến `MUT-1 → MUT-22`, `MUTATION.md`, CI đầy đủ + nightly | — | M |

## T1 — trần kho

- `src/modules/operating-parameters/parameter-definitions-budget.types.ts`: `SHARED_POOL_RESERVE_CAP_PERCENT.default` 25 ⟹ 30.
- Sửa test đang khóa số 25 (`parameter-definitions.policy.spec.ts`, `operating-parameters-http.integration-spec.ts`, test `cycle-reserve`/`reserveShareOf`
  nếu có). Thêm VD-42 → VD-44 (unit `reserveShareOf` + test service nếu đã có mẫu).

## T2 — thời hạn

- `src/core/term-limit.ts`: `termRuleOf` (`K2`, `K5` không còn `longTermAllowed`), `checkNoMonths` (`null` ⟹ `TERM_LONG_TERM_NOT_ALLOWED` cho mọi người,
  `undefined` ⟹ không lỗi), hàm `defaultTermMonths(start)`. Unit spec cạnh file.
- Mọi nơi gọi `checkTermMonths`/`termRuleOf` (liệt kê trong `PROGRESS.md`): Request cá nhân, Request nhóm, IT đánh giá, Request tiếp tục sử dụng —
  điền mặc định **trước** khi định giá/lưu, ngày bắt đầu theo SPEC C-4.
- `src/app/messages/requests-need.messages.ts` câu `TERM_LONG_TERM_NOT_ALLOWED` (vi/en, giữ `rawEnDefaults` cũ + thêm câu en mới nếu cơ chế yêu cầu).
- Mô tả `termMonthsSchema` (`access-request.dto.ts`) và các DTO dùng nó.
- `analysis-facts.service.ts:89`, `budget-proposal-template.policy.ts` (cột *Số tháng*), seed (`src/cli/seed/steps/request.steps.ts`, fixture có
  Request không tháng): mọi Request trả phí/nội bộ của seed có số tháng.

## T3 — migration

- `prisma/migrations/<timestamp>_term_no_long_term/migration.sql` theo SPEC 4.3(4); dùng múi giờ tổ chức như các migration ngày khác của repo; idempotent.
- Test tích hợp migration (mẫu: test migration có sẵn trong `test/integration/`) cho VD-27 → VD-29; VD-30 qua `YearStartCarriedOverService`.

## T4 — tiền trả về khi điều chuyển

- `requests/grant/seat-release.service.ts` (+ policy): tách phần tính; `previewReleaseForTransfer` công khai qua `RequestsApi`; `afterTransferEffective`
  dùng lại phần tính.
- `requests/cancellation/*`: `BeneficiaryGoneResult.released`.
- `personnel/transfer-grace/transfer-impact.{service,types}.ts`, `transfer-effects.service.ts`, `transfer-snapshot.json.ts`, `transfer.mapper.ts`,
  `transfer.dto.ts`, `impact-preview.dto.ts`: khối `moneyBack`, ảnh chụp `requestsReleased`, `null` cho ảnh chụp cũ, `null` cho IT Admin.
- Test tích hợp đầu-cuối VD-1 → VD-3 (mẫu: test MF-3 có sẵn `test/flows/mf3-transfer.flow-spec.ts`, `test/integration/personnel/*transfer*`).

## T5 — chuyển năm

- `budgets/version/version-{creation,baseline-creation,figures}.service.ts`: chặn `BUDGET.BELOW_CARRIED_OVER` (lỗi + `http-errors` + message vi/en).
- Điểm mở rộng: `budgets.extension-points.ts` + listener phía `requests` (`year-start-commitments/carried-over.listener.ts` hoặc tệp mới cạnh nó) cho
  `pendingCarryOf`; tái dùng điều kiện "đang chờ" của `spend/budget-check.repo.ts` (tách thành mảnh SQL dùng chung, không chép).
- Trường `pendingCarriedOver` ở `budget.dto.ts`, `cycle.dto.ts` và service dựng phản hồi.
- Route `GET /budget-cycles/{year}/carried-over` (controller budgets, dữ liệu qua điểm mở rộng — budgets không import requests); phạm vi `MANAGER`
  theo cơ chế phạm vi có sẵn của budgets.

## T6 — BM-10

- Hàm đọc `.xlsx` theo `BUDGET_PROPOSAL_TEMPLATE` (đặt trong `budgets/proposal/`, tái dùng thư viện đọc của `data-import`), policy kiểm thuần
  (unit, tệp `.xlsx` dựng trong test từ định nghĩa mẫu bằng chính bộ sinh mẫu của `policies/import-template`).
- `proposal.service.ts` (gửi, nộp lại), route `POST /budget-proposals/form-check`, migration cột `form_lines`, trả `formLines` ở GET/danh sách.
- 6 mã lỗi mới + message vi/en + ví dụ OpenAPI. Ghi chú cuối mẫu.

## T7 — khép gói

- `pnpm openapi:export`, xem `git diff --stat openapi.json` khớp các route/trường đổi.
- Chạy `MUT-1 → MUT-22` (SPEC 7) bằng unit spec cạnh file; bảng `MUTATION.md`.
- Push nhánh, `gh workflow run ci.yml --ref feat/d1-so-lieu`, nightly với SHA đủ 40 ký tự; ghi link + kết quả từng job vào `PROGRESS.md`.
