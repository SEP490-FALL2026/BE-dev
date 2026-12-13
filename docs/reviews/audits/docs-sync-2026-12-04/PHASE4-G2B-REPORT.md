# Giai đoạn 4 — nhóm G2b (SBF, catalog, index) — báo cáo 04/12/2026

## File đã sửa / tạo / xóa (đều trong `Docs/Diagrams`)
- **Xóa:** `specs/SBF-07a.json`, `supporting-business-flows/SBF-07a-*.drawio|.png|.md` (QĐ-130b, M-4).
- **Sửa spec + sinh lại `.drawio/.png/.md`:** `SBF-01`, `01a`(chỉ sinh lại), `02`, `03`, `03a`, `04`, `04a`, `05`, `05a`, `08`, `09`, `10`, `11`, `11a`, `13`/`15`(15 sửa chữ; 13 chỉ sinh lại), `16`(sinh lại), `17`, `18`, `19`, `20`.
- `specs/catalog.json` (v3.12): bỏ `SBF-07a` khỏi `supporting_flows` (đánh lại `order`, 21 SBF), thêm mục `legacy.code_history` `SBF-07a` = `removed` (ngoài phạm vi 04/12), đổi tên hiển thị `SBF-08` = *Company Workspace Member Control* (giữ slug tệp), `state_machines` = 7 SM lõi (QĐ-135k): SM-01 AccessRequest, SM-02 ProvisioningTask, SM-03 Application, SM-04 BudgetVersion, SM-05 OffboardingCase, SM-06 DepartmentTransfer, SM-07 GhostSeatRecommendation (bỏ SM-01a, SM-03 Employee, SM-05 AppUser, SM-06 LicenseAssignment, SM-07 Subscription cũ — nhóm G3 vẽ, **ID/tiêu đề do tôi chọn, G3 cần dùng đúng**).
- `supporting-business-flows/manifest.json`: bỏ luồng `SBF-07a`; chuyển đích coverage (FDD 10.3, 10.4, Story US-13-03/05, quy trình, ứng viên C7) sang `SBF-08`; viết lại bảng hành vi `SBF-08`, `SBF-10`, `SBF-11`, `SBF-11a`; thêm nguồn/ý cho các bước đổi.
- `tools/build_index.py`: chữ mục SM (7 SM lõi) và mô tả 3b. Sinh lại `index.md`, `supporting-business-flows/index.md`, `open-items.md`.
- `doc.level` của mọi SBF đổi `x/22` ⟹ `x/21`.

## Theo sơ đồ
| SBF | Luật áp | Thay đổi hình |
| --- | --- | --- |
| 08 | QĐ-130b–f, 114aa, 132a | **Vẽ lại**: so danh sách thành viên workspace ⟹ `NO_ASSIGNMENT`/`UNMATCHED_IDENTITY`; rẽ "hồ sơ về IT Admin?" ⟹ báo Super Admin (chỉ đọc); IT khác xem xét; nhánh đóng *Đã gỡ khỏi workspace* kèm tệp. Bỏ ACCOUNT_COUNT, COLLECTOR_UNLISTED, RE_EXECUTION, ô gọi SBF-07a/17/18. |
| 11 | QĐ-122a–e, 121h, 121j, 123e | Bỏ bước chi phí nội bộ và xuất bản tóm tắt tháng; chỉ rà soát quý (Finance ký mã một lần); điều chỉnh chỉ *Chuyển*, Finance quyết+ký, thêm đề nghị GIVE/ASK của trưởng phòng; Người duyệt chi chỉ nhận thông báo. |
| 11a | QĐ-129j | Bỏ nhánh "nghi tài khoản ngoài quy trình" và nút Finance chuyển sang SBF-08; thuộc PP-3. |
| 10 | QĐ-121c (sau demo) | Bỏ làn IT Admin, nhánh ngoại lệ xuất, sửa dữ liệu kỹ thuật; tải ngay + phiếu sửa cho Super Admin. |
| 19 | QĐ-128, 129, 122d | Chỉ đổi nhãn/chữ: tác vụ nộp hóa đơn kỳ, một chạm, thuế điền sẵn không khấu trừ, OTP, chặn kỳ trùng, cờ ngoài thời hạn. |
| 20 | QĐ-123e, 129, 125a | Chữ + 2 nhãn: tác vụ hóa đơn quá hạn, việc kho IT > 10 %; hủy ⟹ không sinh kỳ sau, `K1` tháng, STOCK `ACCOUNT`, ≤ 20 dòng. |
| 02 | QĐ-131d | Nhãn nút quay lại; khuyến nghị tạm dừng/mở lại. |
| 03, 03a, 18 | QĐ-121e, 127d, 131f, 132a | Bỏ trần giữ 10 ngày; hạn thu hồi+nhắc (3 nguồn *sau demo*); PLAN_SWITCH hạn +2 ngày; tệp bằng chứng. |
| 05, 05a | QĐ-131g–i, 101a | Rẽ nhánh "công cụ AI trong allowlist"; gửi hằng ngày, xóa 6 tháng. |
| 04, 04a | QĐ-130f, 131a–c | DISMISSED không chặn G3, K1 không nhận vắng; ChatGPT Members/Leaderboard; người nhập tệp. |
| 09 | QĐ-121d, 132a/b | Bỏ báo lỗi gắn máy riêng; tệp khi đóng phiếu/đánh dấu trùng. |
| 17 | QĐ-121b/f/g, 132a | SLA cấp giữ, lời mời chưa nhận (sau demo), tệp, bỏ quyền theo vai. |
| 01 | QĐ-121i, 131e | Bỏ cột cờ máy trong tệp nhập ghế; bước 5 theo usage thật. |
| 15 | QĐ-130b | Bỏ dẫn SBF-07a. |
| 01a, 13, 16 | — | Không đổi nội dung (chỉ sinh lại do catalog). |

## Tự kiểm 6 điểm luật vẽ
PNG đã mở xem: `SBF-08`, `SBF-10`, `SBF-11`, `SBF-11a`, `SBF-20` — đạt 1–6 (dây rõ, không cắt khối, nhãn không đè, chữ ≥ 9 pt, ASCII). Chỗ còn kém: `SBF-11` — nhãn `[no: next month]` đứng lẻ cạnh dây vòng (có từ trước), làn Spending Approver chỉ còn một nút kết thúc (đúng M-7, Người duyệt chi chỉ nhận thông báo), nhiều khoảng trống bên trái làn Finance/Dept Head; `SBF-08` làn IT dồn bên phải. Các SBF còn lại (01, 02, 03, 03a, 04, 04a, 05, 05a, 09, 17, 18, 19) chỉ đổi chữ/1–2 nhãn, topology không đổi, checker hình học 0 giao cắt, chữ ≥ 9 pt nhưng **chưa mở xem từng ảnh** — nên xem lại nếu cần.

## Output checker thật
- `flowkit.py check "specs/*.json"`: `summary: 31 ok / 0 fail`.
- `build_index.py --check`: `ok index.md · ok supporting-business-flows/index.md · ok open-items.md`.
- `check_links.py`: `ok links checked=574 anchors checked=116 broken=0`.

## Còn mở / cần nhóm khác
1. `build_index.py` hiện **lỗi `KeyError: 'model'`** ở `erd_state()` vì `ERD/*logical*manifest` của nhóm ERD đang sửa dở. Tôi chạy qua wrapper tạm (giữ nguyên chuỗi ERD cũ trong `index.md`); khi nhóm ERD xong phải chạy lại `tools/build_index.py` để dòng ERD ở `index.md` đúng.
2. `index.md` mục *Baseline* đọc phiên bản Context/FDD/MF/UC từ nhóm khác — sinh lại sau khi các nhóm đó xong.
3. Tài liệu ngoài phạm vi vẫn dùng tên cũ *Vendor Account Reconciliation* hoặc nhắc `SBF-07a`: `use-case-diagram/*`, `context-diagram/*`, `functional-decomposition-diagram/function-tree.json` + guide (FDD 10.3, 10.4 vẫn trỏ SBF-07a), `Requiments/Quy trình và chính sách theo main flow.md`, MF specs (G2a).
4. `SBF-08`: tên hiển thị đổi, slug tệp giữ `vendor-account-reconciliation` (như tiền lệ `SBF-11`).
5. Thuế/phí/mốc "(sau demo)" ghi ở `vi`/`doc`, không trên hình (hình chỉ tiếng Anh).
6. Không commit, không push; chỉ staging tạm một lệnh `git rm --cached` đã hoàn tác (`git reset`).
