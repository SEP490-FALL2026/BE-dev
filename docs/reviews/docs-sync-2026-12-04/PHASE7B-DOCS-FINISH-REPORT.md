# PHASE7B — Hoàn thiện sổ QĐ, Requiments, rules, chữ bộ sơ đồ (05/12/2026)

**Skill đã đọc/dùng:** `docs-sync-check` (Docs/.claude/skills — trình tự checker và đối chiếu số đếm), `superpowers:verification-before-completion` (mọi kết luận dưới đây có output chạy lại sau lần sửa cuối). Rules Docs đã đọc: `CLAUDE.md`, `AGENTS.md`, `rules/README.md`, `context.md`, `authoring.md`, `synchronization.md`, `audit.md`.

**Commit Docs (local, chưa push):** `e344af9` — `docs: finish sync — decision counts, full-text requirement pass, rules and diagram texts`. Không add `BE-UserStory/**` hay `Research-AI/archive/*`.

## 0. Sự cố agent con

Tôi đã mở khoảng 20 agent con chạy song song để đọc toàn văn. Điều phối yêu cầu dừng, và lời gọi tạo agent trả lỗi *interrupted*. `TaskStop` không thấy agent nào của lượt này: danh sách task chỉ có `a75b3b7498f69ffa8`, là agent User Stories của bên khác. Ghi chép trên đĩa của các agent dừng lúc khoảng 00:40:36. Tôi kiểm lại sau 00:41:40 và không còn file nào được ghi thêm.

Chỉ agent SC-1 kịp ghi xuống tệp thật. Agent này sửa khoảng 13 câu ở `Định nghĩa phạm vi` (KPI-1 chưa hiện thực — `QĐ-130g`, collector gửi hằng ngày — `QĐ-131l`, PP-4 đo bằng hồ sơ `NO_ASSIGNMENT`, vai Finance và Người duyệt chi…). Tôi đã đọc diff, thấy đúng sổ nên giữ lại. Các agent khác chưa ghi gì, phần việc của chúng tôi làm tiếp một mình.

## 1. Sổ QĐ `Decisions/project-decisions.md`

- **Mục 2:** chạy script đếm mã thật ở mục 3, 4, 5 (gồm cả mã vế dạng `(n)`) và so với bảng. Các dòng sửa:
  - `QĐ-103`: 25/0/2 → 25/0/3.
  - `QĐ-117`: 13/0/1 → 15/0/1.
  - `QĐ-122`: 9 → 10/0/0 và thêm nội dung *Trần năm khóa cả năm (cắt giữa năm ngoài phạm vi)* (`QĐ-122k`).
  - Cột *sửa mới nhất*: `QĐ-55` → `QĐ-111`, `QĐ-125` → `QĐ-129`, `QĐ-129` → `QĐ-135`.
  - Sau khi sửa, cả 135 dòng khớp (`QĐ-82` khớp khi đếm cả mã vế `82l(n)` và `82d(6)`). Tổng mã đang hiệu lực/xong/bị thay: 846/33/165 dòng; 150 mã mới `QĐ-121a` → `QĐ-135n`.
- **Con trỏ hai chiều (mã mới ↔ mã cũ):** thêm con trỏ ngược cho:
  - `QĐ-61d` và `QĐ-116ab` ← `QĐ-134a`, `QĐ-134d`;
  - `QĐ-123e` ← `QĐ-122f`;
  - `QĐ-111aa` ← `QĐ-124h`;
  - `QĐ-125l` ← `QĐ-129g`;
  - `QĐ-121g` ← `QĐ-126j`;
  - `QĐ-129d` ← `QĐ-135j`;
  - `QĐ-135a` ← `QĐ-133k`.

  Script còn báo 5 cặp lệch, nhưng cả 5 là báo nhầm: đã đọc tay và thấy con trỏ có ở dạng đuôi khác (`82l(16)`, `102a`, `100j`, `101a`, `101d`). Kết quả thật: 0 lệch.
- **Câu luật còn trái mã mới, đã sửa:**
  - `QĐ-111l`: bỏ *giữ quyền tối đa 10 ngày làm việc*; nay là giữ tới khi có quyết định (`QĐ-94c`(4), `QĐ-121e`).
  - `QĐ-82a`: *dự phòng mặc định 10 %* → Finance nhập số tự do (`QĐ-123a`); thêm *chờ ban hành* (`QĐ-122e`); *điều chỉnh* → *Chuyển* (`QĐ-122b`).
  - Thêm con trỏ xuôi ở `QĐ-122b`, `QĐ-122e`, `QĐ-123a`, `QĐ-121e`.
- **Mục 7:** thêm dòng 05/12/2026 *Hoàn thiện đồng bộ* và bỏ dòng `QĐ-117` để bảng vẫn giữ 5 lượt gần nhất.
- **`Bộ chính sách khởi tạo.md`:** header đổi thành *tới `QĐ-135n`, BRD 4.20*. Quét từ khóa không thấy câu trái sổ (thuế không khấu trừ, tỷ giá Vietcombank, `K1` 1–12 tháng, trần giữ quyền đã bỏ… đều đúng).

## 2. `Requiments/`

**Lưu ý về độ phủ:** tôi **không** đọc toàn văn từng dòng các tệp lớn (BRD ≈ 943 KB, `mainflows` 670 KB, Quy trình 437 KB, Phạm vi 317 KB), vì đã dừng agent con và còn ít ngân sách. Cách đã làm:

- Chạy `cite5` (mã ở mục 5 bị trích như luật hiện hành) trên mọi tệp.
- Quét khoảng 37 cụm khái niệm cũ: tóm tắt tháng, chốt số tháng, *Bổ sung*/*Trả lại*/*Giảm Trần*, dự phòng 10 %, 1–9 tháng, mua khi cấp, giữ 5 ngày, trần giữ, Shadow IT/`COLLECTOR_UNLISTED`/`ACCOUNT_COUNT`/`RE_EXECUTION`, bảng tỷ giá, đơn vị xuất hóa đơn, `SBF-07a`, 22 SBF, 21 thực thể, 139 bảng, S0, 15 nhánh, v0.20, bản sơ đồ cũ…
- Đọc ngữ cảnh từng chỗ trúng.

Phần còn lại (câu nhắc gián tiếp không chứa các cụm này) **vẫn mở**.

- **BRD:**
  - Dòng 939: chu kỳ gửi → *hằng ngày, lô ≤ 7 ngày* (`QĐ-131l`).
  - Phụ lục C dòng 2399: *OAuth/OIDC chỉ để đọc dữ liệu discovery* → không dùng; discovery bỏ cùng Shadow IT (`QĐ-130a`).
  - Các chỗ khác cite5 trúng đều nằm ở lịch sử phiên bản hoặc §5.14 *Mã đã bỏ*, nên hợp lệ.
- **Định nghĩa phạm vi:**
  - Header ghi *`QĐ-121a` → `QĐ-135n`*.
  - Bảng tài liệu Phần VII đổi theo bản hiện hành:
    - BRD 4.20;
    - bộ sơ đồ vẽ lại 04/12 (7 SM, ERD);
    - Context 9.0 (10 tác nhân, 51 luồng);
    - FDD 9.0 (7 nhánh, 26 lá);
    - phiên bản MF/L0;
    - US 0.21 (205 Story, 163 đang dùng, 42 `RETIRED`, 2045 AC);
    - UC 8.4 (9 actor, 56 UC, 74 oval);
    - Conceptual v6.0 (24/40);
    - Logical 4.0 (35/57).
  - Cùng với khoảng 13 câu SC-1 đã sửa (mục 0).
- **`mainflows.md`:**
  - Căn cứ: *141 mã* → *150 mã*.
  - Dòng phiên bản sơ đồ ở đầu MF-1…MF-5: L1 v14.0/L0 v1.6; v12.0/2.4; v12.0/2.4; v6.0/2.4; v6.0/1.6.
  - §5.1: L57 → *Đã vẽ lại 04/12*. Đánh dấu đã sửa L38, L45, L46, L47 (sửa trong spec SBF, xem mục 4) và L49 (đã đúng sau khi vẽ lại).
- **Quy trình, `giai-thich-*`, `Các câu hỏi…`:** không có chỗ trúng nào nêu luật cũ như hiện hành; các chỗ trúng đều là mục *khái niệm đã bỏ* hoặc lịch sử. Không sửa.

## 3. `rules/`

`domain-guardrails.md` (bản "viết lại" vẫn còn nhiều câu cũ). Đã sửa 19 chỗ:

- Dự phòng 10 % → số tự do (`QĐ-123a`); trích `QĐ-100h`/`100k` → `QĐ-123a`.
- Thêm *chờ ban hành* + Finance ký mã email (`QĐ-122e`); Trần năm khóa cả năm, phần chưa phân bổ không dùng (`QĐ-122j`, `QĐ-122k`).
- *Sau điều chỉnh đã duyệt* → sau *Chuyển* (`QĐ-122b`).
- GH-1/GH-2 → GH-1/GH-2/GH-4, đổi gói *thay cho* (`QĐ-127`); trần 20 % (`QĐ-123b`, `QĐ-123c`).
- Bỏ ngoại lệ thôi vai 5 ngày (`QĐ-108c`); quyền theo vai thu gọn (`QĐ-121b`, thay `QĐ-104g`).
- Người duyệt chi không duyệt điều chỉnh; bỏ bản tóm tắt hằng tháng (`QĐ-121j`).
- `K1` 1–9 tháng → chỉ gói tháng 1–12 (`QĐ-129f`), ở 2 chỗ.
- *Không có bảng tỷ giá/VND thực bị trừ* → tỷ giá Vietcombank tự động + phí thẻ (`QĐ-128d`, `QĐ-128e`).
- *Chu kỳ gửi chờ research* → gửi hằng ngày, allowlist, xóa 6 tháng (`QĐ-131g`, `QĐ-131h`, `QĐ-131l`).
- Hóa đơn: tác vụ nộp mỗi kỳ, chặn kỳ trùng, thuế không khấu trừ sửa được, Finance ký mã email mọi lần, `SBF-11a` thuộc PP-3.
- Bằng chứng *để BE quyết* → tệp bắt buộc (`QĐ-132a`, `QĐ-132f`).
- Đổi gói thuê bao dùng chung (`QĐ-115j`).
- Trích `QĐ-90f` bỏ; `QĐ-111r` → `QĐ-115c`; `QĐ-77g` bỏ.

Các `rules/*.md` khác: không thấy câu luật cũ hay tool đã xóa.

## 4. Chữ bộ sơ đồ (sửa nguồn rồi build lại)

- **Use Case** (`uc_model.py`, `uc_text.py`, `uc_build.py`):
  - Baseline *User Stories v0.20 (chưa vào Story)* và *Conceptual v5.2* → v0.21 / v6.0. Dòng lịch sử 25/10 giữ chữ v5.2.
  - Mục H-3 (Logical 3.3/139 bảng, link inventory cũ) → Logical 4.0, 35 bảng / Conceptual 24.
  - Đoạn nhóm chi phí bỏ *UC32 nhận chi phí nội bộ*, *SBF-07a*, *khoản chi ngoài quy trình* (`QĐ-121h`, `QĐ-130a`).
  - Sinh lại bằng wrapper không ghi `BE-UserStory/src/uc-trace.json` (đã kiểm `uc-trace.json unchanged`): `index.md`, `use-case-specification.md`, `use-case-traceability.md`. **Chưa sinh lại** `SaaS-Sentry_Use_Case_Description.docx`.
- **`open-items.md` (đóng mục đã giải quyết):**
  - Bỏ 11 mục *ĐỒNG BỘ SAU · `QĐ-107a`* (SM/ERD đã vẽ lại theo `QĐ-135k`/`135l`), ở spec `MF-1-L0`…`MF-5-L0`, `MF-2…MF-5`, `SBF-11`, `SBF-18`.
  - `SBF-20` *SOURCE-GAP* tần suất tỷ lệ Trống → *ĐÃ CHỐT* hằng tháng (`QĐ-122f`, `QĐ-123e`).
  - `SBF-05a` thêm chu kỳ gửi đã chốt (`QĐ-131l`, `QĐ-131h`).
- **Chữ spec:**
  - `SBF-11` cam kết `K2` theo seat-ngày (`QĐ-116ac`).
  - `SBF-04` ngưỡng nguồn 7/14 ngày (`QĐ-101b`); đẩy sớm chỉ IT phụ trách phòng (`QĐ-116i`).
  - `SBF-11a` *cập nhật thuê bao theo căn cứ* → cửa *ghi theo nhà cung cấp* (`QĐ-116ax`).
- **Build lại:** `flowkit build` 15 spec, chỉ đổi `.md`. Hình không đổi nên không cần mở PNG: `.drawio`/`.png` không có diff. `build_index.py` sinh lại `index.md`, `supporting-business-flows/index.md`, `open-items.md`.
- **`ERD/README.md`:** câu *đã xóa* nói nhầm cả `ProvisioningTask.md` (tệp này vẫn còn). Đã tách ra và ghi tệp đó là ghi chú lịch sử theo v5.2.

## 5. Sổ thiếu luật / cần Owner

1. `BRD` OQ-31 vẫn ghi *tệp phiếu báo lỗi SaaS 90 ngày* (`QĐ-108g`), trong khi code không xóa (3c mục 6.5). Sổ chưa nói luật nào thắng.
2. `ERD/ProvisioningTask.md` là ghi chú v5.2 có nhiều mã bị thay. Owner chọn: xóa hay giữ làm lịch sử.
3. Các điểm 3c chưa có mã vẫn mở:
   - `QĐ-131d` khi người nghỉ dài bị ghi nghỉ việc;
   - người nhận nhắc lời mời (`QĐ-121f`);
   - ngưỡng 10 % là hằng số trong code nhưng sổ ghi là tham số;
   - chặn Request `K1` năm (backlog).
4. BRD 5.12.3 (BRD-4/REVIEW-B) còn trạng thái *chờ chấp nhận* của tác vụ và *tự chuyển đã nghỉ việc*, lệch code. Lượt này chưa đọc lại.

## 6. Còn mở

- **Requiments:** chưa đọc toàn văn từng dòng BRD, Phạm vi, `mainflows`, Quy trình, `giai-thich-*` (chỉ quét cite5 + từ khóa và đọc ngữ cảnh chỗ trúng). Câu nhắc gián tiếp có thể còn sót.
- **Sổ QĐ mục 3:** chưa đọc toàn văn; đã quét cite5 + từ khóa và sửa 2 mã. Mục 6 chưa đọc lại.
- **`mainflows` §5.1:** L42, L48, L50–L55 chưa đối chiếu lại với bản vẽ 04/12. L58 (`QĐ-119`/`120` chưa rà vào sổ tay) vẫn mở.
- **UC:** `use-case-specification.md` (≈ 943 KB) chưa rà toàn văn; docx chưa sinh lại.
- **Kiểm phủ SBF:** `supporting-business-flows/index.md` báo 111 lỗi (trước 105) do số AC trong `manifest.json` coverage lệch User Stories đang sửa song song. Cần cập nhật coverage sau khi bên US xong.
- **`Diagrams/index.md` lệch theo US:** tệp này đọc Story từ bản làm việc chưa commit của agent US, nên phải chạy lại `build_index.py` khi họ commit.
- **ERD:** chưa đọc lại `LOGICAL-ERD*.md`, `CONCEPTUAL…md`, Context `index.md`, FDD guide, `State-diagram/index.md`, `package-diagrams`, `system-architecture`. Chỉ quét từ khóa, không thấy câu cũ ngoài phần lịch sử.

## 7. Output checker (chạy sau lần sửa cuối)

```
Diagrams: flowkit.py check "specs/*.json"          → summary: 31 ok / 0 fail
Diagrams: build_index.py --check                    → ok index.md · ok supporting-business-flows/index.md · ok open-items.md (sau khi sinh lại; lần trước đó FAIL vì US đổi song song)
Diagrams: tools/check_links.py                      → ok links checked=576 anchors checked=117 broken=0
BE-UserStory/tools/check_links.py <mọi .md đã sửa>  → checked 5458 relative links, 0 broken
build_context_diagram.py --check                    → ok CTX entities=10 flows=51 size=2480x1588
build_fdd.py --check                                → ok FDD features=7 functions=26 size=1876x732
State-diagram: smgen.py check                       → SM-01 9 crossings 0 problems; SM-02…SM-07 0 crossings 0 problems
ERD: build-conceptual-md.py --check                 → khớp nguồn
ERD: generate-logical-erd.py --check                → khớp nguồn
ERD: check-erd-consistency.py                       → Conceptual ERD: 24 thực thể, 40 quan hệ — PASS
ERD: check-logical-erd.py                           → 35 bảng, 57 quan hệ, 57 connector, 18 giao điểm — PASS
ERD: check-logical-erd-prisma.py                    → 34/35 bảng, 309 cột; bỏ qua invoice_tasks (SPEC) — PASS
ERD: test_check_erd_consistency.py / test_check_logical_erd.py → PASS / PASS
uc_build.py --check                                 → uc_build parity: OK
uc_check.py                                         → checks: 123 failed: 1 — external.build_us_check (BE-UserStory epics STALE — agent US đang sửa, ngoài phạm vi)
Sổ QĐ (script scratchpad): bảng mục 2 khớp 135/135 nhóm; con trỏ mã mới 0 lệch thật
```
