# Tài liệu backend

Bản đồ thư mục `docs/`. Dev mới bắt đầu ở [README](../README.md), [CONTRIBUTING](../CONTRIBUTING.md),
[ARCHITECTURE](../ARCHITECTURE.md), rồi [hướng dẫn dev mới](guides/huong-dan-dev-moi.md).

## Thư mục nào dùng cho việc gì

| Thư mục                                | Dùng để                                                                                                         | Trạng thái       |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------- |
| [reviews/](reviews/README.md)          | Việc đang làm: SPEC, PLAN, prompt, review code, quyết định và bàn giao                                          | **Đang dùng**    |
| [rules/](rules/README.md)              | Quy tắc phải theo khi sửa code                                                                                  | **Đang dùng**    |
| [guides/](#hướng-dẫn)                  | Cách làm: chạy máy cá nhân, deploy, seed, quy trình code với AI                                                 | **Đang dùng**    |
| [decisions/](#quyết-định-kỹ-thuật-adr) | Vì sao chọn một hướng kỹ thuật (ADR)                                                                            | **Đang dùng**    |
| `generated/`                           | [Danh sách route](generated/routes.md), [đồ thị module](generated/module-graph.md); do lệnh sinh, không sửa tay | **Đang dùng**    |
| `examples/`                            | Tệp mẫu để tham khảo hoặc thử nhập                                                                              | **Đang dùng**    |
| [workspace/](workspace/README.md)      | Spec và plan của các luồng làm trước 17/11/2026                                                                 | Lịch sử, chỉ đọc |
| [roadmap.md](roadmap.md)               | Tiến độ theo nhóm G0–G10 của giai đoạn đó                                                                       | Lịch sử, chỉ đọc |

## `workspace/` là gì

Thư mục này giữ phần thiết kế và bàn giao của **các luồng cũ đã làm xong** (tháng 10 tới 17/11/2026). Từ đó tới nay, sau
các lần review và góp ý, nhiều luồng và nghiệp vụ đã được sửa lại: thiết kế lại W1–W8, bỏ ân hạn thu hồi, luật Request mới,
quyền theo vai, đổi gói tại chỗ… Vì vậy:

- Không lấy spec trong `workspace/` làm căn cứ nghiệp vụ hoặc hợp đồng API hiện hành.
- Không tạo hạng mục mới ở đó. Việc mới đặt trong `reviews/packages/<chủ-đề>-<ngày>/`.
- Thư mục được giữ lại vì ADR, guides và báo cáo cũ còn dẫn link tới; chỉ mở khi cần tra lý do của code cũ.

## Tìm thông tin hiện hành

| Cần biết                                        | Xem                                                                                                                      |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Nghiệp vụ đang áp dụng                          | Repo `Docs`: quyết định `QĐ` → BRD → phạm vi → User Stories. Lệch với tài liệu trong repo này thì theo repo `Docs`       |
| Quyết định khi làm từng đợt (`D12-…` → `D22-…`) | [Sổ quyết định](reviews/coordinator/2026-12-13/DECISIONS.md)                                                             |
| Việc đang làm, ai làm gì                        | Bàn giao mới nhất trong [reviews/coordinator](reviews/README.md#coordinator--chat-điều-phối)                             |
| Việc còn nợ                                     | [BACKLOG](reviews/backlog/BACKLOG.md)                                                                                    |
| API có những route nào                          | [routes](generated/routes.md), `openapi.json`, README của từng module trong `src/modules/`                               |
| Một đợt code đi từ SPEC tới merge thế nào       | [Quy trình code với AI](guides/quy-trinh-code-ai.md), [mẫu checklist review](reviews/templates/REVIEW-CODE-CHECKLIST.md) |

## Hướng dẫn

- **Bắt đầu:** [dev mới](guides/huong-dan-dev-moi.md) · [chạy trên máy cá nhân](guides/chay-local.md) ·
  [chi tiết lúc chạy](guides/runtime-details.md) · [công cụ AI](guides/ai-tools.md)
- **Vận hành:** [cài lần đầu trên VPS](guides/bootstrap-installation.md) · [container, vai PostgreSQL, deploy](guides/containers.md) ·
  [kho khóa license](guides/license-key-vault.md) · [chuyển tài khoản dịch vụ](guides/service-account-conversion.md)
- **Dữ liệu demo:** [seed](guides/seed.md) · [bộ dữ liệu demo](guides/demo-dataset.md)
- **AI hỗ trợ duyệt:** [các tính năng AI và cách dùng](guides/ai-features-usage.md)

Deploy bản có migration mới lên DB demo đang có dữ liệu cũ: đọc runbook của đợt đó trong `reviews/coordinator/` **trước khi**
merge vào `main`.

## Quyết định kỹ thuật (ADR)

Accepted là Owner đã chấp nhận. Proposed là chờ Owner chấp nhận, kể cả khi code đã chạy theo. Số ADR khuyết không đánh lại.

| ADR                                                                        | Nội dung                                                | Trạng thái |
| -------------------------------------------------------------------------- | ------------------------------------------------------- | ---------- |
| [0001](decisions/0001-modular-monolith.md)                                 | Modular monolith                                        | Accepted   |
| [0002](decisions/0002-zod-http-contract-and-auth-defaults.md)              | Hợp đồng HTTP bằng Zod, mặc định chặn khi chưa xác thực | Accepted   |
| [0003](decisions/0003-flat-feature-module-layout.md)                       | Bố cục module theo chức năng                            | Accepted   |
| [0004](decisions/0004-error-contract-availability-and-request-id-trust.md) | Hợp đồng lỗi và request ID                              | Accepted   |
| [0005](decisions/0005-database-constraints-outside-prisma.md)              | Ràng buộc DB ngoài Prisma                               | Accepted   |
| [0007](decisions/0007-money-representation.md)                             | Cách lưu tiền                                           | Accepted   |
| [0011](decisions/0011-internal-authentication-and-sessions.md)             | Xác thực nội bộ và phiên                                | Proposed   |
| [0012](decisions/0012-account-email-delivery.md)                           | Gửi thư vòng đời tài khoản                              | Proposed   |
| [0013](decisions/0013-catalog-finance-licensing-contexts.md)               | Ba ngữ cảnh `catalog`, `finance`, `licensing`           | Proposed   |
| [0014](decisions/0014-object-storage-mounted-for-contract-documents.md)    | Kho đối tượng cho tệp hợp đồng                          | Proposed   |
| [0015](decisions/0015-requests-context.md)                                 | Ngữ cảnh `requests`                                     | Proposed   |
| [0016](decisions/0016-budgets-context.md)                                  | Ngữ cảnh `budgets`                                      | Proposed   |
| [0017](decisions/0017-personnel-context.md)                                | Ngữ cảnh `personnel`                                    | Proposed   |
| [0018](decisions/0018-sweepers-stay-in-the-api-process.md)                 | Job theo giờ chạy trong tiến trình API                  | Proposed   |
| [0019](decisions/0019-module-tiers-and-public-api.md)                      | Tầng module và cửa `public/`                            | Accepted   |
| [0020](decisions/0020-redis-bullmq-outbox-relay-and-rate-limit.md)         | Redis cho rate-limit và hàng đợi BullMQ                 | Proposed   |

Bản nháp chưa thành ADR: [lịch sử AI dùng MongoDB](workspace/proposals/ai-history-mongodb/spec.md) (13/11/2026, chưa làm).

## Báo cáo nền tảng tháng 10/2026

Các bản audit và review G0–G6 nằm ở [reviews/foundation-oct](reviews/README.md#foundation-oct--nền-tảng-tháng-102026-lịch-sử),
đã đóng, chỉ để tra lịch sử.
