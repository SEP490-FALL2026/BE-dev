# Stage 8 — Intermediate Zoom Out — Gói A (don-code-2026-12-12)

Reviewer: `egm-zoom-out` (Sonnet). Đọc TARGET đầy đủ + báo cáo Stage 5, 6, 7; sự kiện DB mục C Stage 5 coi là đã xác minh.

**Kết luận:** gói đúng mục tiêu (BUG-11). Phần lớn rủi ro nằm ở tầng DB, lợi ích gần 0. Ba mảng nên bỏ/hoãn: tạo lại enum (X-16, X-12 phần DB), 28 cột (X-17 + pha B), 29 mục `TEST-ONLY` ⟹ giải quyết ~một nửa Major. Không cần thêm Alternatives/Risks, preflight, khối kiểm theo bảng.

## 1. Over-engineering

### 1a. Nên bác bỏ / hạ mức
| Phát hiện | Lý do |
| --- | --- |
| S-1 / Design: thiếu Alternatives | Owner đã chốt (D12-28, 35, 40); người nhận là AI coder cần lệnh. Hạ Nit, ghi ngoại lệ chuẩn |
| S-2, S-3: Risks, Rollback, "Xong khi…" | Gói chỉ xóa ⟹ rollback = revert PR; thêm 3 dòng Deploy condition / Way back cho pha A |
| Catalyst F2: vị từ vào `ops:preflight` | Code mới ngoài phạm vi; mục C đã chạy kiểm VPS; điều phối chạy lại một lần trước merge; giữ `P0001` |
| F1, Style 5, S-8: bảng vị từ / bảng 28 cột | Chỉ cần nếu giữ pha B |
| Comprehension: bảng thuật ngữ, N11–N14 | Neon có ngữ cảnh repo; chỉ sửa chỗ gây hiểu sai |
| Style 3, 4, 7–15 | Nit |
| S-4…S-7 | Phần lớn tự hết nếu tách A1/A2; còn lại một cột "Pha" + một dòng "X-12 và X-16 trùng §4.2" |
| Zoom-out M-6 | Việc tài liệu điều phối, một dòng §7 |
| M-8, N-4, N-6, D12-35/36 | Nit; sửa "kiểm kê 0.3", "ngoài vùng Đợt 1" |

### 1b. Thiết yếu
1. Mâu thuẫn giữ/xóa handover (F3, M-4, M6).
2. X-14 ngầm xóa dữ liệu (F4, M2) — bỏ một mệnh đề.
3. FK thiếu `applications.retirement_confirmation_id` (mục C) — migration `…_catalog_drop_business_owner` sẽ lỗi.
4. Migration enum `AccessRequestState` (M-1) — CHECK niêm phong, VD-13 không dựng được, partial index; rủi ro cao lợi ích 0.
5. Luật test chạm bảng xóa (M-2) — 35 tệp; chỉ CI cuối mới lộ.
6. X-4 route 409 có test AC-7 — LUẬT CỨNG 3 đã cho xóa "test chỉ khóa thứ đã xóa"; liệt kê tệp test; Owner xác nhận bỏ route dù `openapi.json:65876`.
7. X-8 cột contract sai (M-5).
8. Tiêu chí `TEST-ONLY` (M-3, M10) — `runningUncommittedByCostCenter` bọc logic tiền đang chạy: rủi ro lớn nhất của gói.
9. Pha B `P0001` chắc chắn (F1) — nếu giữ pha B.
10. Văn bản gây hành động sai: M1 vùng cấm, M7 agent con, M3 "dừng", M8 PR/deploy, N1 X-9 trùng X-11.
11. F7 `lock_timeout` (nếu giữ migration enum); F8 một dòng §7.

## 2. Hình dạng đơn giản hơn

- **A1 — code only, không migration:** R1–R8 + R9 thu gọn: X-1…X-8, X-10, X-11, X-13, X-14; X-12 chỉ phần TS; X-9 chỉ `DEAD`. Revert PR là quay về đủ; không `P0001`; drift không đổi; Đợt 1 tách nhánh ngay sau A1 merge.
- **Hoãn / loại:** tạo lại enum (X-16, X-12 DB, §4.2, VD-13) — loại; X-17 + pha B — hoãn sau bảo vệ (loại `PROMPT-NEON-PHA-B`, VD-15, VD-16, §4.3) — **đề xuất, cần Owner vì D12-40**; 29 `TEST-ONLY` — mặc định giữ, ghi "xem sau"; X-8 `RE_EXECUTION` — nghiêng bỏ (hoặc sửa cột contract "Có").
- **A2 — DB, PR riêng, không chặn Đợt 1: chỉ xóa bảng** (R11): rút `handover_duties`, `service_account_duty_notices` + 3 enum (giải F3/M-4 không cần mở lại D12-26); xử lý FK `applications.retirement_confirmation_id` (hoặc rút `application_retirement_confirmations`); luật test (setup/đếm ⟹ sửa setup; chỉ khóa bảng cũ ⟹ xóa); "VD-12 do CI kiểm".

## 3. Tập thay đổi tối thiểu trước khi giao (A1)

**A. SPEC**
1. Tách A1/A2; loại X-16, X-17, pha B khỏi lượt giao (mục "Hoãn sau 30/12 (tùy chọn)"); bỏ `PROMPT-NEON-PHA-B`, VD-13, VD-15, VD-16.
2. X-12: chỉ xóa hàm đổi tên `access-request.policy.ts:39-41` + bỏ khỏi union TS; không đụng enum DB.
3. X-14: bỏ mệnh đề dòng giá trị đã lưu.
4. X-9: chỉ `DEAD`; 29 `TEST-ONLY` sang danh sách ghi nhận; loại `InvocationErrorCode`, `RUN_STUCK_AFTER_MS` (đã trong X-11); đếm lại.
5. X-8: bỏ, hoặc cột contract "Có" + `revocation.policy.spec.ts:46`.
6. X-4: liệt kê 4 tệp test AC-7; chốt 404; ghi Owner xác nhận bỏ route + FE không gọi (K-5).
7. Sửa "ngoài vùng Đợt 1", "kiểm kê 0.3"; ghi D12-39 ghi đè D12-35/36.
8. §7: FE ngừng gửi `debt`/`loginEmail` trước deploy BE; `GET /operating-parameters` bớt 4 tham số.

**B. PROMPT**
9. Luật 10: "dừng cả phiên" (3 điều kiện) vs "bỏ mục, ghi `D-n`, làm tiếp".
10. Bỏ `prisma-migration-reviewer` khỏi prompt A1.
11. Nơi đặt `PROGRESS.md`, `OVERNIGHT-DECISIONS.md`; có commit vào PR không; ai mở PR, ai xác nhận deploy.
12. Một dòng: A1 không migration ⟹ quay về = revert PR; mốc CI sau R9.

**C. Điều phối:** 13. chạy lại kiểm VPS chỉ đọc cho A2 trước merge.

**D. Chỉ nếu làm A2 trong lượt này:** 14. rút handover; xử lý FK `retirement_confirmation_id`; thêm `BudgetLineType`; đổi ô "kiểm" thành luật grep + mặc định giữ. 15. luật test; "VD-12 do CI kiểm".

Còn lại (Style 3–15, Comprehension N1–N14, S-4…S-11, M-6, M-8, N-4, N-6): Nit / việc tài liệu, không chặn giao.

## Ghi chú Elephant
- "`retirement_confirmation_id` còn được code ghi/đọc nên không chết thật": code chỉ ghi `null` (`application-retirement.service.ts:100`) và đọc lại; VPS 0 dòng khác null ⟹ chết về dữ liệu, nhưng gỡ phải sửa repo + quan hệ Prisma + CHECK + trigger (phạm vi code thật, không chỉ migration).
- Đề xuất hoãn X-17/pha B và bỏ tạo lại enum **đi ngược D12-35, D12-40** ⟹ phải hỏi Owner, không tự áp.
