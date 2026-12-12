# REVIEW-DOCS-DEBT — review độc lập lượt nợ tài liệu 05/12/2026 (Opus)

**Skill đã đọc/dùng:** `docs-sync-check` (Docs `.claude/skills/docs-sync-check/SKILL.md`, tương đương skill quy trình cho *Tài liệu Docs*: trình tự checker, đối chiếu số đếm) · `superpowers:verification-before-completion` (mọi PASS ở mục 4 lấy từ lần chạy **sau** các chỗ tôi sửa). Không tạo agent con, fork hay subagent. Không commit/push, không đụng `Research-AI/archive/*`, không sửa code BE.

**Phạm vi đã đọc:** diff thật của 46 tệp Docs so với `8612392f` — sổ QĐ, BRD, Phạm vi, Quy trình, `mainflows.md` (cả mục 3.15), `uc_content/A.json`/`B.json`, `manifest.json`, `function-tree.json`, `MF-5.json`; US nguồn `BE-UserStory/src/*` đọc bằng word-diff (toàn bộ ~100 KB chữ đổi) cộng toàn văn 13 AC mới. Có đối chiếu code: BE `dev` @ `858671796`, `invoice-all` @ `6badfc37c` (D-7).

## 1. Kết luận

**Commit được** sau 5 chỗ sửa nhỏ ở mục 3 (đã làm). Không có phát hiện Critical. Phần US (85 phát hiện, 13 AC mới, `BR-308` → `BR-324`) bám sổ: không thấy luật tự đặt. Tôi kiểm số học các ví dụ tiền mới (`US-12-20` AC-11, `US-11-03` AC-21/AC-25, `US-10-07` AC-17, `US-12-16`, `US-12-21` AC-14): tất cả đúng. Mã lỗi mới trích trong AC khớp code (`DEPARTMENT_IT_SUBSTITUTE.*` 409/422, `SEAT_LEDGER.EFFECTIVE_IN_CLOSED_MONTH` 422, `subscriptionSeatUsage` chỉ cho `IT_ADMIN`). Không có FR/US/AC/BR nào bị đổi mã. Không có link hỏng mới.

**Chưa nên gửi `OWNER-QUESTIONS.md` nguyên trạng:** Q3 dựa trên mô tả sai về code (I-1). Có 9 câu sổ đã trả lời hoặc không phải câu nghiệp vụ (mục 5). Khi commit **không** add 4 tệp `Research-AI/archive/*` đang bị xóa, trừ khi Owner chủ động xóa.

## 2. Bảng phát hiện

| # | Mức | Vị trí | Vấn đề | Đề xuất / trạng thái |
| --- | --- | --- | --- | --- |
| I-1 | Important | `OWNER-QUESTIONS.md` Q3; code `src/modules/budgets/adjustment/budget-adjustment-apply.service.ts:14-18`, `src/modules/budgets/version/version-adjustment-creation.service.ts:11,39` | Q3 nói *Chuyển* luôn sinh phiên bản `V3 APPROVED` và đẩy `V2` sang `SUPERSEDED`. Code thật làm khác: *Chuyển* **không** sinh phiên bản cho Cost Center đã có ngân sách (ngân sách hiệu lực = phiên bản đã duyệt + các lần điều chỉnh). Chỉ khi Cost Center nhận **chưa có** ngân sách năm thì code mới tạo phiên bản `origin = ADJUSTMENT`. CSDL cấm `SUPERSEDED` (`budget_versions_no_superseded`, `Diagrams/State-diagram/index.md` mục SM-04). Nghĩa là BRD và code đã khớp, đúng `QĐ-116ai`/`QĐ-122b` (*Cost Center mới có ngân sách ngay*) | **Rút Q3.** Chỉ cần sửa chữ ghi chú SM-04 `b03` (`State-diagram/index.md` khoảng dòng 259): *chỉ khi Cost Center nhận chưa có ngân sách năm*. `REJECTED` thừa trong enum: ghi *không dùng*, không cần hỏi Owner |
| I-2 | Important | `Decisions/project-decisions.md` `QĐ-129m` | Câu cũ chỉ chặn đổi *sang 1 tháng*. Code `invoice-all` `plan.service.ts:273-289` chặn mọi kỳ khác 12, kể cả bỏ trống. Câu cũ cũng thiếu vế Owner 05/12: *đổi loại `K1` năm ⟹ `K2` vẫn được, nợ sau demo*. Code không chặn đổi loại | **Đã sửa** (mục 3). Điều phối cần thêm câu *đổi loại sang K2 vẫn được, nợ sau demo* vào BE `coordinator/2026-12-04b/DECISIONS.md` mục *Chat điều phối 05/12 — hóa đơn D-7*, vì hiện nguồn đó chưa có câu này |
| I-3 | Important | `OWNER-QUESTIONS.md` Q4, Q6, Q7, Q9, Q11, Q13, Q14, Q16.2, Q19 | Sổ đã có luật, hoặc câu không phải quyết định nghiệp vụ. Chi tiết ở mục 5 | Rút. Người sửa áp luật sổ thẳng vào US (sửa US-01-17, US-04-15 AC-2, US-09-10 AC-1, US-12-19 theo sổ) |
| M-1 | Minor | `Requiments/mainflows.md:2035` (ghi chú đầu mục 3) | Ghi chú dải mã mới chỉ tới `BR-307` và chưa nhắc nhóm 3.15 | **Đã sửa** |
| M-2 | Minor | Sổ QĐ `QĐ-129f` | Thiếu con trỏ ngược *làm rõ bởi `QĐ-129m`* (lệ con trỏ hai chiều của sổ) | **Đã sửa** |
| M-3 | Minor | BRD (header 4.20), Phạm vi 2.16 | Lượt 05/12 sửa nội dung (`SD-09`, `BR-MF1-07`, câu Audit Trail, §11) nhưng không nâng bản, không thêm dòng lịch sử. Chỉ có dòng *Trạng thái đồng bộ* ghi số AC mới | Thêm dòng lịch sử 05/12 (hoặc 4.21/2.17) trước khi commit. Owner chọn |
| M-4 | Minor | BRD 10.4 (`SD-09`), Phạm vi 2.5 | `SD-09` đã chốt và đang code trong lane demo, nhưng vẫn nằm trong bảng *làm sau demo* | Chấp nhận được vì có nhãn *Đã chốt, đang code*. Chuyển khỏi bảng khi `invoice-all` merge |
| M-5 | Minor | `US-07-05` AC-28 | *Nhắc mỗi ngày làm việc một lần* cho ba nguồn hết hạn/hoàn trả/ân hạn *(sau demo)*. Nhịp này chỉ có trong `QĐ-131f`, và luật đó dành cho nguồn ghost seat. `QĐ-116q`/`QĐ-121e` chỉ nói *quá hạn nhắc*. Vế *tham số mới áp cho tác vụ sinh sau* có căn cứ ở `QĐ-106h` | Ghi *(nhịp như `QĐ-131f`)* hoặc bỏ *mỗi ngày làm việc một lần*. Không chặn commit |
| M-6 | Minor | `uc_content/A.json:485` → `use-case-specification.md` | Dòng sửa lượt này vẫn còn *giới hạn … GH-3 = 10*, trong khi GH-3 đã bỏ (`QĐ-111h`; `mainflows` ghi `BR-07` đã bỏ). Lỗi có từ trước | Lượt sau: bỏ vế GH-3, chạy lại `uc_build.py` |
| M-7 | Minor | `DOCS-DEBT-REPORT.md` §4 #4 | Báo 12 link hỏng, nhưng nếu tính cả `src/99-tail.md` (tệp có trong lượt sửa) thì là 48 (36 ở `99-tail`). Tôi đối chiếu với bản `HEAD` của 6 tệp: số và vị trí y hệt, tức **không có link hỏng mới** | Chỉ là cách báo |
| M-8 | Minor | `OWNER-QUESTIONS.md` Q7, Q19 | Dẫn chứng code chưa trúng chỗ. Q7: chỗ chặn ≥ 2 thật ở `catalog/plan/plan-workspace.service.ts:116`, còn file đang dẫn là nơi khai hằng số. Q19: khi không có cờ, code trả khối `COLLECTOR_NOT_INSTALLED` (`acknowledgement.policy.ts:28`), không phải tên trạng thái `NOT_REQUIRED` | Sửa dẫn chứng nếu giữ câu |
| M-9 | Minor | Docx UC | `SaaS-Sentry_Use_Case_Description.docx` chưa sinh lại (báo cáo đã nêu) | Lượt sau |
| M-10 | Minor | `mainflows.md` 3.15 | Nhóm theo số QĐ (`QĐ-119`, `QĐ-120`) chứ không theo chủ đề như 3.1–3.14 | Chấp nhận. Nội dung 17 dòng đã đối chiếu từng mã `QĐ-119a`–`d`, `QĐ-120a`–`p`: đúng, không thêm luật |

## 3. Chỗ đã tự sửa (đều trong repo Docs, chưa commit)

1. `Decisions/project-decisions.md` `QĐ-129m`: thêm *(hay bất kỳ kỳ nào khác 12 tháng, kể cả bỏ trống)* và câu *Đổi **loại** gói `K1` năm sang `K2` không bị luật này chặn; quyền cũ khi đổi loại xử lý sao là nợ sau demo.* (I-2)
2. `Decisions/project-decisions.md` `QĐ-129f`: thêm *làm rõ bởi `QĐ-129m`* (M-2).
3. BRD 10.4 `SD-09` và Phạm vi 2.5 `SD-09`: thêm *đổi loại gói sang `K2` không bị chặn (quyền cũ khi đổi loại — nợ sau demo)* để giữ nhất quán với sổ.
4. `Requiments/mainflows.md:2035`: thêm *lượt 05/12/2026 thêm `BR-308` → `BR-324` ở nhóm 3.15 cho `QĐ-119`, `QĐ-120`* (M-1).

Sửa giữ nguyên kiểu xuống dòng của tệp. Đã chạy lại toàn bộ checker sau các chỗ sửa này (mục 4).

**Số hiệu `QĐ-129m` hợp lệ:** `QĐ-129` đang có `a` → `l`, nên `m` là chữ kế tiếp. Sổ đã có tiền lệ thêm chữ con vào nhóm cũ ở ngày sau (`QĐ-120p` 25/11 so với `QĐ-120a` 24/11), và D-7 cùng chủ đề gói hóa đơn kỳ. Bảng mục 2 (13/0/0), ghi chú `QĐ-129`, header và lịch sử mục 7 đều đã cập nhật. Nội dung sau khi sửa khớp quyết định Owner 05/12 và code `invoice-all`.

## 4. Checker (chạy lại sau các chỗ sửa ở mục 3, gốc `Docs`)

| # | Checker | Kết quả |
| --- | --- | --- |
| 1 | `flowkit.py check "specs/*.json"` | `summary: 31 ok / 0 fail` |
| 2 | `build_index.py --check` | `ok index.md` · `ok supporting-business-flows/index.md` · `ok open-items.md`; *Kiểm phủ: **đạt*** |
| 3 | `Diagrams/tools/check_links.py` | `ok links checked=594 anchors checked=117 broken=0` |
| 4 | `BE-UserStory/tools/check_links.py` cho mọi `.md` đổi (trừ `Research-AI`) | `checked 5891 relative links, 48 broken`: `99-tail` 36, `EP-04` 6, `EP-05` 1, `EP-07` 1, `EP-09` 1, `EP-15` 3. Bằng đúng bản `HEAD` (nợ cũ), 0 link hỏng mới |
| 5 | `build-conceptual-md.py --check`, `generate-logical-erd.py --check` | `khớp nguồn` · `khớp nguồn` |
| 6 | `check-erd-consistency.py` | `24 thực thể, 40 quan hệ — PASS` |
| 7 | `check-logical-erd.py` | `35 bảng, 57 quan hệ … — PASS` |
| 8 | `check-logical-erd-prisma.py` | `PASS` (34/35, bỏ qua `invoice_tasks` theo SPEC) |
| 9 | `test_check_erd_consistency.py`, `test_check_logical_erd.py` | `PASS` · `PASS` |
| 10 | `build_us.py --check` | `parity: OK`, stories 205, live 163, acs **2107** (= 2 095 + 13 − 1) |
| 11 | `us_tools.py check-refs` | `1294 node refs … 0 problems` |
| 12 | `uc_build.py --check` + `uc_check.py` | `parity: OK` · `checks: 123 failed: 0` |
| 13 | `build_fdd.py --check` | `ok FDD features=7 functions=26` |
| 14 | `build_context_diagram.py --check` | `ok CTX entities=10 flows=51` |
| 15 | `smgen.py check` | SM-01 9 giao điểm/0 lỗi; SM-02 → SM-07 0/0 |
| 16 | `check-rules.mjs --workspace` | `BE: 567 files, 4248 links, 0 errors` |

**Kết quả: XANH.** Số AC 2 107 khớp ở BRD §11, Phạm vi phần VII, US Phụ lục 3. Số 2 095 chỉ còn ở các dòng lịch sử, như vậy là đúng.

## 5. Nhận xét từng câu Owner

| Câu | Đề xuất | Lý do |
| --- | --- | --- |
| Q1 | **Giữ** | Code đã kiểm đúng: enum `licensing.prisma:128-137` không có *chờ chấp nhận*, `doneWhenFor` K2 = `MEMBER_ACTIVE`, tham số lời mời chỉ có định nghĩa. Khuyến nghị A hợp lý. Không ảnh hưởng demo |
| Q2 | **Giữ** | Code đúng: `markLeftRefusal` → `LAST_WORKING_DAY_AHEAD`, chỉ Super Admin ghi. Sổ không có luật tự chuyển. Khuyến nghị A hợp lý |
| Q3 | **Rút / viết lại** | Sai về code (I-1). BRD đã khớp. Chỉ sửa ghi chú SM-04 |
| Q4 | **Rút** | `QĐ-118e`: chỉ định *hiệu lực tới khi Super Admin gỡ hoặc gán IT phụ trách mới*. Sổ không có *tự kết thúc*, và ngụ ý A, khớp code `substituteUsable`. Sửa `US-01-17` luồng phụ theo sổ |
| Q5 | **Giữ** | Sổ không có *mục nợ 7 ngày lịch*. Câu hỏi thật. Khuyến nghị A hợp lý |
| Q6 | **Rút** | Đây là chuyện đặt AC ở Epic nào, không phải luật. Người sửa tự quyết (giữ `US-12-20` AC-11) và bỏ chữ *chờ Owner xác nhận chỗ đặt* trong AC-11 |
| Q7 | **Rút** | `QĐ-110k`: *IT nhập … ≥ 2 người* khi đăng ký thuê bao/tạo kho. Sổ đã trả lời A, khớp code `plan-workspace.service.ts:116`. Sửa `US-04-15` AC-2 |
| Q8 | **Giữ** | Sổ không có luật hoàn tiền sau *Thất bại*. Khuyến nghị C trước demo hợp lý |
| Q9 | **Rút** | `QĐ-111bb`: *phòng có trưởng phòng mà không nộp `BM-10`* ⟹ cờ *không nộp đề nghị*. Đúng ca phòng mới đã có trưởng phòng ⟹ `BASELINE_NO_PROPOSAL` |
| Q10 | **Giữ (nhẹ)** | Đổi trạng thái Story là quyết định phạm vi. `QĐ-131k` đã nghiêng về A/B. Có thể để người sửa đề xuất A |
| Q11 | **Rút** | `QĐ-116m`: *IT Admin **bật** cờ* (một chiều), khớp code. Sửa `US-09-10` AC-1 bỏ *tắt* |
| Q12 | **Giữ** | Sổ `QĐ-118i` (*sửa thuộc tính ⟹ mọi IT Admin*) lệch code `device-attributes.service.ts:93-110`. Đây là lệch thật. Khuyến nghị A hợp lý |
| Q13 | **Rút** | Tiền đề sai: sổ `QĐ-103y` đã ghi *vế (4) sửa bởi `QĐ-115k`, `QĐ-116aq`* và nội dung (4) đã viết theo luật mới. Chỉ cần sửa `US-12-19`/`US-12-06` theo sổ |
| Q14 | **Rút (thành nợ code)** | `QĐ-108g` là luật hiện hành. Code thiếu job xóa là nợ code sau demo, không cần Owner quyết lại |
| Q15 | **Giữ (nhẹ)** | Câu dọn dẹp tệp, nên để cuối |
| Q16.1 | **Giữ, ghi rõ** | `QĐ-131d` *bàn giao khi nghỉ việc vẫn đóng như cũ* nghiêng về A nhưng chưa nói thẳng. Nên hỏi dạng xác nhận A |
| Q16.2 | **Rút** | `QĐ-121f` đã ghi người nhận (người thụ hưởng + IT đang làm cho phòng, không có ⟹ Super Admin). *Chờ code xác nhận* chỉ là trạng thái hiện thực |
| Q16.3 | **Giữ** | Sổ `QĐ-115an` (tham số Finance sửa) lệch code (hằng số). Lệch thật |
| Q17 | **Giữ, ưu tiên** | `QĐ-121j`/`QĐ-97d` (03–04/12) mâu thuẫn `QĐ-114u`. Ảnh hưởng **lời trình bày demo 07/12** của vai Người duyệt chi |
| Q18 | **Giữ** | Sổ không có luật (L42) |
| Q19 | **Rút** | `QĐ-116m` (*`BM-06` vẫn ký mọi lần giao*, chỉ lần giao có cờ mới xác nhận) cộng `QĐ-131h` (*`BM-06` và thông báo theo dõi … cho mọi máy*) đã trả lời A. Liên quan kịch bản giao máy demo, nên sửa US theo A ngay |

**Ảnh hưởng demo 07/12:** Q17 (Người duyệt chi có hay không có *trang tổng quan*) nên hỏi trước demo. Q19 và Q11 đã có câu trả lời trong sổ, nên sửa US luôn. Các câu còn lại không chặn demo. Sau khi rút, còn **11 mục** (Q1, Q2, Q5, Q8, Q10, Q12, Q15, Q16.1, Q16.3, Q17, Q18; Q10/Q15 nhẹ).
