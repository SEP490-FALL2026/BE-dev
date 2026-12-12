# Prompt sửa lượt 1 — invoice-one-touch (sau review Opus 03/12) + test nhỏ NO_PRICE

> **Người làm: Owner (qua Neon).** Dán nguyên văn. Chạy qua đêm được.

Bạn sửa gói **invoice-one-touch** theo review độc lập. Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, commit message.

## Đọc trước

1. Review: `docs/reviews/coordinator/2026-12-03b/REVIEW-CODE-invoice-one-touch-opus.md` (nhánh `origin/docs/coordinator-2026-12-03b`; đọc bằng
   `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management show origin/docs/coordinator-2026-12-03b:docs/reviews/coordinator/2026-12-03b/REVIEW-CODE-invoice-one-touch-opus.md`).
   Bảng §2 có `file:line`, đường kích hoạt, đề xuất sửa cho từng mã.
2. SPEC/PLAN 2.4 `docs/reviews/packages/invoice-one-touch-2026-12-03` và mọi luật của `docs/reviews/coordinator/2026-12-03/NEON-PROMPT-invoice-one-touch.md` (LUẬT CỨNG, TDD,
   kiểm nhanh, commit nhỏ, không attribution, không PR, không push `dev`/`main`, không deploy) — **giữ nguyên**.
3. Skill: `superpowers:receiving-code-review`, `superpowers:test-driven-development`, `superpowers:systematic-debugging` khi đỏ lạ, `superpowers:verification-before-completion`.

Nhánh: `feat/invoice-one-touch` (worktree `D:/FPT/FALL2026/Code/be-invoice-one-touch`), AI: `feat/inv-prompt-v3`. `git pull` trước.

## Việc phải làm (theo thứ tự)

### Bắt buộc (Important)

- **I-1 job tỷ giá chạy thật trong production** (`src/modules/finance/exchange-rate/exchange-rate-sync.service.ts`):
  (a) wiring thật `sleep` (mặc định `setTimeout`) và `nonWorkingDates` (lịch ngày nghỉ của tổ chức qua facade `operating-parameters` có sẵn — giống các service khác dùng
  `getNonWorkingDates`) vào service ở module/job, không chỉ trong test; (b) vòng bù không `break` khi chưa tới mốc 5 phút mà chờ thật; lượt hằng ngày không chặn bù
  (thứ tự: bù trước hoặc tính mốc đúng); (c) lỗi mạng của lượt hằng ngày phải đi vào lịch thử lại 10/20/40/80/160 phút theo SPEC §3.6 (không nuốt lỗi).
  Test: **integration** (không gọi VCB thật — fetch giả qua URL cục bộ/`fetchFn`) chứng minh bù ≥ 2 ngày với khoảng cách thật được tôn trọng (đồng hồ giả), bỏ ngày nghỉ
  lấy từ bảng ngày nghỉ thật, và lượt lỗi được lên lịch thử lại. Unit test không được tự tiêm `sleep`/`nonWorkingDates` để che đường production.
- **I-2 `targetPlanName` cho đích REQUEST/LICENSE_LOT** (`requests-purchase-invoice-read.api.ts:97` đang trả `null` cứng): trả tên gói thật của đích
  (Request ⟹ gói của Request; lô ⟹ gói của lô) để luật D2 chọn đúng dòng gói. Test: EV-02 (≥ 2 dòng gói) đích Request ⟹ prefill có số lượng/đơn giá đúng đáp án, không `MIXED_LINES`.
- **I-3 test HTTP/integration còn thiếu theo SPEC §10.2/§14**: nộp có `exchange` (đủ 3 mã 422 tỷ giá + bản ghi `purchase_invoice_exchange_records` được ghi); prefill quy đổi VND
  từ bảng tỷ giá; nhắc quá hạn khi đổi `PURCHASE_INVOICE_CONFIRM_WORKING_DAYS` 5 ⟹ 1; ký không body ⟹ 422 (assert `error.code`); bộ lọc `confirmOverdue` trên danh sách.

### Sửa theo SPEC (lệch SPEC — SPEC thắng, không cần Owner)

- **M-5** khối `confirmation`/`returned` theo hình SPEC §4.4: `by: { employeeId, fullName, employeeCode, role }`, có `role`; hóa đơn ký trước gói (`snapshot=false`) đọc tên/mã NV
  **hiện tại** qua facade tổ chức (không trả chuỗi rỗng). Cập nhật DTO, mapper, OpenAPI, test.
- **M-9** `DISCOUNT` xét trước `amount < 0` ⟹ EV-07 ra **D5** (sửa đáp án `samples.json` ở **cả BE và AI**, giữ giống từng byte, cập nhật SHA-256 trong báo cáo); làm `PRORATION`
  theo khoảng ngày ngắn hơn chu kỳ (parse `period`, < 28 ngày); `PLAN` kiểm quantity nguyên ≥ 1 và amount > 0.
- **M-6** payload thư ký có `vendorName` và `exchangeSummary` theo SPEC §4.

### Sửa nhỏ (Minor)

- **M-1** `FETCH_REJECTED_REPEATEDLY` phải bắn thật theo số lần bị từ chối đếm từ dữ liệu (test không mock thẳng số đếm).
- **M-2** `targetExists` chết ⟹ nối vào luồng để `LINK_UNKNOWN` trả được, hoặc xóa code chết nếu SPEC không cần — ghi D-n.
- **M-3** facade seed: bỏ phần tự viết lại giải mã AES và khóa thử `'test'` trong `src`; dùng service giải mã có sẵn của notifications (qua facade).
- **M-4 (D-7)** thiếu `ThrottlerStorage` ⟹ log cảnh báo một lần khi khởi động + unit test; HTTP vẫn bắt buộc có.
- **M-8** dedupe gợi ý dòng chỉ trong dòng gói.
- **M-10** thêm ≥ 2 mẫu có dấu tiếng Việt và đáp án `prefill.body` cho mẫu chính (cả BE + AI, giống từng byte).
- **M-11 (D-5)** thu hẹp regex miễn kiểm trong `openapi-presentation.http-spec.ts` về đúng các operation của gói (liệt kê `operationId`).
- **M-12** `from`/`to` của `GET /exchange-rates` kiểm ngày hợp lệ (ngày sai ⟹ 422 `VALIDATION_ERROR`, không 500) + test.

### Ngoài gói — `fix/no-price-zero` (nhánh khác, worktree `D:/FPT/FALL2026/Code/no-price-zero`)

- **CI `46971154961` đỏ `http-contract`:** `test/http/requests/access-request-get.http-spec.ts:181` (`spendApprovalGet` 500) — mock `spendViews.detail` còn trả view
  có `costEstimate: null`, schema response nay không nullable ⟹ cập nhật fixture sang `costEstimate` `NO_PRICE` (mọi số `"0"`), **không** nới schema. Grep mọi mock/fixture
  test khác còn `costEstimate: null` hoặc `taxEstimate: null` và sửa cùng commit. (`seed-rerun` đỏ `EXCLUDED 20→22 / INACTIVE 5→3` là nợ test theo giờ của job MF-5 — không sửa.)
- Thêm 1 assert khóa ca biên: thuê bao `unitPrice = null` nhưng có `lines[]` có giá ⟹ `taxEstimate.basis = 'NO_PRICE'`, mọi số `"0"`. Commit riêng, push nhánh đó.

## Kiểm tra và CI

Kiểm nhanh mỗi việc như prompt gốc. Sau khi xong hết: `gh workflow run ci.yml --ref feat/invoice-one-touch` — mọi job xanh. Không chạy full suite local.

## Chạy qua đêm

Cần chọn ⟹ phương án an toàn nhất theo SPEC 2.4, ghi `OVERNIGHT-DECISIONS-invoice.md` (D-9 trở đi: quyết định, lý do, cách lùi), làm tiếp. Chỉ dừng khi phải xóa test/code
chưa duyệt, đổi nghiệp vụ ngoài SPEC, push `dev`/`main`, phá dữ liệu.

## Báo cáo (một lần) — ghi đè `D:/FPT/FALL2026/NOTE MD/logs-invoice.txt`

Theo từng mã (I-1…I-3, M-1…M-12 đã làm, NO_PRICE): xong/dở/chặn, hash, file chính, test mới (tên + chứng minh điều gì), lệnh kiểm + kết quả; link CI cuối + job;
SHA-256 mới của `samples.json` (BE = AI); D-n mới; `git log --oneline origin/dev..HEAD` (BE) và `origin/main..HEAD` (AI).
