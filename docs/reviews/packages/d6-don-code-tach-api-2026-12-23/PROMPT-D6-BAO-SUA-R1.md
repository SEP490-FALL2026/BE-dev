# PROMPT BẢO — Đợt 6, sửa sau review (30/12/2026)

**Kết quả review:** G1, F3, A, D1, D5, E1, I1, I3, L, #141 và phần gộp 5B **đạt**, không sửa. Còn một lỗi tiền phải sửa, ba lỗi nhỏ hơn, các test còn thiếu, và E2 phải đưa lên trên mã mới nhất.

**Đọc trước**, trong `docs/reviews/packages/d6-don-code-tach-api-2026-12-23/`: `SPEC-D6-F.md` mục F7, F9, F14 và bảng VD; `SPEC-D6-G.md` mục 2, G3; `SPEC-D6.md` mục C3, D2; `PLAN-D6-E.md` mục 6. Báo cáo review và test tái hiện nằm ở `review/` cùng thư mục khi PR tài liệu ngày 30/12 đã vào `dev`; chưa có thì bảng dưới đã đủ để làm.

**Skill (đọc `SKILL.md` trước):** `systematic-debugging`, `test-driven-development`, `security-and-hardening`, `doubt-driven-development`, `create-migration` (việc 8), `verification-before-completion`. Không có đúng tên thì dùng skill tương đương.

## Nhánh và thứ tự

| Đợt | Việc | Nhánh, tách từ | Gộp vào |
| --- | --- | --- | --- |
| 1 | 1 → 5 | `fix/d6-bao-r1`, `origin/int/d6-dev` | `int/d6-dev`, rồi đưa `int/d6-dev` sang `int/d6` |
| 2 | 6, 7 | `fix/d6-bao-r1-api`, `origin/int/d6` sau đợt 1 | `int/d6` |
| 3 | 8 | `chore/d6-e2-retired-values` có sẵn | **không gộp vào đâu** |

- Mỗi việc một commit, test đỏ đúng lý do trước khi sửa. CI đủ xanh đúng SHA cuối ⟹ tự gộp bằng `git merge --no-ff`, push, rồi chạy nightly trên nhánh gộp.
- Neon cũng gộp vào `int/d6` (nâng loại ghế, tên hãng trên hóa đơn): `git fetch` ngay trước mỗi lần gộp. SHA đổi thì gộp lại và chạy lại CI.
- Đợt 3 chỉ bắt đầu khi `int/d6` đã có migration `20261231040000_seat_purchase_replaces_line` của Neon.

## Việc

### 1. Gia hạn ghi trễ làm Request mất cam kết năm sau (nặng nhất, F14 × G2)

IT ghi gia hạn trễ, ngày sang kỳ trùng ngày cấp ⟹ `assignment-carry.repo.ts` hủy quyền gốc (`cancelled_at`) và mở quyền nối tiếp cùng ngày. Hai câu đọc sau chỉ nhận quyền gốc còn sống nên cả chuỗi biến mất: `open-grant-task.repo.ts` (câu `chain`, khoảng dòng 207) và `assignment-request-term.repo.ts` (dòng 20). Lượt 01/01 chạy xong, đánh dấu xong, **không tạo cam kết và không báo gì**.

- Quyền gốc đã hủy vẫn được đi tiếp **chỉ khi** có quyền `RENEWAL_CARRY` nối trực tiếp, mở đúng ngày nó kết thúc, và chuỗi còn quyền sống. Hủy thật (không có quyền nối) vẫn bị loại như nay.
- Ngày cấp lấy từ quyền gốc; ngày cuối lấy từ quyền cuối của chuỗi.
- Một chỗ định nghĩa điều kiện này, hai câu cùng dùng. Rồi `git grep -n "cancelled_at" -- src/modules/licensing` và xét từng câu đi từ tác vụ cấp hoặc `request_id`: ghi bảng _câu, có bị cùng lỗi không, đã sửa hay vì sao không_ vào PROGRESS.

| Mã | Cho | Khi | Thì |
| --- | --- | --- | --- |
| VD-S1a | Lan, `K2` 3 tháng, 310.000 đ/tháng, duyệt 11/2026; cấp xong 10/12, ngày cuối 09/03/2027; kỳ mới từ 01/12, IT ghi gia hạn 15/12 | Chạy lượt 01/01 | Cam kết 2027 là 620.000 đ, tháng 1 và 2 mỗi tháng 310.000 đ; `year_start_seat_holds` ghi 2 tháng, ngày cấp 10/12 |
| VD-S1b | Như trên | Ngày 20/12 đọc danh sách chuyển năm, màn chi phí | 620.000 đ ở cả hai; năm nay 310.000 đ; một dòng `lateGrantCarries`: 1 tháng, 310.000 đ |
| VD-S1c | Sau VD-S1a | Hoàn tất thu hồi ngày 15/01/2027 | Trả 480.000 đ (17/31 tháng 1 và cả tháng 2), còn giữ 140.000 đ |
| VD-S1d | Quyền cấp 10/12 bị hủy thật, không có quyền nối | Chạy lượt 01/01 | Kết quả như trước khi sửa |

### 2. Trả bù đầu năm sai ngày khi thu hồi quyền đã mang sang kỳ chưa bắt đầu (F9 × G3)

`ordinary-completed-tasks.repo.ts` lấy ngày kết thúc từ `valid_until` của quyền trên tác vụ. Quyền đó là bản mang sang đã hủy, mang ngày đầu kỳ mới. Lấy ngày kết thúc **thật** đã ghi lúc hoàn tất thu hồi.

| Mã | Cho | Khi | Thì |
| --- | --- | --- | --- |
| VD-S2 | `K2` 12 tháng, 100.000 đ/tháng, duyệt 15/12/2026; kỳ hết 31/01, kỳ từ 01/02 đã ghi sớm | Hoàn tất thu hồi 02/01, trước rồi sau lượt 01/01 | Cả hai thứ tự còn giữ **3.226 đ** (nay thứ tự trước ra 100.000 đ) |

### 3. Xem trước tiền trả thiếu phần năm mới của Request nhóm (F14)

Lệnh thật dùng `GroupSeatReleaseService`; hai màn xem trước (điều chuyển, nghỉ việc) vẫn tính bằng `cancel-refund.policy.ts` chỉ theo dòng tiền năm duyệt. Cho phần dòng nhóm của bản xem trước dùng chung phép tính của `GroupSeatReleaseService`, **bản đọc, không khóa, không ghi**.

| Mã | Cho | Khi | Thì |
| --- | --- | --- | --- |
| VD-S3 | Nhóm A, B mỗi người 3 tháng, 300.000 đ/tháng, duyệt 01/11/2026, tới 01/01 chưa cấp ai; hai ca: cam kết 2026 còn giữ, và đã trả hết | Ngày 05/01 xem trước điều chuyển của A, rồi làm thật; lặp lại với nghỉ việc | Số xem trước **bằng** số trả thật ở cả bốn lượt, gồm 900.000 đ của năm 2027 |

### 4. Dự báo quyền theo vai thiếu tháng (F7)

`role-right-forecast.service.ts` lấy ngày cuối của quyền đang chạy. Kỳ kế đã ghi sớm thì quyền này chỉ tới ngày sang kỳ. Lấy ngày cuối theo quyền **cuối của chuỗi gia hạn**.

| Mã | Cho | Khi | Thì |
| --- | --- | --- | --- |
| VD-S4 | Một seat theo vai 500.000 đ/tháng, kỳ hết 30/06, gia hạn ghi ngày 05/06 | Đọc tổng quan năm ngày 10/06 | `roleRightForecast` 3.500.000 đ (tháng 6 → 12) |

### 5. Hai luật Owner vừa chốt và các test còn thiếu

**5a. `D30-1`, đóng GAP-G2.** Người đã thôi vai không được gửi Request tiếp tục dùng quyền theo vai.

- Lúc gửi, gồm mọi đường đang gọi cùng phép kiểm: 409 `RENEWAL_REQUEST.ASSIGNMENT_NOT_RENEWABLE`, `details` nêu lý do mới `ROLE_RIGHT_ENDED`. _Còn vai_ hiểu đúng như lượt quét thôi vai đang hiểu; dùng lại hàm của lượt quét.
- Lúc áp kết quả: thôi vai sau khi gửi ⟹ đi theo đường _quyền không còn gia hạn được_ đang có ở `renewal-apply.service.ts` (Request thất bại, trả lại phần giữ).

| Mã | Cho | Khi | Thì |
| --- | --- | --- | --- |
| VD-S5a | Hà vừa thôi vai, lượt quét chưa chạy, quyền theo vai còn mở | Hà gửi Request tiếp tục | 409 như trên, không ghi gì |
| VD-S5b | Hà gửi khi còn vai, được duyệt; thôi vai trước lúc áp kết quả | Áp kết quả | Quyền không kéo dài, Request thất bại, cam kết được trả |
| VD-S5c | Hà còn vai | Gửi | 201 như nay |

**5b. `D30-4`.** `lateGrantCarries` sau 01/01 chỉ gồm người **còn đang được giữ tiền**: bỏ người đã thu hồi xong hoặc đã bị hủy phần. `year_start_seat_holds` không đổi. VD-S5d: Lan có dòng 1 tháng, thu hồi hoàn tất 15/01 ⟹ đọc ngày 16/01 không còn dòng của Lan, người khác trong nhóm vẫn còn.

**5c. Test còn thiếu của F2.** Các VD sau trong `SPEC-D6-F` chưa có test nào mang tên: `F9`, `F9b`, `F9c`, `F9d`, `F9e`, `F14d`, `F14e`, `F14f`, `F14g`, `F14k`, `F14m`, `F14n`, `F14o`, `F14q`, `F14r`, `F14s`, `F14t`, `F14u`, `F14v`, `F14z`. Viết đúng mức ghi trong bảng VD (`F9e`, `F14v` là hai kết nối thật). Điều phối đã chạy thử phần lớn và **số ra đúng**, nên test đỏ thì xem lại dữ kiện trước, vẫn đỏ thì là lỗi thật: dừng, báo.

Năm đột biến sau đang **sống**, xong phải đỏ:

| Đột biến | Phải đỏ ở |
| --- | --- |
| Bỏ hết việc thu hồi khỏi trả bù đầu năm | VD-F9 |
| Bỏ hết điều chuyển khỏi trả bù đầu năm | VD-F9d |
| Bỏ ngày hết hợp đồng khi chưa cấp | VD-F14i, mức integration |
| `K1` bỏ qua hóa đơn đã ký | VD-F14z3, mức integration |
| Tính cả Request _dùng tới cuối năm_ | VD-F14g |

**5d. Ghi GAP bù.** Lượt quét nay tự gia hạn cả thuê bao trả tháng có ngày kết thúc **đã qua** (`sweepAdjustmentOf`), SPEC không nhắc. Giữ hành vi. Thêm test: thuê bao trễ ba tháng ⟹ nêu rõ sau mấy lượt quét thì tới kỳ hiện tại, không kỳ nào trùng hay hở. Khác kỳ vọng đó ⟹ GAP, dừng.

### 6. Hủy thuê bao nhiều gói: thêm test (C3)

`PROGRESS-D6-C` ghi VD-20b → 20f đã có, thực tế chỉ có 20e, 20f. Điều phối bỏ hẳn phép kiểm quá hạn trong `checkLineCancellation` mà test vẫn xanh. Viết VD-20b, 20c (cả hai vế), 20d qua route `cancellations`, sửa lại PROGRESS. Bỏ phép kiểm đó ⟹ VD-20d phải đỏ.

### 7. Phần còn thiếu của lát D

- **`pol-mf4.types.ts` còn chữ cũ** ở 10 đoạn, ví dụ _đổi Cost Center giữa năm ⟹ Chuyển, miễn luật sàn_ (trái `QĐ-153`), và thiếu _Chuyển_ giữa phòng với quỹ dự phòng chung (`QĐ-142g`). Chép lại từ `Docs/Decisions/Bộ chính sách khởi tạo.md` bản hiện hành, cùng cách bạn đã làm với bảy tệp kia. Sau đó so **mọi** tệp trong `policies/initial/` với bản nguồn, ghi kết quả vào PROGRESS.
- **NEW-05 chưa làm:** xóa `FLOWS-V4-REPORT.md`; `docs/guides/quy-trinh-code-ai.md` ghi đúng vai hiện nay.
- Sửa chú thích còn nói _case B_: `git grep -n "case B" -- src`.

### 8. Đưa E2 lên mã mới nhất

Git báo không xung đột, nhưng có hai chỗ hỏng mà git không thấy:

1. Gộp `origin/int/d6` mới nhất vào nhánh E2.
2. **Đổi mốc migration** `20261231021000_d6_drop_retired_enum_values` sang sau migration lớn nhất đang có ở `int/d6`; giữ hậu tố, không đổi SQL. Đang để trước hai migration của Neon nên khi phát hành sẽ chạy sai thứ tự.
3. **VD-M1m** (`purchase-invoice-m1.integration-spec.ts`) ghi thẳng `billing_cycle = 'QUARTERLY'`, giá trị E2 bỏ ⟹ lỗi `22P02`. Trên nhánh E2: bỏ ca này và kiểu `QUARTERLY` trong tệp, ghi lý do _E2 bỏ chu kỳ quý, VPS có 0 dòng_. Trên `int/d6` giữ nguyên.
4. Đối chiếu lại bảng đối tượng ở PLAN-D6-E mục 6 với DB đã chạy hết `int/d6`.
5. VD-E2d thêm hai lệnh ghi chạm `workspace_emergency_seats_before_insert` và `plan_terms_fit_plan`; bỏ phần tạo lại từng hàm thì test phải đỏ.
6. `docs/` của gói: ghi cách gỡ khi migration bị khóa chờ (chạy lại báo `P3009` ⟹ `prisma migrate resolve --rolled-back`, rồi deploy lại).
7. CI đủ và nightly đúng SHA cuối.

**Việc nhỏ, làm kèm đợt 2:** thêm ca _sai route thu hồi và thiếu tệp ⟹ mã lỗi của route_; `usage-rules-seat.service.ts` đọc lại mọi seat của ứng dụng cho từng seat ⟹ tính một lần cho mỗi ứng dụng, kết quả không đổi.

## An toàn

Không mở PR, không gộp vào `dev`, `main`, không deploy, không vào VPS, không gọi AI thật. Trọn bộ integration và nightly chạy trên GitHub; trên máy chỉ chạy `be-quick-check` và từng tệp test của việc. Không `git stash`.

## Báo xong

Một tin cho Owner: SHA cuối của `int/d6-dev`, `int/d6`, `chore/d6-e2-retired-values`; run ID CI và nightly **đúng từng SHA, đã xong**, không báo khi còn đang chạy; bảng việc 1 → 8 kèm test; đột biến kèm dòng đỏ thật; kỳ vọng cũ đã đổi; bảng GAP; phần chưa kiểm. Ghi vào `PROGRESS-D6-SUA-BAO.md`.

## Luật cứng

1. Làm đúng bảng _Việc_ ở trên và SPEC mà mỗi việc dẫn; khác nhau thì bảng _Việc_ thắng. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D6-SUA-BAO.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
   - (a) SPEC **chưa nói** ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa** (hai câu / hai bước cho kết quả khác nhau ở cùng một ca), theo mức rủi ro (D16-AF):
     - **Vùng thường** (chữ, hiển thị, validation, đọc / lọc dữ liệu): tự phân tích code + nghiệp vụ, chọn cách hiểu hợp lý nhất, làm tiếp; ghi GAP gồm cả hai cách hiểu, cách đã chọn và lý do. Điều phối duyệt khi review.
     - **Vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB / thứ tự khóa, migration, hợp đồng API / mã lỗi): ghi GAP nêu cả hai cách hiểu, **dừng task đó**, báo điều phối; làm task khác không phụ thuộc trong lúc chờ.
   - (c) Viết test có **kỳ vọng không nằm trong bảng VD/MUT** (ca lai, ca biên tự nghĩ ra) ⟹ ghi GAP kèm tên test và kỳ vọng để điều phối duyệt; không tự coi đó là luật.
   - (d) SPEC lệch code thật (tên hàm, tệp, dòng không đúng) ⟹ ghi GAP; lệch làm đổi hành vi ⟹ dừng task, báo.
   - GAP chặn task thì dừng và báo.
2. Mỗi `VD-n` có ít nhất 1 test; tên test bắt đầu bằng mã VD. Không sửa kỳ vọng VD.
3. Test cũ chỉ đổi kỳ vọng khi SPEC đổi đúng hành vi đó; ghi lý do trong thân commit `SPEC <mục>: <cũ> ⟹ <mới>`.
4. Lựa chọn chưa có trong SPEC: vùng thường được tự chọn sau khi phân tích (ghi GAP, lý do); vùng nhạy cảm không tự quyết — đi qua GAP và dừng task đó (D16-AF).
5. **Đọc rồi mới viết (`D22-62`):** trước mỗi task đọc `AGENTS.md`, `ARCHITECTURE.md` và quy tắc liên quan trong `docs/rules/`, cùng ít nhất một chỗ làm tương tự đang có trong repo; theo đúng ranh giới module, cách đặt tên và hàm dùng chung sẵn có. Không tạo lớp / hàm mới khi đã có cái dùng được.
6. **Gặp chỗ chưa rõ thì phân tích trước khi chọn hoặc hỏi (`D22-62`):** nêu 2–3 phương án (chỉ có một cách hợp lý thì nói vì sao), so theo nghiệp vụ, code hiện có và rủi ro, rồi chọn cách giải quyết trọn vấn đề. Ghi phương án, lựa chọn, lý do vào `GAP-n`. Vùng thường ⟹ làm luôn theo lựa chọn. Vùng nhạy cảm ⟹ dừng task đó và hỏi, kèm phương án khuyến nghị; không hỏi trống.
