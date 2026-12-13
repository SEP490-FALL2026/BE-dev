# Sổ nợ sau demo (BACKLOG) — SaaS-Sentry

> Lập 05/12/2026. Quyết định của Owner, chưa phải xác nhận GVHD/hội đồng. Trạng thái các dòng đều là `mở` tại ngày lập.

## Cách dùng

- **Một dòng mỗi nợ.** Chi tiết nằm ở nguồn (cột Nguồn); file này chỉ là chỉ mục, không chép lại SPEC.
- **Thêm nợ mới ⟹ thêm dòng** (mã gốc nếu có, không thì `PD-n` kế tiếp). Nợ trùng với dòng có sẵn ⟹ thêm nguồn vào dòng đó, không thêm dòng.
- **Sau demo gom thành gói** theo cột Gói gợi ý; mỗi gói làm theo SPEC có bảng **Ví dụ nghiệp vụ** `VD-n` và mutation có trọng điểm (tiền, quyền, thu hồi) theo BE `docs/guides/quy-trinh-code-ai.md` (bước 1 và bước 5). Dòng `cao` làm trước.
- Khi một nợ xong: chuyển dòng xuống mục "Đã đóng" kèm commit/PR, không xóa dấu vết.
- Mã trùng giữa các nguồn đã gắn hậu tố nguồn trong ngoặc, vd `M-2 (MONEY)` khác `M-2 (AUDIT-TOOL)`; `D-7 (planSwitch, BKLG)` khác D-7 của gói hóa đơn (đã đóng).

**Số nợ: 74 dòng mở** (cập nhật 05/12 sau kiểm SD-24 và vẽ lại SM-07). Theo loại: `code` 63, `tài liệu` 9, `research` 2, `vận hành` 0. Theo mức: `cao` 16, `vừa` 26, `thấp` 32.

Theo gói gợi ý: hóa đơn 14, Tool-SEP 9, flow phụ 9, mobile 9, tài liệu 7, ngân sách 6, kho/workspace 6, MF-5/usage 4, test bổ sung 3, dọn code (Prompt 4+6) 3, research 2, nhân sự/nghỉ việc 2.

### Ký hiệu nguồn (đường dẫn tương đối từ `docs/reviews/backlog`)

| Ký hiệu | Đường dẫn |
| --- | --- |
| DEC | `../coordinator/2026-12-04b/DECISIONS.md` (số sau dấu `:` là dòng) |
| BRD | Docs `Requiments/BRD - HỆ THỐNG QUẢN TRỊ BẢN QUYỀN PHẦN MỀM & TỐI ƯU CHI PHÍ CÔNG NGHỆ.md`, mục 10.4 (số sau `:` là dòng) |
| SBF2 | `../coordinator/2026-12-04b/SBF-REMAINING-v2.md` |
| MERGE | `../packages/invoice-period-2026-12-04/REVIEW-MERGE-opus.md` |
| MUTINV | `../packages/invoice-period-2026-12-04/MUTATION-REVIEW-opus.md` |
| R1R2 | `../packages/invoice-period-2026-12-04/REVIEW-CODE-R1-opus.md`, `REVIEW-CODE-R2-opus.md` |
| MONEY | `../packages/invoice-period-2026-12-04/REVIEW-MONEY-K2-K1-K4.md` |
| TVCODE | `../packages/tool-vendor-2026-12-02/v2/REVIEW-CODE-opus.md` |
| TVMUT | `../packages/tool-vendor-2026-12-02/v2/MUTATION-REVIEW.md` |
| AUDIT / ERRATA / VERIFY | `../packages/tool-vendor-2026-12-02/v2/AUDIT-TOOL-DATA.md`, `ERRATA-2.3.md`, `VERIFY-BUSINESS.md` |
| HANDOFF | `../coordinator/2026-12-05/HANDOFF-CHAT.md` |
| OVN | `../packages/invoice-period-2026-12-04/OVERNIGHT-DECISIONS-MERGE.md`, `../coordinator/2026-12-05/OVERNIGHT-DECISIONS-TV-ALL.md` |
| LOGS | `D:/FPT/FALL2026/NOTE MD/logs-k2-months.txt`, `logs-tv-all.txt`, `logs-invoice-finish.txt` (số sau tên là dòng) |
| BKLG | `../audits/pre-demo-pass2-2026-12-04/INPUT-BACKLOG.md` |
| P8 | `../audits/docs-sync-2026-12-04/PHASE8-FINAL-AUDIT.md` |
| MEM | memory `project_post_demo_backlog.md` (chỉ đối chiếu) |

## Bảng chính

| # | Mã gốc | Mô tả ngắn | Loại | Mức | Nguồn | Gói gợi ý | Trạng thái |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `SD-01 (F-5, P-5)` | Gói năm K2 gia hạn trễ: kỳ mới không sinh tác vụ/cờ cho khoản đầu kỳ, kỳ cũ mất cờ tháng còn thiếu. | `code` | `cao` | BRD:2233 · DEC:98,293 · MERGE §5 FYI-1 · HANDOFF §3,§5 | hóa đơn | mở |
| 2 | `SD-02 (P-15)` | Lô K4 quá hạn chưa có hóa đơn chưa vào danh sách cờ "kỳ này chưa có hóa đơn". | `code` | `vừa` | BRD:2234 · DEC:107,294 | hóa đơn | mở |
| 3 | `SD-03 (P-17)` | Gói quý và hóa đơn trả gộp nhiều tháng: kiểm trùng theo cả kỳ, hóa đơn ghi từ tháng – tới tháng. | `code` | `vừa` | BRD:2235 · DEC:109,295 | hóa đơn | mở |
| 4 | `SD-04` | So tên hãng trên hóa đơn với nhà cung cấp của thuê bao (hiện chỉ cờ ngoài thời hạn, Finance đối chiếu tay). | `code` | `vừa` | BRD:2236 · DEC:106,296 | hóa đơn | mở |
| 5 | `SD-05 (Q-3)` | Seat-tháng tháng cũ tính lại khi đóng quý theo giá từng tháng, không theo giá dòng hiện tại. | `code` | `cao` | BRD:2237 · DEC:171,297 | hóa đơn | mở |
| 6 | `SD-06 (I-4, M-1)` | Dòng thuế/phí ước tính của kho trong gợi ý Dự phòng; ghi credit memo trừ vào hóa đơn sau. | `code` | `cao` | BRD:2238 · DEC:162,298 · MONEY §4 I-4, M-1 | hóa đơn | mở |
| 7 | `SD-07 (K4 x3)` | Ba ca K4: key theo người có kỳ (đi K2), key theo máy có kỳ, bảo trì theo năm của license mua đứt. | `code` | `vừa` | BRD:2239 · DEC:127,299 | hóa đơn | mở |
| 8 | `SD-08` | Chặn Request mới cho gói K1 năm còn sót trong danh mục (QĐ-129f chỉ chặn khai gói mới). | `code` | `vừa` | BRD:2240 · DEC:300 · MEM · P8 §3 mục 3 | hóa đơn | mở |
| 9 | `SD-09 (D-9)` | Gói K1 năm cũ đổi loại sang K2/khác khi còn quyền đang chạy: xử lý quyền cũ ra sao (D-7 chỉ chặn 12 sang 1). | `code` | `cao` | BRD:2241 · DEC:314 · OVN MERGE D-9 · LOGS invoice-finish:8 · P8 §3 mục 4 | hóa đơn | mở |
| 10 | `SD-10 (M-7, R-1, F18)` | Nhãn decider_role của phiên bản ngân sách do Finance Chuyển tạo ghi sai vai (cần migration); luật và quyền đúng. | `code` | `vừa` | BRD:2242 · DEC:301 · BKLG:19 · HANDOFF §5 · MEM · P8 F18 | ngân sách | mở |
| 11 | `SD-11 (R3-M1..M3 AI hóa đơn)` | AI đọc hóa đơn: mẫu trống, dòng incl. GST, cột pcs./thuế suất; trường không chắc đã gắn cần kiểm. | `code` | `thấp` | BRD:2243 · DEC:118,302 · HANDOFF §3 | hóa đơn | mở |
| 12 | `SD-12 (F-8)` | Hiệu năng subjectsOf tác vụ nộp hóa đơn: N+1 người phụ trách, OR hàng nghìn cặp khi dữ liệu lớn (F-13 đã đóng). | `code` | `thấp` | BRD:2244 · DEC:303 · MERGE §2 F-8 · R1R2 R2 F-8 | hóa đơn | mở |
| 13 | `SD-13 (M-L3-1)` | Đọc lịch sử giá dòng theo tháng gọn hơn (DISTINCT ON) khi lịch sử lớn. | `code` | `thấp` | BRD:2245 · DEC:304 · MERGE §2 · R1R2 R1 M-L3-1 | hóa đơn | mở |
| 14 | `M-2 (MONEY)` | Số kỳ vọng null do thiếu ngày/chu kỳ trong khi giá dòng có: variance bằng cả hóa đơn, có thể đếm hai lần. | `code` | `cao` | MONEY §4 M-2 · DEC:164 | hóa đơn | mở |
| 15 | `M-3 (MONEY)` | Ngày giữ seat không có bản ghi xếp phòng: chi phí rơi khỏi cả seat-tháng lẫn seat Trống; ghi dòng Chưa phân bổ. | `code` | `cao` | MONEY §4 M-3 · DEC:164 | ngân sách | mở |
| 16 | `M-4 (MONEY)` | Thêm bộ lọc releasable cho danh sách cam kết K1/K4 còn giữ thừa sau khi Request kết thúc. | `code` | `vừa` | MONEY §4 M-4 · DEC:164 | ngân sách | mở |
| 17 | `M-5 (MONEY)` | Trưởng phòng chỉ thấy tổng số bị giữ chỗ năm sau; trả kèm top-N Request trong số liệu nền. | `code` | `thấp` | MONEY §4 M-5 · DEC:164 | ngân sách | mở |
| 18 | `Nit (MONEY)` | Chú thích budgets.extension-points.ts:52-54 ghi giá của hôm nay, luật dùng giá lúc duyệt (QĐ-114w); code đúng. | `tài liệu` | `thấp` | MONEY §4 Nit · DEC:164 | ngân sách | mở |
| 19 | `D-1 (K2 cutAt)` | K2 bị cắt hợp đồng đúng 1 tháng có thể không hiện cutAt ở màn chi tiết (nhãn thừa 1 tháng, tiền đúng). | `code` | `thấp` | LOGS k2-months:7 · DEC:317 | hóa đơn | mở |
| 20 | `WS-1` | Cấp seat K2 không chỉ định thuê bao: choosePoolLine chọn dòng mọi workspace; người được cấp có thể vào nhầm workspace. | `code` | `cao` | DEC:324,328 | kho/workspace | mở |
| 21 | `WS-2` | Hết seat trống thì mua thêm vào dòng tạo sớm nhất (chooseLine allowPurchase): mua seat nhầm workspace. | `code` | `cao` | DEC:325 | kho/workspace | mở |
| 22 | `WS-3` | UsageSource gắn ứng dụng, không gắn workspace: file thành viên workspace A làm người giữ seat ở B bị coi vắng, báo động giả TC-2. | `code` | `cao` | DEC:326 | kho/workspace | mở |
| 23 | `WS-4` | Phí ngoài seat (usage, credits, API của Claude Enterprise, ChatGPT, Copilot) chưa có dòng chi phí; chỉ tính seat-tháng. | `code` | `cao` | DEC:329 | kho/workspace | mở |
| 24 | `WS-5` | Một người giữ seat cùng gói ở nhiều workspace/org (Copilot tính 1 lần) có thể bị đếm trùng chi phí/seat. | `code` | `cao` | DEC:330 | kho/workspace | mở |
| 25 | `WS-6` | Hãng không hoàn tiền khi giảm seat giữa kỳ (Claude): khuyến nghị thu hồi phải ghi rõ tiết kiệm từ kỳ sau. | `code` | `vừa` | DEC:331 | kho/workspace | mở |
| 26 | `WS-R` | RESEARCH-VENDOR-WORKSPACES còn nhiều ô chưa xác minh; vòng 2 đọc trang help chính thức từng hãng, ghi URL. | `research` | `vừa` | DEC:333-334 | research | mở |
| 27 | `PD-1 (T-1, T-2, T-3)` | Tool-SEP: T-1 xác nhận tự gửi, T-2 gửi bù 14 ngày, T-3 gửi theo tài khoản (lane TV-T, Phú review). | `code` | `cao` | DEC:202,264 · ERRATA §2 · AUDIT §7 · HANDOFF §5 | Tool-SEP | mở |
| 28 | `PD-2 (BE kênh tài khoản)` | BE kênh tài khoản: POST /ai-account-usage-batches, collector_account_days, vendorTenantRef, notice/accountTenants, thông báo cờ includesAccountIdentity (F-9, F-11, F-12, Q-5, Q-V5). | `code` | `cao` | DEC:202-203 | Tool-SEP | mở |
| 29 | `C-1 (AUDIT-TOOL)` | Chọn phương án T-3 cho số Codex là token cả tài khoản (có thể gồm máy khác/web) trước khi gắn tên người giữ máy. | `research` | `cao` | DEC:221 · AUDIT §7 dòng 1 | research | mở |
| 30 | `I-1 a-c (AUDIT-TOOL)` | Gộp ledger cục bộ theo ngày, bỏ email/org id thô và mốc µs trên từng request (~6 giờ). | `code` | `vừa` | AUDIT §7:376 · DEC:217 | Tool-SEP | mở |
| 31 | `I-4 (AUDIT-TOOL)` | ACL thư mục + DPAPI cho dữ liệu cục bộ chứa email tài khoản AI (~4-5 giờ). | `code` | `vừa` | AUDIT §7:376 · DEC:217 | Tool-SEP | mở |
| 32 | `I-5 (AUDIT-TOOL)` | Dừng ghi ledger cục bộ khi COLLECTION_STOPPED (hiện Tool vẫn thu và lưu theo tài khoản) (~2-3 giờ). | `code` | `vừa` | AUDIT §7:376 · DEC:217 | Tool-SEP | mở |
| 33 | `FR-10.6 (AUDIT-TOOL C-2)` | Nhánh xóa dữ liệu collector khi người giữ máy nghỉ việc (+30 ngày); job xóa quá 6 tháng đã làm. | `code` | `vừa` | DEC:215 · AUDIT §7:376 · AUDIT:138 | MF-5/usage | mở |
| 34 | `M-2 (AUDIT-TOOL)` | Ẩn tên gói và lifetime_tokens khỏi dashboard desktop của Tool (không cần cho MF-5). | `code` | `thấp` | AUDIT:251,376 | Tool-SEP | mở |
| 35 | `M-3 (AUDIT-TOOL)` | Tool tự codex logout một lần khi không đọc đủ hai cửa sổ hạn mức: hỏi trước hoặc ghi vào văn bản minh bạch. | `code` | `vừa` | AUDIT:253,376 | Tool-SEP | mở |
| 36 | `M-4 (AUDIT-TOOL)` | totalTokens gửi lên BE nhưng MF-5 không dùng; QĐ-101c giữ, chỉ bỏ nếu Owner muốn tối thiểu hóa. | `code` | `thấp` | AUDIT:255,376 | Tool-SEP | mở |
| 37 | `PD-3 (Tool phần nhẹ)` | Tool phần nhẹ chuyển sau demo: che email trong báo cáo HTML, dọn dữ liệu agent bỏ chọn, gỡ Claude Enterprise Analytics, sửa USER_GUIDE/README. | `code` | `vừa` | DEC:217,264 · ERRATA:16 · AUDIT §7 mục 3-7 | Tool-SEP | mở |
| 38 | `M-15 (ERRATA)` | Route định danh chưa kiểm hồ sơ về chính mình; người nhập kiểm soát nội dung tệp (SPEC §15, lý thuyết). | `code` | `vừa` | ERRATA:79 | MF-5/usage | mở |
| 39 | `M-6, M-7, M-9..M-11 (VERIFY-BIZ)` | Độ tin cậy collector, KPI-5 loại tầng Theo dõi, seed chưa đo lại, P&N cho nhật ký sự kiện, Never thành dòng lỗi, Shadow IT không tới từ Tool thật. | `tài liệu` | `thấp` | VERIFY §M-6…M-11 (dòng 109; M-8 làm trước demo) | MF-5/usage | mở |
| 40 | `M-A1 (TV-CODE)` | Thiếu ca test A9 đúng nghĩa (thuê bao DRAFT/hết cấp ghế; không IT dùng được thì null) cho người được nhập file vendor. | `code` | `thấp` | TVCODE §1.2 M-A1, §6 dòng A | test bổ sung | mở |
| 41 | `M-C1 (TV-CODE)` | Thiếu unit spec cạnh file cho revocation-due/ghost-seat-revocation-overdue.{service,repo,job} và ca decision-transfer đổi cờ nghỉ dài. | `code` | `thấp` | TVCODE §3.2 M-C1, §6 dòng C | test bổ sung | mở |
| 42 | `PD-4 (MUT-TV chỉ integration)` | Đường chỉ có integration bắt: requireResponsible create/update/preview/cancel/confirm, switchToLeave/resumeOne, pauseBeforeDecision, follow-up; thêm unit. | `code` | `thấp` | TVMUT M08-M10, M56-M58, M62, M73-M75 · TVMUT:88,116 | test bổ sung | mở |
| 43 | `PD-5 (KPI-1)` | KPI-1 chưa tính trong code (giữ cho PP-3, đang làm tay); kiểm KPI-1 có phụ thuộc SBF-07a không. | `code` | `vừa` | HANDOFF §5 · DEC:63 · MEM | MF-5/usage | mở |
| 44 | `SD-15 (#1, QĐ-121b)` | Quyền theo vai thu gọn: IT ghi thẳng quyền cho Super Admin/Người duyệt chi từ kho sẵn có, căn cứ theo vai + audit. | `code` | `cao` | BRD:2247 · SBF2 §2 #1 · DEC:277 · HANDOFF §5 | flow phụ | mở |
| 45 | `SD-16 (#2, SBF-10)` | SBF-10 thu gọn: nhân viên tải ngay tệp dữ liệu của mình + phiếu yêu cầu sửa cho Super Admin xử lý tay. | `code` | `vừa` | BRD:2248 · SBF2 §2 #2 · DEC:279 | flow phụ | mở |
| 46 | `SD-17 (#4, QĐ-121a)` | Điều chuyển sinh việc thu máy PC cho IT phụ trách phòng cũ (hạn 1 ngày LV, quá hạn cảnh báo); cần migration nguồn. | `code` | `vừa` | BRD:2249 · SBF2 §2 #4 · DEC:280 | flow phụ | mở |
| 47 | `SD-18 (#7 chung)` | Hạn thu hồi thường + nhắc quá hạn cho ba nguồn hết hạn, hoàn trả, hết ân hạn điều chuyển (mở rộng REVOCATION_DUE_WORKING_DAYS). | `code` | `vừa` | BRD:2250 · SBF2 §2 #7 · DEC:280 | flow phụ | mở |
| 48 | `SD-19 (#8, QĐ-121f)` | Nhắc lời mời chưa nhận sau 3 ngày, thu lại và đóng thất bại sau 14 ngày (tham số có, chưa có job). | `code` | `thấp` | BRD:2251 · SBF2 §2 #8 · DEC:280 · P8 §3 mục 3 | flow phụ | mở |
| 49 | `SD-20 (QĐ-121k)` | Trang tổng quan tối giản cho Người duyệt chi (hiện dùng màn phân tích hàng đợi). | `code` | `thấp` | BRD:2252 | flow phụ | mở |
| 50 | `SD-22 (QĐ-121m)` | Gỡ mục nợ 7 ngày lịch của quyền hết hạn còn trong code (DEBT_AFTER_DAYS); nhãn dư. | `code` | `thấp` | BRD:2254 | dọn code (Prompt 4+6) | mở |
| 51 | `SD-23 (QĐ-108g)` | Tác vụ xóa tệp minh chứng phiếu báo lỗi SaaS 90 ngày sau khi phiếu Đóng (code chưa có, tệp nằm lại). | `code` | `vừa` | BRD:2255 · P8 §3 mục 3(1) | flow phụ | mở |
| 52 | `D-7 (planSwitch, BKLG)` | planSwitch trên 4 danh sách (mã nguồn D-7 của lượt rà soát, không phải D-7 gói hóa đơn). | `code` | `vừa` | BKLG:19 | flow phụ | mở |
| 53 | `QĐ-118b (BKLG)` | Route danh sách lịch sử gọi AI: Owner quyết có mở lại không. | `code` | `thấp` | BKLG:19 | flow phụ | mở |
| 54 | `PD-6 (gỡ Shadow IT / SBF-07a)` | Gỡ code Shadow IT: SBF-07a, COLLECTOR_UNLISTED, ACCOUNT_COUNT, RE_EXECUTION (gói deprecation). | `code` | `vừa` | DEC:61,281 · SBF2 §1 dòng 5,6,O-1,O-3 · HANDOFF §5 | dọn code (Prompt 4+6) | mở |
| 55 | `PD-7 (gỡ code phần đã bỏ)` | Gỡ code/flow đã bỏ: #3 SBF-09, #9 SBF-11, #11b cột QĐ-116z, O-2 tóm tắt tháng, ROLE_RIGHT cũ (nếu còn). | `code` | `thấp` | DEC:274,281 · SBF2 §1,§3 · HANDOFF §5 | dọn code (Prompt 4+6) | mở |
| 56 | `SD-21 (QĐ-121l)` | Tác vụ tự chuyển hồ sơ nghỉ việc sang đã nghỉ việc sau ngày làm việc cuối (hiện Super Admin ghi tay). | `code` | `vừa` | BRD:2253 · P8 F17 | nhân sự/nghỉ việc | mở |
| 57 | `SD-24 (QĐ-131m)` | Khuyến nghị tạm dừng của người nghỉ dài bị ghi nghỉ việc: hiện đóng qua lượt quét G2 mỗi giờ (`SUPERSEDED`, không vào KPI-5); thiếu đóng tức thì theo sự kiện nghỉ việc và test chạy suốt tạm dừng ⟹ G2. | `code` | `thấp` | BRD:2256 · P8 §3 mục 3(3) · kiểm code 05/12 (`internal-rules-g2.service.ts:90`, `internal-rules.policy.ts:155-183`) | nhân sự/nghỉ việc | mở |
| 58 | `SD-25 (QĐ-129n)` | Ghi khoản hoàn tiền sau Request thất bại: thực chi âm cho phòng đã chịu, ở tháng Finance xác nhận chứng từ. | `code` | `cao` | BRD:2257 | ngân sách | mở |
| 59 | `E-4 (mobile)` | Báo lỗi SaaS không tệp trên mobile; BE sửa câu mô tả web only. | `code` | `thấp` | DEC:240-242 | mobile | mở |
| 60 | `E-5 (mobile)` | Nhân viên đọc chính sách trên mobile (ghi mô tả API, đánh dấu sau demo). | `code` | `thấp` | DEC:241 | mobile | mở |
| 61 | `E-6 (mobile)` | Nhân viên xem phần mềm trên máy của mình trên mobile. | `code` | `thấp` | DEC:241 | mobile | mở |
| 62 | `E-7 (mobile)` | Nhân viên xem điều chuyển/nghỉ việc của tôi trên mobile. | `code` | `thấp` | DEC:241 | mobile | mở |
| 63 | `M-6 (mobile)` | Trưởng phòng xem Request của phòng trên mobile. | `code` | `thấp` | DEC:241 | mobile | mở |
| 64 | `M-7 (mobile)` | Trưởng phòng xem thành viên phòng trên mobile. | `code` | `thấp` | DEC:241 | mobile | mở |
| 65 | `M-8 (mobile)` | Trưởng phòng trả thay seat trên mobile. | `code` | `vừa` | DEC:242 | mobile | mở |
| 66 | `M-9 (mobile)` | Trưởng phòng báo trước biến động nhân sự BM-09 trên mobile. | `code` | `thấp` | DEC:242 | mobile | mở |
| 67 | `A-4 (mobile)` | Người duyệt chi xem lịch sử Request công ty trên mobile. | `code` | `thấp` | DEC:241 | mobile | mở |
| 68 | `PD-8 (85 phát hiện US)` | 85 phát hiện audit User Story 25/11 chưa sửa (EP01…EP14); danh sách ở PHASE7A §2. | `tài liệu` | `thấp` | P8 §3 mục 1 · HANDOFF §4.8 | tài liệu | mở |
| 69 | `PD-9 (10 câu Owner US)` | 10 câu Owner của 7A chưa trả lời: EP01-8, EP03-18, EP04-9, EP04-12, EP06-4, EP06-9, EP08-4, EP09-6, EP09-7, EP12-12. | `tài liệu` | `thấp` | P8 §3 mục 2 · HANDOFF §4.8 | tài liệu | mở |
| 70 | `PD-10 (7B mục 5 còn lại)` | ERD ProvisioningTask giữ/xóa ghi chú v5.2; ngưỡng 10 % là hằng số trong code nhưng sổ ghi là tham số. | `tài liệu` | `thấp` | P8 §3 mục 3(2),(3) · HANDOFF §4.8 | tài liệu | mở |
| 71 | `PD-11 (F16, F17)` | BRD 5.12.3 lệch code: SM-02 có chờ chấp nhận, SM-05 tự động sang đã nghỉ việc; Owner chọn giữ luật hay sửa BRD. | `tài liệu` | `vừa` | P8 F16, F17 · HANDOFF §4.8 | tài liệu | mở |
| 72 | `PD-12 (F19)` | Quy trình và chính sách theo main flow chưa nhắc QĐ-122k ở MF-4. | `tài liệu` | `thấp` | P8 F19 | tài liệu | mở |
| 74 | `PD-14 (Docs chưa đọc toàn văn)` | mainflows 5.1 L42-L58 chưa đối chiếu bản vẽ 04/12; use-case-specification chưa rà toàn văn; docx UC chưa sinh lại; stories RETIRED trong manifest SBF-08/SBF-11. | `tài liệu` | `thấp` | P8 §3 mục 6-8 | tài liệu | mở |
| 75 | `PD-15 (BRD 10.4 theo thực tế)` | Cập nhật BRD 10.4: SD-09 đã có luật QĐ-129m, SD-12 F-13 đã xong, SD-14 đã đóng; PHASE8 §3 mục 4 còn ghi SD-09 chưa luật. | `tài liệu` | `thấp` | BRD:2241,2244,2246 · LOGS invoice-finish · P8 §3 mục 4 | tài liệu | mở |
| 76 | `PLAN-TIER (Owner 06/12)` | Thuê bao K2 nhiều dòng trộn được các tier khác nhau (vd Claude Team + Enterprise): `subscription-lines.service.ts:120-130` chỉ kiểm K2, chưa ngừng dùng, không trùng `plan`, cùng nhà cung cấp. Hướng: `Plan` (tier) ⟹ 0..n loại suất (seat type); một thuê bao gắn đúng một tier, các dòng chỉ chọn loại suất của tier đó; ảnh hưởng catalog, requests, licensing, budgets, seed, OpenAPI. Trước demo: seed đặt tên `<Tier> (<Loại suất>)` và chỉ gộp loại suất cùng tier. | `code` | `vừa` | Owner chat 06/12 · `packages/seed-demo-2026-12-05/PROMPT-NEON-SEED-V6-FIX1.md` mục F | thuê bao | mở |
| 77 | `BP-1 (budget-pool)` | *Chuyển* kho → phòng chặn theo số kho đã tiêu **chỉ tính tháng đã kết thúc** (`budget-adjustment-judge.service.ts` `poolPositionOf`); tháng đang chạy chưa tính. | `code` | `thấp` | `packages/budget-pool-2026-12-05/SPEC.md` §3 · PR #177 | ngân sách | mở |
| 78 | `BP-2 (budget-pool)` | Phòng hoạt động không có Cost Center `Unit` làm "mọi phòng đã duyệt" không bao giờ đúng ⟹ dự phòng kho sửa được mãi sau khóa (`cycle.policy.ts` `allDepartmentsApprovedOf`); `reserveEditable` của danh sách kỳ dùng phòng hoạt động của năm lớn nhất. | `code` | `thấp` | PR #177 review điều phối | ngân sách | mở |
| 79 | `BP-3 (D-15 Codex)` | Test `beneficiary-gone-cancellation.integration-spec.ts:399` so thứ tự thông báo [người, Finance] khi cùng thời điểm ⟹ phụ thuộc UUID, đỏ ngẫu nhiên (CI 47550745823 lần 1). | `test` | `thấp` | `NOTE MD/logs-budget-pool.txt` D-15 | test | mở |
| 80 | `AUD-B1 MF3-E-032` | Miễn trừ ghost seat không kết thúc khi quyền cũ bị thu hồi do điều chuyển (`ghost_seat_exemptions.ended_at` chỉ đóng bởi `endExpired` hết hạn — `ghost-seat-decision.repo.ts:226`); miễn trừ còn trong danh sách và có thể bị nhắc 7 ngày trước hạn. Trái `QĐ-110p` / `US-10-06` AC-15. | `code` | `thấp` | `audits/pre-demo-pass3-2026-12-05/AUDIT-B1.md` | ghost seat | đang sửa (`PROMPT-NEON-PRE-DEMO-FIX-R1` Task 5) |
| 81 | `AUD-B1 MF3-H-020` | `US-03-01` AC-6 ghi bước duyệt chi/IT "không đổi người" khi điều chuyển; code theo `QĐ-110o` hủy Request trả phí ở phòng cũ ⟹ sửa AC-6 theo QĐ. | `tài liệu` | `thấp` | `AUDIT-B1.md` | tài liệu | mở |
| 82 | `AUD-B1 login 500` | Một lần `POST /auth/login` của `NV-SA` trả 500 sau khi harness nhảy đồng hồ +3 ngày; chạy lại không lặp. Chưa rõ nguyên nhân (theo dõi trên VPS). | `code` | `thấp` | `AUDIT-B1.md` (MF2-E-036, `zz-audit-b1-d`) | xác thực | mở |
| 83 | `AUD-A1 seed nhỏ` | Seed v6: không tài khoản đăng nhập nào giữ ChatGPT Plus (không diễn được đổi gói từ dữ liệu có sẵn); thực chi theo phòng = 0 cả 4 phòng (thực chi chỉ ở kho); `seat_month_runs` chỉ tới 01/10; không có thuê bao cam kết 12 tháng (MF1-H-026 không dựng được); không có phần mềm nội bộ (nhánh `NOT_APPLICABLE`). | `seed` | `thấp` | `audits/pre-demo-pass3-2026-12-05/AUDIT-A1.md` | seed | mở |
| 84 | `NIGHTLY (từ 03/12)` | Nightly `workflow_dispatch` đỏ/hủy từ 03/12: job `integration` quá `timeout-minutes: 50` (`.github/workflows/nightly.yml:24`) ⟹ bị hủy; job `mutation` có đột biến `UNAPPLIED`/`SURVIVED` (`n1-disposal`, `authorization`, `invitation-invalidation`) — cấu hình đột biến lệch code. CI PR (integration ×4) vẫn xanh. | `test` | `vừa` | nightly `47582129787`, `47184264650` | CI | mở |
| 85 | `AUD-B2a S08-H-002` | Tài khoản khẩn cấp (không phải nhân viên) trong file Members không được loại trừ ⟹ mở `UNMATCHED_IDENTITY` và chặn G3 của DES1·ChatGPT tới khi IT bỏ qua. | `code` | `thấp` | `AUDIT-B2a.md` | usage | đang sửa (`PROMPT-NEON-PRE-DEMO-FIX-R1` Task 5) |
| 86 | `AUD-B2a S08-E-005` | Hồ sơ `NO_ASSIGNMENT`: mọi IT Admin quyết được, kể cả người không phụ trách thuê bao (chỉ chặn tự quyết hồ sơ về mình). **Cần Owner chốt** người được quyết; liên quan #22 (WS-3). | `nghiệp vụ` | `thấp` | `AUDIT-B2a.md` | workspace | đang sửa (`PROMPT-NEON-PRE-DEMO-FIX-R1` Task 5f, Owner chọn giới hạn) |
| 87 | `AUD-A2 SBF11-H-010` | Đổi Cost Center giữa năm bị chặn `409 COST_CENTER.IN_USE` khi còn Request/cam kết (DES, FIN); `COST_CENTER_CHANGE` không dời cam kết — Owner đã chấp nhận là nợ (`QĐ-124h`) nhưng sổ chưa có dòng. | `code` | `vừa` | `AUDIT-A2.md` · `QĐ-124h` | ngân sách | mở |
| 88 | `AUD-A2 SBF11A-H-003` | Đóng phiếu lệch hóa đơn chỉ nhận `outcome`, `reason`, `differenceAmount`, không đính chứng từ như ma trận ca. | `code` | `thấp` | `AUDIT-A2.md` | hóa đơn | mở |
| 89 | `AUD-A2 SBF15-H-006` | IT kết luận kiểu cấp làm xóa số tháng của Request: chỉ ghi audit, người xin không được báo. | `code` | `thấp` | `AUDIT-A2.md` | Request | đang sửa (`PROMPT-NEON-PRE-DEMO-FIX-R1` Task 5) |
| 90 | `AUD-A2 SBF19-E-009` | Dùng lại mã ký hóa đơn đã ký xong trả `409 NOT_SUBMITTED` thay vì mã hết hạn như ma trận (chặn đúng, chỉ khác mã). | `code` | `thấp` | `AUDIT-A2.md` | hóa đơn | đang sửa (`PROMPT-NEON-PRE-DEMO-FIX-R1` Task 5) |
| 91 | `AUD-B2b OBS-1` | Mọi IT Admin đọc được phiếu báo lỗi SaaS, tin nhắn, tệp của phòng không phụ trách (ITA2 đọc phiếu ENG1 ⟹ 200); ghi vẫn chặn `NOT_IN_CHARGE`. `QĐ-118d` ghi "chỉ IT phụ trách phòng". **Cần Owner chốt** có siết quyền đọc không. | `nghiệp vụ` | `thấp` | `AUDIT-B2b.md` | báo lỗi SaaS | đang sửa (`PROMPT-NEON-PRE-DEMO-FIX-R1` Task 5) |
| 92 | `INV-REAL (Owner 06/12)` | **Giá và hóa đơn ChatGPT Business thật ở Việt Nam lệch seed v6, cần bộ hóa đơn thật để bắt đủ ca.** (1) Trang giá chatgpt.com/pricing (Business, xem 06/12/2026) bán bằng **VND** và có **2 loại suất**: *Standard seat* ₫519.000/tháng khi trả năm, ₫649.000/tháng khi trả tháng; *Premium seat* ₫2.595.000/tháng. Seed v6 chỉ có một gói `Business` giá 625.000 đ (quy $25 × 25.000) ⟹ sau demo: đổi theo luật tên `<Tier> (<Loại suất>)` (`Business (Standard seat)` / `Business (Premium seat)`), giá VND chính hãng đúng kỳ tính tiền. (2) Hóa đơn thật Owner có (`Invoice-FF3VTYG0-0001`, OpenAI OpCo, 5 seat × ₫649.000, kỳ 26/11–26/12/2026): có dòng **khuyến mãi** "5 Standard seats free for 1 month" ⟹ tổng ₫0; ghi VN TIN của OpenAI nhưng **không có dòng thuế riêng** — chênh 519k/649k là do **kỳ tính tiền (năm/tháng)**, không phải VAT; **chưa rõ giá VND đã gồm VAT hay chưa** ⟹ phải xác minh (trang thuế/điều khoản OpenAI cho VN) trước khi đặt luật tiền chưa thuế cho nhà cung cấp nước ngoài. (3) Chưa thử: AI đọc dòng giảm giá, tổng 0 so với số dự kiến (có mở phiếu lệch `EXPECTED_AMOUNT` không), hóa đơn VND của hãng nước ngoài. (4) Sau demo: gom **nhiều hóa đơn thật** (nhiều loại suất, trả năm/tháng, khuyến mãi, prorate giữa kỳ, VAT tách dòng, ngoại tệ USD/EUR, hóa đơn nhiều kỳ) làm bộ test bộ đọc + đối chiếu; **che thông tin cá nhân** (tên, địa chỉ, email) trước khi đưa vào repo. | `seed` · `code` · `test` | `vừa` | Owner chat 06/12 + ảnh trang giá | hóa đơn / seed | mở |
| 93 | `AI-PREFILL-L2 (Owner 06/12)` | **Mức 2 tự điền hóa đơn:** hiện ô `NEEDS_CHECK` để trống bắt nhập tay (AI không đoán). Nếu GVHD muốn "AI tự điền, IT chỉ xác nhận": điền cả ô chưa chắc kèm cảnh báo, bắt IT tích "đã kiểm" từng ô vàng trước khi gửi, BE vẫn chặn khi SL × đơn giá ≠ thành tiền hoặc tiền hàng + thuế ≠ tổng. Đổi luật "AI không đoán" ⟹ cần Owner/GVHD chốt + bộ hóa đơn thật (#92). Mức 1 (kiểu số VND/Anh, số âm có ký hiệu) làm trước demo: `PROMPT-CODER-INVOICE-NUMBER-STYLE.md`. | `nghiệp vụ` · `code` · `FE` | `vừa` | Owner chat 06/12 | AI hóa đơn | mở |
| 94 | `DOCS-SYNC-0612 (Owner 06/12)` | **Cập nhật Docs nghiệp vụ sau demo** (sổ QĐ, BRD, US/UC, MF/SBF, SM, ERD nếu đổi) theo mọi logic đổi từ lượt đồng bộ tài liệu 05/12 tới nay: (1) budget-pool PR #177 — dự phòng kho sửa được sau khóa tới khi mọi phòng duyệt, *Chuyển* phòng ↔ kho hai chiều (sàn số kho đã tiêu), ngưỡng 10 %/25 % là tham số vận hành ⟹ QĐ mới sửa `QĐ-122g`, `QĐ-111ag`, `QĐ-122b`, `QĐ-103z`; BRD 5.5 (`FR-5.15`…`FR-5.18`), 3.1; `MF-4` §4.3; (2) seed v6 PR #179 — quy tắc tên gói K2 `<Tier> (<Loại suất>)`, thuê bao nhiều dòng chỉ cùng tier (nợ code #76), giá chính hãng có nguồn; (3) gói sửa lỗi audit R1 — hàng đợi ghost seat rút gọn bằng chứng (SoD-2), phiếu báo lỗi SaaS tự đóng (`QĐ-108h` đã code), tổng kho theo dòng + sổ seat, miễn trừ kết thúc cùng quyền cũ (`QĐ-110p`), báo người xin khi IT đổi số tháng (`QĐ-116h`), bỏ qua tài khoản khẩn cấp khi nhập usage (`QĐ-104g`), mã lỗi dùng lại OTP, **chỉ IT phụ trách phòng đọc phiếu báo lỗi** (#91, `QĐ-118d`), **chỉ IT phụ trách ứng dụng quyết hồ sơ tài khoản ở hãng** (#86) ⟹ QĐ mới cho #86/#91; (4) AI đọc hóa đơn — kiểu số theo văn bản (VND viết kiểu Anh), số âm có ký hiệu tiền; (5) `US-03-01` AC-6 theo `QĐ-110o` (#81). Tài liệu API (API-Integration) **không** thuộc dòng này — cập nhật ngay khi merge. | `tài liệu` | `vừa` | Owner chat 06/12; `audits/pre-demo-pass3-2026-12-05/OVERNIGHT-LOG.md` | tài liệu | mở |
| 95 | `REV-R1 M-1 (06/12)` | Sau #91, `SaasIssueViewService.visible()` chỉ cho IT **đang** phụ trách/làm thay phòng hiện tại của người báo đọc phiếu. IT **được giao** phiếu nhưng người báo đã chuyển phòng (MF-3) hoặc hết làm thay ⟹ `404` với phiếu của chính mình (kể cả khi bấm thông báo). Đề xuất: cho thêm `record.assignedItAdminEmployeeId === actor.employeeId` được đọc (không cho ghi). | `code` | `thấp` | review PR #181 | báo lỗi SaaS | mở |
| 96 | `K2-INV-REQ (Owner 06/12)` | **Hóa đơn `K2` nộp theo `link: { requestId }` không bị chặn khi Request không có lần mua ghế.** `purchase-invoice-plan.service.ts` `ensureNoK2SeatPurchase` chỉ trả 422 `SEAT_PURCHASE_REQUIRED` khi Request **đã có** lần mua `TOP_UP` trong sổ; Request cấp từ ghế Trống (không mua) hoặc IT chưa ghi lần mua ⟹ vẫn nộp được, chi phí ghi vào kho (`poolOf`) ⟹ trái `QĐ-116be`. Rủi ro thấp (IT nộp sai có chủ ý, Finance còn xem + ký OTP). **Ảnh hưởng nếu sửa (đã kiểm 06/12):** seed v6 chỉ có hóa đơn `REQUEST` cho `K1` (`W8-INV-09`, `-10`); tác vụ nộp hóa đơn chỉ mở cho thuê bao `K2`, Request `K1`, lô `K4` (`invoice-task-sweep.service.ts:43`) ⟹ không luồng nào đòi hóa đơn `K2` theo Request; flow test không dùng; **phải sửa** 1 ca integration `purchase-invoice-pool-variance` (`POOL_TOP_UP` qua `requestId` với tác vụ nạp kho chưa có lần mua trong sổ) và unit `purchase-invoice-plan.service.spec.ts`. FE `provisioning-invoice-action.tsx`: `K2` có `subscriptionId` ⟹ form thuê bao; `K2` thiếu `subscriptionId` rơi về form `requestId`; nút hiện cả khi ghế lấy từ kho ⟹ FE nên ẩn. **Đề xuất:** `K2` + link `REQUEST` ⟹ luôn 422 `SEAT_PURCHASE_REQUIRED` (bỏ nhánh `POOL_TOP_UP` theo Request), VD + MUT, cập nhật tài liệu API. | `code` · `FE` | `thấp` | Owner chat 06/12 | hóa đơn | mở |
| 97 | `SEED-REAL-MAIL (VPS 06/12)` | **Đặt `SEED_DEMO_FINANCE_EMAIL` làm seed thoát mã 4.** Seed đổi email NV-FIN1 sang hộp thư thật nhưng file usage của nhà cung cấp (`steps/vendor-files.ts`) vẫn sinh bằng email fixture `phuc.trinh@saoviet.example` ⟹ 3 hồ sơ `UNMATCHED_IDENTITY` (Jira, ChatGPT, Microsoft 365) chặn G3/G4 của cả ba ứng dụng ⟹ thiếu khuyến nghị FIN1·Jira/ChatGPT, DES1·ChatGPT, ENG5·Jira; bước `ghost.decisions` xung đột, `renewals.adjustments` bị chặn. Có lẽ cùng lỗi với `SEED_DEMO_IT_EMAIL` (NV-ITA2), `SEED_DEMO_SPENDING_APPROVER_EMAIL` (NV-CEO). Cách làm tạm (06/12): seed không đặt biến, Super Admin đổi email NV-FIN1 sau seed. **Sửa:** sinh file usage theo email thật sau ghi đè (hoặc ghi ánh xạ định danh email fixture ⟹ người), thêm test seed với biến đặt. | `seed` | `thấp` | log seed VPS 06/12 | seed | mở |
| 98 | `SEED-PLACEMENT-D0 (VPS 06/12)` | **Seed xếp mọi người vào phòng từ ngày seed (`D0`)** dù `hire_date` lùi về quá khứ ⟹ trong ngày seed không ghi được điều chuyển hiệu lực ngay (`EFFECTIVE_DATE_NOT_AFTER_CURRENT_PERIOD`, ngày hiệu lực phải sau đầu kỳ xếp phòng); seed phải lùi riêng placement của `NV-ITO1`/`NV-ITO2` một ngày (`DEMO_DATASET.PLACEMENT_BACKDATED`) và màn hình hiện "ở ITO từ D0 − 1" với người vào làm từ 2025. Từ `D0 + 1` thì luồng chạy bình thường. **Sửa:** placement đầu tiên của mỗi người bắt đầu từ `hire_date` (hoặc đầu năm) qua đường khởi tạo dữ liệu, bỏ ngoại lệ lùi một ngày. | `seed` | `thấp` | FE test MF-3 06/12 | seed | mở |
| 99 | `G2-RECLAIM-DUE (VPS 06/12)` | **Tác vụ thu hồi mở từ bảng ghost seat (G2, ghế của người đã nghỉ) không có hạn.** `board-reclaim.service.ts` gọi `openRevocation` nguồn `ABRUPT_DEPARTURE` **không** truyền `timing` ⟹ `task.dueOn = null`; cùng ghế mở từ hồ sơ nghỉ việc (`offboarding-revocation.service.ts:139`) thì mang `revocationDueOn` của hồ sơ — trái `flows/revocation.md` ("mọi tác vụ mở từ hồ sơ mang đúng hạn này ở task.dueOn"). Đo VPS 06/12: `NV-ENG6`·ChatGPT, hồ sơ hạn 07/12, tác vụ không hạn. Ảnh hưởng: tác vụ không hiện hạn, không vào tab "Quá hạn"; nhắc quá hạn ở **hồ sơ** vẫn chạy. **Sửa:** khi mở từ bảng, đọc hạn thu hồi của hồ sơ nghỉ việc đang mở của người giữ (API công khai của personnel) và truyền `timing.dueOn`; VD + MUT. Liên quan: hạn 5 ngày làm việc cho nguồn hoàn trả / hết hạn / hết ân hạn điều chuyển là việc sau demo theo `QĐ-121e` (không phải lỗi). | `code` | `thấp` | Owner chat 06/12 | thu hồi / MF-5 | mở |
| 100 | `CI-INT2 (13/12)` | **Hai test integration đỏ có sẵn trên `dev`** (job `integration (2)`): `test/integration/installation/seed-rerun.integration-spec.ts` (`invoiceTasks: {}` thay vì `DONE:INVOICED: 1`; `purchaseInvoices.SUBMITTED: 8` thay vì `9`) và `test/integration/finance/exchange-rate-sync.integration-spec.ts` (quá 30 s). Đỏ từ run `dev` `48989312790` (`751414312`, 12/12), lặp y hệt ở A1 (`49059556934`). Owner 13/12 cho merge A1 dù đỏ, sửa ở gói riêng; không sửa kỳ vọng `seed-rerun` chỉ để xanh (truy nguyên nhân trước). | `test` | `vừa` | PR #202, `PROGRESS-A1.md` | CI | mở |

## Đã đóng, không đưa vào

| Mục | Lý do | Nguồn |
| --- | --- | --- |
| F-13 (R2) | Tên thuê bao/gói/lô trong thông báo tác vụ: đã làm (STEP 2, `84af25aaf`), gói PACKAGE READY `31e25bb1d`. BRD SD-12 vẫn ghi F-13 (xem PD-15). | DEC, MERGE, LOGS |
| N-1 (MERGE) | Doc L2 trỏ sai chỗ hàm endsOn: đã sửa ở STEP 4 (`6badfc37c`). | DEC, MERGE, LOGS |
| N-2 (MERGE) | Ba bản chép khóa kỳ: đã gom một hàm ở STEP 3 (`59cfce4c6`). | DEC, MERGE, LOGS |
| M-L2-5 / SD-14 | Test theo hằng số K1_TERM_LIMIT_MONTHS: đã làm (`purchase-invoice-missing-periods-states.service.spec.ts:383`), SD-14 đóng. | DEC, BRD, MERGE |
| K1 12 sang 1 / D-7 | Chặn gói K1+12 còn quyền đang chạy đổi sang K1+(1 hoặc null): đã code (STEP 1, 409 `PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS`, QĐ-129m). Phần đổi loại gói còn lại là SD-09. | DEC, MERGE, OVN, LOGS |
| K1 năm không còn quyền (K1-TERM) | Owner rút 05/12: kỳ gói chỉ là 1 hoặc 12, kỳ 6 bị 422; không có lỗ, prompt hủy. | DEC, LOGS |
| MUT-INV (10 đột biến sống) | M14, M17, M21, M22, M24, M32, M45, M46, M56, M57: đã thêm test, 10/10 KILLED (`31e25bb1d`). M52 tương đương, không phải nợ. | MUTINV, LOGS |
| MUT-TV (7 đột biến sống) | M04, M43, M61, M27, M12, M28, M72: đã thêm test, 7/7 KILLED (log tv-all 12:18). 5 ca tương đương (M23, M35, M40, M53, M62) không tính nợ. | TVMUT, LOGS |
| B7 / I-B1, I-S1 | Chữ Member on (TV-B) và roster Jira bỏ DES2 (TV-S): đã sửa trong lượt feat/tv-all. | TVCODE, LOGS |
| I-1, I-2, I-3 (MONEY) | Giá dòng có ngày hiệu lực, seat-ngày thanh toán, dòng đối chiếu tổng: Owner chọn làm trước demo, đã có trong gói hóa đơn (L3). | DEC, MONEY |
| F-1..F-7, F-9..F-12, F-14, M-L2-1..4, M-L3-2, M-L5A-1..2 (R1/R2) | Đã sửa trong lượt ghép, MERGE xác nhận đóng (MERGE §2). | MERGE, R1R2 |
| P-18 | Hóa đơn gói năm trên dòng kho giữ theo R-51: không phải nợ (BRD SD-03 ghi rõ). | DEC |
| #6 RE_EXECUTION, #3, #9, #11b, O-2, O-1, O-3, #5 | Đã bỏ khỏi phạm vi: không còn việc làm (chỉ còn việc gỡ code: PD-6, PD-7). | DEC, SBF2 |
| #10, #11a, #7 MF-5, E (#157) | SBF-REMAINING v2 ghi đang làm/đã xong trước demo (TV-B, TV-C); không phải nợ sau demo. | SBF2, DEC |
| SLA cấp 2 ngày LV (QĐ-94j) | Đã code #134/#137; Owner giữ (M-2 SBF-REMAINING). | SBF2, DEC |
| R3-M1, F1-05, F1-02, K4 chập chờn, A-4..A-6 (BKLG) | Mục trước demo của lượt rà soát pass 2 (chỉ mục sau demo được lấy). | BKLG |
| D-2, D-3 (L3), P-14 tự gia hạn, D-8 | Quyết định Owner/coder đã áp (MERGE §3, §4); không còn việc. | DEC, MERGE, OVN |
| M-A3, M-B1, M-C2 (TV-CODE) | Reviewer ghi chấp nhận, không sửa (theory/mẫu có sẵn). | TVCODE |
| memory: hóa đơn tách theo loại K1/K2/K4, F-1 tháng biên, IT evidence, thuế mặc định | Memory ghi đã thành gói/đã merge (đối chiếu DEC, REVIEW-MERGE). | MEM |

## Đối chiếu nguồn

Quy ước: *tìm thấy* = số mục nợ riêng lẻ nguồn đó nêu (kể cả mục đã đóng); *vào bảng* = số dòng bảng chính có nguồn đó; *gộp trùng* = số dòng vào bảng mà nguồn đó cùng xuất hiện với ít nhất một nguồn khác (một dòng); *đã đóng* = mục không đưa vào.

| Nguồn | Tìm thấy | Vào bảng | Gộp trùng | Đã đóng |
| --- | --- | --- | --- | --- |
| 1. DECISIONS.md (04b) | 63 | 51 | 34 | 12 |
| 2. BRD 10.4 SD-01…SD-25 | 25 | 24 | 21 | 1 |
| 3. SBF-REMAINING-v2 §2 | 10 | 7 | 7 | 3 |
| 4a. REVIEW-MERGE-opus | 10 | 3 | 3 | 7 |
| 4b. MUTATION-REVIEW-opus (hóa đơn) | 1 | 0 | 0 | 1 |
| 4c. REVIEW-CODE-opus (tool-vendor) | 4 | 2 | 0 | 2 |
| 4d. MUTATION-REVIEW (tool-vendor) | 2 | 1 | 0 | 1 |
| 4e. HANDOFF-CHAT §5 (+§3, §4.8) | 13 | 13 | 13 | 0 |
| 4f. OVERNIGHT-DECISIONS (invoice-period, tv-all) | 3 | 1 | 1 | 2 |
| 4g. logs-k2-months / logs-tv-all / logs-invoice-finish | 11 | 3 | 3 | 8 |
| 5. INPUT-BACKLOG (pass 2) | 4 | 3 | 1 | 1 |
| 6. memory (đối chiếu) | 4 | 3 | 3 | 1 |
| Phụ: AUDIT-TOOL-DATA | 10 | 10 | 7 | 0 |
| Phụ: ERRATA-2.3 | 3 | 3 | 2 | 0 |
| Phụ: VERIFY-BUSINESS | 1 | 1 | 0 | 0 |
| Phụ: REVIEW-MONEY-K2-K1-K4 | 7 | 6 | 6 | 1 |
| Phụ: PHASE8-FINAL-AUDIT (docs-sync) | 15 | 15 | 13 | 0 |
| Phụ: REVIEW-CODE-R1/R2 | 3 | 2 | 2 | 1 |

Tổng: 75 dòng mở; 43 dòng gộp từ ≥ 2 nguồn; 19 mục đã đóng (một số mục đóng gom nhiều mã nguồn).

Ghi chú đếm: nguồn 2 (BRD) có 25 mục SD-01…SD-25: 24 vào bảng, SD-14 đóng (SD-12 vào bảng với phần F-8). Nguồn 1 (DECISIONS) mục "Nợ sau demo" gốc có 14 dòng + WS-1…WS-6 + WS-R; các dòng F-8/F-13, K1 12⟹1, M-L2-5 đã tách/đóng như ở bảng trên.

## Mục không chắc là nợ hay không

- `SD-24`: đã kiểm code 05/12 sau khi TV-C vào `dev` — làm một phần (xem dòng 57).
- `SD-10`: PHASE8 F18 cho thấy có thể sửa BRD (Chuyển là bản ghi riêng) thay vì code; chưa rõ hướng.
- `SD-23`: PHASE8 §3 mục 3(1) hỏi luật 90 ngày hay code (không xóa) thắng; nếu Owner đổi luật thì không còn là nợ code.
- `SD-07`: BRD ghi ngoài phạm vi hiện hành; có thể chỉ là giới hạn đã chấp nhận, không phải việc phải làm.
- `D-7 (planSwitch, BKLG)`: INPUT-BACKLOG chỉ có một dòng (D-7 planSwitch trên 4 danh sách), không nêu 4 danh sách nào; mức do tôi gán.
- `QĐ-118b (BKLG)`: nguồn ghi Owner quyết có mở lại không; chưa quyết thì chưa chắc là nợ.
- `M-6, M-7, M-9..M-11 (VERIFY-BIZ)`: nguồn chỉ có một dòng gộp (bỏ M-8), nên gộp một dòng; không biết từng mục có là việc thật.
- `I-5 (VERIFY-BUSINESS)`: Tokens của leaderboard có thể chỉ đếm Codex, chưa xác minh; trước demo chỉ ghi giới hạn + runbook. Chưa đưa vào bảng, cần Owner nói có xác minh bằng dữ liệu thật sau demo không.
- `M-A2 (TV-CODE)`: mô tả OpenAPI cho `lastActiveWindow = null` thuộc việc tài liệu FE (D1) trước demo; không rõ đã làm, nên chưa đưa vào.
- `C-1 (AUDIT-TOOL)`: AUDIT §7 mục 1 xếp trước demo, DECISIONS:221 xếp cùng T-3 sau demo; đã theo DECISIONS (mục sau thắng).
- `PD-3`: AUDIT §7 xếp Tool phần nhẹ trước demo, DECISIONS:264 chuyển TV-T sau demo; đã theo DECISIONS.
- `PD-13` (F15, SM-07): đã làm 05/12 (Docs `48a32244`), chuyển Đã đóng.
- Seed Q-9 (DECISIONS:196): seed 01/01–~10/04 thiếu tác vụ K2, bước ghi `partial`; Owner nói sửa seed sau, nhưng "làm lại seed gọn" nằm trước demo, nên không đưa. Nếu không kịp thì thành nợ.
- Việc trước demo nhưng đọc nhầm thành sau demo (không đưa): AC-7.1 trên dữ liệu thật + `seed:reset` (MERGE §8), I-X1 và M-A4 (thứ tự merge), mô tả API cho FE/Mobile, hộp thư OTP FIN.
- Memory-only, không có trong nguồn chính, cần Owner xác nhận mới đưa: arch debt N-7 (8 relation Prisma chéo module, allow-list khóa), `Asia/Ho_Chi_Minh` cứng trong migration backfill wave-3 (chỉ ghi chú 28/11), `FLOWS-V4-REPORT.md` còn ở gốc BE, tồn đọng AI eval (CONTRADICTS few-shot, Qwen 9B).
- OVERNIGHT-DECISIONS các đợt cũ (Nov, wave 2-8, fe-feedback, mf2-mf3, budget-lite, invoice-one-touch) có nhiều câu nợ/deferred; chưa biết còn mở: seed-rerun flake 325 giây (invoice-one-touch), orderBy cho heldBy (w5a D-43), nợ test w8-tests/FIX-TEST, LBG-07/LBG-11 (fe-feedback). Không đưa vì ngoài phạm vi gói hiện hành.
- `D-1` TV-ALL (nới gate `module-layout`) và REVIEW-CODE M-S1: thay đổi luật gate có chủ ý, review xin ghi nhận; không rõ đã ghi vào tài liệu hay chưa.
