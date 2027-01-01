# Review: hai test đo giờ đỏ oan trên CI của `dev` (PR #354)

Người viết mã và người review đều là chat điều phối 51, theo lời giao của Owner ngày 01/01/2027. Chưa có người thứ hai đọc.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                                                                                                                          |
| --- | ------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `systematic-debugging` (lượt này); `code-review-and-quality`, `verification-before-completion`, `doubt-driven-development` (cùng phiên)                                                                                             |
| 2   | Nhánh, base, SHA                | [x]        | `fix/d7-slow-runner-tests` `06a37eb729d329cb4a7416dfb76eba6c6a5fef26`, base `dev` `5920cdd93`. 4 tệp, +129 −46                                                                                                                      |
| 3   | Đọc toàn bộ diff `src/`         | [x]        | Một tệp mã: `ceiling-document/ceiling-span.policy.ts`                                                                                                                                                                               |
| 4   | Diff test, kỳ vọng sửa hoặc xóa | [x]        | `VD-K3` chuyển sang `test/integration/ai-assist/invoice-number-style.timing-spec.ts`, giữ dữ liệu và mức 1 giây. `VD-C4a` giữ nguyên. Thêm 13 ca ở `ceiling-signed-on.policy.spec.ts`. Không nới kỳ vọng nào                        |
| 5   | Đối chiếu SPEC, PLAN            | [x]        | PLAN 7C Task 4 bước 4 (`VD-K3`): đúng. `VD-C4a` nằm ngoài PLAN, Owner giao sửa (`D01-10`)                                                                                                                                           |
| 6   | Kiến trúc                       | [x]        | `arch:check` 0 vi phạm; gate ba phần đều xanh, gồm luật tệp test tối đa 400 dòng                                                                                                                                                    |
| 7   | Migration                       | [-]        | Không có                                                                                                                                                                                                                            |
| 8   | Production wiring               | [x]        | `verifyCeilingSpans` giữ nguyên chữ ký và nơi gọi                                                                                                                                                                                   |
| 9   | Bảo mật, quyền                  | [-]        | Không thêm route, quyền hay dữ liệu                                                                                                                                                                                                 |
| 10  | Đột biến                        | [x]        | 13 đột biến, 12 đỏ. `M11` lọt: chỉ làm chữ của ngày lặp lại trong bản chuẩn hóa, không đổi kết luận. Trước khi thêm ca, bộ test cũ chỉ bắt 1/14                                                                                     |
| 11  | CI đúng SHA cuối                | [x]        | `53093424860` xanh, gồm `integration-inband` chạy `VD-K3` (2,4 giây cả tệp). Lượt này chỉ chọn phần `ai-assist` và phần phụ thuộc. Không chạy nightly: không đổi luật, không đụng luồng khác                                        |
| 12  | Phản biện                       | [x]        | Tự phản biện bằng cách so mã cũ với mã mới trên 1,6 triệu văn bản sinh ngẫu nhiên trên bản cuối, khoảng 704.000 văn bản có ngày: khác 0 (thêm 2,4 triệu ở các bản trước đó). Không dùng subagent vì chỉ một hàm, có mã cũ làm chuẩn |
| 13  | Câu hỏi chéo module             | [x]        | Hàm sửa đều nằm trong một tệp, không xuất ra ngoài                                                                                                                                                                                  |
| 14  | Báo cáo reviewer phụ            | [-]        | Không có                                                                                                                                                                                                                            |
| 15  | Phần chưa làm                   | [x]        | Xem dưới                                                                                                                                                                                                                            |
| 16  | Sau merge                       | [x]        | `dev` `f2b594163`, 0 tệp khác nhánh đã review. Không có migration                                                                                                                                                                   |

## Nguyên nhân

| Test                  | Số đo trên CI                                  | Vì sao                                                                                                               | Cách sửa                                                                             |
| --------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `VD-C4a`, dưới 500 ms | 672 ms (`53090662814`), 506 ms (`53090760074`) | Mỗi ngày tìm thấy thì chuẩn hóa lại cả phần đứng trước, ba lần. Dòng có 660 ngày thì thời gian tăng theo bình phương | Chuẩn hóa mỗi dòng một lần. Năm lần chạy trên máy điều phối: khoảng 740 ms còn 14 ms |
| `VD-K3`, dưới 1 giây  | 1.151 ms (`53090662814`)                       | Thời gian rải đều ở phần đọc dấu tiền, không có chỗ bất thường; test chạy cạnh nhiều test khác nên đo cả tải của máy | Chuyển sang nhóm đo giờ chạy tuần tự. Không đụng mã tiền                             |

Cùng nội dung mã đó đã xanh ở `53079072606` và `53091454859`: đỏ hay xanh tùy máy GitHub.

## Chưa làm

- `VD-K3` chạy trên máy không qua bước dựng database của nhóm đo giờ; bước đó do CI kiểm.
- `pnpm test:scripts`: 256 ca đạt, `deploy-release.test.mjs` quá giờ trên Windows. PR không đụng tệp này; CI chạy đủ.
