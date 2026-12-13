# OVERNIGHT-LOG — chat điều phối, đêm 06/12/2026

Owner cho chạy không người trông (06/12 ~03:00): review + merge seed v6 vào `dev`, tài liệu cách dùng seed (Sonnet) + review, dọn phần B, bắt đầu audit lớp
(AUDIT-PLAN mục G). **Không** làm: `dev` → `main`, deploy, `seed:reset` VPS, push Docs, sửa code lỗi audit (chỉ viết prompt), quyết định nghiệp vụ mới.

## Trạng thái lúc bắt đầu

| Việc | Trạng thái |
| --- | --- |
| `budget-pool` | PR #177 đã vào `dev` `0e3229148` (CI PR xanh) |
| Tài liệu API `budget-pool` | Docs `main` `40f93e73` (local, **Owner push**) |
| Seed v6 | FIX-1 @ `182b1d4de` review đạt trừ 3 giá; agent Sonnet đang làm FIX-2 |
| Dọn phần A | Xong (7 worktree, 7 log, 6 container + volume) |

## Nhật ký

| Giờ | Việc | Kết quả |
| --- | --- | --- |
| ~03:40 | Review diff FIX-2 `57195d210` (agent Sonnet) | Đạt: M365 Business Standard $12,50 ⟹ 313.000 đ, Jira Standard $8,48 ⟹ 212.000 đ, Visio Standard 2024 $309,99 (US) ⟹ 7.750.000 đ, URL chính hãng + ngày 06/12; Trần/Dự phòng kho tính lại (D0 192 tr / 32 tr; Y+1 342 tr / 27 tr = 7,9 %); test chỉ đổi số theo giá, không nới; README hết chữ Adobe/Zoom/Slack sai thực tế (chỉ còn câu "đã bỏ"). Chờ CI `47560984588` |
| ~04:10 | CI FIX-2 `47560984588` trên `57195d210` | Xanh 8/8 (agent kích hoạt bằng `gh workflow run` vì push không tự chạy CI) |
| ~04:15 | Mở **PR #179** seed v6 ⟹ `dev` | CI PR `47564249780` đang chạy (không xung đột với `dev` `0e3229148`) |
| ~04:15 | Giao agent Sonnet viết `Docs/.../API-Integration/demo/*` theo seed v6 | Đang chạy; điều phối review khi xong |
| — | Hẹn giờ 06:22 06/12 (Owner yêu cầu) | Một lần, tự làm tiếp nếu hết hạn mức |
| ~04:30 | Agent viết `demo/README.md`, `accounts.md`, `scenarios.md` + `changes/2026-12-06-seed-v6-demo-data.md` | Xong, **chưa commit**. Số ngân sách khớp FIX-2. Agent liệt kê ~9 chỗ **README fixture BE tự mâu thuẫn** (vd ITO năm Y: `finance.ts` 25 tr vs số đo 15 tr; ngày hiệu lực điều chuyển `NV-DES4`; README §5 còn số Y+1 của v5b; thiếu 3 người mới; hóa đơn 8/9/2 vs 6/10/3) — bảng ở `demo/README.md#nguon-lech`. **Quyết định điều phối:** không đoán; sau khi VPS `seed:reset` v6, đo thật bằng psql chỉ đọc rồi chốt trang demo + sửa README fixture (nợ nhỏ, không đổi dữ liệu). Giữ chưa commit tới lúc đo |
| ~05:05 | CI PR #179 `47564249780` | Xanh trên `57195d210` |
| ~05:06 | **Merge PR #179 (squash) ⟹ `dev` `dcaa2693d`** | Xong (Owner cho phép). `dev` = seed v6 + budget-pool |
| ~05:10 | Dọn phần B | Xong: worktree `seed-v6`, `budget-pool` (đầu nhánh = đầu PR đã merge); `logs-seed-v6.txt`, `logs-budget-pool.txt`; container `seed-v6-*`, `budget-pool-postgres-1` + 4 volume; network `seed-v6_default`, `budget-pool_default`, `tv-all_default`, `tv-seed_default` |
| ~05:12 | L1: bấm nightly `workflow_dispatch` ref `dcaa2693d` | run `47567531663` đang chạy |
| ~05:13 | L2 vòng 1: agent Sonnet đợt **A1** (26 ca + 4 ca budget-pool) ‖ **B1** (27 ca) trên `dcaa2693d` | Đang chạy; kết quả `AUDIT-A1.md`, `AUDIT-B1.md` |
| ~05:40 | Hết hạn mức 5 giờ (cả điều phối và agent) | Agent A1, B1 dừng giữa chừng, đã lưu |
| 06:22 | Hẹn giờ chạy; hạn mức hồi | Gửi tiếp 2 agent A1, B1 (làm tiếp từ chỗ dừng, ghi kết quả dần) |
| 06:25 | Nightly `47567531663` đỏ cả 3 job | **Không phải lỗi test**: bước checkout không nhận SHA ngắn `dcaa2693d` làm ref (lỗi điều phối khi bấm). Bấm lại với SHA đầy đủ ⟹ run `47582129787` đang chạy |
| ~06:45 | L2 đợt **B1** xong (27 ca) | Critical 0 · Important 0 · Minor 3 · Đạt 18 · KKĐ 6 (`AUDIT-B1.md`) |
| ~06:50 | L3 B1: điều phối kiểm lại | Minor MF3-E-032 **xác nhận** (miễn trừ chỉ đóng bởi `endExpired`, `ghost-seat-decision.repo.ts:226`); 3 ca Đạt lấy mẫu (MF2-E-023, MF2-H-022, MF3-H-013) có bằng chứng mã HTTP/mã lỗi cụ thể, mã lỗi tồn tại trong code. Ghi nợ #80–#82. **Lưu ý demo:** seed chỉ có 3 trưởng phòng `MANAGER` ⟹ kịch bản kế nhiệm phải đổi vai trước (`PUT /app-users/:id/role`, đúng QĐ-110h); `NV-ENG7`/`NV-DES5` sau seed là `LEFT` chưa `closed` (job đóng chạy hằng giờ) — kiểm trên VPS |
| ~07:00 | L2 đợt **A1** xong (30 ca gồm 4 ca budget-pool) | Critical 0 · Important 0 trong ca · Minor 1 · KKĐ 4 · Đạt 25 (`AUDIT-A1.md`). budget-pool đạt trên seed thật: VD-1 sửa dự phòng 2027 (27 ⟹ 20 tr, audit đủ), VD-5 kỳ 2026 `LOCKED` + `reserveEditable=false`, VD-7 Chuyển vào kho, VD-9 biên `poolRemaining` 4.855.645 |
| ~07:05 | L3 A1: điều phối kiểm lại | MF1-H-002 (K2 tính theo tháng lịch có ngày giữ: Figma 3 tháng từ 06/12 = 4 tháng tiền) **không phải lỗi**: đúng `QĐ-104k`(1) + DECISIONS 05/12 dòng 317 ("tiền giữ nguyên"); ma trận cũ. SBF07A ⟹ đã bỏ (đúng). **Important (L1) xác nhận:** flow-spec cũ dùng tên gói đã đổi ở seed v6 (`'Figma Professional'`, `'Canva Teams'`, `'ChatGPT Team'` — `mf1-*`, `mf4-budget`, `purchase-invoice`…) ⟹ nightly sẽ đỏ; chờ run `47582129787` để có danh sách đủ rồi viết prompt sửa test (không chặn demo). **Lưu ý demo:** R21 (CEO duyệt Claude Premium của ENGH) cần gửi `confirmations` đối chiếu chính sách `1.7-08`, thiếu ⟹ 422 `POLICY.CROSS_CHECK_UNCONFIRMED` — thêm vào trang demo. Seed nhỏ ⟹ nợ #83 |
| ~07:20 | L1 nightly `47582129787` (SHA đầy đủ `dcaa2693d`) | **flows đỏ 9/12 file, 48/79 test** — nguyên nhân chính: flow tìm gói theo tên cũ (`'Figma Professional'` 25 lỗi, `'Canva Teams'`, `'ChatGPT Team'`) sau khi seed v6 đổi tên; vài file còn giả định dữ liệu v5 (vd `mf4-budget` cần kỳ `năm+2`). `integration` bị hủy (quá 50 phút), `mutation` đỏ (đột biến `UNAPPLIED`) — **đỏ/hủy từ 03/12**, không do gói đêm nay ⟹ nợ #84. CI PR (integration ×4) của `dev` vẫn xanh. **Không chặn demo** (lỗi test, không phải lỗi sản phẩm) |
| ~07:25 | Viết prompt sửa flow test | `PROMPT-CODER-FLOWS-SEED-V6.md` (VD-1…4; chỉ sửa `test/flows/**`, không nới kỳ vọng nghiệp vụ) — **chờ Owner giao coder** |
| ~07:45 | L2 đợt **B2a** xong (22 ca: MF-5, usage, workspace) | Critical 0 · Important 0 · Minor 3 · KKĐ 4 · Đạt 15 (14 ca Đạt chạy HTTP thật) (`AUDIT-B2a.md`) |
| ~07:50 | L3 B2a: điều phối kiểm lại | **Nâng MF5-H-024 lên Important (SoD-2):** `GET /ghost-seat-queue` trả nguyên `evidence` cho trưởng phòng (`decision-queue.service.ts:102`) trong khi route chi tiết rút gọn bằng `headEvidenceOf` (`board.policy.ts:77`, chú thích SoD-2/FR-4.12). Không chặn demo (FE có thể không hiện) nhưng lệch luật quyền ⟹ prompt `PROMPT-CODER-GHOST-QUEUE-EVIDENCE.md` (cỡ S, VD-1…4, MUT-1/2) — **chờ Owner giao**. S08-H-002 ⟹ nợ #85; S08-E-005 ⟹ nợ #86 (**cần Owner chốt** ai được quyết `NO_ASSIGNMENT`) |
| ~07:52 | L2 đợt **B2b** (25 ca, flow phụ) giao agent | Đang chạy song song A2 |
| ~08:05 | L2 đợt **A2** xong (27 ca: kho, hóa đơn, phiếu lệch, cấp quyền, ký OTP, gia hạn) | Critical 0 · Important 0 · Minor 5 · KKĐ 2 · Đạt 20 — chạy HTTP thật trên seed v6 (`AUDIT-A2.md`). Minor ⟹ nợ #87–#90 (#87 đổi Cost Center bị chặn khi còn cam kết là nợ đã chấp nhận `QĐ-124h`) |
| ~08:06 | L3 A2 + **lưu ý demo trên VPS** | (1) Thư tới `@saoviet.example` bị hủy (`RECIPIENT_DOMAIN_INVALID`) dù API xin mã trả 201 ⟹ **`SEED_DEMO_FINANCE_EMAIL` phải là gmail thật trước `seed:reset`** (Owner đã đặt hôm 05/12 — kiểm lại). (2) Tỷ giá seed chỉ có 03–05/12 (`MANUAL`): hóa đơn USD cách tỷ giá mới nhất > 7 ngày sẽ trống ô VND — job đồng bộ tỷ giá trên VPS phải chạy (kiểm sau deploy). (3) Màn ngân sách ngày demo **không hiện số chênh hóa đơn kho** vì phiếu lệch xác nhận ở tháng 12 chưa kết thúc (cùng họ #77) — nói trước khi demo |
| ~08:20 | L2 đợt **B2b** dừng vì hết hạn mức 5 giờ | Đã lưu; hẹn 11:23 gửi tiếp (hạn mức hồi 11:20) |
| 10:15 | Owner hỏi (sáng) + gửi ảnh deploy đỏ | **Deploy run `47561069734`** (push `main` `56292f6a1` = PR #178, lúc 02:41) đỏ ở bước *Copy the release candidate to the VPS*: `dial tcp ***:22: i/o timeout` ⟹ runner GitHub **không SSH được tới VPS** (VPS tắt / tường lửa / fail2ban / đổi cổng) — không phải lỗi code. `main` hiện có budget-pool, **chưa có seed v6** (`dcaa2693d`) |
| 11:23 | Hẹn giờ: gửi tiếp agent đợt **B2b** (hạn mức hồi) | Đang chạy tiếp, ghi dần `AUDIT-B2b.md` |
| ~12:00 | L2 đợt **B2b** xong (25 ca flow phụ) | Critical 0 · **Important 1** · Đạt 14 · KKĐ 10 (SBF-10 chưa có code — #45; việc đã bỏ — #55) (`AUDIT-B2b.md`) |
| ~12:10 | L3 B2b: điều phối kiểm lại | **S09-H-012 xác nhận Important:** phiếu báo lỗi SaaS không tự đóng khi quyền kết thúc/người báo nghỉ (`QĐ-108h`); `saas-issue-sweep.service.ts` chỉ 3 lượt, `listLapsed` chỉ `RESOLVED` hết hạn mở lại. OBS-1 (mọi IT Admin đọc phiếu) ⟹ nợ #91, **cần Owner chốt** |
| ~12:30 | **Prompt gộp cho Neon** `PROMPT-NEON-PRE-DEMO-FIX-R1.md` (thay 2 prompt lẻ GHOST-QUEUE + FLOWS) | Task 1 hàng đợi ghost seat rút gọn bằng chứng (SoD-2, VD-1…4, MUT-1/2); Task 2 tự đóng phiếu SaaS (`QĐ-108h`, VD-5…10, MUT-3…5); Task 3 flow test seed v6 (VD-11…14). Tự kiểm: sửa 2 chỗ sai bản nháp (trạng thái nghỉ là `EmployeeStatus.TERMINATED`, không phải `LEFT`; nơi đăng ký chữ trigger thông báo là `notification-texts-ops.types.ts:66,81`) |
| ~13:30 | FE báo LIVE-01 (`NOTE MD/BE-stock-summary-ledger-mismatch-20261206.txt`): `stock-summary` 3 seat sau correction +2 | **Xác nhận Important:** `getStockPlans` (`subscription-granting.repo.ts:276-294`, `stockPlanOf`) đọc `subscriptions.purchased_quantity` lưu sẵn qua `plan.subscriptions`, không đọc dòng + sổ `seat_changes` như `findGrantableOfPlans` (`:224`); chiếm chỗ đếm theo thuê bao ⟹ thuê bao nhiều dòng (Claude Team, Figma) lẫn số giữa 2 gói — ảnh hưởng màn Kho khi demo ⟹ Task 4 |
| ~13:45 | Owner chọn gộp 5 Minor (#80 #85 #89 #90 #91 siết đọc phiếu) | Task 5; prompt `PROMPT-NEON-PRE-DEMO-FIX-R1.md` nay 5 task, VD-1…30, MUT-1…12, hạn 22:00 (20:00 push Task 1/2/4 trước) |
| ~14:10 | Owner chọn giới hạn #86 | Thêm mục **5f** vào prompt (chỉ IT phụ trách ứng dụng quyết hồ sơ tài khoản ở hãng; VD-31…33, MUT-13) |
| ~14:40 | Owner chọn (a): demo hóa đơn thật ChatGPT Business (bản đã che `NOTE MD/Invoice-FF3VTYG0-0001-redacted.pdf`) làm ca phiếu lệch, **không** sửa seed | Test chung trên VPS sau khi FE xong + `seed:reset` (Owner nộp bằng IT Admin, điều phối xem API/psql chỉ đọc); nợ #92 |
| ~15:30 | Lỗi AI đọc hóa đơn ChatGPT (FE báo) | **Xác nhận Important (current):** `invoiceLocale` chọn kiểu số theo tiền tệ (VND ⟹ vi) — hóa đơn VND viết kiểu Anh bị mô hình đổi số ⟹ NOT_VERBATIM; thêm `numberOf` từ chối nhóm đơn VND dấu phẩy, số âm có ký hiệu tiền chen giữa. Agent Sonnet tái hiện khớp VPS (giả định e). Prompt riêng `PROMPT-CODER-INVOICE-NUMBER-STYLE.md` (VD-1…7, MUT-1…4), chạy song song R1 |

## Việc chờ sau khi các gói sửa merge (Owner 06/12 ~15:45)

1. Review + merge: `fix/pre-demo-audit-r1` (Neon, 5 task) và `fix/invoice-number-style` (Codex).
2. Owner deploy + `seed:reset` (sau khi FE test xong lượt này).
3. Giao **1 agent Sonnet cập nhật tài liệu** rồi điều phối tự verify/audit lại: (a) API-Integration sinh lại theo `dev`/`main` mới (stock-summary theo dòng/sổ, hàng đợi ghost seat rút gọn, phiếu SaaS tự đóng + trigger mới, quyền đọc phiếu, `NOT_IN_CHARGE` hồ sơ tài khoản ở hãng, mã lỗi OTP, đọc hóa đơn VND kiểu Anh); (b) `demo/*` cách dùng seed v6 theo số đo thật trên VPS (psql chỉ đọc) + lưu ý demo (OTP gmail thật, R21 xác nhận đối chiếu, kế nhiệm phải đổi vai, hóa đơn ChatGPT làm ca phiếu lệch); (c) Docs nghiệp vụ (QĐ, BRD, MF…) ⟹ **sau demo**, nợ #94; (d) README fixture seed còn lệch (ITO năm Y, ngày điều chuyển DES4, 3 người mới, số hóa đơn).
4. L4: thử demo thật trên VPS (đăng nhập các vai, OTP, nộp hóa đơn ChatGPT bản đã che).
