# Báo cáo tổng hợp EGM — Gói A dọn code (`don-code-2026-12-12`, SPEC 2.0 / PLAN 2.0 / PROMPT pha A + pha B)

> 13/12/2026. Chế độ: Uninterrupted, Stage 5 → 9. Target: `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/TARGET-don-code-2026-12-12.md` (FeatureRange
> L1–206 = SPEC, DetailedRange L207–310 = PLAN + 2 prompt). Đối chiếu code `origin/dev` `24416dd7f` + DB VPS chỉ đọc 13/12 (Elephant).
> Báo cáo stage: [zoom_out](zoom_out_report.md) · [comprehension](comprehension_report.md) · [critic](critic_report.md) ·
> [intermediate_zoom_out](intermediate_zoom_out_report.md) · [implementation_readiness](implementation_readiness_report.md).
> 13 reviewer: Stage 5–6 kế thừa model phiên (Opus), Stage 7–9 Sonnet (luật CLAUDE.md áp từ Stage 7). Không reviewer nào lỗi.

## Kết luận

**Chưa giao Neon được.** 6 Blocker: 3 lỗi đúng-sai về code (xóa thứ đang dùng), 1 lỗi migration chắc chắn chặn deploy pha B, 2 lỗi prompt làm
Neon chạy qua đêm không xong. Gốc chung: kiểm kê 0.4 grep chuỗi nguyên văn nên bỏ sót mã dựng bằng template, và chưa kiểm đối tượng DB phụ thuộc
(CHECK, trigger, FK) hay test bị ảnh hưởng. Phần lớn rủi ro tập trung ở tầng DB, nơi lợi ích gần 0 cho buổi bảo vệ.

## 🔴 Blocker

| # | Việc | Trích dẫn target | Bằng chứng | Nguồn |
| --- | --- | --- | --- | --- |
| B-1 | **X-3 sai: 6/7 câu `SPEND.SUPPLEMENT_*` đang dùng** ⟹ chỉ xóa `AI.NO_ASSIGNED_STEPS` | §3 X-3 "7 câu thông báo lỗi không mã nào dùng" | `spend.http-errors.ts:69` `` `SPEND.SUPPLEMENT_${error.reason}` ``; `spend.errors.ts:34-41` (Elephant đã đọc) | S9-CD B1 |
| B-2 | **X-2 sai: `APP_USER.PASSWORD_CHANGED/RESET` đang được ghi** ⟹ tiền đề D12-27 sai; giữ 2 mục, chỉ xóa 4 | §3 X-2 "6 hành động audit không nơi ghi" | `credential-change.service.ts:14,68` (Elephant đã đọc); gate `audit-action-catalog.gate-spec.ts` case N3 | S9-CD B2 |
| B-3 | **X-8 `RE_EXECUTION`: xóa riêng TS lỗi typecheck + đổi contract request** ⟹ xóa cả DB (§4.2) hoặc giữ cả hai | §3 X-8 "Không (chưa bao giờ trả ra)" | `licensing.prisma:242`; `provisioning-task-reason.repo.ts:12,30`; `provisioning-revocation-open.integration-spec.ts:213` | S5-ZO M-5, S7 xác nhận, S9-CD B3 |
| B-4 | **Pha B chắc chắn `P0001`**: luật "không null" chặn 6 cột boolean `NOT NULL DEFAULT false` (VPS: mọi dòng `false`, 0 `true`) | §4.4 "từ chối … nếu có dữ liệu thật — giá trị không null, trừ…" | VPS 13/12 (mục C Stage 5); `catalog.prisma:152-154`, `requests.prisma:167,403,479` | S5-CAT F1, S6 M5, S7-Style 5 |
| B-5 | **Prompt: lệnh nightly thiếu / dễ xanh giả** — đúng: `gh workflow run nightly.yml --ref chore/don-code -f ref=<SHA 40 ký tự HEAD>` | Luật 8 "nightly với SHA đủ 40 ký tự" | `.github/workflows/nightly.yml:52` `ref: ${{ inputs.ref \|\| 'dev' }}` | S9-IR B1, S9-Style B1 |
| B-6 | **Prompt: "dừng" mâu thuẫn + không quy trình khi CI đỏ + không vị trí tệp báo cáo** | Luật 6 "dừng mục đó, ghi `D-n`" vs luật 10 "Chỉ dừng khi…"; "PROGRESS.md … trên nhánh của bạn" | `quy-trinh-code-ai.md` mục 7 (`FIX-TEST-<làn>.md`) chưa được dẫn | S6 M3/M9, S9-IR B2–B4, S9-Style B2 |

## 🟡 Major

| # | Việc | Trích dẫn target | Nguồn |
| --- | --- | --- | --- |
| M-1 | **Tạo lại enum §4.2 rủi ro cao, lợi ích 0**: CHECK `access_requests_state_not_retired_check` niêm phong sẵn (VD-13 không dựng được), trigger `access_requests_queue_clock`, partial index, CHECK `ApprovalDeciderRole` NOT VALID, default mảng + GIN `OffboardingRoleFlag` — plan không nêu ⟹ coder dừng R10. Đề xuất bỏ phần DB (chỉ xóa TS) — **trái D12-29/D12-35, cần Owner** | §4.2 "migration đổi tên kiểu cũ…" | S5-ZO M-1, S7, S8, S9-CD M1 |
| M-2 | **Giữ/xóa chồng nhau**: §2 giữ `HANDOVER_CONFIRMATION_DUE/OVERDUE`, §4.1 xóa `handover_duties` + 3 enum; QĐ-110g/BRD 1607, 2166 đã bỏ luồng ⟹ Owner chốt lại D12-26 cho 2 loại này | §2 "4 loại thông báo chờ kiểm luật" | S5-CAT F3, S5-ZO M-4, S6 M6, S7 |
| M-3 | **FK thiếu**: `applications.retirement_confirmation_id` → `application_retirement_confirmations` + CHECK + trigger; code ghi `null` (`application.repo.ts:193`) và đọc | §4.1 `…_catalog_drop_business_owner` | Elephant VPS mục C, S7, S8 |
| M-4 | **Test bị ảnh hưởng không liệt kê** (35 tệp / 14 bảng; test `debt`, `loginEmail`, X-14, X-12 ghi giá trị cũ) + luật "không sửa kỳ vọng" ⟹ coder kẹt; CI chỉ ở cuối. Cần luật test + danh sách Modify/Delete + mốc CI | Luật cứng 3; R13 | S5-ZO M-2, S9-CD M3/M6/M9/M11, N5 |
| M-5 | **X-4 bỏ route**: route giữ có chủ ý (`openapi.json:65876`, `budget-adjustment.controller.ts:226-227`), 3 test 409 + 8 điểm chạm ngoài "Nơi"; chốt 404 (không có quy ước 410); FE không gọi (K-5) | §3 "Lưu ý X-4" | S7-Design, S9-CD M4 |
| M-6 | **X-5 dây chuyền**: `AdjustmentKind` còn 3 kiểu cũ ⟹ nhánh rơi `as string`; mã mồ côi `unallocatedOf`, `OVER_UNALLOCATED`, `lowerCeiling`… ngoài SPEC ⟹ quyết định thu hẹp kiểu / xóa dây chuyền | §3 X-5 | S9-CD M5 |
| M-7 | **`TEST-ONLY` (29 mục) dựa phán đoán**, gồm logic tiền (`runningUncommittedByCostCenter`, `applyToMonth`, `lateGrantShare`, `revocationEndsOn`), cơ chế kiểm chữ (`templateVariables`), gate (`DYNAMIC_ACTION_FAMILIES`), bảo mật (`verifyConfirmationCode`) ⟹ mặc định giữ | §3.1 "TEST-ONLY: đọc từng hàm…" | S5-ZO M-3, S6 M10, S9-CD M10 |
| M-8 | **X-14 ngầm xóa dữ liệu** `parameter_values` (trái luật 6, bất biến bảng) ⟹ bỏ mệnh đề | X-14 "+ dòng giá trị đã lưu…" | S5-CAT F4, S6 M2 |
| M-9 | **`@ignore` §4.3**: cột FK có quan hệ hai phía (`budgets.prisma:597`, `catalog.prisma:143`, `requests.prisma:606`); `from/to_job_title_name` đã `@ignore` sẵn; cột "history only" khác không có; thiếu `prisma:generate` ⟹ VD-15 pass giả | §4.3 | S5-CAT F5/F6, S5-ZO M-7, S7, S9-IR M5 |
| M-10 | **Không tách được an toàn**: một PR gộp code rủi ro thấp + migration rủi ro cao trên đường găng Đợt 1; pha A thiếu Deploy condition / Way back. Đề xuất A1 (code) / A2 (bảng) / hoãn pha B — **trái D12-39/D12-40, cần Owner** | §1, §4.1 | S5-ZO M-2, S7-Design, S8 |
| M-11 | **Migration**: tên `YYYYMMDDHHMMSS_` sau `merged-migrations.txt` (gate `migration-order`); skill `create-migration` bảo `db:migrate:dev` trái prompt; mẫu có sẵn chưa trỏ (`20261103160200_organization_drop_projects`, `20261110030100_k4_key_pool`, `test/support/migration-history.ts`) | R10–R12, prompt "Skill" | S9-IR M7/M8, S9-CD M2 |
| M-12 | **Lệnh sai/thiếu**: `pnpm lint (tệp đã sửa)` không có — đúng `pnpm exec eslint <file…>`; bộ kiểm sau mỗi task; task nào sinh `openapi.json` | §6, luật 7 | S9-IR M9/M10 |
| M-13 | **Văn bản gây hành động sai**: "không vùng cấm" vs X-9 "ngoài vùng Đợt 1"; "không agent con" vs `prisma-migration-reviewer`; ai mở PR, ai xác nhận deploy pha B; X-9 trùng X-11 (65 → 63); D12-35/36 chưa ghi bị D12-39 ghi đè | §1, X-9, prompt | S6 M1/M7/M8, S7, S9-CD M8 |
| M-14 | **Contract FE thiếu trong §7**: X-14 `GET /operating-parameters`, X-12/X-16 enum OpenAPI, X-8; FE ngừng gửi `debt`/`loginEmail` trước deploy BE | §7 | S5-CAT F8, S7-Struct S-5 |
| M-15 | **`RevocationHookRefusedError` là điểm mở rộng công khai** (`licensing/public/licensing.errors.ts:432-446`), không phải lỗi chết thường | X-10 | S9-CD M7 |
| M-16 | **Đồng bộ Docs**: xóa `INVITATION_*` (QĐ-62j còn hiệu lực, BRD FR-2.5, FR-8.2) cần QĐ mới | X-14, §7 | S5-ZO M-6 |

## 🟢 Nit (gom)

Style "kiểm"/"⟹" nhiều nghĩa, trộn Anh–Việt, bảng dày, lịch sử phiên bản ở đầu, thứ tự X-9/VD-9 (S6 N1–N14, S7-Style 7–15, S9-Style 17–26);
thiếu Alternatives/Risks/Rollback/Problem Statement theo chuẩn feature-spec (S7-Struct S-1…S-3 — **S8 đề nghị hạ Nit**, gói chỉ xóa); `BudgetLineType`
mồ côi; `lock_timeout` cho migration enum; README module; `announced_at` 11 ⟹ 13 dòng; `ApprovalDeciderRole.CONFLICT_SUBSTITUTE` chưa kiểm; INVENTORY
thiếu bảng bằng chứng Q8; pha B test support SQL thô vỡ khi DROP; định dạng `D-n`; plugin skill có thể không có trong phiên Neon.

## Phát hiện bị bác / đã kiểm sai

| Phát hiện | Kết luận Elephant |
| --- | --- |
| `plan_term_opinions` "còn được code đọc" (S7-Design) | Chỉ là comment (`plan-terms.repo.ts:34`) |
| `delegated_batch_id` "nằm trong chỉ mục" (S7-Design) | Không có `@@index` trong Prisma |
| Catalyst F2: đưa vị từ vào `ops:preflight` | S8 bác: code mới ngoài phạm vi; điều phối chạy kiểm VPS chỉ đọc trước merge là đủ |
| S7-Struct S-1 mức Blocker | Hạ Major/Nit: Owner đã chốt các lựa chọn, thiếu lập luận không phải thiếu quyết định |

## Lựa chọn Owner phải chốt trước khi sửa gói

1. **Hình dạng gói** (M-10): giữ một PR như D12-39 · hay tách A1 code (giao ngay) + A2 xóa 14 bảng (PR riêng) · hay A1 + hoãn toàn bộ DB.
2. **Pha B xóa cột** (B-4, M-9): sửa luật chặn theo vị từ từng cột và giữ · hay hoãn sau bảo vệ (trái D12-40).
3. **Tạo lại enum §4.2** (M-1, B-3): làm đủ (liệt kê CHECK/trigger/index) · hay chỉ xóa TS, giữ giá trị DB (trái D12-29/35); `RE_EXECUTION` theo cùng.
4. **`HANDOVER_CONFIRMATION_*`** (M-2): xóa theo QĐ-110g · hay rút `handover_duties` khỏi gói.
5. **X-2 mật khẩu** (B-2): giữ 2 hành động audit (code đang ghi) — sửa D12-27.
6. **`TEST-ONLY`** (M-7): mặc định giữ cả 29 · hay xóa trừ nhóm tiền/bảo mật/gate.
7. **X-5 dây chuyền** (M-6): thu hẹp kiểu + xóa mã mồ côi · hay chỉ xóa nhánh, giữ phần còn lại.
8. **X-4 route** (M-5): bỏ (404) · hay giữ route 409 như lý do OpenAPI.
9. **`RevocationHookRefusedError`** (M-15): xóa · giữ.

## Ma trận truy vết (phát hiện gốc → việc)

| Gốc | Việc | Gốc | Việc |
| --- | --- | --- | --- |
| S5-CAT F1 | B-4 | S6 M8 | M-13 |
| S5-CAT F2 | bác (S8) | S6 M9 | B-6 |
| S5-CAT F3 | M-2 | S6 M10 | M-7 |
| S5-CAT F4 | M-8 | S6 N1 | M-13 |
| S5-CAT F5, F6 | M-9 | S7-Design Alternatives | Nit (S8) |
| S5-CAT F7 | Nit | S7-Design X-4 | M-5 |
| S5-CAT F8 | M-14 | S7-Design rollback | M-10 |
| S5-ZO M-1 | M-1 | S7-Design D12-35/36 | M-13 |
| S5-ZO M-2 | M-4, M-10 | S7-Design @ignore | M-9 |
| S5-ZO M-3 | M-7 | S7-Struct S-1…S-3 | Nit |
| S5-ZO M-4 | M-2 | S7-Struct S-4…S-9 | M-10, M-13, M-14, B-6 |
| S5-ZO M-5 | B-3 | S7-Style 1–6 | M-13, Nit |
| S5-ZO M-6 | M-16 | S9-IR B1 | B-5 |
| S5-ZO M-7 | M-9 | S9-IR B2–B4 | B-6 |
| S5-ZO M-8 | Nit | S9-IR M5 | M-9 |
| Elephant VPS (FK) | M-3 | S9-IR M6, M7, M8 | M-4, M-11 |
| S6 M1 | M-13 | S9-IR M9, M10 | M-12 |
| S6 M2 | M-8 | S9-IR M11 | M-5 |
| S6 M3 | B-6 | S9-CD B1, B2, B3 | B-1, B-2, B-3 |
| S6 M4 | M-4 | S9-CD M1, M2 | M-1, M-11 |
| S6 M5 | B-4 | S9-CD M3–M11 | M-4…M-7, M-13, M-15 |
| S6 M6 | M-2 | S9-Style B1–B3 | B-5, B-6, M-4 |
| S6 M7 | M-13 | S9-Style 4–16 | M-7, M-11, M-12, M-13, Nit |
