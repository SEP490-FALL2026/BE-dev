# REVIEW điều phối — `ci-do-1.0` Phần 1 (`fix/ci-do-seed-fx`) và pha B (`chore/don-code-drop-columns`)

> 13/12/2026 khuya. Đọc diff thật `origin/dev` `8e0515d15` ⟹ `fix/ci-do-seed-fx` `d0e700519` ⟹ `chore/don-code-drop-columns` `79e1cf92f`; đối chiếu
> `PROMPT-NEON.md` (`ci-do-1.0`), SPEC dọn code 3.1 §5, §8, DDL-APPENDIX §E/§F. Kiểm VPS chỉ đọc **chưa** làm (làm sau khi A1 lên VPS, trước merge B).

## Kết luận

| Nhánh                               | Kết luận               | Điều kiện                                                                                                     |
| ----------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------- |
| Phần 1 `fix/ci-do-seed-fx`          | **Duyệt có điều kiện** | R-2 (nightly `flows` đỏ do chính bản sửa seed) và R-3 (`merged-migrations.txt`) xử lý theo lựa chọn của Owner |
| Pha B `chore/don-code-drop-columns` | **Chưa duyệt**         | R-1 (xóa nhầm test của luật còn sống); merge chỉ sau A1 lên VPS + kiểm VPS chỉ đọc (D13-28, D13-79)           |

## Đã kiểm

- **T1 `exchange-rate-sync`:** nguyên nhân Neon chứng minh khớp giả thuyết (audit `created_at` giờ thật > đồng hồ giả). Chỉ dời lịch bài 2 sang 2037, kỳ vọng giữ nguyên ý nghĩa,
  không đụng `src/`, không nới timeout. Đạt.
- **T2 seed:** `selectSeedPeriods` chỉ đòi P2 khi spec có `p2Target` (Jira chỉ có P3); `EXPECTED_COUNTS`, README giữ. 3 ngày chạy được khóa bằng test đơn vị.
  **Đột biến điều phối tự chạy (máy, `jest demo-invoice-period.steps.spec.ts`):** MUT-A luôn đòi P2 ⟹ 2 test đỏ (chết); MUT-B truyền `true` thay `Boolean(spec.p2Target)` ⟹
  2 test đỏ (chết); MUT-C bỏ kiểm `picked.p2` ⟹ `tsc` báo lỗi kiểu (chặn ở biên dịch). Đạt.
- **CI:** `ci.yml` xanh 8/8 ở cả hai nhánh (run `49106003449` trên `bd32c4967`, `49121613107` trên `abfd30f6f`; commit sau chỉ tài liệu).
- **Migration pha B `20261231002000_drop_dead_columns`:** khối `P0001` từng bảng **trước** mọi DDL, vị từ khớp SPEC §5 (boolean `IS TRUE`, `override_years` theo `cardinality > 0` —
  VPS có 26 dòng `{}`); 3 hàm §F khớp nguyên văn (so `diff -w` hàm `subscription_renewals_guard` với bản `20261201000100` bỏ `business_owner_opinion`); 4 CHECK §E nguyên văn;
  `DROP TYPE "PaymentFrequency"`; không đụng `announced_at`. Không còn hàm trigger/view nào khác đọc 30 cột (quét `prisma/migrations/**`; chỉ một `UPDATE` dữ liệu một lần ở
  `20261113003400`). Prisma bỏ đúng field + quan hệ ngược.
- **Test VD-16, VD-19 → VD-23** có ở `test/integration/installation/drop-dead-columns-migration.integration-spec.ts`. `docs/guides/containers.md` có mục điều kiện deploy.
- **Test nâng cấp** (DB lịch sử cũ) chạy tới migration trước B, đặt `business_owner_employee_id = NULL` rồi mới chạy B — đúng SPEC §8 (b) (sửa setup), vì dữ liệu cũ đó sẽ
  làm B tự từ chối `P0001` đúng thiết kế.

## Phát hiện

| #   | Mức       | Nhánh  | Việc                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Bằng chứng                                                     | Đề xuất                                                                                                                                                                              |
| --- | --------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R-1 | **Chính** | B      | Commit `b84b29d8e` xóa test `QĐ-109: refuses a payment schedule or a day the money goes out on a new row, and on a change that sets one` (`access-request-constraints.integration-spec.ts`) với lý do "chỉ khóa cột đã xóa" — **sai**: `access_requests.payment_schedule`, `expected_spend_on` **không** nằm trong 30 cột, trigger `access_requests_retired_pricing_columns` (`20261109130000`) vẫn chạy sau B. Không còn test nào khác khóa luật này. | `git grep payment_schedule_retired` trên nhánh B: 0 test       | Khôi phục nguyên văn test đó + nhánh ép kiểu `::jsonb` cho `payment_schedule` của helper `insertRequest`. Test thứ hai (`request_supplements.before_expected_spend_on`) xóa là đúng. |
| R-2 | **Chính** | Phần 1 | Nightly `flows` đỏ từ Phần 1 (`test/flows/purchase-invoice.flow-spec.ts:144`, 201 ⟹ 422). PROGRESS ghi "ngoài phạm vi / đỏ sẵn từ dev" — **sai**: `flows` xanh ở nightly `main` `2fd0c5cd9`, A1 `39e20d1d9`, A2 `9d54f2175` (13/12). Bài này nộp hóa đơn kỳ cho **Jira Standard** tháng `today − 2` (= 2026-10 ngày 13/12); bản sửa seed nay tạo đúng `W9-INV-JIRA-202610` (test đơn vị của Neon, ca 13/12) ⟹ trùng kỳ.                                | run `49106006526`, `49121617107` (đỏ), `49086554791` (xanh)    | Cần Owner chọn (xem dưới). Không chặn deploy (`Deploy to VPS` chỉ cần `ci.yml`), nhưng chặn Đợt 1/2 vì prompt đòi nightly xanh.                                                      |
| R-3 | Phụ       | Phần 1 | T0 bỏ (`D-1`): `merged-migrations.txt` thiếu 24 migration đã merge (`20261217000000` → `20261231000200`) nên thêm riêng 8 dòng A2 làm đỏ gate `migration-order`. Neon xử lý đúng luật mục bỏ.                                                                                                                                                                                                                                                          | PROGRESS `D-1`, gate `test/gates/migration-order.gate-spec.ts` | Thêm đủ 24 + 8 dòng theo thứ tự (cần Owner cho phép)                                                                                                                                 |
| R-4 | Nit       | B      | `one-step-routing-migration` đặt cả `same_person_as_spend = false` (chỉ cần `no_independent_review`) trước B.                                                                                                                                                                                                                                                                                                                                          | dòng 348                                                       | Giữ (vô hại) hoặc bỏ phần thừa cùng R-1                                                                                                                                              |
| R-5 | Nit       | cả hai | PROGRESS ghi `flows` "đỏ sẵn từ dev" — sai sự thật (R-2).                                                                                                                                                                                                                                                                                                                                                                                              | —                                                              | Sửa câu trong PROGRESS cùng lần sửa                                                                                                                                                  |

## Việc trước merge

1. Owner đã chọn (D13-80 → D13-82): Neon sửa R-1, R-2 (setup bài flows), R-3 (32 dòng), R-4 theo `PROMPT-NEON-1.1.md` (đã dọn, còn trong lịch sử Git); CI + nightly 6/6 xanh lại; điều phối review lại.
2. Merge Phần 1 vào `dev` ⟹ Owner merge `dev` → `main` (A1 + A2 lên VPS).
3. Kiểm VPS chỉ đọc (SPEC dọn code §5/§10: 30 cột 0 dòng theo vị từ, `pg_proc` không còn hàm khác đọc cột chết) ⟹ merge pha B ⟹ deploy B.

## Review lại sau `ci-do-1.1` (13/12 khuya)

| #   | Kết quả                                                                                                                                                                                                                              | Bằng chứng                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| R-1 | **Đã sửa.** Test QĐ-109 (`payment_schedule`, `expected_spend_on`) khôi phục nguyên văn + ép kiểu `::jsonb`; test cột đã xóa vẫn bỏ                                                                                                   | `084783062`; `git diff b84b29d8e^` chỉ còn các mục của cột đã xóa        |
| R-2 | **Đã sửa.** `freeMonthOf(subscriptionId)` đọc `purchase_invoices.service_month` (trừ `RETURNED`), lấy tháng trống trong `today−2 … today−6`; kỳ vọng giữ; seed không đổi                                                             | `d076e22d4`; nightly 6/6 `flows` xanh (run `49127746604`, `49131827926`) |
| R-3 | **Đã sửa.** 32 dòng `20261217000000_…` → `20261231001700_…`, so khớp từng dòng với `prisma/migrations` (điều phối tự so)                                                                                                             | `d076e22d4`                                                              |
| R-4 | **Rút lại phát hiện** — điều phối sai: hàm trigger trước B (`20261109180100`) kiểm `same_person_as_spend OR no_independent_review` khi một trong hai đổi, nên phải xóa cả hai cờ cùng lúc. Neon giữ đúng (`be783e13e`, có chú thích) | —                                                                        |
| R-5 | **Đã sửa** trong hai PROGRESS                                                                                                                                                                                                        | —                                                                        |

CI: Phần 1 `ci.yml` 8/8 (run `49127741873`) + nightly 6/6 trên `d076e22d4`; pha B 8/8 (run `49131824029`) + nightly 6/6 trên `be783e13e`; commit sau chỉ PROGRESS.

**Kết luận:** Phần 1 **duyệt** — đã merge `dev` (PR #209, squash `ef9d69ff1`). Pha B **duyệt mã**; còn chờ: Owner merge `dev` → `main` (A1 + A2 lên VPS) ⟹ điều phối kiểm VPS chỉ đọc ⟹
rebase pha B lên `dev` (Phần 1 đã squash) ⟹ PR + merge ⟹ deploy B.
