# Stage 6 — Comprehension Test — Gói A (don-code-2026-12-12)

Reviewer: `egm-comprehension` (chạy bằng model kế thừa — trước khi áp luật Sonnet của CLAUDE.md). Không GoldfishContext, không standard.
FeatureRange L1–206 (SPEC), DetailedRange L207–310 (PLAN + 2 prompt).

## Paraphrase — FeatureRange

- Gói dọn code chết BE của hệ thống quản lý phần mềm/giấy phép SaaS; chạy và merge **trước** "Đợt 1" (`feat/d1-so-lieu`) nên "không có vùng cấm".
- **Pha A** (`chore/don-code`, một PR) xóa code: 15 loại thông báo không nơi phát; 6 hành động audit không nơi ghi; 7 câu lỗi không mã dùng; route `POST /budget-adjustments/{id}/decision` (luôn 409); nhánh tiền 3 kiểu điều chỉnh đã nghỉ (giữ 422 `KIND_RETIRED`); "nợ 7 ngày" (`debt`); `loginEmail`; `RE_EXECUTION`; 4 lớp lỗi không ném; 2 tệp mồ côi; 65 export (`DEAD` xóa, `TEST-ONLY` đọc từng hàm); 4 tham số. Tầng DB: 14 bảng (5 migration), giá trị enum (tạo lại kiểu), cột chết chỉ `@ignore`. Migration tự từ chối `P0001`, không `down`.
- **Pha B** (PR riêng, sau khi pha A deploy VPS): `DROP COLUMN` các cột `@ignore`, xóa kiểu `PaymentFrequency`; từ chối nếu có "dữ liệu thật" trừ `override_years = '{}'` và `announced_at`.
- Danh sách giữ tuyệt đối (§2): hồ sơ ngoài quy trình, `COLLECTOR_UNLISTED`, hồ sơ thuế, 4 thông báo "chờ kiểm luật", 2 hành động audit còn dòng.
- Không đổi hành vi, trừ contract FE Owner duyệt: mất route (404), mất `debt`, gửi `loginEmail` ⟹ 422. Kiểm bằng VD-1 → VD-16 và §6. §7 việc điều phối: tài liệu API FE, FE ẩn `OUT_OF_PROCESS`/`taxEstimate`, docs, kịch bản demo.
- Lý do: `src` và schema gọn; mọi mục Owner duyệt (D12-xx), VPS 12/12 0 dòng.

## Paraphrase — DetailedRange

- PLAN pha A: 13 task tuần tự R1 → R13, mỗi task xóa ⟹ đọc diff ⟹ kiểm nhanh ⟹ commit ⟹ một dòng `PROGRESS.md`. Code trước (R1 câu lỗi … R9 export), DB sau (R10 enum, R11 bảng, R12 `@ignore`), R13 openapi + push + CI + nightly + báo cáo.
- PLAN pha B: B1 migration drop cột + bỏ field + kiểu; B2 CI và báo cáo.
- Prompt A: tài liệu đọc, nhánh từ `origin/dev` ngoài `coord-1204`, skill/agent, 12 luật cứng, báo cáo `PROGRESS.md` + `logs.txt`.
- Prompt B: bắt đầu khi pha A merge + deploy; một migration drop cột; xóa field; test VD-16, VD-11; mục `containers.md`; push, không PR, `PROGRESS-PHA-B.md`.

## Findings (không Blocker — paraphrase được cả hai phần)

### Major
- **M1.** "Không vùng cấm" (L12, header 2.0) mâu thuẫn X-9 "ngoài vùng Đợt 1" và "lượt 2" (L39) — chữ sót bản 1.1.
- **M2.** X-14 "+ dòng giá trị đã lưu… nếu bảng tham số giữ theo khóa" cần migration DML, trái luật cứng 6 ("chỉ §4.1, §4.2", "không xóa dữ liệu"); VD-14 phụ thuộc nguồn đọc của `GET /operating-parameters`.
- **M3.** "Dừng" hai nghĩa: luật 10 "Chỉ dừng khi" 3 điều kiện vs X-4 ("gate bắt buộc giữ route ⟹ dừng"), §4.3 ("NOT NULL không mặc định ⟹ dừng cột đó") — dừng phiên hay bỏ mục ghi `D-n`?
- **M4.** VD-12/13/16 là test migration tích hợp; luật 5 bắt mỗi VD ≥1 test "lệch ⟹ dừng", luật 7 + prompt B cấm `test:integration`/Docker; prompt B bắt TDD VD-16 (thấy đỏ) — không chạy được trước push; không nói xử lý CI đỏ.
- **M5.** "Dữ liệu thật" pha B có thể chặn cột NOT NULL có mặc định (`many_paid_software`, `no_independent_review`…) ⟹ luôn `P0001`; tài liệu không liệt kê kiểu/nullability từng cột.
- **M6.** §2 giữ `HANDOVER_CONFIRMATION_DUE/OVERDUE`, `VENDOR_ADMINS_BELOW_MINIMUM` trong khi §4.1 xóa `handover_duties`, `plan_workspace_admins`, X-9 xóa `WorkspaceAdminFlag`; "chờ kiểm luật" không định nghĩa.
- **M7.** Prompt A "Không agent con" (L251) vs "agent `prisma-migration-reviewer` tự soát migration" (L255).
- **M8.** SPEC nói "một PR", "PR riêng", điều kiện "ghi trong mô tả PR"; prompt cấm mở PR; không nói ai mở, ai viết mô tả, ai xác nhận "pha A đã deploy".
- **M9.** Vị trí `PROGRESS.md` (trong repo BE, có bị commit vào PR sản phẩm?) và `OVERNIGHT-DECISIONS.md` (không đường dẫn).
- **M10.** Tiêu chí `TEST-ONLY` chủ quan; SPEC "luật đã đổi" vs prompt "luật hiện hành không cần"; R9 không VD; 31 mục phụ thuộc phán đoán.
- **Thuật ngữ chưa định nghĩa (gộp):** D12-9/10/26…41 (header ghi D12-26 → D12-33; D12-30/34/38 không gắn mục); `QĐ-121m`; BUG-11; SBF-07a; DB-05, DB-15; MUT-n; D-n; Đợt 1; "lượt 1/2", "vùng cấm"; "kiểm kê 0.3"; Owner/điều phối/Neon; SaaS-Sentry; "hồ sơ ngoài quy trình", "ô dashboard IT", "Shadow IT"; "phạm vi bảo vệ"; "mục project/approval-role", "Releasing the removal…" (mẫu chỉ trỏ tới); tên skill.

### Nit
- N1: X-11 xóa tệp `invocation-error-codes.types.ts` nhưng X-9 vẫn liệt kê `InvocationErrorCode`, `RUN_STUCK_AFTER_MS` của tệp đó (đếm trong 65?).
- N2: thiếu VD cho X-8, X-9, X-13, giá trị `OffboardingRoleFlag`/`ApprovalDeciderRole` (X-16).
- N3: VD-10, VD-15 là typecheck, VD-11 là CI job, VD-9 có điều kiện "nếu có" và lệch thứ tự.
- N4: X-12 không nói xóa hay sửa hàm `access-request.policy.ts:39-41`; X-5 "nhánh tiền" không giải thích.
- N5: migration `…_catalog_drop_business_owner` cột enum ghi "kiểm"; "nếu chỉ chúng dùng" không nói xử lý khi enum còn dùng nơi khác.
- N6: R10 (enum) trước R11 (drop bảng) có thể `ALTER COLUMN TYPE` trên bảng sắp xóa.
- N7: §4.3 không nói xử lý trường quan hệ Prisma của cột FK bị `@ignore`.
- N8: luật 10 "migration gặp dữ liệu thật" không thể xảy ra khi coder không chạy trên DB thật.
- N9: luật 8 không nêu workflow nightly; không rõ `openapi.json` có commit.
- N10: prompt B "đường quay về" — SPEC §4.4 không mô tả.
- N11: §7 "Xóa `FLOWS-V4-REPORT.md`" không đường dẫn/repo.
- N12: luật 12 "SOLID… không gộp/nhồi route khi xóa" mơ hồ.
- N13: "`notification-labels.types.ts` nếu có", "`DecideAdjustmentBodyDto` nếu chỉ route này dùng", "mẫu test migration có sẵn" — không nêu cụ thể.
- N14: quan hệ pha B và Đợt 1 (thứ tự migration, tránh cột `@ignore`) không bàn.
