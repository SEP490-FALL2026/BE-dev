# Review Đợt 6, lượt sửa R1 — Bảo, Neon Đợt 6, Neon AI (30/12/2026)

**Kết luận: chưa đạt, cả ba chat cần một lượt sửa nữa.** Bốn lỗi tiền của lượt trước đã sửa đúng. Còn lại: Bảo năm mục Required, Neon AI năm mục, Neon Đợt 6 hai mục (test H2, một khe của Tool). Prompt sửa: [Bảo](../PROMPT-D6-BAO-SUA-R2.md); [Neon](../PROMPT-D6-NEON-SUA-R2.md).

| #   | Bước                       | Trạng thái | Bằng chứng                                                                                                                                                                                                                                                                                                                                 |
| --- | -------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Skill đã đọc               | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`                                                                                                                                                                                                                          |
| 2   | Nhánh, base, SHA           | [x]        | Bảo đợt 1 `af4d96d4d..698f2c6c0502b0c51eb4298876e36aba7e5d081b` 44 tệp, đợt 2 `b0a09e3a7..8f110de3e` 24 tệp, đầu `int/d6` `e0a3368d0a20276954b8f552d0a8de3721586752`. H2 `a63acdeb6..646996126` 44 tệp. AI `df0bc7469..167940070eb996de52a8264f6ae192dcf5d3b16f` 26 tệp; AI-module P `2ec6452`, T `885699a`. Tool `6760544..095afef` 6 tệp |
| 3   | Đọc diff `src/`, `prisma/` | [x]        | Phiên chính đọc trọn `src/` của Bảo hai đợt, phần nộp hóa đơn và migration của H2, luật dấu âm của AI, chỗ xóa dữ liệu của Tool. Subagent đọc trọn phần còn lại (sổ tệp ở ba báo cáo). Phần gộp: `--remerge-diff` rỗng ở H2                                                                                                                |
| 4   | Test, kỳ vọng bị đổi       | [x]        | Mục _Kỳ vọng cũ bị đổi_ của ba báo cáo; tách commit test của AI: 343 ca trước, 343 ca sau                                                                                                                                                                                                                                                  |
| 5   | Đối chiếu SPEC, GAP        | [x]        | Bốn câu hỏi Owner ⟹ `D30-12` → `D30-15`; GAP-B1, B2, B3, GAP-2 của H2, GAP-R1-1 → 4 đã trả lời                                                                                                                                                                                                                                             |
| 6   | Kiến trúc, khóa            | [x]        | Phiên chính tự soát thứ tự khóa. Một chỗ lệch bảng tầng, xem mục 4                                                                                                                                                                                                                                                                         |
| 7   | Migration                  | [x]        | Chỉ H2 có: hàm bảo vệ hóa đơn khác bản trước đúng hai dòng `seller_name`; áp đủ 391 migration trên Postgres 17 và liệt kê cột không được bảo vệ                                                                                                                                                                                            |
| 8   | Nối vào sản phẩm           | [x]        | Listener, hook, route kiểm ở ba báo cáo; `openapi.json` của Bảo giữ 528 operation                                                                                                                                                                                                                                                          |
| 9   | Quyền, bảo mật             | [x]        | Người gửi không gửi được `sellerName`, `flags`; tệp của người khác 422, không lộ tên. Lỗi treo tiến trình: A-R1                                                                                                                                                                                                                            |
| 10  | ≥ 5 đột biến               | [x]        | Phiên chính 13; subagent Bảo 28, H2 16 + 6, Tool 10, AI 20. Mục 3                                                                                                                                                                                                                                                                          |
| 11  | CI, nightly đúng SHA       | [x]        | `698f2c6c0`: 52713289676, 52731169002. `e0a3368d0`: 52713959741, 52731164022. `167940070`: 52673612444, 52692517706. Đều success. Đồng hồ 2027: 52745926331 (02/01), 52745932739 (29/01), đều success, xem mục 6                                                                                                                                                              |
| 12  | Phản biện                  | [x]        | Ba subagent Opus (Owner cho phép), phiên chính dựng lại các lỗi ghi ở mục 2. Không chạy chéo khác hãng: Codex hết credit                                                                                                                                                                                                                   |
| 13  | Tra chéo                   | [x]        | `git grep`, `git show` đúng SHA                                                                                                                                                                                                                                                                                                            |
| 14  | Lưu nguyên văn             | [x]        | [Bảo](REVIEW-BAO-SUA-R1-OPUS-2026-12-30.md), [Neon H2, Tool](REVIEW-NEON-H2-TOOL-R4-OPUS-2026-12-30.md), [AI](../../ai-hoa-don-90-2026-12-29/review/REVIEW-AI-SUA-R1-OPUS-2026-12-30.md); phép dựng lỗi ở [tai-hien-r1-2026-12-30](tai-hien-r1-2026-12-30/)                                                                                |
| 15  | Trung thực                 | [x]        | Mục 5                                                                                                                                                                                                                                                                                                                                      |
| 16  | Sau merge                  | [-]        | Chưa merge                                                                                                                                                                                                                                                                                                                                 |

## 1. Từng phần

| Phần                                                     | Kết luận                                                                                       |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Bảo: bốn lỗi tiền, quyền theo vai, hủy trễ hạn, tài liệu | Mã đúng, số khớp bảng VD-S. Năm đột biến từng sống nay đỏ                                      |
| Bảo: danh sách cấp trễ sau 01/01                         | **Chưa đạt**, B-R2                                                                             |
| Bảo: test, chính sách khởi tạo                           | **Chưa đạt**, B-R1, B-R3, B-R4, B-R5                                                           |
| Neon: gộp M6 và các lần gộp sau                          | Đạt                                                                                            |
| Neon: tên hãng trên hóa đơn (H2)                         | Mã đúng; test **chưa đạt**, N-R2                                                               |
| Neon: Tool 1.5.16                                        | **Chưa đạt**, T-R1. Phần R4-2 đạt                                                              |
| Neon AI: CI, tách test, chỗ nhỏ, AI-module P và T        | Đạt ở mức mã; chưa kiểm GPU                                                                    |
| Neon AI: luật dấu âm                                     | **Chưa đạt**, A-R1 → A-R5. Điểm đọc hóa đơn vẫn 93,7 % (990/1057), ô đã xác minh mà sai bằng 0 |

## 2. Required

_Dựng lại_ ghi ai đã chạy ra lỗi: phiên chính, hay chỉ subagent.

| Mã   | Lỗi                                                                                                                                                                               | Dựng lại                                           |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| B-R1 | `pol-mf4.types.ts` chép từ bản nguồn cũ. Không phải lỗi của Bảo: commit trước khi có tin tạm dừng. Nguồn đã sửa, Docs bản 1.10                                                    | So tệp                                             |
| B-R2 | Sau 01/01, `lateGrantCarries` còn hiện dòng cấp thất bại: cam kết 2027 giảm 1.800.000 → 900.000 đ nhưng dòng 600.000 đ vẫn hiện; người chuyển phòng vẫn hiện 300.000 đ ở phòng cũ | Phiên chính, hai ca. Ca đổi gói tại chỗ: suy từ mã |
| B-R3 | Bỏ phép loại dòng đã hủy, hoặc thu hồi trên quyền nối, test vẫn xanh                                                                                                              | Phiên chính (dòng hủy)                             |
| B-R4 | Test GAP-B1 dùng thuê bao trống, không chứng minh gì. Nay làm theo `D30-12`                                                                                                       | Subagent                                           |
| B-R5 | Nhánh hủy trễ hạn của thuê bao nhiều gói không có test                                                                                                                            | Subagent                                           |
| N-R2 | Sáu điều SPEC H2 nêu mà bỏ đi test vẫn xanh; ca ký hóa đơn dùng `confirm` giả                                                                                                     | Subagent; phiên chính chạy sáu ca bổ sung, mã đúng |
| T-R1 | App tắt sau khi xóa CSDL công cụ, hoặc khi đang chờ khóa ⟹ báo cáo có email còn lại, không dấu, không thử lại                                                                     | Phiên chính, hồ sơ giả                             |
| A-R1 | Ghép số có khoảng trắng không giới hạn: 300 nhóm 0,19 giây, 600 nhóm 1,2 giây; 2.900 nhóm làm Node hết bộ nhớ, trong tiến trình API                                               | Phiên chính hai mốc đầu; subagent mốc cuối         |
| A-R2 | _(3.000.000 đồng)_, _–3.000.000_ gạch dài, _(US $60)_, _-USD 60_… đọc thành số **dương** đã xác minh                                                                              | Phiên chính                                        |
| A-R3 | Hóa đơn dương 109 USD, tỷ giá lẻ ⟹ **−2.762.661 đ** đã xác minh, vì so bản quy đổi không có sai số                                                                                | Phiên chính                                        |
| A-R4 | _(3.000.000 VND)_ để trống nhưng mất cảnh báo `signConflict`                                                                                                                      | Phiên chính                                        |
| A-R5 | Ba điều kiện mới không có test giữ                                                                                                                                                | Subagent                                           |

## 3. Đột biến phiên chính tự chạy (`698f2c6c0`, Postgres cục bộ)

| Mã         | Bỏ hoặc đổi                                  | Kết quả                                                                                        |
| ---------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| A4         | Ngày kết thúc đã ghi                         | Đỏ, VD-S2                                                                                      |
| A7         | Loại người đã thu hồi xong                   | Đỏ, VD-S5d                                                                                     |
| A9         | Kiểm vai lúc áp kết quả                      | Đỏ, VD-S5b                                                                                     |
| A10        | Kiểm vai lúc gửi                             | Đỏ, 2 ca                                                                                       |
| A11        | Dự báo theo quyền cuối                       | Đỏ, VD-S4                                                                                      |
| A13        | Xem trước bỏ khoản năm sau                   | Đỏ, VD-S3 bốn ca                                                                               |
| A8         | Loại dòng đã hủy                             | **Sống**, B-R3                                                                                 |
| A1, A2, A3 | Liền ngày; nguồn quyền; quyền đã hủy         | Sống; gần tương đương, vì quyền nối luôn bắt đầu đúng ngày quyền cũ hết. Việc 4 của prompt Bảo |
| A5, A12    | Lọc `validUntil`; ngày cuối lấy từ quyền gốc | Sống; gần tương đương                                                                          |
| A6         | Xem trước có khóa                            | Sống; chỉ ảnh hưởng tranh chấp khóa, không đổi số                                              |

## 4. Tùy chọn, backlog

- `assignment-renewal.service.ts` khóa nhân viên, tài khoản sau tác vụ và Request, ngược bảng tầng. Chỉ chạy với quyền theo vai, mà theo `D30-13` không tạo được Request mới kiểu này. Ghi backlog.
- Thời gian lượt quét tuần (GAP-B3): đo khi có dữ liệu thật. Ghi backlog.
- AI: `PO No.`, thêm dạng số chứng từ, _not yet including GST_.

## 5. Chưa làm

- Chưa thử trên máy chủ, chưa gọi AI thật, chưa kiểm GPU của AI-module.
- Trọn bộ integration chỉ dựa vào CI. Tài liệu lớn (`ARCHITECTURE.md`, `docs/rules/`) đọc phần liên quan, không đọc hết.
- Ca đổi gói tại chỗ của B-R2 chưa chạy; nằm trong bảng VD của prompt sửa.
- Chưa đếm thuê bao trả tháng quá hạn trên máy chủ. Phải đếm trước khi deploy `D30-12`: mỗi thuê bao trễ sẽ sinh nhiều kỳ.

## 6. Đồng hồ năm 2027 trên `e0a3368d0`

Hai lượt `ci.yml` trên nhánh tạm `mut/clock-2027-d6-final`: 52745926331 (02/01/2027), 52745932739 (29/01/2027), SHA `1fa34ad03`. Nhánh chỉ thêm ba tệp CI và script, không đổi `src/` hay test. **Cả hai xanh**, đủ mười job. Các suite seed vẫn chạy ở đồng hồ 26/12/2026 trong job `integration-release-clock`, nên kết quả này không chứng minh seed nạp được ở năm 2027: đó là việc của Đợt 7.
