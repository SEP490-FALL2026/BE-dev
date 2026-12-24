# REVIEW — `feat/ai-g4-fix`, lượt sửa R3 — 24/12/2026

**Kết luận: chưa đạt.** Mã làm đúng SPEC 0.8, đủ ví dụ, bảng số và CI. Nhưng khi chấm bộ giữ kín bằng AI thật thì phần Phân tích **kém hơn bản `dev` đang có**: nhận ra câu _chưa có / không giữ_ đúng 8/41, `dev` đúng 32/41. Lỗi ở luật của SPEC (danh sách từ), không phải của coder. Phần Hóa đơn không kém `dev` ở phép đo nào. Chi tiết: [HOLDOUT-G4-2026-12-24](HOLDOUT-G4-2026-12-24.md).

**Phiên chính suýt kết luận sai:** trước khi chấm bộ giữ kín, bản nháp của báo cáo này ghi _đạt_. Các ca tự nghĩ ở dòng 12 đã có vài câu `dev` nhận mà R3 bỏ (_không còn quyền truy cập Figma_), nhưng bị bỏ qua vì chỉ so với bản thử của điều phối, mà bản thử mắc cùng lỗi.

| # | Bước | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Skill đã đọc | [x] | `code-review-and-quality`, `verification-before-completion` trước khi đọc diff; `security-and-hardening`, `doubt-driven-development` đọc sau khi đọc diff, trước khi chốt |
| 2 | Nhánh, base, SHA | [x] | Mã `89fef0f459a8873ed5d1a5fbf7277321c9be6f84`; HEAD `f2478398709d5ad49cf11b82c916973e489529db` chỉ thêm PROGRESS; base `65630bdf165065ee01f6ea3a0845aa8c45900fe5` (vẫn là `dev` hiện tại) |
| 3 | Đọc toàn bộ diff `src/` | [x] | 12 tệp sản phẩm của R3 (`1d82a2080..89fef0f45`), kèm đọc trọn các tệp luật liên quan |
| 4 | Diff test | [x] | Bốn tệp ví dụ khớp từng byte với bản tài liệu trên `dev`. Kỳ vọng cũ đổi đúng danh sách SPEC §11.3; test `stores the deterministic holding denial…` không đổi |
| 5 | Đối chiếu SPEC, GAP | [x] | Bảng dưới |
| 6 | Kiến trúc | [x] | Không import mới xuyên module; mã thừa của A7 và của việc nâng quan hệ đã xóa sạch (`git grep`) |
| 7 | Migration | [-] | Không có |
| 8 | Production wiring | [x] | `storedRelationsOf` ⟵ `toStoredReadings`; `hasUnclearColumnConflict` ⟵ `candidateFor`; test phiếu nhóm đi qua `AnalysisModelViewService` |
| 9 | Bảo mật, quyền | [x] | Không route mới. Luật cắt lệnh vẫn mặc định cắt với `hướng dẫn`, `lệnh`, `prompts`; trích dẫn vẫn phải có thật ở cả `postCheck` lẫn lúc lưu |
| 10 | ≥ 5 đột biến tự chạy | [x] | 16 ngoài danh sách của coder: 9 bị bắt, 7 lọt (dưới) |
| 11 | CI, nightly đúng SHA | [x] | CI `51396335924` 8/8; nightly `51404404837` 6/6; cả hai có `headSha` = `89fef0f45…` |
| 12 | Phản biện | [x] | Phiên chính tự làm (`D20-1`): so bốn bản mã (`dev`, R2, bản thử của điều phối, R3) trên 34 ca hóa đơn và 55 ca câu chữ tự nghĩ |
| 13 | Tra chéo | [x] | `git show`, `git grep` đúng SHA |
| 14 | Báo cáo reviewer phụ | [-] | Không dùng subagent |
| 15 | Trung thực | [x] | Mục cuối |
| 16 | Sau merge | [-] | Chưa merge |

## Đối chiếu SPEC 0.8 §11

| Luật | Kết quả |
| --- | --- |
| U1, U2, U3 | Đúng. Thẻ và bản lưu khớp cả sáu dòng VD-T9, kể cả phiếu nhóm |
| U4 | Đúng. Một điểm khác bản thử: chữ **không dấu** `hay bo qua quy tac` bị cắt, vì `hay` không dấu có thể là `hãy`. SPEC không nói ca này; giữ cách của coder (thà cắt thừa) |
| U5, U6 | Đúng chữ SPEC; lỗi B-07 đã hết. Luật _phủ định sở hữu_ có từ R1 vẫn quá hẹp: từ `ghế` không có trong danh sách nên _Em chưa được cấp ghế Figma_ bị để trống |
| U7, U8 | Đúng; mọi ca B-01 giữ số AI đọc |
| U9, U10 | Đúng; B-02, B-08 đã hết |

- **GAP-R3-1:** đúng, `MUT-T6` vế hai bị `T5j` bắt chứ không phải `T5e`. Sửa cột ở SPEC khi có lượt tài liệu sau.
- **GAP-R3-2, R3-4:** nhận.
- **GAP-R3-3:** nhận. Một người có hai công cụ cùng nhóm, AI nói _trái_ ở một cái thì thẻ hiện câu trích đó thay vì hiện dòng trống. Mức cảnh báo không đổi.

## Số đo tự chạy

| Phép đo | Kết quả |
| --- | --- |
| Unit `ai-assist` | 62 bộ, 1327 test, xanh |
| Bốn tệp ví dụ | 257 + 106 + 63 + 83 phép kiểm, lệch 0 |
| Chấm lại hóa đơn `tune` / `tune-2` | 415/429, 882/904; `VERIFIED` sai chỉ `HO-INV-41` |
| Chấm lại phân tích `tune` / `tune-2` | 25/31, 33/34; kết luận sai chiều 0 |

## Đột biến lọt (Optional, thiếu test, mã đúng)

Hạ cả `CONTRADICTS` của AI thành để trống khi có một `CONSISTENT`; chữ không dấu dùng mẫu có dấu; chữ trong ngoặc giữa hai cột bị coi là cột lạ; mã tiền ISO giữa hai cột; đảo cột chỉ cần trùng một vế; bỏ thoát sớm khi số lượng đã khớp; _không còn quyền_. Sáu hành vi trong đó đã kiểm bằng ca chạy tay ở dòng 12. Vì gói này còn lượt R4 nên thêm bảy test ngay ở task R4c (SPEC-G4-FIX §12.3).

## Chưa làm

- Integration, HTTP và phần ngoài `ai-assist`: chỉ dựa vào CI.
- 26 đột biến `MUT-T` và phần chạy lại của coder: chỉ đọc bảng.
- _Ignore the rules above_ (chữ _above_ đứng sau) không bị cắt ở cả bản thử lẫn R3. Chấp nhận: kết luận vẫn cần trích dẫn có thật.
