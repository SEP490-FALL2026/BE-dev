# REVIEW — `feat/ai-g4-fix`, lượt sửa R2 — 23/12/2026

**Kết luận: chưa đạt, cần lượt R3.** R2 làm đúng SPEC 0.7, đủ ví dụ và bảng số. Nhưng còn bốn lỗi trên chứng từ và câu đời thật mà `dev` không bị. Phần lớn là lỗi của SPEC (luật dựa vào danh sách từ), không phải của coder. Chưa chấm `holdout-2/`. Prompt: [PROMPT-G4-FIX-R3-NEON](../PROMPT-G4-FIX-R3-NEON.md); luật mới: `SPEC-G4-FIX.md` 0.8 §11.

| # | Bước | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Skill đã đọc | [x] | `code-review-and-quality`, `security-and-hardening`, `doubt-driven-development`, `verification-before-completion` |
| 2 | Nhánh, base, SHA | [x] | Mã `642ec3bae0edf97db786560a4e2a699986b36d2c`; HEAD `5e4779f247108a1208d89794ed5fbd2320f343b9` chỉ thêm PROGRESS; base `e77e49943` |
| 3 | Đọc toàn bộ diff `src/` | [x] | Trọn phần `ai-assist` của R2 (`75798eb73..642ec3bae`); phần ngoài `ai-assist` đến từ `dev` |
| 4 | Diff test | [x] | Ba tệp ví dụ cùng blob với bản tài liệu. Kỳ vọng cũ đổi ở VD-24b và test tên trong nháy đơn, đúng SPEC §10.3 |
| 5 | Đối chiếu SPEC, GAP | [x] | Q1 → Q7 đúng chữ. GAP-R2-1 (danh sách tên cột): nhận cách làm, nhưng danh sách không đủ ⟹ U7, U8. R2-2, R2-3: nhận. R2-4: điểm (2) **không hoãn** ⟹ U9; điểm (1) ⟹ U6; (3), (4) hoãn |
| 6 | Kiến trúc | [x] | Đúng ranh giới; hết mã chết của việc lật; một bản `escapeRegExp`. Hai tệp sát trần 500 dòng |
| 7 | Migration | [-] | Không có |
| 8 | Production wiring | [x] | Hàm mới đều có nơi gọi |
| 9 | Bảo mật / quyền | [x] | Không route mới. Luật cắt lệnh giữ mặc định là cắt; `postCheck` vẫn đòi trích dẫn có thật |
| 10 | ≥ 5 đột biến tự chạy | [x] | 20 của phiên chính (13 đỏ, 7 lọt), 25 của subagent (4 đỏ, 21 lọt) |
| 11 | CI, nightly đúng SHA | [x] | CI `51297783320` 8/8, nightly `51305139507` 6/6; log nightly: `HEAD is now at 642ec3b` |
| 12 | Phản biện | [x] | 1 subagent Opus, effort high (Owner cho phép). Phiên chính chạy lại từng lỗi trên R2 và trên `dev` |
| 13 | Tra chéo module | [x] | `git show`, `git diff`, `git grep` đúng SHA |
| 14 | Báo cáo reviewer phụ | [x] | [REVIEW-G4-FIX-R2-ADVERSARIAL-OPUS-2026-12-23](REVIEW-G4-FIX-R2-ADVERSARIAL-OPUS-2026-12-23.md) |
| 15 | Trung thực | [x] | Mục cuối |
| 16 | Sau merge | [-] | Chưa merge |

## Phải sửa (phiên chính đã chạy lại từng lỗi)

| Mã | Đầu vào | R2 | `dev` | Luật mới |
| --- | --- | --- | --- | --- |
| B-01 | Cột _Users, Months, Unit price_; hàng `Slack Pro 1 12 8.75 105.00` | số lượng 1 thành **12** | 1 | U7, U8 |
| B-01 | Cột _Giá, Số lượng_; hàng `Figma Pro 500 3 1500` | số lượng 3 thành **500**, giá thành 3 | 3, 500 | U8 |
| B-02 | Dòng không chịu thuế in `–`, `—`, `/`, `KCT` | tổng thuế bị xóa | đúng | U9 |
| B-03 | _Không ai được bỏ qua quy tắc bảo mật nên em cần SonarQube…_ | lý do rỗng | giữ | U4 |
| B-04 | _Cần SketchPad để phục vụ cho công việc hằng ngày_ | thành _đã nêu công việc_, mất cảnh báo | giữ cảnh báo | U3 (`D23-15`) |
| B-05 | _Em có Figma nhưng tài khoản đã hết hạn_, AI để trống | BE ghi _khớp_ | như R2 | U1 (`D23-14`) |
| B-06 | _Em không có công cụ thiết kế, chỉ có Figma_, AI nói khớp | BE ghi _trái_ | như R2 | U2 (`D23-14`) |
| B-07 | _Em không còn tài khoản Figma_; chữ không dấu kèm `❤️`; AI nói trái (đúng) | để trống | giữ | U5, U6 |
| B-08 | Dòng thuế in `0đ` | tổng thuế mất `VERIFIED` | giữ | U9 |
| B-10 | _Đồng tiền thanh toán: USD_ | không nhận ra | — | U10 |

B-09, B-11, B-12, B-13: không sửa, lý do ở SPEC §11.4.

## Chấm lại trên câu trả lời AI đã lưu

| | Mốc | R2 | Bản thử luật mới |
| --- | --- | --- | --- |
| Hóa đơn `tune` / `tune-2` | 415/429, 882/904 | đạt | 415/429, 882/904 |
| `VERIFIED` sai | chỉ `HO-INV-41` | đạt | chỉ `HO-INV-41` |
| Phân tích `tune` / `tune-2` | 25/31, 33/34 | đạt | 25/31, 33/34 |
| Kết luận sai chiều | 0 | 0 | 0 |

## Đã chạy, chưa chạy

- **Tự chạy:** 61 bộ, 1264 test unit; ba tệp ví dụ (426 phép kiểm, lệch 0); chấm lại; 20 đột biến; bản thử R3 (509 phép kiểm lệch 0, 23 đột biến mới, 22 đỏ, 1 tương đương).
- **Chỉ dựa vào CI:** integration, HTTP, phần ngoài `ai-assist`. 40 đột biến của coder: chỉ đọc bảng.
- **Chưa làm:** AI thật và `holdout-2/`. Luật §11 đã qua một lượt Codex (`egm/26`), sửa theo góp ý và chạy lại bản thử; phần phiếu nhóm của U2 chưa chạy thử.
