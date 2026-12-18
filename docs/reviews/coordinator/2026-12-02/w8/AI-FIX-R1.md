# Làn AI đợt 8 — việc sửa sau Opus review vòng 1 (02/12/2026)

Nhánh `feat/w8-ai` (HEAD `6205d3e8`). Báo cáo đầy đủ: `NOTE MD/review-w8-ai-opus-r1.md`. Điều phối đã tự kiểm F1, F2 trên code nhánh: lỗi thật.

## Bắt buộc trước khi vào `int`

| #   | File                                                             | Lỗi                                                                                                                                                                                                                                  | Sửa                                                                                                                                                                                                                                                                                                |
| --- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | `ai-assist/decision-analysis/analysis-term.policy.ts`            | Đọc ngày/chữ thành thời lượng: "ngày 1 tháng 3" ⟹ "1 tháng"; "sau tháng 12" ⟹ "sáu tháng" (vì `sau` = 6); "tháng 3 năm 2027" ⟹ "3 năm" (vì `nam` vừa là số 5 vừa là đơn vị năm). Ra `CONTRADICTS`/`ASK_MORE` oan, chạy cả khi AI tắt | Chỉ nhận số **trước** đơn vị khi không phải ngày (bỏ mẫu `ngày N tháng M`, `tháng N năm YYYY`, `tháng N`+số năm 4 chữ số); bỏ dạng không dấu mơ hồ (`sau`, `nam`, `bay`, `tam`, `ba`…) khỏi bảng số hoặc chỉ nhận khi văn bản không dấu toàn bộ; thêm spec ca âm cho 3 câu trên + ca dương hiện có |
| F2  | `ai-assist/decision-analysis-model/analysis-postcheck.policy.ts` | `stripMarks` làm "hay" (thường/hoặc) trùng "hãy": "khách hàng hay trả lời qua email", "Figma hay chọn Sketch" ⟹ `NO_TASK` oan                                                                                                        | So khớp chỉ dẫn trên văn bản **còn dấu** ("hãy …"); với văn bản không dấu chỉ nhận khi đứng đầu câu/sau dấu câu + động từ chỉ dẫn; thêm spec ca âm cho 2 câu trên                                                                                                                                  |

## Nên sửa cùng lượt (nhỏ)

- **F4:** SPEC tự mâu thuẫn — chốt theo thiết kế (5 lỗi ⟹ nghỉ 5 phút ⟹ 1 lần thử); thêm spec mô tả đúng số lần gọi trong 10 phút; ghi `D-n`.
- **F5:** F5 dùng bản đọc SIMULATED khi mode `SIMULATED` — chấp nhận (demo), nhưng đọc mode qua `ProviderModeService`; thêm dòng `FIX-TEST` cho ca test đặt `MODEL`.
- **F7:** thêm dòng `FIX-TEST` cho ca "contrary term" đã bỏ và ca "approves a passing request" đổi đầu vào; xóa mock `latestFailed` vô tác dụng.
- **F9:** thêm ca `renewal-apply` cho XCK-02.
- **F10:** `TERM` không chiếm chỗ trong trần 12 fact của thẻ nhóm (lọc trước khi cắt).

## Không cần Bảo làm

- **F3** (mã nội bộ `AI.PROVIDER_CONFIGURATION_EXPIRED`, chỉ trong DB, GET đã đổi sang `AI.PROVIDER_UNAVAILABLE`): chấp nhận, ghi `D-n`.
- **F6** (`purchase-invoice-confirmation.service.spec.ts` trùng làn TEST): điều phối xử lý lúc gộp — giữ đồng hồ giả của làn TEST + ca của làn AI.
- **F8** (bảng E2E 24 PDF cho A4): để track AI eval.

## Cách làm

Mỗi mục một commit `fix(ai-assist): … (redesign W8 R1-Fn)`, spec đỏ trước; bộ kiểm nhanh; push `feat/w8-ai`; chạy `gh workflow run ci.yml --ref feat/w8-ai`. Báo lại sha + id CI.

## Bổ sung sau CI `46578711400` (so tên với nền 637: 0 hết đỏ, 637 còn nền, **14 đỏ mới**)

| Đỏ mới                                                                                                      | Nguyên nhân                                                                               | Làm gì                                                                                                                                         |
| ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core holds primitives… (R7)`                                                                           | marker A3S mới có 1 vùng dùng                                                             | **Không sửa** — hết khi gộp với S4 (đã duyệt)                                                                                                  |
| 9 ca `password-forgot-http`, `password-reset`, `change password`, `super-admin-recovery-forgotten-password` | A7a2 nay trả `messageText` tiếng Việt cho `AUTH.*`; test còn kỳ vọng `messageText: null`  | **F11:** sửa kỳ vọng theo A7a2 (giữ `message` mã + mọi assertion khác), mỗi file 1 dòng `FIX-TEST`                                             |
| `invocation-content-http` › gives the Super Admin the content…                                              | A7a1: `AI.CONTENT_READ` nay có `messageText`                                              | **F11** như trên                                                                                                                               |
| `durable decision-analysis scan` › persists an invalid model answer…                                        | A5a: `TERM` tính bằng code nên `readings` có quan hệ `TERM` `SILENT` cả khi model trả sai | **F12:** sửa kỳ vọng (`readings.relations` chỉ có TERM, `tasks/pairs/questions` rỗng) + dòng `FIX-TEST`; kiểm luôn rằng không tạo lần thử thêm |
| `POOL_TOP_UP…`, `refuses to retire a department…`                                                           | phụ thuộc ngày chạy (01/12)                                                               | **Không sửa** — làn TEST đã sửa (D-15, D-17), hết khi gộp                                                                                      |
