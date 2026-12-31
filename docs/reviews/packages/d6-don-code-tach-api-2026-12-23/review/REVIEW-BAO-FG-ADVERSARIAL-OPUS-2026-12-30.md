# Báo cáo review đối kháng: G1, G2, L98, F1, F2, F3 (SHA cuối 8a47609b4)

Skill đã đọc: `code-review-and-quality`, `doubt-driven-development` (tự phản biện, không spawn agent, không chạy chéo model).

## 1. Kết luận từng lát

| Lát | Kết luận | Lý do |
| --- | --- | --- |
| G1 `0a84e09c8` | **Đạt** | Đúng SPEC G1 → G4. Lỗi R1 dưới đây lộ ra từ G3 nhưng nằm ở mã F2. |
| G2 `846279610` | **Chưa đạt** | C1: hủy quyền gốc khi mang sang kỳ mới làm Request mất hẳn cam kết năm sau, không báo gì. |
| L98 `fa267af21` | **Đạt** | Chỉ sửa seed và module facade, không đổi luật tiền. Tôi chỉ đọc diff, không chạy test riêng. |
| F1 `d1d0a8f73` | **Đạt sau khi sửa R3** | F1, F2, F3, F5, F12 đúng. F7 thiếu tháng khi đã ghi gia hạn sớm. |
| F2 `d9af95476` | **Chưa đạt** | Công thức F14 ra đúng số. Còn R1 (F9), R2 (xem trước tiền trả), R4 (18 VD không có test mang tên, năm đột biến sống). |
| F3 `5d5859464` | **Đạt** | F4, F6, F8, F10 và migration đúng. |

## 2. Bảng lỗi

### C1 — Critical. Gia hạn ghi trễ làm Request mất toàn bộ cam kết năm sau (G2 × lượt 01/01)

- **Kịch bản:** Lan có Request `K2` 3 tháng, 310.000 đ/tháng, duyệt 11/2026 (`T = 3`, năm sau lưu 1 tháng).
  - Quyền tạo và cấp xong cùng ngày 10/12, ngày cuối 09/03/2027. Kỳ mới từ 01/12, IT ghi gia hạn ngày 15/12.
  - Ngày sang kỳ bằng `valid_from`, nên quyền cũ bị hủy và quyền mới mở từ 10/12.
  - Lượt 01/01 phải tạo cam kết 2027 là 620.000 đ. Thực tế **không tạo gì**: `created: 0, skipped: 0`, không có audit bỏ qua. Lượt này đánh dấu xong nên không chạy lại.
- **Nguyên nhân:**
  - `licensing/assignment/assignment-carry.repo.ts:47` đặt `cancelled_at` cho quyền gốc.
  - `licensing/provisioning/open-grants/open-grant-task.repo.ts:207` chỉ nhận gốc chuỗi có `cancelled_at IS NULL`, nên cả chuỗi biến mất.
  - `licensing/seat-history/assignment-request-term.repo.ts:20` lọc y như vậy, nên F14 coi quyền này là chưa cấp.
- **Ảnh hưởng thêm (đọc mã):**
  - Danh sách chuyển năm, sàn phiên bản và BM-12 dùng chung `judgeBatch`, nên cũng thiếu khoản này.
  - Màn chi phí và số năm sau của seat đang chạy đọc ngày cấp rỗng.
- **Trái:** SPEC-G §2 ("quyền mới giữ `predecessor_id` … để tra tiền và lịch sử vẫn thấy") và F14 ("áp cho mọi seat thuộc phạm vi").
- **Chứng minh:** test integration tạm trên Postgres, dùng fixture của VD-G7b qua API gia hạn thật.
  - Ca đối chứng `valid_from` 25/11 (quyền gốc không bị hủy) ra đúng 620.000 đ.
  - Ca `valid_from` 10/12 ra mảng rỗng.
- **Sửa trọn:** cho gốc chuỗi đã hủy vẫn được đi tiếp khi có quyền `RENEWAL_CARRY` còn sống nối đúng ngày.
  - Áp cho cả hai câu đọc trên.
  - Lấy ngày cấp từ quyền gốc và ngày cuối từ quyền đang chạy, vì `carry` không chép `granted_on`.
  - Thêm VD chạy lượt 01/01 sau VD-G7b.
  - Rà các câu còn lại trong `open-grant-task.repo.ts` (dòng 257, 334, 339, 400). Chúng phục vụ `K1` năm, tôi chưa thấy ca chạm tới.
- **Thời điểm:** cần sửa trước lượt 01/01/2027 trên máy chủ, vì lượt đó chỉ chạy một lần.

### R1 — Required. Trả bù đầu năm sai ngày khi thu hồi quyền đã mang sang kỳ chưa bắt đầu (F9 × G3)

- **Kịch bản:** Lan giữ Figma 100.000 đ/tháng, Request 12 tháng duyệt 15/12/2026. Kỳ hiện tại hết 31/01, kỳ từ 01/02 đã ghi sớm. IT hoàn tất thu hồi ngày 02/01.
  - Hoàn tất **sau** lượt quét: còn giữ 3.226 đ (đúng).
  - Hoàn tất **trước** khi lượt quét xong: còn giữ **100.000 đ**.
- **Nguyên nhân:** `licensing/provisioning/open-grants/ordinary-completed-tasks.repo.ts:59` lấy `endedOn` từ `valid_until` của quyền trên tác vụ. Với dạng `CARRIED`, đó là quyền đã hủy, mang ngày 01/02 thay vì 02/01.
- **Trái:** SPEC-F F9 ("số còn giữ cuối cùng không phụ thuộc thứ tự … với **đúng dữ kiện gốc**").
- **Mức thiệt hại:** thừa tối đa phần còn lại của tháng 1, tự hết khi chốt tháng 1.
- **Chứng minh:** test integration tạm, bốn ca. Hai ca quyền thường ra 3.226 đ ở cả hai thứ tự. Ca `CARRIED` hoàn tất trước ra 100.000 đ.
- **Sửa:** lấy ngày kết thúc thật đã ghi khi hoàn tất (audit `REVOCATION_COMPLETED.validUntil`, hoặc quyền `H` của chuỗi), không lấy `valid_until` của quyền đã hủy.

### R2 — Required. Xem trước tiền trả khi điều chuyển / nghỉ việc thiếu phần năm mới của Request nhóm

- **Kịch bản:** nhóm A, B mỗi người 3 tháng, 300.000 đ, duyệt 01/11, tới 01/01 chưa cấp. Ngày 05/01 xem trước điều chuyển của A.
  - Màn xem trước báo trả 600.000 đ (phần 2026 theo dòng tiền của A, kể cả khi cam kết 2026 đã dọn hết).
  - Lệnh thật trả thêm 900.000 đ của 2027.
- **Vị trí:** `requests/cancellation/cancel-refund.policy.ts:44`, `requests/cancellation/beneficiary-gone-cancellation.service.ts:282`. Lệnh thật đi qua `group-seat-release.service.ts:49`. Nơi hiện số: `transfer-impact.service.ts:50`, `departure-impact.service.ts:50`.
- **Trái:** chú thích của chính hàm (SPEC 1.7 §4.1.2, "shared by transfer preview and departure preview"). F14 đổi lệnh thật nhưng bỏ sót hai màn xem trước, SPEC cũng không liệt kê chúng.
- **Chứng minh:** đọc mã, chưa chạy.
- **Sửa:** cho phần xem trước của dòng nhóm dùng chung `GroupSeatReleaseService`, bản đọc không khóa.

### R3 — Required. Dự báo quyền theo vai thiếu tháng khi đã ghi gia hạn sớm (F7)

- **Kịch bản:** seat theo vai 500.000 đ/tháng, kỳ hết 30/06, IT ghi gia hạn ngày 05/06. Quyền đang chạy có `valid_until` 01/07, quyền nối tiếp chưa hiệu lực.
  - Đọc ngày 10/06: `roleRightForecast` ra 500.000 đ.
  - Đúng phải là 3.500.000 đ (tháng 6 → 12).
- **Vị trí:** `budgets/shared-pool-line/role-right-forecast.service.ts:20` và `:37`.
- **Trái:** F7 ("tới tháng cuối của quyền"); SPEC-G coi một chuỗi gia hạn là một quyền.
- **Chứng minh:** đọc mã, chưa chạy.
- **Sửa:** lấy ngày cuối theo quyền cuối của chuỗi gia hạn.

### R4 — Required. F2 giao thiếu test của phần tiền

- **VD không có test mang tên mình** (đã `git grep` toàn bộ spec):
  - F9, F9b, F9c, F9d, F9e. F9 chỉ có test đơn vị với cổng giả. VD-F9e đòi hai kết nối thật.
  - F14d, e, f, g, k, m, n, o, q, r, s, t, u, v, z. Riêng F14k có ca gần nghĩa trong `renewal-boundary-month`. F9c gần trùng VD-F14c.
- **PROGRESS-D6-F** không ghi các VD này là thiếu, và không có kết quả đột biến nào cho F9, F14, F4, F6, F8, F10.
- **Năm đột biến sống** qua 363 unit và 98 integration (mục 4).
- **VD-F14b, h, i, l, y, z2, z3** chỉ kiểm hàm thuần. Dây nối ở service (đọc hợp đồng lao động, đọc hóa đơn, loại _dùng tới cuối năm_) không có test nào.
- **Tôi đã chạy thử trên Postgres** F14d, e, f, g, i, l, m, n, o, r, t, u, z, z2 và F9: số ra **đúng SPEC**. Đây là thiếu lưới an toàn, chưa phải sai số.
- **Trái:** SPEC ("mỗi VD thành ≥ 1 test") và MUT-F9, F14b, F14g.

### Optional

| Mã | Nội dung |
| --- | --- |
| O1 | `lateGrantCarries` đọc bảng bất biến nên sau 01/01 vẫn hiện người đã bị hủy phần hoặc đã thu hồi, miễn cam kết chung còn `HELD` (`year-start-carried-over.service.ts:130`). SPEC viết "mỗi dòng là một seat **đang được giữ**", nhưng cũng viết "đã có cam kết: đọc `year_start_seat_holds`". Hai nghĩa, coder không ghi GAP. |
| O2 | `year_start_seat_holds` là bảng chỉ ghi thêm nhưng không có trong danh sách quyền `INSERT, SELECT` của `infrastructure/database/database-role-judgement.ts`, khác các bảng cùng loại. Trigger vẫn chặn sửa/xóa. |

## 3. Đối chiếu SPEC

| Mục | Tệp:dòng | Kết quả |
| --- | --- | --- |
| F14 `max(0, min(T − N, S))` | `late-grant/settled-next-year.policy.ts:42` | Đúng |
| F14 lượt 01/01 | `year-start-commitments.policy.ts` (`approvedSeatAmountOf`, `yearStartSeatHoldsOf`) | Đúng, trừ C1 |
| F14 chốt tháng | `seat-month-subscription.service.ts` trừ theo lát tháng của cam kết | Đúng khi đọc |
| F14 thu hồi, cấp trễ, đổi gói | `grant/seat-release.policy.ts:170` đọc phần giữ sau khi khóa cam kết | Đúng (đã chạy F14o, F14r, F14z) |
| F14 điều chuyển | `transfer-release.policy.ts` nhận `releaseTerms` theo người | Đúng khi đọc, chưa chạy |
| F14 tháng ranh giới, màn chi phí | `settled-next-year.service.ts:236`, `:214` | Đúng, trừ C1 |
| F14 `K1` trả phần năm duyệt | `settled-next-year.service.ts:247` | Đúng |
| F14 chạy lại sau lỗi | Phần giữ ghi cùng giao dịch, chỉ cho cam kết vừa tạo; bỏ qua Request đã có cam kết; lượt trả chống lặp theo từng cam kết | Đúng khi đọc |
| F9 một listener, khóa một lần | `grant/year-start-catch-up.listener.ts` | Đúng thứ tự, sai ngày ở R1 |
| F1, F2, F3, F5, F12 | `seat-month-seat-facts`, `shared-pool-line-cost`, `owedFromOf`, `cycle.policy`, `running-month-pool-estimate` | Đúng |
| F7 | `role-right-forecast.service.ts:37` | Lệch (R3) |
| F4, F6, F8, F10 | `commitment-release-list.repo`, `baseline.policy`, `budget-review.repo`, migration `…013000` | Đúng |
| G1, G1b, G1c, G1d | `offboarding.policy.ts:293`, `mailbox-lock.service`, `offboarding-cancel-takeback`, `offboarding-change-judge` | Đúng |
| G2 chọn và đếm quyền | `offboarding.policy.ts:373`, `revocation-read.repo.ts` | Đúng |
| G3 | `revocation-ending.service.ts:108`, `:138` | Đúng, kể cả đọc lại sau `takeBack` và 503 khi chuỗi đổi |
| G4 | `decision-reclaim.service.ts`, `revocation-overdue-people.service.ts` | Đúng |
| Gia hạn ghi lùi ngày | `assignment.policy.ts:87`, `assignment-carry.repo.ts` | Đúng công thức, gây C1 |
| Tự gia hạn khi còn thu hồi | `renewal-outcome.policy.ts:64`, `revocation-ending.service.ts:62` | Đúng |
| Khóa chéo 40P01 | `retry-once-on-deadlock.ts` và các lệnh trong bảng | Đúng chỗ bọc, phần đọc trả về nằm ngoài |

**Migration (đọc trọn bốn tệp):**
- `…011100` sức chứa: so với bản `…010900` chỉ thêm đúng nhánh `ledger_opened_on`. Dữ liệu cũ không bị kiểm lại.
- `…012000`: bảng mới, khóa ngoại trỏ người hưởng, không chạm bảng nhân viên. Đúng SPEC.
- `…013000`: hàm chặn sửa chỉ thêm ba cột mới so với bản `20261201000100`. Trigger chỉ tắt trong giao dịch và bật lại.
- `…011000` thuộc lát khác, chỉ lướt.

**Quyền route:** `GET carried-over` kiểm Cost Center trước khi đọc. `releasable` giữ phạm vi trưởng phòng. Không thấy route mới thiếu quyền.

## 4. Đột biến đã tự chạy (13)

| # | Đột biến | Test | Kết quả |
| --- | --- | --- | --- |
| 1 | Bỏ hết việc thu hồi khỏi trả bù đầu năm (F9) | 363 unit + 12 tệp integration (98 ca) | **Sống** |
| 2 | Bỏ hết điều chuyển khỏi trả bù (MUT-F9) | như trên | **Sống** |
| 3 | Bỏ ngày hết hợp đồng khi chưa cấp (MUT-F14b) | như trên | **Sống** |
| 4 | `K1` bỏ qua hóa đơn đã ký (MUT-F14g) | như trên | **Sống** |
| 5 | Tính cả _dùng tới cuối năm_ (MUT-F14b) | như trên | **Sống** |
| 6 | Bỏ giới hạn theo tháng của chính người đó (MUT-F14d) | `seat-release-monthly.policy.spec` | Đỏ 2 ca (chỉ unit) |
| 7 | Bỏ `min` với `S` | `settled-next-year.policy.spec` | Đỏ 3 ca |
| 8 | Bỏ `granted_on` khỏi câu mang sang | VD-G7, VD-G7c | Đỏ |
| 9 | `endedOn` lấy từ `S` | VD-G5, G5b, G5d, G5e2 | Đỏ |
| 10 | `hôm nay > ngày làm việc cuối` | VD-G1, G1d, G2, G3 | Đỏ |
| 11 | Bỏ phần tháng đang chạy | VD-F12, F12b, F12d | Đỏ |
| 12 | `ENDED_ALREADY` không xét quyền nối tiếp | VD-G8f (2 ca) | Đỏ |
| 13 | Ghi cứng `SPENDING_APPROVER` | VD-10 của `budget-pool-transfer` | Đỏ |

Số 1 → 6 chạy **gộp trong một lượt**. Chỉ số 6 làm đỏ, nên năm cái còn lại đều sống. Số 8 → 11 cũng gộp một lượt, đọc theo tên ca.

## 5. Kỳ vọng test cũ bị đổi, GAP, ca hai nghĩa

**Đổi có căn cứ SPEC:**
- T-RQ2 (4.200.000 → 5.400.000; 4.125.000 → 4.500.000) và T-XY1 (14.400.000 → 18.000.000): seat chưa cấp giữ đủ `T`.
- Kỳ tiếp tục dùng tính từ tháng 4 thay vì tháng 3; số trước/sau 01/01 là 123 và 124 tháng giá.
- VD-36d(e), VD-47(b), VD-9: theo `D24-22`, G3, F12.
- Lịch trả tiền giữ kỳ đã có kỳ kế: theo F3.

**Đổi cần Owner biết:** `running-uncommitted-next-year` đổi 15.000.000 → **0**, và ca `K1` tháng 1 đổi 600.000 → 0. Đúng câu "không có dòng năm sau ⟹ `L = 0`". Hệ quả: Request cũ chưa từng lưu phần năm sau sẽ không giữ tiền năm mới dù quyền còn chạy. Nên đếm số Request như vậy trên VPS trước 01/01.

**GAP cần Owner chọn:** GAP-G2 (#128c). Người vừa thôi vai vẫn gửi được Request tiếp tục dùng quyền theo vai (201), test đang khóa hành vi này. Tôi không thấy quyết định nào trong `DECISIONS.md`. Đề xuất của coder: chặn lúc gửi và kiểm lại lúc ghi kết quả.

**Coder không ghi GAP:**
- `sweepAdjustmentOf` (`subscription-renewal-lines.policy.ts:297`): lượt quét nay tự gia hạn cả thuê bao trả tháng có `endDate` **đã qua**. SPEC và PROGRESS không nhắc. Thuê bao quá hạn nhiều tháng có thể được tạo nối tiếp nhiều kỳ qua các lượt quét (suy từ mã, chưa chạy). Nên đếm trên VPS trước khi deploy.
- O1 (hai nghĩa).
- Các VD thiếu ở R4.

## 6. Đã làm và chưa làm

**Đã đọc:**
- SPEC-F, SPEC-G, PROGRESS-F, PROGRESS-G trọn; SPEC-JKL chỉ dòng #98.
- Diff `src/` và `prisma/`: phần tiền, thu hồi, khóa, migration đọc kỹ ở SHA cuối. Bốn chỗ đầu ra bị cắt nên **chưa đọc hết diff**: cuối `personnel` và `licensing/public` của G1, cuối nhóm gia hạn của G2, cuối `licensing`/`requests` của F3. `offboarding.policy.ts` và `commitment-release.listener.ts` tôi đã mở lại ở SHA cuối.
- Diff test: dòng bị xóa của G2, F1, F2 (danh sách G2 bỏ qua `renewal-with-open-revocation`, tệp này tôi đọc một phần riêng) và vài tệp chính.

**Đã chạy:** 3 tệp test tạm trên Postgres (đã chuyển khỏi worktree) và 13 đột biến.

**Chưa làm:**
- PLAN-F, PLAN-G, `ARCHITECTURE.md`, `REVIEW-CODE-CHECKLIST.md`: chưa đọc. `database-business.md` chỉ đọc các dòng về tầng khóa.
- CI, nightly, MUT CI trên SHA cuối: chưa kiểm.
- VD-F9d, F9e, F14v (hai kết nối): chưa dựng.
- VD-F14q: chưa chạy. VD-F14s: chỉ kiểm bản chạy thử trước 01/01 (300.000 đ, đúng); bước lượt 01/01 của tôi hỏng do dữ liệu thử.
- Dữ liệu thật trên VPS: chưa đếm (gồm cả số hàng F10 sẽ sửa).
- `openapi.json`: chưa đối chiếu từng trường. Chỗ giải xung đột: không soi riêng từng merge, chỉ kiểm mã ở SHA cuối.

**Trạng thái:** worktree `rv-bao` sạch ở `8a47609b4`, khóa `.test-nang` đã trả. Ba tệp test tái hiện để coder dùng lại:
- C1: `%USERPROFILE%/AppData/Local/Temp/claude/s/019188836143/scratchpad/rvtmp-a.integration-spec.ts`
- R1: `%USERPROFILE%/AppData/Local/Temp/claude/s/019188836143/scratchpad/rvtmp-b.integration-spec.ts`
- Các VD-F14: `%USERPROFILE%/AppData/Local/Temp/claude/s/019188836143/scratchpad/rvtmp-c.integration-spec.ts` (nhiều ca đang `skip`, chỉ in số, chưa có `expect`)

Thư mục scratchpad có thể bị dọn, cần giữ thì chép ra sớm.