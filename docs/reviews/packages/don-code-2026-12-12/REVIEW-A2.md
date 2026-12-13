# REVIEW A2 — dọn code DB (`chore/don-code-a2` `081b8a686`)

> Điều phối review 13/12/2026: đọc từng migration SQL, so nguyên văn với DDL-APPENDIX §A–§D, kiểm DB VPS chỉ đọc ngay trước merge, đọc diff code/test (69 tệp,
> +693 / −2085), đối chiếu SPEC 3.1 §4, §4.3, VD-11 → VD-18. Kết luận: **Duyệt** — merge được; 2 Nit, 1 FYI.

## Đối chiếu

| Mục                                            | Kết quả                                                                                                                | Căn cứ                                                                                                  |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 8 migration, tên + thứ tự §4                   | Đúng; mỗi tệp `SET LOCAL lock_timeout = '5s'` ⟹ khối `P0001` ⟹ DDL; không `CASCADE`, không `down`                      | `prisma/migrations/2026123100{1000..1700}_*`                                                            |
| #1–#5 xóa 14 bảng                              | Thứ tự lá ⟹ gốc đúng §4.1; FK `applications_retirement_confirmation_id_fkey` gỡ trước; hàm trigger xóa đúng danh sách  | VPS: hàm chỉ gắn bảng bị xóa; kiểu enum chỉ dùng ở bảng bị xóa; FK duy nhất từ ngoài = FK đã gỡ; 0 view |
| #6 `AccessRequestState`, `ApprovalDeciderRole` | 8 CHECK + index + trigger tạo lại **nguyên văn** DDL-APPENDIX §A, §B; `access_requests_state_not_retired_check` bỏ hẳn | VPS: đúng 11 CHECK + 1 partial index tham chiếu hai kiểu — đều được gỡ/tạo lại                          |
| #7 `OffboardingRoleFlag`                       | `DROP DEFAULT` ⟹ đổi kiểu mảng ⟹ `SET DEFAULT` đúng §C                                                                 | —                                                                                                       |
| #8 `RevocationSource`                          | Chạy sau #3 (`handover_duties.source` đã mất); 14 giá trị                                                              | VD-18                                                                                                   |
| Dữ liệu VPS trước merge                        | 14 bảng 0 dòng; 0 dòng mang 5 giá trị enum bị xóa                                                                      | Kiểm chỉ đọc 13/12 chiều                                                                                |
| TS                                             | `currentStateOf` xóa, 5 chỗ gọi dùng thẳng `state`; Prisma bỏ 14 model + quan hệ ngược; `REVOCATION_SOURCES` 14        | typecheck + `schemaDrift` (VD-11) xanh                                                                  |
| Test                                           | VD-12, VD-13, VD-17 (migration, CI), VD-18 (unit) có; case chỉ khóa thứ đã xóa bị xóa đúng §8(a)                       | PROGRESS-A2                                                                                             |
| CI / nightly cuối                              | `49086551570` / `49086554791` (`9d54f2175`): chỉ đỏ `integration (2)` với 2 test có sẵn (BACKLOG #100)                 | —                                                                                                       |

## Phát hiện

| Mức | Vị trí                                                                                                       | Nội dung                                                                                                                                                                                                                                                             | Xử lý       |
| --- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| FYI | 3 tệp test bị xóa: `service-accounts-converted`, `transfer-grace-backfill`, `application-owners-constraints` | Hai tệp đầu chạy lại SQL của **migration cũ** trên DB đủ lịch sử, SQL đó nhắc bảng đã xóa ⟹ không chạy được nữa; tệp thứ ba chỉ khóa bảng đã xóa. Đúng §4.3 ("kiểm từng tệp") + §8(a). Mất kiểm hồi quy của hai migration lịch sử — đã chạy trên VPS, không chạy lại | Chấp nhận   |
| Nit | `test/gates/architecture-boundaries.gate-spec.ts`                                                            | Bản đồ model ⟹ module còn `BudgetProposalLine`, `BudgetVersionLine`, `BudgetVersionLineChange` (model đã xóa; gate bỏ qua tên không tồn tại)                                                                                                                         | Xóa ở pha B |
| Nit | `requests/spend/spend-submission.policy.spec.ts:18`                                                          | `it.each` còn chuỗi `AWAITING_FINANCE_REVIEW`, `AWAITING_BUDGET` (không còn là trạng thái)                                                                                                                                                                           | Xóa ở pha B |

## Việc của Owner khi merge

Theo `test/gates/migration-order.gate-spec.ts`, `scripts/verify/merged-migrations.txt` được thêm tên khi phát hành (merge `dev` → `main`): thêm 8 tên `20261231001000 … 20261231001700`.
