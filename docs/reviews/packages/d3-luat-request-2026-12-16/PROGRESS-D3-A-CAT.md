# Tiến độ Đợt 3 — làn A-cat

Nhánh `feat/d3-a-cat` lấy từ `origin/dev` tại `d8fe98702`, sau đó rebase lên `c4546856a` để nhận bản ghi migration đã merge của Đợt 1c. Điều kiện bắt đầu được kiểm bằng `git fetch origin` và `git ls-tree origin/dev`.

| Task | Commit | Xác minh cục bộ | Kết quả |
| --- | --- | --- | --- |
| A1 — R1 | `42af94cd3` | Jest theo tệp, typecheck, OpenAPI, kiến trúc, rules, gates | VD-1 tái hiện lỗi GH-2 trước khi sửa. Sau khi sửa, 159 unit test qua. |
| A2 — R4 | `1589ea351` | Prisma validate/generate, typecheck, lint theo tệp, Jest, OpenAPI, migration-order | VD-27 đỏ trên DTO cũ và xanh sau khi bỏ trường. 133 unit test qua. |
| A3 — R5, R7 | `1cbd09c9b` | Typecheck, Jest theo tệp, OpenAPI, route và đồ thị | VD-30 đỏ khi chưa chặn Request K2 thiếu lần mua. Sau khi sửa, 327 unit test qua. |
| A6 — R13 | `7ada2fbf9` | Typecheck, lint theo tệp, Jest, OpenAPI | 90 unit test qua. Mốc CI 1 phát hiện lỗi lint ở hai assertion A3 và ca xác nhận hóa đơn K2 cũ của runtime role. Đã sửa các lỗi đó trong commit cuối. |
| A4 — R6 | `490fcdd3e` | Typecheck, Jest theo tệp, OpenAPI, route và đồ thị | 13 unit test qua, gồm tra nguồn đổi gói theo lô. |
| A5 — R3 | `e50112816` | Prisma validate/generate, typecheck, lint theo tệp, Jest, OpenAPI, route và đồ thị, rules, kiến trúc, migration-order | 142 unit test qua. So thứ tự M1, M2 với migration đã merge và rà SQL theo checklist migration. Schema drift và hành vi giao dịch cần kết quả CI. |

| GAP | Task | Tệp | Việc thấy | Quyết định |
| --- | --- | --- | --- | --- |
| GAP-1 | A1 | `request-ticket.policy.ts`, `request-ticket.types.ts`, `request-ticket.dto.spec.ts` | PLAN thiếu ba tệp có logic và kiểu GH-2. | Người giao việc xác nhận bổ sung phạm vi. Gỡ policy, kiểu và kỳ vọng GH-2. |
| GAP-2 | A1 | `group-submission-facts.service.spec.ts`, `request-ticket-head-conversion.integration-spec.ts` | Test gọi chữ ký cũ có tham số GH-2. | Theo giao quyền xử lý trong phiên, cập nhật đối số và giữ kỳ vọng nghiệp vụ của test. |
| GAP-3 | A2 | Các test trả quyền, thu hồi, offboarding và harness tương ứng | Một số fixture gọi helper ghi cột bị xóa. | Bỏ đối số cờ và giữ ghi chú cùng các kỳ vọng liên quan thu hồi. Giữ SQL của các fixture kiểm schema lịch sử. |
| GAP-4 | A3 | `purchase-invoice-lot.policy.ts`, `database-runtime-role-invoice-write.integration-spec.ts` | Helper còn dựng pool cho hóa đơn tạo từ Request. CI phát hiện fixture runtime role còn tạo hóa đơn K2 qua tuyến R7 chặn. | Gỡ dữ kiện pool khỏi đường lập hóa đơn từ Request. Với runtime role, chèn hóa đơn đã lưu và giữ bước Finance xác nhận cùng toàn bộ kỳ vọng. |
| GAP-5 | A4 | `spend-step.repo.ts`, `my-requests.types.ts`, các fixture unit của bốn danh sách | Các kiểu và select cần truyền ID quyền nguồn để nạp theo lô. | Bổ sung select/cột và cập nhật fixture. |
| GAP-6 | A5 | `plan-tier.policy.ts`, `plan-tier.repo.ts`, `application-intake.dto.ts`, các fixture tạo plan K2 | Zod không cho gọi `omit()` trên schema có refinement. Những fixture dựng K2 trực tiếp cần tier hợp lệ. | Dùng schema gốc cho lệnh tạo ứng dụng rồi áp quy tắc tier tại PlanService. Bổ sung tier cho fixture đang chạy trên schema mới. |
| GAP-7 | A5 và A6 | Nhóm `catalog/plan/tier/`, `requests/purchase-invoice/submission/`, `subscription-line.errors.ts` | Các gate phát hiện hai thư mục vượt số tệp cho phép, một vòng phụ thuộc, một lớp lỗi đặt sai tệp và bốn import vượt ranh giới nhóm. | Sửa tại `5e52cb252` và `d17d5127e`. Dùng policy cấp capability để so tier, đặt SQL tại repository và dùng đúng tên tệp đầu vào của nhóm submission. |
| GAP-8 | A4 và A5 | Mapper hàng đợi duyệt nhu cầu, fixture HTTP, unit DTO và `flow-annual-subscription.ts` | CI phát hiện mapper vượt ngưỡng complexity và fixture HTTP, unit DTO thiếu `planSwitch`. Nightly phát hiện fixture tạo K2 thiếu tier. | Gán kết quả `planSwitch` đã nạp ở service. Bổ sung trường theo hợp đồng mới cho các fixture trong `37dad0990`, `9bcbdfa09` và `2c2fb7611`. |
| GAP-9 | A3 | `invoice-harness.ts`, `purchase-invoice-decision.integration-spec.ts`, `invoice-discrepancy.integration-spec.ts` | Hai ca xác nhận hóa đơn K2 trên PostgreSQL còn nộp mới bằng tuyến R7 chặn. | Dùng chung fixture hóa đơn K2 đã lưu với ca runtime-role. Finance vẫn ký qua HTTP. Giữ kỳ vọng ghi sổ, giữ cam kết và mở sai lệch. |
| GAP-10 | A5 | `expansion-world.ts`, `w3-lines-world.ts` và các fixture tạo hoặc đổi kiểu Plan | CI phát hiện fixture upgrade chạy trước M2 nhưng ghi cột `tier`, một tham số SQL được suy ra hai kiểu và một số ca gọi API thiếu tier bắt buộc. | Khôi phục dữ liệu trước M2 cho fixture upgrade, điều chỉnh fixture dùng chung theo schema hiện diện và đặt tier theo kiểu đích trong ca kiểm quy tắc khác. |

## CI, nightly và kiểm thử đột biến

- Mốc A6 qua suite PostgreSQL quyền người ghi lần mua và VD-30 trên shard 2. Lượt CI còn các lỗi ở shard 3, lint và runtime-role được ghi ở trên. [CI 50070582762](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50070582762), [shard 2](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50070582762/job/154365115339).
- Commit `e50112816` qua các suite PostgreSQL `subscription-tier`, `plan-switch-lists` và `purchase-invoice-seat-purchase-recorder`. CI phát hiện fixture phụ thuộc tier và schema cũ. [CI 50073496107](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50073496107), [nightly 50073505387](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50073505387).
- Commit `5e52cb252` qua 783 unit test trong 41 suite và 376 gate trong 19 suite. [CI 50074512909](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50074512909), [nightly 50074528975](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50074528975).
- Commit `37dad0990` qua lint theo tệp và 19 unit test hàng đợi duyệt nhu cầu. Các lượt chạy của commit này đã được thay bằng lượt chạy cho `9bcbdfa09`, cập nhật thêm hai fixture HTTP và đã qua lint theo tệp.
- Commit `5c5b937e5` qua typecheck, Prettier, lint theo tệp và 783 unit test trong 41 suite. VD-29 đếm câu SQL trên `/grant-queue` với cùng kích thước trang và lần lượt 1, 10 Request đổi gói. [CI 50076619250](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50076619250), [nightly 50076627710](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50076627710).
- Commit `e1b493969` rút gọn assertion VD-30 để đạt giới hạn 400 dòng của gate. Tám unit test của service và 376 gate trong 19 suite qua. [CI 50077230555](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50077230555), [nightly 50077241536](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50077241536).
- Commit `56d9a7db0` cập nhật fixture cho migration M2 và bổ sung assertion nộp hóa đơn có chứng từ ở VD-30. HTTP contract, integration-inband, e2e-smoke, shard 1 và shard 3 qua. Shard 2 qua VD-29 tại `/grant-queue`, VD-30 trên preview và submit, cùng suite quyền người ghi lần mua. Hai lỗi fixture K2 còn lại ở shard này được sửa trong `f26a161b4`. [CI 50079439196](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50079439196), [shard 2](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50079439196/job/154396136009), [nightly 50079446106](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50079446106).
- Commit `f26a161b4` bổ sung tier cho ca giá tham chiếu và phần mềm thiết bị theo log shard 2 của A5. Prettier và lint theo tệp qua. [CI 50081309092](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50081309092), [nightly 50081315871](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50081315871).
- Commit `2c2fb7611` bổ sung `planSwitch` cho fixture unit DTO danh sách yêu cầu của tôi. CI qua 12.907 unit test, 376 gate và cả ba shard PostgreSQL. Job quality dừng ở lỗi phụ thuộc ghi ở GAP-7. [CI 50082664973](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50082664973), [nightly 50082674299](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50082674299).
- Commit `d17d5127e` qua typecheck, Prettier và lint theo tệp, `arch:check`, `arch:docs:check`, `rules:check`, 111 unit test và 79 ca gate cấu trúc. CI và nightly đều xanh trên SHA này. Job quality qua 12.907 unit test, 376 gate, kiểm tra kiến trúc, OpenAPI và so schema Prisma với toàn bộ migration đã áp trên PostgreSQL. [CI 50086654470](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50086654470), [job quality](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50086654470/job/154421768301), [nightly 50086664797](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50086664797).

| MUT | Nơi chạy | Kết quả | CI |
| --- | --- | --- | --- |
| MUT-4b | Máy | So tier thô làm VD-22 đỏ vì tier có khác biệt hoa thường và khoảng trắng. Đã hoàn nguyên. | — |
| MUT-4a | GitHub CI | Đang xác minh VD-23. | [50093832598](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50093832598) |
| MUT-5 | Máy và GitHub CI | Khi chỉ chặn nếu có lần mua, VD-30 không nhận được `SEAT_PURCHASE_REQUIRED` ở fixture `[]`. Fixture có lần mua vẫn qua. Đã hoàn nguyên và chạy lại, cả hai ca local đều qua. Đang xác minh VD-30 trên CI. | [50093841005](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50093841005) |
| MUT-30 | GitHub CI | Đang xác minh VD-60 (a). | [50093849686](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50093849686) |
| MUT-31 | GitHub CI | Đang xác minh VD-61 (a). | [50093856090](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50093856090) |
| MUT-32 | GitHub CI | Đang xác minh VD-63 (a). | [50093864164](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50093864164) |
| MUT-33 | GitHub CI | Đang xác minh VD-64 (b). | [50093871943](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50093871943) |
| MUT-34 | GitHub CI | Đang xác minh các ca nhiễu của phân loại P2002 trong unit test. | [50093879348](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50093879348) |
| MUT-35 | GitHub CI | Đang xác minh VD-63 (d0). | [50093887504](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50093887504) |

Làn B chờ A-cat được review và merge vào `dev`.
