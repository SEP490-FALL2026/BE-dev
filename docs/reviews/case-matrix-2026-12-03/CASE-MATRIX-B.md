# Ma trận ca kiểm — Nửa B (nhân sự, sử dụng, thiết bị) — Giai đoạn 0 trước audit toàn hệ thống

> **Skill đã đọc/dùng (Skill Preflight):** `agent-skills:spec-driven-development` (process — tương đương gần nhất cho việc dựng bộ tiêu chí đo được từ nguồn nghiệp vụ; bảng skill `CLAUDE.md` không có hàng "ma trận ca kiểm", mapping ghi tại đây) — dùng để biến luật thành tiêu chí kiểm được, nêu giả định, đẩy điểm mơ hồ sang câu hỏi; `agent-skills:source-driven-development` (domain) — mỗi ca phải truy về một nguồn cụ thể (FR/QĐ/US/SPEC), nguồn im lặng thì không thành ca; `superpowers:verification-before-completion` (kiểm trước khi báo xong) — số đếm và cột "dấu vết test" sinh bằng script từ dữ liệu ca + `git grep` chạy trong lượt này, không ước đoán tay.
> **Không** sửa code, **không** commit, **không** chạy test. Không tạo subagent.

## 1. Phạm vi

- **Main flow:** `MF-2` nghỉ việc ⟹ thu hồi quyền · `MF-3` điều chuyển ⟹ điều chỉnh quyền · `MF-5` rà soát sử dụng ⟹ thu hồi ghost seat ⟹ điều chỉnh thuê bao.
- **Flow phụ:** `SBF-01`, `SBF-01a`, `SBF-02`, `SBF-04`, `SBF-04a`, `SBF-05`, `SBF-05a`, `SBF-08`, `SBF-09`, `SBF-10`, `SBF-13`, `SBF-16`, `SBF-18`.
- Nửa A (`MF-1`, `MF-4`, `SBF-03/03a/07a/11/11a/15/17/19/20`) **không** ở đây. Bước gọi sang flow Nửa A (vd. `SBF-07a`, `SBF-20`) chỉ ghi kết cục mà flow Nửa B nhìn thấy.
- Mục tiêu Owner 03/12: 100 % HAPPY, ≥ 90 % EXC xử lý đúng. Ma trận này là **mẫu số**. Ca gắn nhãn **TV2** (SPEC tool-vendor v2) **đếm mẫu số riêng** (cột *TV2* ở mục 4): gói tool-vendor/MF-5 là một trong **hai gói cuối làm trước Prompt 4+6** (Owner 03/12, BE `coordinator-2026-12-04/DECISIONS.md` — thay ghi chú *sau demo* của DEC-1202), nhưng SPEC TV2 chưa review và còn `OPEN-QUESTIONS`. Ca *chờ Q-x* giữ nhãn tới khi Owner chốt. *(Câu này sửa bởi reviewer 03/12 — xem mục cuối.)*

## 2. Nguồn đã đọc (thứ tự căn cứ: sổ QĐ → BRD → Định nghĩa phạm vi → US → sơ đồ; SPEC/DECISIONS mới hơn của BE thắng khi BRD chưa đồng bộ)

| Nguồn | Phiên bản / mốc | Phần đã đọc |
| --- | --- | --- |
| Docs `Decisions/project-decisions.md` | tới `QĐ-120` (25/11/2026); commit gần nhất chạm file `5c66a75`; Docs HEAD `9086745` (03/12) | mục 3 các mã `QĐ-62…120` dùng trong ma trận (trích theo mã) |
| Docs `Requiments/BRD …md` | **4.19 — 23/11/2026** (căn cứ `QĐ-01 → QĐ-119`) | `TC-1…TC-4`, `FR-4.5…4.12` (8 cổng `FR-4.9`), bảng 5.10, lịch sử 4.12/4.17 |
| Docs `Diagrams/main-workflows-activity-diagram/` | `MF-2` 11.4, `MF-3` 11.4, `MF-5` 5.6 (23/11) | mục 1–5, 9 |
| Docs `Diagrams/supporting-business-flows/` | `SBF-01` 2.2, `01a` 1.6, `02` 1.6, `04` 1.9, `04a` 1.2, `05` 2.2, `05a` 2.2, `08` 3.3, `09` 1.3, `10` 1.3, `13` 1.2, `16` 3.3, `18` 4.3 | mục 1, 3–5 |
| Docs `Research-AI/redesign-2026-11-21/SBF-CODE-INVENTORY-2026-11-25.md` | 25/11 | việc đợt 7 #1–#11 |
| BE `origin/dev` = `36f07b712` | 03/12 | `coordinator-2026-12-02/DECISIONS.md`, `coordinator-2026-12-03/DECISIONS.md`, `coordinator-2026-12-03/SBF-REMAINING.md`, `it-evidence-file-2026-12-03/SPEC.md` **2.3**, `tool-vendor-2026-12-02/v2/SPEC.md` **2.0** + `OPEN-QUESTIONS.md`, `src/cli/seed/fixture/shared-demo-v5/README.md` |
| BE `origin/docs/coordinator-2026-12-04` = `f82cf1f34` | 03/12 (chat điều phối thứ hai) | `coordinator-2026-12-04/DECISIONS.md` (bỏ nhắc/thu lời mời; mục tiêu 100 %/90 %) |

Không đọc đầy đủ: `Quy trình và chính sách theo main flow.md`, `mainflows.md`, `Định nghĩa phạm vi & nghiệp vụ.md`, `Bộ chính sách khởi tạo.md`, `BE-UserStory/epics/EP-*.md` (4 MB) — AC được dẫn theo mã `US-xx-yy AC-n` **như sơ đồ/BRD trích**, chưa mở từng AC gốc. Thư mục `Diagrams/State-diagram/` rỗng. Đây là giới hạn của ma trận (mục cuối).

## 3. Quy ước cột

| Cột | Nghĩa |
| --- | --- |
| `ID` | `<flow>-<H\|E>-<số>`; `MF2`, `MF3`, `MF5`, `S01`, `S01a`, `S02`, `S04`, `S04a`, `S05`, `S05a`, `S08`, `S09`, `S10`, `S13`, `S16`, `S18` |
| Bước | Mã bước ở bảng *Bước nghiệp vụ* của flow đó |
| Loại | `HAPPY` / `EXC` |
| Kết quả đúng | Trạng thái, mã lỗi (khi nguồn hoặc code có tên — tên code ghi kèm "mã code"), thông báo, audit |
| Nguồn | Bắt buộc. `SPEC` = BE `it-evidence-file-2026-12-03/SPEC.md` 2.3; `TV2` = BE `tool-vendor-2026-12-02/v2/SPEC.md` 2.0; `DEC-1202/1203` = BE `coordinator-2026-12-0x/DECISIONS.md` |
| Ưu tiên | `P1` demo chắc chắn đi qua · `P2` · `P3`; *chờ Q-x* = phụ thuộc câu hỏi mở của TV2 hoặc mục 6 |
| Seed v5 | Có trên `shared-demo-v5` theo README (`origin/dev`): `có: <mã người/máy/phiếu>` · `một phần` · `không` · `chưa` (chờ gói) · `—` (ca EXC không dựng sẵn; tái hiện bằng thao tác) |
| Dấu vết test | Sinh bằng `git grep -l -E --all-match -e <mẫu…> origin/dev -- test 'src/**/*.spec.ts'` với mẫu riêng từng ca. **Chỉ ước lượng**: `có` = có file chứa đủ các mẫu và ít nhất một mẫu là mã lỗi/audit hoặc route; `có?` = chỉ khớp từ chung (dễ trúng giả); `không thấy` = không file nào (có thể do mẫu chưa trúng tên). Không mẫu nào chứng minh ca được assert. Flow `SBF-10` thêm mẫu route bắt buộc `personal-data\|correction-request` vì chưa có route. Ca `[R]` (reviewer thêm) ghi `chưa đo` — chưa chạy mẫu grep |
| `[R]` ở cột Mô tả | Ca do reviewer độc lập thêm từ nguồn người viết chưa đọc (AC gốc `EP-*.md`, QT theo main flow, Bộ chính sách khởi tạo); ID tiếp nối dãy của flow |

## 4. Tổng hợp số ca

| Flow | HAPPY | EXC | Tổng | P1 (H/E) | P2 (H/E) | P3 (H/E) | TV2 (H/E) | [R] thêm (H/E) | Test: có | Test: có? | Test: không thấy | Test: chưa đo |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| MF-2 | 29 | 41 | 70 | 15/5 | 10/26 | 4/10 | 0/0 | 8/10 | 44 | 6 | 2 | 18 |
| MF-3 | 22 | 34 | 56 | 8/2 | 7/21 | 7/11 | 0/0 | 6/6 | 23 | 18 | 3 | 12 |
| MF-5 | 24 | 38 | 62 | 8/5 | 9/19 | 7/14 | 3/9 | 4/4 | 27 | 16 | 11 | 8 |
| SBF-01 | 10 | 12 | 22 | 0/0 | 5/1 | 5/11 | 0/0 | 0/1 | 13 | 7 | 1 | 1 |
| SBF-01a | 8 | 15 | 23 | 2/0 | 4/7 | 2/8 | 0/0 | 0/0 | 17 | 5 | 1 | 0 |
| SBF-02 | 6 | 8 | 14 | 0/1 | 3/1 | 3/6 | 0/0 | 0/0 | 8 | 5 | 1 | 0 |
| SBF-04 | 7 | 21 | 28 | 2/9 | 2/7 | 3/5 | 0/0 | 2/2 | 14 | 9 | 1 | 4 |
| SBF-04a | 6 | 12 | 18 | 2/2 | 2/5 | 2/5 | 0/0 | 0/0 | 12 | 5 | 1 | 0 |
| SBF-05 | 9 | 12 | 21 | 3/1 | 1/5 | 5/6 | 0/0 | 1/0 | 13 | 6 | 1 | 1 |
| SBF-05a | 10 | 13 | 23 | 2/1 | 3/5 | 5/7 | 0/0 | 3/5 | 11 | 2 | 2 | 8 |
| SBF-08 | 7 | 9 | 16 | 1/0 | 4/4 | 2/5 | 2/1 | 0/0 | 9 | 1 | 6 | 0 |
| SBF-09 | 13 | 14 | 27 | 3/2 | 7/3 | 3/9 | 0/0 | 4/2 | 6 | 11 | 4 | 6 |
| SBF-10 | 6 | 9 | 15 | 0/0 | 2/1 | 4/8 | 0/0 | 0/0 | 0 | 0 | 15 | 0 |
| SBF-13 | 8 | 15 | 23 | 3/1 | 1/6 | 4/8 | 0/0 | 1/4 | 8 | 10 | 0 | 5 |
| SBF-16 | 5 | 8 | 13 | 1/1 | 2/2 | 2/5 | 0/0 | 0/0 | 6 | 7 | 0 | 0 |
| SBF-18 | 11 | 16 | 27 | 4/2 | 5/10 | 2/4 | 0/0 | 1/2 | 19 | 3 | 2 | 3 |
| **Tổng** | **181** | **277** | **458** | 54/32 | 67/123 | 60/122 | 5/10 | 30/36 | 230 | 111 | 51 | 66 |
| **Mẫu số lõi** (trừ TV2) | **176** | **267** | **443** | | | | | | | | | |

Ghi chú đếm (bảng sinh bằng script `apply_review_b.py` đọc lại mọi dòng ca, không đếm tay): ca có nhãn **TV2** trong cột Mô tả là `MF5-H-018…020`, `MF5-E-026…034`, `S08-H-005`, `S08-H-006`, `S08-E-006` (15 ca) — đếm riêng; `S08-H-007` (`RE_EXECUTION`, việc #6) thuộc gói tool-vendor nhưng nguồn là `US-07-07`/`QĐ-62b`, không phải SPEC TV2 ⟹ nằm trong mẫu số lõi; ca *chưa có code* đã biết: `SBF-10` (toàn bộ), `S09-H-008`, `S02-H-002`, `S01-H-007`, `S01-E-009`, `MF5-E-024`, `S18-E-012` (phần nguồn khác), mọi ca `EVIDENCE_FILE_REQUIRED` (SPEC 2.3 chưa merge).

## MF-2 · Nghỉ việc ⟹ thu hồi quyền

Nguồn chính: Docs `Diagrams/main-workflows-activity-diagram/MF-2-offboarding-access-reclaim.md` v11.4; `QĐ-110a…f/h`, `QĐ-114aj/al`, `QĐ-115w`, `QĐ-116j/s/u`, `QĐ-118d/e/k`, `QĐ-120n`; BE `it-evidence-file-2026-12-03/SPEC.md` 2.3 (bằng chứng có tệp). Bước gọi `SBF-13`, `SBF-16`, `SBF-18` có ca riêng ở các mục đó.

**Bước nghiệp vụ**

| Bước | Actor | Việc | Trạng thái trước | Trạng thái sau |
| --- | --- | --- | --- | --- |
| B1 | Super Admin | Xác minh nguồn tin → `SBF-13` | — | — |
| B2 | Super Admin | Ghi nghỉ việc 4 ô (ngày cuối/chặn ngay, căn cứ, kế nhiệm) | Đang làm / nghỉ dài | Đang bàn giao (`HANDING_OVER`); hồ sơ mở |
| B3 | Super Admin | Kế nhiệm khi người nghỉ là trưởng phòng | — | Kế nhiệm hiệu lực ngày sau ngày cuối |
| B4 | Hệ thống | Liệt kê quyền, Request mở, trách nhiệm, máy; sinh việc thu máy | — | Việc thu máy mở |
| B5–B6 | Hệ thống | Rẽ chặn ngay / chờ hết ngày làm việc cuối | — | Tới mốc chặn |
| B7 | Hệ thống | Mốc chặn: chặn đăng nhập + credential, tự hủy Request mở, không cấp mới | Đang bàn giao | Bị chặn; Request `CANCELLED`; máy *Chờ thu* |
| B8 | IT phụ trách phòng | Chặn tài khoản công ty (1a), khóa hộp thư (1b) | — | (1a)/(1b) đã ghi |
| B9 | IT phụ trách phòng | Mở tác vụ thu hồi ≤ 1 ngày LV, thực thi theo kiểu cấp (`SBF-18`) | Quyền đang gán | Quyền thu hồi; seat *Trống* |
| B10 | Hệ thống | Tự đóng hồ sơ | Hồ sơ mở | Hồ sơ đóng |
| Song song | Super Admin / IT | Chuyển *đã nghỉ việc*; thu máy; `SBF-16` | — | Không chặn đóng |

**Ca kiểm**

| ID | Bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `MF2-H-001` | B2 | HAPPY | Ghi nghỉ việc có ngày làm việc cuối (tương lai), căn cứ một ô chữ | Nhân viên *đang bàn giao*; IT phụ trách phòng nhận thông tin tối thiểu (loại, ngày cuối); audit ghi hồ sơ | `QĐ-110a`, `QĐ-87b`, MF-2 B2 | P1 | có: DES3, ITA3, FIN2 | có (4 file; vd `personnel-file-hooks.integration-spec.ts`) |
| `MF2-H-002` | B2/B5 | HAPPY | Ghi **chặn ngay** | Ngày làm việc cuối = ngày ghi; chặn đăng nhập trong ngày; SA chuyển *đã nghỉ việc* được ngay; kế nhiệm hiệu lực hôm sau | `QĐ-110b`, `QĐ-96c` | P1 | có: ENG4, ENG6 (`BLOCK_NOW`) | có (36 file; vd `abrupt-departure.steps.spec.ts`) |
| `MF2-H-003` | B2 | HAPPY | SA xem trước tác động trước khi lưu | Hiện quyền, Request mở, trách nhiệm; không ghi gì | MF-2 B2 (`QĐ-110` mục G2) | P2 | không | có (3 file; vd `impact-preview.http-spec.ts`) |
| `MF2-H-004` | B3 | HAPPY | Người nghỉ là trưởng phòng, SA chỉ định kế nhiệm trong form | Lưu được; kế nhiệm hiệu lực ngày sau ngày cuối; việc chờ sang kế nhiệm ở `SBF-16`, hạn không đặt lại | `QĐ-110h` | P2 | không | có? tên chung (20 file; vd `abrupt-departure.steps.spec.ts`) |
| `MF2-H-005` | B4 | HAPPY | Liệt kê quyền `K1`/`K2`/`K4`/`K5` kèm *lưu ý trước khi thu hồi*, Request mở, trách nhiệm, máy | Hai danh sách tách riêng; không đổi trạng thái mục nào | MF-2 B4, `QĐ-103g`, `FR-1.9` | P1 | có: ENG6 (`GET …/rights` 2 quyền) | có (2 file; vd `my-software.http-spec.ts`) |
| `MF2-H-006` | B4 | HAPPY | Ghi hồ sơ khi người nghỉ đang giữ máy công ty | Mỗi máy một việc thu máy cho IT phụ trách phòng người nghỉ, hạn = ngày làm việc cuối | `QĐ-115w`, `QĐ-116j` | P1 | có: ENG6 (SV-NEW-0005), ENG4 | có (1 file; vd `device-return-task.service.spec.ts`) |
| `MF2-H-007` | B6–B7 | HAPPY | Hết ngày làm việc cuối (nhịp có báo trước) | Hệ thống tự chặn đăng nhập + credential thiết bị, không phụ thuộc trạng thái *đã nghỉ việc* | `QĐ-96j`(1), `QĐ-110b`, `BR-45.9` | P1 | một phần: DES3/ITA3 (ngày LV thứ 3) | có (13 file; vd `provisioning-grant.policy.spec.ts`) |
| `MF2-H-008` | B7 | HAPPY | Mốc chặn với Request còn mở chưa có tác vụ cấp | Request tự hủy lý do *người thụ hưởng nghỉ việc*, giải phóng cam kết chưa chi | `QĐ-110d` | P1 | có: ENG6 R52 (sau lượt quét) | có (7 file; vd `shared-demo-v5-usage.spec.ts`) |
| `MF2-H-009` | B7 | HAPPY | Mốc chặn với Request có tác vụ cấp đang chạy | Không tự hủy; thành việc của IT phụ trách phòng: đối chiếu nhà cung cấp rồi đóng (`accessRequestCancelForDeparture`) | `QĐ-110d`, `QĐ-118d` | P2 | không | có? tên chung (28 file; vd `it-admin-dashboard.service.spec.ts`) |
| `MF2-H-010` | B7 | HAPPY | Lần giữ máy tại mốc chặn | Lần giữ đóng; máy còn việc thu mở = *Chờ thu* (không giao, không kích hoạt khóa mới); đăng ký kết thúc, credential thu hồi | `QĐ-116s`, `QĐ-116j`, `FR-4.18` | P1 | có: LAP-26-0004, LAP-26-0005 | có (17 file; vd `activation.service.spec.ts`) |
| `MF2-H-011` | B8 | HAPPY | IT ghi (1a) chặn tài khoản công ty kèm ≥ 1 tệp | Ghi người + thời điểm; ghi chú tùy chọn (`NULL` khi rỗng); audit có `evidenceDocumentIds` | `QĐ-110b`, `QĐ-77i`, SPEC it-evidence B1/B2, EF-B | P1 | có: ENG4 (đã khóa), ENG6 (demo) | có (7 file; vd `block-moment.job.spec.ts`) |
| `MF2-H-012` | B9 | HAPPY | IT mở tác vụ thu hồi sau chặn (`POST …/revocations` kèm `accountLock`) | Mỗi quyền một tác vụ `QUEUED` nguồn nghỉ việc, hạn ≤ 1 ngày LV sau mốc chặn | `QĐ-110c`, `QĐ-98g` | P1 | có: ENG6 (demo), ENG4 (3 tác vụ) | có (10 file; vd `offboarding-change.mapper.spec.ts`) |
| `MF2-H-013` | B8 | HAPPY | Người **không** có `K1`: khóa hẳn hộp thư (1b) ngay, kèm ≥ 1 tệp | (1b) ghi; là một điều kiện tự đóng | `QĐ-114g`, `QĐ-110e`, SPEC B3 | P1 | có: ENG6 (sau K1) / ENG4 | có (6 file; vd `departure-closure.job.spec.ts`) |
| `MF2-H-014` | B9 | HAPPY | Hoàn tất thu hồi `K1` biến thể nghỉ việc: đủ 6 bước checklist + ≥ 1 tệp | Tác vụ hoàn tất; (1b) khóa hộp thư ghi sau cùng; `K1` không về kho | `QĐ-111az`, `QĐ-110b`, SPEC P7 | P1 | có: ENG6 ChatGPT Plus | có (15 file; vd `provisioning-k1-checklist-grant.policy.spec.ts`) |
| `MF2-H-015` | B9 | HAPPY | Hoàn tất thu hồi `K2`/`K4` + ≥ 1 tệp | Seat/license về kho *Trống*; chi phí từ ngày thu hồi vào *Chi phí seat/khóa Trống* | `QĐ-103k`, `QĐ-115l`, `QĐ-115n`, SPEC P4 | P1 | có: ENG6 Google Workspace, ENG4 Figma/GitHub | không thấy |
| `MF2-H-016` | B10 | HAPPY | Đủ ba điều kiện: *đã nghỉ việc* + mọi tác vụ thu hồi hoàn tất + (1b) đã ghi | Hệ thống tự đóng hồ sơ; việc thu máy và `SBF-16` chưa xong **không** chặn | `QĐ-110e`, `QĐ-114al`, `QĐ-115w` | P1 | có: ENG6/ENG4 (sau demo) | có (3 file; vd `departure-closure-chain.integration-spec.ts`) |
| `MF2-H-017` | Song song | HAPPY | SA chuyển *đã nghỉ việc* (nhịp có ngày cuối) | Trạng thái *đã nghỉ việc*; xóa ảnh đại diện + SĐT công việc; hồ sơ giữ | `QĐ-110f`, `QĐ-111av` | P2 | một phần: DES3/ITA3/FIN2 sau mốc | có (3 file; vd `offboarding-departure.integration-spec.ts`) |
| `MF2-H-018` | Thu máy | HAPPY | IT ghi *Đã nhận* việc thu máy kèm ≥ 1 tệp | Máy về kho; ghi tình trạng, gỡ phần mềm theo account (ghi chú tùy chọn kể cả *không gỡ được*); quyền gắn máy ở lại máy | `QĐ-115w`, `QĐ-116x`, `QĐ-115v`, SPEC H2 | P1 | có: SV-NEW-0004/0005 | có (6 file; vd `device-receipt.service.spec.ts`) |
| `MF2-H-019` | Thu máy | HAPPY | IT ghi *Không thu được* kèm ≥ 1 tệp | Máy ngừng dùng kiểu *Mất*; IT quyết từng khóa theo máy | `QĐ-115w`, `QĐ-115s`, SPEC H4 | P2 | không | có (7 file; vd `return-task-completion.service.spec.ts`) |
| `MF2-H-020` | B9 | HAPPY | Seat đã có tác vụ thu hồi đang chạy từ nguồn khác | Vẫn được chọn; **cộng lý do nghỉ việc** vào tác vụ đó; checklist `K1` ra biến thể nghỉ việc | `QĐ-114aj`, `QĐ-64a` | P2 | không | có (2 file; vd `revocation-open.policy.spec.ts`) |
| `MF2-H-021` | Song song | HAPPY | SA bàn giao trách nhiệm IT của người nghỉ là IT Admin (ITA3 → ITA1) | Thuê bao/workspace/lô/mục danh mục sang IT mới bằng một thao tác | `QĐ-118f`, `QĐ-116o`, `SBF-16` | P1 | có: ITA3 → ITA1 | có (5 file; vd `workspace-admins-handover-lock-order.integration-spec.ts`) |
| `MF2-H-022` | B6–B7 | HAPPY | [R] SA mở danh sách *đang bàn giao, đã qua ngày cuối — chờ chuyển đã nghỉ việc* | Người đã qua mốc chặn nhưng chưa *đã nghỉ việc* có trong danh sách; SA nhận nhắc chuyển *đã nghỉ việc*; SA liệt kê được tài khoản còn hoạt động của người đã nghỉ | `US-03-04` AC-9, AC-10; `QĐ-96j`(1) | P2 | một phần: DES3/ITA3 sau mốc | chưa đo (ca [R]) |
| `MF2-H-023` | B2/B3 | HAPPY | [R] Đổi ngày cuối của trưởng phòng đã có kế nhiệm chưa hiệu lực; hoặc hủy nghỉ việc đó | Đổi ngày ⟹ chỉ định dời sang ngày sau ngày cuối mới, kiểm lại `INV-19`/`QĐ-66a` (không đạt ⟹ từ chối, không lưu); hủy ⟹ chỉ định chưa hiệu lực bị hủy, người nghỉ vẫn là trưởng phòng | `US-03-04` AC-22; `QĐ-66q` | P2 | không | chưa đo (ca [R]) |
| `MF2-H-024` | B7 | HAPPY | [R] Mốc chặn tới khi tác vụ cấp còn *chờ chấp nhận*; IT đối chiếu thấy tài khoản đã là thành viên | IT ghi tác vụ cấp đúng thực tế; quyền đó vào danh sách thu hồi nguồn nghỉ việc, hạn ≤ 1 ngày LV như thường | `US-03-04` AC-25; `QĐ-110d` | P3 | không | chưa đo (ca [R]) |
| `MF2-H-025` | B2 | HAPPY | [R] Người nghỉ đang giữ vai Finance hoặc Người duyệt chi, chưa có người thay | Ghi vẫn thành công; SA nhận cảnh báo *vai … cần người thay*; Người duyệt chi đã nghỉ ⟹ Request chờ duyệt chi vào *chờ có kiểm soát*; chặn và thu hồi không bị trì hoãn | `US-03-04` AC-27; `QĐ-77k`, `QĐ-93d`(1) | P2 | không | chưa đo (ca [R]) |
| `MF2-H-026` | B4/B9 | HAPPY | [R] Người nghỉ giữ quyền `K5` (phần mềm nội bộ) | `K5` có trong danh sách thu hồi nhưng **không** có `G2`; IT thu hồi ngoài hệ thống kèm bằng chứng thì Assignment kết thúc; không ghi tiết kiệm | `US-03-04` AC-21; `US-10-01` AC-8; `QĐ-62o` | P3 | không | chưa đo (ca [R]) |
| `MF2-H-027` | B9 | HAPPY | [R] IT thu hồi hàng loạt các `G2` của người nghỉ, gõ đúng số lượng, một lý do chung | Tạo đúng N tác vụ thu hồi; Audit Trail ghi lý do chung | `US-03-04` AC-4 | P3 | không | chưa đo (ca [R]) |
| `MF2-H-028` | B9 | HAPPY | [R] Người nghỉ giữ quyền có thời hạn còn ≤ 1 tháng | Vẫn mở và hoàn tất tác vụ thu hồi — luật *còn trên 1 tháng* chỉ áp cho thu hồi vì chi phí (`MF-5`) | QT `MF-5` *Ngoại lệ riêng*; `QĐ-103j`, `QĐ-103y` | P2 | không | chưa đo (ca [R]) |
| `MF2-H-029` | B3 | HAPPY | [R] Kế nhiệm được chỉ định đang là người thụ hưởng của Request trả phí còn mở | Các Request đó thành Request một bước: kiểm ngân sách lại, mở bước Người duyệt chi, cờ audit | QT `2.5`; `QĐ-116c`, `QĐ-114r`; `US-03-14` AC-9 | P3 | không | chưa đo (ca [R]) |
| `MF2-E-001` | B2 | EXC | Ghi nghỉ việc thiếu căn cứ (ô chữ rỗng) | Từ chối, không ghi gì | `QĐ-110a`, `QĐ-111bd` | P2 | — | có? tên chung (33 file; vd `pending-event-details.http-errors.spec.ts`) |
| `MF2-E-002` | B3 | EXC | Người nghỉ là trưởng phòng, không chỉ định kế nhiệm | Không lưu được (không có lựa chọn *chưa có*) — mã code `PERSONNEL.SUCCESSOR_REQUIRED` | `QĐ-110h` | P1 | — | có (8 file; vd `record-super-admin-event.arguments.spec.ts`) |
| `MF2-E-003` | B3 | EXC | Kế nhiệm không giữ `MANAGER` hoặc không là thành viên phòng | Từ chối; phòng không ai giữ `MANAGER` ⟹ SA đổi vai một người trước | `QĐ-110h` | P2 | — | có? tên chung (42 file; vd `record-super-admin-event.command.spec.ts`) |
| `MF2-E-004` | B2 | EXC | SA ghi nghỉ việc cho chính mình (hoặc người đang giữ vai SA) | Từ chối (`SELF_CHANGE_FORBIDDEN`); phải đổi người giữ vai trước | `QĐ-87c`(1)(2), `QĐ-93e` | P2 | — | có (9 file; vd `mf2-offboarding.flow-spec.ts`) |
| `MF2-E-005` | B2 | EXC | IT Admin / trưởng phòng / Finance gọi ghi nghỉ việc | 403; chỉ Super Admin ghi | MF-2 §2, `SoD-1` | P2 | — | có (10 file; vd `f0-auth-roles.flow-spec.ts`) |
| `MF2-E-006` | B2 | EXC | Có điều chuyển đang chờ hiệu lực | Ngày cuối trước ngày hiệu lực ⟹ phải hủy điều chuyển trong cùng thao tác; sau đó ⟹ từ chối | `QĐ-77j` | P2 | — | có? tên chung (21 file; vd `budget.dto.spec.ts`) |
| `MF2-E-007` | B2 | EXC | Ghi hồ sơ nghỉ việc thứ hai khi đã có hồ sơ mở | Từ chối (≤ 1 sự kiện tổ chức chờ) | `QĐ-77j`, MF-2 B2; `US-03-11` AC-6 | P2 | — | có? tên chung (31 file; vd `device-return-task-sweep.service.spec.ts`) |
| `MF2-E-009` | B5–B7 | EXC | Ngày làm việc cuối rơi vào thứ Bảy/CN/ngày nghỉ | Chặn khi hết ngày đó; hạn thu hồi ≤ 1 ngày LV đếm theo ngày làm việc (sang ngày LV kế tiếp) | `QĐ-104k`(2), `QĐ-110c` | P2 | — | có (4 file; vd `notification-text.clarity-ops.spec.ts`) |
| `MF2-E-010` | B2 | EXC | Chặn ngay ghi vào ngày nghỉ | Vẫn chặn trong ngày ghi | `QĐ-110b` | P3 | — | có (5 file; vd `personnel.steps.spec.ts`) |
| `MF2-E-011` | B2 | EXC | Đổi ngày làm việc cuối khi hôm nay ≤ ngày cuối hiện tại, kèm căn cứ | Ngày cuối mới; mốc chặn, hạn thu hồi và hạn việc thu máy tính lại theo ngày mới; Audit ghi ngày cũ/mới/căn cứ | `QĐ-48a`(1), `QĐ-110a`, `QĐ-116j`; `US-03-04` AC-14, AC-37 | P2 | — | có (8 file; vd `notification-text.clarity-ops.spec.ts`) |
| `MF2-E-012` | B2 | EXC | Hủy nghỉ việc **trước** mốc chặn, kèm căn cứ | Nhân viên hết *đang bàn giao*; không tác vụ thu hồi, không Request bị hủy; việc thu máy chưa làm tự đóng | `QĐ-116j`, `QĐ-77j`, `QĐ-48a`(2); `US-03-04` AC-15, AC-37 | P2 | — | có (2 file; vd `offboarding-grounds-and-reasons.integration-spec.ts`) |
| `MF2-E-013` | B7+ | EXC | Hủy nghỉ việc **sau** mốc chặn | Tài khoản vẫn chặn tới khi SA mở khóa kèm lý do; tác vụ thu hồi chưa bắt đầu/chờ/lỗi ⟹ *đã hủy*, quyền giữ; đang thực hiện ⟹ IT đóng *đã hủy* hoặc ghi hoàn tất đúng thực tế; quyền đã thu hồi, Request đã hủy, thiết bị không tự khôi phục | `QĐ-100q`, `QĐ-100x`, `QĐ-100z`, `QĐ-100af` | P2 | — | có (1 file; vd `offboarding-grounds-and-reasons.integration-spec.ts`) |
| `MF2-E-014` | B7+ | EXC | Hủy nghỉ việc sau khi đã *đã nghỉ việc* | Từ chối hủy (chỉ hủy được trước *đã nghỉ việc*) | `QĐ-48a`(2); `US-03-04` AC-15; QT `2.9` | P2 | — | có (1 file; vd `openapi-example-manifest.ts`) |
| `MF2-E-015` | B9 | EXC | IT không phụ trách phòng người nghỉ mở/hoàn tất tác vụ | 403 (`NOT_IN_CHARGE`) | `QĐ-118d` | P2 | — | có (13 file; vd `expiry-queue.service.spec.ts`) |
| `MF2-E-016` | B9 | EXC | Người nghỉ chính là IT phụ trách phòng mình | Không tự thực thi được (đã bị chặn từ mốc chặn); hệ thống báo SA; SA chỉ định làm thay tạm hoặc gán IT mới; tác vụ thu hồi + việc thu máy chuyển sang người đó | `QĐ-118e`, `QĐ-116u`, `QĐ-118h`; `US-03-04` AC-29, AC-37 | P1 | có: ITA3 (IT phụ trách ITO) | có (9 file; vd `notification-target.policy.spec.ts`) |
| `MF2-E-017` | B2 | EXC | Phòng người nghỉ không có IT phụ trách | SA nhận **một** thông báo gộp (đã đánh dấu nghỉ + việc cần làm) | `QĐ-120n` | P2 | không | có (24 file; vd `dashboard-facts.repo.spec.ts`) |
| `MF2-E-018` | B9 | EXC | Người nghỉ chưa xếp phòng | Không kế nhiệm; mỗi việc kỹ thuật báo SA chỉ định IT cho từng việc, cờ *làm thay theo chỉ định*; không IT nào tự nhận | `QĐ-118k`, `QĐ-93g`(5) | P3 | — | có (7 file; vd `notification-target.policy.spec.ts`) |
| `MF2-E-019` | B9 | EXC | Tác vụ thu hồi quá hạn 1 ngày LV | Nhắc IT phụ trách + SA **mỗi ngày LV** tới khi xong | `QĐ-110c` | P2 | có: ENG6 qua ngày | có (8 file; vd `inbox-mf23.policy.spec.ts`) |
| `MF2-E-020` | B9 | EXC | Job nhắc quá hạn chạy lại trong cùng ngày | Không nhắc trùng (một lần mỗi ngày LV) | `QĐ-110c` | P2 | — | có (2 file; vd `personnel-notifier.service.spec.ts`) |
| `MF2-E-021` | B8 | EXC | Quá hạn khóa tài khoản công ty | Báo IT + SA **một lần mỗi hồ sơ** | `QĐ-114al` | P2 | có: ENG6 qua ngày | có (7 file; vd `inbox-mf23.policy.spec.ts`) |
| `MF2-E-022` | B9 | EXC | Tác vụ thu hồi đóng thất bại | Hồ sơ giữ mở; IT mở tác vụ mới | `QĐ-110e`, `QĐ-62i` | P2 | — | có (3 file; vd `provisioning-revocation-open.service.spec.ts`) |
| `MF2-E-023` | B8/B9 | EXC | Ghi (1a)/(1b)/hoàn tất thu hồi **không tệp** (vắng hoặc `[]`, kể cả gửi chỉ chữ) | 422 `EVIDENCE_FILE_REQUIRED` (`details.field/purpose/maxFiles`); không ghi trạng thái/audit | SPEC it-evidence EF-01/EF-02, B1–B3, P4–P7 | P1 | — | không thấy |
| `MF2-E-024` | B9 | EXC | `K1` checklist thiếu bước / `K4` thiếu cách xử lý khóa | `K1_CHECKLIST_INCOMPLETE` / từ chối; không ghi | `QĐ-111az`, `QĐ-111p`, SPEC §5.3 | P2 | — | có (7 file; vd `provisioning-k1-checklist-grant.policy.spec.ts`) |
| `MF2-E-025` | B8 | EXC | Ghi (1b) lần nữa khi đã ghi | 200, không đòi tệp | SPEC B3, EF-B | P3 | — | có (1 file; vd `departure-closure.integration-spec.ts`) |
| `MF2-E-026` | B7 | EXC | Lượt quét mốc chặn chạy lại / chạy muộn (lượt đầu 5 phút sau khi API khởi động, rồi 60 phút) | Không hủy Request hai lần, không gửi thông báo trùng; trước lượt đầu R52 còn mở | `QĐ-110d`, `QĐ-114al`; seed README §7 | P1 | có: ENG6 R52 | có (4 file; vd `request.steps.spec.ts`) |
| `MF2-E-027` | B7 | EXC | IT hủy Request khi có tác vụ cấp `IN_PROGRESS` mà không tệp; hoặc gửi tệp khi không có tác vụ | Thiếu ⟹ 422 `EVIDENCE_FILE_REQUIRED` `CANCELLATION_EVIDENCE`; thừa ⟹ 422 `EVIDENCE_FILE_INVALID` `NOT_APPLICABLE`; không ghi | SPEC R1/R2, EF-R1, EF-R1b | P2 | — | có (1 file; vd `openapi-example-route-codes-provisioning-evidence.ts`) |
| `MF2-E-029` | B4 | EXC | IT Admin nghỉ đang giữ seat cờ *tài khoản máy* | Màn nghỉ việc cảnh báo; seat thu hồi như seat thường | `QĐ-114ag` | P3 | — | có (2 file; vd `service-accounts-converted.integration-spec.ts`) |
| `MF2-E-030` | B9 | EXC | Hai lần mở thu hồi đồng thời cho cùng seat (IT bấm hai lần, hoặc `G2` + `MF-2`) | Chỉ một tác vụ; lý do cộng dồn | `QĐ-64a`, `QĐ-114aj` | P2 | — | có (2 file; vd `revocation-open.policy.spec.ts`) |
| `MF2-E-031` | B7 | EXC | Người bị chặn đăng nhập / gọi API | Bị từ chối ngay, không chờ job | `QĐ-110b`, `BR-45.9`; seed README §7 | P1 | có: ENG6, ENG4 | có (148 file; vd `personnel-facts.spec.ts`) |
| `MF2-E-032` | B7 | EXC | Từ mốc chặn, mở/hoàn tất tác vụ cấp mới cho người nghỉ | Từ chối (`PROVISIONING.BENEFICIARY_DEPARTED`) | `QĐ-110d` | P2 | — | có (4 file; vd `provisioning-grant-http.integration-spec.ts`) |
| `MF2-E-033` | B7 | EXC | Collector của máy người nghỉ gửi dữ liệu sau mốc chặn | Từ chối (credential đã thu hồi) | `BR-45.9`, `FR-4.18`, `SBF-05a` B2 | P3 | — | có (1 file; vd `devices-harness.ts`) |
| `MF2-E-034` | B2 | EXC | [R] Để trống ngày làm việc cuối mà không chọn *chặn ngay* | Từ chối, không ghi gì | `US-03-04` AC-2; `QĐ-110a` | P2 | — | chưa đo (ca [R]) |
| `MF2-E-035` | B2 | EXC | [R] Đổi ngày cuối khi hôm nay đã qua ngày cuối hiện tại; hoặc ngày mới < max(hôm nay, ngày vào) | Từ chối — sau ngày cuối chỉ còn hủy nghỉ việc hoặc chuyển *đã nghỉ việc* (thay Q-B06 cũ) | `QĐ-48a`(1); `US-03-04` AC-14 | P2 | — | chưa đo (ca [R]) |
| `MF2-E-036` | B9 | EXC | [R] Có `G2` của người nghỉ nhưng IT không thao tác | Không có tác vụ thu hồi nào tự tạo; `G2` vẫn mở, nhắc theo `QĐ-110c` | `US-03-04` AC-5; `SoD-6` | P2 | có: ENG6 ×2 `OPEN` | chưa đo (ca [R]) |
| `MF2-E-037` | B9 | EXC | [R] Thu hồi hàng loạt gõ sai số lượng | Từ chối, không tạo tác vụ nào | `US-03-04` AC-4 | P3 | — | chưa đo (ca [R]) |
| `MF2-E-038` | Thu máy | EXC | [R] IT không phụ trách phòng người nghỉ, không được chỉ định, ghi kết quả việc thu máy | Từ chối — chỉ IT phụ trách (chụp lúc sinh việc) hoặc người SA chỉ định làm thay tạm | `US-03-04` AC-37; `QĐ-118i` | P2 | — | chưa đo (ca [R]) |
| `MF2-E-039` | B2 | EXC | [R] Người chỉ có lần xếp phòng lần đầu ở tương lai bị ghi nghỉ việc | Ngày cuối trước ngày xếp phòng ⟹ ghi theo luồng rút gọn, lần xếp phòng bị hủy trong cùng thao tác; ngày cuối sau ngày xếp phòng ⟹ từ chối *chờ xếp phòng có hiệu lực* | `US-03-04` AC-30 (`D-S17`, `D-S28`); `QĐ-93g`(5) | P3 | — | chưa đo (ca [R]) |
| `MF2-E-040` | B2 | EXC | [R] Hủy nghỉ việc **trước** hết ngày làm việc cuối | Không tác vụ thu hồi nào, không Request nào bị hủy; đăng ký thiết bị và credential giữ nguyên | `US-03-04` AC-15; `US-09-08` AC-6 | P3 | — | chưa đo (ca [R]) |
| `MF2-E-041` | B8 | EXC | [R] Hủy hồ sơ nghỉ việc khi IT đã ghi (1a)/(1b) | Vẫn hủy được; IT đọc qua thông báo hủy; không có việc mở lại hộp thư | `US-03-04` AC-40; `QĐ-114al` | P3 | — | chưa đo (ca [R]) |
| `MF2-E-042` | B9 | EXC | [R] Checklist `K1` biến thể nghỉ việc: tick bước (6) khóa hộp thư trước bước (3) đăng xuất mọi phiên | Tác vụ **không** hoàn tất được; hoàn tất đúng thứ tự thì Assignment kết thúc ngày hoàn tất và mục (1b) được ghi | `US-07-05` AC-19; `QĐ-111az` | P2 | — | chưa đo (ca [R]) |
| `MF2-E-043` | B2 | EXC | [R] IT Admin phụ trách phòng mở thông tin hồ sơ nghỉ việc | Chỉ thấy thông tin tối thiểu (người, loại, ngày cuối); **không** thấy căn cứ, bản ghi xác minh, nội dung `BM-09` | `US-03-04` AC-1; `US-03-11` AC-10; `QĐ-87b`(4) | P3 | — | chưa đo (ca [R]) |

**Đếm MF-2:** HAPPY 29 (P1 15, P2 10, P3 4) · EXC 41 (P1 5, P2 26, P3 10) · dấu vết test: có 44, có? 6, không thấy 2, chưa đo 18 · thêm bởi reviewer [R]: H 8/E 10.


## MF-3 · Điều chuyển phòng ⟹ điều chỉnh quyền

Nguồn chính: `MF-3-department-transfer-access-adjustment.md` v11.4; `QĐ-110n/o/p/q/r`, `QĐ-111bg`, `QĐ-114ab/ak`, `QĐ-115x`, `QĐ-116l/q`, `QĐ-117c`, `QĐ-120h`; SPEC it-evidence R1/P4. **Thu máy PC khi điều chuyển** không có nguồn (trái `QĐ-115x`) ⟹ chỉ ở Câu hỏi Owner Q-B01.

**Bước nghiệp vụ**

| Bước | Actor | Việc | Trạng thái trước | Trạng thái sau |
| --- | --- | --- | --- | --- |
| B2 | Super Admin | Ghi điều chuyển (phòng mới, ngày hiệu lực, căn cứ) | Đã xếp phòng | `PENDING` |
| B3 | Super Admin | Kế nhiệm khi là trưởng phòng cũ | — | — |
| B4 | Hệ thống | Liệt kê, báo các bên | — | — |
| B5–B7 | Hệ thống | Ngày hiệu lực: chuyển phòng, hủy Request trả phí cũ, giải phóng cam kết, mở ân hạn 5 ngày LV, nhắc | `PENDING` | `EFFECTIVE`/`IN_GRACE` |
| Song song | Nhân viên | Tự xin lại qua `MF-1` | — | — |
| B8–B9 | Hệ thống | Hết ân hạn: tạo tác vụ thu hồi quyền cũ theo account | `IN_GRACE` | Tác vụ mở |
| B10 | IT phụ trách phòng mới | Thu hồi theo kiểu cấp (`SBF-18`) | — | — |
| B11 | Hệ thống | Ảnh chụp trước/sau, tự đóng | — | `CLOSED` |

**Ca kiểm**

| ID | Bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `MF3-H-001` | B2 | HAPPY | SA ghi điều chuyển: phòng mới hoạt động, ngày hiệu lực ≥ hôm nay, căn cứ chữ | `PENDING`; xem trước tác động trước khi lưu | `QĐ-110n`, `QĐ-110a` | P1 | có: DES4 (D0+1) | có (3 file; vd `super-admin-event-service.integration-spec.ts`) |
| `MF3-H-002` | B3 | HAPPY | Người chuyển là trưởng phòng cũ, có kế nhiệm | Lưu được; kế nhiệm hiệu lực ngày hiệu lực điều chuyển; việc chờ sang kế nhiệm | `QĐ-110h`, `QĐ-110n` | P2 | không | có? tên chung (23 file; vd `record-super-admin-event.arguments.spec.ts`) |
| `MF3-H-003` | B4 | HAPPY | Liệt kê quyền theo account, Request mở, trách nhiệm; báo người chuyển, hai trưởng phòng, IT phụ trách | Quyền theo máy chỉ hiện để biết; kèm lịch ân hạn; không mục nào đổi trạng thái | MF-3 B4, `QĐ-115x` | P1 | có: ITO1 (`GET /me/department-transfer`) | có (4 file; vd `department-transfers.http-spec.ts`) |
| `MF3-H-004` | B5–B6 | HAPPY | Tới ngày hiệu lực | Đóng kỳ phòng cũ, mở kỳ phòng mới (không ghi đè); `EFFECTIVE`/`IN_GRACE` | `ADR-04`, `QĐ-110o` | P1 | có: ITO1 (D0), DES4 (D0+1 sau lượt quét) | có (3 file; vd `transfer-grace.policy.spec.ts`) |
| `MF3-H-005` | B6 | HAPPY | Request trả phí còn mở ở phòng cũ chưa có tác vụ cấp | Tự hủy *người thụ hưởng điều chuyển*, giải phóng cam kết chưa chi | `QĐ-110o` | P1 | có: ITO1 R53 | có (6 file; vd `shared-demo-v5-usage.spec.ts`) |
| `MF3-H-006` | B6 | HAPPY | Request nội bộ đang chờ bước nhu cầu | Chuyển trưởng phòng mới, hạn không đặt lại | `QĐ-110o` | P3 | không | có? tên chung (26 file; vd `seed-steps.spec.ts`) |
| `MF3-H-007` | B7 | HAPPY | Cam kết của quyền cũ | Giải phóng ngay ngày hiệu lực (trừ `K1` năm); phí seat trong ân hạn là thực chi phòng mới, không tạo cam kết | `QĐ-111bg`, `QĐ-110r`, `QĐ-117c` | P2 | có: ITO1 | có? tên chung (41 file; vd `invoice.policy.spec.ts`) |
| `MF3-H-008` | B7 | HAPPY | Mở ân hạn 5 ngày LV và nhắc | Ngày hiệu lực = ngày 1; nhắc người chuyển ngày 1 và 2 ngày LV trước khi hết | `QĐ-110p` | P1 | có: ITO1 (`endsOn`, `reminderOn`) | có (7 file; vd `inbox-mf23.policy.spec.ts`) |
| `MF3-H-009` | Song song | HAPPY | Xin lại **đúng nguồn quyền** (`K2` cùng dòng) trong ân hạn, được duyệt | Giữ nguyên seat; quyền cũ kết thúc lúc ghi quyền mới; không tác vụ thu hồi cho quyền đó; quyền mới thuộc phòng mới | `QĐ-110q`, `QĐ-116l` | P1 | có: ITO1 Slack | có (5 file; vd `provisioning-revocation-open.integration-spec.ts`) |
| `MF3-H-010` | Song song | HAPPY | Xin lại phần mềm khác nguồn (Canva ngoài danh sách phòng mới) | Đi `MF-1` thường; quyền cũ vẫn thu hồi khi hết ân hạn | `QĐ-110q` | P1 | có: ITO1 Canva | có? tên chung (54 file; vd `running-uncommitted.policy.spec.ts`) |
| `MF3-H-011` | B8–B9 | HAPPY | Hết ân hạn | Hệ thống tạo tác vụ thu hồi mọi quyền cũ theo account (dấu *hệ thống tạo*), giao IT phụ trách phòng mới, hạn thu hồi thường 5 ngày LV | `QĐ-110p`, `QĐ-116q` | P1 | không (cần qua ngày LV thứ 5) | có (2 file; vd `transfer-grace-sweep.integration-spec.ts`) |
| `MF3-H-012` | B4/B9 | HAPPY | Người chuyển có máy và quyền theo máy | Không sinh việc gì cho máy; *Phòng hiện tại* tự đổi; quyền theo máy không thu hồi | `QĐ-115x` | P2 | không | có (1 file; vd `devices-transfer-unchanged.integration-spec.ts`) |
| `MF3-H-013` | B10 | HAPPY | IT phụ trách phòng mới thu hồi: `K1` chỉ tắt gia hạn + tệp; `K2` gỡ workspace; `K4` ghi cách xử lý khóa | Hoàn tất; seat/license về kho *Trống* | `QĐ-111az` (R-35), `QĐ-111p`, `SBF-18` | P2 | không | không thấy |
| `MF3-H-014` | B11 | HAPPY | Mọi tác vụ thu hồi quyền cũ hoàn tất | Ảnh chụp quyền trước/sau; tự đóng; trách nhiệm chưa chuyển không chặn | `QĐ-110r`, `QĐ-110j` | P2 | không | có (1 file; vd `transfer-grace-closure.integration-spec.ts`) |
| `MF3-H-015` | B2 | HAPPY | Đổi ngày hiệu lực hoặc hủy trước ngày hiệu lực, kèm căn cứ | Ghi lịch mới / `CANCELLED` | `QĐ-77j`, `QĐ-110a` | P2 | không | có (2 file; vd `department-transfer-change.integration-spec.ts`) |
| `MF3-H-016` | Song song | HAPPY | `K1` năm xin lại đúng nguồn quyền | Tháng kỳ đang chạy ở phòng cũ; phần còn lại sang phòng mới (giá tháng × số tháng còn lại) | `QĐ-117c`, `QĐ-120h` | P3 | không | có (10 file; vd `term-limit.spec.ts`) |
| `MF3-H-017` | Song song | HAPPY | [R] Người chuyển là trưởng phòng của phòng mới, xin lại phần mềm trả phí | Request cá nhân một bước: không có bước trưởng phòng, Người duyệt chi quyết | QT `3.5`; `QĐ-103b` | P3 | không | chưa đo (ca [R]) |
| `MF3-H-018` | Song song | HAPPY | [R] Xin lại đúng nguồn quyền `K4` (cùng gói) trong ân hạn, được duyệt | Giữ khóa đang dùng, không mua lại; Request số tiền 0; hết ân hạn không có tác vụ thu hồi cho quyền này | `US-03-13` AC-20; `QĐ-110q`, `QĐ-116l` | P2 | không | chưa đo (ca [R]) |
| `MF3-H-019` | Song song | HAPPY | [R] Xin lại đúng nguồn `K1` tháng; hoặc không xin lại / bị từ chối `K1` năm | `K1` tháng: giữ gói ở hãng, tính cho phòng mới từ kỳ trả kế tiếp; `K1` năm không xin lại: phần còn lại của kỳ đã trả ở lại phòng cũ | QT `3.5`; `QĐ-116ad`, `QĐ-117c`; `US-03-13` AC-20 | P3 | không | chưa đo (ca [R]) |
| `MF3-H-020` | B5 | HAPPY | [R] Request của người chuyển đang ở bước duyệt chi hoặc bước IT khi điều chuyển hiệu lực | Người được giao bước đó **không** đổi | `US-03-01` AC-6; `BR-03.4` | P3 | không | chưa đo (ca [R]) |
| `MF3-H-021` | B2 | HAPPY | [R] Hủy điều chuyển chưa hiệu lực của trưởng phòng đã có kế nhiệm chưa hiệu lực | Cả điều chuyển và chỉ định kế nhiệm bị hủy; người chuyển vẫn là trưởng phòng; không bước duyệt nào bị xác định lại | `US-03-01` AC-20; `QĐ-77j` | P3 | không | chưa đo (ca [R]) |
| `MF3-H-022` | B5 | HAPPY | [R] Người chuyển có máy đã đăng ký thu thập | Đăng ký thiết bị và trạng thái xác nhận **không** đổi khi điều chuyển hiệu lực | `US-09-08` AC-4; `QĐ-115x` | P3 | có: SV-LT-* (không ai chuyển) | chưa đo (ca [R]) |
| `MF3-E-001` | B2 | EXC | Thiếu căn cứ | Từ chối | `QĐ-110a` | P2 | — | có? tên chung (47 file; vd `notices.steps.spec.ts`) |
| `MF3-E-002` | B2 | EXC | Ngày hiệu lực ở quá khứ | Từ chối | `QĐ-110n` | P2 | — | có? tên chung (44 file; vd `cycle.policy.spec.ts`) |
| `MF3-E-003` | B2 | EXC | Phòng mới không hoạt động | Từ chối | `QĐ-110n` | P2 | — | có (7 file; vd `employee-placement.policy.spec.ts`) |
| `MF3-E-004` | B2 | EXC | Nhân viên chưa xếp phòng | Không ghi điều chuyển (dùng xếp phòng lần đầu) | `QĐ-110n`, `QĐ-93g`(3) | P3 | — | có? tên chung (13 file; vd `organization.steps.spec.ts`) |
| `MF3-E-005` | B2 | EXC | Điều chuyển trước chưa đóng | Từ chối ghi điều chuyển mới | `QĐ-110r` | P2 | — | có? tên chung (56 file; vd `seed-steps.spec.ts`) |
| `MF3-E-006` | B3 | EXC | Trưởng phòng cũ chuyển mà không kế nhiệm | Không lưu được | `QĐ-110h` | P2 | — | có (8 file; vd `record-super-admin-event.arguments.spec.ts`) |
| `MF3-E-007` | B2 | EXC | SA ghi điều chuyển cho chính mình / vai khác SA ghi | Từ chối / 403 | `QĐ-87c`, MF-3 §2 | P3 | — | có (11 file; vd `mf3-transfer.flow-spec.ts`) |
| `MF3-E-008` | B2 | EXC | Đổi/hủy sau ngày hiệu lực | Từ chối; chỉ ghi điều chuyển mới | `QĐ-77j` | P2 | — | có? tên chung (2 file; vd `notification-text.clarity-ops.spec.ts`) |
| `MF3-E-009` | B5 | EXC | Ngày hiệu lực rơi vào ngày nghỉ | Ngày LV kế tiếp là ngày 1 ân hạn | `QĐ-103x`(6), `QĐ-104k`(2) | P2 | một phần (ghi chú lịch seed) | có? tên chung (18 file; vd `it-admin-dashboard.service.spec.ts`) |
| `MF3-E-010` | B5 | EXC | Lượt quét ngày hiệu lực chạy muộn (sau khởi động / job lỡ) | Ân hạn bắt đầu từ ngày muộn hơn giữa ngày hiệu lực và ngày hệ thống ghi | `QĐ-114ak`(3) | P2 | — | có? tên chung (24 file; vd `it-admin-dashboard.service.spec.ts`) |
| `MF3-E-011` | B6 | EXC | Request trả phí ở phòng cũ có tác vụ cấp mở (kể cả `QUEUED`) | Thành việc IT phụ trách phòng; hủy cần ≥ 1 tệp `CANCELLATION_EVIDENCE`, thiếu ⟹ `EVIDENCE_FILE_REQUIRED` | `QĐ-110o`, SPEC R1, EF-R1 | P2 | — | có? tên chung (21 file; vd `it-admin-dashboard.service.spec.ts`) |
| `MF3-E-012` | Song song | EXC | Phòng mới chưa có trưởng phòng | Request trả phí của người chuyển đứng chờ; ân hạn không dừng; `K5` miễn phí IT cấp thẳng kèm cờ | `QĐ-110i`, `QĐ-111bc` | P2 | — | có (9 file; vd `shared-demo-v5-usage.spec.ts`) |
| `MF3-E-013` | Song song | EXC | Phòng mới chưa có Cost Center | Request trả phí chỉ lưu nháp; quyền cũ vẫn thu hồi khi hết ân hạn | MF-3 §5.2 | P3 | — | có? tên chung (19 file; vd `invoice-allocation.policy.spec.ts`) |
| `MF3-E-014` | Song song | EXC | Request trùng gói đang mở trong ân hạn | Chặn GH-1; được bỏ chặn *đang có quyền*, không đếm GH-2 | `QĐ-114ab` | P2 | — | có (6 file; vd `request-limits.policy.spec.ts`) |
| `MF3-E-015` | B8 | EXC | Request xin lại còn chờ khi hết ân hạn | Ân hạn không tạm dừng; quyền cũ vẫn bị thu hồi | `QĐ-110p` | P1 | có: ITO1 (sau ngày LV 5) | có? tên chung (15 file; vd `super-admin-dashboard.service.spec.ts`) |
| `MF3-E-016` | B9 | EXC | Cấp lại sau ân hạn khi tác vụ thu hồi điều chuyển còn xếp hàng | Rút lý do điều chuyển; kết thúc quyền cũ lúc cấp | `QĐ-114ak`(1) | P2 | — | có (2 file; vd `provisioning-revocation-withdraw.integration-spec.ts`) |
| `MF3-E-017` | B10 | EXC | Tác vụ thu hồi điều chuyển đóng thất bại | Không tự mở lại; điều chuyển giữ mở; IT mở tay; dashboard cờ *điều chuyển còn quyền chưa thu* | `QĐ-114ak`(2) | P2 | — | có (2 file; vd `department-transfer-revocations.http-spec.ts`) |
| `MF3-E-018` | B5+ | EXC | Ghi nghỉ việc trong ân hạn | `MF-2` tiếp quản quyền cũ; điều chuyển bị thay | `QĐ-110r` | P2 | — | có (1 file; vd `transfer-grace-closure.integration-spec.ts`) |
| `MF3-E-019` | B5+ | EXC | Hủy nghỉ việc sau khi điều chuyển bị thay | Mở lại điều chuyển | `QĐ-114ak`(3) | P3 | — | có (1 file; vd `transfer-grace-closure.integration-spec.ts`) |
| `MF3-E-020` | B7 | EXC | Ghost seat trên quyền cũ trong ân hạn | Khuyến nghị tạm dừng; IT không đẩy sớm; kết thúc khi quyền cũ thu hồi | `QĐ-90c`, `QĐ-110p`, `QĐ-111ay` | P2 | — | có? tên chung (9 file; vd `escalation.policy.spec.ts`) |
| `MF3-E-021` | B10 | EXC | IT phụ trách phòng **cũ** (không phải phòng mới) thực thi thu hồi | 403 | MF-3 §2, `QĐ-110p`, `QĐ-118d` | P2 | — | có (7 file; vd `escalation.policy.spec.ts`) |
| `MF3-E-022` | B9 | EXC | Phòng mới không có IT phụ trách | Báo SA chỉ định làm thay tạm | `QĐ-118e` | P3 | — | không thấy |
| `MF3-E-023` | B2 | EXC | Đổi chức vụ / thôi vai | Không phải điều chuyển: không ân hạn, không thu hồi | `QĐ-110p` (R-21), `QĐ-106f` | P3 | — | có? tên chung (88 file; vd `recover.arguments.spec.ts`) |
| `MF3-E-024` | B5 | EXC | Điều chuyển đã hiệu lực trước khi triển khai bản mới | Ân hạn tính từ ngày triển khai | `QĐ-110p` | P3 | — | có? tên chung (1 file; vd `deployment-roles.gate-spec.ts`) |
| `MF3-E-025` | B4 | EXC | IT Admin giữ seat *tài khoản máy* chuyển phòng | Cảnh báo cấp seat cho IT khác trước; seat thu hồi như thường | `QĐ-114ag` | P3 | — | có (3 file; vd `running-uncommitted.policy.spec.ts`) |
| `MF3-E-026` | B8–B9 | EXC | Lượt quét hết ân hạn chạy lại | Không tạo tác vụ thu hồi trùng (một tác vụ mỗi quyền) | `QĐ-64a`, `QĐ-114aj` | P2 | — | có (11 file; vd `module-graph.gate-spec.ts`) |
| `MF3-E-027` | B8–B9 | EXC | Ghi quyền xin lại đúng nguồn đồng thời với lượt quét hết ân hạn (race) | Một kết cục: giữ seat (không tác vụ) hoặc rút lý do điều chuyển; seat mới không bị thu hồi | `QĐ-114ak`(1), `QĐ-116l` | P3 | — | có? tên chung (64 file; vd `running-uncommitted.policy.spec.ts`) |
| `MF3-E-028` | B10 | EXC | Hoàn tất thu hồi quyền cũ không tệp | 422 `EVIDENCE_FILE_REQUIRED` | SPEC P4, EF-01 | P1 | — | không thấy |
| `MF3-E-029` | B2 | EXC | [R] Ghi điều chuyển cho người đã *đã nghỉ việc* | Từ chối | `US-03-01` AC-15 | P3 | — | chưa đo (ca [R]) |
| `MF3-E-030` | B8–B9 | EXC | [R] Quyền cũ có thời hạn còn ≤ 1 tháng lúc hết ân hạn | Vẫn tạo tác vụ thu hồi — không chờ luật *còn trên 1 tháng* của `MF-5` | `US-03-13` AC-4; QT `MF-5` *Ngoại lệ riêng* | P2 | — | chưa đo (ca [R]) |
| `MF3-E-031` | B10 | EXC | [R] Tác vụ thu hồi điều chuyển quá hạn thu hồi thường 5 ngày LV | Chỉ nhắc IT phụ trách phòng mới; không tự thu hồi, không cảnh báo nghẽn | `US-03-13` AC-21; `QĐ-116q` | P2 | — | chưa đo (ca [R]) |
| `MF3-E-032` | B7 | EXC | [R] Người chuyển đang có **miễn trừ** ghost seat trên quyền cũ | Miễn trừ kết thúc cùng quyền cũ khi thu hồi; không nhắc miễn trừ, không sinh lại khuyến nghị trên seat cũ; seat cấp mới ở phòng mới không mang miễn trừ cũ | `US-10-08` AC-7; `US-10-06` AC-15; `QĐ-110p` | P2 | — | chưa đo (ca [R]) |
| `MF3-E-033` | B4 | EXC | [R] IT phụ trách phòng cũ/mới mở thông tin điều chuyển | Chỉ thấy người, phòng cũ/mới, ngày hiệu lực; không thấy căn cứ hay phần sự kiện `BM-04` | `US-03-01` AC-24; `QĐ-87b`(3)(4) | P3 | — | chưa đo (ca [R]) |
| `MF3-E-034` | B8 | EXC | [R] Hết ân hạn khi Request **khác nguồn quyền** ở phòng mới đã duyệt, tác vụ cấp còn chờ | Quyền cũ vẫn có tác vụ thu hồi; tác vụ cấp theo Request mới đi tiếp độc lập | `US-03-13` AC-8; `QĐ-110p` | P2 | — | chưa đo (ca [R]) |

**Đếm MF-3:** HAPPY 22 (P1 8, P2 7, P3 7) · EXC 34 (P1 2, P2 21, P3 11) · dấu vết test: có 23, có? 18, không thấy 3, chưa đo 12 · thêm bởi reviewer [R]: H 6/E 6.


## MF-5 · Rà soát sử dụng ⟹ thu hồi ghost seat ⟹ điều chỉnh thuê bao

Nguồn chính: `MF-5-usage-review-reclaim-subscription-rightsizing.md` v5.6; `FR-4.9…4.15`, `TC-1…TC-4`; `QĐ-103j/y`, `QĐ-104h`, `QĐ-111ap/ay/be`, `QĐ-116i`, `QĐ-117f`, `QĐ-62p`, `QĐ-66t`; tool-vendor `v2/SPEC.md` 2.0 (ca **TV2**, chưa review, `OPEN-QUESTIONS` Q-1…Q-9 ⟹ cột ưu tiên ghi *chờ Q-x*). Cổng FR-4.9 và hồ sơ bẫy TC-2 ở mục `SBF-04`; nhập usage ở `SBF-04a`; thực thi ở `SBF-18`.

**Bước nghiệp vụ**

| Bước | Actor | Việc | Trạng thái trước | Trạng thái sau |
| --- | --- | --- | --- | --- |
| B1 | Hệ thống | Chu kỳ: `G1`/`G2` hằng ngày, `G3`/`G4` hằng tuần | — | — |
| B2 | IT phụ trách | Nhập usage → `SBF-04a` | — | — |
| B3 | Hệ thống | Phát hiện qua 8 cổng, phân tầng, bằng chứng → `SBF-04` | — | Khuyến nghị `OPEN` theo tầng |
| B4 | IT phụ trách | Đẩy sớm tầng *Theo dõi* kèm checklist | *Theo dõi* | *Cần xem xét* |
| B5 | Hệ thống | Định tuyến: trưởng phòng / tạm dừng / chờ | — | Giao / `PAUSED` / `WAITING_FOR_HEAD` |
| B6–B7 | Trưởng phòng | Checklist rồi Giữ / Miễn trừ / Thu hồi | `OPEN` | Đóng / miễn trừ / `RECLAIM_DECIDED` |
| B8 | Hệ thống | Kiểm lại thời hạn còn > 1 tháng | — | Tự đóng *để tự hết hạn* hoặc đi tiếp |
| B9 | IT phụ trách | Thu hồi sau ân hạn 7 ngày (`SBF-18`) | — | Seat *Trống* + nhãn |

**Ca kiểm**

| ID | Bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `MF5-H-001` | B1 | HAPPY | Lượt hằng ngày `G1` (seat mua chưa cấp) + `G2` (seat người đã nghỉ chưa thu) | Phát hiện đúng 100 % chỉ bằng dữ liệu nội bộ; nhãn *Xác định từ dữ liệu nội bộ* | `FR-4.12b`, `TC-1`, `QĐ-35b` | P1 | có: G1 ×10, G2 ×5 | có? tên chung (39 file; vd `shared-demo-v5-devices.spec.ts`) |
| `MF5-H-002` | B5 | HAPPY | `G2` định tuyến | Gửi thẳng IT phụ trách phòng người giữ (hoặc người làm thay), không qua trưởng phòng | `QĐ-118g`, BRD 5.10 | P1 | có: ENG6 ×2 `OPEN` | có? tên chung (54 file; vd `shared-demo-v5-devices.spec.ts`) |
| `MF5-H-003` | B3 | HAPPY | Lượt hằng tuần `G3`/`G4` | ≥ 60 ngày ⟹ *Cần xem xét* (`REVIEW`); ≥ 90 / chưa từng / đã nghỉ ⟹ *Cần xử lý* (`ACTION`) + báo IT | `FR-4.12` | P1 | có: DESH·M365 G4 `REVIEW`, ENG5·Jira G3 `ACTION`, FINH·Figma G4 `ACTION` | có? tên chung (15 file; vd `escalation.policy.spec.ts`) |
| `MF5-H-004` | B3 | HAPPY | Khuyến nghị kèm bằng chứng chụp, mức tin cậy, tiết kiệm tiềm năng | Tiềm năng = một kỳ cam kết từ ngày sớm nhất giảm được, kèm ngày; tách khỏi *thực*; truy được căn cứ 100 % | `QĐ-35b`, `QĐ-117f`, `FR-4.15`, `TC-3` | P1 | có | có? tên chung (1 file; vd `potential-saving.policy.spec.ts`) |
| `MF5-H-005` | B6–B7 | HAPPY | Trưởng phòng trả lời checklist tất cả *Có*, chọn **Giữ lại** kèm lý do | Khuyến nghị *bị bác bỏ* lần này; chu kỳ sau hỏi lại kèm quyết định trước; lưu bộ trả lời + phiên bản chính sách | `FR-3.10`, `QĐ-111ap` | P1 | có: DESH·M365 | có? tên chung (9 file; vd `decision-routing.policy.spec.ts`) |
| `MF5-H-006` | B7 | HAPPY | **Tạm miễn trừ** có thời hạn ≤ 12 tháng | Đóng khuyến nghị; lên lịch mở lại; nhắc trưởng phòng trước 7 ngày | `FR-3.10`, `US-10-08` | P1 | có: FIN1·Jira miễn trừ 90 ngày | có? tên chung (17 file; vd `shared-demo-v5-usage.spec.ts`) |
| `MF5-H-007` | B7/B9 | HAPPY | **Thu hồi** | Người giữ được báo *thu hồi sắp thực hiện*; ân hạn 7 ngày; tác vụ `SBF-18` lý do ghost seat, sau ân hạn có hạn thu hồi thường | `QĐ-62p`, `QĐ-94j`, `QĐ-116q` | P1 | có: FINH·Figma (tác vụ `QUEUED`) | có (25 file; vd `board-reclaim.service.spec.ts`) |
| `MF5-H-008` | B6 | HAPPY | Seat của chính trưởng phòng | Giao chính trưởng phòng; tự quyết với lý do bắt buộc + cờ audit *tự quyết* | `QĐ-104h`, `QĐ-116bb` | P1 | có: DESH·M365 | có (3 file; vd `decision.policy.spec.ts`) |
| `MF5-H-009` | B4 | HAPPY | IT phụ trách đẩy sớm `G3`/`G4` tầng *Theo dõi*, checklist tất cả *Có* | Sang *Cần xem xét*, giao trưởng phòng có hiệu lực (vẫn qua 8 cổng) | `QĐ-111ay`, `QĐ-116i`, `QĐ-111ap` | P2 | không (seed không có ca *Theo dõi*) | có (5 file; vd `ghost-seat-board.http-spec.ts`) |
| `MF5-H-010` | B6 | HAPPY | IT trả lại khuyến nghị một lần kèm lý do kỹ thuật/hợp đồng | Trưởng phòng quyết lại | `OI-02`, `QĐ-100c` | P2 | không | có (6 file; vd `inbox.policy.spec.ts`) |
| `MF5-H-011` | B6 | HAPPY | Trưởng phòng chọn hàng loạt | Một lý do chung cho cả lô | MF-5 B6 | P3 | không | có? tên chung (11 file; vd `decision.policy.spec.ts`) |
| `MF5-H-012` | B9 | HAPPY | Thu hồi theo kiểu cấp | `K2` seat *Trống* + một trong ba nhãn; `K1` tắt gia hạn (`K1` năm *bị khóa tới hết kỳ*); `K4` về lô | `QĐ-115k`, `QĐ-115m`, `QĐ-103j` | P2 | một phần: FINH·Figma (`K2`) | có? tên chung (14 file; vd `provisioning-k1-checklist.policy.spec.ts`) |
| `MF5-H-013` | B9 | HAPPY | Thuê bao *Theo thành viên đang có* | Sổ seat tự −1 từ ngày thanh toán kế; khoảng giữa là Trống *tự giảm* | `QĐ-115g` | P3 | không | có (1 file; vd `potential-saving.policy.spec.ts`) |
| `MF5-H-014` | B7 | HAPPY | Miễn trừ hết hạn | Seat quay lại lần quét tuần kèm ghi chú *miễn trừ trước*; không tự thu hồi | `FR-3.10`, `US-10-08`, `QĐ-100c` | P2 | không (miễn trừ FIN1 90 ngày) | không thấy |
| `MF5-H-015` | B3 | HAPPY | Dữ liệu mới cho thấy có hoạt động | Khuyến nghị cũ *bị dữ liệu mới phủ định*, đóng không thông báo | `SBF-04` B3, `QĐ-116ba` | P2 | không | có? tên chung (4 file; vd `ghost-seat-state.policy.spec.ts`) |
| `MF5-H-016` | B5 | HAPPY | Phòng có trưởng phòng mới | Khuyến nghị đang chờ được giao, hạn không đặt lại | `QĐ-62c`, `QĐ-110i` | P3 | không | có (6 file; vd `department-head.service.spec.ts`) |
| `MF5-H-017` | B8 | HAPPY | Quyền *Dùng lâu dài* khi trưởng phòng chọn Thu hồi | Luật *còn > 1 tháng* không áp; luôn đi tiếp tới thu hồi | `QĐ-104a`, `QĐ-111i` | P2 | có: FINH·Figma | có (1 file; vd `mf5-ghost-seat.flow-spec.ts`) |
| `MF5-H-018` | B2–B3 | HAPPY | **TV2** Nguồn ChatGPT Leaderboard `ACTIVE_IN_WINDOW` P&N ghép roster Members cùng ngày cuối | `G1`–`G4` cho ChatGPT; ngày hoạt động cuối = ngày cuối cửa sổ (thận trọng) | TV2 §4.2–§4.4, `QĐ-119b` | P2 · chờ Q-1, Q-6 | chưa (gói tool-vendor) | không thấy |
| `MF5-H-019` | B3 | HAPPY | **TV2** Người trong Members nhưng 0 token suốt bao phủ | `INACTIVE` (G4 theo ngày), **không** G3; G3 = không có trong Members lẫn Leaderboard | TV2 §4.5 | P2 · chờ Q-1 | chưa | không thấy |
| `MF5-H-020` | B3 | HAPPY | **TV2** Usage theo tài khoản `COMPANY` khớp người (Codex/Claude) | Chỉ cứu ghế (bằng chứng dương); ngày theo máy của công cụ đó thôi gán cho người giữ máy từ ngày có hàng theo tài khoản | TV2 §6.5, `FR-4.14a`(1) | P3 · chờ Q-5 | chưa | không thấy |
| `MF5-H-021` | B7/B9 | HAPPY | [R] Trưởng phòng đã quyết *Thu hồi* rồi nghỉ việc (kế nhiệm hiệu lực sau đó) | Thu hồi đi tiếp sau ân hạn 7 ngày, không giao kế nhiệm quyết lại; IT trả lại sau ngày kế nhiệm hiệu lực ⟹ về kế nhiệm quyết lại | `US-10-07` AC-14; `QĐ-110h` | P3 | không | chưa đo (ca [R]) |
| `MF5-H-022` | B7 | HAPPY | [R] Miễn trừ hết hạn khi người giữ đã có hoạt động lại | Không sinh khuyến nghị mới | `US-10-08` AC-3 | P3 | không | chưa đo (ca [R]) |
| `MF5-H-023` | B6 | HAPPY | [R] Trưởng phòng đổi quyết định sau khi IT trả lại | Bản ghi quyết định cũ giữ, bản mới thêm (không ghi đè); Audit có người quyết, vai, thời điểm, lựa chọn, lý do, hạn, bản chụp căn cứ | `US-10-06` AC-13 | P3 | không | chưa đo (ca [R]) |
| `MF5-H-024` | B6 | HAPPY | [R] Trưởng phòng mở hàng ghost seat của phòng mình | Hiện họ tên người giữ + bằng chứng tổng hợp (số ngày không hoạt động, nguồn, tin cậy, tiết kiệm tiềm năng); không log thô, không khối lượng dùng | `US-10-06` AC-22; `QĐ-114an`, `SoD-2` | P2 | có: DESH, FINH | chưa đo (ca [R]) |
| `MF5-E-001` | B6 | EXC | Checklist trưởng phòng có mục *Không* | Khóa *Giữ lại* và *Tạm miễn trừ*; chỉ còn *Thu hồi* (không có *Trả về*) | `QĐ-111be`, `QĐ-111ap` | P1 | — | có? tên chung (23 file; vd `provisioning-k1-checklist.policy.spec.ts`) |
| `MF5-E-002` | B6 | EXC | Checklist chưa trả lời hết | Không quyết được | `QĐ-111ap` | P2 | — | có? tên chung (41 file; vd `provisioning-k1-checklist-grant.policy.spec.ts`) |
| `MF5-E-003` | B7 | EXC | Miễn trừ không có thời hạn hoặc > 12 tháng | Từ chối (`GHOST_SEAT.PERIOD_INVALID`) | `FR-3.10`, `INV-09` | P2 | — | có (6 file; vd `quote.service.spec.ts`) |
| `MF5-E-004` | B6 | EXC | Quyết định thiếu lý do | Từ chối | MF-5 B6, `QĐ-104h` | P2 | — | có (11 file; vd `mf5-ghost-seat.flow-spec.ts`) |
| `MF5-E-005` | B6 | EXC | IT / Finance / Người duyệt chi / SA / trưởng phòng phòng khác quyết | 403 (`GHOST_SEAT.NOT_DECIDER`) | `QĐ-52a`, `SoD-2` | P1 | — | có (6 file; vd `decision.policy.spec.ts`) |
| `MF5-E-006` | B3 | EXC | Trưởng phòng mở danh sách khuyến nghị | Không thấy tầng *Theo dõi* (chỉ IT) | `QĐ-09`, `FR-4.12` | P2 | — | có? tên chung (10 file; vd `decision-routing.policy.spec.ts`) |
| `MF5-E-007` | B7 | EXC | Quyết lần nữa khuyến nghị đã quyết/đã đóng | Từ chối (`GHOST_SEAT.CLOSED`) | MF-5 B7 | P2 | — | có (1 file; vd `ghost-seat-decision.integration-spec.ts`) |
| `MF5-E-008` | B3 | EXC | Quyền có thời hạn còn ≤ 1 tháng lúc quét | Không sinh khuyến nghị (để tự hết hạn ở `SBF-03`) | `QĐ-103j`, `QĐ-103y`(1) | P2 | — | có (101 file; vd `request.steps.spec.ts`) |
| `MF5-E-009` | B8 | EXC | Trưởng phòng chọn Thu hồi khi quyền có thời hạn còn ≤ 1 tháng | Khuyến nghị tự đóng *để tự hết hạn*; không tạo tác vụ | `QĐ-103y`(1), `QĐ-104a` | P2 | — | có (4 file; vd `ghost-seat-state.policy.spec.ts`) |
| `MF5-E-010` | B6 | EXC | Quá hạn quyết 5 ngày LV | Chỉ nhắc trưởng phòng, cảnh báo IT, báo cáo; không tự quyết/thu hồi | `QĐ-66t`, `SoD-6` | P2 | — | không thấy |
| `MF5-E-011` | B6 | EXC | IT trả lại lần thứ hai | Từ chối (`GHOST_SEAT.ALREADY_RETURNED`) | `OI-02` | P2 | — | có (3 file; vd `decision-return.service.spec.ts`) |
| `MF5-E-012` | B6 | EXC | IT trả lại khi tác vụ thu hồi đã chạy/đã gỡ | Từ chối | MF-5 §5.2 ("trước khi gỡ") | P3 | — | có (6 file; vd `decision-return.service.spec.ts`) |
| `MF5-E-013` | B4/B6 | EXC | IT không phụ trách phòng người giữ đẩy sớm / trả lại | 403 (`NOT_IN_CHARGE`); người SA chỉ định làm thay tạm thì được | `QĐ-116i`, `QĐ-118g`, `QĐ-118e` | P2 | — | có (6 file; vd `board-reclaim.service.spec.ts`) |
| `MF5-E-014` | B4 | EXC | Đẩy sớm với checklist có *Không* | Không đẩy được; ở lại *Theo dõi* | `QĐ-111be` | P2 | — | có (33 file; vd `budget.steps.spec.ts`) |
| `MF5-E-015` | B4 | EXC | Đẩy sớm seat *tài khoản máy* hoặc người đang ân hạn điều chuyển | Từ chối | `QĐ-111ay`, `QĐ-110m`, `QĐ-110p` | P2 | — | có (34 file; vd `collector.steps.spec.ts`) |
| `MF5-E-016` | B5 | EXC | Phòng người giữ chưa có trưởng phòng | Chờ, không giao ai (`WAITING_FOR_HEAD`), kể cả khuyến nghị IT đẩy sớm; SA được báo | `QĐ-110i`, `QĐ-62c` | P1 | có: ITA2·M365 G3 (phòng ITO) | có (13 file; vd `held-notification.service.spec.ts`) |
| `MF5-E-017` | B5 | EXC | Người giữ đang ân hạn điều chuyển | Khuyến nghị tạm dừng, không vào hàng đợi trưởng phòng nào; kết thúc theo kết quả thu hồi quyền cũ; miễn trừ đang có trên quyền cũ **kết thúc cùng quyền cũ** (không giữ tới hết hạn) | `QĐ-110p`, `QĐ-90c`; `US-10-06` AC-15; `US-10-08` AC-7 | P2 | — | có? tên chung (15 file; vd `decision.policy.spec.ts`) |
| `MF5-E-018` | B5 | EXC | Người giữ nghỉ việc khi khuyến nghị đang tạm dừng | `G2` thay thế; cái cũ đóng *bị thay thế*, không vào tử/mẫu `KPI-5` | `QĐ-108i`, `QĐ-117b` | P3 | — | có? tên chung (4 file; vd `ghost-seat-state.policy.spec.ts`) |
| `MF5-E-019` | B7 | EXC | Trưởng phòng đổi *Thu hồi* thành Giữ/Miễn trừ sau khi IT trả lại | Báo nhân viên *thu hồi đã hủy* | `QĐ-62p`(1) | P3 | — | có? tên chung (14 file; vd `scenario-path.spec.ts`) |
| `MF5-E-020` | B9 | EXC | Seat vừa có *Thu hồi* ghost seat vừa thuộc hết hạn/thực thi lại/phần vượt | Một tác vụ thu hồi duy nhất | `QĐ-64a`, `QĐ-66u` | P2 | — | có (16 file; vd `revocation-sla.policy.spec.ts`) |
| `MF5-E-021` | B3 | EXC | Seat ít dùng nhưng có hoạt động | Không có `G5`; chỉ *không hoạt động* mới thành khuyến nghị | `QĐ-111ay` | P3 | — | có? tên chung (30 file; vd `shared-demo-v5-mapping.spec.ts`) |
| `MF5-E-022` | B1 | EXC | Ứng dụng không có nguồn usage | Chỉ `G1`/`G2`; bảng điều khiển không hiện *0 lãng phí* như kết luận `G3`/`G4` | MF-5 §5.2, `SBF-01` B7 | P1 | có: Slack, Zoom, Canva, Google Workspace | có (10 file; vd `super-admin-dashboard.service.spec.ts`) |
| `MF5-E-023` | B1/B3 | EXC | Lượt quét tuần chạy lại / hai lượt chồng nhau | Không sinh khuyến nghị trùng (cổng 8) | `FR-4.9` #8 | P2 | — | có (14 file; vd `revocation-open.policy.spec.ts`) |
| `MF5-E-024` | B9 | EXC | Tác vụ thu hồi ghost seat quá hạn thu hồi thường | Chỉ nhắc IT phụ trách (việc #7 phần MF-5 — chưa code) | `QĐ-116q` | P2 | — | có (2 file; vd `notification-text.absent.spec.ts`) |
| `MF5-E-025` | B9 | EXC | Hoàn tất thu hồi ghost seat trước khi hết ân hạn 7 ngày / không tệp | `PROVISIONING_TASK.NOT_BEFORE` / 422 `EVIDENCE_FILE_REQUIRED` (thứ tự: `NOT_BEFORE` trước) | `QĐ-62p`, SPEC §5.3, EF-05 | P1 | — | có (6 file; vd `mf5-ghost-seat.flow-spec.ts`) |
| `MF5-E-026` | B2 | EXC | **TV2** Nhập Leaderboard P&N thiếu `rosterImportId` / nguồn khác có roster / roster sai | `USAGE_IMPORT.ROSTER_REQUIRED` / `ROSTER_NOT_ALLOWED` / `ROSTER_INVALID` (`NOT_A_ROSTER`, `OTHER_APPLICATION`, `NOT_COMPLETED`, `DATE_MISMATCH`) — kiểm cả lúc xem trước và xác nhận | TV2 §4.4 R1–R4 | P2 · chờ Q-1 | — | không thấy |
| `MF5-E-027` | B2 | EXC | **TV2** Sửa nguồn đã có import `COMPLETED` làm đổi `rowMeaning`/`evidenceDirection` | 409 `USAGE_SOURCE.IN_USE` `details.fields` | TV2 §4.1 | P3 | — | có (1 file; vd `openapi-example-route-codes-usage.ts`) |
| `MF5-E-028` | B2 | EXC | **TV2** Mẫu `activityAmount` sai hình / ngưỡng không có cột số | 422 `TEMPLATE_INVALID` `ACTIVE_IN_WINDOW_SHAPE` / `CAPABILITY_MISMATCH` | TV2 §4.2 | P3 | — | không thấy |
| `MF5-E-029` | B2 | EXC | **TV2** Ô `Tokens` không phải số / thiếu `coverageFrom/To` / gửi JSON | Lỗi dòng `AMOUNT_INVALID` / `WINDOW_REQUIRED` / `REPORT_INVALID` `CSV_ONLY_SOURCE` | TV2 §4.3 | P3 | — | có (4 file; vd `vendor-import-parse.policy.spec.ts`) |
| `MF5-E-030` | B3 | EXC | **TV2** Ghế `K1` (Plus, ngoài workspace) với nguồn workspace P&N | Không nhận kết luận vắng (tránh G3 giả) | TV2 §4.6 | P3 · chờ Q-7 | — | không thấy |
| `MF5-E-031` | B2 | EXC | **TV2** Kênh tài khoản: máy chưa xác nhận thông báo có cờ tài khoản; `tenantRef` lạ; `OTHER` mang định danh | 403 `DEVICE.ACCOUNT_USAGE_NOT_ACKNOWLEDGED`; `TENANT_UNKNOWN` (không lưu định danh); 422 `VALIDATION_ERROR` cả lô | TV2 §6.1, §6.4 | P3 · chờ Q-5, Q-9 | — | không thấy |
| `MF5-E-032` | B3 | EXC | **TV2** Chỉ có ngày theo tài khoản, không dữ liệu khác | Không bao giờ kết luận vắng | TV2 §6.1(4), `FR-4.14a`(1) | P3 · chờ Q-5 | — | không thấy |
| `MF5-E-033` | B2 | EXC | **TV2** Phát hành thông báo có cờ tài khoản mà không bắt xác nhận lại | `MONITORING_NOTICE.REACKNOWLEDGEMENT_REQUIRED`; phát hành đúng ⟹ mọi máy chờ xác nhận lại | TV2 §6.2 | P3 · chờ Q-9 | — | không thấy |
| `MF5-E-034` | B2 | EXC | **TV2** Tool gửi bù > 14 ngày / ngày ngoài `[acceptFrom, min(acceptUntil, generatedAt)]` / `generatedAt` tương lai | Từng ngày `REJECTED` `OUTSIDE_WINDOW` / `FUTURE_GENERATED_AT`; ngày hợp lệ vẫn `ACCEPTED` | TV2 §6.4, §8.2 | P3 | — | có (4 file; vd `ai-usage-day.policy.spec.ts`) |
| `MF5-E-035` | B6 | EXC | [R] Trưởng phòng gọi xem nhật ký hoạt động thô của người giữ seat | Từ chối | `US-10-06` AC-6; `SoD-2` | P2 | — | chưa đo (ca [R]) |
| `MF5-E-036` | B3 | EXC | [R] IT không phụ trách phòng gọi API đọc thẻ ghost seat / usage của phòng đó | Từ chối ở API (không chỉ ẩn giao diện); được SA chỉ định làm thay tạm thì đọc và làm được, cờ *làm thay theo chỉ định* | `US-10-05` AC-8; `QĐ-111ax`, `QĐ-118e` | P2 | — | chưa đo (ca [R]) |
| `MF5-E-037` | B9 | EXC | [R] Tác vụ thu hồi ghost seat đang lỗi chờ IT chọn thử lại / làm tay / đóng thất bại | Khuyến nghị vẫn ở trạng thái chưa xử lý xong; không ghi tiết kiệm nào | `US-10-07` AC-13 | P3 | — | chưa đo (ca [R]) |
| `MF5-E-038` | B4 | EXC | [R] IT đẩy sớm khuyến nghị của quyền có thời hạn còn ≤ 1 tháng | Không đẩy được (mục `5.3-02` hệ thống tự kiểm) | Bộ chính sách khởi tạo `POL-USAGE` checklist `5.3-02`; `QĐ-103j`, `QĐ-103y` | P3 | — | chưa đo (ca [R]) |

**Đếm MF-5:** HAPPY 24 (P1 8, P2 9, P3 7) · EXC 38 (P1 5, P2 19, P3 14) · dấu vết test: có 27, có? 16, không thấy 11, chưa đo 8 · trong đó TV2: H 3/E 9 · thêm bởi reviewer [R]: H 4/E 4.


## SBF-01 · Khởi tạo tổ chức và dữ liệu ban đầu

Nguồn: `SBF-01-organization-setup-initial-data.md` v2.2; `QĐ-87f/g`, `QĐ-93f`, `QĐ-114ad`, `QĐ-115f/u`, `QĐ-116n/t/z`, `QĐ-117e`, `QĐ-120k`. Việc #11(a) (bước 5 đọc import usage thật) thuộc gói tool-vendor; #11(b) (cột cờ tài khoản máy) gói flow phụ.

**Bước nghiệp vụ**

| Bước | Actor | Việc | Trạng thái trước | Trạng thái sau |
| --- | --- | --- | --- | --- |
| S1 | Super Admin | Lệnh khởi tạo | — | Có SA |
| S2–S4 | Super Admin | Phòng, hồ sơ (`SBF-01a`), trưởng phòng, IT phụ trách | — | Bước 1 xong |
| S5 | Finance | Cost Center | — | — |
| S6–S7 | IT Admin | Danh mục, workspace, thuê bao, lô; nhập hiện trạng ghế/máy | — | Sổ số seat mở |
| S8 | Hệ thống | `G1`/`G2` đầu tiên | — | — |
| S9 | IT Admin | Usage tùy chọn (`SBF-04a`) | — | — |

**Ca kiểm**

| ID | Bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `S01-H-001` | S1 | HAPPY | Chạy lệnh khởi tạo một lần ngoài ứng dụng | Một giao dịch; không tạo Cost Center/chức vụ/hồ sơ IT; chạy lại không sửa | `QĐ-87f`, `QĐ-67a` | P3 | có (installation) | có? tên chung (114 file; vd `bootstrap.arguments.spec.ts`) |
| `S01-H-002` | S2 | HAPPY | SA tạo phòng | Không cần căn cứ; audit người/thời điểm/giá trị | `QĐ-93f`(1), `FR-8.3` | P2 | có | có (10 file; vd `audit.api.spec.ts`) |
| `S01-H-003` | S4 | HAPPY | Gán trưởng phòng, IT phụ trách; phòng thiếu một trong hai | Chỉ cảnh báo, không chặn | `QĐ-93f`(1), `QĐ-87f` | P2 | có: ITO không trưởng phòng | có (7 file; vd `departments.http-spec.ts`) |
| `S01-H-004` | S5 | HAPPY | Finance tạo Cost Center `Unit` cho phòng đã có | Liên kết phòng; có thể làm sau | `QĐ-87g` | P2 | có | có (5 file; vd `inspection-facts.policy.spec.ts`) |
| `S01-H-005` | S6 | HAPPY | IT khai ứng dụng, gói, workspace (≥ 2 admin), thuê bao nhiều dòng, lô `K4` | Ghi được; mỗi thuê bao/workspace/lô một IT phụ trách | `QĐ-115c`, `QĐ-115d`, `QĐ-114ae`, `QĐ-116o` | P2 | có: 10 thuê bao, 2 lô | có? tên chung (161 file; vd `shared-demo-v5-seats.spec.ts`) |
| `S01-H-006` | S7 | HAPPY | Nhập hiện trạng ghế một lần | Mỗi dòng thuê bao mở sổ số seat bằng dòng `INITIAL`; seat không khớp ai ⟹ hàng *tài khoản chưa khớp* (không lỗi dòng) | `QĐ-114ad`, `QĐ-115f`, `QĐ-99k`(b) | P2 | có | có (2 file; vd `seat-baseline-import-http.integration-spec.ts`) |
| `S01-H-007` | S7 | HAPPY | Seat *tài khoản máy* khai bằng cột cờ của tệp mẫu | Ghi như seat của IT Admin, ghi chú bắt buộc (việc #11b — chưa code) | `QĐ-116z`, `QĐ-110m` | P3 | không | không thấy |
| `S01-H-008` | S8 | HAPPY | Lượt `G1`/`G2` đầu tiên | Chạy một lần theo sự kiện; không lãng phí ⟹ nói rõ phạm vi, không hiện *0 lãng phí*; không thu hồi tự động | `SBF-01` B7, `SoD-6` | P3 | có | có? tên chung (1 file; vd `openapi-presentation.http-spec.ts`) |
| `S01-H-009` | S6 | HAPPY | Máy tem cũ nhập mã tay `IT-OLD-0042` | Chấp nhận (khớp `[A-Z0-9-]{3,20}`, không khớp mẫu tự sinh) | `QĐ-115u`, `QĐ-116t` | P3 | không | có (18 file; vd `asset-code.policy.spec.ts`) |
| `S01-H-010` | S6 | HAPPY | Nhập hiện trạng máy đang giao + kích hoạt khóa + số lượt đã dùng | Ghi; máy giao từ trước ký bổ sung `BM-06` | `QĐ-116n` | P3 | không | có (2 file; vd `initial-record.service.spec.ts`) |
| `S01-E-001` | S7 | EXC | Nhập ghế khi bước 1 hoặc 3 chưa xong | Chặn | `BR-01.1` | P3 | — | có (14 file; vd `seat-baseline-rows.policy.spec.ts`) |
| `S01-E-002` | S7 | EXC | Dòng vượt số đã mua / chồng lấn / nhà thầu thiếu ngày kết thúc / ngoài tên miền / tài khoản dùng chung | Lỗi dòng, không ghi dòng đó | `INV-01`, `INV-02`, `INV-07`, `FR-2.9`, `QĐ-75d` | P2 | — | có (13 file; vd `budget-template-source.spec.ts`) |
| `S01-E-003` | S7 | EXC | Tệp thiếu cột / không đọc được | Từ chối ở bước tải (`FILE_MISSING_COLUMNS`/`FILE_UNREADABLE`) | Khung import sáu bước (`US-02-01`) | P3 | — | có (6 file; vd `employee-import.http-errors.spec.ts`) |
| `S01-E-004` | S6 | EXC | Hai dòng cùng gói trong một workspace | Chặn mọi lúc, kể cả khởi tạo | `QĐ-116ag`, `QĐ-104k`(3) | P3 | — | có? tên chung (12 file; vd `license-lot-invoice.service.spec.ts`) |
| `S01-E-005` | S6 | EXC | Workspace < 2 IT Admin đang làm việc | Khởi tạo: cho nhập + cờ *thiếu admin*; sau khởi tạo khai mới: chặn | `QĐ-117e`, `QĐ-114ae` | P3 | — | có? tên chung (42 file; vd `catalog.steps.spec.ts`) |
| `S01-E-006` | S6 | EXC | Mã tay khớp dạng tự sinh (`LAP-26-0001`) hoặc nhập tay khi đã vận hành | Từ chối | `QĐ-116t`, `QĐ-115u` | P3 | — | có (3 file; vd `initial-record.service.spec.ts`) |
| `S01-E-007` | S6 | EXC | Nhập máy đang giao cho người chưa xếp phòng | `DEVICE.HOLDER_UNPLACED` | `QĐ-120k` | P3 | — | có (6 file; vd `initial-record.service.spec.ts`) |
| `S01-E-008` | S2 | EXC | Tạo phòng khi vận hành ngoài kỳ lập ngân sách | Từ chối (`DEPARTMENT.OUTSIDE_BUDGET_PERIOD`) | `QĐ-104e`(3) | P3 | — | có (2 file; vd `department-creation-window.integration-spec.ts`) |
| `S01-E-009` | S9 | EXC | Bước 5 checklist khi đã có import usage | Phải đọc trạng thái import thật (hiện luôn `NOT_AVAILABLE` — việc #11a, gói tool-vendor) | `US-02-04`; SBF-REMAINING #11a | P3 | — | có? tên chung (8 file; vd `onboarding.service.spec.ts`) |
| `S01-E-010` | S7 | EXC | Thuê bao/seat của phòng chưa có Cost Center | Chi phí vào *Chưa phân bổ Cost Center*, báo Finance; nghiệp vụ có chi phí bị chặn | `QĐ-87d`(3), `QĐ-87g` | P3 | — | có? tên chung (27 file; vd `budget-adjustment.policy.spec.ts`) |
| `S01-E-011` | S7 | EXC | Seat của người nghỉ trước khởi tạo | Không import hồ sơ đã nghỉ lịch sử; seat vào hàng *tài khoản chưa khớp* | `QĐ-118c`, `QĐ-99k` | P3 | — | có (3 file; vd `audit-action-catalog.gate-spec.ts`) |
| `S01-E-012` | S4 | EXC | [R] Phân công một IT Admin phụ trách phòng thứ 5 | Từ chối phân công (trần 4 phòng chỉ áp cho phân công; làm thay tạm thì chỉ cảnh báo — xem `S18-E-015`) | `QĐ-110l`, `QĐ-118j`; QT §D | P3 | — | chưa đo (ca [R]) |

**Đếm SBF-01:** HAPPY 10 (P1 0, P2 5, P3 5) · EXC 12 (P1 0, P2 1, P3 11) · dấu vết test: có 13, có? 7, không thấy 1, chưa đo 1 · thêm bởi reviewer [R]: H 0/E 1.


## SBF-01a · Hồ sơ nhân viên mới và tài khoản

Nguồn: `SBF-01a-workforce-record-account-onboarding.md` v1.6; `QĐ-93a/b/e/f/g/i`, `QĐ-99k`, `QĐ-114c`, `QĐ-116w`, `QĐ-120j`; DEC-1203 Q-12/Q-13 (thư thật, `MAIL_ALLOWED_RECIPIENTS`).

**Bước nghiệp vụ**

| Bước | Actor | Việc | Trạng thái trước | Trạng thái sau |
| --- | --- | --- | --- | --- |
| A1 | Super Admin | Nhập hồ sơ (tay/import) | — | Hồ sơ (có phòng hoặc chưa xếp phòng) |
| A2 | Super Admin | Xếp phòng lần đầu | Chưa xếp phòng | Thành viên phòng |
| A3 | Hệ thống | Báo trưởng phòng + IT phụ trách | — | — |
| A4 | Super Admin | Tạo tài khoản, gán vai, gửi lời mời | Không tài khoản | Chờ kích hoạt |
| A5 | Nhân viên | Mở lời mời, đặt mật khẩu | Chờ kích hoạt | Đã kích hoạt |

**Ca kiểm**

| ID | Bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `S01a-H-001` | A1/A3 | HAPPY | SA nhập hồ sơ có mã phòng hợp lệ | Hồ sơ + giai đoạn thành viên phòng; báo trưởng phòng và IT phụ trách | `QĐ-93f`, `QĐ-87b`(3)(4) | P2 | có | có (10 file; vd `audit.api.spec.ts`) |
| `S01a-H-002` | A1 | HAPPY | Hồ sơ không có mã phòng (kể cả file không có cột phòng) | Hợp lệ, trạng thái *chưa xếp phòng* | `QĐ-93g`(1) | P2 | có: NV-SA (ngoại lệ seed) | có? tên chung (86 file; vd `bootstrap.arguments.spec.ts`) |
| `S01a-H-003` | A2 | HAPPY | Xếp phòng lần đầu: phòng hoạt động, ngày ≥ hôm nay và ≥ ngày vào | Thành viên phòng; báo trưởng phòng + IT của phòng đó; không căn cứ, không rà soát | `QĐ-93g`(3), `QĐ-99k`(a) | P2 | không | có (10 file; vd `people-admin.steps.spec.ts`) |
| `S01a-H-004` | A4 | HAPPY | Tạo tài khoản + gán vai | Email đăng nhập = email công ty; gửi lời mời dùng một lần | `FR-8.6`, `QĐ-114c`, `FR-8.8` | P1 | có: DES4 (lời mời chưa kích hoạt) | có (3 file; vd `audit-query-http.integration-spec.ts`) |
| `S01a-H-005` | A5 | HAPPY | Nhân viên mở lời mời còn hiệu lực, tự đặt mật khẩu | Tài khoản kích hoạt; vai đặc quyền có hiệu lực từ đây | `US-01-10`, SBF-01a B9 | P1 | có: DES4 | có (1 file; vd `openapi-example-manifest.ts`) |
| `S01a-H-006` | A4 | HAPPY | Gửi lại lời mời | Lời mời cũ vô hiệu | SBF-01a §5.1 | P2 | không | có (3 file; vd `app-users.controller.spec.ts`) |
| `S01a-H-007` | A4 | HAPPY | Người mới có ngày vào tương lai | Gửi lời mời trước ngày vào; quyền chỉ hiệu lực từ ngày vào | `QĐ-100ag` | P3 | không | có? tên chung (3 file; vd `assignment.policy.spec.ts`) |
| `S01a-H-008` | A1 | HAPPY | Đổi email công ty của người có tài khoản | Email đăng nhập đổi theo; thư tới cả địa chỉ cũ và mới; sinh việc rà quyền cho IT phụ trách phòng | `QĐ-114c`, `QĐ-116w` | P3 | không | có (4 file; vd `account-login-email-follow.service.spec.ts`) |
| `S01a-E-001` | A1 | EXC | Mã phòng không có hoặc đã ngừng | Lỗi dòng; không tự tạo phòng/Cost Center | `FR-9.7`, `QĐ-93g` | P2 | — | có (1011 file; vd `bootstrap.arguments.spec.ts`) |
| `S01a-E-002` | A1 | EXC | Mã nhân viên sai format | Lỗi dòng | `QĐ-93i` | P3 | — | có (7 file; vd `employee-import-template.policy.spec.ts`) |
| `S01a-E-003` | A1 | EXC | Email trùng sau chuẩn hóa / trùng nhân viên đã có | Dòng sau lỗi, không ghi đè | SBF-01a B2 | P2 | — | có? tên chung (16 file; vd `employee-import-confirmation.service.spec.ts`) |
| `S01a-E-004` | A1 | EXC | Import lại nhân viên đã có mà khác cột | Liệt kê, không ghi; đổi phòng phải qua điều chuyển | SBF-01a B2 | P3 | — | có (22 file; vd `employee-import-confirmation.service.spec.ts`) |
| `S01a-E-005` | A1 | EXC | Hồ sơ của chính SA | Từ chối | `QĐ-87c` | P3 | — | có (19 file; vd `app-users.controller.spec.ts`) |
| `S01a-E-006` | A1 | EXC | IT / trưởng phòng / Finance / Employee nhập hồ sơ | 403 | `QĐ-82i` | P3 | — | có? tên chung (293 file; vd `demo-api-client.spec.ts`) |
| `S01a-E-007` | A4 | EXC | Tạo tài khoản cho người đã nghỉ, đã có tài khoản, chưa có email công ty, email đã dùng | Từ chối (`EMPLOYEE_TERMINATED`, `ALREADY_EXISTS_FOR_EMPLOYEE`, `LOGIN_EMAIL_TAKEN`…) | `QĐ-114c` | P2 | — | có (4 file; vd `people-admin.steps.spec.ts`) |
| `S01a-E-008` | A4 | EXC | Vi phạm ràng buộc vai (Người duyệt chi kiêm vai, SA kiêm IT/FINANCE/MANAGER, FINANCE thứ hai, thao tác lên tài khoản chính mình) | Từ chối | `QĐ-93a`, `QĐ-93b`, `QĐ-93e`, SBF-01a B7 | P2 | — | có (231 file; vd `inspect-report.spec.ts`) |
| `S01a-E-009` | A5 | EXC | Lời mời hết hạn / đã dùng / đã bị thay | Từ chối (`AUTH.INVITATION_INVALID`); SA gửi lại | SBF-01a B10 | P2 | — | có (7 file; vd `app-users.controller.spec.ts`) |
| `S01a-E-010` | A2 | EXC | Xếp phòng lần đầu ngày trước hôm nay / trước ngày vào; người đang bàn giao để nghỉ | Từ chối | `QĐ-93g`(3) | P3 | — | có (9 file; vd `people-admin.steps.spec.ts`) |
| `S01a-E-011` | A2 | EXC | Nhân viên chỉ có lần xếp phòng tương lai gửi Request / có việc kỹ thuật | `EMPLOYEE.NOT_STARTED` | `QĐ-120j` | P2 | — | có (30 file; vd `device-attributes.http-errors.spec.ts`) |
| `S01a-E-012` | A1 | EXC | Nhân viên chưa xếp phòng gửi Request | Bị chặn; báo SA | `QĐ-93g`(4), `QĐ-99k` | P3 | — | có? tên chung (43 file; vd `organization.steps.spec.ts`) |
| `S01a-E-013` | A1 | EXC | Xóa email công ty khi còn tài khoản | `WORK_EMAIL_REQUIRED_FOR_ACCOUNT` | `QĐ-114c` | P3 | — | có (2 file; vd `employee-maintenance.service.spec.ts`) |
| `S01a-E-014` | A1 | EXC | File mới thiếu một người đang giữ seat | Không tự đánh dấu nghỉ; vào hàng cần xem xét | SBF-01a B3 | P3 | — | có (12 file; vd `employee-import-result.json.spec.ts`) |
| `S01a-E-015` | A4 | EXC | Thư mời tới địa chỉ ngoài `MAIL_ALLOWED_RECIPIENTS` (SMTP thật Resend) | Chặn trước khi gửi, không bounce | DEC-1203 Q-12, Q-13, lần 4 (R3-I3) | P2 | — | không thấy |

**Đếm SBF-01a:** HAPPY 8 (P1 2, P2 4, P3 2) · EXC 15 (P1 0, P2 7, P3 8) · dấu vết test: có 17, có? 5, không thấy 1, chưa đo 0.


## SBF-02 · Nghỉ dài và quay lại

Nguồn: `SBF-02-extended-leave-return.md` v1.6; `QĐ-80b/c`, `QĐ-77j`, `QĐ-111bd`, `US-03-03` AC-1/2, `FR-4.9` cổng 3. Việc #10 (tạm dừng thay vì đóng `OUT_OF_SCOPE`) chưa code, xếp gói tool-vendor + MF-5 (xem Q-B02).

**Bước nghiệp vụ**

| Bước | Actor | Việc | Trạng thái trước | Trạng thái sau |
| --- | --- | --- | --- | --- |
| L1 | Super Admin | Xác minh (`SBF-13`) rồi ghi nghỉ dài | Đang làm | Nghỉ dài |
| L2 | Hệ thống | Cổng 3: dừng `G3`/`G4`, tạm dừng khuyến nghị mở; báo nhân viên + trưởng phòng | — | — |
| L3 | Super Admin | Quay lại / đổi ngày / nghỉ việc | Nghỉ dài | Đang làm / nghỉ dài / `MF-2` |

**Ca kiểm**

| ID | Bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `S02-H-001` | L1 | HAPPY | SA ghi nghỉ dài: ngày bắt đầu, ngày dự kiến quay lại, căn cứ chữ | Nhân viên *nghỉ dài*; không lưu lý do/dữ liệu y tế; báo nhân viên + trưởng phòng | `QĐ-111bd`, `QĐ-80e`, `QĐ-87b`(3) | P2 | một phần: ENG5 (N01 còn chờ xác minh) | có (6 file; vd `notification-text.clarity-ops.spec.ts`) |
| `S02-H-002` | L2 | HAPPY | Người nghỉ dài có khuyến nghị `G3`/`G4` đang mở | Không sinh `G3`/`G4` mới (lý do *cổng 3*); khuyến nghị đang mở **tạm dừng, không đóng** (code hiện đóng `OUT_OF_SCOPE` — việc #10) | `US-03-03` AC-1/2, `FR-4.9` #3 | P2 | không | không thấy |
| `S02-H-003` | L2 | HAPPY | Người nghỉ dài có seat `G1`/`G2` | `G1`/`G2` không bị ảnh hưởng | SBF-02 B3 | P3 | không | có (4 file; vd `escalation.policy.spec.ts`) |
| `S02-H-004` | L3 | HAPPY | Quay lại đúng ngày dự kiến | SA xác nhận, căn cứ điền sẵn (sửa được); *đang làm*; ngày nghỉ loại khỏi số ngày không hoạt động | `QĐ-80b`, `QĐ-111bd` | P2 | không | có (4 file; vd `notification-text.clarity-ops.spec.ts`) |
| `S02-H-005` | L3 | HAPPY | Quay lại khác ngày / đổi ngày / gia hạn, có căn cứ mới | Ngày mới thành ngày đã duyệt cho nhắc và lần quay lại sau | `QĐ-80c` | P3 | không | có (4 file; vd `notification-text.clarity-ops.spec.ts`) |
| `S02-H-006` | L3 | HAPPY | Nghỉ việc trong lúc nghỉ dài | Ghi theo `MF-2` (kỳ nghỉ kết thúc lúc ghi); khuyến nghị tạm dừng vẫn tạm dừng | `QĐ-77j` | P3 | không | có? tên chung (15 file; vd `notification-text.clarity-ops.spec.ts`) |
| `S02-E-001` | L1 | EXC | Ghi nghỉ dài thiếu căn cứ | Không ghi được | `QĐ-111bd` | P3 | — | có? tên chung (48 file; vd `notices.steps.spec.ts`) |
| `S02-E-002` | L3 | EXC | Khác ngày đã duyệt mà thiếu căn cứ mới | Từ chối; vẫn *nghỉ dài* | `QĐ-80c` | P3 | — | có (4 file; vd `long-leave-integrity.integration-spec.ts`) |
| `S02-E-003` | L3 | EXC | Quá ngày dự kiến quay lại, không cập nhật | Chỉ nhắc SA; trạng thái không tự đổi | SBF-02 §5.1 | P3 | — | có (1 file; vd `long-leave-return.integration-spec.ts`) |
| `S02-E-004` | L1 | EXC | Ghi nghỉ dài | Không thu hồi quyền, không khóa đăng nhập, không đổi phòng | `FR-8.9` | P2 | — | có? tên chung (14 file; vd `app-users.controller.spec.ts`) |
| `S02-E-005` | L1 | EXC | SA ghi nghỉ dài cho chính mình | Từ chối | `QĐ-87c` | P3 | — | có (13 file; vd `app-users.controller.spec.ts`) |
| `S02-E-006` | L2 | EXC | Hồ sơ bẫy TC-2: người nghỉ dài không dùng seat ≥ 90 ngày | **Không** sinh khuyến nghị `G3`/`G4` | `TC-2`, `FR-4.9` #3, `GĐ-7` | P1 | không (ENG5 chỉ có thông báo chờ ⟹ vẫn G3) | có (4 file; vd `escalation.policy.spec.ts`) |
| `S02-E-007` | L3 | EXC | Hủy bàn giao bắt đầu từ nghỉ dài | Về *nghỉ dài* nếu ngày quay lại chưa qua | `QĐ-77j` | P3 | — | có? tên chung (122 file; vd `bootstrap.arguments.spec.ts`) |
| `S02-E-008` | L3 | EXC | Quay lại khi khuyến nghị đang tạm dừng vì nghỉ dài | Khuyến nghị tiếp tục (không phải mở mới) | `US-03-03` AC-2 | P3 | — | có? tên chung (3 file; vd `ghost-seat-transfer-pause.integration-spec.ts`) |

**Đếm SBF-02:** HAPPY 6 (P1 0, P2 3, P3 3) · EXC 8 (P1 1, P2 1, P3 6) · dấu vết test: có 8, có? 5, không thấy 1, chưa đo 0.


## SBF-04 · Phát hiện và định tuyến ghost seat (8 cổng FR-4.9, hồ sơ bẫy TC-2)

Nguồn: `SBF-04-ghost-seat-detection-routing.md` v1.9; `FR-4.9` (8 cổng), `FR-4.10`, `FR-4.11`, `FR-4.12`, `TC-1…TC-4`; `QĐ-101b`, `QĐ-108i`, `QĐ-119b/d`, `QĐ-35b`. Hồ sơ bẫy TC-2 (5 loại) đánh dấu **[TC-2]**: mọi ca này phải **không** sinh khuyến nghị.

**Bước nghiệp vụ**

| Bước | Actor | Việc | Trạng thái trước | Trạng thái sau |
| --- | --- | --- | --- | --- |
| D1 | Hệ thống | Lịch ngày/tuần | — | — |
| D2 | Hệ thống | 8 cổng + trạng thái bằng chứng | — | Đánh giá / bỏ qua kèm lý do |
| D3 | Hệ thống | Có khuyến nghị cần định tuyến? | — | — |
| D4 | Hệ thống | Chụp bằng chứng, tin cậy, tiềm năng | — | — |
| D5 | Hệ thống | Ai quyết? | — | Giao / tạm dừng / chờ |

**Ca kiểm**

| ID | Bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `S04-H-001` | D3 | HAPPY | Phân tầng theo số ngày không hoạt động | *Theo dõi* 30–59 (chỉ IT thấy); *Cần xem xét* ≥ 60; *Cần xử lý* ≥ 90 / chưa từng / đã nghỉ | `FR-4.12` | P1 | có | có? tên chung (13 file; vd `decision-routing.policy.spec.ts`) |
| `S04-H-002` | D5 | HAPPY | Khuyến nghị *Cần xử lý* | Gửi trưởng phòng và IT, gộp theo tuần | SBF-04 B5 | P2 | có: ENG5·Jira | có? tên chung (14 file; vd `inbox-mf23.policy.spec.ts`) |
| `S04-H-003` | D2 | HAPPY | Mỗi seat trong lượt quét | Được đánh giá hoặc bỏ qua **kèm lý do** (xem được danh sách bỏ qua) | SBF-04 §3 | P2 | có | có? tên chung (79 file; vd `csv.spec.ts`) |
| `S04-H-004` | D2 | HAPPY | Nguồn `POSITIVE_AND_NEGATIVE` đủ 3 điều kiện; người không xuất hiện / ô ngày trống (*Never*) | *Chưa từng hoạt động* ⟹ `G3` | `FR-4.10`, `QĐ-119b`, `QĐ-119d` | P1 | có: ITA2·M365 (ô trống), ENG5·Jira (`Never`) | có (5 file; vd `usage-assessment.policy.spec.ts`) |
| `S04-H-005` | D1 | HAPPY | `G1` ngoài số seat cần | Seat *Trống* giảm ở điểm điều chỉnh kế tiếp (`SBF-20`), không phải ghost seat cần quyết | `QĐ-104d`(1), `QĐ-103e` | P3 | có: G1 ×10 | có? tên chung (5 file; vd `seed-steps.spec.ts`) |
| `S04-H-006` | D2 | HAPPY | [R] Assignment khởi tạo `RECORDED` (không có tác vụ cấp) | Ngày dùng được = ngày ghi nhận; không suy ngày hoạt động/không hoạt động nào trước đó | `US-10-02` AC-13; `QĐ-77n` | P3 | có (ghế nền seed) | chưa đo (ca [R]) |
| `S04-H-007` | D3 | HAPPY | [R] Ứng dụng có ngưỡng *Cần xem xét* riêng (vd. 120 ngày) | Ngưỡng ứng dụng thắng ngưỡng tổ chức và mặc định; không có ngưỡng theo phòng | `US-10-03` AC-6 | P3 | không | chưa đo (ca [R]) |
| `S04-E-001` | D2 | EXC | Cổng 1: `K5` không phí / mô hình giá khác | Loại, ghi lý do | `FR-4.9` #1, `QĐ-117o` | P3 | — | có (125 file; vd `seed-runner.spec.ts`) |
| `S04-E-002` | D2 | EXC | **[TC-2]** Cổng 2: seat cờ *dùng cho tài khoản máy* | Không đánh giá; 0 khuyến nghị | `FR-4.9` #2, `QĐ-110m`, `TC-2` | P1 | không (seed không có seat cờ máy) | có (135 file; vd `shared-demo-v5-devices.spec.ts`) |
| `S04-E-003` | D2 | EXC | **[TC-2]** Cổng 3: đang bàn giao / nghỉ dài / ân hạn điều chuyển | Không đánh giá `G3`/`G4` | `FR-4.9` #3, `TC-2` | P1 | có: ITA3·M365 `EXCLUDED` (bàn giao) | có (4 file; vd `escalation.policy.spec.ts`) |
| `S04-E-004` | D2 | EXC | **[TC-2]** Cổng 4: nhân viên/ghế mới — chưa dùng được hoặc ngày dùng được < 14 ngày | Loại `EXCLUDED` | `FR-4.9` #4, `TC-2` | P1 | có: ENG3·M365, ENG2·Jira, DES1/FIN1·Figma | có (4 file; vd `parameter-definitions.policy.spec.ts`) |
| `S04-E-005` | D2 | EXC | **[TC-2]** Cổng 5: ngày dùng được sau khi cửa sổ dữ liệu bắt đầu, bao phủ dưới ngưỡng | Loại kèm lý do (`INSUFFICIENT_EVIDENCE`) | `FR-4.9` #5, `OI-12a/b`, `TC-2` | P1 | không rõ (README không nêu ca riêng) | có (2 file; vd `usage-gates.policy.spec.ts`) |
| `S04-E-006` | D2 | EXC | Cổng 6: nguồn quá ngưỡng độ mới (nhà cung cấp 7 ngày, collector 14 ngày) | Dừng `G3`/`G4` cả ứng dụng, cảnh báo dữ liệu lỗi thời; bằng chứng dương nguồn khác vẫn tính | `FR-4.9` #6, `QĐ-101b`, `TC-4` | P1 | có: GitHub `STALE_SOURCE` | có (2 file; vd `ghost-seat-g3-g4.integration-spec.ts`) |
| `S04-E-007` | D2 | EXC | Cổng 7: đang miễn trừ | Không đánh giá | `FR-4.9` #7 | P1 | có: FIN1·Jira | có? tên chung (5 file; vd `notification-text.absent.spec.ts`) |
| `S04-E-008` | D2 | EXC | Cổng 8: đã có khuyến nghị mở (kể cả tạm dừng) | Không trùng; riêng `G2` thay khuyến nghị tạm dừng | `FR-4.9` #8, `QĐ-108i` | P2 | — | có (4 file; vd `internal-rules.policy.spec.ts`) |
| `S04-E-009` | D2 | EXC | `G1`/`G2` với cổng 2–7 | Chỉ áp cổng 1 và 8 | `FR-4.9` | P3 | — | có? tên chung (21 file; vd `board-query.service.spec.ts`) |
| `S04-E-010` | D3 | EXC | **[TC-2]** Định danh chưa khớp | Không kết luận; nằm trong kết quả import chờ khớp tay | `FR-4.10`, `QĐ-111ax`, `TC-2`, `TC-4` | P1 | có: CEO·Figma `UNMATCHED_IDENTITY` | có (10 file; vd `plan-usage.policy.spec.ts`) |
| `S04-E-011` | D2 | EXC | Nguồn chỉ bằng chứng dương (danh sách thành viên) | `INSUFFICIENT_EVIDENCE`; chỉ `G1`/`G2` | `FR-4.1`, `FR-4.14a`, `QĐ-119b` | P1 | có: Adobe, ChatGPT Team | không thấy |
| `S04-E-012` | D2 | EXC | Chỉ có bằng chứng từ collector | `INSUFFICIENT_EVIDENCE` (không bao giờ một mình đủ cho `G3`/`G4`) | `FR-4.14a` | P2 | — | có (2 file; vd `usage-gates.policy.spec.ts`) |
| `S04-E-013` | D2 | EXC | Ứng dụng chưa có dữ liệu | `NO_DATA`, không kết luận | `FR-4.10` | P1 | có: Slack, Zoom, Canva, Google Workspace | có (10 file; vd `super-admin-dashboard.service.spec.ts`) |
| `S04-E-014` | D2 | EXC | Chỉ có sự kiện xác thực (SSO) | Không tính là hoạt động | `FR-4.11`, `QĐ-35c` | P2 | — | có (7 file; vd `vendor-files.spec.ts`) |
| `S04-E-015` | D4 | EXC | Nguồn khai định nghĩa *lỏng* (`LOOSE`) | Hạ một bậc tin cậy | `QĐ-119b`, `QĐ-35b` | P3 | — | có? tên chung (1 file; vd `usage-evidence.integration-spec.ts`) |
| `S04-E-016` | D2 | EXC | Quyền gắn máy (`DEVICE_KEY`, `DEVICE_BUNDLED`) | Không vào rà soát ghost seat | `QĐ-115t`, BRD 5.10 | P3 | — | có (2 file; vd `internal-rules-g1.service.spec.ts`) |
| `S04-E-017` | D2 | EXC | Ứng dụng nhóm *Liên lạc* | Không thu usage ⟹ `NO_DATA` | `QĐ-111e`, `ADR-10` | P2 | có: Slack, Zoom | có? tên chung (12 file; vd `functional-group-standard.policy.spec.ts`) |
| `S04-E-018` | D1 | EXC | Seat người nghỉ đã có tác vụ thu hồi `MF-2` | Không sinh `G2` lần nữa | SBF-04 §5.1 | P2 | có: ENG4 ×3 `RECLAIM_DECIDED` | có (15 file; vd `board-reclaim.service.spec.ts`) |
| `S04-E-019` | D4 | EXC | Khuyến nghị với cổng trượt | Không có mức *Thấp*: cổng trượt thì không khuyến nghị, chỉ trạng thái + lý do | `QĐ-35b` | P3 | — | có? tên chung (8 file; vd `mf5-ghost-seat.flow-spec.ts`) |
| `S04-E-020` | D1 | EXC | [R] [TC-1] Thuê bao có lời mời nhà cung cấp chưa chấp nhận | Lời mời chờ vẫn chiếm chỗ (`INV-01`); không sinh `G1` cho chỗ đó | `US-10-01` AC-9; `INV-01`, `TC-1` | P2 | — | chưa đo (ca [R]) |
| `S04-E-021` | D2 | EXC | [R] [TC-2] Quyền có tác vụ cấp còn *chờ chấp nhận*; hoặc lời mời vừa được chấp nhận | Chờ chấp nhận ⟹ bỏ qua lý do *quyền chưa sẵn sàng*; đã chấp nhận ⟹ cổng 4 tính 14 ngày từ **ngày chấp nhận**, không từ ngày ghi Assignment | `US-10-02` AC-12; `QĐ-77n`, `FR-4.9` #4 | P2 | — | chưa đo (ca [R]) |

**Đếm SBF-04:** HAPPY 7 (P1 2, P2 2, P3 3) · EXC 21 (P1 9, P2 7, P3 5) · dấu vết test: có 14, có? 9, không thấy 1, chưa đo 4 · thêm bởi reviewer [R]: H 2/E 2.


## SBF-04a · Nhập bằng chứng usage và khớp định danh

Nguồn: `SBF-04a-usage-evidence-intake-identity-matching.md` v1.2; `FR-4.2…4.8`, `FR-10.4`, `INV-12`, `QĐ-28a`, `QĐ-111ax/aw/e`, `QĐ-114j`, `QĐ-119c`. Phần `ACTIVE_IN_WINDOW`/roster thuộc TV2 (ca ở MF-5).

**Bước nghiệp vụ**

| Bước | Actor | Việc | Trạng thái trước | Trạng thái sau |
| --- | --- | --- | --- | --- |
| U1 | IT phụ trách | Tải file theo mẫu nguồn | — | Import `UPLOADED` |
| U2 | Hệ thống | Ứng dụng được import? | — | — |
| U3 | Hệ thống | Khớp định danh, gộp chồng lấn, xem trước | — | Xem trước |
| U4 | IT | Xác nhận / hủy | Xem trước | `CONFIRMED`/`CANCELLED` |
| U5 | Hệ thống | Cổng thông báo theo dõi lần đầu | — | — |
| U6 | Hệ thống | Gắn usage vào Assignment, tính lại | — | — |
| U7 | IT | Khớp tay trong kết quả import | Chưa khớp | Đã khớp / bỏ qua |

**Ca kiểm**

| ID | Bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `S04a-H-001` | U1–U6 | HAPPY | IT phụ trách nhập file đúng mẫu nguồn, xem trước, xác nhận | Ghi usage, gắn Assignment tại ngày sự kiện, tính lại (số ngày hoạt động + số ngày có dữ liệu) | SBF-04a, `FR-4.7` | P1 | có: 6 nguồn file thật | có (1 file; vd `openapi-example-messages-usage.ts`) |
| `S04a-H-002` | U5 | HAPPY | Lần đầu theo dõi ứng dụng | IT xác nhận đã thông báo hoặc cho hệ thống gửi; ghi thời điểm; rồi mới ghi usage | `FR-10.4` | P1 | có | có (2 file; vd `vendor-import-confirm.integration-spec.ts`) |
| `S04a-H-003` | U7 | HAPPY | IT khớp tay một dòng chưa khớp | Ghi phương pháp *thủ công*; tính lại cho các quyền liên quan | `QĐ-111ax`, `FR-4.6` | P2 | có: CEO·Figma (chờ khớp) | có (5 file; vd `vendor-usage.http-spec.ts`) |
| `S04a-H-004` | U3 | HAPPY | Hai file cùng nguồn có cửa sổ chồng lấn | File kết thúc muộn hơn thắng; hợp nhất theo (danh tính, ngày) | `QĐ-28a` | P3 | không | có? tên chung (45 file; vd `invoice-allocation.policy.spec.ts`) |
| `S04a-H-005` | U6 | HAPPY | Màn usage tổng hợp theo người | Chỉ trạng thái + mã NV; không họ tên, ảnh, xếp hạng | `QĐ-111aw`, `QĐ-111au` | P2 | có | có (8 file; vd `usage-overview.policy.spec.ts`) |
| `S04a-H-006` | U6 | HAPPY | Usage của quyền có chuỗi gia hạn / cấp lại sau thu hồi | Đọc cả chuỗi gia hạn; cấp lại sau thu hồi là Assignment mới, không thừa hưởng | `FR-4.7`, `QĐ-35c`, `QĐ-111i` | P3 | không | có? tên chung (25 file; vd `seed-steps.spec.ts`) |
| `S04a-E-001` | U2 | EXC | Ứng dụng chưa có mẫu nguồn | Hướng dẫn tạo mẫu; không import | SBF-04a B2 | P3 | — | có (3 file; vd `vendor-usage.http-spec.ts`) |
| `S04a-E-002` | U2 | EXC | Ứng dụng nhóm *Liên lạc* | Chặn thu usage | `QĐ-111e`, `BR-17.8` | P2 | — | có? tên chung (12 file; vd `functional-group-standard.policy.spec.ts`) |
| `S04a-E-003` | U2 | EXC | Phần mềm nội bộ | Không có mẫu usage, hiện giới hạn | SBF-04a B2 | P3 | — | có? tên chung (16 file; vd `application.policy.spec.ts`) |
| `S04a-E-004` | U3 | EXC | Một định danh khớp hai nhân viên / đã ánh xạ cho người khác | Chặn; để lại trong kết quả import chờ khớp tay | `INV-12` | P2 | — | có (10 file; vd `usage-gates.policy.spec.ts`) |
| `S04a-E-005` | U7 | EXC | Dòng chưa khớp | Không đi qua cổng; hiện cho mọi IT Admin (không lọc phòng) | `QĐ-111ax`, `QĐ-114j`, `FR-4.10` | P1 | có: CEO·Figma | có (10 file; vd `plan-usage.policy.spec.ts`) |
| `S04a-E-006` | U4 | EXC | IT hủy ở xem trước | Không ghi dòng nào; usage cũ giữ nguyên | SBF-04a B4 | P2 | — | có (1 file; vd `openapi-example-messages-usage.ts`) |
| `S04a-E-007` | U5 | EXC | Gửi thông báo theo dõi lỗi | Không coi là đã thông báo; usage không được ghi | SBF-04a §5.1 | P3 | — | không thấy |
| `S04a-E-008` | U1 | EXC | IT đọc usage chi tiết của phòng không phụ trách | Bị chặn; phòng chưa có IT phụ trách ⟹ mọi IT thấy | `QĐ-111ax` | P2 | — | có (26 file; vd `bootstrap.arguments.spec.ts`) |
| `S04a-E-009` | U1 | EXC | Finance / trưởng phòng / Employee nhập usage | 403 | SBF-04a B1 | P3 | — | có (5 file; vd `vendor-usage.http-spec.ts`) |
| `S04a-E-010` | U6 | EXC | Có hoạt động mà không có Assignment | Mở sai lệch `SBF-08` (`NO_ASSIGNMENT`); không tạo Assignment | `FR-4.8` | P1 | có: `NO_ASSIGNMENT` ×1 | có (5 file; vd `seed-rerun.integration-spec.ts`) |
| `S04a-E-011` | U1/U3 | EXC | File sai định dạng (không phải CSV mẫu / JSON chuẩn hóa), thiếu cột, ngày ngoài cửa sổ khai báo | Từ chối file / lỗi dòng; không dòng lỗi nào được ghi | `FR-4.2`, `FR-4.3`, `QĐ-119c` | P2 | — | có (98 file; vd `csv.spec.ts`) |
| `S04a-E-012` | U7 | EXC | IT bỏ qua định danh | Dòng ở lại, chưa khớp, không kết luận | SBF-04a §5.1 | P3 | — | có? tên chung (6 file; vd `identity.policy.spec.ts`) |

**Đếm SBF-04a:** HAPPY 6 (P1 2, P2 2, P3 2) · EXC 12 (P1 2, P2 5, P3 5) · dấu vết test: có 12, có? 5, không thấy 1, chưa đo 0.


## SBF-05 · Sổ máy công ty và xác nhận theo dõi

Nguồn: `SBF-05-company-device-monitoring-acknowledgment.md` v2.2; `QĐ-115r/s/u/v`, `QĐ-116m/s/y`, `QĐ-118i` (sửa theo Owner 02/12: đổi người giữ chỉ cần IT phụ trách phòng người đang giữ), `QĐ-66ad`, `US-09-03`; SPEC it-evidence H1–H8.

**Bước nghiệp vụ**

| Bước | Actor | Việc | Trạng thái trước | Trạng thái sau |
| --- | --- | --- | --- | --- |
| V1 | Mọi IT Admin | Nhập máy vào sổ | — | *Trong kho* |
| V2 | IT phụ trách phòng người nhận | Giao máy kèm `BM-06`, cờ collector | *Trong kho* | Đang giao |
| V3–V4 | Nhân viên / IT | Ký, lưu bản ký | — | — |
| V5–V7 | Nhân viên | Xác nhận thông báo có phiên bản | Chưa xác nhận | Cổng mở |
| V8 | Hệ thống | Vận hành → `SBF-05a` | — | — |

**Ca kiểm**

| ID | Bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `S05-H-001` | V1 | HAPPY | IT nhập máy vào sổ | *Trong kho*; mã `LOẠI-NĂM-SỐ` tự sinh, bất biến; tick phần mềm kèm máy | `QĐ-115u`, `QĐ-115r`, `QĐ-118i` | P2 | có: LAP-26-0001/0002 | có (2 file; vd `devices-acknowledgement.integration-spec.ts`) |
| `S05-H-002` | V2 | HAPPY | IT phụ trách phòng người nhận giao máy kèm `BM-06`, bật cờ *có cài collector* | Đang giao; lần giao ghi cờ | `QĐ-115v`, `QĐ-116m`, `QĐ-118i` | P1 | có: SV-LT-001/002 | có (92 file; vd `seat-month-cost.spec.ts`) |
| `S05-H-003` | V3–V4 | HAPPY | Nhân viên ký `BM-06`, IT lưu bản ký (tệp bắt buộc) | Bản ký gắn nhân viên, máy, phiên bản; chỉ nhân viên đó + IT mở được | `US-09-03` AC-7, SPEC §3.3 | P1 | có | có (3 file; vd `devices-routes.http-spec.ts`) |
| `S05-H-004` | V6–V7 | HAPPY | Chính nhân viên xác nhận thông báo có phiên bản | Ghi xác nhận; cổng nhận của máy mở | `US-09-03` AC-1, `ADR-13`(4) | P1 | có: SV-LT-001/002 | có? tên chung (11 file; vd `seed-steps.spec.ts`) |
| `S05-H-005` | V5 | HAPPY | Giao máy không cài collector | Vẫn ký `BM-06`; không cần xác nhận thu thập; không cảnh báo | `QĐ-116m`, `QĐ-115z` | P3 | không | có (67 file; vd `collector.steps.spec.ts`) |
| `S05-H-006` | V1 | HAPPY | Máy dùng chung | *Trong kho*, không người giữ, không `BM-06`, không thu thập | `QĐ-116y` | P3 | không | có? tên chung (244 file; vd `personnel-facts.spec.ts`) |
| `S05-H-007` | V1 | HAPPY | IT kích hoạt khóa `DEVICE_KEY` lên máy dùng được | Ghi kích hoạt, không Request | `QĐ-115s` | P3 | có: 4 kích hoạt Office | có? tên chung (50 file; vd `seed-steps.spec.ts`) |
| `S05-H-008` | V1 | HAPPY | Hủy bản ghi máy nhập sai (chưa có lịch sử) kèm ≥ 1 tệp | `VOIDED`; lý do tùy chọn; mã không dùng lại | `QĐ-115v`, SPEC H8 (D-3) | P3 | không | có (9 file; vd `device-attributes.http-errors.spec.ts`) |
| `S05-H-009` | V1 | HAPPY | [R] Nhân viên mở *Thiết bị của tôi* | Thấy mã tài sản, tên máy, trạng thái xác nhận từng máy của mình; không thấy máy người khác | `US-09-01` AC-12; `FR-10.1` | P3 | có: ENG1, ENG2 | chưa đo (ca [R]) |
| `S05-E-001` | V6 | EXC | Xác nhận khi chưa lưu `BM-06` | Nút khóa / từ chối | `QĐ-66ad`, `FR-4.21`(1) | P2 | — | có? tên chung (11 file; vd `shared-demo-v5-devices.spec.ts`) |
| `S05-E-002` | V6 | EXC | IT / trưởng phòng / SA xác nhận thay | Từ chối | `US-09-03` AC-4 | P2 | — | có? tên chung (16 file; vd `initial-record.service.spec.ts`) |
| `S05-E-003` | V7 | EXC | Nhân viên chưa xác nhận | Cổng đóng; IT được cảnh báo | `FR-4.18`, `FR-4.21` | P1 | có: SV-LT-003 (DES1) | có (6 file; vd `employee-import.http-errors.spec.ts`) |
| `S05-E-004` | V2 | EXC | Giao máy *Chờ thu* / không *Dùng được* / không *Trong kho* | Từ chối (`DEVICE.AWAITING_RETURN`, `NOT_USABLE`) | `QĐ-116s`, `QĐ-115v` | P2 | có: LAP-26-0003 hỏng, 0004/0005 chờ thu | có (38 file; vd `activation.service.spec.ts`) |
| `S05-E-005` | V2 | EXC | IT không phụ trách phòng người nhận giao máy | 403 `DEVICE.NOT_IN_CHARGE` | `QĐ-118i` | P2 | — | có (17 file; vd `device-attributes.controller.spec.ts`) |
| `S05-E-006` | V2 | EXC | Giao cho người không đang làm việc / chưa xếp phòng / chỉ có xếp phòng tương lai | Từ chối (`HOLDER_NOT_WORKING`, `HOLDER_UNPLACED`, `EMPLOYEE.NOT_STARTED`) | `QĐ-118i`, `QĐ-120k`, `QĐ-120j` | P3 | — | có (8 file; vd `initial-record.service.spec.ts`) |
| `S05-E-007` | V5 | EXC | Bật collector cho máy dùng chung / chồng đăng ký thu thập với người khác | Từ chối (`REGISTRATION_OVERLAP`) | `FR-4.21`(2), `OI-14d` | P3 | — | có (2 file; vd `devices-register.integration-spec.ts`) |
| `S05-E-008` | V1 | EXC | Trưởng phòng / Finance / Employee nhập máy | 403 | `SoD-2` | P3 | — | có? tên chung (24 file; vd `device-attributes.controller.spec.ts`) |
| `S05-E-009` | V1 | EXC | Hủy bản ghi máy đã có lịch sử | Từ chối (`VOID_REFUSED`) | `QĐ-115v` | P3 | — | có (3 file; vd `void.service.spec.ts`) |
| `S05-E-010` | V1 | EXC | Số serial trùng | Từ chối (`SERIAL_TAKEN`) | `QĐ-115u` | P3 | — | có (4 file; vd `device-attributes.http-errors.spec.ts`) |
| `S05-E-011` | V2/V8 | EXC | Giao/đổi người giữ/đổi tình trạng/ngừng dùng/thay/hủy máy **không tệp** | 422 `EVIDENCE_FILE_REQUIRED` `DEVICE_EVIDENCE` | SPEC H1–H8, EF-H | P2 | — | không thấy |
| `S05-E-012` | V1 | EXC | Kích hoạt khóa mới lên máy *Chờ thu* | Từ chối | `QĐ-116s` | P3 | — | có (11 file; vd `activation.service.spec.ts`) |

**Đếm SBF-05:** HAPPY 9 (P1 3, P2 1, P3 5) · EXC 12 (P1 1, P2 5, P3 6) · dấu vết test: có 13, có? 6, không thấy 1, chưa đo 1 · thêm bởi reviewer [R]: H 1/E 0.


## SBF-05a · Nhận kết quả từ máy, dừng thu thập, gỡ gắn

Nguồn: `SBF-05a-device-results-intake-stop-unbinding.md` v2.2; `US-09-05`, `INV-17`, `FR-4.3a/4.18/4.19`, `QĐ-101a/b`, `QĐ-115s/v/y`, `QĐ-118g/i`; TV2 §3.1 (wire Tool hiện tại khóa bằng spec).

**Bước nghiệp vụ**

| Bước | Actor | Việc | Trạng thái trước | Trạng thái sau |
| --- | --- | --- | --- | --- |
| C1 | Hệ thống | Kết quả đến (lô ≤ 7 ngày) | — | — |
| C2 | Hệ thống | Qua cổng nhận? | — | Nhận / từ chối giữ lý do |
| C3 | Nhân viên/IT | Xác nhận lại / yêu cầu dừng | — | Cổng mở lại / từ chối |
| C4 | IT | Thu về, đổi người giữ, thay, ngừng dùng | Đang giao | Đăng ký kết thúc |

**Ca kiểm**

| ID | Bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `S05a-H-001` | C1–C2 | HAPPY | Kết quả từ máy hợp lệ (đăng ký hiệu lực, credential, đã xác nhận phiên bản hiện hành, chưa dừng, đúng lược đồ) | Nhận làm bằng chứng **có điều kiện**; hiện ở tab *Thu thập* | `US-09-05`, `QĐ-115y`, `FR-4.14a` | P1 | có: SV-LT-001/002 (Codex) | có (3 file; vd `usage-routes.http-spec.ts`) |
| `S05a-H-002` | C2 | HAPPY | Gửi lại trùng ngày | Không tính hai lần; mỗi ngày giữ bản dựng sau cùng | `US-09-05`, `QĐ-101a` | P2 | có (chạy lại seed) | có (1 file; vd `api-coverage-manifest.ts`) |
| `S05a-H-003` | C3 | HAPPY | Nhân viên yêu cầu dừng; IT phụ trách hoàn tất | Cổng từ chối dữ liệu máy từ lúc hoàn tất; credential giữ | `FR-4.18`, `ADR-13` | P1 | có: SV-LT-004 (`OPEN`) | có (3 file; vd `device-stops.steps.spec.ts`) |
| `S05a-H-004` | C3 | HAPPY | Phiên bản thông báo đổi / bật lại sau khi dừng | Nhân viên xác nhận lại ⟹ cổng mở lại | SBF-05a §5.1 | P2 | không | có? tên chung (5 file; vd `seed-steps.spec.ts`) |
| `S05a-H-005` | C4 | HAPPY | Thu về kho / đổi người giữ / ngừng dùng (kèm tệp) | Đăng ký kết thúc, credential thu hồi; quyền gắn máy ở lại máy | SBF-05a §5.1, `QĐ-115v` | P2 | có: SV-LT-005 `RETIRED` | có (5 file; vd `retirement.service.spec.ts`) |
| `S05a-H-006` | C4 | HAPPY | Thay máy | Một thao tác: thu máy cũ (tệp gắn máy cũ) + giao máy mới ký `BM-06`; IT chọn chuyển từng khóa | `QĐ-115v`, `QĐ-115r`, SPEC H3 | P3 | không | có (3 file; vd `replacement.service.spec.ts`) |
| `S05a-H-007` | C4 | HAPPY | Máy mất | Ngừng dùng kiểu *Mất*; không tự rút khóa — IT quyết từng khóa (trả lô / mất theo máy) | `QĐ-115v`, `QĐ-115s` | P3 | không | có? tên chung (18 file; vd `activation.service.spec.ts`) |
| `S05a-H-008` | C3 | HAPPY | [R] IT Admin gửi yêu cầu dừng cho máy của chính mình rồi tự xử lý | Được; Audit Trail gắn cờ *tự xử lý* | `US-09-04` AC-7; `OI-01c` | P3 | không | chưa đo (ca [R]) |
| `S05a-H-009` | C3 | HAPPY | [R] Nhân viên có hai máy, dừng thu thập một máy | Cổng từ chối dữ liệu máy đã dừng, vẫn nhận máy còn lại | `US-09-04` AC-9 | P3 | không | chưa đo (ca [R]) |
| `S05a-H-010` | C3 | HAPPY | [R] SA phát hành phiên bản thông báo chỉ sửa câu chữ, không đánh dấu *cần xác nhận lại* | Máy vẫn *đã xác nhận*, dữ liệu vẫn được nhận; nhân viên nhận thông báo | `US-09-03` AC-8; `QĐ-62q` | P3 | không | chưa đo (ca [R]) |
| `S05a-E-001` | C2 | EXC | Kết quả từ máy chưa xác nhận / đã dừng / credential thu hồi | Từ chối cả bản ghi, chỉ giữ lý do (`DEVICE.NOT_ACKNOWLEDGED`, `DEVICE.COLLECTION_STOPPED`) | `INV-17`, `US-09-05` | P2 | — | có (9 file; vd `demo-api-device.spec.ts`) |
| `S05a-E-002` | C2 | EXC | Body sai lược đồ / có trường thừa | Từ chối (strict) | `ADR-13`, TV2 §3.1 | P3 | — | không thấy |
| `S05a-E-003` | C2 | EXC | Usage của công cụ ngoài allowlist (Claude Code) | Dòng bị bỏ; review `COLLECTOR_UNLISTED` | `FR-4.19` | P1 | có: SV-LT-002 | có (7 file; vd `notification-text.saas-ops.spec.ts`) |
| `S05a-E-004` | C1 | EXC | Máy không gửi / quá 14 ngày | Khoảng trống độ phủ, không bao giờ đọc thành *không hoạt động*; cổng 6 collector | `FR-4.3a`, `QĐ-101b` | P2 | không (không dựng được ca STALE) | có (85 file; vd `pg-pool.spec.ts`) |
| `S05a-E-005` | C3 | EXC | Yêu cầu dừng không phải của mình / trùng / đã dừng | Đóng kèm lý do, gửi lại được | SBF-05a §5.1 | P3 | — | có (3 file; vd `devices-stop-request.integration-spec.ts`) |
| `S05a-E-006` | C3 | EXC | IT không phụ trách phòng xử lý yêu cầu dừng | 403 | `QĐ-118g` | P3 | — | không thấy |
| `S05a-E-007` | C4 | EXC | Đổi người giữ bởi IT phụ trách phòng **người đang giữ** (không phải phòng người nhận) | Được phép (luật Owner 02/12 = A); IT khác 403 | `QĐ-118i`; DEC-1202 (tối) *Đổi người giữ máy = A* | P2 | — | có (1 file; vd `devices-custody.policy.spec.ts`) |
| `S05a-E-008` | C2 | EXC | Ngày trong tương lai / ngoài cửa sổ nhận của máy | Từng ngày `REJECTED` (`FUTURE_GENERATED_AT` / `OUTSIDE_WINDOW`) | TV2 §3.1, §6.4 | P3 | — | có (4 file; vd `ai-usage-day.policy.spec.ts`) |
| `S05a-E-009` | C3 | EXC | [R] Yêu cầu dừng quá 2 ngày LV chưa hoàn tất | Nhắc IT phụ trách, yêu cầu hiện trong cảnh báo nghẽn; hạn là luật cố định, gọi đổi tham số ⟹ từ chối | `US-09-04` AC-5, AC-13; `QĐ-115an` | P2 | có: SV-LT-004 `OPEN` | chưa đo (ca [R]) |
| `S05a-E-010` | C3 | EXC | [R] IT đóng yêu cầu dừng **hợp lệ** với lý do *không hợp lệ* | Từ chối; chỉ đóng được yêu cầu không hợp lệ, kèm lý do | `US-09-04` AC-6; `OI-01b` | P3 | — | chưa đo (ca [R]) |
| `S05a-E-011` | C2 | EXC | [R] Thiết bị chưa đăng ký gửi bản ghi đúng lược đồ | Từ chối, lý do *thiết bị chưa đăng ký* | `US-09-05` AC-2 | P3 | — | chưa đo (ca [R]) |
| `S05a-E-012` | C2 | EXC | [R] Lô chứa dữ liệu trước lúc xác nhận chủ động, sau lúc dừng hoàn tất hoặc sau khi đăng ký kết thúc | Phần đó bị từ chối; ngày biên chỉ nhận với bao phủ *một phần* | `US-09-05` AC-14; `QĐ-101a`, `QĐ-101g` | P3 | — | chưa đo (ca [R]) |
| `S05a-E-013` | C4 | EXC | [R] Đổi người giữ máy mà không tick *đã gỡ phần mềm theo account* (hoặc *không gỡ được* + ghi chú) | Không hoàn tất; khi hoàn tất, người giữ mới ở *chưa xác nhận*, dữ liệu sau ngày đổi bị từ chối tới khi xác nhận; credential của lần giữ cũ thu hồi | `US-09-01` AC-10; `QĐ-115v`, `QĐ-116x` | P2 | — | chưa đo (ca [R]) |

**Đếm SBF-05a:** HAPPY 10 (P1 2, P2 3, P3 5) · EXC 13 (P1 1, P2 5, P3 7) · dấu vết test: có 11, có? 2, không thấy 2, chưa đo 8 · thêm bởi reviewer [R]: H 3/E 5.


## SBF-08 · Đối soát tài khoản nhà cung cấp và hồ sơ sai lệch

Nguồn: `SBF-08-vendor-account-reconciliation.md` v3.3; `FR-4.8`, `FR-7.7`, `US-07-07`, `QĐ-111y`, `QĐ-114j/v`, `QĐ-116k/bd`, `QĐ-62b`, `QĐ-66u`, `QĐ-75d`; TV2 §5 (ô QĐ-116k, việc #5) và việc #6 `RE_EXECUTION` — cả hai thuộc gói tool-vendor + MF-5. Job connector hằng ngày (O-1) chưa chốt ⟹ Q-B08. Đóng ca ngoài quy trình (`SBF-07a`) là Nửa A.

**Bước nghiệp vụ**

| Bước | Actor | Việc | Trạng thái trước | Trạng thái sau |
| --- | --- | --- | --- | --- |
| R1 | Hệ thống/IT | Tìm khoảng trống (usage không Assignment; ô số tài khoản ở hãng) | — | — |
| R2–R3 | Hệ thống | So, loại trừ, kết quả | — | — |
| R4 | Hệ thống | Mở hồ sơ giữ cả hai giá trị | — | `OPEN` |
| R5–R7 | IT phụ trách | Điều tra; ngoài quy trình → `SBF-07a`; thực thi lại | — | — |
| R8 | IT phụ trách | Đóng bằng quyết định + lý do | `OPEN` | `CLOSED` |

**Ca kiểm**

| ID | Bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `S08-H-001` | R1/R4 | HAPPY | Import usage gặp hoạt động không có Assignment | Hồ sơ sai lệch giữ cả hai giá trị; không tạo Assignment | `FR-4.8`, `FR-7.7` | P1 | có: `NO_ASSIGNMENT` ×1 | có (5 file; vd `seed-rerun.integration-spec.ts`) |
| `S08-H-002` | R2 | HAPPY | Danh tính quản trị, tài khoản khẩn cấp, quyền theo vai, seat có lời mời chờ | Loại trừ, không mở hồ sơ | SBF-08 B2, `QĐ-104g` | P3 | không | không thấy |
| `S08-H-003` | R5 | HAPPY | IT xác minh nguyên nhân *ngoài quy trình* | Chuyển `SBF-07a`; hồ sơ đóng kèm liên kết hồ sơ ngoài quy trình | `QĐ-111y`, `QĐ-103m` | P2 | có (quyết định `OUT_OF_PROCESS`) | có (17 file; vd `inbox-mf23.policy.spec.ts`) |
| `S08-H-004` | R8 | HAPPY | IT đóng hồ sơ *báo nhầm* kèm lý do | Đóng; audit | `US-07-07` AC-5 | P2 | không | có (8 file; vd `out-of-process-case.policy.spec.ts`) |
| `S08-H-005` | R1/R4 | HAPPY | **TV2** IT phụ trách thuê bao nhập *số tài khoản đang hoạt động ở hãng*; lệch số quyền đang gán | Một hồ sơ `ACCOUNT_COUNT` mức dòng; không đổi sổ số seat; Finance xem được | `QĐ-116k`, `QĐ-116bd`, TV2 §5 | P2 · gói tool-vendor | chưa | không thấy |
| `S08-H-006` | R1 | HAPPY | **TV2** Gợi ý số tài khoản từ import Members | Lấy import `COMPLETED` có `coverageTo` lớn nhất (trùng ⟹ `confirmedAt` mới nhất); chỉ khi `scope = LINE` | TV2 §5 | P3 · gói tool-vendor | chưa | không thấy |
| `S08-H-007` | R6–R7 | HAPPY | Tài khoản khác quyết định đã có: cấp chưa xong ⟹ cấp lại (`SBF-17`); còn sau thu hồi ⟹ thu hồi lại (`SBF-18`, `RE_EXECUTION`) | Mở tác vụ đúng nguồn, đóng hồ sơ kèm quyết định (việc #6 — chưa code) | `US-07-07`, `QĐ-62b` | P2 · gói tool-vendor | không | không thấy |
| `S08-E-001` | R5 | EXC | Chưa xác minh được nguyên nhân | Hồ sơ vẫn mở chờ chứng từ; không tự đóng theo thời gian | `US-07-07` AC-12 | P2 | — | có (7 file; vd `vendor-account-intake.service.spec.ts`) |
| `S08-E-002` | R8 | EXC | Đóng thiếu lý do / Finance đóng hồ sơ tài khoản lệch | Từ chối | `US-07-07` AC-5, AC-7 | P2 | — | có (9 file; vd `ai-usage-batch.service.spec.ts`) |
| `S08-E-003` | R3 | EXC | Định danh chưa khớp / người giữ đã nghỉ | Hàng định danh (mọi IT thấy) / `G2` + `MF-2` | SBF-08 B3, `QĐ-114j` | P2 | có: `UNMATCHED_IDENTITY` ×1 | có (8 file; vd `usage-gates.policy.spec.ts`) |
| `S08-E-004` | R8 | EXC | Kết luận *tài khoản dùng chung* | Không bao giờ là kết cục; người cần phải xin tài khoản riêng | `QĐ-75d` | P3 | — | có? tên chung (55 file; vd `shared-demo-v5-devices.spec.ts`) |
| `S08-E-005` | R5–R8 | EXC | IT không phụ trách phòng/thuê bao quyết hồ sơ | 403 (`VENDOR_ACCOUNT_REVIEW.NOT_RESPONSIBLE` với hồ sơ mức dòng) | `QĐ-118d`, TV2 §5 | P2 | — | không thấy |
| `S08-E-006` | R1 | EXC | **TV2** Ô số tài khoản: dòng không có/đã đóng, không phụ trách, ngày quan sát tương lai/trước bản hiện hành, thiếu import, import không phải roster, gợi ý không cho dòng | 8 mã `VENDOR_ACCOUNT_COUNT.*` (404/403/409/422) | TV2 §5 (bản 2 §5.2.1) | P3 · gói tool-vendor | — | không thấy |
| `S08-E-007` | R7 | EXC | Tác vụ thực thi lại thất bại | Hồ sơ vẫn mở; IT mở tác vụ mới | `QĐ-62i` | P3 | — | có (2 file; vd `provisioning-revocation-complete.integration-spec.ts`) |
| `S08-E-008` | R7 | EXC | Seat đồng thời bị trưởng phòng quyết *Thu hồi* ghost seat | Một tác vụ duy nhất | `QĐ-66u`, `QĐ-64a` | P3 | — | có (1 file; vd `provisioning-revocation-open.integration-spec.ts`) |
| `S08-E-009` | R2 | EXC | Hãng tính nhiều seat hơn sổ | Không mở hồ sơ ở đây; IT sửa số seat đã trả qua cửa *ghi theo nhà cung cấp* (≥ 1 tệp, `SEAT_CHANGE_EVIDENCE`) | `QĐ-116k`, `QĐ-115f`, SPEC K2/K4 | P3 | — | có (9 file; vd `subscription-line-seats.http-spec.ts`) |

**Đếm SBF-08:** HAPPY 7 (P1 1, P2 4, P3 2) · EXC 9 (P1 0, P2 4, P3 5) · dấu vết test: có 9, có? 1, không thấy 6, chưa đo 0 · trong đó TV2: H 2/E 1.


## SBF-09 · Phiếu báo lỗi SaaS

Nguồn: `SBF-09-saas-issue-report-handling.md` v1.3; `US-07-10`, `US-07-11`, `QĐ-111s`, `QĐ-116p` (báo lỗi quyền gắn máy — việc #3, chưa code), `QĐ-118d/e`, `QĐ-120m`; SPEC it-evidence S1/S2, §5.4 (D-5).

**Bước nghiệp vụ**

| Bước | Actor | Việc | Trạng thái trước | Trạng thái sau |
| --- | --- | --- | --- | --- |
| I1 | Nhân viên | Gửi `BM-11` cho quyền của mình | — | `NEW` |
| I2 | Hệ thống | Giao IT phụ trách phòng người báo | — | — |
| I3 | IT | Ghi nhận | `NEW` | `IN_PROGRESS` |
| I4–I5 | IT | Trùng? chờ người báo/nhà cung cấp | — | `DUPLICATE`/`WAITING_*` |
| I6–I7 | IT/Hệ thống | Hoàn thành, báo người báo, mở cửa sổ mở lại | — | `RESOLVED` |
| I8 | Người báo/Hệ thống | Mở lại / hết cửa sổ | `RESOLVED` | `IN_PROGRESS`/`CLOSED` |

**Ca kiểm**

| ID | Bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `S09-H-001` | I1–I2 | HAPPY | Nhân viên báo lỗi phần mềm của mình (loại, mức, mô tả, thời điểm, tệp tùy chọn) | Phiếu `NEW` giao IT phụ trách phòng người báo | `US-07-10`, `QĐ-111s` | P1 | có: S01, S02 | có (10 file; vd `saas-issues.steps.spec.ts`) |
| `S09-H-002` | I3 | HAPPY | IT phụ trách bấm *Ghi nhận* | `IN_PROGRESS` | `QĐ-111s` | P1 | có: S03 | có (15 file; vd `shared-demo-v5-devices.spec.ts`) |
| `S09-H-003` | I5 | HAPPY | Chờ người báo / nhà cung cấp (ghi mã ticket) | `WAITING_*`; có phản hồi thì xử lý tiếp | `US-07-11` AC-3/4 | P2 | có: S04 `WAITING_PROVIDER` | có (7 file; vd `shared-demo-v5-devices.spec.ts`) |
| `S09-H-004` | I6–I7 | HAPPY | *Hoàn thành* kèm ≥ 1 tệp, không ghi kết quả chữ | `RESOLVED`; `resolvedAt` + `reopenUntil` đặt; tin trạng thái `body NULL` ⟹ đọc ra câu chuẩn; báo người báo | SPEC S1, EF-S, §5.4 | P1 | có: S05 `RESOLVED` | có? tên chung (18 file; vd `shared-demo-v5-devices.spec.ts`) |
| `S09-H-005` | I8 | HAPPY | Người báo mở lại trong cửa sổ kèm lý do | Về IT xử lý | `US-07-10` AC-5 | P2 | không | có? tên chung (6 file; vd `cycle.policy.spec.ts`) |
| `S09-H-006` | I8 | HAPPY | Hết cửa sổ mở lại | Sweep `RESOLVED → CLOSED` (kể cả `resolution NULL`) | `US-07-10` AC-6, SPEC EF-S | P2 | không | có? tên chung (21 file; vd `saas-issues.steps.spec.ts`) |
| `S09-H-007` | I4 | HAPPY | Đánh dấu *Trùng* kèm liên kết + ≥ 1 tệp, lý do tùy chọn | `DUPLICATE`; câu chuẩn khi không lý do; người báo thấy cả hai phiếu và tệp | SPEC S2 (D-3), `US-07-11` AC-5 | P2 | không | có? tên chung (15 file; vd `saas-issues.steps.spec.ts`) |
| `S09-H-008` | I1 | HAPPY | Báo lỗi **quyền gắn máy** của máy mình đang giữ | Phiếu giao IT phụ trách phòng người báo (việc #3 — chưa code) | `QĐ-116p`, `QĐ-115r` | P2 | không | không thấy |
| `S09-H-009` | I7 | HAPPY | Người báo xem tệp bằng chứng của phiếu mình | Xem danh sách + liên kết tệp | SPEC §5.4 (D-5) | P2 | không | không thấy |
| `S09-H-010` | I1 | HAPPY | [R] Báo lỗi loại *lời mời/kích hoạt* cho tác vụ cấp đang *chờ chấp nhận* | Phiếu gắn với tác vụ cấp đó, giao IT phụ trách phòng người báo | `US-07-10` AC-2 | P3 | không | chưa đo (ca [R]) |
| `S09-H-011` | I1 | HAPPY | [R] Nhân viên phòng chưa có Cost Center báo lỗi | Phiếu tạo bình thường, không bị chặn vì cấu hình tài chính | `US-07-10` AC-10; `QĐ-87g`(2) | P3 | không | chưa đo (ca [R]) |
| `S09-H-012` | I8 | HAPPY | [R] Quyền liên quan bị thu hồi, hoặc người báo nghỉ việc, khi phiếu còn mở | Hệ thống tự *Đóng* phiếu với kết quả *quyền đã kết thúc* / *người báo đã nghỉ*, báo IT | `QĐ-108h`; `US-07-11` AC-11 | P2 | không | chưa đo (ca [R]) |
| `S09-H-013` | I8 | HAPPY | [R] Lưu giữ phiếu đã *Đóng* | Tệp xóa sau 90 ngày; nội dung xóa sau 12 tháng, Audit Trail chỉ còn sự kiện | `US-07-10` AC-11; `QĐ-108g` | P3 | không | chưa đo (ca [R]) |
| `S09-E-001` | I1 | EXC | Báo lỗi phần mềm chưa được cấp | Không có thao tác (dẫn sang xin cấp) | `US-07-10` AC-1…4 | P3 | — | có? tên chung (1 file; vd `saas-issues.http-spec.ts`) |
| `S09-E-002` | I1 | EXC | Báo thay người khác | Từ chối | `US-07-10` | P2 | — | có? tên chung (29 file; vd `database-role-judgement.spec.ts`) |
| `S09-E-003` | I3–I6 | EXC | IT không phụ trách phòng người báo xử lý | 403 `SAAS_ISSUE.NOT_IN_CHARGE` | `QĐ-111s`, `QĐ-118d`; DEC-1202 [113] | P1 | — | có (5 file; vd `saas-issue-handling.service.spec.ts`) |
| `S09-E-004` | I3 | EXC | Finance / trưởng phòng / SA / Người duyệt chi xử lý phiếu | Từ chối | `US-07-11` AC-9 | P3 | — | có? tên chung (13 file; vd `saas-issue-handling.service.spec.ts`) |
| `S09-E-005` | I2 | EXC | Phòng thiếu IT phụ trách | Báo SA; SA gán IT hoặc chỉ định làm thay tạm (không vào hàng chung) | `QĐ-118e`, `QĐ-77k` | P3 | — | có? tên chung (10 file; vd `saas-issue-handling.service.spec.ts`) |
| `S09-E-006` | I2 | EXC | Quá hạn phản hồi | Chỉ nhắc IT được giao; không đổi người, không tự đóng | `US-07-11` AC-6 | P3 | — | có? tên chung (9 file; vd `it-admin-dashboard.service.spec.ts`) |
| `S09-E-007` | I4/I6 | EXC | *Hoàn thành* / *Trùng* không tệp | 422 `EVIDENCE_FILE_REQUIRED` `SAAS_ISSUE_EVIDENCE`; không đổi trạng thái | SPEC EF-S, EF-S2 | P1 | — | không thấy |
| `S09-E-008` | I8 | EXC | Mở lại sau khi hết cửa sổ | Từ chối; gửi phiếu mới | `US-07-10` AC-6 | P2 | — | có? tên chung (5 file; vd `cycle.policy.spec.ts`) |
| `S09-E-009` | I8 | EXC | Mở lại thiếu lý do | `SAAS_ISSUE.REASON_REQUIRED` | SPEC §5.4 | P3 | — | có (2 file; vd `saas-issue-handling.integration-spec.ts`) |
| `S09-E-010` | I7 | EXC | Nhân viên khác (không phải người báo) đọc tệp phiếu | Không được | SPEC EF-S | P3 | — | không thấy |
| `S09-E-011` | I6 | EXC | Kết quả cần luồng khác (thử lại cấp, sai lệch, hoàn trả, yêu cầu mới) | Phiếu chỉ lưu tham chiếu; không tự tạo gì | `US-07-11` AC-2, AC-8 | P3 | — | có? tên chung (4 file; vd `plan.policy.spec.ts`) |
| `S09-E-012` | I1–I8 | EXC | Ngừng hoạt động phòng còn phiếu chưa đóng | Bị chặn; phiếu nằm trong danh sách đang chặn | `QĐ-120m` | P3 | — | có (4 file; vd `department-open-work.listener.spec.ts`) |
| `S09-E-013` | I4 | EXC | [R] Đánh *Trùng* phiếu đang *Chờ nhà cung cấp* / *Chờ người báo* | Từ chối — *Trùng* chỉ đặt từ *Mới* hoặc *Đang xử lý* | `QĐ-108h`; `US-07-11` AC-11 | P3 | — | chưa đo (ca [R]) |
| `S09-E-014` | I3 | EXC | [R] Trưởng phòng mở nội dung phiếu của nhân viên phòng mình | Từ chối | `US-07-10` AC-8 | P2 | — | chưa đo (ca [R]) |

**Đếm SBF-09:** HAPPY 13 (P1 3, P2 7, P3 3) · EXC 14 (P1 2, P2 3, P3 9) · dấu vết test: có 6, có? 11, không thấy 4, chưa đo 6 · thêm bởi reviewer [R]: H 4/E 2.


## SBF-10 · Xuất và chỉnh sửa dữ liệu cá nhân

Nguồn: `SBF-10-personal-data-export-correction.md` v1.3; `FR-10.5`, `US-14-01/02/06`, `QĐ-116r` (4 điểm), `QĐ-116p`, `QĐ-93f`, `QĐ-87c`. **Chưa có route nào** trên `origin/dev` (SBF-REMAINING #2) ⟹ dấu vết test dự kiến "không thấy".

**Bước nghiệp vụ**

| Bước | Actor | Việc | Trạng thái trước | Trạng thái sau |
| --- | --- | --- | --- | --- |
| P1 | Nhân viên | Gửi yêu cầu xuất / sửa | — | Tiếp nhận |
| P2 | Hệ thống | Của mình? trùng? | — | — |
| P3 | Hệ thống | Theo loại: xuất / trường chính thức / kỹ thuật | — | — |
| P4–P5 | Hệ thống | Sinh file qua liên kết có kiểm soát | — | Sẵn sàng / lỗi |
| P6 | SA / IT | Sửa hoặc đóng kèm giải thích | — | Hoàn tất |

**Ca kiểm**

| ID | Bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `S10-H-001` | P1–P5 | HAPPY | Nhân viên yêu cầu xuất dữ liệu của mình | File đọc được (gồm quyền gắn máy, ảnh, SĐT công việc) qua liên kết có kiểm soát; ghi thời điểm tiếp nhận/hoàn tất, người xử lý, kết quả | `US-14-01`, `QĐ-116p`, `FR-10.5`, `OI-01` | P2 | không | không thấy |
| `S10-H-002` | P6 | HAPPY | Yêu cầu sửa trường hồ sơ chính thức | SA sửa, không căn cứ; audit trước/sau | `QĐ-93f`(1), `US-14-06` | P2 | không | không thấy |
| `S10-H-003` | P6 | HAPPY | Yêu cầu sửa dữ liệu kỹ thuật | IT phụ trách phòng người yêu cầu sửa; tự xử lý của mình gắn cờ | `QĐ-116r`(2) | P3 | không | không thấy |
| `S10-H-004` | P6 | HAPPY | Giá trị đang đúng | Đóng *Không cần sửa* kèm giải thích bắt buộc; báo người yêu cầu; gửi lại được kèm bằng chứng | `QĐ-116r`(1) | P3 | không | không thấy |
| `S10-H-005` | P6 | HAPPY | Phòng hoặc trạng thái sai | Ghi sự kiện nhân sự kèm căn cứ qua `MF-3`/`MF-2`/`SBF-02` | `QĐ-93f`(2) | P3 | không | không thấy |
| `S10-H-006` | P6 | HAPPY | Sửa ngày vào đã qua | SA sửa kèm lý do + căn cứ; không tính lại chi phí/quyền đã phát sinh | `QĐ-116r`(3) | P3 | không | không thấy |
| `S10-E-001` | P2 | EXC | Yêu cầu dữ liệu của người khác | Từ chối | `BR-40.1`, `US-14-02` AC-3 | P2 | — | không thấy |
| `S10-E-002` | P2 | EXC | Yêu cầu trùng | Đóng kèm lý do, gửi lại được | `FR-10.5`, `US-14-06` AC-4 | P3 | — | không thấy |
| `S10-E-003` | P5 | EXC | Sinh file lỗi (tác vụ nền) | IT phụ trách xử lý ngoại lệ trong hạn; nhắc trước/khi quá hạn, báo SA, cờ Báo cáo ngoại lệ | `US-14-02` AC-4, `QĐ-116r`(4) | P3 | — | không thấy |
| `S10-E-004` | P6 | EXC | Yêu cầu sửa usage gốc hoặc Audit Trail | Không sửa; đóng kèm giải thích | `US-14-06` AC-2 | P3 | — | không thấy |
| `S10-E-005` | P3 | EXC | Yêu cầu về hồ sơ của chính SA | Không tự xử lý; thủ tục có kiểm soát ngoài luồng thường | `QĐ-87c` | P3 | — | không thấy |
| `S10-E-006` | P3 | EXC | IT mở yêu cầu về trường hồ sơ chính thức | Không thấy nội dung | `US-14-06` AC-7 | P3 | — | không thấy |
| `S10-E-007` | P6 | EXC | IT phụ trách phòng không có / không dùng được | Người SA chỉ định làm thay tạm xử lý | `QĐ-116r`(2), `QĐ-118e` | P3 | — | không thấy |
| `S10-E-008` | P1 | EXC | Gửi yêu cầu dừng thu thập qua luồng này | Không thuộc luồng (đi `SBF-05`) | SBF-10 B3 | P3 | — | không thấy |
| `S10-E-009` | P1 | EXC | Nhân viên tự sửa trường hồ sơ chính thức | Không có màn; chỉ ảnh/SĐT tự sửa | `US-14-06` AC-6, `QĐ-114f` | P3 | — | không thấy |

**Đếm SBF-10:** HAPPY 6 (P1 0, P2 2, P3 4) · EXC 9 (P1 0, P2 1, P3 8) · dấu vết test: có 0, có? 0, không thấy 15, chưa đo 0.


## SBF-13 · Thông báo biến động nhân sự và xác minh

Nguồn: `SBF-13-workforce-change-notice-verification.md` v1.2; `QĐ-76b/d`, `QĐ-77a/b/c`, `QĐ-87a/b/c`, `QĐ-94j`, `FR-2.13/2.14`.

**Bước nghiệp vụ**

| Bước | Actor | Việc | Trạng thái trước | Trạng thái sau |
| --- | --- | --- | --- | --- |
| N1 | Trưởng phòng | Gửi `BM-09` | — | `PENDING_VERIFICATION` |
| N2 | Hệ thống | Giữ chờ, không hiệu lực; cảnh báo nghỉ đột ngột; nhắc quá hạn | — | — |
| N3–N4 | Super Admin | Đối chiếu căn cứ; ghi xác minh hoặc từ chối | Chờ | `RECORDED`/`REJECTED` |
| N5 | Người gửi | Rút | Chờ | `WITHDRAWN` |

**Ca kiểm**

| ID | Bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `S13-H-001` | N1–N2 | HAPPY | Trưởng phòng hiện tại gửi `BM-09` (nghỉ việc / nghỉ đột ngột / nghỉ dài / chuyển đi) về nhân viên phòng mình | `PENDING_VERIFICATION`; không hiệu lực gì; SA nhận việc, hạn 2 ngày LV | `QĐ-76d`(1), `QĐ-94j` | P1 | có: N01 ENG5 nghỉ dài | có (2 file; vd `personnel-notice-send.integration-spec.ts`) |
| `S13-H-002` | N1 | HAPPY | Trưởng phòng phòng nhận báo *chuyển đến* | Chấp nhận | `QĐ-76d`(1) | P3 | không | có? tên chung (15 file; vd `invoice-allocation-transfer.service.spec.ts`) |
| `S13-H-003` | N3–N4 | HAPPY | SA đối chiếu căn cứ khớp, ghi bản ghi xác minh rồi ghi sự kiện | Bản ghi xác minh (phương thức, nguồn, người, thời điểm) + liên kết thông báo ↔ sự kiện | `QĐ-77b`, `QĐ-87b`(2) | P1 | có: N02 DES4 `RECORDED` | có (3 file; vd `personnel-notice-record.integration-spec.ts`) |
| `S13-H-004` | N3 | HAPPY | SA có căn cứ trực tiếp, không có thông báo | Ghi sự kiện; không có bản ghi xác minh | SBF-13 §5.1 | P1 | có: ENG4, ENG6 | có? tên chung (6 file; vd `revocation-sla.integration-spec.ts`) |
| `S13-H-005` | N2 | HAPPY | Thông báo *nghỉ đột ngột* | Cảnh báo ưu tiên cao cho SA và IT phụ trách; có lối khóa đăng nhập khoanh vùng | `QĐ-76d`(4), `QĐ-77c` | P2 | không | có (1 file; vd `personnel-notice-send.integration-spec.ts`) |
| `S13-H-006` | N5 | HAPPY | Người gửi rút khi còn chờ | `WITHDRAWN`, không sự kiện | SBF-13 §5.1 | P3 | không | có (2 file; vd `personnel-notice-send.integration-spec.ts`) |
| `S13-H-007` | N2 | HAPPY | SA khóa đăng nhập khoanh vùng (lý do bắt buộc), mở khóa (lý do bắt buộc) | Không đổi trạng thái nhân viên, không khởi động `MF-2` | `QĐ-77c`, `QĐ-81` | P3 | không | có (9 file; vd `audit-event.dto.spec.ts`) |
| `S13-H-008` | N1 | HAPPY | [R] Nhân viên đang có thông báo *nghỉ việc* chờ; trưởng phòng gửi thêm loại khác (*nghỉ dài*) | Được nhận (giới hạn một thông báo chờ là theo cặp nhân viên + loại) | `US-03-10` AC-5 | P3 | không | chưa đo (ca [R]) |
| `S13-E-001` | N4 | EXC | Không có / không khớp căn cứ | Từ chối kèm lý do bắt buộc; báo người gửi; không sự kiện; nhân viên vẫn đang làm | `FR-2.14`(3) | P1 | có: N03 DES3 `REJECTED` | có (2 file; vd `personnel-notice-record.integration-spec.ts`) |
| `S13-E-002` | N4 | EXC | Từ chối không ghi lý do | Không cho | SBF-13 §5.1 | P3 | — | có? tên chung (32 file; vd `shared-demo-v5-notices.spec.ts`) |
| `S13-E-003` | N2 | EXC | Quá 2 ngày LV chưa xử lý | Chỉ nhắc SA; không tự ghi/tự từ chối | `QĐ-76b`, `QĐ-94j` | P2 | — | có (3 file; vd `personnel-notifier.service.spec.ts`) |
| `S13-E-004` | N1 | EXC | Thông báo thứ hai cùng (nhân viên, loại) khi cái đầu còn chờ | Từ chối | `QĐ-76d` | P2 | — | có? tên chung (140 file; vd `seed-steps.spec.ts`) |
| `S13-E-005` | N1 | EXC | Báo về chính mình / SA gửi / trưởng phòng phòng khác | Từ chối | `QĐ-76d`(1), `SoD-1` | P2 | — | có? tên chung (141 file; vd `subscription-obligation-payment-day.policy.spec.ts`) |
| `S13-E-006` | N1 | EXC | Trưởng phòng phòng nhận báo loại khác *chuyển đến* | Từ chối | `QĐ-76d`(1) | P3 | — | có? tên chung (6 file; vd `notice.policy.spec.ts`) |
| `S13-E-007` | N1 | EXC | Phòng không có trưởng phòng | Không có thông báo; chỉ đường căn cứ trực tiếp | `FR-2.14` | P3 | có: ITO | có? tên chung (23 file; vd `budget-notifier.service.spec.ts`) |
| `S13-E-008` | N3 | EXC | Thông báo về chính SA đang giữ vai | Không xử lý trong luồng thường | `QĐ-87c` | P3 | — | có (57 file; vd `record-super-admin-event.arguments.spec.ts`) |
| `S13-E-009` | N5 | EXC | Rút thông báo đã xử lý | Từ chối | SBF-13 B3 ("khi còn chờ") | P3 | — | có? tên chung (23 file; vd `license-lot-invoice.service.spec.ts`) |
| `S13-E-010` | N2 | EXC | Thông báo đang chờ | Không đổi trạng thái nhân viên, phòng, Request, Assignment, tác vụ, đăng nhập | SBF-13 B3, `QĐ-77a` | P2 | — | có? tên chung (10 file; vd `employee-import-confirmation.service.spec.ts`) |
| `S13-E-011` | N1 | EXC | Gửi loại *đổi chức vụ* | Không còn là loại thông báo | `FR-2.13` | P3 | — | có? tên chung (15 file; vd `requests-work-facade.module.spec.ts`) |
| `S13-E-012` | N1 | EXC | [R] Thông báo *điều chuyển — chuyển đi* thiếu phòng đích hoặc ngày đề xuất | Không gửi được; biểu mẫu không có trường lý do nghỉ | `US-03-10` AC-7; `QĐ-77a` | P3 | — | chưa đo (ca [R]) |
| `S13-E-013` | N3–N4 | EXC | [R] SA ghi sự kiện với căn cứ duy nhất là mã `BM-09` | Từ chối; thông báo vẫn *chờ xác minh* | `US-03-11` AC-9; `QĐ-77a`, `QĐ-77b`; `POL-MF2` quy định 1 | P2 | — | chưa đo (ca [R]) |
| `S13-E-014` | N3 | EXC | [R] Thông báo *nghỉ việc* về người đã có hồ sơ nghỉ việc đang mở | SA chỉ từ chối (*trùng sự kiện đã ghi*) hoặc gắn *đã ghi* vào hồ sơ đang có; không có hồ sơ thứ hai | `US-03-11` AC-6 | P3 | — | chưa đo (ca [R]) |
| `S13-E-015` | N3–N4 | EXC | [R] Trưởng phòng / Finance / Người duyệt chi / IT Admin gọi ghi hoặc từ chối thông báo | Từ chối | `US-03-11` AC-8; `QĐ-87a` | P2 | — | chưa đo (ca [R]) |

**Đếm SBF-13:** HAPPY 8 (P1 3, P2 1, P3 4) · EXC 15 (P1 1, P2 6, P3 8) · dấu vết test: có 8, có? 10, không thấy 0, chưa đo 5 · thêm bởi reviewer [R]: H 1/E 4.


## SBF-16 · Chuyển trách nhiệm khi nghỉ việc / điều chuyển

Nguồn: `SBF-16-ownership-responsibility-handover.md` v3.3; `QĐ-110h/j/k`, `QĐ-111g`, `QĐ-114ak`(3), `QĐ-116o`, `QĐ-118f`, `QĐ-120i/o`; DEC-1202 D-14 (IT 403, chỉ SA).

**Bước nghiệp vụ**

| Bước | Actor | Việc | Trạng thái trước | Trạng thái sau |
| --- | --- | --- | --- | --- |
| O1–O2 | Hệ thống | Trưởng phòng rời ⟹ chuyển việc chờ cho kế nhiệm | — | — |
| O3–O4 | Super Admin | Chuyển mọi thuê bao/workspace/lô/mục danh mục | — | IT mới phụ trách |
| O5–O6 | Hệ thống | Danh sách admin workspace: cảnh báo/cờ (nghỉ) hoặc liệt kê (điều chuyển) | — | — |

**Ca kiểm**

| ID | Bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `S16-H-001` | O2 | HAPPY | Trưởng phòng rời có việc đang chờ | Ở ngày kế nhiệm hiệu lực: bước nhu cầu, trình lô, xác nhận dự phòng, Request bị trả về, quyết ghost seat sang kế nhiệm; hạn không đặt lại | `QĐ-110h` | P2 | không | có? tên chung (54 file; vd `budget.policy.spec.ts`) |
| `S16-H-002` | O4 | HAPPY | SA chuyển mọi thuê bao, workspace, lô `K4`, mục danh mục của IT rời đi cho một IT đang làm việc | Một thao tác; việc chờ của thuê bao sang người mới | `QĐ-116o`, `QĐ-118f` | P1 | có: ITA3 → ITA1 (10 workspace, 11 ứng dụng, 1 thuê bao) | có (5 file; vd `workspace-admins-handover-lock-order.integration-spec.ts`) |
| `S16-H-003` | O6 | HAPPY | Nghỉ việc: người nằm trong danh sách admin workspace | Cảnh báo IT phụ trách workspace; còn < 2 ⟹ cờ; còn 0 ⟹ cảnh báo IT phụ trách thuê bao | `QĐ-110k` | P2 | một phần: ITA3 | có (1 file; vd `role-duties.integration-spec.ts`) |
| `S16-H-004` | O6 | HAPPY | Điều chuyển: người nằm trong danh sách admin | Chỉ liệt kê ở màn điều chuyển; không cảnh báo, không cờ | `QĐ-114ak`(3) | P3 | không | có? tên chung (79 file; vd `record-super-admin-event.arguments.spec.ts`) |
| `S16-H-005` | O1–O6 | HAPPY | Nhân viên thường (không vai, không phụ trách, không admin) | Trả về ngay | SBF-16 §5.1 | P3 | có | có (4 file; vd `role-duties-view.service.spec.ts`) |
| `S16-E-001` | O4 | EXC | IT Admin tự chuyển / tự nhận thuê bao | 403; chỉ SA | `QĐ-118f`; DEC-1202 D-14 | P1 | — | có (4 file; vd `it-handover.service.spec.ts`) |
| `S16-E-002` | O4 | EXC | Chuyển cho người không phải IT Admin đang làm việc | Từ chối | `QĐ-118f` | P2 | — | có (4 file; vd `workspace-admins-handover-lock-order.integration-spec.ts`) |
| `S16-E-003` | O4 | EXC | SA chưa chuyển khi tới mốc chặn / ngày hiệu lực | Nhắc SA; không làm thay tạm cho thuê bao; không chặn đóng hồ sơ | `QĐ-110j`, `QĐ-118f`, `QĐ-110e`; `US-01-17` AC-10 (thắng `US-03-04` AC-34 và QT §D cũ — xem mục 7) | P2 | có: ITA3 (bàn giao chưa xác nhận) | có? tên chung (8 file; vd `dashboards-progress.integration-spec.ts`) |
| `S16-E-004` | O6 | EXC | Danh sách admin còn 0 và IT phụ trách thuê bao không dùng được | Báo SA đổi người phụ trách | `QĐ-110k`, `QĐ-118f` | P3 | — | có (339 file; vd `bootstrap.arguments.spec.ts`) |
| `S16-E-005` | O3 | EXC | Mục danh mục cũ không có người phụ trách | Để trống kèm cờ *cần người phụ trách*; SA gán, IT không tự nhận | `QĐ-111g`, `QĐ-118f` | P3 | — | có? tên chung (169 file; vd `shared-demo-v5-usage.spec.ts`) |
| `S16-E-006` | O6 | EXC | Admin workspace đổi vai hoặc bị khóa | Một thông báo cho IT phụ trách workspace (ngoài cờ tự tính) | `QĐ-120i`, `QĐ-117e` | P3 | — | có? tên chung (79 file; vd `catalog.steps.spec.ts`) |
| `S16-E-007` | O4 | EXC | SA đổi người phụ trách của thuê bao đã kết thúc | Được phép | `QĐ-120o`(3) | P3 | — | có? tên chung (30 file; vd `seat-occupancy.policy.spec.ts`) |
| `S16-E-008` | O1 | EXC | `SBF-16` bị gọi lần hai cho cùng sự kiện | Chỉ một lần gọi (không nhân đôi nhắc/cảnh báo) | `QĐ-111` R-8, `QĐ-104l`(3) | P3 | — | có? tên chung (44 file; vd `devices-custody.policy.spec.ts`) |

**Đếm SBF-16:** HAPPY 5 (P1 1, P2 2, P3 2) · EXC 8 (P1 1, P2 2, P3 5) · dấu vết test: có 6, có? 7, không thấy 0, chưa đo 0.


## SBF-18 · Thực thi thu hồi và thất bại

Nguồn: `SBF-18-reclaim-task-execution-failure.md` v4.3; `QĐ-98g`, `QĐ-110c`, `QĐ-111az/p`, `QĐ-114aj`, `QĐ-115k/m/n`, `QĐ-116q`, `QĐ-118d/e/h`, `QĐ-62i`, `QĐ-103k/r`; SPEC it-evidence P4–P8, §5.2–§5.3 (thay `QĐ-114ai` "tệp tùy chọn" — Owner 03/12). Ca hủy nghỉ việc ở MF2-E-013.

**Bước nghiệp vụ**

| Bước | Actor | Việc | Trạng thái trước | Trạng thái sau |
| --- | --- | --- | --- | --- |
| T1 | Hệ thống | Nhận tác vụ, ghi nguồn/lý do/hạn | — | `QUEUED` |
| T2 | IT phụ trách | Thu hồi theo kiểu cấp + checklist + tệp | `QUEUED` | — |
| T3 | IT | Kết quả? thử lại / làm tay / đóng thất bại | — | `COMPLETED`/`CLOSED_FAILED` |
| T4–T5 | Hệ thống | Seat về kho *Trống*; ngừng tính chi phí phòng | Đã gán | Trống |

**Ca kiểm**

| ID | Bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `S18-H-001` | T1 | HAPPY | Nơi gọi mở tác vụ với nguồn + hạn | Nghỉ việc ≤ 1 ngày LV sau mốc chặn; nguồn khác hạn thu hồi thường 5 ngày LV từ lúc mở; tác vụ hệ thống tạo mang dấu *hệ thống tạo* | `QĐ-98g`, `QĐ-110c`, `QĐ-116q` | P1 | có | có (7 file; vd `revocation-open.policy.spec.ts`) |
| `S18-H-002` | T2 | HAPPY | `K1`: nghỉ việc đủ 6 bước; người vẫn làm việc chỉ *tắt gia hạn + bằng chứng* | Hoàn tất khi đủ checklist + tệp; hệ thống không điều khiển Google/M365 | `QĐ-111az` (R-19, R-35) | P1 | có: ENG6/ENG4 ChatGPT Plus | có (37 file; vd `request.steps.spec.ts`) |
| `S18-H-003` | T2–T4 | HAPPY | `K2` gỡ khỏi workspace; `K4` về lô kèm cách xử lý khóa; `K5` thủ công | `K2` seat *Trống* + một nhãn (*Lỡ điểm điều chỉnh* > *Giảm được* > *Bị khóa tới*); `K4` license về lô | `QĐ-115k`, `QĐ-115n`, `QĐ-111p` | P1 | có | có (5 file; vd `provisioning-task-frame.service.spec.ts`) |
| `S18-H-004` | T3 | HAPPY | Hoàn tất kèm ≥ 1 tệp, không chữ (`ALREADY_GONE` không note; `CUT` có `accessCutOn`, không `accessEvidence`) | 200; cột chữ `NULL`; một bộ tệp chung phủ cả cắt truy cập | SPEC P4–P7, EF-03, EF-P, D-1 | P1 | — | có (10 file; vd `revocation-completion.service.spec.ts`) |
| `S18-H-005` | T2 | HAPPY | Ghi *cắt truy cập* (`access-cut`) kèm ≥ 1 tệp | Ghi `ACCESS_CUT`; `evidence` tùy chọn | SPEC P8 | P2 | — | có (9 file; vd `contract.policy.spec.ts`) |
| `S18-H-006` | T3 | HAPPY | Lỗi kỹ thuật ⟹ thử lại / chuyển làm tay | Lỗi gần nhất vẫn lưu; làm tay hoàn tất phải kèm bằng chứng | `QĐ-62i`, `QĐ-90a` | P2 | — | có (27 file; vd `employee-import-row-validation-parity.policy.spec.ts`) |
| `S18-H-007` | T5 | HAPPY | Hoàn tất | Thôi tính chi phí phòng từ ngày thu hồi (seat-ngày vào *Chi phí seat/khóa Trống*); giải phóng phần cam kết còn lại; **không** ghi tiết kiệm | `QĐ-103k`, `QĐ-103r`, `QĐ-115l`, `QĐ-94h` | P2 | — | có? tên chung (38 file; vd `provisioning-replacement.service.spec.ts`) |
| `S18-H-008` | T2 | HAPPY | Người giữ quyền là chính IT phụ trách (còn làm việc) | Tự thực hiện kèm cờ *tự thực thi*, báo SA | `QĐ-118h` | P3 | — | có (18 file; vd `provisioning-task-frame.service.spec.ts`) |
| `S18-H-009` | T2 | HAPPY | Người SA chỉ định làm thay tạm thực hiện | Được; cờ *làm thay theo chỉ định* (chỉ Audit Trail); IT phụ trách gốc vẫn làm được tới khi chỉ định hết | `QĐ-118e`, `QĐ-116bb`; DEC-1202 F3 = A | P2 | — | có? tên chung (48 file; vd `activation.service.spec.ts`) |
| `S18-H-010` | T1 | HAPPY | Thu hồi một thành viên của Request nhóm | Chỉ gỡ Assignment của người đó | `QĐ-94e` | P3 | — | có? tên chung (41 file; vd `it-admin-dashboard.service.spec.ts`) |
| `S18-H-011` | T2 | HAPPY | [R] SA chỉ định IT làm thay tạm cho phòng; sau đó gỡ hoặc gán IT phụ trách mới | Việc đang chờ (tác vụ thu hồi) chuyển sang người được chỉ định, gỡ ⟹ việc còn chờ về IT phụ trách; người được chỉ định được báo khi tạo/gỡ; mỗi thao tác cờ *làm thay theo chỉ định* | `QĐ-118e`; `US-01-17` AC-3, AC-6, AC-7, AC-8 | P2 | không | chưa đo (ca [R]) |
| `S18-E-001` | T1 | EXC | Thu hồi không có nguồn quyết định | Từ chối (`REVOCATION.SOURCE_REQUIRED`); nút *Thu hồi* ở kho chỉ bật khi đã có tác vụ | `BR-14.1`, `QĐ-111p` | P2 | — | có (2 file; vd `revocation.policy.spec.ts`) |
| `S18-E-002` | T3 | EXC | Hoàn tất không tệp (vắng / `[]`) | 422 `EVIDENCE_FILE_REQUIRED`; không đổi trạng thái/audit; tệp vẫn `PENDING_ATTACH` | SPEC EF-01; ca `TC-2` **của SPEC** (không phải `TC-2` của BRD) | P1 | — | không thấy |
| `S18-E-003` | T3 | EXC | FE cũ gửi chỉ chữ | Như thiếu tệp | SPEC EF-02 | P2 | — | không thấy |
| `S18-E-004` | T3 | EXC | Tệp hỏng: > 3, trùng, không thấy, sai mục đích, đã gắn, chưa sẵn sàng; `null` | `PROVISIONING_TASK.EVIDENCE_FILE_INVALID` (`details.problem`); `null` ⟹ `VALIDATION_ERROR` | SPEC §5.2, TC-2 (M-3) | P2 | — | có (3 file; vd `provisioning-evidence-files.http-spec.ts`) |
| `S18-E-005` | T3 | EXC | Thứ tự lỗi: tác vụ không tồn tại + không tệp; IT không phụ trách + không tệp | 404 (không còn 422); 403 như khung | SPEC §5.3, EF-05 | P2 | — | có (20 file; vd `catalog-duplicate.policy.spec.ts`) |
| `S18-E-006` | T3 | EXC | Hoàn tất trước `notBefore` (ghost seat chưa hết ân hạn 7 ngày) | `PROVISIONING_TASK.NOT_BEFORE` (kiểm trước tệp) | `QĐ-62p`, SPEC TC-9 | P2 | — | có (6 file; vd `mf5-ghost-seat.flow-spec.ts`) |
| `S18-E-007` | T2 | EXC | IT không phụ trách phòng người giữ thực thi | 403 `NOT_IN_CHARGE` | `QĐ-118d` | P1 | — | có (15 file; vd `expiry-queue.service.spec.ts`) |
| `S18-E-008` | T3 | EXC | Đóng thất bại thiếu lý do / đóng thất bại hợp lệ | Từ chối / quyền còn hiệu lực, nơi gọi không nhận hoàn tất, cần tác vụ mới | `QĐ-62i` | P2 | — | có (23 file; vd `failure.policy.spec.ts`) |
| `S18-E-009` | T2 | EXC | `K1` checklist thiếu bước hoặc giờ | `K1_CHECKLIST_INCOMPLETE` | SPEC P3/P7, `QĐ-111az` | P2 | — | có (7 file; vd `provisioning-k1-checklist-grant.policy.spec.ts`) |
| `S18-E-010` | T2 | EXC | `K4` không ghi cách xử lý khóa | Từ chối | `QĐ-111p`, `QĐ-115n` | P2 | — | có (9 file; vd `content-disposition.spec.ts`) |
| `S18-E-011` | T3 | EXC | `CUT` thiếu `accessCutOn` | `ACCESS_STATE_REQUIRED` | SPEC EF-P | P3 | — | có (3 file; vd `revocation.policy.spec.ts`) |
| `S18-E-012` | T1 | EXC | Quá hạn: nghỉ việc / nguồn khác | Nghỉ việc: nhắc IT + SA mỗi ngày LV; nguồn khác quá hạn thu hồi thường: chỉ nhắc IT phụ trách (việc #7 — chưa code) | `QĐ-110c`, `QĐ-116q` | P2 | — | có (8 file; vd `inbox-mf23.policy.spec.ts`) |
| `S18-E-013` | T1 | EXC | Nơi gọi thứ hai cho seat đang có tác vụ | Cộng lý do; không tạo tác vụ thứ hai | `QĐ-114aj`, `QĐ-64a` | P2 | — | có (2 file; vd `revocation-open.policy.spec.ts`) |
| `S18-E-014` | T1 | EXC | Quyền gắn máy | Không vào luồng; đóng kích hoạt chỉ khi máy ngừng dùng/thay | `QĐ-115v`, `QĐ-115x` | P3 | — | có (2 file; vd `provisioning-grant-writer.service.spec.ts`) |
| `S18-E-015` | T2 | EXC | [R] Chỉ định làm thay tạm thứ hai cho cùng phòng; hoặc chỉ định làm một IT gánh > 4 phòng | Mỗi phòng tối đa một chỉ định hiệu lực; vượt 4 phòng ⟹ cho chỉ định, cảnh báo SA, không chặn | `QĐ-118e`, `QĐ-118j`; `US-01-17` AC-2, AC-11 | P3 | — | chưa đo (ca [R]) |
| `S18-E-016` | T4–T5 | EXC | [R] Thu hồi sớm (kể cả seat gói năm) làm dòng kho vượt Dự phòng kho dùng chung | Giải phóng phần cam kết còn lại; cảnh báo Finance | QT §D *Quyền bị thu hồi sớm*; `QĐ-103r`, `QĐ-104i` | P3 | — | chưa đo (ca [R]) |

**Đếm SBF-18:** HAPPY 11 (P1 4, P2 5, P3 2) · EXC 16 (P1 2, P2 10, P3 4) · dấu vết test: có 19, có? 3, không thấy 2, chưa đo 3 · thêm bởi reviewer [R]: H 1/E 2.


## 5. Ngoài phạm vi (không đưa vào ma trận)

| Mục | Căn cứ |
| --- | --- |
| Nhắc lời mời chưa chấp nhận sau 3 ngày, thu lời mời sau 14 ngày (nhánh lời mời của `SBF-17`, việc #8 phần lời mời) | Owner 03/12 — BE `coordinator-2026-12-04/DECISIONS.md` (PR #134) |
| `K3` | Owner (prompt Giai đoạn 0); DEC-1202 (seat-month facade, K3 giữ fixture, không là ca nghiệp vụ) |
| Shadow IT discovery tự động, nhập sao kê | `QĐ-111y`, `QĐ-103m` |
| Import tệp danh sách tài khoản nhà cung cấp cho `SBF-08` | `QĐ-114v` |
| Lọc hai hàng đợi `SBF-08` theo phòng | hoãn — `QĐ-118c` |
| Tự chuyển *đã nghỉ việc* khi tới ngày cuối | DEFERRED — DOI-06, `QĐ-41a` (MF-2 §9) |
| Khóa tài khoản Google/M365 thật | LIMIT — DOI-04, `RB-4` (demo mô phỏng, hệ thống chỉ ghi nhận) |
| Bước xác nhận bàn giao dữ liệu ở mọi ca thu hồi | bỏ — `QĐ-110g` |
| Tài khoản dịch vụ (loại Request/Assignment riêng) | bỏ — `QĐ-110m` |
| Tích hợp HRM / actor HR | `QĐ-87a` |
| `G5` (usage thấp nhưng có dùng) | `QĐ-111ay` |
| Rà soát quyền định kỳ | `US-10-09` DEFERRED, `QĐ-90d` |
| OTel client AI | `US-08-08` RETIRED, `QĐ-74b` |
| Connector GitHub đọc thật (`US-08-06`) và job đối soát connector hằng ngày | RESEARCH-DEPENDENT; O-1 chưa chốt (Q-B08) |
| TV2: XLSX, agy theo tài khoản, tín hiệu `SBF-08` từ kênh tài khoản, cột cửa sổ mới, khóa định danh phụ | TV2 §1.2 (Q-6, Q-8 khuyến nghị A) |
| Bằng chứng tệp: multipart, backfill tệp cho dữ liệu cũ, Mobile, cờ bật/tắt luật, việc hệ thống tự làm, ô lý do của quyết định trong hệ thống (D-4) | SPEC it-evidence §1.2, §3.4 |
| Thu máy PC khi điều chuyển | chưa có QĐ (trái `QĐ-115x`) dù Owner đã xếp việc #4 vào gói flow phụ trước Prompt 4+6 ⟹ Q-B01, chưa thành ca |

## 6. Câu hỏi Owner

> **Cập nhật bởi reviewer độc lập (03/12):** Q-B02, Q-B03, Q-B06, Q-B12, Q-B14 đã có nguồn trả lời ⟹ đóng (bảng *Đã đóng* bên dưới). Q-B01, Q-B07, Q-B08, Q-B13 viết lại theo nguồn mới đọc. Thêm Q-B15. Danh sách còn mở: **Q-B01, Q-B04, Q-B05, Q-B07, Q-B08, Q-B09, Q-B10, Q-B11, Q-B13, Q-B15**.

**Còn mở**

| # | Điểm | Nguồn hai bên | Khuyến nghị |
| --- | --- | --- | --- |
| Q-B01 | **Thu máy PC khi điều chuyển** (việc #4) — Owner đã xếp vào gói flow phụ **làm trước Prompt 4+6** nhưng **chưa có QĐ** | Một bên: `QĐ-115x` (21/11, `MAY-09`, BR-238): *chuyển phòng không sinh việc gì cho máy*; `US-09-08` AC-4: điều chuyển không đổi đăng ký thiết bị; ma trận có `MF3-H-012`, `MF3-H-022` theo luật này. Bên kia: ý tưởng Owner (handoff 24/11 mục 7) ⟹ `SBF-CODE-INVENTORY` #4 *"Cần QĐ mới (trái `QĐ-115w`/MAY-09)"*; DEC-1203 giao #4 vào gói flow phụ (Bảo); DEC-1204 đặt gói flow phụ trước Prompt 4+6; `SBF-REMAINING` #4 vẫn *Chờ Owner*; code: `DeviceReturnTask.offboardingCaseId` NOT NULL (cần migration) | Owner chọn **A** (khuyến nghị, vì sát demo và luật hiện hành rõ): bỏ #4 khỏi gói trước demo, giữ `QĐ-115x`, mẫu số 0 ca. Hoặc **B**: ra `QĐ-121` trước khi viết SPEC, tối thiểu chốt: (1) chỉ máy loại `PC` (máy `LAP` vẫn đi theo người); (2) sinh việc thu máy **ở ngày hiệu lực** (hủy/đổi điều chuyển trước đó ⟹ không sinh/đổi hạn); (3) ai thu — từ ngày hiệu lực người giữ thuộc phòng mới nên theo `QĐ-118i` là IT phòng **mới**, muốn IT phòng **cũ** thì phải ghi ngoại lệ; (4) hạn; (5) máy *Chờ thu*, đăng ký thu thập kết thúc khi *Đã nhận*; (6) không chặn đóng điều chuyển. Chọn B ⟹ sửa `MF3-H-012`/`MF3-H-022` cho máy `PC` và thêm ~5 ca (sinh việc, hủy trước hiệu lực, *Đã nhận*, *Không thu được*, IT sai phòng 403) |
| Q-B04 | TV2 `OPEN-QUESTIONS` Q-1…Q-9 | TV2 viết theo phương án A | Các ca *chờ Q-1/5/6/7/9* giữ nhãn tới khi chốt; Q-1 (Leaderboard P&N trước khi kiểm U15) quyết `MF5-H-018/019`, `MF5-E-026` |
| Q-B05 | Ghi nghỉ việc lần đầu với **ngày làm việc cuối ở quá khứ** (không chọn chặn ngay) | `QĐ-110b`, `US-03-04` AC-2 im lặng về ngày quá khứ khi ghi mới; nhưng `QĐ-48a`(1) và `US-03-04` AC-14 đã cấm **đổi** sang ngày < max(hôm nay, ngày vào) | Áp cùng luật `QĐ-48a`(1) cho ghi mới: ngày cuối ≥ max(hôm nay, ngày vào), quá khứ ⟹ từ chối, phải chọn *chặn ngay*; chốt thì thêm 1 ca EXC |
| Q-B07 | Ghi **(1b) khóa hộp thư riêng lẻ** trước khi xong checklist `K1` của người có `K1` | Đã có một phần: `US-07-05` AC-19 — trong checklist `K1`, tick (6) trước (3) ⟹ không hoàn tất, hoàn tất thì (1b) được ghi (ca `MF2-E-042`); QT `2.7`: người có `K1` ghi (1b) **qua** checklist, người không có `K1` ghi (1b) ngay. Còn im lặng: thao tác ghi (1b) riêng (SPEC B3) khi `K1` chưa xong | Chặn với lỗi rõ khi người nghỉ còn tác vụ thu hồi `K1` chưa hoàn tất (giữ đường *Quên mật khẩu*); chốt thì thêm 1 ca EXC |
| Q-B08 | **Job đối soát connector hằng ngày** `SBF-08` (O-1) | SBF-08 B1 (job hằng ngày) ↔ `US-08-06` RESEARCH-DEPENDENT; DEC-1203 dồn O-1 vào **gói tool-vendor + MF-5 của Owner** (gói làm trước Prompt 4+6) | Owner quyết trong gói tool-vendor: không code, ghi giới hạn (khuyến nghị); giữ ở mục 5 tới khi quyết |
| Q-B09 | **Hoạt động mới sau khi trưởng phòng đã quyết Thu hồi** (trong ân hạn 7 ngày) | Code có `GHOST_SEAT.ACTIVITY_AFTER_DECISION`; `US-10-04` AC-5 chỉ nói *phủ định im lặng* cho khuyến nghị **đang mở** | Ra QĐ: giữ quyết định nhưng báo trưởng phòng/IT (hoặc tự hủy như phủ định); sau đó thêm ca |
| Q-B10 | **Mở thu hồi trước mốc chặn** | `QĐ-110c`, `US-03-04` AC-3: IT mở tác vụ *sau khi chặn* ↔ `QĐ-120n`: thông báo gộp có "mở thu hồi trước hạn" | Hiểu `QĐ-120n` là "trước hạn 1 ngày LV" (sau chặn); giữ `QĐ-110c`; ghi rõ ở lượt tài liệu QĐ-121+ |
| Q-B11 | **Race hai IT cùng hoàn tất một tác vụ thu hồi / cùng quyết một khuyến nghị** | Nguồn nghiệp vụ không nêu kết quả (chỉ `QĐ-64a` "một tác vụ") | Chốt luật chung: một thành công, lần sau 409 trạng thái, seat về kho một lần; rồi thêm ca EXC cho `SBF-18`, `MF-5` |
| Q-B13 | **Seed thiếu hồ sơ bẫy `TC-2`** — tiêu chí BRD gọi là *quan trọng nhất* | BRD 2.4 `TC-2` + `US-10-02` AC-6: bộ dữ liệu mô phỏng **bắt buộc** có 5 loại bẫy. README `shared-demo-v5` (`origin/dev` `36f07b712`) §8: có *người/ghế mới* (ENG2, ENG3, DES1, FIN1) và *định danh chưa khớp* (CEO·Figma); **thiếu** seat cờ *tài khoản máy*; **thiếu** người *nghỉ dài đã ghi* (ENG5 chỉ có `BM-09` N01 `PENDING_VERIFICATION` nên Jira của ENG5 ra **G3 `ACTION`**); **thiếu** ca *Assignment ngoài cửa sổ dữ liệu* tách riêng (ghế nền cấp lùi 130 ngày, cửa sổ 120 ngày; bẫy ghế mới rơi vào cổng 4, không phải cổng 5) | Thêm 3 hồ sơ bẫy vào seed trước demo: (1) seat GitHub/ChatGPT cờ *tài khoản máy* của một IT Admin, không hoạt động ≥ 90 ngày; (2) một người **đã ghi** nghỉ dài có seat ≥ 90 ngày không hoạt động; (3) một quyền cấp sau khi cửa sổ bắt đầu, đủ 14 ngày, bao phủ dưới ngưỡng. Cảnh báo demo: nếu kịch bản kể ENG5 *đang nghỉ dài* thì G3 của ENG5 là **báo động giả nhìn thấy được** — hoặc SA xác minh N01 trong demo (khi đó khuyến nghị phải **tạm dừng** — việc #10, `S02-H-002`), hoặc đổi lời kể |
| Q-B15 | **Kết thúc Assignment `K1` khi thu hồi người vẫn làm việc** (`MF-3`, `MF-5`, hoàn trả) | `US-07-05` AC-5 (`QĐ-77l`): `K1` hủy gia hạn ⟹ Assignment *đang chấm dứt* tới hết kỳ đã trả rồi mới kết thúc ↔ `US-07-05` AC-24 (`QĐ-111az`, R-35): chỉ *tắt gia hạn + bằng chứng*, im lặng về ngày kết thúc; `QĐ-115m`: `K1` năm *bị khóa tới hết kỳ* (nhãn); AC-19 (nghỉ việc): kết thúc ngày hoàn tất | Giữ `QĐ-77l` cho người vẫn làm việc (dùng tới hết kỳ đã trả, chi phí đã trả thuộc phòng); nghỉ việc kết thúc ngày hoàn tất. Ảnh hưởng `MF3-H-013`, `MF5-H-012`, `S18-H-002` — Prompt 4+6 kiểm code theo câu trả lời |

**Đã đóng (nguồn đã trả lời)**

| # | Câu cũ | Trả lời theo nguồn | Hệ quả trong ma trận |
| --- | --- | --- | --- |
| Q-B02 | `SBF-02` tạm dừng khuyến nghị khi nghỉ dài (việc #10) có thuộc phạm vi trước demo? | #10 nằm trong gói tool-vendor + MF-5 (DEC-1203); gói này là một trong hai gói cuối **làm trước Prompt 4+6** (DEC-1204) | `S02-H-002` tính vào mẫu số lõi (không gắn TV2) |
| Q-B03 | Thời điểm gói tool-vendor + MF-5 | DEC-1204 (Owner 03/12): thứ tự "…⟹ hai gói cuối: tool-vendor/MF-5 (Owner) + flow phụ (Bảo) ⟹ Prompt 4+6", thay *Nhóm 3: sau demo* của DEC-1202 | Ca TV2 vẫn đếm **mẫu số riêng** (cột *TV2*) vì SPEC TV2 chưa review; mẫu số lõi ở dòng cuối bảng mục 4 |
| Q-B06 | Đổi ngày cuối sau mốc chặn | `QĐ-48a`(1): đổi chỉ khi hôm nay ≤ ngày cuối hiện tại, ngày mới ≥ max(hôm nay, ngày vào); `US-03-04` AC-14 | Ca `MF2-E-035` |
| Q-B12 | Bỏ nhắc/thu lời mời có áp lời mời kích hoạt tài khoản `SBF-01a`? | DEC-1204 ghi rõ *"việc #8 phần lời mời của flow phụ"* = lời mời nhà cung cấp của `SBF-17` | Lời mời tài khoản `SBF-01a` giữ hết hạn/gửi lại (`S01a-H-006`, `S01a-E-009`) |
| Q-B14 | `SBF-10` trong mẫu số trước demo? | #2 `SBF-10` thuộc gói flow phụ (DEC-1203), gói làm trước Prompt 4+6 (DEC-1204) | 15 ca `SBF-10` trong mẫu số lõi; ưu tiên giữ nguyên (P2: `S10-H-001/002`, `S10-E-001`) |

## 7. Mâu thuẫn nguồn đã xử lý theo luật ưu tiên (không cần hỏi)

- **Bằng chứng tệp:** `QĐ-114ai`, MF-2 B9, SBF-18 B2/§5.2 ghi tệp **tùy chọn** ↔ Owner 03/12 (DEC-1203, SPEC it-evidence 2.3): **mọi** chỗ IT ghi bằng chứng/kết quả việc ngoài hệ thống **bắt buộc ≥ 1 tệp**, chữ tùy chọn, một mã `EVIDENCE_FILE_REQUIRED` ⟹ ma trận theo SPEC (mới hơn, BE thắng). QĐ mới ghi ở lượt QĐ-121+.
- **Đổi người giữ máy:** `QĐ-118i` gốc ↔ DEC-1202 (tối) *A*: chỉ cần IT phụ trách phòng **người đang giữ** (giao máy mới vẫn theo phòng người nhận) ⟹ `S05a-E-007` theo DEC-1202.
- **Người làm thay tạm:** `QĐ-118e` (người được chỉ định nhận việc) ↔ DEC-1202 F3 = A: **cả** IT phụ trách gốc và người làm thay đều làm được tới khi chỉ định hết ⟹ `S18-H-009` theo DEC-1202.
- **IT handover:** test cũ kỳ vọng IT_ADMIN được phép ↔ `QĐ-118f` + DEC-1202 D-14: chỉ SA ⟹ `S16-E-001`.
- *(reviewer)* **Làm thay tạm cho thuê bao:** `US-03-04` AC-34 và QT theo main flow §D (dòng *Việc chuyển thuê bao của IT Admin rời đi chưa làm…*) còn ghi *SA chỉ định IT làm thay tạm* cho thuê bao/mục danh mục ↔ `QĐ-118f` (23/11) + `US-01-17` AC-10 + `POL-MF2` quy định 9: **không** có làm thay tạm cho thuê bao, SA đổi người phụ trách ⟹ ma trận theo `QĐ-118f` (`S16-E-003`); nợ tài liệu QĐ-121+.
- *(reviewer)* **Ai chuyển trách nhiệm IT:** `US-03-04` AC-34 *"một IT Admin chuyển mọi mục"* (`US-04-06`) và `POL-MF3` quy định 8 *"IT làm tay theo hàng việc"* ↔ `QĐ-118f`: chỉ SA ⟹ theo `QĐ-118f` (`S16-E-001`).
- *(reviewer)* **Miễn trừ khi điều chuyển:** bản trước của ma trận (`MF5-E-017`) ghi *miễn trừ giữ tới hết hạn* (vế cũ của `QĐ-90c`/`QĐ-66r`) ↔ `US-10-06` AC-15 và `US-10-08` AC-7 viết lại theo `QĐ-110p`: miễn trừ kết thúc cùng quyền cũ ⟹ đã sửa `MF5-E-017`, thêm `MF3-E-032`.
- *(reviewer)* **Tên dòng chi phí seat sau thu hồi:** QT `2.8`, `5.5` ghi *Chưa phân bổ — kho dùng chung* (`C-03`) ↔ `QĐ-115l` tách dòng con *Chi phí seat/khóa Trống* ⟹ cùng một dòng (cha/con), ma trận giữ tên `QĐ-115l`.

## 8. Giới hạn của ma trận

- Cột *Dấu vết test* là ước lượng bằng tên/mã (xem mục 3); không chạy test, không đọc nội dung assert. Ca có mẫu chung (`NOT_IN_CHARGE`, `403`) dễ "có" giả.
- AC của `US-xx-yy` dẫn qua sơ đồ/BRD, chưa đối chiếu từng AC trong `EP-*.md`; Prompt 4+6 nên mở AC gốc khi audit ca tương ứng.
- Cột *Seed v5* theo README trên `origin/dev` (đo 01–02/12); seed thực tế phụ thuộc ngày chạy (`D0 ± k`) và lượt job (lượt đầu 5 phút sau khi API khởi động, sau đó 60 phút).
- Không suy luật mới: chỗ nguồn im lặng chuyển sang mục 6 (Q-B05, Q-B07, Q-B09, Q-B11, Q-B15) và **không** được đếm trong mẫu số. *(Q-B06 đã có nguồn — `QĐ-48a`(1) — nay là ca `MF2-E-035`.)*
- Phần giới hạn về AC: reviewer đã mở AC gốc cho `US-03-01/03/04/10/11/13/14`, `US-07-05/10/11`, `US-09-01/03/04/05/08`, `US-10-01…08`, `US-01-17` (mục cuối); các US khác vẫn dẫn qua sơ đồ/BRD.

## Review độc lập (Opus, 03/12/2026)

> **Skill Preflight của reviewer:** `agent-skills:code-review-and-quality` (process — hàng *Review trước khi Owner duyệt* của bảng `CLAUDE.md`; áp năm trục đọc thành: đúng nguồn, đủ ca, không trùng, ưu tiên hợp lý, nhãn mức độ) · `superpowers:verification-before-completion` (mọi số đếm sinh lại bằng script đọc từng dòng ca, không đếm tay; script đã chạy thử trên bản gốc và ra lại đúng 151/243/394 trước khi sửa). Không có skill `docs-sync-check` trong phiên ⟹ không gọi; không tạo subagent; không sửa code, không commit, không chạy test.

### R.1 Nguồn reviewer đọc thêm

| Nguồn | Phần đã đọc |
| --- | --- |
| Docs `Requiments/Quy trình và chính sách theo main flow.md` | `MF-2` 2.1→2.9 + ngoại lệ; `MF-3` 3.1→3.8 + ngoại lệ; `MF-5` 5.1→5.5 + ngoại lệ; bảng `C` (mọi SBF Nửa B); `D` *Ngoại lệ chung*; `G` *Điểm đã chốt và khái niệm đã bỏ* |
| Docs `Decisions/Bộ chính sách khởi tạo.md` | `POL-MF2`, `POL-MF3`, `POL-MF5` (+ checklist `5.4`), `POL-USAGE` (+ checklist `5.3`) |
| Docs `BE-UserStory/epics` — AC gốc | `EP-03`: `US-03-01`, `03-03`, `03-04` (AC-1→40), `03-10`, `03-11`, `03-13`, `03-14`; `EP-07`: `US-07-04`, `07-05`, `07-10`, `07-11`; `EP-09`: `US-09-01`, `09-03`, `09-04`, `09-05`, `09-08`, `09-10` (tiêu đề AC); `EP-10`: `US-10-01`→`10-08`; `EP-01`: `US-01-17`; `EP-14`: `US-14-03` |
| Docs `Requiments/BRD …md` | `TC-1…TC-4` + ghi chú *TC-2 quan trọng nhất*; §6.3 |
| Docs `Requiments/Định nghĩa phạm vi & nghiệp vụ.md` | §2.5 *Hệ thống KHÔNG làm gì*, §5.3 *Bốn chuỗi demo bắt buộc* (D-2, D-3) |
| Docs `Requiments/mainflows.md` | chỉ grep có mục tiêu (`MAY-09`, BR-238, máy `PC`) — **chưa đọc toàn văn** |
| Docs `Decisions/project-decisions.md` | `QĐ-48a`, `QĐ-108h`, `QĐ-114ak`, `QĐ-115l`, `QĐ-115u`, `QĐ-115x`, `QĐ-118e/f/h/j`, `QĐ-120j`, `QĐ-120n` |
| BE `origin/dev` `36f07b712` | `coordinator-2026-12-02/DECISIONS.md` (Nhóm 3), `coordinator-2026-12-03/DECISIONS.md` (chia gói), `coordinator-2026-12-03/SBF-REMAINING.md` (#4, #10, #11), `shared-demo-v5/README.md` §3, §7–§9 |
| BE `origin/docs/coordinator-2026-12-04` `f82cf1f34` | `coordinator-2026-12-04/DECISIONS.md` (thứ tự gói, bỏ nhắc/thu lời mời, mục tiêu 100 %/90 %) |
| Docs `Research-AI/redesign-2026-11-21/SBF-CODE-INVENTORY-2026-11-25.md` | việc #4 |

### R.2 Số ca trước/sau theo flow (đếm bằng `apply_review_b.py`)

| Flow | Trước (H/E/tổng) | Thêm `[R]` (H/E) | Xóa | Sửa nội dung | Sau (H/E/tổng) |
| --- | --- | --- | --- | --- | --- |
| MF-2 | 21/33/54 | 8/10 | 2 (`MF2-E-008`, `MF2-E-028`) | 5 (`MF2-E-007`, `E-011`, `E-012`, `E-014` kèm P3→P2, `E-016`) | 29/41/70 |
| MF-3 | 16/28/44 | 6/6 | 0 | 0 | 22/34/56 |
| MF-5 | 20/34/54 | 4/4 | 0 | 1 (`MF5-E-017`) | 24/38/62 |
| SBF-01 | 10/11/21 | 0/1 | 0 | 0 | 10/12/22 |
| SBF-01a | 8/15/23 | 0/0 | 0 | 0 | 8/15/23 |
| SBF-02 | 6/8/14 | 0/0 | 0 | 0 | 6/8/14 |
| SBF-04 | 5/19/24 | 2/2 | 0 | 0 | 7/21/28 |
| SBF-04a | 6/12/18 | 0/0 | 0 | 0 | 6/12/18 |
| SBF-05 | 8/12/20 | 1/0 | 0 | 0 | 9/12/21 |
| SBF-05a | 7/8/15 | 3/5 | 0 | 0 | 10/13/23 |
| SBF-08 | 7/9/16 | 0/0 | 0 | 0 | 7/9/16 |
| SBF-09 | 9/12/21 | 4/2 | 0 | 0 | 13/14/27 |
| SBF-10 | 6/9/15 | 0/0 | 0 | 0 | 6/9/15 |
| SBF-13 | 7/11/18 | 1/4 | 0 | 0 | 8/15/23 |
| SBF-16 | 5/8/13 | 0/0 | 0 | 1 (`S16-E-003` nguồn) | 5/8/13 |
| SBF-18 | 10/14/24 | 1/2 | 0 | 1 (`S18-E-002` nguồn) | 11/16/27 |
| **Tổng** | **151/243/394** | **30/36** | **2** | **8** | **181/277/458** — mẫu số lõi trừ 15 ca TV2: **176/267/443** |

### R.3 Sửa của reviewer

| ID | Trước | Sau | Căn cứ |
| --- | --- | --- | --- |
| `MF5-E-017` | *"…miễn trừ đang có giữ tới hết hạn"* | Miễn trừ trên quyền cũ **kết thúc cùng quyền cũ**; khuyến nghị tạm dừng, không vào hàng đợi trưởng phòng nào | `US-10-06` AC-15, `US-10-08` AC-7 (viết lại theo `QĐ-110p`); bản cũ theo vế đã thay của `QĐ-66r` |
| `MF2-E-014` | Nguồn `BRD 4.12 (FR-2.1)` (lịch sử phiên bản BRD); P3 | Nguồn `QĐ-48a`(2), `US-03-04` AC-15, QT `2.9`; P2 (chặn trong luồng demo D-3) | Nguồn cũ không phải luật hiện hành |
| `MF2-E-011` | Đổi ngày cuối *trước mốc chặn* (điều kiện mơ hồ) | Điều kiện đúng: hôm nay ≤ ngày cuối hiện tại; mốc chặn, hạn thu hồi, hạn thu máy tính lại; Audit ghi cũ/mới | `QĐ-48a`(1), `US-03-04` AC-14, AC-37 |
| `MF2-E-012` | Không nói Request/tác vụ thu hồi | Thêm: không tác vụ thu hồi, không Request bị hủy | `US-03-04` AC-15 |
| `MF2-E-016` | Nguồn thiếu AC | Thêm `US-03-04` AC-29, AC-37; câu chữ *không tự thực thi được (đã bị chặn)* rõ hơn | `QĐ-118h` chỉ áp khi người đó còn thao tác được |
| `MF2-E-007` | Nguồn chỉ `QĐ-77j` | Thêm `US-03-11` AC-6 (không có hồ sơ nghỉ việc thứ hai) | AC gốc |
| `S16-E-003` | Nguồn `QĐ-110j`, `QĐ-118f`, `QĐ-110e` | Thêm `US-01-17` AC-10; ghi rõ thắng `US-03-04` AC-34 và QT §D cũ | Mâu thuẫn nguồn, mục 7 |
| `S18-E-002` | Nguồn ghi *"TC-2 (spec)"* — dễ nhầm với `TC-2` của BRD | *"ca `TC-2` **của SPEC** (không phải `TC-2` của BRD)"* | Tránh đếm nhầm vào tiêu chí báo động giả |
| `MF2-E-008` | *Người chỉ có lần xếp phòng tương lai: mọi việc kỹ thuật `EMPLOYEE.NOT_STARTED`* | **Xóa** — trùng `S01a-E-011` (cùng `QĐ-120j`, cùng mã); phần riêng của `MF-2` nay là `MF2-E-039` (`US-03-04` AC-30) | Ca trùng |
| `MF2-E-028` | *Người nghỉ đang trong ân hạn điều chuyển ⟹ MF-2 tiếp quản* | **Xóa** — trùng nguyên văn `MF3-E-018` (`QĐ-110r`) | Ca trùng |
| Mục 1, 3, 4 (ghi chú), 8 | TV2 *tách tới khi chốt Q-B03*; không có quy ước `[R]` | TV2 đếm mẫu số riêng (gói làm trước Prompt 4+6 theo DEC-1204); thêm quy ước `[R]`, cột TV2/[R]/chưa đo ở bảng mục 4, dòng *Mẫu số lõi* | DEC-1204; yêu cầu Owner |
| Mục 6 | 14 câu, Q-B02/03/06/12/14 chưa nhận ra đã có nguồn | 10 câu còn mở + bảng *Đã đóng*; viết lại Q-B01, Q-B07, Q-B08, Q-B13; thêm Q-B15 | Xem mục 6 |

**Kiểm mẫu (~28 % của 394):** reviewer đối chiếu **mọi ca P1** (86 ca) với nguồn ở R.1 — sâu (đọc AC/QĐ gốc) cho `MF-2`, `MF-3`, `MF-5`, `SBF-04`, `SBF-13`, `SBF-16`, `SBF-18`; nhẹ (khớp mã QĐ/AC và README seed) cho `SBF-01a`, `SBF-04a`, `SBF-05`, `SBF-05a`, `SBF-08`, `SBF-09` — và ~25 ca P2 về quyền/thu hồi/`TC-2` (`MF2-E-004/005/006/015/017/019/021/022/030`, `MF3-E-002/006/012/016/017/021`, `MF5-E-013/016/018/020`, `S04-E-008/018`, `S16-E-002`, `S05-E-005`, `S05a-E-007`, `S18-E-008/013`). Ngoài các dòng trong bảng trên, nội dung khớp nguồn; ưu tiên hợp lý. Ca `TV2` không kiểm (SPEC chưa review). Không ca nào thuộc phạm vi đã bỏ (nhắc/thu lời mời `SBF-17`, `K3`, Shadow IT tự động): `S08-H-002` (*seat có lời mời chờ* bị loại trừ) và `S04-E-020/021` dùng **trạng thái** lời mời chờ — còn trong schema theo DEC-1204 — không dùng tính năng nhắc/thu đã bỏ.

### R.4 Câu hỏi mới / thay đổi

- **Q-B15 (mới)** — ngày kết thúc Assignment `K1` khi thu hồi người vẫn làm việc (`QĐ-77l` *đang chấm dứt* tới hết kỳ ↔ checklist R-35 im lặng). Xem mục 6.
- **Đóng 5 câu** nhờ nguồn: Q-B02, Q-B03 (DEC-1204), Q-B06 (`QĐ-48a`(1) ⟹ ca `MF2-E-035`), Q-B12 (DEC-1204 nói rõ `SBF-17`), Q-B14 (DEC-1203/1204).
- **Q-B01 viết lại:** khuyến nghị cũ *"không đưa vào mẫu số"* ngược với việc Owner **đã** xếp #4 vào gói flow phụ làm trước Prompt 4+6 — cần Owner chọn A/B rõ, kèm 6 điểm luật tối thiểu nếu chọn B.
- **Q-B13 viết lại** với bằng chứng README seed và rủi ro demo ENG5 (G3 `ACTION` trên người được kể là *nghỉ dài*).

### R.5 Đánh giá độ đầy đủ còn lại

- `MF-2`, `MF-3`, `MF-5`, `SBF-13`, `SBF-04`: đã đối chiếu AC gốc ⟹ **khá đủ**; chỗ còn hở nằm ở Q-B05, Q-B07, Q-B09, Q-B11, Q-B15 (nguồn im lặng, không tự đặt luật).
- `SBF-05`, `SBF-05a`: mới đọc AC của `US-09-01/03/04/05/08`; `US-09-07` (trạng thái bộ thu thập), `US-09-09` (collector), `US-09-10` (vòng đời máy) chỉ đọc tiêu đề ⟹ có thể thiếu 3–6 ca P3 (thay máy chọn từng khóa, tình trạng *Đang sửa*, ngừng dùng máy *Trong kho* bởi mọi IT).
- `SBF-01`, `SBF-01a`, `SBF-04a`, `SBF-08`, `SBF-10`, `SBF-16`: reviewer **chưa** mở AC gốc `EP-02`, `EP-08`, `US-07-06/07`, `EP-14` (trừ `US-14-03`), `US-04-06` ⟹ giữ đánh giá của người viết; Prompt 4+6 nên mở AC khi audit các flow này.
- `mainflows.md` (571 KB) chỉ grep có mục tiêu; không thấy luật Nửa B nào mâu thuẫn ma trận ở các đoạn đã xem.
- Không thuộc 16 flow nhưng chạm `MF-2`: `US-14-03` *xóa dữ liệu hoạt động chi tiết 30 ngày sau ngày làm việc cuối* (job lưu giữ, `FR-10.6`) — **không** thêm ca; nếu Owner coi là một phần `MF-2` thì cần ~3 ca (đúng hạn, chưa tới hạn, hủy bàn giao trước mốc 30 ngày).
- 66 ca `[R]` có cột *Dấu vết test* = `chưa đo`; muốn có ước lượng thì thêm mẫu grep vào `cases_b.py` hoặc để Prompt 4+6 đo trực tiếp.
