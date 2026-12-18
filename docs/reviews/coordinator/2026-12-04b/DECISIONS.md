# Quyết định điều phối 04/12/2026 (lượt 5)

Tiếp theo `../2026-12-03d/DECISIONS.md`. Quyết định của **Owner**, chưa phải xác nhận GVHD/hội đồng.

## Tool-vendor / MF-5 v2 — các câu còn lại (Owner 04/12 trưa)

Bối cảnh: Owner đã chọn Q-T1 = B có điều kiện (làm đủ SPEC 2.0 trước demo 07/12, hỏi đáp từng phần trước) — `coordinator/2026-12-03d/DECISIONS.md`.
Câu hỏi gốc: `packages/tool-vendor-2026-12-02/v2/REVIEW-READINESS-opus.md` §2, `coordinator/2026-12-03/SBF-REMAINING.md` §2.

| Mã        | Việc                                                                                                                                                            | Owner chọn                                                                                                                                                                                                                    | Khuyến nghị điều phối         | Ước code                 |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | ------------------------ |
| #6        | `SBF-08` quyết định _Cấp lại_ / _Thu hồi lại_ ⟹ mở tác vụ `SBF-17`/`SBF-18` nguồn `RE_EXECUTION`                                                                | **Làm trước demo**                                                                                                                                                                                                            | Sau demo                      | ~5 giờ                   |
| #10       | `SBF-02` khuyến nghị chưa quyết **tạm dừng** khi người giữ nghỉ dài (thay vì đóng `OUT_OF_SCOPE`), tự mở lại khi quay lại (`US-03-03`)                          | **Làm trước demo**                                                                                                                                                                                                            | Sau demo                      | ~5 giờ                   |
| #11a      | `SBF-01` bước 5 checklist đọc trạng thái import usage thật (bỏ `NOT_BUILT_YET`)                                                                                 | **Làm trước demo**                                                                                                                                                                                                            | Như Owner                     | ~1,5 giờ                 |
| #7 (MF-5) | `QĐ-116q` hạn thu hồi thường 5 ngày làm việc + nhắc quá hạn cho tác vụ thu hồi nguồn MF-5; phần hết hạn/hoàn trả/điều chuyển của #7 vẫn sau demo (gói flow phụ) | **Làm phần MF-5 trước demo**                                                                                                                                                                                                  | Sau demo                      | ~3 giờ                   |
| Q-3       | Thêm ứng dụng **Claude Team** vào danh mục + allowlist                                                                                                          | **Thêm**                                                                                                                                                                                                                      | Không thêm                    | xem dưới                 |
| Q-3a      | Giữ câu chuyện Shadow IT của collector                                                                                                                          | **Kể theo dòng thời gian:** allowlist v1 (D0−31) chưa có Claude ⟹ collector ghi ENG2 dùng Claude Code ngoài allowlist (`COLLECTOR_UNLISTED`) ⟹ công ty mua Claude Team ⟹ allowlist v2 (~D0−10) thêm Claude; hồ sơ cũ đã xử lý | Như Owner                     | ~+2 giờ seed             |
| Q-3b      | Ghế Claude Team                                                                                                                                                 | **2 ghế: ENG2 (dùng đều, `ACTIVE` từ collector) + ENG1 (có ghế, không dùng)** — không ghế dư G1; seed cân lại ngân sách ENG để các ca ngân sách demo không đổi                                                                | Như Owner                     | trong seed               |
| Q-4       | Ứng dụng agy                                                                                                                                                    | **"Google Antigravity" `K1`, không thuê bao, không ghế**                                                                                                                                                                      | Như Owner                     | trong seed               |
| Phần E    | Tool (`Tool-SEP` `feat/be-send-v2`, Phú review)                                                                                                                 | **Đủ T-1 + T-2 + T-3 như SPEC** (kèm Q-5, Q-9 = A đã chọn: phát hành thông báo cờ `includesAccountIdentity` cùng đợt deploy ⟹ mọi máy thật dừng gửi tới khi xác nhận lại)                                                     | T-1 + T-2 trước, T-3 sau demo | ~11 giờ Tool + ~6 giờ BE |
| Phần F    | Seed MF-5                                                                                                                                                       | **Đủ:** (1) 3 bẫy TC-2, (2) ChatGPT Business 4 cửa sổ, (3) lịch sử collector 6 máy ~31 ngày; dữ liệu MF-5 mới giữ nguyên khi làm lại seed gọn                                                                                 | Như Owner                     | ~15 giờ                  |
| Q-T3      | Đường nạp facade allowlist cho seed (`REVIEW-READINESS` B-4)                                                                                                    | Điều phối chọn mặc định **A**: nạp ở module gốc dưới `src/cli/seed`, **không** đổi luật tầng kiến trúc (không cần Owner vì không đổi luật). Nếu dependency-cruiser chặn ⟹ hỏi Owner trước khi đổi `SAME_TIER`                 | —                             | —                        |

Ghi chú cần kiểm khi viết SPEC 2.1:

- Q-3b: ENG1 "có ghế, không dùng" ra G4 **chỉ khi** luật coi dữ liệu collector (máy đã xác nhận, công cụ trong allowlist, 0 phản hồi) là bằng chứng vắng.
  Nếu luật hiện hành chỉ coi collector là bằng chứng dương ⟹ ghế ENG1 ra `INSUFFICIENT_EVIDENCE`/`NO_DATA`; SPEC 2.1 ghi đúng kết quả theo code và báo Owner, **không** đổi luật.
- Q-3a: kiểm `COLLECTOR_UNLISTED` sinh từ đâu và có còn hiện khi allowlist v2 đã có Claude (hồ sơ lịch sử vs hồ sơ mở).
- Q-3 đổi `REVIEW-READINESS` M-3/§11.6 (ca "ngoài allowlist", tài khoản Codex `OTHER` của ENG2 giữ nguyên).

## Hóa đơn từng kỳ + cấu hình kho K2/K4 (Owner 04/12 trưa)

- **Tác vụ IT mỗi kỳ = Làm trước demo** (khuyến nghị điều phối: sau demo). Mỗi kỳ thanh toán của thuê bao sinh một tác vụ có hạn trong hàng việc IT,
  đóng khi nộp hóa đơn đúng thuê bao; thông báo + cờ hiện có giữ. Ước ~6–8 giờ, lane riêng song song tool-vendor (không chồng file).
- Trước SPEC: 1 Opus rà trọn đường "kỳ ⟹ nộp hóa đơn đúng thuê bao" + cấu hình kho K2/K4, rồi SPEC/PLAN cùng lượt.

## Tài liệu API (Owner 04/12 trưa)

- **Gộp lượt #160 (đổi gói) vào lượt review #157/#158**: review r3 liệt kê luôn việc phải viết cho #160 (BE `39be2d8d5`), Sonnet sửa + viết một lượt, rồi review nhỏ.

## Cách làm 2 gói (Owner 04/12 trưa)

Tool-vendor/MF-5 v2 và hóa đơn từng kỳ: **trước hết review + verify luồng nghiệp vụ từng gói để Owner hiểu** (`FLOWS-WALKTHROUGH.md` mỗi gói:
hôm nay hệ thống làm gì ⟹ gói định đổi gì ⟹ ví dụ dữ liệu demo ⟹ điểm cần chốt F-n/P-n), rồi đi cùng Owner map và sửa dần từng điểm, **sau cùng** mới
cập nhật thành 2 SPEC (tool-vendor SPEC 2.1, hóa đơn kỳ SPEC 1.0) ⟹ review độc lập ⟹ prompt coder.

## Rủi ro lịch (đã báo Owner)

Tổng code trước demo ≈ 54,5 giờ (SPEC 2.0) + 14,5 giờ (#6, #10, #11a, #7 MF-5) + ~2 giờ (Q-3a). Sau gói này mới tới làm lại seed gọn, lượt 2 rà soát, deploy 06/12, `seed:reset` sáng 07/12.
Hướng giảm rủi ro: 3–4 lane song song không chồng file; contract BE (CK-1) sớm cho Tool; seed bắt đầu S0 (bẫy TC-2) ngay trên `dev`.

## Đi qua luồng tool-vendor — lượt 1 (Owner 04/12 chiều, `packages/tool-vendor-2026-12-02/v2/FLOWS-WALKTHROUGH.md`)

Điều phối đã tự kiểm 4 khẳng định nặng của walkthrough (collector chỉ là bằng chứng dương `usage-gates.policy.ts:107`; cổng thu hồi chặn quyền đã kết thúc
`revocation.policy.ts:47`; `onboarding`/`usage` cùng tầng `scripts/arch/tiers.cjs`; `COLLECTOR_UNLISTED` theo allowlist hiện hành lúc nhận lô `ai-usage-batch.service.ts:88-101`) — đúng.
Đính chính: phương án Q-3b lượt trước ghi "ENG1 ⟹ G4 từ collector" là **sai** (collector không kết luận vắng).

- **BỎ HẲN SHADOW IT KHỎI PHẠM VI (Owner 04/12, lý do: "khó control"):** PP-4, FR-6 (BRD §5.6 _Đối soát chi phí phần mềm_), `SBF-08` (đối soát tài khoản ở hãng:
  `NO_ASSIGNMENT`, `UNMATCHED_IDENTITY`, `COLLECTOR_UNLISTED`, ô QĐ-116k/`ACCOUNT_COUNT`), `SBF-07a` (hồ sơ ngoài quy trình). Cần QĐ mới + sửa BRD/Scope/sơ đồ;
  cần chuẩn bị lời giải thích cho hội đồng (PP-4 có trong bản đăng ký đồ án — BRD Phụ lục C).
  - **Trước demo = xóa khỏi seed, giữ code:** gói làm lại seed gọn không tạo hồ sơ `SBF-08`/`SBF-07a`, không có công cụ ngoài allowlist. Code/route để nguyên;
    gỡ bằng gói deprecation sau demo (`agent-skills:deprecation-and-migration`).
  - **KPI-1 giữ cho PP-3** (tỷ lệ chi tiêu khớp danh mục, từ chi tiêu đã ghi); bỏ phần "chi ngoài quy trình do phát hiện". Kiểm code KPI-1 có phụ thuộc `SBF-07a` không.
  - **Claude Code bỏ khỏi seed:** collector chỉ Codex + agy (đều trong allowlist). **Q-3 = bỏ Claude Team** (thay quyết định trưa), không allowlist v2 (Q-3a hết hiệu lực).
  - Hết hiệu lực trong gói tool-vendor: **#6 `RE_EXECUTION`** (F-13/F-14 vừa chọn "chỉ Thu hồi lại" — nay bỏ), **Phần C/#5 ô QĐ-116k**, Q-B08, F-2, F-4…F-8, F-15, F-27, F-28;
    ca `NO_ASSIGNMENT` (ENG1 ChatGPT) trong luồng 1.
  - Cần xem lại khi đi qua gói hóa đơn: `SBF-11a` (lệch hóa đơn so với cam kết) và phần "đối soát hóa đơn" của FR-6.4 có thuộc phần bỏ không.
- **F-21 = A:** thêm cạnh `onboarding → usage` vào `SAME_TIER` (`scripts/arch/tiers.cjs`), đọc qua facade công khai của `usage`; ghi lý do ở `docs/rules`.
- **F-23 = A:** hạn thu hồi thường 5 ngày LV (QĐ-116q) cho tác vụ thu hồi nguồn MF-5 tính **từ ngày IT được làm** (hết ân hạn 7 ngày) — QĐ mới làm rõ.

## Đi qua luồng tool-vendor — lượt 2 (Owner 04/12 chiều) — đã chốt hết điểm F-n còn hiệu lực

- **#10:** F-16 = A (job hằng ngày + kiểm ngay trước khi trưởng phòng quyết, theo mẫu điều chuyển; migration nới CHECK `pause_transfer_id`);
  F-17 = A (mở lại ⟹ vào hàng chờ với hạn mới); F-18 = giữ (bàn giao nghỉ việc vẫn đóng `OUT_OF_SCOPE`); F-19 = chấp nhận (tử số KPI-5 có thể tăng);
  F-20 = A (demo: Super Admin xác minh N01 của ENG5 trực tiếp ⟹ Jira G3 tạm dừng; không thêm seed).
- **Bẫy TC-2:** F-26 = A — (1) ITA2 ghế Jira cờ tài khoản máy, 100 ngày không hoạt động; (2) người ngoài ENG có ghế M365 100 ngày + đã ghi nghỉ dài;
  (3) ghế Figma cấp D0−40 (độ phủ < 60). Lane seed chọn người (2)(3), không đụng ca G đang có, ghi README seed.
- **ChatGPT:** F-1 = A (G4 = FIN1, FINH quyết; G3 = DES1, DESH quyết); F-3 = runbook dữ liệu thật. **Không** đưa ENG1 vào file ChatGPT (ca `NO_ASSIGNMENT` bỏ theo quyết định bỏ Shadow IT).
- **Tool:** F-9 = A (phát hành thông báo cờ `includesAccountIdentity` ngay sau deploy 06/12; Owner + Phú xác nhận lại máy demo cùng buổi; ghi runbook deploy);
  F-10 = giữ 17:00 + gửi bù 14 ngày; F-11 = chỉ khớp email chính xác (ghi giới hạn); F-12 = duyệt nguyên văn câu minh bạch SPEC 2.0 §8.4.
  Seed không có Claude ⟹ kênh tài khoản trong seed chỉ có Codex (COMPANY/OTHER); Tool vẫn hỗ trợ Claude theo SPEC.
- **#11a:** F-22 = A (`DONE` khi ≥ 1 lần nhập usage đã xác nhận hoặc ≥ 1 ngày collector; không chặn bước khác).
- **#7 MF-5:** F-24 = chỉ tác vụ thu hồi nguồn `GHOST_SEAT`; F-25 = nhắc người đã nhận tác vụ ⟹ IT phụ trách ⟹ mọi IT Admin, 1 lần/tác vụ/ngày LV, không báo Super Admin.

⟹ Tool-vendor đủ điều kiện viết **SPEC 2.1** (sau khi đi xong gói hóa đơn kỳ, để tách lane/chồng file một lượt).

## Đi qua luồng hóa đơn từng kỳ (Owner 04/12 chiều, `packages/invoice-period-2026-12-04/FLOWS-WALKTHROUGH.md`) — đã chốt hết P-n

Điều phối tự kiểm 3 phát hiện I nặng nhất: F-1 (`subscription-link.service.ts:166-171` — hóa đơn cả kỳ thứ hai qua được), F-2 (`purchase-invoice.repo.ts:326-352`
không lọc lần mua seat), F-10 (`subscription-period.service.ts:128` `recordedAt = createdAt`) — đúng. Lưu ý: "thông báo hiện có" cho kỳ **không tồn tại** (F-8).

| Mã         | Owner chọn                                                                                                                                                                                                                 |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P-1        | Tác vụ **chỉ thuê bao K2** (chu kỳ tháng/quý/năm); K1 giữ cờ; K4 ⟹ P-15                                                                                                                                                    |
| P-2        | Sinh **đúng ngày thanh toán**, hạn = **ngày làm việc thứ 5** (cùng mốc cờ), không tham số mới                                                                                                                              |
| P-3        | Đóng khi có hóa đơn **đã nộp** gắn đúng thuê bao + tháng thuộc kỳ; **bị trả lại ⟹ mở lại**; hóa đơn mua thêm seat **không** đóng (sửa F-2 cho cờ); nhiều dòng ⟹ đóng khi **mọi dòng còn sống** có hóa đơn (sửa F-3 cho cờ) |
| P-4        | Người nhận = **IT phụ trách thuê bao hiện tại** (đổi người ⟹ tác vụ đi theo, QĐ-118f); không có người dùng được ⟹ tác vụ chờ + báo Super Admin                                                                             |
| P-5        | **Sửa F-4 trước demo** (hủy ở điểm điều chỉnh ⟹ không sinh kỳ sau; kỳ đã tới ngày thanh toán giữ tác vụ); **F-5 (gói năm) sau demo**                                                                                       |
| P-6        | Khi bật: tạo tác vụ (đã quá hạn) cho **mọi kỳ đang bị cờ** + kỳ mới                                                                                                                                                        |
| P-7        | Thông báo **khi mở + khi quá hạn** cho IT phụ trách (lấp `SBF-19` "nhắc IT nộp")                                                                                                                                           |
| P-8        | Thuê bao _hãng xuất hóa đơn sau_ (Figma): hạn tác vụ **và cờ** = ngày thanh toán **kỳ kế** + 5 ngày LV (gói năm 95 ngày như QĐ-115p)                                                                                       |
| P-9        | IT **không** đóng tay (chỉ hóa đơn hoặc thuê bao kết thúc đóng)                                                                                                                                                            |
| P-10       | Seed **lùi ngày tạo** 3–4 thuê bao (tiền lệ lùi ngày xếp phòng), đủ tác vụ mở trong hạn / quá hạn / đã đóng / mở lại do bị trả, 2–3 mỗi trạng thái; file seed riêng                                                        |
| P-11       | QĐ mới "tác vụ nộp hóa đơn mỗi kỳ" (sửa câu `QĐ-111x`) + sửa `SBF-19`/`SBF-20`/BRD cùng gói                                                                                                                                |
| P-12       | **Chặn** hóa đơn cả kỳ thứ hai cùng thuê bao cùng tháng (`LINE_ALREADY_INVOICED`, đúng `SPEC-B3` N7)                                                                                                                       |
| P-14       | **Cờ "ngoài thời hạn"** (không chặn) khi tháng không thuộc kỳ của bản ghi được chọn; so tên hãng sau demo                                                                                                                  |
| P-15       | Lô K4 chưa có hóa đơn vào danh sách cờ — **sau demo**                                                                                                                                                                      |
| P-16       | 5 ngày LV giữ **hằng số**; QĐ mới ghi rõ (hết mâu thuẫn QĐ-111x / QĐ-115an)                                                                                                                                                |
| P-17, P-18 | Gói quý / hóa đơn nhiều tháng sau demo; hóa đơn gói năm trên dòng kho giữ theo R-51                                                                                                                                        |
| SBF-11a    | **Giữ**, chuyển sang PP-3 (cờ lệch số lượng/đơn giá khi nộp hóa đơn); bỏ nhánh chuyển sang hồ sơ ngoài quy trình `SBF-07a`                                                                                                 |

⟹ Hai gói đủ điều kiện viết SPEC: tool-vendor **SPEC 2.1 / PLAN 2.1**, hóa đơn kỳ **SPEC 1.0 / PLAN 1.0** (chung một bảng chia lane, không chồng file).

## Mục tiêu demo 07/12 (Owner 04/12 chiều)

- Demo 07/12 chỉ để quyết **có được ra hội đồng chính thức** ⟹ cần demo đủ **happy case + vài exception case của 5 MF + vài flow phụ**. Sau đó mới kiểm nghiệp vụ đã chắc
  và kỹ chưa rồi mới ra chính thức.
- **Điểm nhỏ để sau demo:** AI hóa đơn R3-M1 (mẫu trống), R3-M2 (`incl. GST`), R3-M3 (`pcs.`/cột thuế suất); các Minor khác cùng loại.
- **Hai gói vẫn làm đủ trước demo** (Owner giữ quyết định sáng; điều phối khuyến nghị chỉ phần tối thiểu, Owner không chọn). Rủi ro lịch: lượt 2 + seed dồn sang 06/12.

## Verify K1/K2/K4 (Owner 04/12 chiều, `packages/invoice-period-2026-12-04/VERIFY-K1-K2-K4.md`)

- **K1 chỉ còn gói tháng** (bỏ K1 năm; muốn rẻ hơn ⟹ K2). Cần QĐ mới + sửa BRD FR-1.3(7), FR-5.8, `QĐ-116ad`/`QĐ-116al` thành lịch sử. ~2–3 giờ code.
- **K1 tháng: tác vụ nộp hóa đơn mỗi tháng** cho IT phụ trách phòng của người dùng, dùng chung cơ chế tác vụ kỳ của gói hóa đơn kỳ (mở rộng P-1). ~+1 ngày.
- **K2 hóa đơn lần mua thêm seat = chỉ IT phụ trách thuê bao nộp**; bỏ người ghi lần mua khỏi nhắc quá hạn. IT phụ trách phòng ghi lần mua, hoàn tất tác vụ cấp kèm tệp bằng chứng (#157), không nộp hóa đơn. ~1–1,5 giờ, không đổi API.
- Luồng tiền khi cấp từ kho (mục D): khớp BRD, không sửa.
- **K4: tác vụ nộp hóa đơn lần mua lô làm trước demo** (mỗi lô mới một tác vụ, hạn 5 ngày LV — QĐ-103l, chung cơ chế tác vụ kỳ); 3 ca nghiệp vụ K4 khác
  (key theo người có kỳ ⟹ K2, key theo máy có kỳ, bảo trì theo năm) **sau demo**. Owner: "cần xử lý hết trước demo".
- **K1 thời hạn khi bỏ gói năm:** Owner chưa chốt — yêu cầu research cách các hệ thống lớn (Zylo…) tối ưu chi phí gói cá nhân năm trước khi chọn.

## Đối soát thành viên giữ lại làm kiểm soát nội bộ (Owner 04/12 chiều — sửa một phần quyết định "bỏ Shadow IT")

Lý do: câu hội đồng "IT tự ý gán seat Trống cho mình ngoài hệ thống thì sao?" — trong hệ thống không làm được (tác vụ cấp bắt buộc Request đã duyệt — SoD-5;
IT tự thực thi ⟹ cờ audit + báo Super Admin `IT_ADMIN_SELF_EXECUTED`, `provisioning.policy.ts:249`, `provisioning-task-frame.service.ts:218`); ngoài hệ thống chỉ phát hiện
bằng so danh sách thành viên ở hãng với quyền đã ghi.

- **GIỮ** phần `SBF-08` "thành viên trong workspace công ty mà không có quyền": hồ sơ `NO_ASSIGNMENT`, `UNMATCHED_IDENTITY` (code có sẵn, 0 code mới). Seed giữ 1–2 hồ sơ
  `NO_ASSIGNMENT` để demo câu này (ca ENG1 · ChatGPT của tool-vendor dùng lại được).
- **VẪN BỎ** phần Shadow IT tìm phần mềm ngoài danh mục: `COLLECTOR_UNLISTED`, ô số tài khoản ở hãng/`ACCOUNT_COUNT`, #6 `RE_EXECUTION`, Claude Team; PP-4 viết lại thành
  "kiểm soát tài khoản trong workspace công ty" khi sửa BRD.
- Mở khi viết SPEC tool-vendor 2.1: hồ sơ `NO_ASSIGNMENT` đóng bằng quyết định nào khi `SBF-07a` (hồ sơ ngoài quy trình) bị bỏ — code hiện có `FALSE_ALARM` / `OUT_OF_PROCESS`.
- Giới hạn ghi rõ: K4 kích hoạt khóa ngoài hệ thống không phát hiện được (trừ đối chiếu số kích hoạt ở trang hãng).
- **K1 tháng: 1–12 tháng mỗi Request**, dùng tiếp qua Request tiếp tục; K1 không có "Dùng lâu dài" (sửa `QĐ-111i`, hằng số `K1_TERM_LIMIT_MONTHS` 9 ⟹ 12). Căn cứ research
  Docs `Research-AI/vendors/k1-goi-ca-nhan-nam-2026-12-04.md` (Docs `758a29a`). Kèm: danh mục ghi rõ JetBrains cá nhân không làm K1 (hãng cấm công ty trả tiền).
- **"Dùng lâu dài" của K2/K5: giữ nguyên** (form có 1–12 tháng hoặc Dùng lâu dài).
  Tài liệu giải thích: Docs `Requiments/giai-thich-thoi-gian-dung.md`.

## Chính sách (Owner 04/12 tối)

- **Tải chính sách dạng PDF = BE thêm `format=pdf`** cho `GET /policies/{code}/document` (hiện chỉ `md`/`html`, `policy-reading.controller.ts:102-150`): dựng bằng
  `pdf-lib` + `@pdf-lib/fontkit` (đã có trong BE) với font tiếng Việt giấy phép mở; nội dung như bản HTML (tiêu đề, phiên bản, ngày hiệu lực, các mục, checklist từng bước);
  cùng audit `POLICY.DOCUMENT_DOWNLOADED`; OpenAPI + mô tả FE. ~5–7 giờ. Làm trong gói trước demo (lane riêng, module `policies`).
- Sửa chính sách: Super Admin dùng luồng có sẵn (nháp ⟹ xuất bản kèm căn cứ ban hành); không cần code mới.

## Review tiền K2/K1/K4 (Owner 04/12 tối, `packages/invoice-period-2026-12-04/REVIEW-MONEY-K2-K1-K4.md` — 0 C · 4 I · 5 M)

Điều phối tự kiểm I-2 (`purchase-invoice-pool-expectation.service.ts:226` `billingDay = serviceMonth`) và I-3 (`seat-month.repo.ts:241-256` tổng công ty theo hóa đơn) — đúng.

- **I-3 trước demo** (gói hóa đơn kỳ): dòng đối chiếu để tổng các phòng + chưa phân bổ + dòng đối chiếu = tổng chi công ty (FR-5.1(1)). ~2–3 giờ.
- **I-2 trước demo** (gói hóa đơn kỳ): số kỳ vọng hóa đơn kỳ tháng K2 lấy số seat ở **ngày thanh toán**, không phải ngày 1. ~1–2 giờ.
- **I-1 trước demo** (Owner chọn, khuyến nghị điều phối là sau): giá dòng có **ngày hiệu lực**; chi phí seat Trống tháng cũ giữ giá cũ. ~4–6 giờ, có migration.
- **I-4 + M-1:** trước demo chỉ ghi tài liệu bảo vệ (thuế/phí K2 ở kho; credit trừ vào hóa đơn sau); sau demo: dòng "thuế/phí ước tính của kho" trong gợi ý Dự phòng (~2 giờ),
  ghi credit memo (~3–4 giờ).
- M-2…M-5, Nit: sau demo.

## SPEC 1.0 hóa đơn kỳ — câu Owner (04/12 tối)

- **Q-1 = A:** khi bật, mọi lô K4 mua trong 12 tháng chưa có hóa đơn đều có tác vụ.
- **Q-2 = B:** tải chính sách (md/html/pdf) **không** ghi audit; sửa chữ mô tả route (bỏ câu `POLICY.DOCUMENT_DOWNLOADED`).
- **Q-7 = A:** tác vụ hóa đơn của lô K4 mua cho Request giao IT đang làm cho phòng của Request (người nộp được hóa đơn).
- **Q-3 = sau demo (ghi chú kỹ):** trước demo seat-tháng tính lại tháng cũ khi đóng quý vẫn dùng giá hiện tại như code hôm nay (chỉ lệch khi vừa sửa giá dòng vừa
  đóng quý — kịch bản demo không có); sau demo tính theo giá của từng tháng (bảng giá theo tháng của I-1). Ghi vào backlog sau demo + tài liệu bảo vệ.
- **Q-4 = A:** 95 ngày của gói năm _hãng xuất hóa đơn sau_ lấy từ tham số có sẵn `SEAT_PURCHASE_LATE_INVOICE_DAYS`.
- **Q-5 = A:** quyền/Request K1 năm cũ chạy tiếp như lịch sử; chỉ chặn khai gói K1 năm mới.
- **Q-6 = A:** I-2 áp mọi chu kỳ tháng/quý/năm.
- **Q-8 = A:** Request K1 nhóm: một tác vụ mỗi Request mỗi tháng.

## Verify nghiệp vụ + hiện trạng code tool-vendor (Owner 04/12 tối, `packages/tool-vendor-2026-12-02/v2/VERIFY-BUSINESS.md` — 1 C · 8 I · 9 M)

Điều phối tự kiểm C-1 (`usage/vendor-account-review/vendor-account-decision.service.ts` chỉ chặn NOT_FOUND/ALREADY_DECIDED, không kiểm người quyết ≠ người bị phát hiện)
và I-3 (`usage-evidence.repo.ts` `unmatched` đọc cả `DISMISSED`) — đúng.

- **Q-V1 (C-1 + I-4) = A:** cấm IT tự quyết hồ sơ `NO_ASSIGNMENT` về chính mình (IT khác quyết); mở hồ sơ về một IT Admin ⟹ báo Super Admin; Super Admin xem được hàng hồ sơ;
  bật cờ "tài khoản máy" ⟹ báo Super Admin (mẫu `IT_ADMIN_SELF_EXECUTED`). ~3–4 giờ, không migration. Vào SPEC 2.1.
- **Q-V2 (I-2) = A:** danh sách thành viên (Members / mọi nguồn danh sách thành viên) mà không có ghế ⟹ mở `NO_ASSIGNMENT` "là thành viên ngày dd/mm"; QĐ làm rõ FR-4.8. ~2–3 giờ.
- **Q-V4 (I-3) = A:** chỉ định danh chưa khớp còn `OPEN` mới chặn G3; `DISMISSED` không chặn. ~1–1,5 giờ + test.
- **Q-V5 (I-6) = A:** chữ Tool "Xác nhận tự gửi" / "Tắt tự gửi" (giữ QĐ-58f "xác nhận đã biết rõ", không "đồng ý"); câu minh bạch giữ nội dung.
- **Đóng hồ sơ `NO_ASSIGNMENT` = dùng kết cục có sẵn** ("đã gỡ khỏi workspace" đi qua kết cục thu hồi hiện có + tệp bằng chứng; FE đổi nhãn đúng nghĩa); không migration.
- **Q-V6 = A:** seed ChatGPT có ENG1 (Members + Leaderboard, không ghế) để demo `NO_ASSIGNMENT` — thay dòng "không đưa ENG1" ở mục lượt 2.
- Còn để SPEC 2.1 xử lý theo báo cáo: I-5 (Tokens có thể chỉ đếm Codex — ghi giới hạn + runbook), I-8 (bẫy TC-2 số 3 cho người đó sự kiện `Signed in` để dừng đúng cổng độ phủ),
  I-9, M-9…M-11.
- Review SPEC/PLAN (`packages/invoice-period-2026-12-04/REVIEW-SPEC-PLAN-opus.md` — 1 C · 11 I · 13 M; giao sau khi sửa). Owner duyệt 3 mục SPEC tự thêm (R-19): **giữ** 2 ô dashboard IT
  (tác vụ đang mở / quá hạn); **giữ** Finance + Super Admin đọc mọi tác vụ; **giữ** "bị trả lại ⟹ mở lại, không gửi thông báo mở". Q-2 vẫn = B (Owner chọn sau, thắng câu "cùng audit"
  ở mục Chính sách); Q-6 = A (Owner chọn, mở rộng ngoài chữ "kỳ tháng"). Thêm R-20: danh mục ghi JetBrains cá nhân không làm K1.
- SPEC 1.1 + PLAN 1.1 (áp cả 25 R-n; 7 lane L1a/L1b/L2/L3/L4/L5A/L5B, ~60 giờ, đường găng ~17,5 giờ; merge L4→L3→L2→L5A→L1a→L1b→L5B). **Q-9:** Owner — "sửa lại toàn bộ seed sau"
  ⟹ trước demo chấp nhận giới hạn (seed chạy 01/01–~10/04 thiếu tác vụ K2, bước seed ghi `partial` kèm lý do); đưa vào gói làm lại seed gọn.

## Tool-vendor: không demo Tool thật (Owner 04/12 tối)

- Trước demo chỉ **BE + seed mô phỏng**: logic BE đúng với dữ liệu thật của vendor/Tool, seed gửi dữ liệu collector qua đúng route Tool đang dùng
  (`POST /ai-usage-batches`, `POST /ai-tool-status-snapshots`). Không test bằng dữ liệu Tool thật.
- **Sau demo** (thay Phần E = đủ T-1/T-2/T-3 và Q-9 = A cùng đợt deploy): Tool T-1 xác nhận tự gửi, T-2 gửi bù 14 ngày, T-3 theo tài khoản; BE kênh tài khoản
  (`POST /ai-account-usage-batches`, `collector_account_days`, `vendorTenantRef`, session `notice`/`accountTenants`, B12–B16); thông báo cờ `includesAccountIdentity`; F-9, F-11, F-12, Q-5, Q-V5 đi theo.
- Trước demo còn: ChatGPT Members + Leaderboard (`ACTIVE_IN_WINDOW`, ghép roster, Q-7), C-1/I-4 (cấm tự quyết + báo Super Admin), I-2 (thành viên không ghế), I-3 (định danh `DISMISSED`),
  #10, #7 (MF-5), #11a, seed (3 bẫy TC-2, ChatGPT 4 khoảng có ENG1, collector 6 máy Codex + agy, STALE).
- Audit dữ liệu Tool (`v2/AUDIT-TOOL-DATA.md`) vẫn chạy — dùng cho câu hội đồng về dữ liệu cá nhân và cho phần Tool sau demo.
- **Người làm (Owner 04/12 tối):** gói hóa đơn kỳ = **3 chat**: CHAT-A Neon 1 (L2 → L5A → L5B), CHAT-B Neon 2 (L1a → L1b), CHAT-C Codex (L4 → L3); mỗi lane vẫn một nhánh riêng.
  Gói tool-vendor = Bảo một phần + Owner một phần (chia khi có SPEC 2.1).
- Review lượt 2 SPEC/PLAN 1.1: 0 C · 3 I · 5 M (N-1…N-8) — áp vào SPEC/PLAN 1.2 + prompt. **N-8 (điều phối quyết):** migration gói tool-vendor đổi mốc sang `20261228*`
  (sau `20261227000200` của gói hóa đơn kỳ) để thứ tự tên migration khớp thứ tự merge.

## Audit dữ liệu Tool (Owner 04/12 tối, `packages/tool-vendor-2026-12-02/v2/AUDIT-TOOL-DATA.md` — 2 C · 7 I · 7 M)

Điều phối tự kiểm C-2: BE không có lệnh xóa nào cho `ai_usage_days`/trạng thái công cụ (chỉ có job xóa bằng chứng vendor 24 tháng) — đúng.

- **C-2 trước demo (gói tool-vendor BE):** job xóa dữ liệu collector quá 6 tháng (mẫu `VendorAccountEvidenceSweeper`) + sửa câu `retention` của thông báo seed. ~3,5 giờ. Nhánh xóa khi nghỉ việc (FR-10.6) sau demo.
- **Tool vẫn được trình bày/chạy thử cho thầy cô (không demo phần gửi lên BE) ⟹ sửa Tool phần nhẹ trước demo** (~4,3 giờ, repo `Tool-SEP`, Phú review): che email trong báo cáo HTML
  mặc định, dọn dữ liệu của công cụ đã bỏ chọn, gỡ Claude Enterprise Analytics khỏi bản desktop, sửa tài liệu Tool sai (USER_GUIDE/README). Phần nặng (DPAPI + quyền thư mục, dừng ledger khi
  yêu cầu dừng, gộp ledger theo ngày) + T-1/T-2/T-3 sau demo.
- **Văn bản minh bạch trước demo:** thông báo theo dõi trong seed + BRD Phụ lục D: Tool đọc/lưu email tài khoản AI tại máy, gửi **hằng ngày 17:00**, Tool sửa cấu hình Claude/agy, điều xảy ra khi
  dừng thu thập, bỏ tiền tố `[W8]`. ~1 giờ.
- C-1 (T-3 Codex là số cả tài khoản) quyết cùng T-3 sau demo.

## Prompt 3 chat gói hóa đơn kỳ (điều phối quyết 04/12 tối)

- **CHAT-C đổi thứ tự thành L3 → L4**; thứ tự merge **L3 → L2 → L5A → L1a → L1b → L4 → L5B** (L4 độc lập, không lane nào phụ thuộc); mốc migration giữ L3 `20261227000100`, L1a `20261227000200`.

## Tool-vendor: người nhập file vendor + seed collector (Owner 04/12 khuya)

- **Chỉ IT phụ trách ứng dụng/thuê bao** được tạo nguồn usage và nhập file vendor (hôm nay mọi IT Admin — `vendor-import.controller.ts:202`); người phụ trách không dùng được ⟹ Super Admin
  đổi người (QĐ-118f); mã lỗi `NOT_RESPONSIBLE`; seed đổi người nhập cho khớp. ~1,5–2 giờ, vào SPEC 2.1.
- **Seed collector đủ 3 công cụ:** Codex, **Claude Code**, agy — Claude Code trong allowlist từ đầu (không hồ sơ "ngoài allowlist", không gói Claude Team, không ghế ⟹ không ra G). Thay dòng
  "bỏ Claude Code khỏi seed" ở mục Shadow IT.
- Tool hiện ghép ngày dùng theo **máy ⟹ người đang giữ máy**, không theo email; ghép theo email tài khoản AI là T-3 (sau demo).

## Mở rộng mobile (Owner 04/12 khuya, `coordinator/2026-12-04b/MOBILE-SCOPE-ANALYSIS.md`)

Mobile giữ 3 vai (Employee, trưởng phòng, Người duyệt chi); thêm nghiệp vụ web, 0 sửa BE (trừ một câu mô tả SaaS issue sau demo):

- **Trước demo (ghi mô tả API ngay):** M-1 trưởng phòng quyết khuyến nghị MF-5 đủ (xem + bằng chứng + checklist 5.4 + Giữ/Miễn trừ/Thu hồi); M-2 nút "Trình duyệt chi" cho một
  Request vừa duyệt nhu cầu (lô 1 Request, kèm xác nhận dự phòng); M-3 tổng quan phòng + M-4 ngân sách phòng (xem); E-1 tổng quan của tôi, E-2 xin dùng tiếp, E-3 trả lại phần mềm + trạng thái;
  A-1 tổng quan ngân sách công ty (xem); rà soát quý (M-5 phần xem, A-2) + phiên bản ngân sách năm A-3 **chỉ bản xem** (giải trình/duyệt trên web); đổi gói #160 **giữ trên mobile**.
- **Ghi mô tả, đánh dấu "sau demo":** E-5 đọc chính sách, E-6 phần mềm trên máy, E-7 điều chuyển/nghỉ việc của tôi, M-6 Request của phòng, M-7 thành viên phòng, A-4 lịch sử Request công ty,
  E-4 báo lỗi SaaS không tệp (BE sửa câu mô tả "web only"), M-8 trả thay seat, M-9 báo trước biến động nhân sự BM-09.
- **Không thêm:** E-8 gửi lại sau _Trả về_ (giữ QĐ-116ab); danh sách "không nên" của báo cáo (việc IT/Finance có tệp, hàng loạt, AI, OTP ban hành, khóa bản quyền, thiết bị/usage…).
- **QĐ mới "mở rộng mobile"** sửa QĐ-61b, QĐ-66o, QĐ-82l(16) + BRD/Định nghĩa phạm vi — trong lượt đồng bộ tài liệu QĐ-121+.
- **BR (Owner 04/12 khuya, không code):** Tool collector chỉ cài trên máy của người **đang dùng một trong 3 công cụ AI được theo dõi** (Codex, Claude Code, agy). Ghi vào QĐ mới + BRD §5.4.4b/
  văn bản minh bạch trong lượt đồng bộ tài liệu; seed: máy có collector là máy của người dùng các công cụ đó.

## SPEC 2.1 tool-vendor — câu Owner (04/12 khuya)

- SPEC 2.1 + PLAN 2.1 (~65 giờ, đường găng ~22 giờ; lane TV-A Bảo, TV-B/TV-C/TV-S Owner (Neon), TV-T Tool (Owner/Sonnet, Phú review)).
- **OQ-1 = A:** "đã gỡ khỏi workspace" đóng bằng kết cục có sẵn (`OUT_OF_PROCESS` tài sản công ty ⟹ `REVOKED` + tệp), FE đổi nhãn; hồ sơ vẫn hiện ở hàng Finance.
- **OQ-2 = A:** seed có 2 hồ sơ `NO_ASSIGNMENT`: ENG1 (dùng ChatGPT không ghế) + ITA2 (IT Admin là thành viên không ghế ⟹ IT khác quyết, báo Super Admin); bỏ dòng GitHub ENG2 để giữ tổng 2.
- **OQ-3 = A:** hạn thu hồi MF-5 là tham số `GHOST_SEAT_REVOCATION_DUE_WORKING_DAYS` (mặc định 5).
- **Mobile M-2 (Owner 04/12 khuya):** giữ tab "Chờ trình" + trình lại sau _Trả về_ trên mobile (vẫn từng Request một). Review mô tả mobile `948faa2`: 0 C · 5 I · 7 M — đang sửa.
- Review SPEC 2.1 (`v2/REVIEW-SPEC-2.1-opus.md` — 1 C · 8 I · 17 M; điều phối tự kiểm R-1: `decision-transfer.service.ts` mở lại chỉ xóa `pausedAt`). **R-8 áp cả hai gói:** migration tạo bằng
  `pnpm db:migrate:dev --create-only --name …` ⟹ đổi tên thư mục đúng mốc ⟹ `pnpm db:migrate:dev` ⟹ validate/generate (đã sửa PLAN hóa đơn kỳ 1.3a + 3 prompt).
- **Người làm tool-vendor (Owner):** mở **chat mới** cho mỗi lane TV-B, TV-C, TV-S, TV-T (không dùng lại Neon 1/2 của gói hóa đơn kỳ); Bảo TV-A.
- **R-15 (Owner):** giữ đóng `NO_ASSIGNMENT` "đã gỡ" qua đường hồ sơ ngoài quy trình có sẵn (chỉ làm bước đóng, FE nhãn "Đã gỡ khỏi workspace") **+ 2 luật chặn**: IT không tự đóng
  hồ sơ ngoài quy trình về chính mình; Super Admin xem được hồ sơ ngoài quy trình. Gỡ sạch SBF-07a sau demo (gói deprecation). OQ-3 tên tham số chung `REVOCATION_DUE_WORKING_DAYS`.

## Tool-vendor lượt 2 (Owner 04/12, chat điều phối mới)

- **Người làm:** hai chat thay năm — **Bảo** TV-A ⟹ TV-C, **Owner** TV-B ⟹ TV-S; mỗi lane vẫn một nhánh/PR, thứ tự merge giữ. Prompt `packages/tool-vendor-2026-12-02/v2/PROMPT-TV-BAO.md`, `PROMPT-TV-OWNER.md`.
- **TV-T (Tool-SEP) chuyển sau demo**; demo không nhắc các câu đang sai trong tài liệu Tool.
- **C-1 — người được nhập file vendor:** IT phụ trách **ứng dụng HOẶC** IT phụ trách một thuê bao còn cấp ghế của ứng dụng (khớp chữ "ứng dụng/thuê bao" ở mục 04/12 khuya); seed giữ người nhập ITA1/ITA2.
- **Claude Code trong seed:** ứng dụng `claude` có **một gói K1**, không thuê bao, không ghế (API bắt buộc gói).
- Mọi sửa lượt 2: `packages/tool-vendor-2026-12-02/v2/ERRATA-2.3.md` (thắng SPEC/PLAN 2.2 và prompt lane).

## Flow phụ chưa code — chốt giữ/bỏ (Owner 04/12, chat điều phối lượt 6)

Chi tiết + bằng chứng: `SBF-REMAINING-v2.md` (thay `../2026-12-03/SBF-REMAINING.md`).

- **Bỏ:** #1 quyền theo vai cấp thẳng `ROLE_RIGHT` (người giữ vai xin qua Request); #3 báo lỗi phần mềm gắn máy (dùng phiếu SaaS hiện có); #9 chi phí phần mềm nội bộ (`QĐ-49g`);
  #11b cột cờ máy trong file nhập ghế (`QĐ-116z`) — **giữ cờ tài khoản máy `QĐ-110m`**, bật tay; O-2 bản tóm tắt tháng cho Người duyệt chi (`FR-5.14` phần tóm tắt); trần giữ quyền 10 ngày LV
  khi Request tiếp tục chờ (phần của `QĐ-116q`). #5, #6, O-1, O-3 đã bỏ cùng Shadow IT.
- **Sửa (M-2):** cảnh báo SLA cấp 2 ngày LV (`QĐ-94j`) **giữ** — đã code #134/#137 (bản đầu ghi nhầm "bỏ" vì tưởng code = 0).
- **Sửa (R-1):** #1 quyền theo vai **không bỏ hẳn** mà **thu gọn** (Super Admin/Người duyệt chi không gửi Request): IT ghi thẳng từ kho sẵn có, căn cứ theo vai + audit, bỏ tự mua seat và giữ 5 ngày ⟹ `QĐ-121b`, gói flow phụ sau demo. **R-4:** giữ luật sửa ngày vào đã qua không tính lại chi phí (vào `QĐ-121c`).
- Trả lời 16 điểm lượt đồng bộ tài liệu: `../../audits/docs-sync-2026-12-04/OWNER-ANSWERS.md`.
- **Thu gọn:** #2 `SBF-10` — tải file dữ liệu của mình ngay + phiếu yêu cầu sửa cho Super Admin xử lý tay.
- **Giữ (sau demo):** #4 thu máy `PC` khi điều chuyển như 03/12 (`QĐ-121` sửa `QĐ-115x`); #7 hạn + nhắc quá hạn cho nguồn hết hạn/hoàn trả/điều chuyển; #8 nhắc/thu lại lời mời chưa nhận.
- Gỡ code của phần đã bỏ (nếu có) ⟹ Prompt 4+6, không làm trước demo.

## Gói hóa đơn kỳ — Owner chốt trong chat coder L3 (04/12, ghi lại 05/12)

- **D-2:** mốc giá cũ đầu tiên của dòng thuê bao = tháng **sớm nhất** trong (bắt đầu kỳ, ngày mở sổ hoặc ngày tạo theo lịch tổ chức, tháng hiệu lực hiện tại) — cho phép sửa baseline để giữ AC-4.1 với dòng chuyển đổi từ dữ liệu cũ.
- **D-3:** lịch sử giá dòng theo tháng **chỉ ghi khi dòng `ACTIVE`**; sửa giá ở `DRAFT` giữ hành vi cũ (ghi giá + audit, không ghi lịch sử tháng).
- **P-14 + tự gia hạn (Owner 05/12, review R1):** thuê bao `autoRenew = true` đã qua `endDate` mà chưa có bản ghi kỳ kế ⟹ tháng sau `endDate` coi là **trong kỳ** (không gắn cờ `OUTSIDE_TERM`), khớp lưới tác vụ nộp hóa đơn. **Sửa trong lượt ghép lane** (prompt Neon).

## Nợ sau demo — gói hóa đơn (gom một chỗ, 05/12; đầu vào SPEC/PLAN gói hóa đơn sau demo)

| Mã             | Việc                                                                                                                      | Nguồn                      |
| -------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| F-5            | Gói năm gia hạn trễ (kỳ năm sinh tác vụ/cờ khi gia hạn muộn)                                                              | DECISIONS P-5              |
| P-15           | Lô K4 chưa có hóa đơn vào danh sách cờ                                                                                    | P-15                       |
| P-17, P-18     | Gói quý / hóa đơn nhiều tháng                                                                                             | P-17                       |
| —              | So tên hãng trên hóa đơn với nhà cung cấp                                                                                 | lượt 5                     |
| Q-3            | Seat-tháng tháng cũ tính theo giá từng tháng khi đóng quý                                                                 | Q-3                        |
| I-4 + M-1      | Thuế/phí ước tính của kho; credit memo trừ vào hóa đơn sau                                                                | I-4, M-1                   |
| K4 ×3          | Key theo người có kỳ (⟹ K2), key theo máy có kỳ, bảo trì theo năm                                                         | dòng 128                   |
| K1 năm         | Chặn Request mới cho gói `K1` năm có sẵn (`QĐ-129f`)                                                                      | OWNER-ANSWERS giai đoạn 3c |
| M-7            | Nhãn `decider_role` của phiên bản do Finance _Chuyển_ tạo                                                                 | OWNER-ANSWERS M-7          |
| AI hóa đơn     | Mẫu trống, `incl. GST`, `pcs.`/cột thuế suất                                                                              | HANDOFF §6                 |
| F-8, F-13 (R2) | Các điểm Minor của review code R2 không thuộc lượt ghép (xem `packages/invoice-period-2026-12-04/REVIEW-CODE-R2-opus.md`) | review R2                  |
| M-L3-1         | Đọc lịch sử giá dòng theo tháng gọn hơn (`DISTINCT ON`) khi lịch sử lớn                                                   | review R1                  |
| M-L2-5         | Test HĐ-7 theo hằng số `K1_TERM_LIMIT_MONTHS` (nếu lượt ghép chưa làm)                                                    | review R1                  |
| K1 12 ⟹ 1      | Gói `K1` năm cũ đang có quyền mà đổi kỳ gói 12 ⟹ 1 tháng: quyền cũ xử lý sao                                              | review prompt ghép         |

- **Lượt ghép (05/12):** chấp nhận thêm `pnpm arch:docs:check` + `pnpm test:scripts` vào quick check của chat ghép (nhẹ, chính hai bước này từng làm CI L1a đỏ).

## Chat điều phối 05/12 — hóa đơn D-7 (Owner chốt 05/12)

- **D-7 chặn ngay trong lượt gộp** (thay "nợ sau demo" ở dòng K1 12⟹1): gói K1 + 12 tháng cũ **còn quyền đang chạy** thì không cho sửa sang K1 + 1 tháng (trả lỗi nghiệp vụ, có mã lỗi + test assert mã). Gói K1 + 12 không còn quyền đang chạy vẫn sửa được như D-7 hiện tại. Làm trong chat Neon gộp lane, kèm unit + CI.
- Review gộp gói hóa đơn `e82c3406e`: MERGE được (`../../packages/invoice-period-2026-12-04/REVIEW-MERGE-opus.md`); N-1/N-2 Minor sau demo.
- **D-7 phạm vi (Owner 05/12, làm rõ):** chặn khi gói K1 + 12 đổi sang K1 với kỳ **khác 12, kể cả bỏ trống**, và gói còn quyền đang chạy. Đổi **loại** gói K1 + 12 sang K2/khác vẫn được (hành vi hiện tại) — nợ sau demo (D-9 chat Neon 1). Sổ Docs: `QĐ-129m`.
- **K1 năm cũ không còn quyền — rút (05/12):** điều phối nêu nhầm lỗ "đổi sang K1 + 6 tháng"; chat Neon 1 kiểm: kỳ gói chỉ là `1 | 12` (`plan.types.ts:10`, DTO `z.union([1, 12])` ⟹ 6 bị 422 `VALIDATION_ERROR`), nên không có lỗ. Không sửa code, PR #170 giữ `31e25bb1d`. Prompt `PROMPT-NEON-INVOICE-K1-TERM.md` hủy.
- **Gửi thư (Owner 05/12, thay Q-12/Q-13 ngày 03/12):** gửi tới mọi địa chỉ có tên miền **có MX**; chặn miền giả/dành riêng (`.example`, `.test`, `.invalid`, `.localhost`, `.local`), miền không tồn tại hoặc không có MX (`RECIPIENT_DOMAIN_INVALID`); lỗi DNS tạm thời ⟹ thử lại. Production không còn bắt buộc `MAIL_ALLOWED_RECIPIENTS` (đặt thì vẫn là lớp hạn chế thêm). Seed thêm `SEED_DEMO_SPENDING_APPROVER_EMAIL`, `SEED_DEMO_SUPER_ADMIN_EMAIL` (4 hộp thật khác nhau). Prompt `../2026-12-05/PROMPT-NEON-MAIL-REAL-DOMAINS.md`.
- **K2 số tháng đã bắt đầu = 13 (lỗi Owner tìm 05/12):** sửa hiển thị `startedMonths = min(current + next, termMonths)`, tiền giữ nguyên. Prompt `../2026-12-05/PROMPT-NEON-K2-STARTED-MONTHS.md`.
- **Gửi thư qua API Resend (Owner 05/12):** thêm `ResendMailTransport` (HTTPS `api.resend.com`, `fetch`, không thêm dependency), chọn bằng `MAIL_PROVIDER=resend` + `RESEND_API_KEY`; mặc định vẫn SMTP/nodemailer cho máy dev. Cùng prompt `PROMPT-NEON-MAIL-REAL-DOMAINS.md` §2b.

## Nợ sau demo — cùng một gói chạy ở nhiều workspace (điều phối kiểm code 05/12, Owner: lỗi thì ghi nợ)

| Mã   | Phát hiện (code `origin/dev` / `feat/tv-all`)                                                                                                                                                                                   | Hệ quả                                                                                                                        | Hướng                                                                                                                       |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| WS-1 | Cấp seat K2 không chỉ định thuê bao ⟹ `choosePoolLine` (`licensing/shared-pool/shared-pool.policy.ts`) gom ứng viên **mọi workspace** của gói, chọn dòng còn seat trống tạo sớm nhất; `PoolSubscription` không có `workspaceId` | Người được cấp có thể vào workspace khác workspace phòng mình dùng; IT đang cấp có thể không là admin tại workspace được chọn | Chọn theo workspace (của phòng/của IT phụ trách) hoặc bắt IT chọn khi gói có ≥ 2 workspace; hiện workspace trong tác vụ cấp |
| WS-2 | Hết seat trống ⟹ mua thêm vào dòng tạo sớm nhất (`chooseLine` `allowPurchase`)                                                                                                                                                  | Mua seat vào workspace không mong muốn                                                                                        | Như WS-1                                                                                                                    |
| WS-3 | `UsageSource` gắn **ứng dụng**, không gắn workspace (`prisma/models/usage.prisma`)                                                                                                                                              | File thành viên của workspace A làm người giữ seat ở workspace B bị coi là vắng mặt ⟹ hồ sơ/khuyến nghị giả (chạm TC-2)       | Nguồn gắn workspace/thuê bao, hoặc so roster chỉ với quyền thuộc workspace của file                                         |

Seed demo mỗi hãng một workspace ⟹ không chạm khi demo. Đối chiếu hãng thực tế: `../2026-12-05/RESEARCH-VENDOR-WORKSPACES.md`.
| WS-4 | Phí ngoài seat (usage/credits/API): Claude Enterprise, ChatGPT, GitHub Copilot | Hệ thống chỉ tính seat-tháng; phần usage chỉ có ở hóa đơn thực tế | Dòng chi phí usage theo hóa đơn |
| WS-5 | Một người giữ seat cùng gói ở nhiều workspace/org (GitHub Copilot tính 1 lần) | Có thể đếm trùng chi phí/seat | Gộp theo người khi hãng gộp |
| WS-6 | Hãng không hoàn tiền khi giảm seat giữa kỳ (Claude) | Khuyến nghị thu hồi giữa kỳ không tiết kiệm ngay | Ghi rõ "tiết kiệm từ kỳ sau" |

Nghiên cứu hãng (WebSearch, nhiều ô "chưa xác minh" — cần vòng tra 2 trước khi đưa vào tài liệu chính thức): ChatGPT Business, Microsoft 365, Atlassian, GitHub, Notion xác nhận cùng gói có thể ở ≥ 2 workspace là thực tế ⟹ WS-1…WS-3 là kịch bản thật.
| WS-R | Nợ research: `RESEARCH-VENDOR-WORKSPACES.md` còn nhiều ô "chưa xác minh" (Canva, JetBrains, Figma, Slack, Google Workspace, Microsoft 365, Claude nhiều org; cột "last active" của Claude/Adobe) | Chưa đủ chắc để đưa vào slide/tài liệu chính thức | Vòng tra 2 đọc trang help chính thức từng hãng, ghi URL |
