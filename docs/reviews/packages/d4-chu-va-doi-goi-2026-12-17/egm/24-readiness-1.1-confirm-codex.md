# EGM Đợt 4 — 24-readiness xác nhận SPEC/PLAN 1.1 + prompt (Codex `gpt-6.2-sol` high qua agent bọc Sonnet, thread `01a2841f-c9b7-7632-a4c5-71a6af33263b`, BE `06e7f3370`) — nguyên văn

| Mục kiểm                                    | Kết quả                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Hai Blocker của `egm/23`                 | **Đã xử lý đúng.** `pageHeldOfPlans` đã có quyết định **Loại** và nằm trong phạm vi S3. `heldSoftwareOf → heldPage` có một quyết định **Loại** cho cả trang và tổng. `SPEC.md:729–739,762`, `PLAN.md:37`, `PROMPT-NEON.md:43`.                                                                                                                                                                                                                            |
| 2. VD-30, VD-31 và MUT-16                   | **Chưa đúng.** S3 được phép thêm cả hai VD vào `plan-switch-in-place.integration-spec.ts`. VD-30 thiếu fixture qua năm, VD-31 thiếu kỳ vọng cho kết quả đếm. MUT-16 nhắm assertion `getSeatsHeldInPlans` lúc `N` đang chờ trong VD-31. Lệnh `gh workflow run ci.yml --ref mut/d4-16` đúng §20.3 và `workflow_dispatch` chạy toàn bộ integration suite. `SPEC.md:721–723,756–763`, `PLAN.md:37,40`, `PROMPT-NEON.md:27`, `ci.yml:97–99,264–271`.           |
| 3. §21 đối chiếu §4.5, §15.7, §4.7 và §20.4 | **Đã xử lý đúng về quy tắc.** Lô 01/01 vẫn đọc cả `L` và `N` qua `heldSeatsOfRequests`. Khi hoàn tất, khoản `REVOKED` đi vào cam kết của `RQ-A` theo năm nghiệp vụ lúc hoàn tất. §21.1 sửa rõ dòng hiển thị trong §4.7, còn `GET /license-assignments` vẫn giữ `N` theo §20.4. Lỗi fixture VD-30 nằm ở Blocker dưới đây. `SPEC.md:278–286,299–309,551–555,725–745`, `year-start-commitments-batch.service.ts:461–476`, `seat-release.service.ts:226–232`. |

## Blocker

- **VD-30 kế thừa kỳ thuê bao kết thúc 31/12 nhưng yêu cầu hoàn tất ngày 05/01.** Với fixture mặc định, dòng đích đã hết phục vụ và §15.4 trả `409 TARGET_NOT_SERVING` trước bước hoàn cam kết. Nếu ghi kỳ kế tiếp để vượt mốc năm, §4.4 lại trả `NEXT_PERIOD_RECORDED`. Cần chốt một fixture có **cùng kỳ `S`** phục vụ qua 05/01, `L` và `N` còn hạn để lô 01/01 nhận cả hai, cùng Cost Center và ngân sách năm mới để lô tạo hai cam kết. Chốt luôn tháng được cam kết và số tiền kỳ vọng theo giá fixture. Ví dụ, nếu cam kết của `RQ-A` chỉ phủ tháng 1 với giá 310.000 VND thì khoản hoàn là 270.000 VND cho 27 ngày từ 05–31/01. `SPEC.md:249–256,352,529–532,554,758`, `subscription-line.policy.ts:28–35`, `open-grant-task.repo.ts:218–223`, `seat-release.policy.ts:167–193`.

## Major

- **VD-31 cần kỳ vọng theo kiểu trả về của từng đường đọc.** `openHolders` chỉ trả `{ employeeId, seats }`, nên không thể kiểm có hay vắng `N.id`. Với E chỉ có `L` và `N`, chốt `seats = 1` khi chờ và sau hoàn tất. Với `pageHeldSoftwareOf`, kiểm trang và tổng lần lượt là `[L], 1` rồi `[N], 1`. Với `getSeatsHeldInPlans`, truyền gói đích và kiểm `[], 0` khi chờ rồi `[N], 1` sau hoàn tất. Assertion lúc chờ của truy vấn cuối là assertion phải đỏ ở MUT-16. `SPEC.md:733–739,762–763`, `assignment.repo.ts:327–350,372–380`, `revocation-read.repo.ts:108–146`.

## Minor

- `PLAN.md:37,48` vẫn chỉ dẫn §4.7 cho S3 và ngưỡng GAP. Đồng bộ thành `§4.7 + §20.4 + §21` như `SPEC.md:731` và `PROMPT-NEON.md:43`. Thứ tự ưu tiên đã đủ để xác định hành vi.

Đối chiếu tĩnh `SPEC.md` 1.1, `PLAN.md` 1.1, hai prompt và `egm/23` trong working tree tài liệu với BE `origin/dev` tại `06e7f3370` qua `git show` và `git grep`. Phạm vi chỉ gồm ba mục được giao. Không sửa tệp, không đọc working tree BE, không chạy test hay build.

Chưa giao code được
