# PROGRESS — budget-review-v2

Nhánh tích hợp `feat/budget-review-v2`. Gốc `c19dfbcaa`; đã merge `origin/dev` tới `9596ccbfb` (#152 … #157).

| Gói                   | Nhánh, tip                       | CI trên nhánh lane                                                                                 | Merge vào tích hợp |
| --------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------ |
| L1 lõi OTP            | `feat/brv2-otp` `c8052cc2c`      | `47153747169` xanh (lần đầu `integration (2)` đỏ 1 ca LD-02 lúc qua nửa đêm giờ VN, chạy lại xanh) | `02e6f41a3`        |
| L2 rà soát quý        | `feat/brv2-review` `ae3e483ff`   | `47182139518` xanh                                                                                 | `ffaa309c5`        |
| L3 _Chuyển_ + đề nghị | `feat/brv2-transfer` `1ed0325d1` | `47185065170` xanh                                                                                 | `e68313106`        |
| L4 ban hành MF-4      | `feat/brv2-issue` `98013aaad`    | `47188462899` xanh                                                                                 | `a8f8ba4c9`        |
| J ghép                | tích hợp                         | `47196061440` xanh (8/8) trên `fdf6be06c`                                                          | —                  |
| R-3 sau review        | `feat/brv2-otp` `882720513`      | `47205322892` xanh                                                                                 | fast-forward       |

## Flows (`nightly.yml`, không nằm trong `ci.yml`)

Đỏ **sẵn ở gốc** `a6536ad9f` (job `144533095770`): 7 fail, 9 skip, 63 pass; nhánh L4 `de833f7be` (job `144527314627`) cùng số và cùng danh sách ca (một ca đổi tên vì thêm bước ban hành).

- `mf4-budget`: 5 ca — dataset không còn khớp flow.
- `mf1-request-contract`: F1-02, F1-05. F1-05 gặp lỗi vi phạm check `request_budget_check_years_levels_check` (lane báo trả 500) — **cần kiểm trước demo**.
- Job `mutation` của nightly cũng đỏ ở gốc.
