# Giai đoạn 3c — vá điểm lệch còn lại giữa sổ QĐ, BRD và `Requiments/` (04/12/2026)

> **Skill đã đọc và dùng:**
>
> | Skill | Vai trò | Mục đích |
> | --- | --- | --- |
> | `docs-sync-check` (Docs `.claude/skills/docs-sync-check/SKILL.md`, đọc file trực tiếp vì không có trong danh sách skill của phiên) | quy trình (bảng chọn skill, việc *Tài liệu Docs*) | danh sách checker chạy sau khi sửa QĐ/BRD |
> | `agent-skills:documentation-and-adrs` | chuyên đề | giữ quy ước sổ (mã con theo chủ đề, ngoặc *sửa/sửa bởi* hai chiều, mục 2/6/7), mã BRD ổn định, chuyển `OQ` sang *Đã chốt* |
> | `superpowers:verification-before-completion` | kiểm chứng | mọi số đếm, `file:dòng` và output checker dưới đây là output thật của lượt này |
>
> Rules Docs đã đọc: `Docs/CLAUDE.md`, `AGENTS.md`, `rules/README.md`, `rules/context.md`, `rules/authoring.md`, `rules/synchronization.md`, `rules/debug.md`. Đầu vào: `OWNER-ANSWERS.md` (toàn bộ, gồm *Điểm giai đoạn 3*; mục *Điểm giai đoạn 4* chỉ để biết), `PHASE2-DECISIONS-REPORT.md`, `PHASE3A-BRD-REPORT.md`, `PHASE3B-REQUIREMENTS-REPORT.md`, `DOCS-SYNC-PLAN.md` §3.6–3.8.
>
> **Phạm vi:** Docs commit gốc `2b4da1f`, sửa 9 file (bảng cuối). Không đụng `Origins/`, `REVIEW */`, `.docx`, `Research-AI/archive/*` (4 file `D` có sẵn từ trước). **Không commit, không push.** Code đọc ở worktree `coord-1204`: `src/`, `prisma/` khớp `origin/dev` `a5f4da87f` (`git diff --stat HEAD origin/dev -- src prisma` rỗng). Một agent Explore (đọc code, không sửa) gom bằng chứng cho mục 3; các dòng chính tôi đã mở lại bằng `git grep origin/dev`/`git show origin/dev:` (đánh dấu ✔ ở mục 3).

## 1. Câu Owner giai đoạn 3 ⟹ mã sổ mới

| Điểm | Mã mới | Sửa tại chỗ (ngoặc hai chiều) | BRD | `Requiments/` khác |
| --- | --- | --- | --- | --- |
| OQ-36 — GH-4 thắng trong phiếu nhiều mục | `QĐ-127j` (3.5) | `116az`(1) thêm vế *trừ hai gói trả phí `K1`/`K2` cùng ứng dụng cho cùng người*; `126b` viết lại (vế *không chặn* hết hiệu lực) | `FR-3.2`; `OQ-36` ⟹ 10.2 | `mainflows` (bảng §0, MF-1 bước 1, bảng phiếu, `BR-05`, `BR-285`, L63), Quy trình `C-19`, `1.1`, Phạm vi 5.2, Bộ chính sách `POL-MF1` (4), giải thích kho (phiếu) |
| OQ-37 — collector gửi hằng ngày, lô ≤ 7 ngày, gửi lại khi mất mạng | `QĐ-131l` (3.14) | `101a` (chu kỳ), `74f` (dẫn), ghi chú `QĐ-131` | `FR-4.19`, 3.1 bảng phạm vi, `FR-4.1`, `OQ-27` (10.3), thuật ngữ *Bản tổng hợp định kỳ*; `OQ-37` ⟹ 10.2 | `mainflows` đã đúng (17:00) |
| OQ-38 — AI điền sẵn thuế in vào *không khấu trừ*, người nộp/Finance sửa được theo chứng từ | `QĐ-128m` (3.10) | `60a`, `128a` (tiêu đề + câu), `112e` | `FR-5.13`(3); `OQ-38` ⟹ 10.2 | `mainflows` `BR-106`, `BR-296`; Quy trình `C-08`; Phạm vi 5.2; flow-ngân-sách 4.1, 4.3; giải thích kho (khung đầu, 5.1); `POL-SAAS` (9) |
| Phần dưới Trần chưa phân bổ không dùng trong năm | `QĐ-122j` (3.8) | `122b` (*làm rõ bởi*) | `FR-5.18`(2) | `mainflows` MF-4 B6; Quy trình 4.7, 4.14; Phạm vi 5.2; flow-ngân-sách 1.3, 5.4; giải thích kho 8A, 8D; `POL-MF4` (10) |

Mỗi mã ghi "04/12/2026, Owner, chưa GVHD/mentor xác nhận — `OQ-3x` của BRD, lượt đồng bộ tài liệu giai đoạn 3". BRD 10.1: bỏ ba dòng `OQ-36` → `OQ-38`, câu dẫn đổi thành "đã được Owner chốt — mục 10.2"; 10.2 thêm ba dòng *Đã chốt* (câu hỏi · kết quả · nguồn mã).

## 2. Điểm lệch báo cáo 3a/3b đã vá

| Nguồn | Điểm | Đã sửa |
| --- | --- | --- |
| 3a §5.5 | `QĐ-32c` còn phân tầng rủi ro phát hiện ngoài danh mục | Bỏ câu, thay "hết đối tượng (`QĐ-130a`)"; `32c` *sửa bởi `130a`*, `130a` *sửa `32c`* |
| 3a §5.6 | `QĐ-94c`(2) "trưởng phòng tạo thay được" | "chỉ chính người dùng gửi — trưởng phòng được nhắc, không tạo thay (`QĐ-100t`, `QĐ-135f`)"; ngoặc hai chiều `94c` ↔ `135f` |
| 3b §3.3 | `QĐ-96b` trái `127b/d` | "muốn gói khác của cùng ứng dụng ⟹ Request đổi gói *thay cho*, cấp xong tự mở thu hồi"; ngoặc `96b` ↔ `127b`, `127d`; BRD `FR-3.22`(5) sửa cùng |
| 3b §3.2 | `QĐ-111ae` tên cũ `SBF-11` | Tên Việt *Rà soát quý và điều chỉnh ngân sách trong năm* (lý do `QĐ-122a`), giữ tên sơ đồ tiếng Anh |
| 3b §3.13 | Bộ chính sách `1.3-07` còn `K1` năm | "`K1` chỉ kỳ tháng — gói `K1` năm chỉ còn cho quyền đã có", căn cứ thêm `QĐ-129f`; dòng lịch sử 1.3 ghi vá 3c |
| 3a §5.4 | BRD `FR-5.15`(6) trái `QĐ-122h`(1) | BRD: tài liệu phiên bản cho trưởng phòng **từ khi Người duyệt chi *Duyệt***, danh sách phiên bản **đã duyệt**; sổ: `93j`(3), `100p` sửa theo, ngoặc *sửa bởi `122h`* ↔ `122h` *sửa `93j`(3), `100p`* |
| 3b §5 | Ví dụ `MF-4` 2027 lệch số | Thống nhất theo bộ số `mainflows.md` (đã tính lại bằng Python ở 3b, đúng luật v2): Trần 2.000 → 1.900, kho 100, TK 300+20, KT 800+60 ⟹ trả về ⟹ 830+70, KD 300+0, HC 180+10, tổng 1.710, chưa phân bổ 90; quý 2 TK 168/135/5 % ⟹ 309,8 *Vàng*, còn lại 17; tháng 10 KT trần 20 % × 70 = 14 chặn, `ASK` 20 từ HC (180 → 160 ≥ sàn 110), KT 830 → 850. Sửa Quy trình 4.6 (bảng), 4.7, 4.12, 4.14; flow-ngân-sách 1.3, 2.3, 5.4 (viết lại theo bộ số này, KT quý 2 thêm số nhất quán: 430 / 380 / 10 ⟹ 839 *Vàng*); giải thích kho 3N, 8A → 8D. Tôi đã cộng/trừ lại từng số trong bảng mới |
| 3b §3.4 | `QĐ-98g` "`SBF-08` gọi `SBF-18`" trái `114ar` | `98g`: `SBF-08` không gọi, bước đóng là kết cục kèm tệp (`114ar`, `130b`); Phạm vi 5.2 sửa danh sách nơi gọi |
| 3b §3.5 | `126b` cạnh GH-4 | Đóng bằng `QĐ-127j` (mục 1) |
| 3b §3.7 / 3a §5.8 | `QĐ-135b` "Request gia hạn" | Viết lại theo code (mục 3.5): Request tiếp tục không vào `KPI-2` chính, báo riêng, tính tới lần duyệt cuối — khớp `116ba`; BRD `KPI-2` vốn đã đúng |
| 3a §5.9 | `QĐ-121e` nhãn *(sau demo)* mơ hồ | "cả ba nguồn … — phần ba nguồn này làm *(sau demo)*" (theo cách đọc của giai đoạn 2/3a) |
| 3b §3.9 | `QĐ-130e` "hai danh sách"; ai mở `NO_ASSIGNMENT` | `130e`: hồ sơ thành viên workspace (`NO_ASSIGNMENT`, `UNMATCHED_IDENTITY`) và hồ sơ ngoài quy trình còn lại; `130d`: **hệ thống tự mở** (mục 3.6) |
| 3b §3.11 | `114d` ↔ `135a`; `114ai` ↔ `132a`; `82n` ↔ `128c` | `114d` lỗi API theo `Accept-Language` (*sửa bởi `135a`*); `114ai` tệp **bắt buộc** (*sửa bởi `132a`*); `82n` thêm câu `NO_PRICE` (`128c`, con trỏ *làm rõ* có sẵn). `115j` ↔ `127e`: câu `115j` đã nêu giới hạn `127e` — không đổi |
| 3b §3.12 | `QĐ-53b` không nói `BM-07` đã bỏ | Thêm "`BM-07` … đã bỏ — `QĐ-130b`" |
| mainflows §5.1 | L59–L63 (chỗ sổ lệch) | Đánh *Đã vá 04/12* / *Đã chốt 04/12* kèm mã |

Sổ mục 2 (bảng tra nhanh): số mã `122` 9, `127` 10, `128` 12, `131` 11, `135` 13; cột *Sửa mới nhất bởi* cập nhật cho `QĐ-32`, `45`, `60`, `62`, `65`, `94`, `107`, `114`, `126`. Mục 6: ghi chú `QĐ-121` (bỏ câu "M-10/M-13/M-15 … không ghi mã", ghi lượt vá 3c), `QĐ-122`, `127`, `128`, `131` (bỏ "`QĐ-101a` giữ nguyên"), `135`. Mục 7: dòng 04/12 thêm một câu lượt vá 3c (giữ 5 lượt). BRD giữ **4.20**, dòng lịch sử 4.20 thêm câu "Vá giai đoạn 3c cùng ngày"; Phạm vi 2.16, Quy trình 1.15, `mainflows` bản 04/12, flow-ngân-sách bản 2, giải thích kho bản 3, Bộ chính sách 1.3 cùng cách (không tăng số bản — cùng ngày, chưa nộp).

## 3. Sự thật code `origin/dev` (ghi theo code; ✔ = tôi đã tự mở lại dòng đó)

1. **`QĐ-123e` — tỷ lệ > 10 % tính riêng từng thuê bao/lô, không trên cả kho.**
   - `K2`: `src/modules/budgets/shared-pool-line/shared-pool-line-label.policy.ts:180` ✔ `exceedsIdleRatioThreshold: excessIdleSeatDays * 10n > cost.paidSeatDays` — tử số là seat-ngày *Trống* vượt mức tối thiểu của hãng (`:168-169` ✔), nhóm theo thuê bao (`shared-pool-line-facts.service.ts:77-86`).
   - Lô `K4` mua cho Request, mỗi lô riêng: `src/modules/budgets/shared-pool-line/license-lot-cost.policy.ts:190` ✔ `exceedsThreshold: idlePreTaxMinor * 10n > totalPreTaxMinor` (chưa thuế).
   - Người nhận việc kho: IT phụ trách thuê bao/lô, không dùng được ⟹ Super Admin — `shared-pool-line-alert.service.ts:63-66` ✔. Hạn 5 ngày làm việc `stock-idle-task.policy.ts:4` ✔; mã `STOCK_IDLE_TASK_OPENED` `stock-idle-task-opening.service.ts:57` ✔, `STOCK_IDLE_TASK_OVERDUE` `:92` ✔ (ngày đầu sau hạn rồi mỗi Thứ Hai — `stock-idle-task.policy.ts:10`).
   - Ghi vào: `QĐ-123e`, `QĐ-103k` (sổ); BRD `FR-5.2`(2), `FR-5.10`, `FR-5.17`(7), bảng thông báo, thuật ngữ; `mainflows`, Quy trình, Phạm vi, giải thích, FAQ.
2. **`QĐ-135i` — người nhận thông báo ngân sách v2** (mã là chuỗi trong `src/modules/notifications/public/notifications.types.ts`, `InAppNotification.code` là `String`):
   - *Chuyển* đã thực hiện `BUDGET_ADJUSTMENT_TRANSFERRED` — Người duyệt chi + trưởng phòng hiện tại của cả hai Cost Center: `budgets/adjustment/budget-adjustment-notifier.service.ts:25-37` ✔.
   - Đề nghị *Chuyển* gửi `…_REQUEST_SUBMITTED` ⟹ Finance (`:50-57` ✔, không có Finance thì không báo ai); trả lời `…_REQUEST_ANSWERED` ⟹ trưởng phòng đã gửi (`:66-69` ✔).
   - Phiên bản được duyệt (*chờ ban hành*): **không có mã riêng**, dùng `BUDGET_VERSION_DECIDED` ⟹ Finance + trưởng phòng (`budgets/budget/budget-notifier.service.ts:187-199` ✔); ban hành `BUDGET_VERSION_ISSUED` ⟹ trưởng phòng (`:205-209` ✔). Không có nhắc Finance ban hành.
   - Rà soát quý: `BUDGET_REVIEW_DUE` ⟹ Finance khi quý chưa ký (`budgets/review/reminder/budget-review-quarter-ask.service.ts:30-41` ✔); `BUDGET_QUARTER_REVIEW_HEAD` ⟹ trưởng phòng hôm nay của mọi Cost Center có ngân sách năm (`:62-73` ✔).
   - Rà soát kho: mục 3.1.
3. **`QĐ-135j` — tác vụ nộp hóa đơn kỳ: chưa có trong `origin/dev`** (grep `InvoicePeriodTask|INVOICE_PERIOD|invoiceTask` rỗng; kỳ thiếu chỉ tính khi đọc — `purchase-invoice-missing-periods-query.service.ts:31-36`). Người nhận ghi theo **SPEC gói hóa đơn kỳ** `docs/reviews/packages/invoice-period-2026-12-04/SPEC.md` T-4, T-5, T-10 (dòng 61, 62, 67) và S1.6 (dòng 145-147) — Owner P-4, P-7: `K2` ⟹ IT phụ trách thuê bao; `K1` ⟹ IT đang làm cho phòng của Request (phụ trách phòng, không thì người làm thay tạm); lô `STOCK` ⟹ IT phụ trách lô; lô `REQUEST` ⟹ IT đang làm cho phòng của Request; không ai dùng được ⟹ `INVOICE_TASK_UNASSIGNED` báo Super Admin; mỗi người nhận một lần mỗi loại; bị trả lại không báo lại.
4. **`QĐ-121f` — lời mời chưa nhận: chưa code** (grep `invite|INVITE_|unaccepted|14 days` trên `src`, `prisma/models` không có; `AUTH_INVITATION_TTL_SECONDS` ở `infrastructure/config/env-schema.ts:108` là lời mời tài khoản ứng dụng, khác). `REVOCATION_DUE_WORKING_DAYS`/`overdueRecipientsOf` của SPEC tool-vendor 2.2 §7 (`SPEC-2.2.md:208-211`) **cũng chưa có trong `src/`**. Vì vậy tôi lấy **mẫu đã code gần nhất trên cùng tác vụ cấp**: nhắc quá SLA cấp `GRANT_SLA_REMINDER` ⟹ IT Admin đang làm cho phòng, không có thì Super Admin — `src/modules/requests/sla/step-sla.policy.ts:181-197` ✔ (`grantRecipientsOf`), cộng người thụ hưởng theo `QĐ-62j`. **Suy ra, chờ code xác nhận** — ghi rõ như vậy trong `QĐ-121f`. Khác với mẫu SPEC-2.2 §7 (người đã nhận ⟹ IT phụ trách phòng ⟹ mọi IT Admin, **không** Super Admin) — nếu Owner muốn theo SPEC-2.2 thì đổi một câu.
5. **Thời hạn lưu tệp bằng chứng IT: không có hạn xóa.** DB chặn xóa: `prisma/migrations/20261022130000_document_final_key_and_expiry/migration.sql:25` ✔ `RAISE EXCEPTION 'A document is never deleted'`; tệp gắn hồ sơ chủ bằng giá trị (`prisma/models/catalog.prisma:622-624`), không cascade. Job dọn duy nhất: khai tải lên bỏ dở quá 24 giờ — `catalog/contract/document.service.ts:42` ✔ `UPLOAD_ABANDONED_AFTER_MS`, `document.repo.ts:90`. ≤ 3 tệp `catalog/public/catalog.types.ts:278` ✔; cỡ `DOCUMENT_MAX_SIZE_MB` mặc định 10 (1–50) `operating-parameters/parameter-definitions.policy.ts:258-262` ✔. Ghi vào `QĐ-132f`, BRD 7.5.
6. **`KPI-2` (cho `QĐ-135b`)**: `src/modules/requests/timing/request-timing-summary.policy.ts:212-222, 245-248` ✔ — `RENEWAL` (Request tiếp tục) loại khỏi số chính, báo riêng `renewals { count, medianApprovalSeconds }`; thời gian duyệt tới lần duyệt cuối (`access-request.policy.ts:321-331`).
7. **`NO_ASSIGNMENT` (cho `QĐ-130d/e`)**: hệ thống tự mở khi IT xác nhận tệp nhập của hãng, trong cùng giao dịch — `usage/vendor-import/confirmation/vendor-import-people.service.ts:131-133, 184`, `usage/vendor-account-review/vendor-account-intake.service.ts:45, 60`; không có route tạo tay (`vendor-account-discrepancies.controller.ts:48, 68`). Hai danh sách: `GET /vendor-account-discrepancies` (chỉ `IT_ADMIN`, `:49`) và `GET /out-of-process-cases` (`FINANCE`, `IT_ADMIN`, `out-of-process-cases.controller.ts:88-89`).
8. **Phần dưới Trần chưa phân bổ (cho `QĐ-122j`)**: chỉ `TRANSFER` — `budgets/adjustment/budget-transfer-confirmation.service.ts:78` ✔ `if (body.kind !== 'TRANSFER') throw new BudgetAdjustmentKindRetiredError`. Khớp câu Owner "giữ như code".

## 4. Bộ sơ đồ ghi vào sổ 3.16 (mục 4 của đề bài)

`QĐ-135k` 7 SM lõi (M-13) · `QĐ-135l` ERD Conceptual 24 thực thể (liệt kê đủ tên, không Contract) / Logical khoảng 35 bảng (29 bảng lõi liệt kê đủ + `contracts`, `license_keys`, `access_request_lines`, `budget_review_periods`, bảng tác vụ hóa đơn kỳ, `policies`; gate 28–35), có bảng AI (M-14, M-15) · `QĐ-135m` FDD 7 nhánh ~25 lá (M-10) · `QĐ-135n` Luật vẽ sơ đồ (6 điểm của *Luật vẽ sơ đồ*). Sửa theo: `QĐ-45b`, `QĐ-65a` (*sửa bởi `135l`* — bản v5.2 21 thực thể ghi là bản trước khi vẽ lại), `QĐ-107a` (*làm rõ bởi `135k`, `135l`*). BRD dẫn mã: 5.12.3 (thay "Owner 04/12 — M-13" bằng `QĐ-135k`), mục 11 (`QĐ-135k` → `QĐ-135n`), bảng tài liệu liên quan (`QĐ-135k`).

## 5. Kiểm (output thật, chạy sau lần sửa cuối)

```text
$ python Diagrams/tools/check_links.py
ok links checked=696 anchors checked=182 broken=0          (exit 0)

$ python BE-UserStory/tools/check_links.py <9 file đã sửa>
checked 358 relative links, 0 broken                        (exit 0)
```

- **Con trỏ hai chiều:** 21 cặp tôi thêm/sửa (`116az↔127j`, `126b↔127j`, `96b↔127b/127d`, `101a↔131l`, `60a↔128a/128m`, `112e↔128m`, `128a↔128m`, `122b↔122j`, `93j/100p↔122h`, `32c↔130a`, `94c↔135f`, `62j↔121f`, `114d↔135a`, `114ai↔132a`, `45b/65a↔135l`, `107a↔135k/135l`) — mỗi chiều có đúng 1 lần. Script so toàn sổ HEAD ↔ bản sửa: không có lệch mới (1 báo cáo giả của `101a` vì ngoặc của mã này không mở bằng chính mã — đã kiểm tay, con trỏ có).
- **Mã trích tồn tại:** 378 mã `QĐ` trong các dòng thêm/sửa của 9 file: mọi mã có định nghĩa, trừ 6 chữ cái để trống có chủ ý (`122i`, `126a`, `126i`, `128i`, `131j`, `135d` — nằm trong ghi chú `QĐ-121` có sẵn). Mã thuộc mục 5 xuất hiện chỉ ở ngoặc lịch sử/ghi chú có sẵn trên dòng tôi sửa.
- **Mã mới:** 8 (`122j`, `127j`, `128m`, `131l`, `135k` → `135n`), đúng chỗ theo chủ đề (3.8, 3.5, 3.10, 3.14, 3.16).
- **Bảng Markdown:** script đếm cột mọi dòng bảng mới/sửa ở 9 file — 0 lệch.
- LF giữ nguyên, 0 ký tự CR. Không chạy `flowkit`, `check-erd-consistency.py`, `check-rules.mjs` — lượt này không sửa sơ đồ/ERD/rules (bước 1, 3, 4 của `docs-sync-check` không có tác động).
- `git status --short` Docs: `M` 9 file dưới; 4 file `Research-AI/archive/*` vẫn `D` như trước.

| File | +/− dòng |
| --- | --- |
| `Decisions/project-decisions.md` | 69 / 61 |
| `Decisions/Bộ chính sách khởi tạo.md` | 5 / 5 |
| `Requiments/BRD - …md` | 31 / 31 |
| `Requiments/mainflows.md` | 21 / 21 |
| `Requiments/Quy trình và chính sách theo main flow.md` | 18 / 18 |
| `Requiments/Định nghĩa phạm vi & nghiệp vụ.md` | 5 / 5 |
| `Requiments/giai-thich-flow-ngan-sach.md` | 38 / 36 |
| `Requiments/giai-thich-kho-gia-han-chi-phi-ngan-sach.md` | 39 / 36 |
| `Requiments/Các câu hỏi có thể sảy tới.md` | 1 / 1 |

## 6. Còn mở

**Cần Owner quyết (không tự chọn):**
1. **Lãnh đạo cắt ngân sách giữa năm** — bỏ *Giảm Trần năm* nhưng chưa có luật thay (3b §3.1); giải thích kho ghi "làm ngoài hệ thống" là câu cũ, chưa có mã.
2. **Request mới cho gói `K1` năm cũ còn trong danh mục** (`QĐ-129f`): code **không chặn**, bắt kỳ đúng 12 tháng — `src/core/term-limit.ts:99, 134, 138`; `SUBSCRIPTION.K1_MONTHLY_ONLY` chỉ chặn ghi thuê bao (`catalog/subscription/pool/subscription-pool.policy.ts:47-51`). Sổ chỉ nói "chặn khai gói `K1` năm mới".
3. **`QĐ-131d` khi người nghỉ dài bị ghi nghỉ việc:** sổ "bàn giao vẫn đóng như cũ"; SPEC-2.2 §6 (`:174-175`) giữ `PAUSED` tới khi `G2` thay thế; code chưa có tạm dừng do nghỉ dài, nay đóng `OUT_OF_SCOPE` (`optimization/usage-rules/usage-rules-seat.service.ts:185-195`).
4. **Người nhận nhắc lời mời (`QĐ-121f`)**: đang ghi theo mẫu SLA cấp (có Super Admin); mẫu SPEC-2.2 §7 không có Super Admin — chọn một khi code.

**Lệch code ⟹ sổ/BRD (ghi để BE/Owner biết, sổ không đổi luật):**
5. Ngưỡng 10 % tỷ lệ *Trống* là **hằng số** trong code (`* 10n`, không có tham số trong `parameter-definitions.policy.ts`), trong khi `QĐ-103k`, `QĐ-115an`, BRD ghi "tham số Finance sửa".
6. `QĐ-108g` tệp phiếu báo lỗi SaaS tự xóa sau 90 ngày — code không xóa tài liệu nào (trigger mục 3.5).
7. Không có thông báo nhắc Finance ban hành phiên bản *chờ ban hành*; mã cũ `BUDGET_ADJUSTMENT_REQUESTED/DECIDED` còn trong danh mục nhưng không nơi nào phát (`notifications.types.ts:161-162`).
8. Super Admin xem hai danh sách hồ sơ (`QĐ-130e`): route đọc hiện chỉ `IT_ADMIN` / `FINANCE, IT_ADMIN` (mục 3.7).
9. Quyền xem phiên bản của trưởng phòng theo `QĐ-122h`(1): chưa đối chiếu code đọc phiên bản (chỉ thấy thông báo `BUDGET_VERSION_DECIDED` gửi trưởng phòng ở cả *Duyệt* lẫn *Trả về*).

**Chưa xác minh:** comment Prisma `RETIRED` còn "Business Owner" (code, ngoài phạm vi); `rules/domain-guardrails.md`, US, sơ đồ, ERD chưa đồng bộ (giai đoạn sau); bộ số giải thích kho 3.4 "ca kiểm của spec" (132 tr) giữ — đã ghi là số giả định khác 8B; không đọc lại toàn văn các file lớn, chỉ sửa theo grep khái niệm + điểm báo cáo.
