# EGM Đợt 3b — vòng comprehension (Sonnet) — nguyên văn — 16/12/2026

**Kết quả review comprehension (người đọc mới) – SPEC.md + PLAN.md Đợt 3b, bản 0.1**

Tôi chỉ đọc SPEC.md và PLAN.md. Tôi không mở các tệp mà tài liệu trỏ tới, vì vậy các định nghĩa nằm ở đó (SPEC Đợt 3, `egm/07…11`, `docs/rules/database-business.md`, PROMPT-CODER-LUAT-CUNG) được tính là "không có trong tài liệu". Nếu tài liệu muốn tự đứng được thì cần nêu lại tóm tắt tại chỗ.

## Paraphrase

**Gói này đề xuất gì.** Người giữ vai `SPENDING_APPROVER` (Người duyệt chi) được IT cấp thẳng một license, không đi qua Request. Có hai nguồn cấp. K2 lấy một ghế từ dòng thuê bao mua cố định. K4 lấy một khóa license từ lô không dành cho Request. Việc cấp tạo một Assignment `PERSONAL` với `role_right = true`, kèm 1–3 tệp bằng chứng. Gói cũng gồm danh sách, đọc bằng chứng qua route chung, chép cờ khi gia hạn, và một job quét. Job này mở tác vụ thu hồi `ROLE_ENDED` khi người đó không còn giữ vai. Cuối cùng, seat-tháng của quyền này được tính vào "Chưa phân bổ" chứ không tính vào phòng ban.

**Hệ thống hiện có hoạt động ra sao (theo tài liệu).** Assignment được ghi bằng `AssignmentRepo.insert`, và lỗi DB được ánh xạ qua `toAssignmentFailure`. Sức chứa K2 do trigger DB giữ. Việc khóa dùng thứ tự tầng và nhiều API khóa (`lockSeatTarget`, `lockLot`, `lockSpendingApproverAmong`…). Thu hồi đi qua một cổng duy nhất là `RevocationService.open`. Job hết hạn `ExpiryRevocationSweeper` là mẫu để làm theo. Gia hạn chép hàng bằng `AssignmentCarryRepo.carry`.

**Phần tôi không paraphrase được trọn vẹn:** các số tầng khóa (xem F4), quan hệ giữa quyền theo vai và các nguồn Assignment còn lại (F9), và "tầng tệp 3c" (F5).

## Findings

### Major

**F1. Mã quyết định `D16-…` chỉ có tên, không có nội dung đầy đủ.**

- Dòng trích: "`D16-I` (không cho Super Admin / người không giữ vai), `D16-P`, `D16-U`, `D16-Z`, `D16-AD`, `D16-AG`, `D16-AH`", và sau đó `D16-AC`, `D16-AF`, `D16-AI`.
- Khó hiểu: dòng 6 có tóm tắt một vế, nhưng nhiều mã còn lại không được giải thích, và chúng không có chỗ tra. `D16-AC/AF` chỉ được nhắc là "luật cứng". `D16-AI` được gắn cho Q1–Q3. `D16-P` có "K2 + K4 + tệp bằng chứng + danh sách", còn `D16-AH` chỉ nói "tách khỏi Đợt 3". Coder không biết tra mã ở đâu.
- Đề xuất: thêm bảng "Mã quyết định" ở §0, gồm mã, một câu nội dung và đường dẫn tệp gốc. Ở nơi dùng mã, viết kèm nội dung. Ví dụ: "`D16-I`: Super Admin không được nhận quyền theo vai".

**F2. K2/K4 và `Q1–Q3` gọi theo mã, không theo ý nghĩa.**

- Dòng trích: "Nguồn K2 / K4", "Q1 … Q3", "(Q1)", "(Q2)".
- Khó hiểu: §0 định nghĩa K2/K4 nhưng không nói "K" là gì (Kênh? Kiểu?). Không có chỗ nào nói K1 và K3 là gì. Q1–Q3 xuất hiện ở §3.1 bước 6, §3.3 và §3.7 như đã được định nghĩa từ trước. Đầu SPEC không có "Câu hỏi mở" nào, mà ở §9 chúng lại "chờ Owner", còn §3.7 ghi "Đã chốt".
- Đề xuất: ghi "K2 = cấp từ ghế thuê bao cố định, K4 = cấp từ khóa trong lô (K1, K3 là các kênh khác của Đợt 3, xem …)". Đổi nhãn Q thành tên có nghĩa hoặc thêm tham chiếu "§3.7 Q1". Sửa §9 cho khớp với §3.7, tức là các câu Q đã được Owner chốt chứ không còn chờ.

**F3. Trạng thái tài liệu mâu thuẫn nhau.**

- Dòng trích: "bản nháp đầu, chưa tự review sâu, chưa EGM. Không giao code" (đầu SPEC) và "Q1–Q3 chờ Owner" (§9) so với "Quyết định Owner (16/12) … Đã chốt" (§3.7).
- Khó hiểu: coder không biết có được bắt đầu hay không. Q1–Q3 đã chốt hay còn chờ? Rủi ro trong PLAN cũng ghi "Q1–Q3 đổi khi Owner chốt".
- Đề xuất: ghi một trạng thái duy nhất cho từng phần. Ví dụ: "Q1–Q3 đã chốt ngày 16/12 bởi Owner; SPEC chưa qua EGM nên chưa giao code".

**F4. "Tầng" và các số khóa không có định nghĩa tại chỗ.**

- Dòng trích: "Tầng 1 — `employees`", "lô `6a` ⟹ plan `7`", "(6 / 6c / 7)", "khóa (7b)", "cổng mở thu hồi (3b ⟹ đích ⟹ 8)", "`employees` (1) … `departments` (2)", "tầng tệp `3c`". Tương tự ở "§7 Thứ tự khóa".
- Khó hiểu: các số 1, 2, 3b, 3c, 6, 6a, 6c, 7, 7b, 8 xuất hiện mà không có bảng. Chúng nằm ở `docs/rules/database-business.md`, nhưng SPEC không tóm tắt. §7 lại nói `app_users` "chưa có hàng trong bảng", nên coder còn không biết `app_users` thuộc tầng nào. Chữ "tầng 1" ở bước 2 còn dễ nhầm với "tầng tệp".
- Đề xuất: chép bảng tầng liên quan (khoảng 10 dòng) vào phụ lục. Hoặc thêm chú thích "số trong ngoặc là tầng trong bảng X, dòng Y". Thay "Tầng 1" bằng "Khóa mức (1) `employees`".

**F5. "Tệp bằng chứng (tầng tệp `3c`): khóa và kiểm như hoàn tất cấp" là hai chỗ mơ hồ.**

- Dòng trích: "**Tệp bằng chứng** (tầng tệp `3c`): khóa và kiểm như hoàn tất cấp; sai ⟹ 422 `ROLE_RIGHT.EVIDENCE_INVALID`."
- Khó hiểu: (a) "hoàn tất cấp" là đường nào, hàm nào? (b) "Kiểm" cái gì? Có thể là tệp tồn tại, thuộc người upload, chưa gắn, đúng loại, hoặc 1–3 tệp. VD-9 chỉ nêu "tệp của người khác". Với cùng câu này, hai coder có thể cài hai bộ kiểm khác nhau.
- Đề xuất: liệt kê điều kiện hợp lệ (tồn tại; do chính IT gọi upload; chưa gắn owner nào; đúng `purpose`; 1–3 tệp; không trùng), kèm tên hàm khóa cần gọi.

**F6. Bước 1 và bước 5 gây hiểu hai nghĩa về kiểm "IT phụ trách".**

- Dòng trích: "Người gọi không phải IT phụ trách nguồn ⟹ 403 `AUTHORIZATION.FORBIDDEN`" (bước 1); "Kiểm lại IT phụ trách trên đích đã khóa." (bước 5, chỉ ghi cho K2).
- Khó hiểu: "IT phụ trách" nghĩa là gì? Với K2 lấy từ `getSubscriptionResponsibleItAdmin` (§3.3), với K4 là `responsibleItAdminEmployeeId` của lô. Nhưng ở bước 1 không nói đọc từ đâu. Với K4, có cần kiểm lại sau `lockLot` không? Văn bản chỉ nêu K2.
- Đề xuất: định nghĩa "IT phụ trách" ở §0 (K2 = …, K4 = …). Ở bước 5 viết rõ K4 có kiểm lại sau khóa hay không.

**F7. Mã lỗi K4 hết ghế không nhất quán, dễ cài nhầm.**

- Dòng trích: "không thấy lô ⟹ 409 `NO_FREE_SEAT`; `purpose = 'REQUEST'` ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT` `details.reason = …`; `grantable ≤ 0` ⟹ 409 `NO_FREE_SEAT` `reason = 'NO_FREE_KEY'`". Bước 8 lại ghi `ROLE_RIGHT.NO_FREE_SEAT`. VD-2, VD-5, VD-6 viết `NO_FREE_SEAT` không có tiền tố.
- Khó hiểu: có hai mã khác nhau (`NO_FREE_SEAT` và `ROLE_RIGHT.NO_FREE_SEAT`) hay là một? Nếu một thì tiền tố có bắt buộc không? "Không thấy lô" mà trả `NO_FREE_SEAT` thì khác "Không thấy ⟹ 404 `SOURCE_NOT_FOUND`" ở bước 1. Hai chỗ đọc lô cho hai kết quả khác nhau mà không giải thích.
- Đề xuất: lập bảng lỗi duy nhất gồm điều kiện, HTTP, mã đầy đủ và `details.reason`. Ghi một quy ước: "mọi mã lỗi trong SPEC này mang tiền tố `ROLE_RIGHT.` trừ khi ghi khác". Giải thích tại sao lô biến mất giữa hai bước lại là `NO_FREE_SEAT`.

**F8. Bước 5 K2 có điều kiện "đích trả về khác …" khó đọc, và còn dùng chung mã lỗi.**

- Dòng trích: "đích trả về khác `subscriptionLineId` đã gửi hoặc không `ACTIVE` ⟹ 409 `ROLE_RIGHT.SOURCE_NOT_POOL`."
- Khó hiểu: `lockSeatTarget` nhận `{subscriptionId, planId, servingOn}` nên tự chọn dòng. "Đích" là gì, và vì sao có thể khác dòng người dùng gửi? Mã `SOURCE_NOT_POOL` nay phủ cả "không phải thuê bao FIXED" lẫn "dòng đã đổi / không còn hiệu lực". Client không phân biệt được hai tình huống. `planId` và `subscriptionId` lấy từ đâu cũng chỉ được ngầm hiểu từ bước 1.
- Đề xuất: viết một câu giải thích "đích = dòng thuê bao đang phục vụ hôm nay của (thuê bao, plan)". Dùng hai `reason` riêng, hoặc xác nhận chủ ý dùng chung mã.

**F9. `role_right` quan hệ với `source` và với các hàng cũ chưa rõ.**

- Dòng trích: `role_right = true`, `source ROLE_RIGHT`, `RENEWAL_CARRY`, CHECK "`role_right ⟹ source IN ('ROLE_RIGHT','RENEWAL_CARRY')`".
- Khó hiểu: có hai dấu hiệu cho cùng một khái niệm (`source = ROLE_RIGHT` và `role_right = true`). Vì sao cần cả hai? Có hàng `RENEWAL_CARRY` với `role_right = false` không? Thuật ngữ "Quyền theo vai" (§0) nói "cột `role_right = true`" nhưng bước 8 lại tạo `source ROLE_RIGHT`.
- Đề xuất: thêm một đoạn "vì sao hai trường": `source` ghi nguồn gốc của hàng, `role_right` là cờ theo hàng, để carry giữ lại.

**F10. Job quét: hai nghĩa ở "ứng viên" và "hàng gia hạn chưa bắt đầu".**

- Dòng trích: "`valid_until IS NULL` (gồm hàng gia hạn chưa bắt đầu), không có tác vụ `REVOKE` đang sống mang lý do `ROLE_ENDED` chưa rút" và "Hàng kỳ cũ đã có `valid_until` (vì carry) không xử lý".
- Khó hiểu: "chưa rút" nghĩa là gì (lý do đã bị rút khỏi tác vụ?). Cơ chế "rút lý do" chưa được nêu ở đâu. "Tác vụ sống" cũng không được định nghĩa (chưa hoàn tất? chưa hủy?). VD-25 dùng nó mà không giải thích "hủy nghỉ việc".
- Đề xuất: định nghĩa "tác vụ sống" và "lý do bị rút" ở §0, kèm một ví dụ trạng thái.

**F11. Bước 2 job: tham số `RevocationService.open` quá dày mà không có giải thích.**

- Dòng trích: "`decision: { decidedByEmployeeId: null, decidedRole: 'SYSTEM', referenceKind: 'ROLE_RIGHT', referenceId: assignmentId }, noReopenAfterFailure: true`", "Đã có tác vụ sống ⟹ thêm lý do (luật có sẵn)".
- Khó hiểu: `noReopenAfterFailure` làm gì? "`system`" là biến nào? "Luật có sẵn" là luật nào, ở đâu? `referenceKind: 'ROLE_RIGHT'` có cần thêm vào một enum không? M1 không liệt kê nó.
- Đề xuất: mô tả bằng một câu mỗi tham số, và nói rõ `referenceKind` là chuỗi tự do hay enum. Thay "luật có sẵn" bằng tóm tắt một câu kèm đường dẫn.

**F12. Phần chi phí: "Chưa phân bổ" và "seat-tháng" chưa định nghĩa.**

- Dòng trích: "Seat-tháng của quyền theo vai vào _Chưa phân bổ_", "`costCenterId = null` khi `roleRight` — mọi ngày của đoạn", "Không khoản cam kết", "chốt seat-tháng".
- Khó hiểu: "đoạn" là gì? "Khoản cam kết" là gì? "Chưa phân bổ" là một cost center đặc biệt hay chỉ là "null"? Vì sao K4 không tính seat-tháng (không nêu lý do)? VD-1 nói "dòng còn 0" mà chưa nói đơn vị "ghế".
- Đề xuất: thêm vào §0 các định nghĩa: seat-tháng, đoạn, khoản cam kết, "Chưa phân bổ". Thêm một câu giải thích K4 vì sao không có seat-tháng.

**F13. Mốc "sau Đợt 3 merge hết" và tên migration mơ hồ khi thi hành.**

- Dòng trích: "Đợt 3b bắt đầu sau khi Đợt 3 merge hết", "Nếu Đợt 3 merge làm `…010400` / `…010500` không còn lớn hơn migration cuối ⟹ đổi tên … (gate `migration-order`)" và PLAN "(A-cat, A-req, B)".
- Khó hiểu: ai xác nhận "merge hết"? "Nền code `30852d362`" khác trạng thái sau Đợt 3, vậy toàn bộ số dòng trong §2 (ví dụ `catalog.api.ts:388`) có thể đã lệch. Đổi tên thì giá trị tên cũ trong PLAN T1 và các tên `20261222000100_it_evidence_owner` phải được chép lại "định nghĩa mới nhất" mà không rõ lấy ở đâu. `migration-order` là gate nào? Còn bước "dừng, báo điều phối" mà không nói điều phối là ai.
- Đề xuất: nêu rõ điều kiện bắt đầu (danh sách PR phải merge), nói số dòng chỉ là gợi ý và phải tìm lại bằng tên hàm, và ghi cách tìm "định nghĩa mới nhất" (lệnh grep cụ thể).

### Minor

**F14. M1 "tệp riêng, không giao dịch dùng giá trị mới".** Dòng trích: "(tệp riêng, không giao dịch dùng giá trị mới)". Câu thiếu động từ và có thể bị hiểu ngược. Đề xuất: "Tệp M1 chỉ chứa `ADD VALUE`; không câu lệnh nào trong cùng giao dịch được dùng giá trị enum vừa thêm (giới hạn của PostgreSQL)".

**F15. M2 "mở hai CHECK của … (chép định nghĩa mới nhất)".** Hai CHECK nào? Tên ràng buộc không được nêu. "guard bất biến `license_assignments` (bản mới nhất)" cũng không chỉ rõ tên trigger/hàm. Đề xuất: ghi tên ràng buộc và tên hàm guard.

**F16. `lockFreeOfLot`: "ORDER BY id LIMIT 1" và "khóa đã rút".** "Rút" (`withdrawn_at`) không được định nghĩa, trong khi VD-4 lấy làm ví dụ. Tương tự "tác vụ cấp chưa có khóa" (VD-6), "khóa đã thu hồi về kho" (VD-18), "`grantable`". Đề xuất: thêm mục thuật ngữ cho khóa license (`IN_STORE`, rút, `grantable`).

**F17. Viết tắt/nhãn không giải thích.** `INV-01` (§2), `BL-D3-1` ("rủi ro có sẵn của cổng", chỉ có mã), `GAP-n`, `egm/11 mục 1, 4`, `MUT`, `VD`, "gate", "barrier", "baseline Slack" (VD-22), "Neon" (tên người hay tên làn?). `3b-1`…`3b-6` (§1) và `T1..T6` (PLAN) là hai hệ đánh số khác nhau cho cùng việc. Đề xuất: mục thuật ngữ + bảng ánh xạ 3b-n ↔ T-n. Ghi "Neon" là tên coder.

**F18. `expectedEndDate` ràng buộc chưa chặt.** Dòng "`expectedEndDate?` (ngày, xem Q2)" và Q2: "bắt buộc với nhóm này, DB đã chặn". Không nói với nhóm khác (nhân viên chính thức) có được gửi không, và có điều kiện ràng buộc ngày (phải lớn hơn hôm nay?) hay không. Đề xuất: bổ sung quy tắc cho cả hai nhóm và kiểm giá trị ngày.

**F19. Mốc thời gian "hôm nay" và "ngày tổ chức".** "`validFrom = grantedOn = hôm nay` (ngày tổ chức)": "ngày tổ chức" nghĩa là múi giờ của tổ chức? Lấy từ đâu? Đề xuất: ghi tên hàm/clock và múi giờ.

**F20. `ALREADY_HELD` mô tả điều kiện nhưng thiếu ví dụ biên.** "hiệu lực hoặc tương lai … `valid_until` rỗng hoặc > hôm nay" và bước 8 còn ánh xạ `OVERLAP` về cùng mã. Vì sao hai mã DB khác nhau cùng đổ về `ALREADY_HELD`? Cũng không nói người có ghế baseline (VD-22) có tính là "đã giữ" không. Đề xuất: viết một câu nêu rằng ghế baseline không tính và vì sao.

**F21. Danh sách §3.2.** "`holderStillApprover` (đọc lúc trả)", "ENDED" không được định nghĩa chính xác ("chưa kết thúc" cho ACTIVE chỉ gián tiếp), "mã, tên" không có tên trường. Đề xuất: ghi tên trường và điều kiện ENDED.

**F22. Danh sách "Không làm" thiếu lý do và chỗ xử lý.** Ví dụ "listener đổi vai", "`takeBack` khi thôi vai", "thuê bao tính theo thành viên" không nói làm ở đâu hay vì sao hoãn. Đề xuất: thêm một cột "ghi chú / ở đâu".

**F23. PLAN: câu mơ hồ khi thi hành.**

- "tên tệp ghi PROGRESS" (T2): coder không biết phải tự tìm tên tệp hay chỉ ghi lại.
- "Kiểm … sửa nếu thiếu" (T3): không có tiêu chí hoàn tất.
- "số route ghim … (+2)": ghim ở đâu, đang là bao nhiêu?
- "mốc CI sau T2 và cuối làn" (Neon cần làm gì khi CI đỏ?).
- "`PROGRESS-D3B.md` … một dòng cuối `logs.txt`" thiếu nội dung dòng đó.
- "SPEC thắng PLAN" tốt, nhưng bảng VD→test trong PLAN không nêu VD-14 có mặt trong tệp song song, dù có nêu, cần bảo đảm khớp với T2 (VD-1→16).
- Đề xuất: viết tiêu chí hoàn thành của mỗi task.

**F24. Bảng VD: cột "Cho / Khi / Thì" ngắn, thiếu giả định.** VD-1 "dòng còn 0" (đơn vị?), VD-8 "403" thiếu mã, VD-19 "Super Admin chuyển vai sang B" mà SPEC không nói chuyển vai làm gì với A, VD-26 "kỳ mới đủ chỗ" không rõ. Đề xuất: ghi mã lỗi đầy đủ ở mọi VD và thêm điều kiện đầu.

**F25. Mâu thuẫn nhỏ giữa "Hàng gia hạn" và "Gia hạn" (§3.4).** "chép … vô điều kiện, không đọc vai" nhưng sau đó job quét sẽ thu hồi nếu hết vai. Đề xuất: một câu nối hai quy tắc để coder biết việc kiểm vai chỉ xảy ra ở job.

## Verdict

Chưa đủ để coder mới tự hiểu và làm đúng: có 13 điểm Major, chủ yếu là mã quyết định (`D16-…`), K2/K4/Q1–Q3, số tầng khóa, bước 5 (tệp bằng chứng) và bảng mã lỗi mâu thuẫn. Cần bổ sung phần thuật ngữ, bảng mã lỗi duy nhất và bảng tầng khóa, rồi review lại.
