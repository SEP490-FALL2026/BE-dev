# DOCS-DEBT-REPORT — lượt nợ tài liệu sau audit US 25/11 (05/12/2026)

**Skill đã đọc/dùng:** `docs-sync-check` (Docs `.claude/skills/docs-sync-check/SKILL.md` — skill quy trình theo bảng workspace cho *Tài liệu Docs*: trình tự checker, đối chiếu số đếm) · `agent-skills:documentation-and-adrs` (ghi quyết định có lý do và giữ lịch sử khi thêm `QĐ-129m`, sửa chữ sổ) · `superpowers:verification-before-completion` (mọi PASS ở mục 4 lấy từ lần chạy **sau** lần sửa cuối). Rules đã đọc: Docs `AGENTS.md`, `rules/README.md`, `context.md`, `authoring.md`, `synchronization.md`. **Không tạo agent con, fork hay subagent nào.** Không sửa code BE, không sửa `Figma UI-UX/API-Integration`, không commit/push, không đụng 4 tệp `Research-AI/archive/*` đang xóa của Owner.

Đầu vào: `audits/docs-sync-2026-12-04/PHASE8-FINAL-AUDIT.md` §3, `PHASE7A-US-FINISH-REPORT.md` §2/§4, `PHASE7B-DOCS-FINISH-REPORT.md` §5–§6, `OWNER-ANSWERS.md`, `coordinator/2026-12-04b/DECISIONS.md` (mục sau thắng — dùng *D-7* cho `SD-09`), audit gốc `Docs/Reviews/us-audit-2026-11-25/REPORT.md`. Căn cứ: sổ QĐ → BRD → Phạm vi → US → sơ đồ; code BE `dev` @ `858671796` chỉ đọc để mô tả lệch.

Câu hỏi Owner: [`OWNER-QUESTIONS.md`](OWNER-QUESTIONS.md) — **19 câu**.

## 1. Tệp Docs đã sửa (chưa commit — Owner/điều phối commit)

| Nhóm | Tệp | Nội dung |
| --- | --- | --- |
| US nguồn | `BE-UserStory/src/EP-01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 12, 14, 15.md`, `src/99-tail.md` | 85 phát hiện (mục 2); câu *báo cáo của Super Admin* ⟹ *ghi Audit Trail, Super Admin lọc theo hành động* (`QĐ-118b`(2)) ở 22 dòng ngoài *Trạng thái* (EP-03 1, EP-05 17, EP-10 2, EP-12 2); EP-09 *một lô mỗi tuần* ⟹ gửi hằng ngày (`QĐ-131l`, `US-09-05` Trigger, `US-09-09` luồng); `US-09-02` Business value bỏ vế Shadow IT; đầu EP-15 đánh dấu khối cũ là lịch sử; Phụ lục 3 dòng 0.21 ghi lượt này |
| US sinh | `BE-UserStory/epics/EP-*.md`, `user-stories-and-epics.md` | `build_us.py --write` (`src/uc-trace.json` sinh lại, không đổi nội dung) |
| Sổ QĐ | `Decisions/project-decisions.md` | **Thêm `QĐ-129m`** (Owner 05/12 — D-7, đóng `SD-09`); bảng mục 2 dòng `QĐ-129` 13/0/0; ghi chú `QĐ-129`; header; lịch sử mục 7; sửa chữ `QĐ-114u` *ba dòng kho* ⟹ bốn dòng con (L50) |
| BRD | `Requiments/BRD - …md` | `SD-09` ⟹ đã chốt (`QĐ-129m`); `BR-MF1-07` và 2 chỗ khác *nhiều mục một bước của cùng phiếu* ⟹ *nhiều mục của cùng phiếu* (`QĐ-116e`, L51); vai trưởng phòng — cờ audit ⟹ Audit Trail (`QĐ-118b`); §11 số AC 2 095 ⟹ 2 107 |
| Phạm vi | `Requiments/Định nghĩa phạm vi & nghiệp vụ.md` | `SD-09` đã chốt; 2 câu *báo cáo của Super Admin*; số AC phần VII |
| Quy trình | `Requiments/Quy trình và chính sách theo main flow.md` | 3 câu *báo cáo của Super Admin*; *sau chốt tháng 12* ⟹ không còn chốt số tháng (`QĐ-122a`) |
| Sổ tay | `Requiments/mainflows.md` | **Mục 3.15 mới** `BR-308` → `BR-324` (luật `QĐ-119a`→`119d`, `QĐ-120a`→`120p` — đóng L58); §5.1: L48, L50, L51 đã sửa; L52, L53, L54, L55 đã đóng (kiểm tệp hiện hành); L42 ⟹ câu Owner; lịch sử bản |
| Sơ đồ | `Diagrams/specs/MF-5.json` → `main-workflows-activity-diagram/MF-5-…md` | Dòng căn cứ *mọi IT Admin đẩy sớm* ghi rõ vế đã sửa bởi `QĐ-116i` (L48). `flowkit build` — **.drawio/.png không đổi** (bảng căn cứ không vẽ) |
| Sơ đồ | `Diagrams/supporting-business-flows/manifest.json` → `index.md` | `SBF-08` bỏ `US-07-06`, `US-13-03`, `US-13-05`; `SBF-11` bỏ `US-12-11`, `US-12-14` (đều `RETIRED`); `SBF-17` liệt kê lá FDD 1.3, `SBF-18` lá 2.2; `SBF-11` *trigger*/*result* bỏ chốt số tháng, *Bổ sung/Trả lại/Giảm Trần* (`QĐ-122a/b`); số AC 13 Story trong `coverage.stories` |
| Sơ đồ | `Diagrams/functional-decomposition-diagram/function-tree.json` → `functional-decomposition-guide.md` | Lá 1.3 ⟹ `MF-1, SBF-17`; lá 2.2 ⟹ `MF-2, SBF-18`; nhánh 2 thêm `SBF-18`. `build_fdd.py` — **.drawio không đổi** (cột luồng không vẽ) ⟹ không render PNG |
| Use Case | `Diagrams/use-case-diagram/tools/uc_content/A.json`, `B.json` → `use-case-specification.md`, `use-case-traceability.md`, `index.md`, `use-case-function-trace.json` | Rà nội dung đặc tả: 10 câu luật cũ ở UC đang dùng (UC03, UC62 trần giữ quyền; UC11, UC14 báo cáo Super Admin; UC11 `K1` ≤ 9 tháng/`K1` năm; UC20 *Trả lại*, chốt tháng 12; UC21, UC87 *xử lý thay*; UC29 trưởng phòng sở hữu; UC32 chốt tháng 12, chi phí ngoài danh mục) |
| Sinh lại | `Diagrams/index.md`, `Diagrams/open-items.md` | `build_index.py` |

**Không sửa hình nào** (không có .drawio/.png đổi) ⟹ không cần render/mở PNG lượt này. Docx UC (`SaaS-Sentry_Use_Case_Description.docx`) **chưa** sinh lại.

## 2. 85 phát hiện audit US 25/11 (danh sách PHASE8 §3 mục 1)

Ký hiệu: **Sửa** = đã sửa (vị trí = tệp `BE-UserStory/src/…`:dòng tiêu đề Story; ghi chú *sửa 05/12/2026 — audit US 25/11 `EPxx-n`* nằm ở dòng *Trạng thái* và tại AC) · **Đã đúng** = kiểm lại thấy lượt trước đã sửa, chỉ ghi chú · **Bỏ** kèm lý do. Không phát hiện nào trong 85 phải chuyển thành câu Owner; câu mới phát sinh khi sửa ghi ở mục 3.

| Mã | Kết quả | Vị trí · nội dung |
| --- | --- | --- |
| EP01-3 | Sửa | `EP-01.md:291` `US-01-06` AC-9 viết lại theo tra mã lần gọi AI qua Audit Trail (`QĐ-118b`(1), `QĐ-133n`), `TS-8` |
| EP01-4 | Sửa | `EP-01.md:291` `US-01-06` AC-11 mới — lọc nhiều hành động, tiền tố, cờ audit; luồng chính, `TS-9` |
| EP01-5 | Sửa | `EP-01.md:241` `US-01-05` luồng phụ bỏ vế *chỉ còn một IT Admin*, *báo cáo Super Admin* |
| EP01-6 | Sửa | `EP-01.md:498` `US-01-11` AC-18; `EP-01.md:753` `US-01-17` AC-4 — hai ngoại lệ thông báo phòng không có IT (`QĐ-120n`, `QĐ-120o`(2)) |
| EP01-7 | Sửa | `EP-01.md:753` `US-01-17` AC-1, AC-2, Phạm vi quyền, luồng phụ — mã lỗi `DEPARTMENT_IT_SUBSTITUTE.*`, ca phòng ngừng hoạt động |
| EP01-9 | Sửa | `EP-01.md:716` `US-01-16` luồng phụ, AC-5; `EP-01.md:603` `US-01-13` AC-8 — tải nháp bị từ chối kể cả Super Admin (`QĐ-117p`). Kèm: `US-01-16` AC-2, BR bỏ câu *FE in PDF, BE không trả PDF* (lệch `QĐ-129l`) |
| EP01-10 | Sửa | `EP-01.md:680` `US-01-15` Phạm vi hiện thực = Hoãn; AC-6, `TS-4` ví dụ làm thay theo chỉ định |
| EP01-11 | Sửa | `EP-01.md:107` `US-01-03` (`QĐ-106d` thay `QĐ-103t`(7)); `EP-01.md:333` `US-01-07` (`QĐ-104a` thay `QĐ-103s`) |
| EP02-1 | Sửa | `EP-02.md:150` `US-02-04` checklist **sáu** bước; AC-9 mới bước 6 nhập hiện trạng máy + `BM-06` (`QĐ-116n`) |
| EP02-2 | Sửa | `EP-02.md:150` `US-02-04` luồng/BR; `EP-02.md:46` `US-02-02` (luồng, BR (b), đóng `OQ-A-41`, `OQ-A-42`); `EP-02.md:190` `US-02-05` (dữ liệu, luồng, BR) — import hồ sơ nghỉ việc lịch sử **hoãn** (`QĐ-118c`(3)). `US-02-01` kiểm không có câu này |
| EP02-3 | Sửa | `EP-02.md:190` `US-02-05` AC-17, `TS-9` bỏ `L1` |
| EP02-4 | Sửa | `EP-02.md:150` `US-02-04` AC-9 (409 `DEVICE.HOLDER_UNPLACED`, `EMPLOYEE.NOT_STARTED`); thêm ở `EP-09.md:7` `US-09-01` AC-17 |
| EP02-5 | Sửa | `EP-02.md:190` `US-02-05` truy vết `QĐ-110m` thay `QĐ-89c` |
| EP03-7 | Sửa | `EP-03.md:235` `US-03-06` AC-19, luồng phụ — ba nhóm chặn ngừng phòng, `DEPARTMENT.IN_USE` (`QĐ-120m`) |
| EP03-8 | Sửa | `EP-03.md:112` `US-03-04` AC-30 thêm ca `EMPLOYEE.NOT_STARTED` (`QĐ-120j`) |
| EP03-12 | Đã đúng | `US-03-04` luồng phụ đã khớp AC-29 từ lượt 23/11 (`QĐ-118h`); ghi chú ở *Trạng thái* |
| EP03-13 | Sửa | `EP-03.md:381` `US-03-11` AC-4 bỏ *giữ gỡ gói mất dữ liệu* (`QĐ-110g`) |
| EP03-14 | Sửa | `EP-03.md:235` `US-03-06` AC-15 theo chỉ định làm thay (`QĐ-118e`) |
| EP03-16 | Sửa | `EP-03.md:235` `US-03-06` AC-29 thêm case B và kiểm lại *bị chặn* (`QĐ-116c`) |
| EP03-17 | Sửa | `EP-03.md:340` `US-03-10` AC-6 — chặn ngay lúc ghi (`QĐ-110b`) |
| EP03-19 | Sửa | `US-03-04` AC-28 ghi `QĐ-115c`; `US-03-06`, `US-03-14` truy vết ghi `QĐ-62d`, `QĐ-83c` là lịch sử; phần còn lại đã sửa ở lượt 7A |
| EP03-20 | Sửa | `EP-03.md:316` `US-03-07`, `EP-03.md:424` `US-03-12` (RETIRED) — mô tả `US-03-13` theo ân hạn, không trần +10 (`QĐ-110p`) |
| EP03-21 | Sửa | `US-03-06` AC-29 là AC duy nhất; `EP-03.md:485` `US-03-14` AC-9 dẫn về |
| EP04-2 | Sửa | `EP-04.md:665` `US-04-16` AC-1; `EP-11.md:163` `US-11-08` AC-28 — dòng kỳ sau mở bằng `RENEWAL`, dòng cũ đóng ở ngày kết thúc kỳ (`QĐ-120c`) |
| EP04-3 | Sửa | `EP-04.md:464` `US-04-12` User Story, Dữ liệu, Preconditions, luồng, Postconditions, BR, bảng trạng thái khóa, `TS-4/6/8`, đóng `OQ-B-13` theo `QĐ-115s` |
| EP04-4 | Sửa | `EP-04.md:59` `US-04-02` hàng `K4` bảng K1–K5 (bỏ khóa kèm máy/*ngừng dùng*); phần workspace đã đúng `QĐ-115c`/`QĐ-116ag` từ trước; `US-04-03` `TS-9`, `US-04-14` AC-13/14 kiểm đã đúng |
| EP04-5 | Sửa | `EP-04.md:580` `US-04-14` AC-14; `EP-04.md:630` `US-04-15` luồng phụ — người nhận IT phụ trách workspace, một thông báo mỗi (workspace, admin), không làm thay tạm (`QĐ-120i`, `QĐ-118f`) |
| EP04-6 | Sửa | `US-04-15` Phạm vi quyền + AC-5 (`WORKSPACE.NOT_RESPONSIBLE`); `US-04-16` Phạm vi quyền + AC-5 (`SUBSCRIPTION_LINE.NOT_RESPONSIBLE`); `US-04-12` Phạm vi quyền + AC-11, `EP-04.md:524` `US-04-13` AC-16 (`LICENSE_LOT.NOT_RESPONSIBLE`) |
| EP04-7 | Sửa | `US-04-16` AC-8 mới — ghi tay sổ không trước ngày 1 tháng hiện tại (`QĐ-120g`), `TS-8` |
| EP04-8 | Sửa | `US-04-14` AC-18 thêm nhãn *Bị khóa tới* sau hạn chót (`QĐ-120d`) |
| EP04-14 | Sửa | `US-04-12` AC-12 — sức chứa 50, cấp được 48 (`QĐ-116v`) |
| EP04-15 | Sửa | `EP-04.md:120` `US-04-03` AC-5 — `SUBSCRIPTION.VERSION_REQUIRED`, 409 `SUBSCRIPTION.STALE` |
| EP04-16 | Sửa | `US-04-14` AC-20 mới — đọc số seat của thuê bao (route `subscriptionSeatUsage`) |
| EP04-18 | Đã đúng | `US-04-01` AC-13 đã dẫn `US-04-12` |
| EP04-19 | Đã đúng | `US-04-16` đã ghi quyền theo vai `QĐ-121b` *(sau demo)* |
| EP04-20 | Sửa | `EP-04.md:703` `US-04-17` Out of scope thêm API key (`QĐ-115z`) |
| EP04-21 | Sửa | `EP-04.md:364` `US-04-08` (RETIRED) ghi chú bỏ *phòng sở hữu thuê bao* |
| EP06-1 | Sửa | `EP-06.md:664` `US-06-18` AC-1; `EP-06.md:218` `US-06-09` AC-16 — tách `K2` tự giải phóng / `K1`,`K4` chờ khớp (`QĐ-116ac`, `QĐ-124f`) |
| EP06-3 | Sửa | `EP-06.md:142` `US-06-06` truy vết `QĐ-50c` là lịch sử (`QĐ-77g` đã sửa ở 7A) |
| EP06-5 | Sửa | `US-06-09` AC-19, luồng phụ; `EP-06.md:746` `US-06-20` luồng phụ — *Chuyển* cả cam kết, Cost Center mới có ngân sách ngay (`QĐ-116ai`, `QĐ-122b`; nợ code `QĐ-124h`) |
| EP06-6 | Sửa | `US-06-09` AC-5, Data/audit bỏ chữ *dòng* của phiên bản |
| EP06-7 | Sửa | `EP-06.md:519` `US-06-15` AC-15 — 422 `BUDGET_CYCLE.RESERVE_OVER_CEILING` |
| EP06-8 | Sửa | `US-06-18` AC-12 — một thông báo gộp mỗi người, nhắc tiếp sau 01/01 (theo code `next-year-reminder.service.ts`, khớp `QĐ-111am`) |
| EP06-10 | Sửa | `US-06-06` AC-19, `TS-18` — fixture `R31` 300.000 đ |
| EP06-11 | Sửa | `US-06-06` Trigger thêm chốt lại khi cấp xong (`QĐ-116ah`, `QĐ-117h`) |
| EP07-9 | Sửa | `EP-07.md:208` `US-07-05` Dữ liệu + AC-28 mới hạn thu hồi thường (`QĐ-121e`, `QĐ-131f`); kèm bỏ *ngừng dùng* ở cách xử lý khóa |
| EP07-11 | Sửa | `EP-07.md:460` `US-07-13` AC-9 ghi phòng IT/người nhận + nhánh từ chối (`QĐ-118d`) |
| EP08-1 | Sửa | `EP-08.md:5` `US-08-01` Dữ liệu + AC-11 mới — `POSITIVE_ONLY`/`POSITIVE_AND_NEGATIVE`, `LOOSE` (`QĐ-119b`, `QĐ-131a`) |
| EP08-2 | Sửa | `EP-08.md:46` `US-08-02` AC-9 mới — ô ngày trống, *Never*, cổng định danh (`QĐ-119d`, `QĐ-130f`); `EP-10.md:90` `US-10-03` AC-2 dẫn |
| EP08-3 | Sửa | `EP-08.md:120` `US-08-04` Phạm vi quyền, AC-9 — phòng chưa có IT: mọi IT đọc usage |
| EP08-5 | Sửa | `US-08-01` AC-1, `TS-1` — CSV Jira tầng A (`QĐ-119a`) |
| EP09-2 | Sửa | `EP-09.md:7` `US-09-01` AC-1/2/5/10/13; `EP-09.md:92` `US-09-03` Preconditions, luồng, bảng (dòng 7 mới), AC-9, AC-12; `EP-09.md:288` `US-09-07` Dữ liệu — cờ *có cài collector* (`QĐ-116m`) |
| EP09-3 | Sửa | `US-09-01` User Story, Trigger, Preconditions, Phạm vi quyền, luồng — nhập kho → giao (`QĐ-115v`, `QĐ-118i`) |
| EP09-4 | Sửa | `US-09-01` AC-17 mới; `EP-09.md:407` `US-09-10` AC-1 |
| EP09-5 | Sửa | `EP-09.md:146` `US-09-04` Phạm vi quyền, AC-2, AC-5, AC-7 (`DEVICE_STOP_REQUEST.NOT_IN_CHARGE`) |
| EP09-8 | Sửa | `EP-09.md:324` `US-09-08` AC-8 — nhiều việc thu máy, mỗi lúc một việc mở (`QĐ-120l`) |
| EP09-9 | Sửa | Đầu EP-09; `EP-09.md:189` `US-09-05` Phạm vi hiện thực, Preconditions, AC-1, AC-10; `EP-09.md:365` `US-09-09` Phạm vi hiện thực |
| EP09-10 | Sửa | `US-09-01` AC-10 — *không gỡ được — máy hỏng/mất* (`QĐ-116x`), `TS-15` |
| EP09-11 | Sửa | `US-09-01` Out of scope; `US-09-08` Phạm vi quyền, Out of scope |
| EP09-12 | Sửa | `US-09-09` *Open questions* — phần Tool chưa thành luật (TOOL-W8) |
| EP10-1 | Sửa | `EP-10.md:3` `US-10-01` AC-11 mới — lô `K4` qua cổng 1, *tiềm năng* 0 (`QĐ-117o`, `QĐ-117f`) |
| EP10-2 | Sửa | `EP-10.md:271` `US-10-07` Persona, Phạm vi quyền, AC-3 (`GHOST_SEAT.NOT_IN_CHARGE`); `EP-10.md:218` `US-10-06` AC-10 |
| EP10-3 | Sửa | `US-10-01` AC-2, Postconditions; `US-10-03` AC-2, Postconditions — người nhận theo `QĐ-118g` |
| EP10-4 | Sửa | `US-10-07` AC-17, BR, `TS-11` — *thực* theo từng dòng, khi Finance xác nhận hóa đơn kỳ mới, hoãn khi `SBF-11a`, giảm giữa kỳ không *thực* (`QĐ-117g`, `QĐ-120e`(3)) |
| EP11-1 | Sửa | `US-11-08` AC-19, luồng phụ, `TS-14`; `EP-11.md:79` `US-11-04` AC-7 — sau hạn chót không ghi giảm (`QĐ-120d`) |
| EP11-2 | Sửa | `EP-11.md:20` `US-11-03` AC-1 (dòng cũ đóng ở ngày kết thúc kỳ) + AC-25 mới (cấp sau khi đã ghi kết quả ⟹ dòng kỳ sau — `QĐ-120c`) |
| EP11-3 | Sửa | `US-11-03` luồng chính (kỳ mới ghi khi IT ghi kết quả — `QĐ-106i`(3)); câu đóng `OQ-103E11-10` theo `QĐ-114k` |
| EP11-4 | Sửa | `US-11-03` AC-21 thêm gói 12 tháng trả theo tháng (`QĐ-120e`(3)) |
| EP11-6 | Sửa | `US-11-04` AC-21 gộp vào AC-1 (AC-21 thành *(bỏ)*), `TS-16` |
| EP12-1 | Sửa | `EP-12.md:727` `US-12-16` AC-9, luồng phụ, BR — lệch quá ngưỡng/số lượng mở `SBF-11a`, số kỳ vọng theo sổ tại ngày thanh toán (`QĐ-117l`, `QĐ-120b`, `QĐ-129i`(1)) |
| EP12-3 | Sửa | `EP-12.md:918` `US-12-20` AC-11 mới (`QĐ-120a`) — chỗ đặt hỏi Owner (Q6) |
| EP12-4 | Sửa | `US-12-20` User Story, Dữ liệu, Preconditions, luồng, luồng phụ, Postconditions, BR — bốn dòng con, seat-ngày |
| EP12-8 | Sửa | `EP-12.md:960` `US-12-21` AC-14 mới (`QĐ-116af`, `QĐ-120e`(4), `QĐ-124a`) |
| EP12-9 | Sửa | `US-12-21` AC-15 mới (`QĐ-116ac`, `QĐ-120e`(1), `QĐ-124f`); `US-12-14` `RETIRED` nên không sửa |
| EP12-13 | Sửa | `EP-12.md:507` `US-12-15` Business rules phần Finance/Người duyệt chi theo `QĐ-114u`; AC-5 bốn dòng con. Chữ *trang tổng quan* của AC-10/28/37 chờ Q17 |
| EP12-14 | Sửa | `US-12-15` BR, AC-34, AC-38; `EP-12.md:783` `US-12-17` Phạm vi quyền, AC-9 — lọc Audit Trail |
| EP12-15 | Sửa | `US-12-15` dòng 36, AC-21 — IT phụ trách workspace (`QĐ-120i`) |
| EP12-16 | Sửa | `US-12-16` AC-10 — mốc ngày hiệu lực `TOP_UP`, ba nhánh, tham số, chỉ IT phụ trách thuê bao (`QĐ-117m`, `QĐ-129g`) |
| EP12-20 | Sửa | `EP-12.md:353` `US-12-09` User Story, luồng, AC-9 — cam kết theo giá gốc chưa thuế (`QĐ-97d`, `QĐ-128b`) |
| EP12-24 | Đã đúng (+1 ghi chú) | 6 OQ đã đóng từ trước; `OQ-E-08` ghi thêm cách so sửa bởi `QĐ-117g` |
| EP12-26 | Sửa | `EP-12.md:283` `US-12-07` Dữ liệu — tử/mẫu số `KPI-5` |
| EP14-2 | Sửa | `EP-14.md:40` `US-14-02` AC-7, luồng phụ; `EP-14.md:196` `US-14-06` AC-11 — cờ ghi Audit Trail |
| EP14-3 | Sửa | `EP-14.md:239` `US-14-07` Out of scope bỏ vế mobile |
| EP14-4 | Sửa | `US-14-06` Phạm vi quyền, luồng phụ, AC-2, AC-3, AC-5, `TS-5`; `US-14-02` Phạm vi quyền — mọi phiếu cho Super Admin (`QĐ-121c`) |
| EP14-5 | Sửa | `US-14-06` luồng phụ, AC-1, `TS-1` — không đòi căn cứ trừ ngày vào đã qua (`QĐ-93f`) |

**Tổng:** 85/85 xử lý — **81 sửa** (EP04-4 một phần đã đúng từ trước, phần còn lại sửa), **4 đã đúng** (EP03-12, EP04-18, EP04-19, EP12-24 — EP12-24 thêm một ghi chú), **0 chuyển câu hỏi**, 0 bỏ. AC mới: 13 (`US-01-06` AC-11, `US-02-04` AC-9, `US-04-14` AC-20, `US-04-16` AC-8, `US-07-05` AC-28, `US-08-01` AC-11, `US-08-02` AC-9, `US-09-01` AC-17, `US-10-01` AC-11, `US-11-03` AC-25, `US-12-20` AC-11, `US-12-21` AC-14, AC-15); 1 AC gộp (`US-11-04` AC-21). AC đang dùng **2 095 → 2 107**; Story 205/163 không đổi.

## 3. PHASE8 §3 mục 2–8 và việc thêm

| Mục | Kết quả |
| --- | --- |
| 2. 10 câu 7A | Chuyển `OWNER-QUESTIONS.md` Q4 → Q13 |
| 3. 7B §5 (1)–(4) | Q1 → Q3 (BRD 5.12.3 ↔ code SM-02/04/05, đọc code thật), Q14 → Q16 |
| 4. `SD-09` | **Không hỏi** — ghi sổ `QĐ-129m` (Owner 05/12, D-7); BRD 10.4 và Phạm vi 2.5 *đã chốt, đang code* |
| 5. SM-07 nghỉ dài | Không làm (chờ TV-C merge) — giữ nguyên F15 |
| 6. Đọc toàn văn EP-08, 09, 10, 13, 15; rà `use-case-specification.md` | EP-08/09/10: đọc các Story có phát hiện + quét 30 mẫu luật cũ trên toàn văn — sửa thêm EP-09 *một lô mỗi tuần* (2 chỗ), `US-09-02` Shadow IT. EP-13: đầu Epic đã ghi khối cũ là lịch sử, `US-13-08` đúng. EP-15: đầu Epic đánh dấu khối 11/10 là lịch sử. UC: đặc tả sinh từ `uc_content/*.json` — quét 19 mẫu, sửa 10 câu ở UC đang dùng (mục 1); hit còn lại thuộc UC `RETIRED`/`MERGED` (UC30, UC43, UC55, UC63, UC68, UC70, UC74, UC78, UC79, UC89) |
| 7. `mainflows.md` §5.1 | L48, L50, L51 sửa; L52–L55 đóng; L58 đóng bằng mục 3.15; L42 ⟹ Q18 |
| 8. Manifest SBF | Bỏ 5 mã `RETIRED` (SBF-08, SBF-11); `SBF-17` ⟵ lá 1.3, `SBF-18` ⟵ lá 2.2 (đúng: *Execute Provisioning/Revocation Tasks*) |
| Thêm — đọc BRD/`mainflows` | Quét 40 mẫu luật cũ trên BRD, `mainflows`, Quy trình, Phạm vi, đọc ngữ cảnh mọi chỗ trúng (134): sửa 9 câu (mục 1); còn lại là bảng *đã bỏ*/lịch sử/ngoài phạm vi. **Chưa** đọc từng dòng toàn bộ BRD §3–5.6 và `mainflows` (≈ 5 000 dòng) |

**Phát hiện thêm trong lượt** (đã sửa): `US-01-16` AC-2 còn *BE không trả PDF* (trái `QĐ-129l`); `US-04-14` luồng phụ *khóa ngừng dùng*; `US-07-05` cách xử lý khóa *ngừng dùng*; `SBF-11` manifest còn chốt số tháng/Bổ sung/Trả lại; 22 câu *báo cáo của Super Admin* trong US; sổ `QĐ-114u` *ba dòng kho*.

## 4. Output checker cuối (chạy sau lần sửa cuối, gốc `Docs`)

| # | Lệnh | Kết quả |
| --- | --- | --- |
| 1 | `Diagrams: flowkit.py check "specs/*.json"` | `summary: 31 ok / 0 fail` |
| 2 | `Diagrams: build_index.py --check` | `ok index.md` · `ok supporting-business-flows/index.md` · `ok open-items.md`; trong tệp: *Kiểm phủ: **đạt*** (lần đầu sau sửa: 13 lỗi số AC ⟹ đồng bộ `coverage.stories` ⟹ đạt) |
| 3 | `Diagrams/tools/check_links.py` | `ok links checked=594 anchors checked=117 broken=0` |
| 4 | `BE-UserStory/tools/check_links.py` cho 40 `.md` đổi | `checked 5855 relative links, 12 broken` — cả 12 ở mảnh nguồn `src/EP-04` 6, `EP-05` 1, `EP-07` 1, `EP-09` 1, `EP-15` 3: **đúng nợ cũ** PHASE8 (link viết theo vị trí tệp sinh); không link hỏng mới |
| 5 | ERD `build-conceptual-md.py --check`, `generate-logical-erd.py --check` | `khớp nguồn` · `khớp nguồn` |
| 6 | `check-erd-consistency.py` | `Conceptual ERD: 24 thực thể, 40 quan hệ — PASS` |
| 7 | `check-logical-erd.py` | `35 bảng, 57 quan hệ, 57 connector, 18 giao điểm … — PASS` |
| 8 | `check-logical-erd-prisma.py` | `PASS` |
| 9 | `test_check_erd_consistency.py`, `test_check_logical_erd.py` | `PASS` · `PASS` |
| 10 | `build_us.py --check` | `parity: OK` — `stories 205, live 163, acs 2107` |
| 11 | `us_tools.py check-refs BE-UserStory/epics/*.md` | `checked 1294 node refs (908 active MF/SBF/CTX, 386 legacy WF/UF), 0 problems` |
| 12 | `uc_build.py --check` + `uc_check.py` | `uc_build parity: OK` · `checks: 123 failed: 0` |
| 13 | `build_fdd.py --check` | `ok FDD features=7 functions=26 size=1876x732` |
| 14 | `build_context_diagram.py --check` | `ok CTX entities=10 flows=51 size=2480x1588` |
| 15 | `State-diagram/tools/smgen.py check` | SM-01 24 nút/40 cạnh/9 giao điểm/0 lỗi; SM-02 → SM-07 0 giao điểm, 0 lỗi |
| 16 | `node ../Code/BE-…/scripts/check-rules.mjs --workspace` | `BE: 567 files, 4248 links, 0 errors` |

Số đếm: sổ QĐ tới `QĐ-135n` + `QĐ-129m` (dòng `QĐ-129` 13/0/0) · US 0.21: 205/163/**2 107** AC (BRD §11, Phạm vi phần VII, US Phụ lục 3 đã cập nhật; `Diagrams/index.md` sinh lại) · 21 SBF · FDD 7/26 · Conceptual 24/40 · Logical 35/57 · Context 10/51 · UC 9 actor/56 UC.

## 5. Việc còn lại

1. Owner trả lời 19 câu (`OWNER-QUESTIONS.md`); sau đó sửa theo câu trả lời (Q17 sẽ đổi chữ 3 AC `US-12-15` và `QĐ-121j`/`QĐ-97d`; Q12 sửa sổ `QĐ-118i`; Q1–Q3 sửa BRD 5.12.3).
2. Commit Docs (chưa commit — 46 tệp; **không** add `Research-AI/archive/*`). Nên review nhanh `git diff BE-UserStory/src` (85 phát hiện + 13 AC mới).
3. Đọc từng dòng BRD §3–5.6, `mainflows.md`, Quy trình (lượt này vẫn là quét 40 mẫu + đọc ngữ cảnh chỗ trúng).
4. Docx UC (`SaaS-Sentry_Use_Case_Description.docx`) chưa sinh lại sau khi đổi nội dung UC.
5. SM-07 nhánh nghỉ dài (F15) khi TV-C merge; mô tả API để sau (không đụng `API-Integration`).
6. Lệch code ghi nhận (không sửa code): `QĐ-124h` đổi Cost Center còn cam kết bị chặn; tham số hạn thu hồi thường `REVOCATION_DUE_WORKING_DAYS` chưa có trong code (*sau demo*); `QĐ-129m` chưa có trên `dev`; ngưỡng 10 % là hằng số (Q16.3); không có job xóa tệp phiếu SaaS 90 ngày (Q14).


## 6. Lượt 05/12 sau Owner

**Skill:** `docs-sync-check` (checker + đối chiếu số đếm), `superpowers:verification-before-completion` (checker chạy sau lần sửa cuối). Không agent con, không commit/push, không đụng `Research-AI/archive/*`, không sửa code BE. Đường dẫn tính từ `Docs`; số dòng là dòng sau sửa. Nguồn: `OWNER-ANSWERS-2026-12-05.md`, `REVIEW-DOCS-DEBT-opus.md`.

Cách ghi sổ: mỗi quyết định Owner 05/12 là mục con mới nối chữ cuối của nhóm gần nhất (tiền lệ `QĐ-129m`): `QĐ-121k`–`QĐ-121n`, `QĐ-129n`, `QĐ-131m`, `QĐ-131n`; hai câu *sửa sổ theo code* (Q12, Q16.3) sửa tại chỗ `QĐ-118i`, `QĐ-115an` kèm ghi chú. Nợ mới `SD-20` → `SD-25` (BRD 10.4, Phạm vi 2.5). Không nâng số bản BRD/Phạm vi: thêm dòng lịch sử *4.20 (cập nhật)* / *2.16 (cập nhật)* 05/12.

| Câu | File:dòng đã sửa |
| --- | --- |
| Q17 | `Decisions/project-decisions.md:936` (`QĐ-121k`), `:935` (121j), `:670` (97d), `:923` (114u); `BE-UserStory/src/EP-12.md` AC-6 `:686`, AC-10 `:690`, AC-28 `:708`, AC-37 `:717` + Business rules `:524`, `:526`; BRD `SD-20` `:2252` |
| Q1 | sổ `:599` (`QĐ-121l`); BRD 5.12.3 `ProvisioningTask` `:1548` |
| Q2 | sổ `:599`; BRD `OffboardingCase` `:1551`; nợ `SD-21` |
| Q12 | sổ `:245` (`QĐ-118i`); BRD `FR-4.18` `:944` |
| Q5 | sổ `:795` (`QĐ-121m`); `EP-03.md` AC-3 `:216` (viết lại, giữ mã AC; không dùng `(bỏ)` để khỏi lệch số AC 2 107), alt flows `:201`, TS-2 `:209`; `Diagrams/specs/SBF-03.json` + `supporting-business-flows/manifest.json` + `SBF-03-*.md` (bỏ *mục nợ*); nợ `SD-22` (code còn `DEBT_AFTER_DAYS = 7` ở `expiry.policy.ts:6`) |
| Q8 | sổ `:563` (`QĐ-129n`); `EP-06.md` AC-11 `:180`; nợ `SD-25` |
| Q16.1 | sổ `:801` (`QĐ-131m`), con trỏ ở `QĐ-131d`; nợ `SD-24` (chưa xác nhận được code đóng ngay) |
| Q16.3 | sổ `:239` (`QĐ-115an`: hằng số) |
| Q18 | sổ `:1030` (`QĐ-121n`); BRD `FR-10.5` `:1478` + bảng thời hạn; `EP-14.md` AC-3 `:226` và `:211`; `mainflows.md` (`:2015`, `:2543`, L42 `:2571` đóng); `Diagrams/specs/SBF-10.json` → `SBF-10-*.md`, `open-items.md` |
| Q10 | sổ `:805` (`QĐ-131n`); `EP-08.md:201` (chỉ dòng Trạng thái → `DEFERRED`); `uc_content/B.json` (2 ghi chú) |
| Q15 | `ERD/ProvisioningTask.md:1` (nhãn *LỊCH SỬ — KHÔNG HIỆN HÀNH*) |
| I-1 (rút Q3) | `Diagrams/State-diagram/tools/sm_docs.py:187` → `State-diagram/index.md:259` (ghi chú `b03`); PNG không đổi |
| Q4 | `EP-01.md:768` (luồng phụ: chỉ định không tự kết thúc, cờ không dùng được) |
| Q6 | `EP-12.md:956` (bỏ chữ *chờ Owner*) |
| Q7 | `EP-04.md:658` (AC-2: bắt ≥ 2 khi lưu) |
| Q9 | `EP-06.md:742` (AC-7: `BASELINE_NO_PROPOSAL` khi đã có trưởng phòng) |
| Q11 | `EP-09.md:434` (AC-1: bật một chiều) |
| Q13 | `EP-12.md:894` (con trỏ `QĐ-115k`, `QĐ-116aq`) |
| Q14 | nợ `SD-23` (BRD 10.4) |
| Q16.2 | sổ `:933` (`QĐ-121f`: bỏ *chờ code xác nhận*) |
| Q19 | `EP-09.md:34` (`US-09-01` AC-1), `:141` (`US-09-03` AC-12) |
| M-3 | BRD `:17` và Phạm vi `:19` — dòng lịch sử 05/12 |
| M-5 | `EP-07.md:286` (`US-07-05` AC-28: bỏ *mỗi ngày làm việc một lần* cho ba nguồn; nhịp này chỉ của ghost seat, `QĐ-131f`; sổ không có nhịp riêng) |
| M-6 | `uc_content/A.json:485` và `EP-01.md:158` (bỏ *GH-3 = 10*); `uc_model.py:788` là dòng lịch sử, giữ |

**Checker (chạy sau lần sửa cuối):** flowkit `31 ok / 0 fail`; `build_index.py --check` ok; link Diagrams `broken=0`; link US (tệp đổi) `48 broken` = nợ cũ y số review (`99-tail` 36, `EP-04` 6, `EP-15` 3, `EP-05/07/09` 1); ERD 4 checker + 2 test PASS; `build_us --check` parity OK, 2 107 AC; `check-refs` 1308 ref, 0 vấn đề; `uc_build --check` OK + `uc_check` 123/0; FDD ok; Context ok; SM 7 sơ đồ 0 lỗi; `check-rules.mjs --workspace` 0 lỗi.

**Chưa chắc:** (1) `SD-24` — chưa xác minh code `feat/tv-all` có đóng ngay khuyến nghị tạm dừng khi ghi nghỉ việc; (2) `SD-22` dựa trên `dev`, chưa xem nhánh khác; (3) docx UC chưa sinh lại; (4) US-07-03 (`EP-07.md:124-139`) còn gọi *chờ chấp nhận* như trạng thái — chỉ BRD được sửa theo lời Owner; (5) bảng `EP-12` phụ lục thông báo còn nhiều chữ *trang tổng quan* của Người duyệt chi chưa gắn *(sau demo)* (đã gắn ở AC và Business rules).
