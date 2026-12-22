# EGM Đợt 3b — vòng structural + style (Sonnet) — nguyên văn — 16/12/2026

**Phạm vi:** `D:/FPT/FALL2026/Code/_docs-1216/docs/reviews/packages/d3b-quyen-theo-vai-2026-12-16/SPEC.md` (180 dòng) và `PLAN.md` (77 dòng), bản 0.1. Tôi chỉ đọc, không sửa tệp nào. `S:n` là dòng SPEC, `P:n` là dòng PLAN.

Cấu trúc heading của hai tệp không nhảy cấp: H1, rồi H2, rồi H3. Đây là điểm đạt. Các lỗi nằm ở nội dung từng mục và ở ánh xạ SPEC, PLAN, VD, MUT.

## Nhóm 1 — Structural

**S-1 (Major) — Trạng thái Q1–Q3 mâu thuẫn giữa các mục.**

- S:100 ghi "### 3.7. Quyết định Owner (16/12, `D16-AI`)", cột "Đã chốt".
- S:179 (Lịch sử) ghi "Q1–Q3 chờ Owner".
- P:76 ghi "Q1–Q3 đổi khi Owner chốt".
- Người đọc mới không biết Q1–Q3 đã chốt hay chưa.
- **Sửa:** chọn một trạng thái. Nếu đã chốt, sửa S:179 và P:76 (ví dụ "Q1–Q3 đã chốt D16-AI; đổi thì sửa SPEC trước"). Thêm `D16-AI` vào danh sách "Quyết định đã chốt" ở S:6.

**S-2 (Major) — VD-15 nằm ở T2 nhưng cần job của T4.**

- P:18 giao VD-15 cho T2, kèm "Mốc CI 1 sau T2".
- S:135 yêu cầu VD-15 "ghi trước ⟹ 201, rồi `sweep` ⟹ đúng 1 tác vụ `ROLE_ENDED`". `RoleRightEndService` chỉ được tạo ở T4 (P:41).
- Mốc CI 1 không thể xanh với VD-15 đầy đủ.
- **Sửa:** chuyển VD-15 sang T4. Hoặc tách thành 15a (thứ tự gỡ vai trước, thuộc T2) và 15b (có `sweep`, thuộc T4).

**S-3 (Major) — Danh sách VD của T2 không khớp bảng "VD → test" và tự mâu thuẫn.**

- P:18: tiêu đề "VD-1 → VD-16". P:29 lại liệt kê thêm VD-17 trong tệp test của T2.
- P:29: "VD-1 → VD-13, VD-17" cho `role-right.integration-spec.ts`, đồng thời "VD-11 … VD-16" cho `role-right-concurrency`. VD-11 xuất hiện ở hai tệp.
- Bảng P:55–61 ghi "1–10, 12, 13, 17" cho tệp tích hợp và "11, 14, 15, 16" cho tệp concurrency. Hai chỗ không trùng nhau.
- **Sửa:** T2 ghi "VD-1 → VD-17". Test ghi "VD-1 → VD-10, VD-12, VD-13, VD-17". Dùng đúng cách ghi dãy như bảng P:55–61.

**S-4 (Major) — Thiếu danh mục mã lỗi; mã lỗi rải rác và không nhất quán tiền tố.**

- S:59: "409 `NO_FREE_SEAT`" (không tiền tố), cùng dòng "409 `ROLE_RIGHT.NO_FREE_SEAT`".
- S:62: "409 `ROLE_RIGHT.NO_FREE_SEAT` `reason = 'NO_FREE_SEAT'`".
- VD-2, 5, 6, 7, 9, 10, 12, 13 (S:122–133) bỏ tiền tố `ROLE_RIGHT.`. VD-8 chỉ ghi "403".
- S:58 dùng `SOURCE_NOT_POOL` cho hai nguyên nhân khác nhau: thuê bao không phải `FIXED`, và đích khóa lệch hoặc không `ACTIVE`.
- Có mã không có VD: `SOURCE_NOT_FOUND`, `NOT_ALLOWED` (D16-I), `IDENTIFIER_IN_USE`, nhánh `OVERLAP`, nhánh K2 đích lệch, nhánh K4 không tìm thấy lô (S:59).
- **Sửa:** thêm bảng "Mã lỗi" gồm mã đầy đủ, HTTP, điều kiện, bước SPEC, VD. Dùng mã đầy đủ ở mọi nơi. Tách mã cho nhánh "đích lệch / không ACTIVE", hoặc ghi lý do dùng chung. Bổ sung VD cho các mã chưa có VD.

**S-5 (Major) — Thiếu VD cho nhiều luật đã nêu.**

- Các luật chưa có VD:
  - Chặn Super Admin (S:55, `D16-I`).
  - Danh sách `status = ENDED | ALL` và Super Admin xem cả công ty (S:71–72).
  - `holderStillApprover` và tác vụ thu hồi đang mở trong phần tử danh sách (S:73).
  - Listener bằng chứng cho Super Admin và nhánh K2 (S:78).
  - Job: lỗi một hàng thì ghi log và sang hàng sau (S:87); `AssignmentNotOpenError` thì bỏ qua (S:91).
  - K4 không tính seat-tháng (S:97).
  - Body sai: "đúng một" nguồn, `evidenceDocumentIds` ngoài 1–3, `note` > 500. P:29 chỉ nhắc `http-spec` chung chung.
- **Sửa:** thêm VD-28… cho các luật trên. Hoặc ghi rõ "kiểm bằng unit/http-spec" ở cột "Mức" và trong PLAN.

**S-6 (Major) — MUT không phủ phần lớn VD; MUT-4 không xác định.**

- S:156: MUT-4 → "VD-11 (hoặc VD-16)". Một đột biến phải gắn một test đỏ xác định.
- VD-2, 3, 8, 9, 12–15, 20, 25, 26 không có MUT nào. Nếu chủ ý thì phải ghi lý do.
  - Ví dụ MUT bỏ kiểm IT phụ trách → VD-8.
  - MUT bỏ kiểm bằng chứng → VD-9.
  - MUT bỏ kiểm `seat_counting` → VD-3.
  - MUT bỏ khóa `employees` ở job → VD-15.
- **Sửa:** MUT-4 → VD-11, thêm MUT riêng cho VD-16. Bổ sung MUT còn thiếu, hoặc thêm một câu nêu tiêu chí chọn MUT.

**S-7 (Major) — Bảng thuật ngữ §0 chưa đủ.**

- Các từ dùng nhưng không định nghĩa: "thôi vai", "IT phụ trách", "carry / tập carry" (S:146), "ghế baseline" (S:142), "kỳ kế", "_Chưa phân bổ_", "_Trống_", "seat-tháng", "Request".
- **Sửa:** thêm các dòng này vào §0. "Thôi vai" cần nghĩa chính xác: người không còn giữ `SPENDING_APPROVER` nên bị quét.

**S-8 (Minor) — Q1–Q3 tham chiếu trước khi định nghĩa, không có liên kết.**

- S:49 "xem Q2", S:60 "(Q1)", S:75 "(…, Q3)". Q1–Q3 chỉ được định nghĩa ở S:100–106, cuối §3.
- §3.7 là bảng quyết định, không phải luật nghiệp vụ, nhưng nằm trong §3.
- **Sửa:** ghi "xem §3.7 Q2" ở các chỗ tham chiếu. Hoặc đưa bảng quyết định lên đầu tài liệu, hoặc tách thành mục riêng ngoài §3.

**S-9 (Minor) — Bảng Phạm vi (3b-n) không ánh xạ sang task PLAN.**

- S:23–28 đánh số 3b-1…3b-6. PLAN dùng T1–T6.
- Quan hệ thực tế: 3b-1 và 3b-2 → T2, 3b-3 → T3, 3b-4 và 3b-5 → T4, 3b-6 → T5, §4 → T1, §7 → T6.
- **Sửa:** thêm cột "Task" vào bảng S:21, hoặc thêm dòng "Ánh xạ" đầu PLAN.

**S-10 (Minor) — Cột "Mức" của §5 chỉ chứa `I`, ký hiệu `U` không dùng.**

- S:117 giải thích "I = integration, U = unit", nhưng cả 27 VD đều là `I`.
- Cột "Khi" của VD-11, 14, 15, 16 chứa "—" và hành động bị dồn vào cột "Cho". VD-25 và VD-26 cũng đặt hành động lệch cột.
- **Sửa:** bỏ `U` hoặc thêm VD mức unit. Điền cột "Khi" đủ cho mọi dòng.

**S-11 (Minor) — Ô bảng §4 quá dài.**

- Ô M1 và M2 (S:112–113) chứa cả đoạn gồm nhiều CHECK, guard và `lock_timeout`.
- **Sửa:** chuyển chi tiết thành danh sách con dưới bảng. Bảng chỉ giữ tên và mục đích.

**S-12 (Minor) — Lặp nội dung giữa các mục.**

- Lý do khóa `employees` trước `app_users` xuất hiện ở S:54, S:167 và P:73.
- Rủi ro BL-D3-1 xuất hiện ở S:6, S:30, S:168 và P:74.
- "Luật cứng" lặp ở S:8, S:173 và P:7.
- **Sửa:** mỗi nội dung giữ đầy đủ ở một nơi, nơi khác chỉ tham chiếu "xem §7".

**S-13 (Minor) — Ký hiệu tầng khóa không được giải thích trong SPEC.**

- "Tầng 1", `6a`, `7`, `7b`, `3c`, `6c`, `3b`, `8` (S:54, 56, 59, 167–168) chỉ có nghĩa nếu mở `docs/rules/database-business.md`.
- **Sửa:** thêm bảng nhỏ ở §7: tầng, đối tượng, chế độ khóa.

**S-14 (Minor) — Phụ thuộc tới migration của Đợt 3 chưa nêu rõ.**

- S:113 "mở hai CHECK của `20261222000100_it_evidence_owner`" tham chiếu migration chưa tồn tại (thuộc Đợt 3, chưa merge).
- P:35 yêu cầu kiểm `contract.policy.ts`, nhưng SPEC §2 và §3.3 không nhắc tệp này.
- **Sửa:** ghi rõ trong §4 và §2 rằng migration này thuộc Đợt 3, kèm điều kiện đã merge. Thêm `contract.policy.ts` vào §2.

**S-15 (Minor) — PLAN ghi đường dẫn không thống nhất và thiếu mốc CI 2.**

- T1 dùng `prisma/migrations/...` và `test/integration/...` (đường dẫn gốc). T2 dùng `src/modules/licensing/role-right/` rồi chuyển sang `licensing/assignment/...`. T3–T5 dùng `catalog/...`, `budgets/...`. P:40 có `revocation.policy.spec.ts` không có thư mục.
- P:10 nhắc "mốc CI sau T2 và cuối làn", nhưng chỉ có "Mốc CI 1" (P:30). Không có "Mốc CI 2".
- **Sửa:** khai báo tiền tố gốc một lần (`src/modules/` cho mã; thư mục gốc cho `test/`, `prisma/`). Ghi đủ thư mục cho `revocation.policy.spec.ts`. Gán nhãn "Mốc CI 2" cho cuối làn.

**S-16 (Minor) — Tên nhánh MUT mơ hồ.**

- S:149 và P:65 dùng `mut/d3b-<MUT>`. Nếu `<MUT>` là "MUT-1" thì nhánh thành `mut/d3b-MUT-1`.
- **Sửa:** ghi ví dụ cụ thể, ví dụ `mut/d3b-mut-1`.

## Nhóm 2 — Style

**T-1 (Major) — "Khóa" bị dùng cho hai nghĩa: lock và license key.**

- S:38: "Khóa khóa license: `LicenseKeyRepo.lock(tx, id)`".
- S:59: "Chọn khóa `LicenseKeyRepo.lockFreeOfLot`".
- Cũng có "Lô khóa license" và "khóa đã thu hồi về kho" (S:138).
- **Sửa:** quy ước "khóa" = lock. Dùng "key" (hoặc "license key") cho khóa phần mềm, "lô key" cho `license_lots`. Sửa S:38 thành "Khóa dòng license key: `LicenseKeyRepo.lock(tx, id)`".

**T-2 (Major) — Một khái niệm có nhiều tên.**

- Thôi vai / gỡ vai / đổi vai / chuyển vai: S:135 "gỡ vai", S:139 "chuyển vai", S:141 "thôi vai", S:39 "Cấp / gỡ vai; đổi vai".
- Quyền theo vai / "R8" / "quyền" / "Người duyệt chi" / `SPENDING_APPROVER`: S:131 "POST R8", S:167 "Ghi R8".
- Bằng chứng: "tệp bằng chứng" / "bằng chứng" / "tệp (3c)".
- "tác vụ" / "task"; "Super Admin" xen với `SUPER_ADMIN`; "IT phụ trách" xen với `IT_ADMIN`.
- **Sửa:** chốt bảng thuật ngữ chuẩn (xem S-7). Phân biệt "thôi vai" (kết quả: không còn giữ vai) với "gỡ vai" / "đổi vai" (hành động). Dùng "quyền theo vai" thay "R8" trong phần thân.

**T-3 (Major) — Định dạng enum, trường và mã không đồng nhất.**

- Enum có và không có dấu nháy: `seat_counting = 'FIXED'` (S:14), `purpose ≠ 'REQUEST'` (S:16), nhưng "`seat_counting = MEMBERS`" (S:123) và "`purpose = REQUEST`" (S:125).
- `details.reason` (S:59) so với `reason` (S:62, S:122).
- `kind PERSONAL` (S:62) so với `kind: 'SUBSCRIPTION_LINE'` (S:49).
- Mã tham chiếu: `D16-I`, `D16-AG` có backtick, "BL-D3-1" không (S:6, 30, 168). `VD-n`, `MUT-n`, `Qn` không backtick ở phần thân.
- **Sửa:**
  - Enum viết `'FIXED'` trong điều kiện code/DB, `FIXED` trong văn xuôi.
  - Trường lỗi luôn là `details.reason`.
  - Mọi mã tham chiếu cùng một kiểu (đều backtick hoặc đều không).

**T-4 (Major) — Từ mơ hồ, không kiểm chứng được.**

- "chuẩn hóa như `createFromRequest`" (S:62): phải nêu quy tắc.
- "(bản mới nhất)" (S:113): nêu migration cụ thể.
- "theo **đúng** mẫu" (S:87), "mẫu `license-key-evidence-read.listener.ts`": mẫu theo điểm nào?
- "như hiện có" (S:83), "(luật có sẵn)" (S:91), "đúng thứ tự đổi vai đang dùng" (S:169).
- "tên tệp ghi PROGRESS" và "theo cách các mã hiện có được khai" (P:27), "`DocumentPurpose` nếu ở đó" (P:15).
- "kỳ mới đủ chỗ" (S:146), "cả hai thành công" (S:136): nêu điều kiện kiểm được.
- "chưa tự review sâu" (S:3), "gọn hơn" (S:179).
- **Sửa:** thay bằng tên hàm, quy tắc, migration cụ thể, hoặc điều kiện đo được. Với "nếu ở đó", tra rồi ghi tệp thật.

**T-5 (Major) — Mã lỗi trong VD khác văn xuôi (liên quan S-4).**

- VD-2 ghi "409 `NO_FREE_SEAT`, `reason NO_FREE_SEAT`", trong khi S:62 quy định mã là `ROLE_RIGHT.NO_FREE_SEAT` với `reason = 'NO_FREE_SEAT'`. VD-14 (S:134) đã dùng mã có tiền tố.
- VD-8 "403" không kèm mã `AUTHORIZATION.FORBIDDEN` (S:53).
- **Sửa:** VD ghi mã đầy đủ, nhất quán với S:53–62.

**T-6 (Minor) — `⟹` dùng cho hai nghĩa.**

- Khi là "dẫn tới kết quả" (S:53, 55…), khi là "thứ tự khóa" (S:167–168).
- **Sửa:** dùng `→` hoặc "rồi" cho thứ tự khóa, giữ `⟹` cho nguyên nhân–kết quả.

**T-7 (Minor) — Cách ghi dãy không nhất quán.**

- SPEC: `§12.3–§12.13`, `egm/07…11`, "1–3". PLAN: "VD-1 → VD-16", "MUT-1 → MUT-5", "1–10, 12, 13, 17".
- **Sửa:** chọn một ký hiệu, đề xuất "VD-1…VD-16".

**T-8 (Minor) — Thiếu đơn vị.**

- "`note?` (≤ 500)" (S:49): ký tự? "`evidenceDocumentIds` (1–3)": tệp?
- **Sửa:** "≤ 500 ký tự", "1–3 tệp".

**T-9 (Minor) — Định dạng ngày.**

- Tiêu đề dùng "16/12/2026", VD-27 dùng "20/12", "26/12" không năm, S:49 dùng "hôm nay". Tên migration dùng ISO. Không có tiền tệ trong tài liệu.
- **Sửa:** quy ước dd/mm/yyyy trong văn xuôi, ISO trong tên migration. VD-27 ghi năm đầy đủ.

**T-10 (Minor) — Dùng số dòng làm tham chiếu mã nguồn.**

- `assignment-conflicts.repo.ts:12-30`, `catalog.api.ts:388`, `seat-ledger.api.ts:187`, `organization.api.ts:66` sẽ lệch sau mỗi commit.
- **Sửa:** chỉ ghi tên hàm/lớp. Nếu giữ số dòng thì ghi kèm SHA nền (`30852d362`).

**T-11 (Minor) — Câu dài, nhiều ý trong một dòng.**

- Bước 5 và 8 của §3.1 (S:57–62) và mục "Hiện trạng" (S:34, 38–40) gộp nhiều điều kiện và nhiều ánh xạ lỗi.
- **Sửa:** tách thành danh sách con hoặc bảng "Điều kiện → mã lỗi → HTTP". Bước 8 nên có bảng riêng cho các lỗi DB.

**T-12 (Minor) — Câu bước 3 khó hiểu.**

- S:55: "`lockSpendingApproverAmong(tx, [beneficiaryEmployeeId])` ≠ người đó".
- **Sửa:** "kết quả không chứa người nhận".

**T-13 (Minor) — Heading và nhãn chưa rõ.**

- "## 8. Kiểm, dừng phiên" (S:171) → "Kiểm thử và điều kiện dừng task".
- "Giảm" (P:71) → "Cách giảm". "Mức" (S:119) → "Mức test".
- P:66 "một dòng cuối `logs.txt`" và "bảng `GAP-n`" chưa giải thích. Nêu nội dung hoặc tham chiếu mẫu.
- Italic `_Chưa phân bổ_`, `_Trống_` dùng như nhãn UI nhưng không có quy ước. Ghi quy ước ở §0.

**T-14 (Minor) — Lẫn ngôn ngữ.**

- Từ Anh xen trong câu Việt: "Request", "carry", "sweep", "job", "barrier", "connection", "seat". Một số là thuật ngữ kỹ thuật chấp nhận được, nhưng "tập carry", "sweep hai lần" (S:140, 146) pha trộn.
- **Sửa:** chốt danh sách thuật ngữ giữ tiếng Anh (cùng S-7). Từ còn lại dùng tiếng Việt.

**T-15 (Minor) — Tham chiếu liên tài liệu không bấm được.**

- S:5 dùng đường dẫn trong backtick và dạng viết tắt "`egm/07…11`".
- **Sửa:** dùng liên kết Markdown, ví dụ `[SPEC Đợt 3](../d3-luat-request-2026-12-16/SPEC.md)`. Ghi tên tệp đầy đủ thay "07…11".

**Kết luận:** Chưa đạt để chuyển EGM; cần sửa S-1…S-7 và T-1…T-5 trước, các mục Minor sửa cùng lượt.
