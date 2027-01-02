# Review báo cáo tiết kiệm (Neon, 02/01/2027, tối)

**Kết luận: CHƯA ĐẠT.** Công thức tiền đúng, không tính hai lần. Một lỗi làm hỏng cả báo cáo, và test còn mỏng ở phần tiền.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                        |
| --- | ------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development` |
| 2   | Nhánh, SHA                      | [x]        | `feat/d7-bao-cao-tiet-kiem` `04f0c79e4091881320504e7470e8c0325a7b02c8`, gốc `167b668ad`, 33 tệp                   |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Phiên chính và subagent đều đọc trọn; `prisma/` không đổi                                                         |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | Chỉ thêm ca mới, không kỳ vọng cũ nào đổi                                                                         |
| 5   | Đối chiếu SPEC, GAP             | [x]        | `VD-R1a` → `k` có test. GAP-1 → 6 duyệt; chữ SPEC sửa theo GAP-4                                                  |
| 6   | Kiến trúc                       | [x]        | `licensing` không đọc bảng của `catalog`; KPI-3 dùng chung một hàm                                                |
| 7   | Migration                       | [-]        | Không có                                                                                                          |
| 8   | Production wiring               | [x]        | `savingsSummaryGet` có trong `openapi.json`, module đã đăng ký                                                    |
| 9   | Quyền, bảo mật                  | [x]        | Finance, Người duyệt chi, IT Admin đọc được; vai khác 403                                                         |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 10 cái: 5 đỏ, **5 sống** (mục 1). Bản gốc 7/7 và 4/4                                                              |
| 11  | CI, nightly đúng SHA cuối       | [x]        | CI `53235601303` và nightly `53245691897`, `success`, đúng SHA; đã xem từng job                                   |
| 12  | Phản biện                       | [x]        | Một subagent Opus `high`; phiên chính tự tái hiện lỗi 500. Không chạy chéo hãng                                   |
| 13  | Tra chéo                        | [x]        | So cách tính với `cycle.dto.ts`, `renewal-outcome.service.ts`                                                     |
| 14  | Báo cáo reviewer phụ            | [x]        | `REVIEW-D7-BAO-CAO-VA-NO-ADVERSARIAL-OPUS-2027-01-02.md`, nguyên văn                                              |
| 15  | Trung thực                      | [x]        | Mục 2                                                                                                             |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                          |

## 1. Phải sửa

| #    | Chuyện gì xảy ra                                                                                                                                                                                                  | Kiểm bằng                                   |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| R1-1 | 10 người đang dùng, kỳ kế đã ghi giảm còn 6 ghế ⟹ tỷ lệ 166,7 % ⟹ **cả báo cáo trả 500**                                                                                                                          | Tái hiện trên DB: 6/6 trả 200, 10/6 trả 500 |
| R1-2 | Test không giữ: bỏ mốc cuối năm của _đã tránh mua_; tính cả việc **cấp** ghế; tính cả việc thu hồi chưa xong; thuê bao hủy đã có kỳ kế; dòng đóng không phải do hết kỳ. Subagent thêm tám đột biến sống ở hàm gộp | Phiên chính chạy trên DB                    |
| R1-3 | Hủy gói tháng có ngày kết thúc xa thì tiết kiệm hiện rất muộn. Owner chốt `D02-16`: tính từ hết kỳ đã trả                                                                                                         | Đọc mã                                      |

## 2. Phạm vi

- Mã hiện đúng ở năm chỗ của R1-2; lỗi là không có test giữ.
- Các ca chèn dữ liệu bằng SQL, không đi qua luồng hủy thật. `VD-R1m` phải đi qua luồng thật.
