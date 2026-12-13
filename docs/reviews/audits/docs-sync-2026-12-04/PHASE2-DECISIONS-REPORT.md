# Giai đoạn 2 — ghi `QĐ-121` → `QĐ-135` vào sổ quyết định (04/12/2026)

> **Skill đã đọc và dùng:**
>
> | Skill | Vai trò | Mục đích |
> | --- | --- | --- |
> | `docs-sync-check` (Docs `.claude/skills/docs-sync-check/SKILL.md`) | quy trình (theo bảng chọn skill, việc *Tài liệu Docs*) | biết chuỗi QĐ → BRD → … và các checker phải chạy sau khi sửa QĐ |
> | `agent-skills:documentation-and-adrs` | chuyên đề | giữ đúng quy ước sẵn có của sổ (mã, mục 3/5/6/7, ngoặc trích dẫn), không mở hệ mã thứ hai |
> | `superpowers:verification-before-completion` | kiểm chứng | mọi số đếm và kết quả checker dưới đây là output thật của lượt này |
>
> Rules Docs đã đọc: `CLAUDE.md`, `AGENTS.md`, `rules/README.md`, `rules/context.md`, `rules/authoring.md`, `rules/synchronization.md`, `rules/change-workflow.md`; `rules/domain-guardrails.md` chỉ đọc phần chạm tới (file 59 KB).
>
> **Đầu vào:** `OWNER-ANSWERS.md` (thắng mọi thứ ở M-1…M-16), `DECISION-INVENTORY.md`, `DOCS-SYNC-PLAN.md` §3.1. Nguồn gốc đã mở lại để kiểm: BE `coordinator/2026-12-03b/03c/03d/04b/DECISIONS.md`, `coordinator/2026-12-04b/SBF-REMAINING-v2.md`, `coordinator/2026-12-03/DECISIONS.md` (hóa đơn một chạm), `packages/plan-switch-2026-12-03/OPEN-QUESTIONS.md`, `packages/invoice-period-2026-12-04/SPEC.md` §8, `audits/budget-audit-2026-12-02/SPEC.md` (S3, S4, Q4/Q5), `packages/budget-review-v2-2026-12-03/DOCS-CHANGES.md`; code `REQUEST_PARTY.INELIGIBLE` (`git grep` trên worktree `coord-1204`).
>
> **Phạm vi:** chỉ sửa 2 file Docs `Decisions/project-decisions.md` và `Decisions/Bộ chính sách khởi tạo.md`. Không commit, không push. Không đụng `Research-AI/archive/*` (4 file đang xóa chưa commit vẫn nguyên trạng thái `D`).

## 1. Kết quả

| Hạng mục | Số |
| --- | --- |
| Mã mới `QĐ-121a` → `QĐ-135j` | **141** (inventory 147 − 6 chữ cái để trống, xem R-2) |
| Mã cũ sửa tại chỗ | **128** (101 sửa câu luật/tiêu đề + 27 chỉ thêm con trỏ *làm rõ/bổ sung/xác nhận bởi*) |
| Mã thay toàn bộ chuyển xuống mục 5 | **26** |
| Dòng bảng tra nhanh (mục 2) | +15 dòng mới; 41 dòng cũ đổi số đếm hoặc cột *Sửa mới nhất bởi* |
| Mục 6 | thêm 15 mã nhóm vào danh sách + 15 *Ghi chú `QĐ-121`…`QĐ-135`* (bảng ánh xạ mã tạm BE ở *Ghi chú `QĐ-121`*) |
| Mục 7 | thêm 1 lượt 04/12/2026 `QĐ-121` → `QĐ-135`, bỏ lượt `QĐ-116` (giữ 5 lượt) |
| Mục 1 | không đổi (điểm chờ Owner của R-1 đã gỡ sau khi Owner chốt — mục 6 dưới) |
| Header | "tới `QĐ-135` (ghi sổ 04/12/2026)"; hai hệ mã `QĐ-01` → `QĐ-135` |
| Bộ chính sách khởi tạo | bản **1.3 — 04/12/2026**, 39 câu sửa, thêm dòng lịch sử 1.3 |

Số mã mới theo số: 121 = 10 · 122 = 8 · 123 = 6 · 124 = 11 · 125 = 15 · 126 = 8 · 127 = 9 · 128 = 11 · 129 = 12 · 130 = 8 · 131 = 10 · 132 = 6 · 133 = 14 · 134 = 4 · 135 = 9.

Vị trí (xếp theo chủ đề của mã bị sửa, không dồn cuối file): 3.1 — `125o`, `129l`, `130a`, `134a`–`d`; 3.2 — `121b`, `126f`–`h`; 3.4 — `121d`, `121i`, `125a`, `b`, `d`–`k`, `m`, `n`; 3.5 — `126b`–`e`, `127a`–`i`, `129f`, `132a`–`f`; 3.7 — `121a`, `125c`; 3.8 — `122a`–`h`, `123a`–`f`, `124a`–`d`, `f`–`k`; 3.9 — `121e`, `130f`, `131a`–`f`, `k`; 3.10 — `121h`, `124e`, `125l`, `128a`–`h`, `129a`–`e`, `g`–`k`; 3.11 — `130b`–`e`, `h`; 3.12 — `121f`, `g`, `j`, `126j`, `130g`, `135b`, `e`–`g`, `i`, `j`; 3.13 — `128j`–`l`, `133a`–`n`; 3.14 — `121c`, `131g`–`i`; 3.15 — `135a`, `c`, `h`.

Nhãn *(sau demo)* (M-16): `121a`, `121c`, `121e` (ba nguồn hết hạn/hoàn trả/điều chuyển), `121f`; cùng các phần sau demo trong `127h`, `128j`, `129i`, `129k`, `131g`, `131i`, `134c`.

### 1.1 Mã cũ sửa tại chỗ (128)

- **Sửa câu luật/tiêu đề (101):** `21`, `24`, `29a`, `33a`, `39b`, `53b`, `53c`, `54c`, `61b`, `66o`, `75d`, `82d`, `82k`, `82l(12)`, `82l(16)`, `90a`, `90d`, `93d`, `94c`, `94g`, `94j`, `96b`, `96j`, `97a`, `97b`, `97c`, `97d`, `97f`, `97g`, `98g`, `98i`, `99h`, `100j`, `101d`, `102a`, `103b`, `103c`, `103d`, `103f`, `103i`, `103k`, `103l`, `103t`, `103u`, `103y`, `104a`, `104c`, `106b`, `106c`, `108a`, `110m`, `111ac`, `111ad`, `111ae`, `111ag`, `111aj`, `111an`, `111az`, `111ba`, `111i`, `111l`, `111u`, `111x`, `111y`, `112d`, `112e`, `114a`, `114aa`, `114aq`, `114ar`, `114c`, `114v`, `114y`, `115ai`, `115aj`, `115an`, `115ao`, `115at`, `115f`, `115h`, `115j`, `115l`, `115m`, `115p`, `115v`, `115x`, `116ao`, `116bc`, `116bg`, `116d`, `116h`, `116p`, `116q`, `117c`, `118c`, `118e`, `118g`, `118i`, `119b`, `119d`, `120h`.
- **Chỉ thêm con trỏ (27):** `34b`, `82n`, `103r`, `104f`, `104i`, `104k`, `111j`, `112a`, `115ae`, `115ah`, `116aa`, `116af`, `116ag`, `116ai`, `116aq`, `116as`, `116az`, `116b`, `116g`, `117i`, `117k`, `118b`, `118d`, `118f`, `119a`, `119c`, `120e`.

### 1.2 Chuyển xuống mục 5 (26)

| Mã cũ | Thay bởi | Ghi chú |
| --- | --- | --- |
| `104g`, `106f`, `117a`, `108c` | `121b` (quyền theo vai bản thu gọn) | M-3; R-1 Owner chốt 04/12 |
| `116r`, `116w` | `121c` | R-4 (vế (3) của `116r` giữ trong `121c`) |
| `49g` | `121h` | |
| `116z` | `121i` | |
| `100h`, `100k` | `123a` | |
| `114am` | `129a` | |
| `116ad`, `116al` | `129f` | quyền `K1` năm cũ chạy tiếp như lịch sử |
| `116k`, `116bd` | `130a` | |
| `96e` | `130a`, `130b` | R-3 |
| `33c`, `66ah`, `90f`, `98h`, `100s`, `100ae`, `103m`, `104j`, `106j`, `114t` | `130b` | R-3 |

## 2. Chỗ tôi phải tự quyết (Ruling)

| # | Điểm mơ hồ | Ruling | Lý do |
| --- | --- | --- | --- |
| R-1 | `121b` ghi "người giữ vai xin qua Request như mọi người" (04/12), nhưng `126h` (03/12, Q-A1 = A) giữ "Người duyệt chi **không** gửi Request"; `QĐ-93d`(2), `SoD-7`, `QĐ-39b`, `QĐ-103b` và code `REQUEST_PARTY.INELIGIBLE` đều chặn. Inventory không nêu mâu thuẫn này. | Ghi `121b` = **bỏ quyền theo vai cấp thẳng** (chắc chắn), chép nguyên câu Owner, **không** đổi luật bên của Request; ghi một **Điểm chờ Owner** ở mục 1. Bỏ mọi vế "quyền theo vai" ở `39b`, `93d`, `103b`, `103c`, `103d`, `103f`, `103u`, `106c`, `115f`, `115h`, `115ao`. | Đổi luật bên của Request là đổi quyền và `SoD` mà nguồn không nói rõ; rules cấm tự chọn bản tiện nhất. **Cần Owner chốt:** người giữ vai Super Admin/Người duyệt chi lấy phần mềm trả phí bằng cách nào. |
| R-2 | Inventory có 147 dòng, gồm vài dòng tự ghi "không cần mã". | **6 chữ cái để trống có chủ ý** (giữ chữ của inventory để không gãy tham chiếu ở giai đoạn sau): `122i` (giới hạn OTP — quyết định kỹ thuật của người code ở `OVERNIGHT-DECISIONS`, không phải Owner), `126a` (**trùng `QĐ-120p`**: cùng nguồn đợt 4), `126i` (mục tiêu demo, không phải luật — vào ghi chú `QĐ-126`), `128i` (SMTP — vận hành), `131j` (M-16), `135d` (M-12). Ghi danh sách này trong *Ghi chú `QĐ-121`*. | Sổ chỉ ghi luật của người thực sự quyết; không đánh số lại. |
| R-3 | Inventory ghi "sửa" `96e`, `103m`, `104j`; không nói gì về các mã khác chỉ mô tả `SBF-07a`. | Mã **chỉ** mô tả luồng `SBF-07a`/Shadow IT ⟹ mục 5 (`96e`, `33c`, `66ah`, `90f`, `98h`, `100s`, `100ae`, `103m`, `104j`, `106j`, `114t`, `116bd`). Mã có phần còn hiệu lực ⟹ sửa tại chỗ (`33a`, `53b`, `53c`, `54c`, `75d`, `82k`, `96b`, `96j`, `98g`, `98i`, `103k`, `103t`, `103y`, `111y`, `114aa`, `114ar`, `114v`, `115an`, `118c`). | `QĐ-130b`: `SBF-07a` không còn là luồng; chỉ bước đóng "Đã gỡ khỏi workspace" còn — đã ghi trong `130b`, `114aa`. Theo quy ước `QĐ-100f`, mã không còn luật hiệu lực thì xuống mục 5. |
| R-4 | Inventory ghi "sửa `QĐ-116r`"; nguồn (`SBF-REMAINING-v2.md`:16, DECISIONS 04/12:278) ghi "bỏ … định tuyến 4 điểm `QĐ-116r`, việc đổi email cho IT". | `116r` và `116w` xuống mục 5 (thay bởi `121c`); sửa `114c`, `118g`. | "4 điểm" là toàn bộ `116r`. **Hệ quả cần Owner biết:** vế (3) cũ "sửa ngày vào đã qua không tính lại chi phí" không còn mã — nếu muốn giữ thì cần một câu Owner. |
| R-5 | `129f` bỏ `K1` năm nhưng Q-5: quyền `K1` năm cũ chạy tiếp như lịch sử. | `116ad`, `116al` xuống mục 5 (Owner: "thành lịch sử"); các mã chỉ tả cách tính của quyền `K1` năm đã có (`116d`, `117c`, `120h`, `125c`, `104c`, `115m`) thêm câu "chỉ còn cho quyền `K1` năm có trước `QĐ-129f`"; mã quy định thời hạn khi xin mới (`103d`, `103f`, `103t`, `104a`, `106b`, `108a`, `111aj`, `111i`, `111l`, `116h`, `94c`) đổi thành `K1` 1–12 tháng. `111bg`, `116l`, `117f`, `117h`, `111w` để nguyên (cách tính cho quyền cũ). | Giữ luật cho dữ liệu cũ mà không còn khai gói năm mới. |
| R-6 | `129e` "hạn 5 ngày làm việc là hằng số" — áp cả hạn Finance xác nhận? | Chỉ áp **hạn nộp** (tác vụ và cờ) — đúng hằng số `INVOICE_DUE_WORKING_DAYS` ở SPEC hóa đơn kỳ; `115an` giữ hạn Finance xác nhận là tham số. | Không có nguồn đổi hạn xác nhận. |
| R-7 | Ngày `122f`, `122g` (inventory: 04/12; tệp nguồn `coordinator-2026-12-03d` ghi "03/12 lượt 4"). | Ghi "03–04/12/2026". | Mục đó chốt khuya, tệp lẫn mục 03/12 và 04/12. |
| R-8 | `124h` "giữ chặn đổi Cost Center khi còn cam kết" trái `QĐ-116ai`. | Ghi `124h` là **lệch code được chấp nhận là nợ** (Q4 = A), luật vẫn theo `116ai`; thêm con trỏ ở `116ai`. | Nguồn `budget-audit` SPEC: "giữ chặn …; ghi nợ" — không phải đổi luật. |
| R-9 | `127h` gồm điểm người viết SPEC tự quyết. | Ghi nguồn "người viết SPEC đề xuất, Owner không phản đối". | `rules/authoring.md` mục 5: ghi đúng người quyết. |
| R-10 | Bảng vị trí của `DOCS-SYNC-PLAN` §3.1 gom theo số. | Xếp **từng mã con** vào chủ đề của mã nó sửa (như sổ đã làm với `116`, `118`). | Quy ước sổ xếp theo chủ đề; dễ tra. |
| R-11 | Mục 7 chỉ giữ 5 lượt. | Một dòng cho cả lượt `QĐ-121` → `QĐ-135`; bỏ dòng `QĐ-116`. | Như đề xuất của `DOCS-SYNC-PLAN`. |
| R-12 | Inventory ghi sổ lưu CRLF. | **Giữ LF**: `git ls-files --eol` cho `i/lf w/lf`, `core.autocrlf=true`. | Không đổi kiểu xuống dòng của file. |
| R-13 | Tiêu đề 3.11 và chú giải T11 còn ghi "Ngoài quy trình". | Giữ tên, thêm hậu tố "thu hẹp bởi `QĐ-130` …"; dòng mục 5 dùng tên chủ đề cũ. | Không gãy các dòng mục 5 cũ dẫn tên chủ đề. |
| R-14 | Cột *Sửa mới nhất bởi* (mục 2). | Lấy số mới lớn nhất có chạm mã của nhóm, kể cả chỉ *làm rõ/xác nhận*. | Cách đơn giản, nhất quán. |
| R-15 | `QĐ-61b` "bốn tác vụ" không còn đúng sau `134b`. | Viết lại thành "Phạm vi mobile theo vai", giữ đánh số (1)–(4), dẫn `134b`–`134d`. | Câu cũ trái luật mới. |
| R-16 | `118e` "việc đang chờ chuyển sang người được chỉ định" vs `126f` "cả hai cùng làm được". | Giữ câu cũ, thêm vế làm song song (`126f`). | `126f` không nói đổi người nhận việc chờ. |

## 3. Tự kiểm (output thật)

- **Mã duy nhất / hai chiều** (script `verify2.py` trên file đã cài): 141 mã mới, không trùng mã cũ; con trỏ trong ngoặc *sửa/thay/làm rõ/bổ sung/ngoại lệ* hai chiều: **`mismatches 0`**. Mã được nêu mà không định nghĩa: chỉ 6 chữ cái để trống của R-2 (đều nằm trong *Ghi chú `QĐ-121`*). Trùng có sẵn từ trước: `QĐ-103t` ở mục 3 và `QĐ-103t`(7) ở mục 5 (dòng thay một phần, không do lượt này).
- **Grep khái niệm đã bỏ trong mục 3** (Shadow IT, `SBF-07a`, quyền theo vai, chi phí nội bộ, `K1` năm, 1–9 tháng, tóm tắt tháng, *Bổ sung*/*Trả lại*/*Giảm Trần năm*, chốt số tháng, dự phòng 10 %, trần giữ quyền, số tài khoản ở hãng, *Đơn vị xuất hóa đơn*): mọi lần còn lại là câu nói "bỏ/không còn/hết hiệu lực", luật cho quyền `K1` năm cũ, hoặc danh sách "Bỏ …" lịch sử (`103h`, `103n`, `118c`(4), `100r`). Còn chữ "chốt tháng 12" ở `116ac`, `117h` (nghĩa: lượt ghi seat-tháng tháng 12, không phải Finance chốt số) — để nguyên.
- **`node ../Code/BE-dev-software-license-management/scripts/check-rules.mjs --workspace`** (chạy từ Docs): `BE: 567 files, 4248 links, 0 errors`, exit 0. **Lưu ý:** `rules-check.config.json` (cả BE gốc lẫn worktree `coord-1204`) chỉ khai repo BE, nên lệnh này **không** kiểm Docs.
- **`python Diagrams/tools/check_links.py`**: `ok links checked=696 anchors checked=182 broken=0`, exit 0.
- **`python BE-UserStory/tools/check_links.py Decisions/project-decisions.md "Decisions/Bộ chính sách khởi tạo.md"`**: `checked 192 relative links, 0 broken`, exit 0.
- Không chạy `flowkit`, `check-erd-consistency.py` (lượt này không sửa sơ đồ/ERD).
- `git status --short` Docs: chỉ `M` 2 file `Decisions/`, cộng 4 file `Research-AI/archive/*` vẫn `D` như trước.

## 4. Bộ chính sách khởi tạo 1.3 — câu đã sửa

`POL-GEN` quy định 5, 7, ngoại lệ (bỏ quyền theo vai; cờ tài khoản máy bật tay); `POL-MF1` căn cứ, quy định 4 (GH-4, đổi gói), 5, 6, 9 (trần 20 %), 12, `1.2-06`, `1.6-05`, ngoại lệ; `POL-MF4` mục đích, vai trò, căn cứ (bỏ 10 % và chốt tháng), quy định 4, 6, 7, 9, 10, ngoại lệ, `4.7-05`; `POL-MF5` quy định 7 (`131f`); `POL-USAGE` quy định 2, 3, 9, ngoại lệ; `POL-SAAS` quy định 9, 12, 13, 14, ngoại lệ; *Đã chốt* 4; ghi chú trạng thái bỏ "dự phòng 10 %". Văn bản trong hệ thống phải đổi bằng nháp ⟹ xuất bản kèm căn cứ ban hành (Super Admin); bản seed BE `POL-MF4` đã sửa ở #158 L4 — các chính sách khác chưa.

## 5. Chưa xác minh / còn lại

- Chưa mở lại nguồn gốc từng dòng của `124`, `125`, `126b`–`e`, `128j`–`l`, `133`, `135` — dùng nội dung inventory. Đã tìm được một dòng trùng sổ cũ (`126a` = `120p`); có thể còn dòng `125`/`124` (nguồn DX 25–27/11) trùng một phần với `QĐ-120` chưa so hết.
- 27 chỗ thân câu của mã cũ có nhắc mã mới (vd. `103c` nhắc `127h`) không nhất thiết được mã mới nêu lại; chỉ con trỏ trong ngoặc được kiểm hai chiều.
- `104c`, `111w` vẫn dẫn `QĐ-116ad` (đã xuống mục 5) cho cách phân bổ của quyền `K1` năm cũ — cố ý (R-5).
- Bảng checklist `1.2-06`, `1.6-05`, `4.7-05` của Bộ chính sách đổi độ dài ô nên cột Markdown không còn thẳng hàng (vẫn hợp lệ); chưa chạy prettier.
- Trạng thái code ghi theo inventory (`origin/dev` `a5f4da87f`), không kiểm lại; sổ không ghi trạng thái code trừ nhãn *sau demo* và các lệch code đã được Owner chấp nhận (`122b` M-7, `124h`).
- R-1, R-4: Owner đã chốt ngày 04/12 — xem mục 6.
- BRD, Phạm vi, US, sơ đồ, ERD và Bộ chính sách trong hệ thống: giai đoạn sau.

## 6. Áp câu Owner chốt R-1, R-4 (04/12/2026, sau lượt đầu)

Chạy lại toàn bộ từ bản `HEAD` của hai file với các thay đổi dưới; số đếm không đổi (141 mã mới · 128 mã sửa tại chỗ · 26 mã xuống mục 5).

- **R-1 = giữ quyền theo vai bản thu gọn.** `QĐ-121b` viết lại *(sau demo)*: Super Admin và Người duyệt chi vẫn **không** gửi Request; IT Admin ghi thẳng quyền theo vai (hộp thư, công cụ liên lạc, seat admin workspace), căn cứ *theo vai*, cờ audit, **chỉ lấy từ kho sẵn có** (bỏ *mua khi cấp* theo căn cứ vai; kho hết ⟹ IT phụ trách thuê bao tăng seat theo cửa thường, chưa được thì báo); thôi vai ⟹ thu hồi theo hạn thường (bỏ giữ 5 ngày); chi phí về phòng người giữ, Người duyệt chi vào *Chưa phân bổ Cost Center*; không có cam kết; đối soát coi là có căn cứ; Super Admin xem danh sách. Thay `104g`, `106f`, `117a`, `108c` (dòng mục 5 ghi "bản thu gọn …").
  - Khôi phục vế quyền theo vai, trỏ `QĐ-121b`: `39b`, `93d`, `103b`, `103d`, `103f`, `103u`, `106c` (giữ tiêu đề và câu "không có khoản cam kết"). `103c` giữ như lượt đầu (bỏ ngoại lệ `108c` của GH-2, thêm GH-4). `115f`, `115h` giữ việc bỏ cửa mua cho quyền theo vai. `115ao`: loại cờ *nâng seat — quyền theo vai* bỏ vì quyền theo vai chỉ lấy từ kho. `116q` thêm nguồn thu hồi *thôi vai*.
  - `126h`: bỏ câu "Xem điểm chờ Owner…", thay bằng "Phần mềm họ cần là quyền theo vai bản thu gọn (`QĐ-121b`)".
  - `127i` trở lại nghĩa gốc Q-9: quyền theo vai không tính GH-4, không bị thu hồi qua đổi gói (bỏ câu "chỉ áp dữ liệu cũ" của M-3 vì quyền theo vai còn) — Ruling R-17.
  - Gỡ *Điểm chờ Owner* ở mục 1; sửa mô tả dòng `QĐ-121` ở mục 2, dòng lịch sử mục 7, *Ghi chú `QĐ-121`*, *Ghi chú `QĐ-127`*.
  - Bộ chính sách 1.3: `POL-GEN` và `POL-MF1` *Ngoại lệ* có lại quyền theo vai bản thu gọn (`QĐ-121b`, `QĐ-127i`); dòng lịch sử 1.3 sửa cho khớp.
- **R-4 = giữ.** `QĐ-121c` thêm: "Super Admin sửa **ngày vào đã qua** kèm lý do và căn cứ; **không tính lại** chi phí/quyền đã phát sinh (giữ vế (3) của `QĐ-116r`)"; dòng mục 5 của `116r` ghi vế (3) giữ trong `121c`.
- **Kiểm lại:**
  - Con trỏ hai chiều: `mismatches 0`.
  - Grep "bỏ quyền theo vai", "quyền theo vai cấp thẳng", "không còn quyền theo vai" trong sổ và Bộ chính sách: 0 dòng.
  - `python Diagrams/tools/check_links.py`: `ok links checked=696 anchors checked=182 broken=0`, exit 0.
  - `python BE-UserStory/tools/check_links.py` hai file: `checked 192 relative links, 0 broken`, exit 0.
  - Mục 1 của sổ trùng bản `HEAD`.
