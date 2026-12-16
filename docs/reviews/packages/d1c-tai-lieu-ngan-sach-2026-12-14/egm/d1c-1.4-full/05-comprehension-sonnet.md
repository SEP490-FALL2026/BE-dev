# egm-comprehension (Sonnet) — D1c 1.4 — 15/12/2026

## A. Thứ tự, phân làn
1. **Blocker** — N2 (Neon) phải viết lại test `budget-cycle-reserve-after-lock` "`beforeAll` gửi bằng form (§10 helper)" trong khi `buildVersionForm`, `test/support/budget-form.ts`, body `formAttachmentId` thuộc P1-5 của Bảo (merge sau N2). Đề xuất: N2 giữ `attachedVersionFile`, Bảo sửa test sau; hoặc đổi thứ tự.
2. **Major** — bảng tệp chung thiếu `cycle.policy`, `cycle-reserve.service`, `cycle.service`, `version.repo`, `package.service`, `cycle.dto`, `budget-cycles.controller`, test `budget-cycle-lifecycle`/`budget-cycle-reserve-after-lock`.
3. **Major** — "pha 1" và mốc 22/12 hai nghĩa (SPEC: pha 1 merge; PLAN: làn Bảo; P2-1/P2-2 chạy sau N1).
4. **Major** — PROMPT-P1-BAO chỉ kiểm `…7100` (N1), không kiểm N2; thiếu bước "chưa thấy N2 ⟹ ghi logs, dừng chờ".
5. Nit — nhãn phiên bản PLAN 1.4/1.5; SPEC đối chiếu `c0f2dbaeb`.
6. Nit — PLAN "PR riêng nhỏ" vs PROMPT Neon cấm mở PR (ai mở?).
7. **Major** — P2-3 trùng pha 1 (`clearCeilingDocumentPart` §10.2); không rõ phần tăng thêm.

## B. Mơ hồ (tự chọn)
8. **Major** — eval 45 trường: PDF không năm ⟹ nhãn đúng là gì; phân bổ 15 PDF không ấn định.
9. **Major** — luật đổi span tiền / năm / ngày ký chỉ 4 ví dụ (C-37).
10. **Major** — "dự phòng" (reserve phiên bản) vs "dự phòng kho".
11. **Major** — §3.4b: "luật có sẵn" khi chỉ đổi Trần, mã `LOCKED`, câu "409 muộn" mơ hồ.
12. **Major** — dòng `CS-*`/`CP-*` đổi số: lý do không bắt buộc không nói rõ, không có VD.
13. Nit — dòng trùng mã có vào Σ `BASE_MISMATCH` không.
14. Nit — giả định 1 phiên bản mở / Cost Center / năm.
15. Nit — ký tự cấm tên sheet `/ \ ? * [ ] :`.
16. Nit — `CEILING_FILE_*` vs `CEILING_*`; `ceilingMinor` vs `ceilingAmountMinor`.

## C. Thuật ngữ
17. **Major** — trạng thái kỳ/phiên bản (`DRAFT`, `CHANGES_REQUESTED`, `SENT`, `APPROVED_AWAITING_ISSUE`, `APPROVED`, đã tách, kỳ nháp/mở) không liệt kê.
18. **Major** — §8 thiếu D14-57, D15-4, D15-6, D15-12; "D15-11 bảy mặc định §10" không thấy 7 mục trong §10; D14-61 chưa sửa theo D15-7.
19. Nit — Đợt 1b / Đợt 2 không mô tả; vì sao cổng kiểm `…6300`.
20. Nit — trưởng phòng xem tệp phiên bản (`AS_LAST_SENT`) nhưng `GET /budget-versions/{id}` 403 (D15-9) — nói rõ.
21. Nit — "VD-1…" ở §3.4b là VD của spec test khác.

## D. Nhất quán
22. **Major** — PLAN P1-6b còn `ceiling-form-template.listener`, `ceiling-form.policy`, `ceiling-document.service`; §10.5 "bỏ listener BM-13 và `policies`" không rõ bỏ tệp nào.
23. Nit — §3.6 "danh sách đủ: §10.5" nhưng §10.5 chỉ bổ sung.
24. Nit — VD/MUT rải §5 và §10.4; C-42/MUT-15 gán P1-6b nhưng tính năng ở P1-5.
25. Nit — `…7000` tách riêng (`ADD VALUE`) không giải thích, không `lock_timeout`.
26. Nit — C-26 gói 4 ca một ô.

Không lỗi: số học C-1, C-4, C-8, C-9, C-11; hàng C-5; tên sheet C-47; mọi MUT trỏ VD có thật.
