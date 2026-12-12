# Câu hỏi cho Owner — lượt nợ tài liệu 05/12/2026

**Skill đã đọc/dùng:** `docs-sync-check` (Docs `.claude/skills` — trình tự checker), `agent-skills:documentation-and-adrs` (ghi quyết định có lý do, giữ lịch sử), `superpowers:verification-before-completion` (mọi dẫn chứng code/tài liệu dưới đây mở lại trong phiên).

Đầu vào: `audits/docs-sync-2026-12-04/PHASE7A-US-FINISH-REPORT.md` §2 (10 câu), `PHASE7B-DOCS-FINISH-REPORT.md` §5 (1)–(4), `PHASE8-FINAL-AUDIT.md` §3, audit US 25/11 (`Docs/Reviews/us-audit-2026-11-25/REPORT.md`), cộng câu mới phát sinh khi sửa 85 phát hiện. Đường dẫn Docs tính từ `D:/FPT/FALL2026/Docs`; code từ `Code/BE-dev-software-license-management` nhánh `dev` @ `858671796`. Số dòng US là dòng trong `BE-UserStory/src/EP-xx.md` sau lượt sửa.

**Không còn hỏi:** `SD-09` — Owner đã chốt 05/12 (D-7). Đã ghi sổ thành **`QĐ-129m`** (`Decisions/project-decisions.md`, ngay sau `QĐ-129f`): gói `K1` 12 tháng còn quyền đang chạy ⟹ không đổi kỳ sang 1 tháng, lỗi `409 PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS`; không còn quyền đang chạy thì sửa được. Dòng `SD-09` ở BRD 10.4 và Phạm vi 2.5 ghi *đã chốt, đang code*. Code `dev` hiện **chưa** có mã lỗi này (đang làm ở lượt gộp gói hóa đơn).

Mỗi câu: bối cảnh · ví dụ · phương án · khuyến nghị · chỗ liên quan. Thứ tự: ưu tiên cao (ảnh hưởng demo/luật tiền) trước.

> **Cập nhật 05/12/2026 sau Owner:** mọi câu đã đánh dấu bên dưới (đã trả lời / rút). Nguồn trả lời: `OWNER-ANSWERS-2026-12-05.md`; bảng sửa: `DOCS-DEBT-REPORT.md` mục *Lượt 05/12 sau Owner*.

---

## Nhóm 1 — Lệch giữa BRD 5.12.3 và code (7B §5 (4), PHASE8 F16–F18)

### Q1. Tác vụ cấp: BRD có trạng thái *chờ chấp nhận*, code không có

> **TRẠNG THÁI 05/12: ĐÃ TRẢ LỜI — A.** Sửa BRD 5.12.3 theo code; ghi `QĐ-121l`.

- **Bối cảnh:** BRD 5.12.3 dòng `ProvisioningTask` (`Requiments/BRD…md:1547`) tả *chờ thực thi → đang thực thi → **chờ chấp nhận** → hoàn tất*, kèm *lỗi tạm thời tự thử lại* và *chuyển làm tay*. Code: enum `ProvisioningTaskStatus` = `QUEUED`, `RETRY_SCHEDULED`, `IN_PROGRESS`, `COMPLETED`, `FAILED`, `CLOSED_FAILED`, `CANCELLED` (`prisma/models/licensing.prisma:128-137`) — **không** có *chờ chấp nhận*. Lời mời `K2` chưa nhận nằm trong `IN_PROGRESS`: IT chỉ hoàn tất được khi thành viên đã hoạt động (`doneWhenFor` → `MEMBER_ACTIVE`, `src/modules/licensing/provisioning/provisioning.policy.ts:82-100`); thao tác tay chỉ `CLAIM`/`COMPLETE`/`FAIL` (`provisioning.policy.ts:170-190`). Nhắc/thu lại lời mời 3/14 ngày (`QĐ-121f`) mới có tham số `INVITATION_REMINDER_DAYS`, `INVITATION_WITHDRAW_DAYS` (`src/modules/operating-parameters/parameter-definitions.policy.ts:236,247`), chưa có dịch vụ dùng (*sau demo*). SM-02 đã vẽ theo code và ghi chú (`Diagrams/State-diagram/index.md:171`).
- **Ví dụ:** IT gửi lời mời Figma cho `E1` ngày 01/12; `E1` chưa bấm nhận. BRD nói tác vụ ở *chờ chấp nhận*; hệ thống hiện *đang thực thi*.
- **Phương án:** (A) Sửa BRD: *chờ chấp nhận* là **giai đoạn con của *đang thực thi*** (không phải trạng thái lưu), nhắc/thu lại lời mời theo `QĐ-121f` *(sau demo)*. (B) Giữ BRD, thêm trạng thái `AWAITING_ACCEPTANCE` vào code sau demo.
- **Khuyến nghị:** **A** — không đổi hành vi, SM-02 đã đúng code, chỉ một câu BRD; B thêm migration và test cho một nhãn hiển thị.

### Q2. Hồ sơ nghỉ việc: BRD *tự chuyển đã nghỉ việc*, code do Super Admin ghi

> **TRẠNG THÁI 05/12: ĐÃ TRẢ LỜI — A + nợ job tự chuyển.** Sửa BRD 5.12.3; `QĐ-121l`; nợ `SD-21`.

- **Bối cảnh:** BRD (`Requiments/BRD…md:1550`): *đang bàn giao → đã nghỉ việc sau ngày làm việc cuối* (đọc là hệ thống tự chuyển). Code: chỉ Super Admin chuyển, bằng `markLeft`, và chỉ từ ngày làm việc cuối trở đi (`src/modules/personnel/offboarding/offboarding-left.service.ts:23-35`, `offboarding.policy.ts:240-251` — từ chối `LAST_WORKING_DAY_AHEAD`); tới mốc chặn hệ thống chỉ chặn truy cập, tự hủy Request, báo Super Admin *đánh dấu đã nghỉ* (`departure-deadline/block-moment-effects.service.ts`, `markLeft: superAdminToMarkLeft`); hồ sơ tự đóng khi đã `LEFT` + thu hồi xong + khóa hộp thư (`departure-closure/departure-closure.service.ts:22-40`). SM-05 vẽ theo code (`Diagrams/State-diagram/index.md:287`, cạnh `c05`).
- **Ví dụ:** `E5` ngày cuối 30/11. 01/12 đăng nhập bị chặn, nhưng hồ sơ vẫn *đang bàn giao* cho tới khi Super Admin bấm *đã nghỉ việc*; nếu Super Admin quên, hồ sơ không tự đóng.
- **Phương án:** (A) Sửa BRD theo code: Super Admin ghi *đã nghỉ việc* (từ ngày cuối trở đi), hệ thống nhắc Super Admin ở mốc chặn. (B) Giữ BRD, thêm job tự chuyển `LEFT` sau ngày cuối *(sau demo)*.
- **Khuyến nghị:** **A** cho bản trình demo (code đã có, có nhắc); ghi B vào nợ sau demo nếu Owner muốn bớt thao tác tay.

### Q3. Phiên bản ngân sách: *Chuyển* sinh phiên bản mới hay chỉ là bản ghi

> **TRẠNG THÁI 05/12: RÚT** (review I-1: mô tả sai code — *Chuyển* chỉ sinh phiên bản khi Cost Center nhận chưa có ngân sách năm, `budget-adjustment-apply.service.ts:14-18`; BRD đã khớp). Đã sửa ghi chú `b03` ở SM-04.

- **Bối cảnh:** BRD (`Requiments/BRD…md:1549`, và bảng vòng đời phụ — *Chuyển* là *bản ghi một bước*, `QĐ-122b`) coi phiên bản bất biến, *Chuyển* là bản ghi riêng. Code còn nhánh **tạo phiên bản mới `APPROVED` ngay** từ *Chuyển* (`origin = ADJUSTMENT`, `prisma/models/budgets.prisma:40-41`; SM-04 cạnh `b03`, `Diagrams/State-diagram/index.md:239`, ghi chú dòng 259); nhãn người quyết của phiên bản này còn sai (`QĐ-122b` — M-7, nợ sau demo). Code cũng còn enum `REJECTED` (`budgets.prisma:51-66`) trong khi `QĐ-111ad`/`QĐ-122h` nói không có *bị từ chối*.
- **Ví dụ:** Finance *Chuyển* 10.000.000 đ từ `CC-OPS` sang `CC-DES` ⟹ code sinh `V3` (`APPROVED`) cho `CC-DES`, `V2` thành `SUPERSEDED`; BRD nói `V2` vẫn hiện hành, *ngân sách hiệu lực* = `V2` + lần *Chuyển*.
- **Phương án:** (A) Ghi BRD theo code: *Chuyển* ghi bản ghi **và** sinh phiên bản kỹ thuật `ADJUSTMENT` (không qua duyệt, người quyết = Finance), phiên bản cũ thành *đã thay*. (B) Giữ BRD; sau demo sửa code để *Chuyển* không sinh phiên bản. (C) Giữ BRD và chỉ ghi chú *cách lưu kỹ thuật* ở SM-04 như hiện nay.
- **Khuyến nghị:** **C** trước demo (số liệu người dùng thấy như nhau — ngân sách hiệu lực đúng), gộp sửa nhãn M-7 và quyết A/B ở gói ngân sách sau demo. `REJECTED` không có đường vào trong code thì ghi *trạng thái thừa, không dùng*.

---

## Nhóm 2 — 10 câu còn mở của audit US 25/11 (7A §2)

### Q4. `EP01-8` — Người làm thay tạm không dùng được: chỉ định tự kết thúc hay giữ kèm cờ

> **TRẠNG THÁI 05/12: RÚT** — sổ `QĐ-118e` đã trả lời (chỉ định hiệu lực tới khi gỡ). Đã sửa `US-01-17` luồng phụ.

- **Bối cảnh:** `US-01-17` luồng phụ (`BE-UserStory/src/EP-01.md:768`): *người được chỉ định nghỉ việc/bị khóa/đổi vai → chỉ định tự kết thúc, báo Super Admin*. Sổ `QĐ-118e` không nói *tự kết thúc*. Code giữ chỉ định và trả cờ `substituteUsable` (`src/modules/organization/department-it-substitute/department-it-substitute.mapper.ts:18,28`).
- **Ví dụ:** `A2` làm thay `P-DES`, bị khóa 03/12. Theo US: chỉ định đóng ngay, việc về Super Admin. Theo code: chỉ định còn, hiện *không dùng được*, Super Admin tự gỡ.
- **Phương án:** (A) Theo code — giữ chỉ định kèm cờ, báo Super Admin gỡ/chỉ định lại; sửa US. (B) Tự kết thúc — ghi `QĐ` mới và sửa code.
- **Khuyến nghị:** **A** (không đổi code trước demo; việc vẫn không tự sang IT khác — đúng `QĐ-118e`).

### Q5. `EP03-18` — Hai mốc quá hạn của quyền hết hạn

> **TRẠNG THÁI 05/12: ĐÃ TRẢ LỜI — chỉ giữ 5 ngày làm việc.** `QĐ-121m`; sửa `US-03-05` AC-3; nợ `SD-22` (gỡ mốc 7 ngày còn trong code).

- **Bối cảnh:** `US-03-05` AC-3 (`EP-03.md:216`): quá ngày kết thúc **7 ngày lịch** ⟹ *mục nợ* trên bảng IT. AC-16 (`EP-03.md:229`): tác vụ thu hồi quá **5 ngày làm việc** từ lúc mở ⟹ nhắc IT (`QĐ-116q`, `QĐ-121e`). Hai mốc đo từ hai gốc khác nhau, không nối nhau.
- **Ví dụ:** Quyền Miro của `E4` hết 01/12 (thứ Hai), tác vụ thu hồi mở 01/12. 08/12 (7 ngày lịch) thành *mục nợ*; 08/12 cũng là ngày làm việc thứ 6 ⟹ nhắc. Hai tín hiệu cùng ngày, khác tên.
- **Phương án:** (A) Bỏ *mục nợ 7 ngày lịch*, chỉ giữ hạn thu hồi thường 5 ngày làm việc (một mốc). (B) Giữ cả hai, ghi rõ *mục nợ* là nhãn bảng điều khiển, nhắc là thông báo.
- **Khuyến nghị:** **A** — một mốc dễ trình bày; `QĐ-121e` đã chốt hạn thu hồi thường làm mốc chính.

### Q6. `EP04-9` — Đặt luật tiền lô `K4` ở Epic nào

> **TRẠNG THÁI 05/12: RÚT** — chỗ đặt AC, không phải luật; giữ `US-12-20` AC-11, bỏ chữ *chờ Owner*.

- **Bối cảnh:** Luật `QĐ-120a` (u = A ÷ n, *chênh do thuế*, *chênh lệch lô*, người rút sau hóa đơn lô) trước đây không có AC. Lượt này đã viết **`US-12-20` AC-11** (`EP-12.md:956`) vì là chuyện tiền kho; audit đề nghị có thể ở `US-04-12` (kho khóa).
- **Phương án:** (A) Giữ ở `US-12-20` AC-11, `US-04-12` chỉ dẫn sang. (B) Chuyển sang `US-04-12`.
- **Khuyến nghị:** **A** — cùng chỗ với bốn dòng con của kho và AC-10 (license dư).

### Q7. `EP04-12` — Danh sách admin nhà cung cấp: lưu được với 1 người hay bắt ≥ 2

> **TRẠNG THÁI 05/12: RÚT** — sổ `QĐ-110k` đã trả lời A (≥ 2 khi lưu). Đã sửa `US-04-15` AC-2.

- **Bối cảnh:** `US-04-15` AC-2 (`EP-04.md:658`): workspace **lưu được** khi chỉ 1 admin, chỉ khai thuê bao bị chặn. Code bắt **≥ 2 ngay lúc lưu** (`MIN_VENDOR_ADMINS = 2`, `src/modules/catalog/plan/plan-vendor-admins.policy.ts:22,27`); cờ *đang làm việc* tính khi đọc.
- **Ví dụ:** IT khai workspace Notion mới, mới biết 1 admin. US: lưu được, chưa khai thuê bao. Code: từ chối lưu.
- **Phương án:** (A) Theo code — bắt ≥ 2 khi lưu; sửa US. (B) Theo US — sửa code cho lưu 1 người.
- **Khuyến nghị:** **A** (luật `QĐ-110k` là ≥ 2; chặn sớm đơn giản hơn).

### Q8. `EP06-4` — Hoàn tiền/credit sau khi Request *Thất bại*: ghi vào dòng nào

> **TRẠNG THÁI 05/12: ĐÃ TRẢ LỜI — C (sau demo, Finance xử lý tay).** `QĐ-129n`; `US-06-06` AC-11; nợ `SD-25`.

- **Bối cảnh:** `US-06-06` AC-11 (`EP-06.md:180`): *khoản hoàn được xử lý như một sự kiện điều chỉnh riêng theo quy tắc đối soát hiện hành* — không có kết quả quan sát được. Sổ: credit của hãng vào *Chênh lệch hóa đơn kho* cho `K2` (`QĐ-115l`, `QĐ-117g`); credit memo trừ vào hóa đơn sau là **nợ sau demo** (I-4 + M-1, BE `coordinator/2026-12-04b/DECISIONS.md` mục *Nợ sau demo*).
- **Ví dụ:** `R1` (`K1`, 20.000.000 đ đã thành chi phí) thất bại; hãng hoàn 20.000.000 đ tháng sau.
- **Phương án:** (A) Hoàn của `K1`/`K4` ghi **thực chi âm** cho phòng đã chịu, ở tháng Finance xác nhận chứng từ hoàn. (B) Ghi vào *Chênh lệch hóa đơn kho* như credit `K2`. (C) Ngoài phạm vi trước demo — AC ghi *sau demo*, Finance xử lý tay.
- **Khuyến nghị:** **C** trước demo (khớp nợ I-4/M-1), chọn A khi làm gói hóa đơn sau demo — phòng đã chịu thì phòng được hoàn.

### Q9. `EP06-9` — Phòng tạo sau khi kỳ khóa, đã có trưởng phòng: gắn cờ nào

> **TRẠNG THÁI 05/12: RÚT** — sổ `QĐ-111bb` đã trả lời A. Đã sửa `US-06-19` AC-7.

- **Bối cảnh:** `US-06-19` AC-7 (`EP-06.md:742`): phòng `P-DATA` tạo 20/10 (sau khóa kỳ, trước khi Finance gửi) — Finance chốt từ số liệu nền. Hai cờ nguồn: *Finance lập — phòng không nộp đề nghị* (`BASELINE_NO_PROPOSAL`) và *phòng không có trưởng phòng* (`BASELINE_NO_HEAD`) (`prisma/models/budgets.prisma:35-42`). Phòng mới đã có trưởng phòng nhưng chưa từng được mời nộp.
- **Phương án:** (A) `BASELINE_NO_PROPOSAL` (không có đề nghị, bất kể lý do). (B) Thêm cờ thứ ba *phòng mới sau khóa kỳ*.
- **Khuyến nghị:** **A** — `QĐ-111bb` đã dùng cờ này cho mọi phòng không có `BM-10`; không thêm enum.

### Q10. `EP08-4` — `US-08-06` (usage GitHub từ lịch sử commit) giữ `RESEARCH-DEPENDENT`?

> **TRẠNG THÁI 05/12: ĐÃ TRẢ LỜI — `DEFERRED`.** `QĐ-131n`; đổi dòng Trạng thái `US-08-06`.

- **Bối cảnh:** `US-08-06` (`EP-08.md:201`) `RESEARCH-DEPENDENT`. Sổ: GitHub chỉ có `MEMBER_LIST` (`QĐ-131k`), demo tầng A dùng Jira (`QĐ-119a`); code không có nguồn commit.
- **Phương án:** (A) Chuyển `DEFERRED` (ngoài demo, giữ ý tưởng). (B) `RETIRED` — GitHub chỉ là danh sách thành viên. (C) Giữ nguyên.
- **Khuyến nghị:** **A** — trung thực với code, không mất truy vết.

### Q11. `EP09-6` — Cờ *có cài collector*: bật một chiều hay bật/tắt; bật sau khi đã giao

> **TRẠNG THÁI 05/12: RÚT** — sổ `QĐ-116m` (bật một chiều) khớp code. Đã sửa `US-09-10` AC-1.

- **Bối cảnh:** `US-09-10` AC-1 (`EP-09.md:434`) ghi *bật/tắt cờ*. `QĐ-116m` chỉ nói IT **bật**. Code bật một chiều qua `POST /device-registrations/{id}/collector-installation` (`src/modules/devices/registry/collector-installation.service.ts:36-62`), không có tắt; bật được khi lần giao còn mở (kể cả sau khi đã giao).
- **Ví dụ:** Giao `LAP-26-0002` cho `E3` không cờ; 10/12 IT cài collector ⟹ bật cờ, `E3` phải xác nhận. Gỡ collector 20/12 ⟹ không có thao tác tắt.
- **Phương án:** (A) Theo code: bật một chiều, bật được sau khi giao; gỡ collector thì nhân viên dùng yêu cầu dừng (`US-09-04`). (B) Thêm thao tác tắt.
- **Khuyến nghị:** **A**.

### Q12. `EP09-7` — Sửa thuộc tính máy đang giao: mọi IT Admin hay chỉ IT phụ trách

> **TRẠNG THÁI 05/12: ĐÃ TRẢ LỜI — A (sửa sổ theo code).** Sửa `QĐ-118i`, BRD `FR-4.18`.

- **Bối cảnh:** `QĐ-118i`: *sửa thuộc tính máy* ⟹ **mọi IT Admin**. Code: máy **đang giao** (hoặc có việc thu máy mở) chỉ IT phụ trách phòng người giữ / người làm thay; máy *Trong kho* thì ai cũng sửa (`src/modules/devices/attributes/device-attributes.service.ts:93-110`, `requireDeviceActor`). `US-09-10` AC-7 (`EP-09.md:440`) theo code.
- **Phương án:** (A) Sửa sổ `QĐ-118i` cho khớp code (máy đang giao: IT phụ trách). (B) Sửa code cho mọi IT Admin.
- **Khuyến nghị:** **A** — đồng nhất với mọi việc trên máy đang giao.

### Q13. `EP12-12` — Định nghĩa `KPI-4` mâu thuẫn trong `US-12-19`; xác nhận sửa `QĐ-103y`(4)

> **TRẠNG THÁI 05/12: RÚT** — sổ `QĐ-103y` đã ghi vế (4) sửa bởi `QĐ-115k`, `QĐ-116aq`; thêm con trỏ ở `US-12-19` Business rules.

- **Bối cảnh:** `US-12-19` (luồng phụ `EP-12.md:892`, Business rules, Dữ liệu) và `US-12-06` BR dùng hai cách đếm `KPI-4` (seat-tháng vượt mục tiêu đã chốt theo `QĐ-115k`/`QĐ-116aq`, và cách cũ của `QĐ-103y`(4)). Sổ `QĐ-103y`(4) chưa ghi *sửa bởi `QĐ-116aq`*.
- **Phương án:** (A) Đưa US về `QĐ-115k`/`QĐ-116aq` và ghi vào sổ `QĐ-103y`(4) *sửa bởi `QĐ-116aq`*. (B) Giữ hai cách, ghi rõ phạm vi từng cách.
- **Khuyến nghị:** **A** (Owner chỉ cần xác nhận; người sửa làm ở lượt sau, ~30 phút).

---

## Nhóm 3 — Điểm 7B §5 (1)–(3)

### Q14. `OQ-31`/`QĐ-108g` — Tệp phiếu báo lỗi SaaS xóa sau 90 ngày, code không xóa

> **TRẠNG THÁI 05/12: RÚT (thành nợ code)** — `QĐ-108g` là luật hiện hành; nợ `SD-23` (job xóa tệp).

- **Bối cảnh:** BRD `OQ-31` (`Requiments/BRD…md:2204`) và `QĐ-108g`: tệp minh chứng tự xóa **90 ngày** sau khi phiếu *Đóng*, nội dung giữ 12 tháng. Code `licensing/saas-issue/` không có tác vụ xóa (không thấy job lưu giữ).
- **Phương án:** (A) Giữ luật, ghi *nợ sau demo* (job xóa) vào BRD 10.4. (B) Bỏ luật xóa tự động, giữ theo hạn lưu giữ chung.
- **Khuyến nghị:** **A** — luật dữ liệu cá nhân, không nên bỏ; chỉ ghi nợ.

### Q15. `ERD/ProvisioningTask.md` (ghi chú v5.2, nhiều mã bị thay) — xóa hay giữ lịch sử

> **TRẠNG THÁI 05/12: ĐÃ TRẢ LỜI — B (giữ, gắn nhãn lịch sử).** Đã thêm nhãn đầu `ERD/ProvisioningTask.md`.

- **Phương án:** (A) Xóa (nội dung còn trong Git; ERD 24/35 đã thay). (B) Giữ, thêm nhãn *lịch sử — không hiện hành* ở đầu tệp.
- **Khuyến nghị:** **B** nếu còn link trỏ vào (an toàn cho checker link), ngược lại **A**.

### Q16. Ba điểm 3c chưa có mã

> **TRẠNG THÁI 05/12:** 16.1 ĐÃ TRẢ LỜI — đóng ngay, `G2` thay thế (`QĐ-131m`, nợ `SD-24`); 16.2 RÚT — `QĐ-121f` đã ghi người nhận, bỏ chữ *chờ code xác nhận*; 16.3 ĐÃ TRẢ LỜI — hằng số (sửa `QĐ-115an`).

1. **`QĐ-131d` khi người nghỉ dài bị ghi nghỉ việc:** khuyến nghị đang *tạm dừng* thì sao? Sổ chỉ ghi *bàn giao khi nghỉ việc vẫn đóng như cũ*. Phương án: (A) khuyến nghị tạm dừng **đóng** cùng lúc, `G2` thay thế (như `QĐ-117b`, không vào `KPI-5`); (B) giữ tạm dừng tới khi thu hồi xong. **Khuyến nghị A.**
2. **Người nhận nhắc lời mời (`QĐ-121f`)** — sổ ghi *chờ code xác nhận*; code chưa có dịch vụ (chỉ tham số). Phương án: (A) chốt theo sổ (người thụ hưởng + IT đang làm cho phòng, không có ⟹ Super Admin); (B) chỉ IT. **Khuyến nghị A** (khớp nhắc SLA cấp đã code).
3. **Ngưỡng tỷ lệ chi phí seat/khóa Trống 10 %** — sổ `QĐ-115an` ghi *tham số Finance sửa*; code là hằng số (không có trong `parameter-definitions.policy.ts`). Phương án: (A) sửa sổ thành hằng số; (B) thêm tham số sau demo. **Khuyến nghị A** trước demo (giống `QĐ-129e`).
   *(Điểm thứ tư của 7B — chặn Request `K1` năm — là `SD-08`, đã ghi nợ sau demo; `SD-09` đã chốt ở `QĐ-129m`.)*

---

## Nhóm 4 — Câu mới phát sinh khi sửa 85 phát hiện

### Q17. Người duyệt chi có *trang tổng quan* hay không

> **TRẠNG THÁI 05/12: ĐÃ TRẢ LỜI — B (dashboard tối giản sau demo).** `QĐ-121k`; nhãn *(sau demo)* ở `QĐ-121j`, `QĐ-97d`, `US-12-15` AC-10/28/37 (và AC-6); nợ `SD-20`.

- **Bối cảnh:** `QĐ-114u`: Người duyệt chi dùng **màn phân tích hàng đợi**, **không** có dashboard riêng; `US-12-15` AC-6 viết theo đó. Nhưng `QĐ-121j` và `QĐ-97d` (sửa 03–04/12) ghi *Người duyệt chi xem số trên **trang tổng quan**, đèn ngân sách các phòng và biên bản rà soát quý*; `US-12-15` AC-10, AC-28, AC-37 cũng nói *`C1` thấy trên trang tổng quan*. Code không có `GET /dashboards/spending-approver` (`docs/generated/routes.md:506-510` chỉ có employee, manager, it-admin, super-admin).
- **Phương án:** (A) Đọc *trang tổng quan* của Người duyệt chi = màn phân tích hàng đợi + màn ngân sách/rà soát (không có dashboard riêng); sửa chữ `QĐ-121j`, `QĐ-97d` và 3 AC. (B) Thêm dashboard tối giản cho Người duyệt chi sau demo.
- **Khuyến nghị:** **A** — đúng code và `QĐ-114u`; lượt này đã sửa Business rules của `US-12-15` theo A và để chữ AC chờ câu trả lời.

### Q18. `L42` — *10 ngày* của yêu cầu quyền chủ thể dữ liệu là ngày lịch hay ngày làm việc

> **TRẠNG THÁI 05/12: ĐÃ TRẢ LỜI — ngày lịch.** `QĐ-121n`; `FR-10.5`, `SBF-10`, `US-14-06` AC-3, `mainflows` (L42 đóng).

- **Bối cảnh:** BRD `FR-10.5`, `SBF-10`, `US-14-06` AC-3 (`EP-14.md:226`): *hạn 10 ngày (OI-13b)*; sổ tay `mainflows.md` §5.1 L42 tạm hiểu *ngày lịch*. Phiếu nay do Super Admin xử lý tay (`QĐ-121c`, *sau demo*); căn cứ pháp lý (NĐ 356/2025) còn chờ kiểm văn bản gốc (`SBF-10` LIMIT · OI-13).
- **Phương án:** (A) Ngày lịch. (B) Ngày làm việc.
- **Khuyến nghị:** **A** (an toàn hơn về pháp lý, khớp cách đọc hiện tại).

### Q19. Lần giao máy **không** có cờ *có cài collector*: có hiện *thông báo theo dõi* không

> **TRẠNG THÁI 05/12: RÚT** — sổ `QĐ-116m` + `QĐ-131h` đã trả lời A. Đã sửa `US-09-01` AC-1, `US-09-03` AC-12.

- **Bối cảnh:** `QĐ-116m`: chỉ lần giao có cờ mới cần nhân viên xác nhận thu thập. `QĐ-131h`: *`BM-06` và thông báo theo dõi khi giao máy giữ như cũ cho **mọi** máy*. Lượt này áp `QĐ-116m` (`US-09-01` AC-1, `US-09-03` AC-12); code: lần giao không cờ ⟹ trạng thái `NOT_REQUIRED`, không cho xác nhận (`devices/acknowledgement/acknowledgement.policy.ts:20-35`).
- **Phương án:** (A) Mọi lần giao ký `BM-06` (có đoạn thông báo theo dõi), **chỉ** lần giao có cờ mới có bước xác nhận trong ứng dụng — đúng code. (B) Mọi lần giao đều hiện thông báo trong ứng dụng (chỉ đọc), không bắt xác nhận.
- **Khuyến nghị:** **A**; ghi rõ câu `QĐ-131h` là *`BM-06` (kèm văn bản thông báo) cho mọi máy*.
