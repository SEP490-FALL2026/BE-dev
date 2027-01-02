# Review gói câu chữ AI, lượt sửa năm (02/01/2027, đêm)

**Kết luận: năm việc được giao ĐẠT. Chưa gộp:** luật S5 trong đề bài còn hở, Owner chọn áp thêm một bản sửa một tệp (`D02-26`).

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                                          |
| --- | ------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `doubt-driven-development`, `security-and-hardening`                                   |
| 2   | Nhánh, SHA                      | [x]        | `fix/d7-ai-tan-suat` `99a09d3eb29e0e5141a23da0dac66b803cdedf47`, gốc `dev` `67f46d5ce`; phần sửa `34de8547a..99a09d3eb`, 11 tệp, +86 −838           |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Đọc hết diff mã của **cả nhánh** so với `dev`, trừ `analysis-instruction.policy.ts` đã đọc ở lượt bốn và không đổi. `prisma/` không đổi             |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | So tên ca với `dev`: 38 tên thiếu đều là test của PR #363 vào `dev` sau khi nhánh tách. Test xóa đúng danh sách `VD-S10` và tệp test của luật đã bỏ |
| 5   | Đối chiếu SPEC, GAP             | [x]        | Năm việc đủ. GAP-R5-1 đúng: điều phối cắt nhầm mục C7 ở SPEC 0.12, đã khôi phục. GAP-R5-2 đồng ý                                                    |
| 6   | Kiến trúc, khóa                 | [x]        | Hàm thuần, không thêm phụ thuộc. Không còn mã của S10                                                                                               |
| 7   | Migration                       | [-]        | Không có                                                                                                                                            |
| 8   | Production wiring               | [x]        | `excludesHeldTool`, `maskUnitPerUnit` gọi từ `postCheck`, `termRelationOf`                                                                          |
| 9   | Quyền, bảo mật                  | [x]        | Không route, không quyền. C7 không đổi                                                                                                              |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 7 cái ngoài danh sách của Neon: đỏ 3, sống 4. Mục 2                                                                                                 |
| 11  | CI, nightly đúng SHA cuối       | [x]        | CI `53282502611` 11/11, nightly `53283049336` 11/11                                                                                                 |
| 12  | Phản biện                       | [x]        | Phiên chính tự làm (`D20-1`): 52 câu mới, ghi đáp án trước khi chạy                                                                                 |
| 13  | Tra chéo                        | [x]        | Gộp thử với `dev` `0d0111763`: không xung đột                                                                                                       |
| 14  | Báo cáo reviewer phụ            | [-]        | Không dùng                                                                                                                                          |
| 15  | Trung thực                      | [x]        | Mục 3                                                                                                                                               |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                                                            |

## 1. Kết quả chấm

| Bộ câu                                     | Bản Neon: đúng thành sai              | Bản sửa V6: đúng thành sai | V6: câu được sửa |
| ------------------------------------------ | ------------------------------------- | -------------------------- | ---------------- |
| 351 câu của lượt bốn                       | 0                                     | 0                          | 8                |
| 256 câu cũ                                 | 0                                     | 0                          | —                |
| **52 câu mới**                             | **14**                                | **0**                      | 14               |
| 1.102 câu trả lời AI thật, lượt khác `dev` | 0                                     | 0                          | —                |
| 20 câu thời hạn mới                        | 1, câu gượng (_3 tháng một quý rưỡi_) | như bên                    | —                |

Chỗ hở: sau tên công cụ là chủ ngữ mới thì luật cho qua luôn, không xét chữ sau đó (_Ngoài Canva **em đã trả lại**…_); và không nhìn phần sau của lý do (_… ngoài Figma, **Figma lại vừa hết hạn**_).

Ba mươi câu đầu viết trước khi sửa, hai mươi hai câu sau viết để thử chính bản sửa. Bản sửa đầu còn lọt hai câu dùng đại từ (_Tài khoản đó hết hạn…_), nên có thêm nhóm chữ báo mất quyền. Chưa có bộ câu mới nào viết sau bản V6.

## 2. Đột biến

| Đột biến                                                    | Kết quả                                                                     |
| ----------------------------------------------------------- | --------------------------------------------------------------------------- |
| Tự dò: bỏ luật loại trừ công cụ đang giữ                    | Đỏ `VD-S5a`, `b`                                                            |
| Đơn vị bằng nhau cũng là tần suất; bỏ tần suất có chữ _lần_ | Đỏ `VD-N14f`; `VD-N14a`                                                     |
| Bỏ điều kiện phủ nhận chung                                 | **Sống** ⟹ `VD-S5u`                                                         |
| Tự dò không xét dấu của _ngoài_                             | **Sống** ⟹ `VD-S5v`                                                         |
| Gỡ cả khi AI trả `CONSISTENT`; loại trừ không xét dấu       | Sống, nhưng không câu nào trong hơn 400 câu đổi kết quả: coi là tương đương |

## 3. Phạm vi

- **Tự chạy:** bộ chấm trên bản Neon và V6; 854 ca unit trên từng đột biến; V6 với trọn 2.101 ca `ai-assist`, kiểm kiểu, ESLint: sạch.
- **Chưa làm:** gọi AI thật; bộ kín `holdout-3`.
