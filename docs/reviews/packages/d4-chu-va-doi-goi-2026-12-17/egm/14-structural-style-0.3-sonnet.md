# EGM Đợt 4 — 14-structural + style (Sonnet, SPEC/PLAN 0.3) — nguyên văn

Review egm-structural gộp egm-style, SPEC/PLAN Đợt 4 bản 0.3 (một vòng).

Phạm vi: tôi đã đọc SPEC.md, PLAN.md, SPEC d3b (bản 0.8), PROMPT-CODER-LUAT-CUNG.md, persona structural và style, và egm/07 của gói D4 (vòng trước).
- Tôi không đọc PLAN d3b, nên phần PLAN chỉ đối chiếu với SPEC D4.
- Tôi không mở code (`Code/`), nên không xác minh được tên hàm, số dòng và số khóa tham số trên `ff441d1aa`.
- Mức độ dùng "Minor" thay cho "Nit".
- Tham chiếu dòng là của `SPEC.md` (nếu ghi PLAN thì là `PLAN.md`).

**Kết luận:** 1 Blocker, 8 Major, 14 Minor. So với bản 0.2, §13 đã xử lý B1 (R5), B2 (mã lỗi), mục khóa, mục kiểm, mục lịch sử và việc đánh số H3. Ba điểm của vòng trước vẫn còn: M4 (thuật ngữ trùng ký hiệu), "GH-1" chưa định nghĩa, và "EGM kiểm". §13 không liệt kê M4 hay M9 của vòng trước.

## Blocker

**B1. PLAN S1 không cho đụng tệp wire và fixture của `AssignmentRecord`, và SPEC không nói `switchSourceAssignmentId` có ra API hay không.**
- Vị trí: SPEC §6.6 (dòng 277); PLAN dòng 33 (S1) và dòng 40.
- Vấn đề: SPEC §6.6 chỉ ghi "`AssignmentRecord.switchSourceAssignmentId: string | null` (mapper)". PLAN S1 liệt kê `assignment.repo.ts`, `assignment-record.mapper.ts` và `public/licensing.types.ts`.
- d3b đã gặp đúng lỗi này (d3b §12.1, mức Blocker). `assignment.mapper.ts` trải mọi trường của `AssignmentView`, nên một trường mới sẽ lọt ra `GET /license-assignments` và làm vỡ test strict. Thêm trường vào `AssignmentRecord` cũng làm vỡ fixture literal (`assignment.policy.spec.ts`, `machine-account.policy.spec.ts`).
- Các tệp này không có trong allowlist S1. PLAN dòng 40 buộc coder dừng khi đụng tệp ngoài danh sách. Hợp đồng API thuộc vùng nhạy cảm, nên coder không tự quyết được và cả chuỗi S1→S4 dừng.
- Đề xuất:
  - SPEC §6 ghi rõ cột này là nội bộ, không ra wire.
  - Thêm `licensing/assignment/assignment.mapper.ts` (xóa trường khỏi `toAssignmentWire`) và các spec fixture vào allowlist S1.
  - Ghi cách kiểm: assert trường vắng ở đầu ra.
  - Nếu Owner muốn lộ trường ra API thì phải ghi quyết định đó.

## Major

**M1. Ký hiệu trùng nghĩa trong SPEC (vòng trước M4, chưa sửa).**
- Vị trí: §7 mặc định (dòng 284), VD-1 (dòng 288), §8.1 (dòng 317), VD-12 (dòng 299), §0 (dòng 14–26).
- Vấn đề:
  - `L1`, `L2` là dòng thuê bao, còn `L` là quyền nguồn. VD-1 viết "`L` không đổi … `L2` trống −1, `L1` không đổi". §8.1 viết "hai dòng `L1`, `L2` … `L`, `R`".
  - `S` vừa là kỳ thuê bao, vừa là làn S, vừa là task S1–S4 của PLAN. VD-12 dùng "thuê bao khác `S2`", trùng tên task S2.
  - `R` vừa là hàng chờ, vừa là mã việc R1–R9, vừa là Mức test `R`.
  - `T` vừa là làn T, vừa là task T1–T5.
- Đề xuất: đổi tên dòng thành `D-Collab`/`D-Full` (hoặc `LN1`/`LN2`). Đổi thuê bao khác thành `S_B`. Đổi Mức `R` thành `2C`. Có thể đổi hàng chờ `R` thành `H`.

**M2. `L` có hai nghĩa khác nhau.**
- Vị trí: §0 dòng 19, §4.2 dòng 198, §4.4 dòng 226.
- Vấn đề: §0 định nghĩa `L = liveSuccessorOf(switchFrom, employee)` tại thời điểm mở tác vụ. §4.4 bước 2 định nghĩa lại "`L` = hàng `R.switch_source_assignment_id`". Hai hàng này có thể khác nhau: đó chính là ca CARRIED.
- Đề xuất: ghi vào §0 rằng `L` được ghim lúc mở vào cột `switch_source_assignment_id`, và lúc hoàn tất đọc lại từ cột đó.

**M3. `completedOn` và `markCompleted`: thứ tự không khớp.**
- Vị trí: §2.2 dòng 70, §4.4 dòng 223–233, §0 dòng 24.
- Vấn đề: §2.2 mô tả `Completion.write` là `markCompleted` → `completedOn` → K4 → `recordGranted`. §4.4 lại bắt kiểm (ii) và gọi `end(until = completedOn)` **trước** `markCompleted`.
- Đây là vùng nhạy cảm (tiền, thu hồi). Coder phải tự chọn tính `completedOn` ở đầu giao dịch, hoặc đổi thứ tự của luồng hiện có.
- Đề xuất: ghi "tính `completedOn = businessToday(now)` ở đầu giao dịch, một lần, truyền xuống `end`, `markCompleted` và `recordGranted`".

**M4. §8.2 trỏ vào phần đã bị thay của d3b.**
- Vị trí: §8.2 dòng 326, PLAN dòng 36 (S4).
- Vấn đề: SPEC viết "Theo mẫu D3b §8 … `waitForLockWaiters(sql, n)`", nhưng d3b đã thay cách chờ này ở §12.2, §13.1, §14 và §15 (`readLockWaits`, `waitForLockShape`, một deadline 2.500 ms, PID theo cạnh chờ). Nguyên do là cách đếm số phiên chờ cho kết quả xanh giả. Coder đọc "mẫu D3b §8" sẽ dùng cách cũ.
- Đề xuất: ghi "theo helper `waitForLockShape` / `readLockWaits` của d3b §12.2 và §15". Ghi cả điều kiện: Đợt 3b đã merge nên helper đã có.

**M5. "EGM kiểm" và "R2-2" còn trong SPEC (vòng trước M7).**
- Vị trí: §8.1 dòng 322; PLAN dòng 46.
- Vấn đề:
  - Câu "Gói này giữ nguyên hành vi đó (R2-2, …); EGM kiểm" đẩy việc của reviewer sang tài liệu giao coder. "R2-2" không có định nghĩa ở đâu trong gói.
  - PLAN dòng 46 ghi giảm rủi ro bằng "EGM codebase-details kiểm". Vai đó không có trong gói.
- Đề xuất: ghi quyết định thẳng ("giữ 3b trước 3a như `lockPlanSwitchSource` hiện có") và bỏ "R2-2" và "EGM kiểm". Nếu cần kiểm thì ghi việc của điều phối trước khi giao.

**M6. Lý do trong §5 không có VD cho: `NOT_K2`, `SOURCE_NOT_STARTED`, `SWITCH_PENDING` (mức HTTP), `CARRIED`.**
- Vị trí: §5 dòng 257–259, §4.2 dòng 202 và 205, §4.3 dòng 219, §4.4 dòng 229, §7.
- Vấn đề:
  - `NOT_K2` và `SOURCE_NOT_STARTED` không có VD nào. VD-5 chỉ phủ `SOURCE_STARTED_TODAY`, `ROLE_RIGHT`, `MEMBERS_COUNTING`, `ACCOUNT_DIFFERS`.
  - `SWITCH_PENDING` chỉ có VD-16 (c) ở mức DB (`23505`). Không có VD kiểm mã 409 ở mức HTTP.
  - `CARRIED` không có VD, vì §4.4 nói luồng bình thường không tới được. Nếu vậy cần một VD dựng bằng SQL.
  - Hai mã lỗi mới trong §5 vì thế chưa có đủ test, và luật cứng buộc "mỗi VD ≥ 1 test". MUT cũng không phủ (g) lúc mở (VD-4).
- Đề xuất: thêm VD cho các lý do trên, hoặc ghi rõ lý do nào chỉ do code chặn và không có test. Thêm MUT cho (g) hoặc ghi lý do không cần.

**M7. §5 bắt cập nhật cùng commit, nhưng PLAN tách S2 và S3 và S3 không có các tệp lỗi.**
- Vị trí: §5 dòng 262; PLAN dòng 34–35.
- Vấn đề: `SWITCH_SOURCE_CHANGED` chỉ phát sinh lúc hoàn tất (S3). Allowlist S3 không có `licensing.errors.ts`, `provisioning.http-errors.ts`, `requests-spend.messages.ts` hay `openapi-example-route-codes-licensing.ts`. Allowlist S2 có đủ các tệp đó. Không rõ S2 thêm cả ba mã (kể cả mã chưa dùng) hay S3 thêm mã thứ ba.
- Đề xuất: ghi "S2 thêm cả ba mã"; hoặc chuyển phần `SWITCH_SOURCE_CHANGED` sang allowlist S3.

**M8. `mode` và `outcome` là cùng một khái niệm nhưng hai tên.**
- Vị trí: §4.4 bước 5 (dòng 237–239), §4.6 (dòng 251), VD-2, MUT-4.
- Vấn đề:
  - §2.2 chỉ có `PlanSwitchOutcome` / `outcome` (3 giá trị). §4.4 và VD-2 lại dùng `mode` cho audit `after` và giá trị trả.
  - MUT-4 ghi "`mode = NOTHING_TO_REVOKE`" nhưng đó là giá trị của `outcome`.
  - Chưa nói `mode` là trường đã có hay mới, và ánh xạ sang `planSwitch.outcome` ở view ra sao. Đây là hợp đồng API và audit, thuộc vùng nhạy cảm.
- Đề xuất: ghi `mode` là tên trường có sẵn hay mới. Ghi một câu ánh xạ `mode` → `outcome`. Thống nhất một tên.

## Minor

- **m1. Không có chỗ nào ghi rõ vì sao nhảy R5 → R9.** §1 dòng 30–37. Thêm một câu "R6–R8 thuộc Đợt 3/3b". Vòng trước đã nêu, §13 không xử lý.
- **m2. Trùng ký hiệu chữ cái giữa §4.2 và VD-5.** §4.2 dùng nhãn (a)–(h) và "b2". VD-5 và MUT-7 tự dùng (a)–(d) với nghĩa khác (VD-5 (b) = `ROLE_RIGHT` = §4.2 (d)). Đổi nhãn §4.2 thành số 1–9 (b2 → 3), VD-5 dùng chính số của §4.2.
- **m3. Kết quả (b) ở VD-17 và §8.2 là "hoặc … hoặc".** Dòng 304 và 329. Lịch §8.2 đã cố định thứ tự cho từng lượt, nên mỗi lượt có kết quả xác định. Ghi rõ kết quả từng lượt thay cho disjunction. Giữ câu "không `40P01`".
- **m4. "GH-1" chưa định nghĩa (dòng 213).** Vòng trước đã nêu. Thay bằng tham chiếu cụ thể. K1 và K4 (dòng 70, 238) cũng không có trong §0. FB-n, BACKLOG 108 và `QĐ-n` chỉ có tên mã.
- **m5. Thiếu "kỳ" ngân sách trong §0.** §0 chỉ định nghĩa kỳ thuê bao. §1 FB-08, §3.4 và VD-11 dùng "kỳ ngân sách", "cam kết 2026". Thêm một dòng "Kỳ ngân sách ≠ kỳ thuê bao".
- **m6. "Giữ chỗ" hai nghĩa.** Dòng 50 loại trừ "giữ chỗ" nghĩa ngân sách. §4 dùng "giữ chỗ seat đích" (§4.1 và D4-11). Đổi một trong hai, ví dụ "giữ seat".
- **m7. "Hàng chờ `R`" trùng "hàng chờ" ở §3.3 (dòng 153).** Mô tả `GHOST_SEAT_DECISION_WORKING_DAYS` dùng "hàng chờ" nghĩa queue. Đổi tên `R` hoặc đổi chữ ở tham số.
- **m8. "Đổi khác thuê bao" định nghĩa là "đổi gói còn lại" (dòng 22).** Sai với ca §4.4 (ii) (cấp thường). Viết lại: "gói mới ở thuê bao khác kỳ `S` của `L`".
- **m9. "Tác vụ sống" của D4 khác d3b.** §0 dòng 23 loại `CLOSED_FAILED`, `CANCELLED`. d3b §0.1 loại thêm `COMPLETED`. Thêm câu giải thích, hoặc đặt tên khác.
- **m10. §4.3 và §3.3 còn câu điều kiện cho coder tự soạn.** Dòng 164 ("nếu … có thêm nguồn ⟹ thêm vế") và dòng 218 ("nếu bước tạo Assignment ghi audit thì …"). Ghi hai chuỗi cụ thể cho từng nhánh, hoặc chốt một nhánh.
- **m11. Số dòng vs "đúng vị trí".** Dòng 7 nói số dòng chỉ để tra. §3.2 dòng 94 bắt "thay đúng chuỗi con ở đúng các vị trí ghi" và có cột "Số". Ghi rõ: khóa khớp là tệp + chuỗi, dòng chỉ để tra, "Số" là số lần kiểm. §3.2 #20 không có cột "Số", nên thêm tổng (4 + 15 + 2 + 8).
- **m12. Phạm vi R1 vs R2.** §3.2 #10 đổi "Mở" thành "Tạo" ngoài 6 nhãn của R1. §1 R3 nói "bỏ chữ Ân hạn" nhưng #18 giữ "ân hạn" và R3 không ghi ngoại lệ này. Thêm ghi chú.
- **m13. Số khóa tham số cần đối chiếu.** §2.1 nói 24 + 5 khóa, trong đó AI_ENABLED và AI_PROVIDER_MODE giữ nguyên. Bảng §3.3 có 28 hàng. Ghi tổng số khóa phải đổi (và công thức), để coder đối chiếu. Tôi không đọc code nên không xác minh được.
- **m14. Các điểm nhỏ khác.**
  - Trạng thái: dòng 3 nói Owner đã duyệt D4-11 → D4-19, nhưng §14 0.3 ghi "chờ Owner" (dòng 408). Dòng 5 (Thẩm quyền) không nêu `D16-AY`.
  - PLAN dòng 40 ghi "dừng task (luật cứng)" cho tệp ngoài danh sách. Khối luật cứng không có luật đó. Ghi "theo PLAN này".
  - §3.4 (dòng 170) kết câu `…từng phòng.".`, thừa dấu.
  - §3.5 dòng 177 dùng "một năm lịch", trong khi các chỗ khác dùng "1 năm theo lịch".
  - §3.2 dòng 126 và §4 dùng "ghế `PERSONAL`" (dòng 196).
  - Thứ tự mục lệch d3b: MUT (§9) đứng sau khóa (§8); d3b để MUT trước khóa. Bảng Quyết định (§12) đứng sau chỗ dùng.
  - §13 không liệt kê 07-M4 và 07-M9.
  - PLAN dòng 42–49 chỉ có rủi ro làn S. Rủi ro làn T (đổi chuỗi hàng loạt làm vỡ 5 spec thông báo) chưa có.
  - Cả hai làn sửa `openapi.json` và `requests-spend.messages.ts`; PLAN không ghi thứ tự merge T/S.
  - PLAN S2 ghi `createFromRequest` còn SPEC ghi `createGrantAssignment`; PLAN S3 có "nguyên nhân có kiểu" cho `AssignmentEndService.end` mà SPEC không ghi chữ ký mới. Thống nhất tên.
  - Văn phong: §4 "Ý chính" (dòng 183) là một câu rất dài; §8.1 dòng 320 "An toàn vì …" khẳng định chưa có bằng chứng, nên bám vào VD-17 (b); §4.4 dòng 229 "luồng bình thường không tới được" (không có VD).

## Điểm đạt

- Thứ tự H2 và H3 liên tục. §3.x ↔ R1–R5 và PLAN T1–T5 khớp số mục. §4.x và §5–§6 khớp PLAN S1–S4 về số mục.
- Bảng đóng viền đủ cột. Hai bảng mã lỗi và quyết định nhất quán với §4.2 (9 giá trị `reason`).
- VD-1…21 đều có task trong PLAN. MUT-1…9 gắn S, MUT-10 và 11 gắn T, tên nhánh `mut/d4-<n>` khớp.
- Số học R5 (VD-18 a–g, MUT-10, MUT-11) và VD-10, VD-11 (19 ngày, 12 ngày, 120.000) khớp luật.
- Luật dùng "⟹", "VD-n", "MUT-n" như d3b. Các hàng đã kiểm, tạo, thu hồi nhất quán.

**Chưa giao code được.** Cần sửa B1 và các Major M3, M4, M7, M8 (đều chạm vùng nhạy cảm), cùng M1, M2, M5, M6, rồi chạy lại một vòng ngắn trước khi giao.
