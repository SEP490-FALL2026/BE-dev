# Review lượt sửa gói 7D, việc máy chủ (Neon, 01/01/2027, tối)

**Kết luận: CHƯA ĐẠT, còn hai việc bắt buộc.** 12 việc của lượt trước đều đã làm; CI và nightly xanh đúng SHA cuối; không mất ca test nào.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                                          |
| --- | ------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`                                   |
| 2   | Nhánh, SHA                      | [x]        | `fix/d7-viec-may-chu` `545d5dd2a6a3e299c4a86e605c23c973ad695695`; phần sửa `2fb85392c..545d5dd2a`, 7 commit, 22 tệp                                 |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Phiên chính đọc trọn phần sửa; không đổi migration                                                                                                  |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | `spend-batch-ticket-order` nâng dự phòng từ 1 lên 10 triệu: đúng, trần cũ chặn theo S6 và `VD-S6d` đã giữ luật đó                                   |
| 5   | Đối chiếu SPEC, GAP             | [x]        | Mục 1. GAP-6 → GAP-8 duyệt. Thiếu hai GAP: số của `VD-S6m` trong SPEC sai (lỗi của điều phối), và ô tháng chỉ lấy được khi khoảng bắt đầu từ ngày 1 |
| 6   | Kiến trúc                       | [x]        | Đọc lô qua API công khai của `catalog`                                                                                                              |
| 7   | Migration                       | [-]        | Lượt này không có; bản `20270101000100` đã review ở lượt trước                                                                                      |
| 8   | Production wiring               | [x]        | `recipients` là tham số bắt buộc, nơi gọi duy nhất có truyền; `getLotIdsForRequests` được `scopeOf` gọi                                             |
| 9   | Quyền, bảo mật                  | [x]        | IT phụ trách phòng và người làm thay xem được hóa đơn lô; IT phòng khác 404. Test chưa giữ được luật này (việc 2)                                   |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | Phiên chính 8: đỏ 2, sống 6. Subagent 12: đỏ 1, sống 11 (ba cái tương đương hoặc gần tương đương)                                                   |
| 11  | CI, nightly đúng SHA cuối       | [x]        | CI `53130396366`, nightly `53134578078`, `success`. So tên ca với `dev`: thiếu 2 (đổi tên theo `SPEC S6`, `S12`), thêm 66                           |
| 12  | Phản biện                       | [x]        | Một subagent Opus `high`; phiên chính chạy lại hai lỗi bắt buộc. Không chạy chéo hãng                                                               |
| 13  | Tra chéo                        | [x]        | `PurchaseInvoiceScope` chỉ dùng ở danh sách và chi tiết; `itAdminScopeOf` gồm cả người làm thay                                                     |
| 14  | Báo cáo reviewer phụ            | [x]        | `REVIEW-7D-SUA-ADVERSARIAL-OPUS-2027-01-01.md`, nguyên văn                                                                                          |
| 15  | Trung thực                      | [x]        | Mục 3                                                                                                                                               |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                                                            |

## 1. Phải sửa

| #   | Chuyện gì                                                                                             | Tự kiểm                                                                      |
| --- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 1   | Ô tháng (`D01-14`) chỉ đúng khi kỳ bắt đầu từ ngày 1. _15/12/2026 – 31/12/2026_ vẫn điền tháng còn nợ | Chạy `periodOf` trên bảy dạng khoảng: chỉ _01/12/2026 – 15/12/2026_ ra tháng |
| 2   | `VD-S16i` không giữ luật lọc phòng: IT dùng để thử không phụ trách phòng nào                          | Đọc ca; subagent bỏ lọc, test vẫn xanh                                       |

Việc nhỏ làm cùng lượt: `coordinator/2027-01-01/PROMPT-NEON-7D-SUA-2.md`, việc 3 → 8.

## 2. Owner đã chốt

`D01-16`: mục duyệt năm trước mà lượt 01/01 ghi cam kết sang năm nay vẫn **không** cộng vào trần 20 %. Mã giữ nguyên.

## 3. Phạm vi

- **Tự chạy:** 18.000 hóa đơn sinh tự động và 178 lượt đọc hóa đơn AI đã lưu, so `dev` với bản này: giống hệt. Câu trả lời lưu ở dạng cũ hơn và bộ kín `holdout-3` không chạy.
- **Dựa vào subagent:** chạy thật lượt cam kết 01/01; đo câu đọc lô ở 1.000 → 40.000 Request; so mẫu ngày trên 1,26 triệu chuỗi.
- **Chưa làm:** chạy lại 12 đột biến của coder.
