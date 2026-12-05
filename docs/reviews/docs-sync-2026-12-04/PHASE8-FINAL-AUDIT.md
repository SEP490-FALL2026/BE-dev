# PHASE8-FINAL-AUDIT — audit cuối lượt đồng bộ `QĐ-121` → `QĐ-135` (05/12/2026)

**Skill đã đọc/dùng:** `docs-sync-check` (Docs `.claude/skills` — trình tự checker và đối chiếu số đếm; skill quy trình theo bảng của workspace cho việc *Tài liệu Docs*) · `superpowers:verification-before-completion` (mọi PASS dưới đây lấy từ lần chạy **sau** lần sửa cuối). Không tạo agent con hay fork nào. Rules đã đọc: Docs `CLAUDE.md`, `rules/README.md`, `context.md`, `audit.md`, `synchronization.md`, `domain-guardrails.md`. Đầu vào: `OWNER-ANSWERS.md`, `PHASE7A-US-FINISH-REPORT.md`, `PHASE7B-DOCS-FINISH-REPORT.md`, `coordinator-2026-12-04b/DECISIONS.md` (mục *Nợ sau demo — gói hóa đơn*), `SBF-REMAINING-v2.md` §2.

**Commit Docs (local, chưa push):** `8612392f` — `docs: final consistency audit after QĐ-121 → QĐ-135 sync` (18 tệp). Không add `Research-AI/archive/*` (4 tệp xóa vẫn để ngoài index như trước).

## 1. Checker (chạy sau lần sửa cuối, gốc `Docs`)

| # | Checker | Kết quả | Output thật |
| --- | --- | --- | --- |
| 1 | `Diagrams: flowkit.py check "specs/*.json"` | PASS | `summary: 31 ok / 0 fail` |
| 2 | `Diagrams: build_index.py --check` | PASS | `ok index.md · ok supporting-business-flows/index.md · ok open-items.md` |
| 2b | Kiểm phủ SBF trong `supporting-business-flows/index.md` | PASS (trước: **124 lỗi**) | `Kiểm phủ: đạt — mọi chức năng FDD, Story đang dùng và quy trình có đúng một nơi thể hiện…` |
| 3 | `Diagrams/tools/check_links.py` | PASS | `ok links checked=592 anchors checked=117 broken=0` |
| 4 | `BE-UserStory/tools/check_links.py` cho mọi `.md` đổi từ `3d26bd1` + cây làm việc | PASS (nợ cũ) | `checked 6491 relative links, 71 broken` — **cả 71** nằm ở mảnh nguồn `BE-UserStory/src/*.md` (00-head 19, 99-tail 36, EP-04 6, EP-15 3, EP-05/07/09 mỗi tệp 1) và `ERD/tools/conceptual_template.md` (4): link viết theo vị trí của tệp **sinh ra**, không phải của mảnh nguồn; số lượng và vị trí y hệt lần chạy đầu phiên (baseline 71). Tệp sinh (`epics/*.md`, `user-stories-and-epics.md`) 0 hỏng. Không có link hỏng mới. |
| 5 | ERD bước 2–3: `build-conceptual-md.py --check`, `generate-logical-erd.py --check` | PASS | `khớp nguồn` · `khớp nguồn` |
| 6 | ERD bước 5: `check-erd-consistency.py` | PASS | `Conceptual ERD: 24 thực thể, 40 quan hệ — PASS` |
| 7 | ERD bước 6: `check-logical-erd.py` | PASS | `35 bảng, 57 quan hệ, 57 connector, 18 giao điểm, bảng không nối: budget_review_periods, policies — PASS` |
| 8 | ERD bước 7: `check-logical-erd-prisma.py` | PASS | `34/35 bảng đối chiếu, 309 cột; bỏ qua (chưa merge dev, theo SPEC): invoice_tasks` |
| 9 | ERD bước 8: `test_check_erd_consistency.py`, `test_check_logical_erd.py` | PASS | `test_check_erd_consistency: PASS` · `test_check_logical_erd: PASS` |
| 10 | `build_us.py --check` | PASS | `parity: OK` — `stories 205, live 163, acs 2095` |
| 11 | `us_tools.py check-refs BE-UserStory/epics/*.md` | PASS | `checked 1294 node refs (908 active MF/SBF/CTX, 386 legacy WF/UF), 0 problems` |
| 12 | `uc_build.py --check` + `uc_check.py` | PASS | `uc_build parity: OK` · `checks: 123 failed: 0` (9 actor, 56 use case) |
| 13 | `build_fdd.py --check` | PASS | `ok FDD features=7 functions=26 size=1876x732` |
| 14 | `build_context_diagram.py --check` | PASS | `ok CTX entities=10 flows=51 size=2480x1588` |
| 15 | `State-diagram: smgen.py check` | PASS | SM-01 24 nút/40 cạnh/9 giao điểm/0 lỗi; SM-02…SM-07 0 giao điểm, 0 lỗi |
| 16 | `check-rules.mjs --workspace` | PASS | `BE: 567 files, 4248 links, 0 errors` |

Đối chiếu số đếm (bước 5 của skill): BRD 4.20 (header + lịch sử + §11) · Phạm vi 2.16 · sổ QĐ tới `QĐ-135n` (13 mã `QĐ-135`, `135d` để trống có chủ ý) + `QĐ-122k` · US 0.21: 205 Story / 163 đang dùng / 2 095 AC · 21 SBF · 7 SM · FDD 9.0 7 nhánh/26 lá · Conceptual 24/40 · Logical 35/57 · Context 10/51 · UC 8.4 9 actor/56 UC — khớp ở BRD §11, Phạm vi phần VII, `Diagrams/index.md`, `ERD/README.md`, index từng nhóm sơ đồ.

## 2. Bảng phát hiện

| # | Mức | File / mục | Bằng chứng | Trạng thái |
| --- | --- | --- | --- | --- |
| F1 | Cao | `Diagrams/supporting-business-flows/manifest.json` (`coverage`) — câu *"Kiểm phủ SBF 111 lỗi"* của 7B | `build_index --check` **ok** chỉ chứng minh tệp đã sinh lại; nội dung tệp sinh ghi *Kiểm phủ: 124 lỗi*: ma trận `coverage.fdd` còn theo FDD v8 (115 lá: thừa `2.4`…`15.7`), `coverage.stories` thiếu 7 Story mới, thừa 7 Story `RETIRED`, ~90 dòng sai trạng thái/số AC. **Kết luận: lỗi có thật**, không phải nhiễu do US sửa song song. | **Đã sửa:** ma trận FDD sinh lại theo FDD v9 (26 lá; đích = MF ở cột *Luồng hiện hành* + mọi SBF liệt kê lá); Story đồng bộ US 0.21 (thêm `US-01-17` OMIT/CONF, `US-06-21`→`SBF-11`, `US-06-22`→`MF-4`, `US-07-16` OMIT/TECH, `US-12-22`→`SBF-20`, `US-13-08`→`SBF-08`, `US-16-05`→`MF-5`); `build_index.py` nhận đích dạng danh sách cho lá FDD v9 (lá gộp nhiều chức năng). Kết quả: *Kiểm phủ: đạt*. |
| F2 | Trung bình | `function-tree.json` lá 1.4 *Handle SaaS Issue Reports* | Cột luồng ghi `SBF-15` (đánh giá phần mềm mới); đúng phải là `SBF-09` (manifest `SBF-09` liệt kê 1.4) | **Đã sửa** + nhánh 1 thêm `SBF-09`; sinh lại guide FDD (hình không đổi — cột này không vẽ). |
| F3 | Trung bình | `MF-1.md` mục *Hết Thời gian dùng* (nguồn `specs/MF-1.json`) | Còn *trần giữ quyền 10 ngày làm việc … hết trần ⟹ mở thu hồi* — trái `QĐ-121e` | **Đã sửa** ở spec, `flowkit build` lại (chỉ `.md` đổi). |
| F4 | Trung bình | `rules/domain-guardrails.md` (3 chỗ) | (a) trưởng phòng gửi *Request tiếp tục nhóm* — trái `QĐ-118c`; (b) *chỉ hiện trên trang tổng quan và bản tóm tắt* — trái `QĐ-121j`; (c) import hồ sơ đã nghỉ việc lịch sử ở `SBF-01` như luật — trái `QĐ-118c`(3); (d) câu `SBF-11a` thiếu vế `K2` vượt ngưỡng kể cả do tỷ giá (`QĐ-117l`) | **Đã sửa** cả 4. |
| F5 | Trung bình | BRD 4.20 `FR` (dòng 639, 1037) | Còn *chốt tháng 12* (khái niệm đã bỏ — `QĐ-122a`) | **Đã sửa** → *sau khi đóng năm* / *khi seat-tháng tháng 12 đã đủ* (`QĐ-124f`). |
| F6 | Trung bình | BRD §10.2 `OQ-03` | *ẩn họ tên … ở usage và phát hiện ngoài danh mục* — phát hiện ngoài danh mục đã bỏ (`QĐ-130a`) | **Đã sửa**. |
| F7 | Thấp | BRD §11 | *Sổ hiệu lực `QĐ-01` → `QĐ-109`*; *Logical khoảng 35*, *FDD khoảng 25 lá* | **Đã sửa** → `QĐ-135n`, số đếm thật của mọi tài liệu dẫn xuất. Dòng `OQ-31` thiếu ô *Nguồn* — đã tách. |
| F8 | Trung bình | Phạm vi 2.16 dòng 671 (nghiên cứu `LT`), dòng 995 (phần VII), mục 5.2, bảng *Năng lực bỏ* | *`K1` … quá 9 tháng bị từ chối* (trái `QĐ-129f`); *2045 AC* (thật 2 095); *BRD/US đồng bộ ở bước sau*; *Bảng tỷ giá → hóa đơn ghi số VND thực bị trừ* (thiếu `QĐ-128d`); *ND-5 mười vòng đời* (BRD 5.12.3 = bảy) | **Đã sửa** cả 5; thêm `QĐ-122k` (cắt ngân sách giữa năm ngoài phạm vi) vào mục 2.5. |
| F9 | Thấp | `mainflows.md` MF-4 *Câu hỏi hội đồng* — *Lãnh đạo muốn lấy bớt tiền giữa năm?* | Chưa nêu giới hạn `QĐ-122k` | **Đã sửa**. |
| F10 | Trung bình | US `EP-04` AC-8 (fork) | *phần lệch so với cam kết theo VND đi `SBF-11a`* — trái R-44 / `QĐ-117l` (chênh tỷ giá vào thẳng thực chi, `SBF-11a` chỉ khi lệch số lượng/đơn giá hoặc `K2` vượt ngưỡng 5 %); tiêu đề *ngoại tệ chỉ tham khảo* trái `QĐ-128d` | **Đã sửa** (cả tiêu đề). |
| F11 | Thấp | US `EP-03` Business rules (`QĐ-111ac`) | *dự phòng mặc định 10 %* — trái `QĐ-123a` | **Đã sửa**. |
| F12 | Thấp | US `EP-12` `US-12-21` AC-2 | Ghi chú *mốc chốt số tháng 06/2027 trong ví dụ đọc là …* — ví dụ đã viết lại, ghi chú thừa, không tự nhiên | **Đã sửa** (bỏ ghi chú). |
| F13 | — | Fork US (EP-01/03/04/05/07/12/16) | Đọc 16 AC mới fork ghi (`121g`, `124a`, `124b`, `124d`, `124i`, `125m`, `125n`, `125o`, `126f`, `128b`, `129j`, `130c`, `134a`, `135e`, `135f`, `135g`) + tiêu đề 39 AC viết lại + quét cụm luật cũ trên mọi dòng thân Story/AC được thêm | Đúng sổ, trừ F10–F12. Câu hơi thừa không sửa: `US-03-04` AC-41 (`QĐ-125m`) thêm vế *IT Admin mở màn bàn giao chỉ xem* (sổ không nói). |
| F14 | Trung bình | BRD §10 | Chưa có nợ sau demo | **Đã thêm** mục **10.4 *Nợ sau demo*** (`SD-01` → `SD-19`: 14 dòng gói hóa đơn + 5 việc flow phụ), mỗi dòng ghi hệ thống hiện xử lý an toàn thế nào; Phạm vi 2.5 thêm bảng *Giới hạn hiện hành — nợ sau demo* cùng mã. |
| F15 | Thấp | `State-diagram/index.md` SM-07 `g14`/`g15` | Nhãn *(QĐ-131d, after demo)*; sổ `QĐ-131d` **không** ghi *(sau demo)* và `SBF-REMAINING-v2` #10 ghi *đang làm trước demo (TV-C)* | **Còn mở** — sửa `sm_sm07.py` + render PNG + mở xem ảnh khi code TV-C merge (đổi nét đứt → liền). |
| F16 | Thấp | SM-02 vs BRD 5.12.3 | BRD có *chờ chấp nhận*; enum code không có (SM-02 đã ghi chú) | **Còn mở — Owner**: giữ luật BRD hay ghi *giai đoạn con của đang thực thi*. |
| F17 | Thấp | SM-05 vs BRD 5.12.3 | BRD: *đang bàn giao → đã nghỉ việc sau ngày làm việc cuối* (tự động); code chỉ đổi khi Super Admin ghi | **Còn mở — Owner** (7B mục 5.4). |
| F18 | Thấp | SM-04 `b03` | Code sinh phiên bản `APPROVED` mới từ *Chuyển*; BRD: *Chuyển* là bản ghi riêng, phiên bản bất biến | **Còn mở — Owner/BE** (liên quan `SD-10`/M-7). |
| F19 | Thấp | `Quy trình và chính sách theo main flow.md` | Chưa nhắc `QĐ-122k` ở `MF-4` | Còn mở (không có câu trái luật; chỉ thiếu). |

Phạm vi đã đọc toàn văn: BRD §1, §2, §10, §11, 5.12.3; Phạm vi phần II, V, VII; `mainflows.md` 5 mục *Câu hỏi hội đồng hay hỏi*; `State-diagram/index.md` (7 SM); `domain-guardrails.md`. Phần còn lại của BRD §3–5.6, `mainflows.md`, 5 tệp `MF-*.md`, Quy trình: **quét** cụm luật cũ (24 mẫu, lọc ngữ cảnh phủ định/lịch sử) và đọc ngữ cảnh mọi chỗ trúng — chưa đọc từng dòng. Hình không đổi ở lượt này nên không render.

## 3. Còn mở cho chat điều phối sau

1. **85 phát hiện audit US 25/11 chưa làm** (danh sách ở `PHASE7A-US-FINISH-REPORT.md` §2): EP01-3→7, 9→11 · EP02-1→5 · EP03-7, 8, 12→14, 16, 17, 19→21 · EP04-2→8, 14→16, 18→21 · EP06-1 (phần còn lại), 3, 5→8, 10, 11 · EP07-9, 11 · EP08-1→3, 5 · EP09-2→5, 8→12 · EP10-1→4 · EP11-1→4, 6 · EP12-1, 3, 4, 8, 9 (phần còn lại), 13→16, 20, 24, 26 · EP14-2→5.
2. **10 câu Owner của 7A**: EP01-8, EP03-18, EP04-9, EP04-12, EP06-4, EP06-9, EP08-4, EP09-6, EP09-7, EP12-12.
3. **Điểm Owner của 7B mục 5**: (1) `OQ-31`/`QĐ-108g` tệp phiếu báo lỗi 90 ngày nhưng code không xóa — luật nào thắng; (2) `ERD/ProvisioningTask.md` (ghi chú v5.2) xóa hay giữ lịch sử; (3) điểm 3c chưa có mã: `QĐ-131d` khi người nghỉ dài bị ghi nghỉ việc, người nhận nhắc lời mời (`QĐ-121f` — *chờ code xác nhận*), ngưỡng 10 % hằng số trong code nhưng sổ ghi tham số, chặn Request `K1` năm (nay là `SD-08`); (4) BRD 5.12.3 lệch code — F16, F17 (+ F18).
4. **`SD-09`** (gói `K1` năm cũ đổi kỳ 12 ⟹ 1 tháng): chưa có luật — cần Owner.
5. F15 (SM-07 nhãn *sau demo* của `QĐ-131d`) — đổi khi TV-C merge, render và xem PNG.
6. Story chưa đọc toàn văn ngoài phần fork: EP-08, 09, 10, 13, 15 (7A §4.3); `use-case-specification.md` chưa rà toàn văn; docx UC chưa sinh lại (7B).
7. `mainflows.md` §5.1 L42, L48, L50–L55, L58 chưa đối chiếu bản vẽ 04/12 (7B §6).
8. Manifest SBF: danh sách `stories` của `SBF-08`, `SBF-11` còn giữ mã `RETIRED` (`US-07-06`, `US-13-03`, `US-13-05`, `US-12-14`) — vô hại cho checker, dọn khi có lượt sửa SBF; `SBF-17`, `SBF-18` không liệt kê lá FDD nào (lá 1.3/2.2 chỉ trỏ MF).
9. Không push (Owner push).
