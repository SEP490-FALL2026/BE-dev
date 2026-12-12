# Quyết định điều phối 03/12/2026

## Cách làm từ 03/12 (Owner)

- **Mọi việc code giao Neon** bằng prompt trong thư mục này (`NEON-PROMPT-*.md`). Claude chỉ viết SPEC/PLAN, review độc lập (1 Opus/lượt), verify, tìm lỗi, mở PR khi CI xanh.
- Gói _bằng chứng IT Admin có tệp_ làm **ngay**, Owner giao người khác code.

## PR đã mở

| PR   | Nhánh                              | Trạng thái                                                                                 |
| ---- | ---------------------------------- | ------------------------------------------------------------------------------------------ |
| #132 | `fix/seed-v5-no-tax`               | CI nhánh `46820951348` xanh mọi job trên `d758d8888`; review Opus đã áp — chờ Owner accept |
| #133 | `fix/ai-dept-equivalent-postcheck` | CI chạy theo PR; chạy lại nhóm B E2E (Neon, `NEON-PROMPT-e2e-rerun-b.md`) trước khi accept |

## Owner chốt 03/12 — gói hóa đơn một chạm + Finance ký (`../../packages/invoice-one-touch-2026-12-03/`)

- **Q-2 hóa đơn ngoại tệ:** AI đọc tiền tệ + số tiền; hệ thống **tự quy đổi sang tiền tệ hệ thống** (hiện VND). SPEC đề xuất nguồn tỷ giá, ghi tỷ giá đã dùng, IT thấy và sửa được trước khi nộp. _(Diễn giải của điều phối — Owner xác nhận khi đọc SPEC 2.0.)_
- **Q-3 hóa đơn nhiều dòng:** Owner hỏi SPEC đã xử lý theo từng loại hóa đơn của từng nhà cung cấp chưa ⟹ **chưa** (SPEC 1.0 xử lý chung kiểu gộp dòng). SPEC 2.0 phải nghiên cứu bố cục hóa đơn của các nhà cung cấp trong danh mục/seed (dòng gói, add-on, giảm giá, proration, thuế, tiền tệ) và đề xuất luật theo từng dạng.
- **Q-7 thư:** gửi **mail thật** (SMTP thật), không dùng Mailpit trên VPS.
- Các câu còn lại: **theo khuyến nghị đã qua review Opus** (`REVIEW-opus.md`).

### Owner chốt lần 2 (03/12, chiều) — thay các dòng Q-2/Q-7 ở trên khi mâu thuẫn

- **Q-2 + Q-10 tỷ giá:** không ai nhập tỷ giá. AI tự chọn loại tiền từ hóa đơn (IT sửa nếu sai). **Job nền lấy tỷ giá bán công khai Vietcombank mỗi ngày** vào bảng `exchange_rates`; dùng tỷ giá gần nhất trong 7 ngày trước ngày hóa đơn; không có thì ô VND để trống cho IT nhập. Hóa đơn ghi tỷ giá + nguồn + ngày. Không có màn nhập tỷ giá cho Finance (chỉ nhập tay khi thiếu ngày là tùy chọn sau).
- **Q-11:** dựng mẫu hóa đơn Zoom/Canva/Adobe từ bố cục công khai (ảnh/hướng dẫn trên trang hỗ trợ, diễn đàn) cho eval; ghi rõ là mẫu dựng.
- **Q-12 SMTP:** **giữ Resend** đang dùng (`SMTP_HOST=smtp.resend.com`, người gửi `@novaproj.site`, nodemailer SMTP chung) — không đổi sang Brevo, không đổi code gửi.
- **Q-13:** hai hộp thư thật khác nhau cho NV-FIN1 và NV-ITA2 (hộp Finance Owner giữ, 2FA). Người nhận phải là hộp thật; danh sách `MAIL_ALLOWED_RECIPIENTS` đúng địa chỉ.
- **Domain email seed demo:** đổi `@saoviet.example` ⟹ `@saoviet.novaproj.site`. Thư chỉ gửi tới địa chỉ trong `MAIL_ALLOWED_RECIPIENTS`; mọi địa chỉ khác chặn trước khi gửi (không bounce).
- **Q-14 phí thẻ:** tham số `FX_CARD_FEE_PERCENT` (Finance đặt 0–5 %, mặc định 0), cộng vào số VND quy đổi; IT sửa được.

### Owner chốt lần 3 (03/12)

- **Q-1 thuế khi nhà cung cấp chưa có hồ sơ:** thuế in trên hóa đơn ⟹ _không khấu trừ_, tô kiểm (Owner: không dùng khai báo hồ sơ thuế nhà cung cấp, thuế chỉ tính sau hóa đơn).
- **Q-9 hóa đơn không in kỳ:** kỳ chưa có hóa đơn sớm nhất của đích; không có thì tháng ngày hóa đơn; luôn tô kiểm.
- **Gói chưa có giá / phần mềm nội bộ (PR #132):** trả 0 + cờ `NO_PRICE` thay null ⟹ `NEON-PROMPT-no-price-zero.md`.

### Owner chốt lần 4 (03/12, tối) — gói hóa đơn một chạm, sau review lượt 3

1. **Thuế (R3-I5):** thuế AI đọc được trên hóa đơn **luôn** điền vào "không khấu trừ" + tô kiểm, **bất kể** hồ sơ thuế nhà cung cấp (bỏ bước dùng hồ sơ ở SPEC §3.5; bỏ câu "Finance khai hồ sơ là hết lệch"). B6 hết bị chặn bởi câu hỏi (chỉ còn chờ PR #132 merge).
2. **Email seed demo:** **giữ `@saoviet.example`** — bỏ task S3 đổi miền. Chỉ `NV-FIN1`, `NV-ITA2` đổi sang hộp thư thật qua biến seed. Vẫn áp R3-I3: `MAIL_ALLOWED_RECIPIENTS` bắt buộc mỗi khi `SMTP_HOST` không phải máy cục bộ (không chỉ production); luật hủy `.example` là lớp chính. Thay dòng "Domain email seed demo" của lần 2.

## Owner chốt 03/12 — AI phân tích Request

- Phủ định có phạm vi ("chưa dùng công cụ AI nào cho lập trình") **không** tính mâu thuẫn.
- **`DEPT_HAS_EQUIVALENT` chỉ đếm ghế của đồng nghiệp** (không tính người xin) ⟹ `NEON-PROMPT-dept-equivalent-colleagues.md` (thêm vào PR #133, trước khi chạy lại nhóm B). Lý do Owner: AI chỉ rà và đề xuất, người duyệt quyết cuối.
- Chấp nhận thẻ "đang phân tích" ~5 phút khi breaker mở.
- F-1 seat nền: 1.800.000 (SPEC 2.0); giải thích flow ngân sách ghi ở Docs `Requiments/giai-thich-flow-ngan-sach.md` (Docs `04eadde`).

## Owner chốt 03/12 — F-1 phương án B (`../../packages/f1-boundary-month-2026-12-03/`)

- Q-1…Q-7: **theo khuyến nghị**, sau khi Opus review xong SPEC (review đang chạy lại).

## Owner chốt 03/12 — bằng chứng IT Admin có tệp (`../../packages/it-evidence-file-2026-12-03/`)

- **Mọi chỗ IT Admin ghi bằng chứng đều bắt buộc tệp**, không chia pha: làm cả Pha A và Pha B ngay.
- Q-1 `ALREADY_GONE`: bắt buộc tệp. Q-2 `CUT`: bắt buộc tệp. Q-3 khóa tài khoản/hộp thư: bắt buộc tệp. Q-4 gia hạn: bắt buộc tệp.
- **Q-5 nhận máy và Q-6 đóng phiếu SaaS: cũng bắt buộc tệp** (đổi so với khuyến nghị "không đổi").
- Ô chữ không bắt buộc ở mọi chỗ.
- **Lần 2 (03/12, chiều) — sau review lượt 2:** D-1 một bộ tệp chung cho lần hoàn tất thu hồi (gồm cắt truy cập) ✔; D-2 bản hẹp — đóng Request/dòng chỉ đòi tệp khi có tác vụ cấp cần hủy ✔; **D-3 đổi: các thao tác sửa dữ liệu nhập sai (`deviceVoid`, `saasIssueMarkDuplicate`, `subscriptionLineSeatCorrection`) CŨNG bắt buộc tệp**; D-5 người báo SaaS xem tệp + câu chuẩn khi IT không ghi chữ ✔; D-6 bản hẹp — tệp do IT phụ trách chủ + Super Admin đọc ✔. F-1: cách xử lý seat nền của SPEC 2.0 (review lượt 2 xác nhận) — Owner không phản đối.

## Owner chốt 03/12 — chia gói flow phụ

- Mọi phần flow phụ **dính tool-vendor + MF-5** dồn vào gói **tool-vendor + MF-5** (Owner tự lo, sửa lại theo yêu cầu cô, ở chat điều phối sau): SBF-08 ô số tài khoản ở hãng (#5), SBF-08 `RE_EXECUTION` (#6), SBF-02 tạm dừng khuyến nghị khi nghỉ dài (#10), SBF-01 bước 5 checklist usage (#11a), O-1 job đối soát connector; phần MF-5 của #7 (hạn thu hồi do ghost seat).
- **Gói flow phụ riêng giao Bảo:** bằng chứng IT có tệp (E, SPEC 2.2 sẵn), SBF-17/20 quyền theo vai (#1), SBF-10 dữ liệu cá nhân (#2), SBF-09 lỗi quyền gắn máy (#3), MF-3 thu máy PC khi điều chuyển (#4), SBF-03/18 hạn thu hồi thường + trần giữ quyền (#7 phần chung), SBF-17 nhắc/thu lời mời + SLA cấp (#8), SBF-11 chi phí phần mềm nội bộ (#9), SBF-01 cờ tài khoản máy (#11b), O-2, O-3. SPEC/PLAN các việc chưa có SPEC làm ở chat điều phối sau.

## Chia việc (Owner 03/12)

| Gói                                                           | Người làm                                                                   | Prompt                                      |
| ------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------- |
| Bằng chứng IT có tệp (SPEC 2.3)                               | **Bảo**                                                                     | `NEON-PROMPT-it-evidence-file.md`           |
| F-1 tháng ranh giới (SPEC 2.1)                                | **Bảo**                                                                     | `NEON-PROMPT-f1-boundary.md`                |
| Hóa đơn một chạm + Finance ký OTP (SPEC 2.2)                  | **Owner** (Neon)                                                            | `NEON-PROMPT-invoice-one-touch.md`          |
| PR #133: S-5 + "phòng đã có" chỉ đếm đồng nghiệp + chạy lại B | **Owner** (Neon)                                                            | `NEON-PROMPT-dept-equivalent-colleagues.md` |
| PR #132: `NO_PRICE`                                           | **Owner** (Neon)                                                            | `NEON-PROMPT-no-price-zero.md`              |
| Đổi gói cùng phần mềm                                         | **Owner**                                                                   | prompt sau khi SPEC qua review              |
| OCR deskew                                                    | xong — PR AI-SERVICE #5 (Owner merge + `modal deploy`)                      | —                                           |
| Chạy lại nhóm B E2E (PR #133, lượt 1)                         | ĐÃ XONG 03/12 — thay bằng prompt dept-equivalent-colleagues, không giao lại | `NEON-PROMPT-e2e-rerun-b.md`                |

## Owner chốt 03/12 — `NO_PRICE` (PR #132)

- Hai cờ riêng: `NO_PRICE` (chưa có giá) và `NOT_APPLICABLE` (phần mềm nội bộ); mọi số = 0.
- Thuê bao `unitPrice` trống nhưng dòng có giá ⟹ `NO_PRICE` + ghi chú "giá nằm ở `lines[]`".
- ~~PR #132 chờ FE/Mobile~~ — **Owner 03/12: không chờ FE/Mobile**; họ sửa theo mô tả API. Điều phối phải viết **mô tả API kỹ** (Docs `Figma UI-UX/API-Integration/`) cho mọi thay đổi contract của các PR, kèm danh sách chỗ FE/Mobile đang dựa vào giá trị cũ.

## Ghi chú 03/12 tối

- **PR #132 đã merge vào `dev`** (02/12 09:24Z) ⟹ `NO_PRICE` làm trên nhánh mới `fix/no-price-zero` từ `dev`; hóa đơn một chạm B6 hết bị chặn.
- PR #134 `feat/grant-sla-overdue` (nhắc SLA cấp + `due_on`, TC-1007) đang mở — trùng phạm vi việc #8 (SBF-17 SLA cấp) của gói flow phụ Bảo; điều phối review trước khi Owner accept.

## Owner chốt 03/12 — đổi gói cùng phần mềm (`../../packages/plan-switch-2026-12-03/`)

Q-1 chặn (GH-4), bắt khai "thay cho", không cờ ngoại lệ · Q-2 kiểm ngân sách theo toàn bộ gói mới · Q-3 hạn thu hồi gói cũ 2 ngày làm việc · Q-4 dòng Request nhóm bị từ chối `HOLDS_OTHER_PLAN` · Q-5 QĐ mới thay phần F-16 của QĐ-90d (giữ F-24) · **Q-6 hoãn đổi tại chỗ cùng thuê bao** (lỗi rõ `PROVISIONING.SWITCH_SAME_SUBSCRIPTION`) · Q-7 K1 trả trước: trả song song, cảnh báo người duyệt, hoàn tiền ngoài hệ thống · Q-8 ghế đang thu hồi vẫn làm "thay cho" (thêm lý do vào tác vụ đang có) · Q-9 quyền theo vai không tính GH-4, không bị thu hồi qua đổi gói.
