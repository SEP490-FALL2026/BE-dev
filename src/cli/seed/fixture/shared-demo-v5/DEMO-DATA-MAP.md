# DEMO-DATA-MAP — Bản đồ dữ liệu demo `shared-demo-v5` (FIX-1 E, VD-16)

> Căn cứ: `AUDIT-PLAN.md` mục E (5 main flow MF-1…MF-5 + các flow phụ quan trọng). Mọi bản ghi bắt đầu dưới đây được kiểm tự động bởi `VD-7A5` / `VD-16` trong `test/integration/installation/seed-rerun.integration-spec.ts`.

| Nhóm | Ca demo (`AUDIT-PLAN` mục E) | Người đăng nhập | Bản ghi bắt đầu (mã fixture) | Trạng thái sau seed | Ghi chú thao tác demo |
| --- | --- | --- | --- | --- | --- |
| MF-1 Happy | MF1-H-001 / H-013 (nhân viên gửi ⟹ trưởng phòng duyệt nhu cầu) | `NV-ENGH` (`cuong.le@`) | `[W8-R06]` (`NV-ENG1 · Figma Professional (Full seat)`) | `PENDING` | Trưởng phòng ENG duyệt nhu cầu (kèm đối chiếu chính sách) |
| MF-1 Happy | MF1-H-018 (hàng chờ trình lô / kiểm ngân sách) | `NV-ENGH` (`cuong.le@`) | `[W8-R14]` (`NV-ENG1 · Jira Standard`) | `AWAITING_SPEND_SUBMISSION` | Trưởng phòng ENG trình lô sang Người duyệt chi |
| MF-1 Happy | MF1-H-021 (Người duyệt chi duyệt chi) | `NV-CEO` (`an.nguyen@`) | `[W8-R22]` (`NV-ENG3 · Google Workspace Business Standard`) | `AWAITING_SPEND_DECISION` | CEO duyệt chi (kèm xác nhận đối chiếu X3) |
| MF-1 Happy | MF1-H-032 (IT cấp K2 từ kho + tệp bằng chứng) | `NV-ITA1` (`quan.ly@`) | `[W8-R24]` (`NV-ENG1 · Microsoft 365 Business Standard`) | `AWAITING_EXECUTION` | IT nhận việc, tải tệp bằng chứng và hoàn tất cấp K2 từ kho |
| MF-1 Happy | MF1-H-033 (IT cấp K1 mua mới + tệp bằng chứng) | `NV-ITA1` (`quan.ly@`) | `[W8-R25]` (`NV-ENG2 · Google Antigravity Google AI Pro`) | `AWAITING_EXECUTION` | IT nhận việc, mua K1, tải tệp bằng chứng và hoàn tất cấp |
| MF-1 Happy | MF1-H-035 (hoàn tất cấp quyền) | `NV-ENG3` (`giang.vu@`) | `[W8-R34]` (`NV-ENG3 · Microsoft 365 Business Standard`) | `COMPLETED` | Nhân viên thấy quyền hoạt động trên màn hình cá nhân |
| MF-1 Ngoại lệ | MF1-H-014 (trả về bổ sung) | `NV-ENG1` (`dung.pham@`) | `[W8-R01]` (`NV-ENG1 · GitHub Team`) | `AWAITING_REQUESTER_REVISION` | Nhân viên sửa lý do và gửi lại |
| MF-1 Ngoại lệ | MF1-H-011 / H-023 (Request một bước của trưởng phòng) | `NV-CEO` (`an.nguyen@`) | `[W8-R21]` (`NV-ENGH · Claude Team (Premium)`) | `AWAITING_SPEND_DECISION` | Trưởng phòng tự gửi, đi thẳng bước duyệt chi. Người duyệt chi phải xác nhận đối chiếu: `NV-ENGH` đang giữ ChatGPT Business, cùng nhóm Trợ lý AI; không xác nhận thì hệ thống báo chưa duyệt được |
| MF-1 / Kho | Khóa `K4` đã cấp (Visio 1) | `NV-ITA1` (`quan.ly@`) | `[W8-R56]` (`NV-ENGH · Microsoft 365 Visio Standard 2024`) | `COMPLETED` | Kiểm tra quyền khóa `K4` đã cấp từ lô Visio |
| MF-1 / Kho | Khóa `K4` đã cấp (Visio 2) | `NV-ITA1` (`quan.ly@`) | `[W8-R57]` (`NV-ENG1 · Microsoft 365 Visio Standard 2024`) | `COMPLETED` | Kiểm tra quyền khóa `K4` đã cấp từ lô Visio |
| MF-1 / Kho | Kho dùng chung (seat Trống, lô `K4` trong kho) | `NV-ITA1` (`quan.ly@`) | Lô `m365-office-stock` (`Office Home & Business 2024`), 2 lô mua Visio (`R56`, `R57`) | `m365-office-stock`: `IN_STORE` (8); Visio (`R56`, `R57`): `ASSIGNED` (2) | Kiểm tra khóa K4 trong kho (lô `m365-visio-stock` có 3 suất chưa nhập khóa) và tác vụ rà soát seat Trống (`OPEN: 2, DONE: 2`) |
| MF-4 Happy | MF4-H-002 / H-005 / H-009 / H-011 / H-012 (kỳ Y đã duyệt, kỳ Y+1 chờ duyệt) | `NV-FIN1` (`phuc.trinh@`), `NV-CEO` (`an.nguyen@`) | `CC-ENG` / `CC-DES` kỳ Y+1 (`SENT`), `CC-FIN` kỳ Y+1 (`DRAFT`) | Y: `APPROVED` (5); Y+1: `SENT` (2), `DRAFT` (1) | Finance sửa/gửi FIN, CEO duyệt ENG/DES |
| MF-4 Ngoại lệ | MF4-H-013 (trả về phiên bản) & rà soát kho sắp hết | `NV-FIN1` (`phuc.trinh@`) | `CC-HCN` kỳ Y+1 (`CHANGES_REQUESTED`); kỳ Y Dự phòng kho | `CHANGES_REQUESTED` (1); `budget_adjustments APPROVED` (5) | Tháng 1 kho đã dùng bằng 0, không diễn cảnh kho sắp hết; từ tháng 2 mới có 85 tới 95 % (`D30-5`). Finance chỉnh sửa phiên bản HCN |
| MF-2 Happy | MF2-H-002 / H-011 / H-012 / H-014 / H-015 (nghỉ đột ngột chưa xử lý & đang thu hồi) | `NV-SA` (`system.admin@`), `NV-ITA1` (`quan.ly@`) | `NV-ENG6` (chưa xử lý), `NV-ENG4` (3 tác vụ `QUEUED`) | `LEFT` (2) | IT khóa tài khoản, mở và hoàn tất thu hồi quyền K2/K1 + máy |
| MF-2 Happy | MF2-H-016 (hồ sơ nghỉ việc đã đóng) | `NV-SA` (`system.admin@`) | `NV-ENG7`, `NV-DES5` | `CLOSED` (`closed_at IS NOT NULL`, 2) | Super Admin xem hồ sơ nghỉ việc hoàn tất |
| MF-2 Ngoại lệ | MF2-H-021 (bàn giao IT `ITA3 → ITA1`) | `NV-SA` (`system.admin@`), `NV-ITA1` (`quan.ly@`) | `NV-ITA3` (nghỉ báo trước, hạn D0+3b) | `HANDING_OVER` | SA bàn giao quản trị workspace/thuê bao từ ITA3 sang ITA1 |
| MF-3 Happy | MF3-H-001 (điều chuyển chờ hiệu lực) | `NV-SA` (`system.admin@`) | `NV-DES4` (DES → FIN, D0+7), `NV-ENG3` (ENG → DES, D0+7) | `PENDING` (2) | SA xem/quản lý điều chuyển sắp hiệu lực |
| Kho dùng chung | Tài khoản khẩn cấp | `NV-ITA1`, `NV-ITA2` | `gws-business-standard`, `canva-teams` | Google Workspace `OCCUPYING`, còn 3 ghế trống; Canva `LINE_NOT_CHOSEN` | Mở chi tiết workspace để xem dòng ghế đã chọn hoặc cờ chưa chọn dòng |
| MF-3 Happy / Thu hồi | MF3-H-004 / H-008 / H-009 (hiệu lực ngay ⟹ `REVOKING` & `CLOSED`, không ân hạn) | `NV-ITO1` (`yen.ho@`), `NV-ITA1` (`quan.ly@`), `NV-ITA2` (`rang.mai@`) | `NV-ITO1` (ITO → ENG, `REVOKING`, Canva), `NV-ENG8` (ENG → DES, `REVOKING`, GitHub), `NV-ENG9` (ENG → FIN, `CLOSED`), `NV-ITO2` (ITO → ENG, 0 quyền, tự `CLOSED` lượt quét đầu) | `REVOKING` (2), `CLOSED` (2 sau lượt quét đầu) | IT thu hồi quyền phòng cũ (hạn D0); nhân viên gửi Request mới sau khi thu hồi xong |
| MF-5 Happy | MF5-H-001 / H-003 / H-004 / H-007 / H-012 (khuyến nghị chờ quyết & thu hồi) | `NV-ENGH` (`cuong.le@`), `NV-ITA2` (`rang.mai@`) | `NV-ENG5 · Jira` (`G3`), `NV-FINH · Figma` (`G4`) | `AWAITING_DECISION` (`NV-ENG5`), `RECLAIM_DECIDED` (`NV-FINH`) | Trưởng phòng duyệt thu hồi, IT hoàn tất thu hồi |
| MF-5 Ngoại lệ | MF5-H-005 (Giữ/Miễn trừ có lý do), `WAITING_FOR_HEAD`, nguồn ChatGPT/collector | `NV-DESH` (`khanh.bui@`), `NV-FINH` (`ngoc.phan@`) | `NV-DESH · M365` (`KEEP`), `NV-FIN1 · Jira` (`EXEMPTED`), `NV-ITA2 · M365/Figma` | `CLOSED` (2), `WAITING_FOR_HEAD` (2) | Xem quyết định giữ/miễn trừ và đối soát usage ChatGPT + collector |
| MF-5 Gửi sớm | Khuyến nghị G4 đang theo dõi | `NV-ITA2`, `NV-ITA3` | `NV-FIN1 · M365`, `NV-ITOH · M365` | `MONITOR`, `OPEN` | Gửi vào hàng chờ của `NV-FINH` và `NV-ITOH` tương ứng |
| Flow phụ · SBF-19 | Ký hóa đơn kỳ bằng OTP email (nhiều dòng & ngoại tệ) | `NV-FIN1` (`phuc.trinh@`) | `W8-INV-04` (Figma 2 dòng), `W8-INV-05` (Claude 2 dòng), `W9-INV-11`, `W9-INV-12` | `SUBMITTED` | Finance kiểm tra PDF GTGT nhiều dòng và ký bằng mã OTP |
| Flow phụ · SBF-19 | Cảnh báo hóa đơn khác tên hãng (`VD-7A15`) | `NV-FIN1` (`phuc.trinh@`) | `W9-INV-17` (Jira, Công ty TNHH Thương mại Bình Minh) | `SUBMITTED` (`SELLER_NAME_DIFFERS`) | Finance thấy duy nhất một hóa đơn gắn cờ khác tên hãng trong hàng chờ ký |
| Flow phụ · SBF-11a | Phiếu lệch hóa đơn (mở & đã đóng) | `NV-FIN1` (`phuc.trinh@`) | `W9-INV-13` (GWS), `W9-INV-16` (Canva); `W9-INV-14`, `W9-INV-15` | `OPEN` (2), `CLOSED` (2) | Finance rà soát và xử lý chênh lệch số lượng |
| Flow phụ · SBF-08 | Workspace thành viên `NO_ASSIGNMENT` | `NV-ITA1` (`quan.ly@`) | `NV-ENG1`, `NV-ENG3` (ChatGPT Business; `NV-ITA2` là admin workspace đã khai nên không mở `MEMBER`) | `NO_ASSIGNMENT:OPEN` (2) | IT rà soát tài khoản vendor không có quyền nội bộ |
| Flow phụ · SBF-09 | Báo lỗi SaaS (đủ 5 trạng thái × 2) | `NV-ENG1` (`dung.pham@`), `NV-ITA1` (`quan.ly@`) | `S01` (`NEW`), `S03` (`IN_PROGRESS`), `S04` (`WAITING_PROVIDER`), `S05` (`RESOLVED`), `S08` (`DUPLICATE`) | 5 trạng thái × 2 | Nhân viên báo lỗi, IT xử lý và đóng sự cố |
| Flow phụ · Thuê bao | Đổi loại suất (Plus → Business) | `NV-ITA1` (`quan.ly@`) | `[W8-R55]` (`NV-ENGH · ChatGPT Business (Standard seat)`) | `COMPLETED` | Xem tác vụ thu hồi `PLAN_SWITCH` của ghế Plus cũ (`R54`) |
| Flow phụ · Thuê bao | Thuê bao nhiều dòng & gia hạn | `NV-ITA1` (`quan.ly@`), `NV-ITA2` (`rang.mai@`) | `Claude` (2 dòng), `Figma` (2 dòng), gia hạn `GitHub`/`Canva` | `OUTCOME_RECORDED` (2) | Xem thuê bao nhiều dòng và kết quả gia hạn |
| AI · Thẻ trưởng phòng | Thẻ phân tích AI cho duyệt nhu cầu (`VD-7A11`) | `NV-ENGH` (`cuong.le@`) | Thẻ phân tích của `R06` | `COMPLETED` (`provisional = false`) | Trưởng phòng ENG mở thẻ phân tích của `R06` |
| AI · Thẻ duyệt chi | Thẻ phân tích AI cho duyệt chi (`VD-7A11`) | `NV-CEO` (`an.nguyen@`) | Thẻ phân tích của `R22` | `COMPLETED` (`provisional = false`) | Người duyệt chi mở thẻ phân tích của `R22` |
| AI · Đọc hóa đơn | Đọc hóa đơn PDF tự động (`VD-7A11`) | `NV-ITA1` (`quan.ly@`) | Hóa đơn `W8-INV-01` (bản đầu tiên có `reading.outcome = 'OK'`) | `COMPLETED` (có trường điền sẵn) | IT Admin mở lượt đọc hóa đơn `W8-INV-01` đã có sẵn kết quả điền sẵn |

## Người để thao tác trực tiếp (`D30-7`, `VD-7A10`)

- **MF-2 (Nghỉ việc):** dùng **`NV-DES1`** (`Đỗ Thị Lan`, `lan.do@`) — đang giữ ít nhất hai phần mềm (`ChatGPT`, `Figma`), còn Request đang cấp (`R29`), không có hồ sơ nghỉ hay điều chuyển đang mở.
- **MF-3 (Điều chuyển):** dùng **`NV-ENG2`** (`Hoàng Văn Em`, `em.hoang@`) — đang giữ ít nhất hai phần mềm (`Claude`, `Google Workspace`, `Jira`), còn Request chờ/đang cấp (`R25`, `R28`, `R30`), không có hồ sơ nghỉ hay điều chuyển đang mở.
- **Cảnh báo về `NV-ITO2` (`Trần Quang Huy`, `huy.tran@`):** đây là ca _không có quyền_ (tự đóng sau lượt quét điều chuyển); **không dùng `NV-ITO2`** để diễn nghỉ việc hay điều chuyển trực tiếp.

## Dữ liệu năm cũ (`SPEC A3`, `VD-7H1`–`VD-7H16`)

- **Phạm vi có dữ liệu (`Y−2`, `Y−1` — tức 2025 và 2026 khi nạp trong 2027):** ngân sách từng phòng có thực chi (đều ở trạng thái `EXPIRED` với `never_current = false` và có quyết định duyệt của Người duyệt chi), thực chi seat-tháng từng tháng đã khép, sổ ghế tăng dần theo số người giữ và **134 kỳ hóa đơn đã ký** (55 kỳ năm 2025, 79 kỳ năm 2026; trong đó 117 hóa đơn `HIST-<APP>-<YYYYMM>` nộp và ký qua API bằng mã nội bộ không gửi email và không trừ hạn mức 20 mã/giờ của Finance; hồ sơ ký vẫn ghi xác thực qua email). Bốn kỳ còn lại của GitHub và Jira (tháng −3 và −2) cố ý để lại phục vụ diễn nộp hóa đơn kỳ: hai đang chờ ký (`W9-INV-GITHUB-202610`, `W9-INV-JIRA-202610`), một bị trả (`W9-INV-GITHUB-202611`) và một chưa nộp (Jira `2026-11`). Riêng phòng Kỹ thuật (`ENG`) năm `Y−1` có cơ sở bằng `thực chi ÷ 1,05` (làm tròn lên trăm nghìn, dự phòng 10 %) để phục vụ cảnh đóng quý 3 (`A15`).
- **Hợp đồng mẫu (`D02-7`):** khi có lịch sử, ngày hiệu lực của mỗi hợp đồng (`W8-HD-*`) lấy ngày sớm hơn giữa `D0 − 200` và ngày bắt đầu sớm nhất của các thuê bao gắn vào (PDF in cùng ngày).
- **Không có trong năm cũ:** không có Request, hồ sơ nghỉ việc, điều chuyển hay khuyến nghị thu hồi của hai năm trước (kịch bản demo: công ty nhập số liệu cũ khi bắt đầu dùng hệ thống).
- **Vì sao tháng 11 và 12/2026 dư ghế:** các thuê bao tăng số ghế lên mức hiện nay từ ngày 1 của tháng liền trước ngày nạp (`12/2026`, _mua thêm chuẩn bị năm mới_), giúp bước rà soát kho tháng −1 có đủ 5 thuê bao dư ghế > 10 %; riêng **ChatGPT** đủ 5 ghế sớm hơn một tháng từ `01/11/2026` (`D02-8`), nên việc rà kho quá hạn tháng `11/2026` khớp đúng **40 %** ghế trống trên màn rà kho tháng `11/2026`.
- **Vì sao Claude không có dữ liệu cũ (`D30-18`):** Claude bắt đầu từ ngày 1 của tháng nạp (`SEED_MONTH`) vì trước ngày nạp chưa có ai giữ ghế Claude. Gói Canva năm giữ nguyên như chặng 1.

## Đóng kỳ rà soát quý 3/2026 (`SPEC A15`, `VD-7H12`)

Kịch bản diễn trực tiếp trên dữ liệu sau khi nạp bản có lịch sử (số chuẩn ở mốc `08/01/2027`):

1. **Finance** (`NV-FIN1`, `phuc.trinh@`) mở màn hình _Rà soát ngân sách_ → chọn **Đóng kỳ** cho **Quý 3/2026** (`year: 2026`, `month: 9`). Kỳ mở ở trạng thái `AWAITING_EXPLANATIONS`.
2. **Kiểm tra bảng 5 dòng Cost Center** ngay sau khi đóng kỳ:
   - **`CC-ENG` (Phòng Kỹ thuật):** đèn **`YELLOW`**, thực chi lũy kế T1–T9 = **`18.532.355` đ**, chi sau tháng đóng (`spentAfterMonth`, T10–T12) = **`6.471.000` đ**, trạng thái giải trình = **`PENDING`**.
   - **Bốn phòng còn lại (`CC-DES`, `CC-FIN`, `CC-HCN`, `CC-ITO`):** đèn **`GREEN`**, trạng thái giải trình = **`NOT_REQUIRED`**.
3. **Trưởng phòng Kỹ thuật** (`NV-ENGH`, `cuong.le@`) mở kỳ Quý 3/2026 → gửi giải trình cho `CC-ENG` (chọn `ONGOING`, nhập nguyên nhân/hành động và nhu cầu phát sinh đến cuối năm = `0` đ cùng ghi chú để không phải đính kèm BM-10). Trạng thái giải trình đổi từ `PENDING` sang **`EXPLAINED`**.
4. **Finance** (`NV-FIN1`, `phuc.trinh@`) bấm **Ký xác nhận kỳ** → yêu cầu mã OTP qua email, nhập mã và tích chấp nhận cam kết → kỳ chuyển sang **`SIGNED`**.
