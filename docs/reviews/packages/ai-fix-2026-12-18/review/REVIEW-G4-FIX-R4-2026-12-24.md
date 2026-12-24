# REVIEW — BE `feat/ai-g4-fix`, lượt sửa R4 — 24/12/2026

**Kết luận: R4 đạt mọi mốc của SPEC-G4-FIX §12.3, không có lỗi bắt buộc sửa.** Chưa đưa vào `dev`: Owner giữ ngưỡng 90 % (`D24-37`), phần Phân tích chờ gói AI Phân tích v5. Còn bảy nhánh luật đúng nhưng chưa có test giữ, làm cùng gói v5.

| # | Bước | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Skill đã đọc | [x] | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development` |
| 2 | Nhánh, base, SHA | [x] | Mã `a4c6daeca2430732a5f487eabf07bc6c89cca024`; HEAD `f1254e6fbd67a172138e55891f82f0c76b0f203b` chỉ thêm PROGRESS. So với `a81d0fa1b` (gộp `dev`): 11 tệp, +749 −13; mã sản phẩm 4 tệp |
| 3 | Đọc toàn bộ diff `src/` | [x] | Trọn bốn tệp: `analysis-negation`, `analysis-postcheck`, `invoice-repair`, `invoice-row`. Lần gộp `dev` không có sửa tay (`git show --remerge-diff` trống). Các lượt trước đã đọc ở review R1 → R3 |
| 4 | Diff test | [x] | Chỉ một kỳ vọng cũ đổi: `F11k6`, đúng §12.1. Năm tệp ví dụ khớp bản trong SPEC khi bỏ khác biệt kết thúc dòng |
| 5 | Đối chiếu SPEC, GAP | [x] | W1, W2, W3 đúng. GAP-R4-1, GAP-R4-2: nhận, không mở rộng. Một chỗ SPEC đọc được hai nghĩa: bảng dưới, mục _Ghi nhận_ |
| 6 | Kiến trúc | [x] | Hàm thuần trong `*.policy.ts`, không thêm phụ thuộc giữa module; job `quality` của CI xanh |
| 7 | Migration | [-] | Không có |
| 8 | Production wiring | [x] | Luật mới nằm trong `postCheck` và `mapInvoice`, hai hàm luồng thật đang gọi |
| 9 | Bảo mật | [x] | Không route, không quyền mới. Cặp mẫu chèn lệnh giữ nguyên: `tune` 2, `tune-2` 4 |
| 10 | ≥ 5 đột biến tự chạy | [x] | 17 đột biến: 10 bị bắt, 7 lọt (bảng dưới) |
| 11 | CI, nightly đúng SHA | [x] | CI `51508135292`, nightly `51515434741`, cùng SHA mã, `success`. Lượt CI đầu có job `quality` quá 20 phút, chạy lại mới xanh |
| 12 | Phản biện | [x] | Phiên chính tự làm: 26 câu tiếng Việt và Anh, 10 hóa đơn dựng tay, so với `dev`. Hai subagent của đợt này dành cho gói khẩn cấp và Tool |
| 13 | Tra chéo | [x] | `git show`, `git diff` đúng SHA |
| 14 | Báo cáo reviewer phụ | [-] | Không có |
| 15 | Trung thực | [x] | Mục cuối |
| 16 | Sau merge | [-] | Chưa merge |

## Số đo

| Phép đo | Phải đạt | Điều phối chạy lại |
| --- | --- | --- |
| Năm tệp ví dụ | lệch 0 | 539 phép kiểm, lệch 0 |
| Unit `ai-assist` | xanh | 62 bộ, 1356 test |
| Hóa đơn `tune`, `tune-2` (công cụ khóa `d63ed89a3bc36184`) | 415/429, 882/904 | bằng; ô `VERIFIED` sai chỉ có `HO-INV-41` |
| Phân tích `tune`, `tune-2` (công cụ khóa) | 25/31, 33/34, sai chiều 0 | bằng; không có lỗi mới |
| `holdout-2/` Phân tích | 72/94, sai chiều 3 | 72/94, sai chiều 3 |
| `holdout-2/` mô tả dòng hàng ghi `VERIFIED` mà sai | 13 | 13 (R3: 129) |

**So với `dev`** (script của điều phối, cùng câu trả lời AI, không phải công cụ khóa):

| Bộ | `dev`: đúng / kết luận sai | R4 |
| --- | --- | --- |
| Hóa đơn `holdout-2/`, ô đúng | 875/1103 | 947/1103 |
| Phân tích `holdout-2/` | 75/94 / 4 | 72/94 / 3 |
| Phân tích `tune/` | 30/33 / 0 | 27/33 / 0 |
| Phân tích `tune-2/` | 22/35 / 1 | 29/35 / 0 |

Hóa đơn hơn hẳn. Phân tích ngang `dev`, ít kết luận sai hơn: R4 bỏ trống sáu câu mà `dev` nhận đúng (_Quyền dùng Velnori 202 của em chưa được cấp ở cả tài khoản cũ lẫn tài khoản mới_), và nhận đúng bảy câu mà `dev` bỏ hoặc nói sai.

## Đột biến

| Đột biến | Kết quả |
| --- | --- |
| Bỏ chiều `CONTRADICTS`; bỏ luật chủ ngữ; không cần từ phủ định; bỏ W2; bỏ W3; chỉ cần một hàng; đơn vị lạ vẫn `VERIFIED`; `Tên hàng` áp mọi thứ tự (bảng thường, bảng có gạch đứng); `Unit Amount` không là cột đơn vị | Bị bắt |
| W2 bỏ từ đệm (_còn_, _bao giờ_…); W2 dùng mẫu có dấu cho câu không dấu | Lọt |
| W3 bỏ ký hiệu tiền sau mô tả; bỏ mã tiền ba chữ; bỏ bảng có gạch đứng; gặp bảng khác mà không tắt | Lọt |
| `EQUIVALENT_ASSESSED`: bỏ luật chủ ngữ người khác | Lọt |

Bảy cái lọt đã chạy cả ví dụ lẫn toàn bộ unit của hai thư mục liên quan. Chạy tay thì mã hiện tại đúng ở các nhánh này. ⟹ **Thêm mỗi nhánh một test ở task đầu của gói AI Phân tích v5**, không mở lượt sửa riêng.

## Ghi nhận

- §12.1 viết `EQUIVALENT_ASSESSED` ⟹ `CONTRADICTS`, cũng viết _qua cùng luật chủ ngữ_. Coder chọn: câu của người khác ⟹ `SILENT`. Hợp lý và thận trọng hơn; coder chỉ nói gián tiếp ở GAP-R4-2(1).
- Tên hàng kết thúc đúng bằng một đơn vị (_Extra Seat_) và ô đơn vị để trống ⟹ bị cắt thành _Extra_, mức `NEEDS_CHECK`, còn giữ chữ gốc. Đúng SPEC.
- _Em không thích Figma_, AI nói _trái_ ⟹ giữ `CONTRADICTS`. `dev` cũng vậy; đúng nguyên tắc của `D24-36`.

## Chưa làm

- Không gọi AI thật (`D24-46` phải xin riêng); số trên là chấm lại câu trả lời đã lưu.
- Integration, HTTP và toàn bộ unit ngoài `ai-assist`: dựa vào CI và nightly.
