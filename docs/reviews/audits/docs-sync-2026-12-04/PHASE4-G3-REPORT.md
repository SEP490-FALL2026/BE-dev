# PHASE4-G3-REPORT — bảy State Machine lõi (04/12/2026)

Skill/phương pháp: làm theo `PHASE4-BRIEF.md`, `OWNER-ANSWERS.md` (M-13, Luật vẽ, Điểm giai đoạn 4), `QĐ-135k`, BRD 4.20 mục 5.12.3; không gọi skill nào qua công cụ Skill (chỉ đọc nguồn và code thật). Không commit, không push.

## File tạo (tất cả trong `Docs/Diagrams/State-diagram/`)
- 7 cặp `.drawio` + `.drawio.png`: `SM-01-access-request-state-machine`, `SM-02-provisioning-task-state-machine`, `SM-03-application-state-machine`, `SM-04-budget-version-state-machine`, `SM-05-offboarding-case-state-machine`, `SM-06-department-transfer-state-machine`, `SM-07-ghost-seat-recommendation-state-machine`.
- `index.md` (sinh từ spec; mô tả tiếng Việt từng trạng thái/chuyển, nguồn QĐ/enum/code, chuyển không hợp lệ, ghi chú đối chiếu).
- `tools/`: `smgen.py` (sinh draw.io + PNG + kiểm hình học), `sm_helpers.py`, `sm_sm01.py` … `sm_sm07.py` (spec từng hình), `sm_specs.py`, `sm_docs.py`, `sm_index.py`. Không khôi phục `smkit.py` (gắn chặt inventory/catalog/manifest cũ); viết bộ sinh gọn mới, PNG xuất bằng `Diagrams/tools/drawio_png.py`.
- Không sửa `specs/catalog.json`, không sửa file ngoài thư mục.

## Từng sơ đồ
| SM | Trạng thái (enum đúng code) | Chuyển | Ghi chú |
| --- | --- | --- | --- |
| SM-01 `AccessRequest.state` | 15: `WAITING_CONTROLLED, PENDING, AWAITING_REQUESTER_REVISION, AWAITING_IT_ASSESSMENT, AWAITING_SPEND_SUBMISSION, AWAITING_SPEND_DECISION, AWAITING_EXECUTION, EXECUTING, AWAITING_IT_CLOSE, COMPLETED, FAILED, REJECTED, IT_REJECTED, WITHDRAWN, CANCELLED` | 32 + 6 chuyển tới ◉ | khung *Open Request* gom *rút*, *hủy vì người thụ hưởng đi* |
| SM-02 `ProvisioningTask.status` | 7 (toàn bộ enum) | 12 + 3 | `RETRY_SCHEDULED → IN_PROGRESS` nét đứt |
| SM-03 `Application` (`CatalogStatus`) | 2: `APPROVED`, `RETIRED` | 3 + 1 | có ngoại lệ *ngừng bị chặn* (tự thân) |
| SM-04 `BudgetVersion.state` | 6: `DRAFT, SENT, CHANGES_REQUESTED, APPROVED_AWAITING_ISSUE, APPROVED, EXPIRED` | 9 + 1 | |
| SM-05 `OffboardingCase.state` | 3 toàn bộ enum | 7 + 1 | đóng hồ sơ (`closedAt`) = chuyển từ `LEFT` tới ◉ |
| SM-06 `DepartmentTransfer.status` | 3 toàn bộ enum | 5 + 1 | đóng (`closedAt`) từ `EFFECTIVE` tới ◉ |
| SM-07 `GhostSeatRecommendation.state` | 7 toàn bộ enum | 19 + 1 | khớp bảng `MOVES`; có *tạm dừng* |

Luật/QĐ áp: ghi ở đầu mỗi mục trong `index.md` (SM-01 `QĐ-113d/116b/110d/110o/62i`; SM-02 `QĐ-62i/110d/110o/83b`; SM-03 `QĐ-104d/104l/125k`; SM-04 `QĐ-91*/111ad/122e`; SM-05 `QĐ-110a-e/96c/48a`; SM-06 `QĐ-110n-r`; SM-07 `QĐ-103y/104h/110p/116ba/131d`).

## Phần đã chốt nhưng chưa có trong code (nét đứt hoặc ghi chú)
- SM-07 `g14/g15`: tạm dừng khi người giữ seat nghỉ dài (`QĐ-131d`, *sau demo*) — code chỉ tạm dừng theo điều chuyển. **Nét đứt.**
- SM-02 `s08`: tới giờ thử lại → `IN_PROGRESS` (kênh connector chưa gắn; BRD có). **Nét đứt.**
- SM-06: việc thu máy `PC` khi điều chuyển (`QĐ-121a`, *sau demo*) — không vẽ, ghi ở ghi chú `index.md`.
- Không vẽ: `AWAITING_FINANCE_REVIEW`, `AWAITING_BUDGET`, `DRAFT` của Request (đã bỏ/không ghi); `REJECTED`, `SUPERSEDED` của BudgetVersion (luật không có / CSDL cấm); trạng thái *chờ chấp nhận* của tác vụ (BRD có, enum không có).

## Điểm lệch tài liệu/code cần người khác xử lý (không sửa)
1. `prisma/models/catalog.prisma` (chú thích `retiredAt`/`retirementConfirmation`) còn nói "Business Owner đã xác nhận", lệch `QĐ-104l`, `QĐ-111g` và `application-retirement.service.ts` (IT Admin quyết, không ai xác nhận) — BE sửa chú thích.
2. SM-04: code còn tạo phiên bản từ *Chuyển* (`origin ADJUSTMENT`, `APPROVED` ngay — `version-adjustment-creation.service.ts`), BRD/`QĐ-122b` mô tả *Chuyển* là bản ghi một bước; hình theo code, cần đối chiếu khi đồng bộ BRD.
3. SM-05: BRD nói *đang bàn giao → đã nghỉ việc* sau ngày cuối; code chỉ đổi khi Super Admin ghi — hình theo code.
4. SM-01: bước duyệt chi mất/được người giữ (`AWAITING_SPEND_DECISION` ⇄ `WAITING_CONTROLLED`) cùng cơ chế `t24/t25` nhưng không vẽ cạnh riêng (ghi ở `index.md`); Request nhóm dùng chính các trạng thái này.
5. `Diagrams/index.md` và `tools/build_index.py` (nhóm khác): mục *State Machines — chưa có* cần trỏ tới `State-diagram/index.md`. `build_index.py --check` hiện lỗi `KeyError: 'model'` ở `erd_state` (do ERD, ngoài nhóm G3).

## Tự kiểm 6 điểm luật vẽ (đã mở xem cả 7 PNG bằng Read)
1. Dây rõ: đạt; bộ kiểm hình học 0 vi phạm (chỉ đi trục ngang/dọc, không xuyên khối, không chung đoạn). Còn giao cắt: SM-01 13 (chủ yếu 3 nhánh Request một bước đi vành trên và nhánh `t23`), SM-07 4, còn lại 0 — chỗ kém nhất là SM-01 (hình rất rộng, 2 970 px).
2. Khối không chồng, căn lưới 10 px: đạt (kiểm máy).
3. Chữ ngắn, đúng thuật ngữ, không bị cắt: đạt (đo chữ bằng phông Arial; nhãn dài chia nhiều dòng). SM-01 chữ nhỏ khi in vừa trang vì khổ rộng.
4. Không ký tự lạ: đạt (`grep "&#"` = 0 trong cả 7 `.drawio`; không emoji).
5. Đúng chuẩn UML state machine: đạt — chấm đen đầu, ◉ cuối, nút rẽ nhánh (hình thoi) sau trạng thái đầu khi có nhiều nguồn, khung hợp thành cho chuyển áp nhiều trạng thái, nhãn `sự kiện [điều kiện] / hành động`, `at(...)`, ngoại lệ/chuyển tự thân. Hạn chế: nhãn tiếng Anh, tên trạng thái kèm nghĩa tiếng Việt (theo `QĐ-105d`).
6. Đã xuất PNG và xem ảnh: đạt.

Checker thật: `python -X utf8 -B tools/smgen.py check` (trong `State-diagram`) → `SM-01 … SM-07: 0 problems`.

## Chưa làm / còn mở
- Chưa có `PRESENTATION-GUIDE.md`, PDF hay manifest (không được yêu cầu).
- Chưa đối chiếu từng chuyển với `mainflows.md` theo dòng; đã đối chiếu kết cục của MF-1/MF-4/MF-5 (khớp: không có *bị từ chối* của ngân sách, kết cục khuyến nghị giữ lại/miễn trừ/tự hết hạn/thu hồi/phủ định/thay thế).
- Test chạy nhanh trên code: không chạy (chỉ đọc code).
