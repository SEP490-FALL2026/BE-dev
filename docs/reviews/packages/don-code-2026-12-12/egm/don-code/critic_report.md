# Stage 7 — Critic Review — Gói A (don-code-2026-12-12), FeatureRange L1–206

Reviewers (Sonnet, single pass): `egm-design` + `egm-structural` (standard `feature-spec-standard`), `egm-style`.

## C. Style (mới, không lặp comprehension)

### Major
1. **Điều kiện mơ hồ không tiêu chí + hành động mặc định:** L29 "`notification-labels.types.ts` nếu có"; L135 ô enum chỉ "kiểm"; L134, L136–138 "nếu chỉ các bảng này dùng" (cách xác minh? làm gì khi còn nơi dùng?); L32 "`DecideAdjustmentBodyDto` nếu chỉ route này dùng"; L123 "(+ dòng giá trị đã lưu… nếu bảng tham số giữ theo khóa — kiểm repo `operating-parameters`)" gộp điều kiện/hành động/tra cứu. Sửa: nêu cách xác minh (grep `prisma/models` + `src`) và mặc định "giữ".
2. **L46–47 tiêu chí `TEST-ONLY`:** "hàm kiểm thử có chủ ý" dễ đọc là validate; "luật đã đổi" không nói so với gì, bằng chứng gì; "nghi ngờ" không định nghĩa; câu lồng 3 tầng ⟹ tách bảng quyết định.
3. **"Kiểm" ≥ 6 nghĩa:** kiểm kê (L5), "chờ kiểm luật" (L21), "kiểm" (L135), "kiểm repo" (L123), "Ví dụ kiểm" (§5 = test), "lỗi kiểm dữ liệu" (L180 = validation), "Kiểm thử" (§6). Đề xuất từ riêng cho từng nghĩa; "chờ kiểm luật" viết lại.
4. **"⟹" nhiều nghĩa** (kéo theo, phải làm, kết quả HTTP, gây lỗi, hoãn): L35, L46, L47, L142, L149, L150, L165 (2 mũi tên liên tiếp). L46 "xóa hàm + test của nó" — "nó" mơ hồ. Thống nhất ký hiệu, khai báo đầu tài liệu.
5. **§4.4 L169–170 đọc hai cách:** "từ chối (`P0001`) nếu có dữ liệu thật — giá trị không null, trừ `override_years = '{}'`… và `announced_at`… —, rồi `DROP COLUMN`…" — dấu "—," lạ; "dữ liệu thật = không null" chặn cột NOT NULL có mặc định; "trừ" áp lên cột hay giá trị; theo cột hay bảng; "như mục project/approval-role" trỏ thứ coder không có. Viết lại thành danh sách quy tắc + ngoại lệ.
6. **§4.1 L140–142:** "trigger/hàm/chỉ mục/khóa ngoại" dùng "/" như "và"; tên mục "Releasing the removal…" bị cắt; "Không `down` (`DB-05`)" thiếu động từ, DB-05 không giải thích; "nêu bảng và số dòng" — ở đâu? Gợi ý `RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = '<bảng>: <số dòng>'`.

### Nit
7. Trộn Anh/Việt không chú thích ("Gate", "manifest", "drift", "typecheck", "fixture", "handler", "body strict"); cột "Contract FE đổi"; "ngoài phạm vi bảo vệ" (L204–205).
8. L5 "`origin/dev` `751414312`" (ghi rõ commit); L6 hai nửa câu trùng ý, mâu thuẫn nhẹ với L165 (coder vẫn tự quyết "dừng cột đó"); L11 "không còn code chết" tuyệt đối hóa; L130 khẳng định không nêu cách kiểm chứng, "quay về vẫn an toàn" lặp L149; L155 "(không có theo kiểm kê)" mơ hồ; L155 câu đảo.
9. Bảng dày: X-1 15 tên/ô, X-3 7 tên, X-7 5 mục/ngoặc; thứ tự X-10, X-11 trước X-9; VD-9 ở cuối; bảng §3.1 65 dòng sắp theo "đợt"; đường dẫn lặp.
10. Tiêu đề §5 "≥ 1 test, không sửa kỳ vọng" (kỳ vọng nào?); VD-9 "nếu có" không hành động mặc định; VD-8 "vi/en"; VD-4 giải thích nhồi trong ô; VD-12/13 "mẫu test migration có sẵn" không trỏ tệp.
11. L194 danh sách tắt "arch, rules, gates" lặp §6; "MUT-n" lần đầu xuất hiện không định nghĩa.
12. §6 L198: "→" và "+" khác nghĩa; khối mã bị ngắt dòng giữa (`git diff --stat` / `openapi.json`); placeholder `<spec đã sửa>`; "CI đầy đủ + nightly" — điều kiện xanh? Đề xuất danh sách đánh số, mỗi lệnh một dòng, kết quả mong đợi exit 0.
13. §7 L203–205: gộp 5 việc khác chủ thể; không nói coder BE có làm không; "kịch bản demo" ở đâu.
14. "Code thừa" (L3) / "code chết" (L11) / "trạng thái ma" / "cột chết" — ba thuật ngữ một khái niệm; định nghĩa một lần.
15. L6 lịch sử phiên bản (1.1, 2.0) nằm trước Mục tiêu ⟹ chuyển xuống mục "Lịch sử"; nguồn mâu thuẫn "không có vùng cấm".

## A. Design

Không Blocker; 4 Major mới + 1 Major tuân thủ standard; xác nhận 6 Major Stage 5/6; hạ M-8 xuống Nit.

### Major — thiếu "Alternatives Considered" và "Risks & Mitigations" (feature-spec-standard)
SPEC chỉ nêu một đường đi: chưa cân nhắc xóa vs giữ + 410 (X-4), tạo lại enum vs chỉ xóa TS (X-12), gộp pha A+B, xóa cột ngay vs `@ignore` hai bước. Rủi ro rải rác; thiếu mục riêng cho khóa deploy khi migration thất bại, thứ tự BE/FE (422 `strictObject`), `ACCESS EXCLUSIVE`, thứ tự migration pha B vs Đợt 1. "Mọi mục xóa đều đã được Owner duyệt" (L6–7) không thay lập luận thiết kế.

### Major — X-4 / VD-1 mâu thuẫn test hiện có; bỏ qua lý do giữ route
- `openapi.json:65876`: "The route is kept so that a client that still calls it is told why."
- Test khẳng định 409 `BUDGET_ADJUSTMENT.DECISION_RETIRED` (AC-7): `test/http/budgets/budget-adjustments.http-spec.ts:74-76`, `test/integration/budgets/budget-adjustment.integration-spec.ts:135-144`, `test/integration/budgets/budget-adjustment-decision.integration-spec.ts:149`, `src/modules/budgets/adjustment/budget-adjustment-decision.service.spec.ts` (+ `test/support/openapi-example-route-codes-budgets.ts`, `budgets/README.md` — Elephant grep). SPEC không liệt kê để xóa; "không sửa kỳ vọng" làm coder kẹt.
- Đề xuất: liệt kê test AC-7 cần xóa; ngoại lệ rõ "xóa test của hành vi đã xóa"; chốt 404/410; Owner xác nhận lại việc bỏ route (trái lý do OpenAPI) + FE không gọi (INVENTORY K-5 "cần xác nhận FE").

### Major — "quay về bản trước vẫn an toàn" chưa chứng minh cho pha A gộp
- Migration tạo lại enum trên cột đang dùng; quy ước `containers.md:588-604` "N ngừng đọc, N+1 xóa" cần hai bản phát hành, gói đặt cả hai vào một PR. Pha A thiếu "Deploy condition" / "Way back" (pha B có).
- Reviewer viện dẫn `plan_term_opinions` được nhắc ở `src/modules/catalog/plan-terms/plan-terms.repo.ts:34`. **Elephant kiểm: chỉ là comment** ("the opinions that were kept stay in `plan_term_opinions`, unread") — không có code đọc/ghi ⟹ ví dụ này không đứng; phần "thiếu Deploy condition / Way back cho pha A" vẫn đứng.
- Đề xuất: thêm Deploy condition + Way back cho pha A (chứng minh bằng grep image hiện tại không đọc 14 bảng), hoặc tách N/N+1; sửa FK thiếu `applications.retirement_confirmation_id`.

### Major — D12-35/36 ("sau Đợt 1") chưa đồng bộ với SPEC 2.0 (trước Đợt 1, D12-39)
X-9 "ngoài vùng Đợt 1" (L39); tiêu đề "kiểm kê 0.3"; D12-27 ghi 4 audit vs X-2 ghi 6 (2 mật khẩu cộng thêm cùng D12-27). Đề xuất bảng ánh xạ D12-xx → mục SPEC, ghi D12-39 ghi đè thứ tự D12-35/36.

### Major — §4.3 `@ignore` chưa xét quan hệ / chỉ mục / ràng buộc mà khẳng định "CI drift xanh"
Cột FK `budgets.prisma:597`, `catalog.prisma:143`, `requests.prisma:606` có trường quan hệ hai phía (trùng F5/N7). `access_requests.delegated_batch_id` (`requests.prisma:219`) có thể nằm trong chỉ mục — **Elephant kiểm: không có `@@index` theo cột này trong Prisma** (cần kiểm thêm chỉ mục SQL trong migration). Đề xuất kiểm từng cột: `@relation`, `@@index/@@unique/@@id`, `CHECK`/trigger; `pnpm prisma:validate` sau mỗi nhóm.

### Xác nhận Stage 5/6
Đúng và nên sửa: Zoom-out M-1 (CHECK niêm phong, VD-13 không dựng được), M-5 (contract `REVOCATION_SOURCES`), Catalyst F1 (6 cột boolean), F3/M-4 (`HANDOVER_*` vs QĐ-110g), F4/Comprehension M2 (X-14), Zoom-out M-2, M-3. Tranh luận: Zoom-out M-8 hạ xuống Nit vì VPS 13/12 đã xác nhận (cập nhật `announced_at` 13 dòng). Còn mở: `ApprovalDeciderRole.CONFLICT_SUBSTITUTE`, FK `retirement_confirmation_id`, `BudgetLineType` (N-3), `lock_timeout` (F7), FE bỏ `debt`/`loginEmail` trước deploy (F8), "không vùng cấm" vs X-9.

### Nit mới
Ô enum nhóm `catalog_drop_business_owner` ghi "kiểm"; thiếu VD cho X-8, X-9, X-12, X-13, `OffboardingRoleFlag`, `ApprovalDeciderRole`; header "pha B PR nhỏ" nhưng §4.4 một migration chặn cả pha.

### Nên giữ
§2 khớp D12-9/10; dùng lại quy ước repo; VD-1 → VD-16 cụ thể; mục xóa khớp BRD §5.14.

## B. Structural

Cây tiêu đề H1 → H2 §1–§7 → H3 §3.1, §4.1–§4.4: cấp không nhảy; lệch nội dung/thứ tự.

- **S-1. Blocker (theo chuẩn):** thiếu hẳn "Alternatives Considered" — chuẩn: "fails this standard if it proposes a single path without proving that other viable designs were considered and rejected". Điểm chọn thật: xóa route vs `410`; `@ignore` 2 pha vs `DROP` ngay; tạo lại enum vs giữ; xóa vs giữ `TEST-ONLY`. Thêm "Phương án đã loại" với lý do kỹ thuật, hoặc ghi ngoại lệ chuẩn. *(Trùng Design Major — Elephant giữ mức Major: Owner đã chốt các lựa chọn này; thiếu là thiếu lập luận, không phải thiếu quyết định.)*
- **S-2. Major:** không có mục "Rủi ro và giảm thiểu" tập trung (khóa bảng khi tạo lại enum, `P0001` đứng deploy, FE còn gửi `debt`/`loginEmail`, xung đột merge với Đợt 1).
- **S-3. Major:** không có Rollback và Điều kiện nghiệm thu ("Xong khi…"); pha B `DROP COLUMN` không đường quay về, không ghi "mất dữ liệu không hoàn tác"; không nói xử lý migration chạy dở / `P0001` giữa chừng; cách quay về nhóm X-1 → X-11.
- **S-4. Major:** §4 tiêu đề "Pha A — phần còn lại và tầng DB" nhưng chứa §4.4 Pha B và X-17 (DROP thuộc pha B); §3 không có cột Pha; §5 không gán VD cho pha. Tách H2 Pha A / Pha B hoặc thêm cột Pha.
- **S-5. Major:** thứ tự X-1…X-8, X-10, X-11, X-9; §3 có cột "Contract FE đổi", §4 **không** — X-14 đổi `GET /operating-parameters` (VD-14), X-12/X-16 bỏ giá trị enum (OpenAPI) ⟹ §7 thiếu hai thay đổi contract này. X-10 (§3) và X-13 (§4) cùng loại "lớp lỗi không ném" (D12-36) bị tách.
- **S-6. Major:** X-12 và X-16 cùng trỏ §4.2 với cùng 2 giá trị `AccessRequestState` — nguy cơ làm hai lần/bỏ sót; X-15 và cột enum §4.1 lặp, có ô "kiểm"; §2 không tham chiếu chéo §4.
- **S-7. Major:** truy vết X-n ↔ VD-n không đầy đủ: §5 không có cột "Phủ X-n"; X-15 chỉ VD-12 (`transfer_reviews`, 1/5 migration); hàm đổi tên X-12 không VD; không loại test/tên tệp test; tên migration enum §4.2 không có.
- **S-8. Major:** §4.3 là văn xuôi 28 cột, không đếm số, không kiểu/nullable/mặc định/FK — đúng các thông tin cần cho luật "NOT NULL không mặc định ⟹ dừng" và §4.4. Chuyển thành bảng (bảng, cột, kiểu, null/mặc định, quan hệ, ghi chú pha B). (Thiếu `applications.retirement_confirmation_id` — Elephant mục C Stage 5.)
- **S-9. Major:** điều kiện "dừng, ghi `D-n cần Owner`" rải ba nơi (Lưu ý X-4, §3.1, §4.3); chỉ §3.1 nói nơi ghi (`PROGRESS.md`). Cần một mục leo thang thống nhất.
- **S-10. Nit:** §7 không mã, người phụ trách, thứ tự theo deploy, tiêu chí xong; D12-31/32 xuất hiện lần đầu ở §7; "FE ẩn `OUT_OF_PROCESS`" sát §2 — ghi rõ việc FE.
- **S-11. Nit:** khối trích dòng 6–7 gộp lịch sử/nguồn/quyết định; đường dẫn tuyệt đối `D:/FPT/...`; "kiểm kê 0.3"; 19 export "lượt 2" không đánh dấu; không đếm DEAD/TEST-ONLY; §6 không tách pha B.
- **So chuẩn:** §1 thiếu Problem Statement (BUG-11 chỉ là mã); §2 đóng vai Non-goals nhưng không gọi tên; Architecture (luồng deploy hai pha, thứ tự migration) chưa thành mục; thiếu Alternatives, Risks.
