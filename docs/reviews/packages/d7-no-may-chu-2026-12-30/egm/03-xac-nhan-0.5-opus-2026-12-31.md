# Xác nhận readiness gói 7C, bản 0.5

- **Người soát:** subagent Opus (`claude-opus-5-6`), 31/12/2026. Cũng là người viết lượt 0.4, nên không phải cái nhìn độc lập với các chữ thay của lượt đó.
- **Tài liệu:** `SPEC.md` 0.5, `PLAN.md` 0.5, đọc lại trọn. **Mã:** `origin/int/d6` `e0a3368d0`, chỉ đọc. Không chạy test.

## Kết luận: CHƯA ĐẠT, còn 1 Required và 8 Nit

Required còn lại sửa bằng cách dán chữ thay dưới đây. Dán xong đúng nguyên văn thì đủ để giao code, không cần thêm lượt soát.

## Required

### X-1 | PLAN Task 1 bước 5, 6: `coveredBeforeCutoffTo` đặt ở `EvidenceSource` thì mất workspace

PLAN ghi _trả cho mỗi cặp (nguồn, workspace)_ nhưng lại cho `EvidenceSource` mang trường này. `EvidenceSource` là một đối tượng cho **cả nguồn**, một giá trị không chứa được nhiều workspace.

- Luật thu hồi lọc theo workspace sau khi đọc, và chỉ lọc `windows`: `sourcesForWorkspace` rồi `vendorWithWindows` (`optimization/usage-rules/workspace/evidence-workspace.policy.ts`). Trường ở cấp nguồn đi qua nguyên vẹn.
- **Ví dụ.** Một nguồn Figma. Workspace A có báo cáo từ một năm trước, workspace B mới có báo cáo 120 ngày. Mai giữ ghế ở B từ 01/2025, chưa từng dùng. Nguồn mang giá trị của A ⟹ ghế của Mai thành `G4`, _không dùng trong 6 tháng_, dù ở B chưa có gì bị xóa. Đây đúng lỗi `VD-N1o` muốn chặn, và `VD-N1o` chỉ có một workspace nên không bắt được.
- Kèm theo: điều kiện `usableOn < usageCutoff(run.today)` là thừa. `coveredBeforeCutoffTo` luôn trước mốc, nên `coveredBeforeCutoffTo >= usableOn` đã kéo theo ghế dùng được trước mốc. Đột biến _bỏ luật ghế có trước mốc_ nếu hiểu là bỏ riêng điều kiện này thì **không test nào đỏ**.

**Chữ thay PLAN bước 5**, thay câu _Trả thêm cho mỗi cặp … mang trường này_:

> Mỗi khoảng còn giữ (`EvidenceWindow`) mang thêm `coveredBeforeCutoffTo: BusinessDate | null`: ngày bao phủ cuối cùng trước mốc của **cặp (nguồn, workspace)** của khoảng đó. Đặt ở khoảng, không đặt ở `EvidenceSource`, để `sourcesForWorkspace` lọc theo ghế thì trường này đi theo. Khoảng của collector: `null`.

**Chữ thay PLAN bước 6**, thay công thức:

> `usage-rules-seat.service.ts` tính: có khoảng trong `verdict.sources` với `coveredBeforeCutoffTo >= usableOn`. Vì ngày này luôn trước mốc nên đã đủ cả hai điều kiện của SPEC.

**Chữ thay SPEC `VD-N1o`, cột _Cho_**, thêm cuối: _; ca thứ hai: cùng nguồn, workspace khác của công ty có báo cáo từ một năm trước_. Cột _Thì_: _Cả hai ca `G3`, `ACTION`, như nay_.

**Chữ thay SPEC `MUT-N1d`:**

> Bỏ hẳn luật (không còn ngày dùng luôn là `G3`); chỉ xét ngày ghế dùng được, không xét có báo cáo trước mốc; lấy báo cáo trước mốc của cả nguồn, không theo workspace | VD-N1i; VD-N1o; VD-N1o

## Nit

| Mã | Chỗ | Vấn đề | Chữ thay |
| --- | --- | --- | --- |
| Y-1 | PLAN Task 7 | `SharedPoolLineAlertService` có 6 phụ thuộc; thêm `SubscriptionPeriodApi`, `LicenseLotApi` là đúng 8. Tiêm thêm `StockIdleTaskRepo` để gọi `openTasks` là 9, đỏ `max-params` | _`openTasks` gọi qua `StockIdleTaskOpeningService.openTasks`, không tiêm repo vào `SharedPoolLineAlertService`_ |
| Y-2 | SPEC `VD-N8b`, `MUT-N8` | Thứ tự _soát trước khi nhắc quá hạn_ không có test nào giữ | `VD-N8b` thêm: _việc đã quá hạn, tới ngày nhắc ⟹ C nhận lời nhắc quá hạn, A không nhận_. `MUT-N8` thêm: _nhắc quá hạn trước khi soát_ ⟹ `VD-N8b` |
| Y-3 | PLAN Task 8, `carryTo` | Đầu vào đòi `organizationId`, nhưng nơi gọi (`SubscriptionPeriodApi`) không có: `RenewalPeriodFacts` không mang trường này | Bỏ `organizationId` khỏi `input`; _`carryTo` tự đọc bằng `organizationReads.getOrganization(tx)` sẵn có trong lớp_. Thêm: _người ghi là IT thì `linkedByAppUserId` là `actor.appUserId`_ |
| Y-4 | SPEC dòng 182–184 | Hai danh sách gạch đầu dòng cách nhau một dòng trống sẽ dính thành một, nên luật chung đọc như thuộc phần _hủy hẳn_ | Chèn giữa hai danh sách: _**Luật chung của báo cáo:**_ |
| Y-5 | PLAN Task 10 bước 2 | _đúng điều kiện ở bảng R1 của SPEC_: điều kiện nay ở đoạn dưới bảng; chưa nhắc cách đếm mới | _đúng đoạn **Thực giảm, phần hủy hẳn** của SPEC; `count` và `unpriced.realised` đếm theo dòng thuê bao_ |
| Y-6 | SPEC bảng VD R1 | Luật đếm theo dòng thuê bao chưa có ví dụ | Thêm `VD-R1k`, chữ ở ghi chú dưới bảng |
| Y-7 | SPEC `VD-N1p` | Chỉ kiểm ngày dùng; giới hạn `coverage_from` của `usage_import_rows` không có test | Cột _Thì_ thêm: _; dòng tệp nhập của báo cáo tháng 9 mất, của báo cáo tháng 10 còn_ |
| Y-8 | PLAN Task 1, dòng **Tệp**; SPEC dòng 22 | Thiếu tệp phải sửa. Tên việc N8 vẫn nói _khi bàn giao_ | Thêm: `usage-evidence.service.ts`, `usage/public/usage-evidence.types.ts`, `usage-overview-query.service.ts`, `confidence.policy.ts`, `organization-read.api.ts`, `organization-change.service.ts`, `announcement.repo.ts`, `FE-HANDOFF.md`. SPEC: _Việc rà kho theo người đang phụ trách_ |

Ghi chú Y-6, chữ để dán: `VD-R1k` | _Thuê bao hủy có hai dòng của hai ứng dụng, mỗi dòng 1.000.000 đ_ | _Đọc_ | _2.000.000 đ, `cancellationCount` 2; mỗi ứng dụng 1.000.000 đ và 1_ | unit.

## 1. Kiểm từng điểm của lượt 0.4

| Điểm | Kết quả ở 0.5 |
| --- | --- |
| Z-1, C-1, R-2 → R-9 | Sửa đúng và đủ |
| I-1 | Đủ; còn Y-1, Y-2 |
| R-1 | SPEC đúng; PLAN đặt sai chỗ: X-1 |
| Nit | Đã sửa cả; phần còn mở chỉ là các dòng Y ở trên |

## 2. Soát phần viết mới

**Task 7, đúng:**

- Đường chạy có thật: `BudgetReviewSweeper` mỗi giờ → `noticeDue` → `warnIdleRatio` → `warnIdleRatioForMonth` → `remindOverdue`. Không bị chặn theo tháng hay quý.
- `eventKey` không trùng: khóa duy nhất là cặp (người nhận, `event_key`) (`notifications.prisma:55`). Chạy lại không báo lại. Việc quay về A thì A vẫn được báo, vì khóa mới khác `stockIdleTaskOpened:<id>` ban đầu. Riêng chuỗi A → C → A → C thì C không được báo lần hai; hiếm, chấp nhận được.
- Hai lượt song song: câu `UPDATE` có điều kiện người cũ và `state = 'OPEN'`. Lượt sau chờ khóa rồi xét lại, khớp 0 dòng, trả `false`, không ghi nhật ký và không báo. Gặp lúc A đang ghi kết quả cũng vậy: việc đã `DONE` thì không đổi.
- Câu chữ `STOCK_IDLE_TASK_OPENED` (_Cần xử lý kho … Ghi kết quả trước <hạn>_) dùng lại được cho người mới. Việc đã quá hạn thì câu nêu một ngày đã qua, nhưng lời nhắc quá hạn gửi kèm nên không gây hiểu sai.
- `getPeriods` và `findLotsByIds` đều trả `responsibleItAdminEmployeeId`, có thể `null`; luật đã có nhánh Super Admin.

**`leaversBy`, đúng:** mỗi người chỉ có một dòng `EMPLOYEE_LEFT` (khóa duy nhất `kind, subject_id`), nên không ra hai ngày cho một người. `effective_on` là ngày làm việc cuối.

**`clearOriginalPrice` từ `updateLineIn`, đúng:** kỳ đã khóa `NO KEY UPDATE` trước dòng nên ghi lại kỳ không đảo thứ tự. Không trigger nào trên `subscriptions` nghe hai cột giá gốc hay `updated_at`. `lockPeriod` cần thêm cột vào cả kiểu dòng và `toPeriodLockRecord`.

**`carryTo` ở facade, đúng:** `SubscriptionPeriodApi` có 2 phụ thuộc, chỉ khai ở `catalog.module.ts` nơi đã có `ContractSubscriptionService`, và là đường duy nhất tới `recordNext`. Còn Y-3.

**Hai đoạn _Thực giảm_, đúng về luật:** thuê bao hủy không có kỳ kế nên không thể đồng thời có số _giảm ghế_; không cộng đôi. Còn Y-4 → Y-6.

## 3. Mâu thuẫn SPEC với PLAN, và MUT

- Không còn câu nào trái nghĩa, trừ X-1.
- Mọi MUT có test bắt được, trừ cách hiểu của `MUT-N1d` ở X-1.
- `VD-N14b` có _Du an moi 3 thang_ nên đột biến thêm lại `moi` cũng bị bắt.

## Phần chưa kiểm được

- Không chạy test, lint, `arch:check` hay gate. Hai lượt song song và thứ tự khóa là đọc tĩnh.
- Nhánh R2 của Bảo và phần B của Neon chưa gộp; số phụ thuộc của các lớp có thể đổi.
