# PHASE4-REVIEW-A — review độc lập + sửa: Context, FDD, Use case, ERD Conceptual/Logical, index (04/12/2026)

Reviewer: Opus (độc lập với G1/G4/G5). Căn cứ: sổ QĐ tới `QĐ-135n`, BRD 4.20, `OWNER-ANSWERS.md` (Luật vẽ 6 điểm), Prisma `Code/coord-1204/prisma/models`. Docs gốc `8088df4`. Không commit/push.

Skill đã đọc/dùng: `agent-skills:code-review-and-quality` (quy trình review, mức C/I/M), `superpowers:verification-before-completion` (chạy checker thật, mở PNG bằng Read trước khi báo). Mapping: không có `docs-sync-check`/`docs-auditor` trong phiên ⟹ đối chiếu QĐ/BRD bằng tay theo brief.

Mức: **C** = sai nghiệp vụ hiện hành/hỏng truy vết; **I** = lệch quan trọng, sơ đồ/tài liệu không khớp; **M** = nhỏ (bố cục, chữ).

## 1. Phát hiện và việc đã sửa

### Context diagram (`Diagrams/specs/CTX.json`, `context-diagram/tools/build_context_diagram.py` → sinh lại `.drawio`, `.png`, `index.md`)
| Mức | Phát hiện (bằng chứng) | Đã sửa |
| --- | --- | --- |
| C | `G32` nhãn hình **"Management Summaries & Monthly Digest"**, mô tả "bản tóm tắt hằng tháng" — trái `QĐ-121j` (bỏ tóm tắt tháng) | Nhãn → **Management Summaries & Quarter Reviews**; mô tả: trang tổng quan, đèn ngân sách, biên bản rà soát quý; src thêm `QĐ-121j` |
| C | `G09` "Bối cảnh nghiệp vụ khi phát hiện ngoài danh mục … FR-6.9(3)" — Shadow IT đã bỏ (`QĐ-130a`) | Nhãn → **Software List Proposals & Report Filters**; bỏ phần ngoài danh mục |
| I | `G53` còn ô *Đơn vị xuất hóa đơn* (bỏ theo `QĐ-133g`); thiếu tác vụ nộp hóa đơn mỗi kỳ | Bỏ ô; thêm nhiều dòng theo dạng hãng (`QĐ-128h`), tác vụ mỗi kỳ (`QĐ-129a`), chặn kỳ trùng (`QĐ-129h`) |
| I | `G17` "kỳ `K1` chưa có hóa đơn" + src `QĐ-114am` (bị `QĐ-129a` thay) | → tác vụ nộp hóa đơn mỗi kỳ (`QĐ-129a`, `QĐ-129d`) |
| I | `G12`, `G20` dẫn `QĐ-104g` (xuống mục 5 theo M-3) | → `QĐ-121b` (quyền theo vai bản thu gọn, sau demo) |
| I | `index.md` mục truy vết còn "`SBF-07a` (ngoài quy trình)", "`SBF-08` đối chiếu số seat của hãng" | Sửa nguồn sinh: `SBF-07a` không còn là luồng (`QĐ-130b`), `SBF-08` = kiểm soát thành viên workspace (`QĐ-130c`); mục 7 v9.0 ghi thêm các đổi nhãn |
Hình mở xem lại: 10 tác nhân, 51 luồng, dây không cắt khối/không giao nhau, nhãn không đè, không ký tự lạ (`&#` = 0). **Đạt 6/6.**

### FDD (`function-tree.json`, `build_fdd.py` → sinh lại `.drawio`, `.png`, guide)
| Mức | Phát hiện | Đã sửa |
| --- | --- | --- |
| I | Lá 6.4 "Confirm Invoices" lệch tên UC32 *Confirm Purchase Invoices*; mô tả thiếu ký mã email (`QĐ-128f`) | Đổi tên lá **Confirm Purchase Invoices**, mô tả + `QĐ-128f` |
| M | 6.3 dẫn `QĐ-129e` mà không dẫn `QĐ-129a` (tác vụ mỗi kỳ) | Thêm `QĐ-129a` |
| M | Hai danh sách lá bên trái (nhánh 5, 6) lệch mép trái nhau (G1 tự báo) | `build_fdd.py`: danh sách cột trái dùng chung một độ rộng ⟹ cùng mép trái |
| I | Truy vết FDD→UC: lá **3.3 Reclaim Old-Department Access không có UC** (index ghi 25/26) | `UC22`, `UC62` thêm `fdd 3.3` ⟹ **26/26** có UC đang vẽ |
Dạng hình: cây phân rã kiểu vòng (đúng mẫu hội đồng mà bộ đang theo — comment trong `build_fdd.py`), 7 nhánh/26 lá (`QĐ-135m` "khoảng 25"). Mở PNG: **đạt 6/6**.

### Use case (`tools/uc_model.py`, `uc_content/A.json`, `B.json`, `uc_check.py`, `test_uc_check.py`, `tools/README.md` → sinh lại catalog/spec/traceability/guide/index/function-trace/docx)
| Mức | Phát hiện | Đã sửa |
| --- | --- | --- |
| C | `UC21` còn luật **cửa *mua khi cấp* theo căn cứ vai** (`QĐ-117a`) và "thôi vai giữ 5 ngày" — `QĐ-121b` bỏ cả hai; `UC11`, `UC04`, `UC56` còn dẫn `QĐ-104g`/`QĐ-117a` (mục 5) | Viết lại theo `QĐ-121b`: chỉ lấy từ kho, không mua theo vai, thôi vai thu hồi theo hạn thường; bỏ `QĐ-104g`/`QĐ-117a` khỏi danh sách QĐ |
| C | `UC23` còn **ô *số tài khoản đang hoạt động ở hãng* (`ACCOUNT_COUNT`)** và **job đối soát connector** — bỏ theo `QĐ-130a` | Trigger/luồng lỗi viết lại: UC23 = lệch hóa đơn (`SBF-11a`, PP-3, `QĐ-129j`); thành viên không quyền sang UC42 (`QĐ-130d`); fdd → 6.3, 6.4 |
| I | **UC72 `MERGED → UC32`** dù chức năng bỏ hẳn (`QĐ-121h`) — G4 hỏi | **RETIRED** (như tiền lệ UC65/UC17: bỏ hẳn, không UC thay ⟹ RETIRED). Thêm `RETIRED_IN_V84` trong model; checker miễn luật "disposition merge ⟹ MERGED" cho mã này và buộc RETIRED; test đổi fixture sang UC70 |
| I | `UC79` *Detect Out-of-Catalog Use* còn DEFERRED; `UC78` *Import IdP Data (discovery)* còn DEFERRED — cả hai là Shadow IT (`QĐ-130a`); Story nguồn nay RETIRED | **RETIRED** cả hai |
| I | `UC49` *Change Subscription Plan* DEFERRED "F-16 chỉ thiết kế" — đổi gói nay có thật qua Request *thay cho* (`QĐ-127b`) | Giữ DEFERRED (Story `US-05-16` còn DEFERRED ở nguồn), lý do ghi rõ đổi gói nằm ở UC11 và sẽ gộp khi Story đổi |
| I | Story nguồn đổi song song (nhóm BE-UserStory): `US-12-11`, `US-12-14`, `US-07-06`, `US-13-02/03/04/05` RETIRED; Story mới `US-06-21`, `US-06-22`, `US-07-16`, `US-13-08`, `US-16-05`, `US-12-22` | Đồng bộ truy vết: UC73 → `US-12-21`; UC42 → `US-13-08`; UC82 + `US-06-21`; UC20 + `US-06-22`; UC21/UC22 + `US-07-16`; UC28/UC85 + `US-16-05`; UC29 + `US-12-22`; Story RETIRED ghi `na: RETIRED …` hoặc trỏ UC RETIRED |
| M | `tools/README.md` trạng thái còn v8.2 (73 oval, FDD 115/115) | Cập nhật v8.4: 74 oval, 58 association, 23 generalization; DEFERRED 4 / RETIRED 17 / MERGED 4; FDD 26/26 |
| M | Lý do RETIRED `UC57` nói "ca ngoài quy trình ở UC42" | Viết lại theo `QĐ-130b/c` |
**Điểm G4 hỏi — *Chuyển* gộp UC20/UC82:** giữ gộp ở mức đặc tả (UC20 = mục tiêu Finance, UC82 = mục tiêu trưởng phòng; Story mới truy vết vào đó), hình đã tách oval *Issue Budget Version*, *Transfer Budget Between Departments*, *Propose Budget Transfer* dưới *Manage Annual Budget* — đúng quy ước MC-21 "hình gom nhóm, đặc tả theo mục tiêu", không thêm mã UC khi đang có Story mới của nhóm khác. Tên UC20 dài (4 việc) là **M còn mở**.
Hình UC không đổi (mô hình hình không sửa): mở PNG — actor ngoài ranh giới, include/extend đúng chiều, 0 lỗi hình học. Kém nhỏ: «extend» *Review AI Approval Analysis → Review Access Need* sát nhau; dây Finance tới *Control Workspace Members* dài. **Đạt 6/6 (mức chấp nhận).**

### ERD
| Mức | Phát hiện | Đã sửa |
| --- | --- | --- |
| I | Conceptual: hộp *Budget Adjustment* ghi "Transfer or **top-up** of a budget" — *Bổ sung* bỏ (`QĐ-122b`, `QĐ-122j`) | → "Transfer between departments" |
| M | Hộp *Ghost-Seat Recommendation* thiếu dòng mô tả (23 hộp khác có) | Thêm "Idle seat to keep or revoke" |
| M | `test_uc_check` fail vì `conceptual_template.md` mất liên kết sang Use Case | Thêm câu dẫn UC trong mục *Cách đọc* (hộp = dữ liệu, việc người dùng = use case) |
| I (**còn mở**) | Logical: 57 dây, 18 giao điểm, nhiều dây dài vòng ngoài | Đã thử: ủ mô phỏng theo proxy (6 lượt, lưới 7×5 → 9×5) và leo đồi bằng router thật (3 lượt × 260 bước): giao điểm không giảm dưới 18 (proxy cho 19–23, ngắn hơn ~14 % nhưng không rõ hơn khi mở ảnh). **Không đổi bố cục.** Đề xuất (Owner quyết): tách Logical thành trang tổng quan + 3 trang module (Tổ chức/Yêu cầu/Cấp quyền · Danh mục/Mua sắm/Hóa đơn · Ngân sách · Usage/AI) |
Số bảng/quan hệ khớp `QĐ-135l` (24/40; 35/57), 3 bảng AI có, Contract chỉ ở Logical; Prisma 34/35 bảng khớp (`invoice_tasks` theo SPEC, chưa merge). Mở 2 PNG: Conceptual **đạt**; Logical **đạt mức tối thiểu, còn dày**.

### `Diagrams/index.md` (nguồn `tools/build_index.py`)
- **C**: dòng 3 ghi ERD "vẫn ở mức `QĐ-87` → `QĐ-92` … chưa đồng bộ"; bảng mục 1 dòng 5 cũng vậy; dòng **3c State Machines "Chưa có"** và câu "bộ cũ `State-diagram/` đã xóa" trong khi 7 SM nằm ở `State-diagram/`. ⟹ Sửa nguồn sinh: ERD "vẽ lại theo `QĐ-135l`", dòng 3c trỏ `State-diagram/index.md`. Truy vết nay **26/26** có UC đang vẽ.

## 2. Output checker (chạy lần cuối, sau mọi sửa)
```
build_context_diagram.py --check : ok CTX entities=10 flows=51 size=2480x1588
build_fdd.py --check             : ok FDD features=7 functions=26 size=1876x732
uc_build.py --check              : uc_build parity: OK
uc_check.py                      : checks: 123 failed: 1 — external.build_us_check (BE-UserStory/user-stories-and-epics.md STALE — nhóm BE-UserStory đang sửa)
                                   (external.us_check_refs đã hết lỗi ở lần chạy cuối; trước đó 49 → 28)
test_uc_check.py                 : Ran 87 tests — OK
build-conceptual-md.py --check   : khớp nguồn
check-erd-consistency.py         : Conceptual ERD: 24 thực thể, 40 quan hệ — PASS
generate-logical-erd.py --check  : khớp nguồn
check-logical-erd.py             : 35 bảng, 57 quan hệ, 57 connector, 18 giao điểm — PASS
check-logical-erd-prisma.py      : PASS (34/35; invoice_tasks bỏ qua — theo SPEC)
test_check_erd_consistency.py / test_check_logical_erd.py : PASS / PASS
build_index.py --check           : ok index.md · ok supporting-business-flows/index.md · ok open-items.md
check_links.py                   : ok links checked=578 anchors checked=117 broken=0
```

## 3. Còn mở / ngoài phạm vi
1. **Logical ERD dày** — xem đề xuất tách trang (Owner quyết, đổi dạng sản phẩm).
2. `uc_check` `external.build_us_check` — BE-UserStory phải chạy `build_us.py --write`; Story nguồn vẫn đang đổi: **chạy lại `uc_build.py` + `uc_check.py` sau khi nhóm BE-UserStory xong** (AC mới của `US-06-22` mới có AC-1→AC-2 lúc map).
3. `UC49` chờ `US-05-16` đổi trạng thái ⟹ gộp vào UC11 (MERGED).
4. Tên UC20 gộp 4 việc — nếu Owner muốn UC riêng cho ban hành/*Chuyển* thì tách mã mới theo `US-06-21`/`US-06-22`.
5. Nhóm khác: `supporting-business-flows/manifest.json` + `index.md` còn mã FDD cũ (vd "9.3 Confirm Invoices & Tax Lines") — nhóm SBF đổi sang FDD v9.0 qua `fdd-code-map-v8.json`.
6. `uc_build.py` ghi `BE-UserStory/src/uc-trace.json` (tệp sinh, thư mục nhóm khác) — có thay đổi theo truy vết mới.
7. Đã dừng 3 tiến trình python (PID 38768, 35476, 42160) là bộ tối ưu bố cục ERD của reviewer này chạy nền.
