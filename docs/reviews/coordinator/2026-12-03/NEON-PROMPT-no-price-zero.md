# Prompt cho Neon — chưa có giá / phần mềm nội bộ trả 0 + cờ (nhánh mới từ `dev`, PR #132 đã merge)

> **Người làm: Owner (qua Neon)**

> Owner dán nguyên văn phần dưới vào Neon. Bản đã sửa theo review Opus 03/12 (7 câu thay) + Owner chốt hai cờ riêng.

---

Repo BE NestJS/Prisma đồ án SaaS-Sentry. Trả lời tiếng Việt; tên file/hàm/commit giữ tiếng Anh.

## Quyết định Owner 03/12

PR #132 (`fix/seed-v5-no-tax`) đã đổi "nhà cung cấp chưa có hồ sơ thuế" ⟹ thuế 0 + `NO_PROFILE`. Còn chỗ `null`: khi request **chưa có giá** (`pricing.status = MISSING`) hoặc là **phần mềm nội bộ** (`pricing.status = NOT_APPLICABLE`), khối `costEstimate` (preview, assessment) / `cost` (spend approval, chỉ field dùng `costEstimateSchema`) trả `null`; khi thuê bao chưa có `unitPrice`, `taxEstimate` trả `null`.
**Owner chọn: trả khối với mọi số = 0 + HAI cờ riêng** để FE chỉ đọc một cờ: `basis/label = NO_PRICE` (chưa có giá ⟹ FE hiện "Chưa có giá") và `basis/label = NOT_APPLICABLE` (nội bộ ⟹ "Phần mềm nội bộ, không phát sinh chi phí"). FE không bao giờ hiện "0 ₫" như một giá.

## Làm việc ở đâu

PR #132 (`fix/seed-v5-no-tax`) **đã merge vào `dev`** (02/12). Tạo nhánh mới: `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin` rồi `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add -b fix/no-price-zero D:/FPT/FALL2026/Code/no-price-zero origin/dev` (không đụng working tree chính BE). Đọc `docs/reviews/packages/no-tax-zero-2026-12-03/CHANGES.md` và `REVIEW-opus.md` (đã có trên `dev`). Gỡ worktree cũ `D:/FPT/FALL2026/Code/seed-notax` nếu sạch (`git worktree remove`).

## Việc

1. Phạm vi CHỈ là: `costEstimateSchema` (preview `costEstimate`, assessment `costEstimate`, spend approval `cost`) và `taxEstimate` của thuê bao — **12 operation**. Nguồn null: `src/modules/requests/request-view/pricing-view.service.ts:185` (6 operation request) và `src/modules/catalog/subscription/subscription-view.service.ts:284-302` (6 operation thuê bao). KHÔNG đổi: `pricing`/`PricingRecord` (AI fact `BUDGET_AFTER` và `spendSubmissionOf` đọc nó), `cost`/`termCost` dùng `costViewSchema` (chi phí theo năm, vẫn null khi chưa có giá), `vendorTaxEstimate` (luôn có giá), `TaxEstimateResult` của finance (finance không nhận giá null). Cờ chỉ nằm ở tầng view; không gọi `finance.estimateTax` khi không có giá.
2. Đổi: khối luôn có mặt; `basis` và `label` thêm `NO_PRICE` và `NOT_APPLICABLE` (khác `NO_PROFILE`); `group`/`taxGroup` = null. Tiền ở `costEstimate`/`cost`: `{ amount: "0", currency: "VND" }` (hằng `DONG`) cho `preTax`, `tax`, `deductibleTax`, `nonDeductibleTax`, `estimatedCost`, `totalPayable`. Ở `taxEstimate` thuê bao: các chuỗi `"0"`. Thứ tự: `NOT_APPLICABLE` (nội bộ) ⟹ `NO_PRICE` (chưa có giá, thắng `NO_PROFILE`); có giá mà không có `vendorId` (chưa có đường tạo, phòng hờ) ⟹ `NO_PROFILE` với `preTax` = giá thật. Với thuê bao, nhánh `NO_PRICE` KHÔNG ghi đè `taxProfile.group`: giữ nhóm đã khai (`groups.get(vendorId)`).
   - Ca biên (Owner chốt): thuê bao `unitPrice` null nhưng các dòng đã có giá (`hasPricedLine`, `subscription-view.service.ts:272-281`) ⟹ trả `NO_PRICE` như ca chưa có giá; mô tả OpenAPI ghi "giá nằm ở `lines[]`; FE xem `missing` để biết có thật sự thiếu giá không". Không tự ước tính theo tổng dòng.
3. Không đổi kiểm ngân sách, cam kết, KPI, hóa đơn: số 0 chỉ hiển thị. Grep đã xác nhận: chỉ 3 service view gọi `estimateTax`; AI `BUDGET_AFTER` đọc `amountMinor` từ DB; `ACCESS_REQUEST.NOT_PRICEABLE` không dựa vào khối này. Nếu grep của bạn ra nơi khác thì dừng và báo.
4. TDD. Sửa đúng các test sau và chỉ các test này: unit `pricing-view.service.spec.ts` (ca null cả khối ⟹ 2 ca: `MISSING` ⟹ `NO_PRICE`, `NOT_APPLICABLE` ⟹ `NOT_APPLICABLE`, mỗi ca số 0, và assert `estimateTax` không được gọi), `spend-approval.mapper.spec.ts:164,202`; http `subscription-lines.http-spec.ts:109`, `subscription-workspace.http-spec.ts:110`; integration `subscription-tax-and-access-http.integration-spec.ts:107`, `access-request-preview.integration-spec.ts:130,373`. KHÔNG đổi các `cost: null` của `costViewSchema` (`access-request.mapper.spec.ts:48`, `access-request-get.http-spec.ts:47,98`, `group-line-closure.http-spec.ts:23`, `one-step-resubmission.http-spec.ts:50`). Thêm 1 unit: thuê bao `NO_PRICE` mà vendor có hồ sơ ⟹ `taxProfile.group` vẫn là nhóm đã khai.
5. OpenAPI: bỏ `nullable` của khối (12 operation), mô tả từng giá trị `basis`; `pnpm openapi:export`, commit `openapi.json`. Cập nhật `CHANGES.md` (mục cho FE).
6. Kiểm nhanh: typecheck, eslint theo file, `rules:check`, `arch:check`, `test:gates`, jest các spec liên quan. Không full suite local.
7. Commit nhỏ tiếng Anh, không attribution; push nhánh `fix/no-price-zero`. Không mở PR (điều phối mở sau review), không merge.

## Báo cáo cho điều phối (Claude)

Hash, operation đổi, test đổi, kết quả kiểm, kết quả kiểm. Kèm danh sách chỗ FE/Mobile đang dựa vào `null` (để ghi vào mô tả API):

- FE-web: `live-request-preview.tsx:27`, `manager-personal-request.tsx:222`, `spend-request-facts.tsx:55,273`, `assessment-financials.tsx:51`, `catalog-subscription-detail.tsx:118`
- Mobile: `request-preview.tsx:137` (còn so `ESTIMATE_NO_PROFILE`, đã cũ từ PR #132)

Danh sách này chỉ để điều phối ghi vào **mô tả API cho FE** (FE/Mobile tự sửa theo mô tả API; PR #132 không chờ FE).
