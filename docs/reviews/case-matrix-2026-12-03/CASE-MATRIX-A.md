# Ma trận ca kiểm — Nửa A (Request, tiền, kho) — 03/12/2026

> **Skill Preflight (đã đọc đủ `SKILL.md`):**
> - `agent-skills:spec-driven-development` — skill quy trình (không có skill "ma trận ca kiểm" riêng; mapping gần nhất): rút giả định, biến luật thành tiêu chí đo được (kết quả đúng của từng ca), gom điểm mở thành câu hỏi.
> - `agent-skills:source-driven-development` — skill chuyên đề: mỗi ca phải truy về nguồn có thẩm quyền (ở đây là sổ QĐ → BRD → … → SPEC/DECISIONS BE, không phải tài liệu framework); điều không có nguồn thì không thành ca.
> - `superpowers:verification-before-completion` — mọi con số trong file (đếm ca, dấu vết test) sinh lại bằng lệnh trong lượt này; điều không chạy ghi rõ.
>
> **Giai đoạn 0** trước lượt audit toàn hệ thống (Prompt 4+6). Đây là **mẫu số** để đo mục tiêu Owner 03/12: 100 % `HAPPY`, ≥ 90 % `EXC` xử lý đúng trong phạm vi
> **5 main flow + flow phụ đã chốt** (`DEC-1204`). Không thêm tính năng; không sửa code; không chạy test; không commit.

## 1. Phạm vi

- **Nửa A:** `MF-1` (Request cá nhân/nhóm/phiếu nhiều mục, nháp, trả về bổ sung, rút, Request tiếp tục, đổi gói cùng phần mềm theo SPEC 2.1, `K1`/`K2`/`K4`/`K5`,
  quyền theo vai, làm thay, SLA bước, AI hỗ trợ duyệt) · `MF-4` (BM-10, Finance chốt, phiên bản, khóa kỳ, rà soát trong năm, điều chỉnh, năm sau, kiểm ngân sách khi duyệt chi, cam kết 01/01)
  · `SBF-03`, `SBF-03a`, `SBF-07a`, `SBF-11`, `SBF-11a`, `SBF-15`, `SBF-17`, `SBF-19`, `SBF-20`.
- **Không thuộc nửa này:** `MF-2`, `MF-3`, `MF-5` và các SBF còn lại (Nửa B, `CASE-MATRIX-B.md`). Chỗ chạm Nửa B (thu hồi `SBF-18`, ân hạn điều chuyển) chỉ ghi phần thuộc Request/tiền.
- Các gói đã Owner chốt nhưng **chưa vào `origin/dev`** (no-price-zero, F-1 B, bằng chứng IT có tệp, hóa đơn một chạm, đổi gói) vẫn nằm trong mẫu số theo SPEC; cột dấu vết test ghi
  "gói chưa vào `dev`". Việc đã chốt nhưng chưa có SPEC/code của gói flow phụ Bảo (`QĐ-116q`, `QĐ-49g`, `QĐ-117a`) có ca, ghi "chưa code — SBFREM #…" và nêu ở Câu hỏi Q-5.

## 2. Nguồn đã đọc (lượt này)

| Nguồn | Phiên bản / ref | Đọc |
| --- | --- | --- |
| Sổ QĐ `Docs/Decisions/project-decisions.md` | tới `QĐ-120` (25/11/2026); Docs HEAD `9086745` (03/12) | bảng tra + toàn văn các mã được trích; mục `QĐ-120*` đọc đủ |
| BRD | **4.19 — 23/11/2026**, căn cứ `QĐ-01` → `QĐ-119` | đầu file + grep theo mã (`FR`, thông báo `FR-5.15`); **không** đọc toàn văn |
| Sơ đồ MF (`Docs/Diagrams/main-workflows-activity-diagram/`) | `MF-1` 13.6 (23/11) · `MF-4` 5.6 (22/11) | §1–§9 đủ (`MF-1`), §1–§6 (`MF-4`) |
| Sơ đồ SBF (`Docs/Diagrams/supporting-business-flows/`) | `SBF-03` 4.2 · `03a` 3.4 · `07a` 5.2 · `11` 5.3 · `11a` 4.2 · `15` 2.2 · `17` 2.2 · `19` 3.3 · `20` 4.4 | §3/§4–§5 mỗi file |
| User Stories `Docs/BE-UserStory/epics/EP-05/06/07/12` | bản hiện hành | danh mục US + AC được trích (US-05-13/14/22/23, US-06-01/09/12/16/18/20, US-07-01/04/07) |
| BE `origin/dev` `36f07b712` (03/12 04:17) | `docs/reviews/coordinator-2026-12-02/DECISIONS.md` (`DEC-1202`), `coordinator-2026-12-03/DECISIONS.md` (`DEC-1203`), `coordinator-2026-12-03/SBF-REMAINING.md` (`SBFREM`) | đủ |
| BE `origin/docs/coordinator-2026-12-04` `f82cf1f34` | `coordinator-2026-12-04/DECISIONS.md` (`DEC-1204`), `coordinator-2026-12-03/NEON-PROMPT-no-price-zero.md` (`NP`), `no-tax-zero-2026-12-03/CHANGES.md` | đủ / phần quyết định |
| SPEC gói (BE `origin/dev`) | `plan-switch` **2.1** (`PS`) · `f1-boundary-month` **2.1** (`F1`) · `invoice-one-touch` **2.4** (`INV`) · `it-evidence-file` **2.3** (`EV`) | §1, §3/§4, AC, mã lỗi, ca biên |
| Seed `src/cli/seed/fixture/shared-demo-v5/README.md` (`origin/dev`) | v5/v5b | §2–§11 |
| Catalog lỗi API `Docs/Figma UI-UX/API-Integration/catalog/errors.md` (`CAT`) | theo BE `84282c356` | tra mã lỗi đã công bố cho ca đã có luật nghiệp vụ |

**Chưa đọc trong lượt này** (sơ đồ MF/SBF đã trích QĐ/FR từ các file này; audit Prompt 4+6 nên đối chiếu thêm): toàn văn BRD, `Quy trình và chính sách theo main flow.md`, `mainflows.md`,
`Định nghĩa phạm vi & nghiệp vụ.md` phần V, `giai-thich-flow-ngan-sach.md`, `giai-thich-kho-gia-han-chi-phi-ngan-sach.md`, `Bộ chính sách khởi tạo.md`, `Diagrams/State-diagram/` (thư mục rỗng),
`tool-vendor-2026-12-02/v2/` (gói sau demo — `DEC-1202`).

## 3. Quy ước

**Cột:** `ID` (`<FLOW>-H-nnn` happy, `<FLOW>-E-nnn` exception) · **Flow/bước** (mã bước ở bảng "Bước nghiệp vụ" của flow) · **Loại** `HAPPY`/`EXC` · **Mô tả** · **Kết quả đúng**
(trạng thái, mã lỗi khi nguồn/`CAT` có, thông báo, audit) · **Nguồn** (bắt buộc) · **Ưu tiên** · **Seed v5** · **Dấu vết test**.

**Ưu tiên demo:** `P1` = demo chắc chắn đi qua · `P2` = dễ bị hỏi / ngoại lệ quan trọng · `P3` = hiếm, biên, kỹ thuật.

**Viết tắt nguồn:** `MF1§4.n` = mục của sơ đồ `MF-1` (tương tự `MF4§`, `SBF03§`…) · `PS` / `F1` / `INV` / `EV` = SPEC gói (mục §, `AC-n`, `Q-n` = câu Owner chốt trong SPEC) · `DEC-1202/1203/1204` ·
`SBFREM #n` = `SBF-REMAINING.md` mục n · `NP` = prompt no-price-zero · `CAT` = catalog lỗi API (chỉ dùng để gắn **mã**, không làm căn cứ nghiệp vụ duy nhất trừ ca thuần kỹ thuật) · `R-nn` = làm rõ trong sổ QĐ.

**Seed v5:** `có (Rxx/…)` = README `shared-demo-v5` có bản ghi đi qua ca; `không` = không có; `không rõ` / `không thấy trong README` = README không nói.

**Dấu vết test (ước lượng, không đánh giá đúng sai):** `git grep -l -F <token>` trên `origin/dev` `36f07b712` trong `test/` và `src/**/*.spec.ts`, bỏ `test/support`, `test/fixtures`,
`test/gates`, `test/config`; token là mã lỗi / mã thông báo / audit / mã QĐ trích trong comment test / tên file. `có (file +N)` = file khớp đầu tiên và số file khớp thêm. Ca thuộc gói SPEC
chưa vào `dev` luôn ghi "không thấy — gói chưa vào `dev`". Token chung (mã QĐ) có thể khớp test của luật khác — chỉ dùng để khoanh vùng cho Prompt 4+6.

## 4. Tổng hợp số ca

| Flow | HAPPY | EXC | Tổng | P1 | P2 | P3 | Có dấu vết test | Không thấy | Trong đó gói SPEC chưa vào `dev` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| MF-1 | 50 | 132 | 182 | 29 | 61 | 92 | 132 | 50 | 16 |
| MF-4 | 17 | 40 | 57 | 8 | 17 | 32 | 47 | 10 | 3 |
| SBF-03 | 7 | 20 | 27 | 0 | 9 | 18 | 17 | 10 | 5 |
| SBF-03a | 4 | 11 | 15 | 3 | 5 | 7 | 10 | 5 | 1 |
| SBF-07a | 7 | 13 | 20 | 0 | 5 | 15 | 15 | 5 | 0 |
| SBF-11 | 12 | 26 | 38 | 1 | 8 | 29 | 25 | 13 | 0 |
| SBF-11a | 5 | 7 | 12 | 0 | 1 | 11 | 5 | 7 | 0 |
| SBF-15 | 7 | 15 | 22 | 2 | 7 | 13 | 20 | 2 | 0 |
| SBF-17 | 11 | 26 | 37 | 7 | 11 | 19 | 27 | 10 | 5 |
| SBF-19 | 12 | 30 | 42 | 8 | 12 | 22 | 19 | 23 | 21 |
| SBF-20 | 14 | 21 | 35 | 2 | 9 | 24 | 26 | 9 | 2 |
| **Tổng** | **146** | **341** | **487** | **60** | **145** | **282** | **343** | **144** | **53** |

Mục tiêu đo (Owner 03/12): HAPPY đạt 146/146; EXC đạt ≥ 307/341 (90 %). Khi Q-4/Q-5 làm thay đổi phạm vi, tính lại mẫu số theo bảng trên. *(Bảng đếm lại bằng script sau review độc lập 03/12 — gồm 45 ca `[R]`.)*

## 5. MF-1 — Xin cấp quyền ⟹ duyệt ⟹ cấp (Request and Grant Software Access)

**Bước nghiệp vụ**

| Bước | Actor | Trạng thái | Nội dung |
| --- | --- | --- | --- |
| S1 | Requester (mọi nhân viên trừ Super Admin, Người duyệt chi, chưa xếp phòng) | — ⟹ nháp / `PENDING` / `WAITING_CONTROLLED` / `AWAITING_IT_ASSESSMENT` / `AWAITING_SPEND_DECISION` (một bước) | Gửi Request cá nhân, nhóm, phiếu nhiều mục, nháp, Request tiếp tục; kiểm trùng case B, GH-1/GH-2/GH-4, Thời gian dùng, số tiền tạm tính (MF1§4.1) |
| S2 | SaaS-Sentry | lúc gửi | Định tuyến: bỏ bước nhu cầu (trưởng phòng tự xin, K5 phòng không trưởng phòng), đứng chờ (phòng không trưởng phòng), người xin vừa thành trưởng phòng (MF1§4.2) |
| S3 | Department Head | `PENDING` ⟹ duyệt / từ chối `REJECTED` / trả về `AWAITING_REQUESTER_REVISION` | Xét nhu cầu kèm checklist, xác nhận lần hai, phiếu nhiều mục, Request nhóm (MF1§4.3–4.4) |
| S4 | IT Admin phụ trách phòng | `AWAITING_IT_ASSESSMENT` | Case B ⟹ `SBF-15` (xem mục SBF-15) |
| S5 | Department Head | `AWAITING_SPEND_SUBMISSION` ⟹ lô | Trình lô duyệt chi; hàng đợi trình (MF1§4.8) |
| S6 | SaaS-Sentry | lúc trình lô / lúc gửi (một bước) | Kiểm ngân sách hiệu lực: trong cơ sở / dùng dự phòng / chặn (MF1§4.9–4.10) |
| S7 | Department Head | chờ xác nhận dự phòng ⟹ bước duyệt chi | Xác nhận dùng dự phòng kèm lý do + checklist (MF1§5.1) |
| S8 | Spending Approver | `AWAITING_SPEND_DECISION` ⟹ duyệt / từ chối / trả về | Quyết lẻ, lô, một bước, phiếu; kiểm lại lúc duyệt; Hỏi trưởng phòng (MF1§4.11–4.12) |
| S9 | SaaS-Sentry | duyệt ⟹ `AWAITING_EXECUTION` | Ghi cam kết phần năm nay, lưu số năm sau (MF1§4.13) |
| S10 | IT Admin phụ trách phòng người nhận | `AWAITING_EXECUTION` ⟹ `EXECUTING` | Kéo dài (Request tiếp tục) / gán từ kho / mua thêm / K1 / K4 / K5 ⟹ `SBF-17` (MF1§4.14–4.16) |
| S11 | SaaS-Sentry | `EXECUTING` ⟹ `COMPLETED` | Bắt đầu Thời gian dùng, chốt lại phần năm nay/năm sau, báo (MF1§4.17) |
| SX | nhiều vai | xuyên bước | Rút Request, SLA bước, AI hỗ trợ duyệt, đổi gói (`PS`), người thụ hưởng nghỉ/chuyển |

**Ca kiểm**

| ID | Flow/bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test (`origin/dev`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| MF1-H-001 | S1 gửi | HAPPY | Nhân viên gửi Request cá nhân case A, gói `K2` có trong danh mục | Request `PENDING` ở bước nhu cầu của trưởng phòng phòng mình; Audit `ACCESS_REQUEST.SUBMITTED`; trưởng phòng nhận `STEP_ASSIGNED` | MF1§4.1; QĐ-103b; QĐ-111a | P1 | có (R04, R05) | có (`success-envelope.interceptor.spec.ts` +11) |
| MF1-H-002 | S1 xem trước | HAPPY | Xem trước chi phí trước khi gửi | Số tiền = giá tháng × số tháng × số người, VND chưa thuế; phần năm sau hiện sẵn "Từ 01/01/…: … (dự kiến)"; chuỗi duyệt dự kiến | US-05-01; QĐ-111j; QĐ-111k | P1 | có (mọi R) | không thấy |
| MF1-H-003 | S1 nháp | HAPPY | Lưu nháp rồi gửi nháp | Nháp không đếm GH-2; gửi nháp ⟹ Request đi như gửi thường | QĐ-103c; QĐ-87g | P2 | có (D01, D02, G04) | có (`finance-setup-gate.integration-spec.ts`) |
| MF1-H-004 | S1 nhóm | HAPPY | Trưởng phòng gửi Request nhóm cho ≥ 2 người trong phòng, không gồm mình | Mỗi người một dòng; Request vào lô của trưởng phòng (không phải một bước) | QĐ-103b; QĐ-114ap; MF1§4.7 | P1 | có (G01–G03) | có (`group-need-routing.policy.spec.ts` +18) |
| MF1-H-005 | S1 nhóm | HAPPY | Nhân viên gửi Request nhóm ≤ 10 người cùng phòng, không chứa trưởng phòng | Request tạo; bước nhu cầu xét từng người | QĐ-103u(2); QĐ-82h | P2 | không | có (`group-request-submit.integration-spec.ts`) |
| MF1-H-006 | S1 phiếu | HAPPY | Gửi phiếu 1–6 mục gói trả phí đã có trong danh mục, lý do riêng từng mục | Mỗi mục là một Request; mỗi mục một thông báo; phiếu không có mã hiển thị; trạng thái phiếu suy từ các mục | QĐ-115aa; QĐ-116e; QĐ-120p | P1 | có (T01–T03) | có (`request-ticket-precheck.service.spec.ts` +22) |
| MF1-H-007 | S1 Thời gian dùng | HAPPY | Nhập Thời gian dùng theo kiểu cấp: `K2`/`K5` 1–12 hoặc *Dùng lâu dài*; `K1` tháng 1–9; `K1` năm 12; `K4` không hỏi | Request nhận số tháng đúng kiểu cấp; số tiền tính theo số tháng | QĐ-111i; QĐ-115m; QĐ-116d; QĐ-115q | P1 | có (R23 12 tháng, R25 K1) | có (`term-limit.spec.ts` +20) |
| MF1-H-008 | S1 nhà thầu | HAPPY | Nhà thầu/thực tập: ngày kết thúc suy ra vượt ngày hết hợp đồng | Tự cắt tại ngày hết hợp đồng; cam kết theo thời hạn đã cắt (tháng đã bắt đầu tính một tháng); không từ chối | QĐ-111i; FR-2.8; R-38; R-39 | P3 | không | có (`term-limit.spec.ts` +10) |
| MF1-H-009 | S1 Dùng lâu dài | HAPPY | Request *Dùng lâu dài* trả phí | Năm nay = số tháng còn lại của năm × giá; năm sau = 12 × giá tháng VND lúc duyệt | QĐ-111j; QĐ-114w; QĐ-111ak | P2 | không rõ | có (`pricing.policy.spec.ts` +33) |
| MF1-H-010 | S1 K4 | HAPPY | Xin gói `K4` kiểu gắn `ACCOUNT` | Request không hỏi số tháng, mang giá tham chiếu của gói (không có thì giá một license của lô còn tồn mới nhất) | QĐ-115q; QĐ-116am | P2 | có (R26 Visio) | có (`license-lot-invoice.service.spec.ts` +17) |
| MF1-H-011 | S2 một bước | HAPPY | Trưởng phòng tự gửi Request trả phí cho chính mình | Không bước nhu cầu, không vào lô; kiểm ngân sách ngay khi gửi; mở bước Người duyệt chi quyết gộp nhu cầu + chi | QĐ-103b; QĐ-103o; US-06-17 | P1 | có (R21) | có (`one-step-resubmission.http-spec.ts` +4) |
| MF1-H-012 | S2 định tuyến | HAPPY | IT Admin hoặc Finance xin cho chính mình (phòng có trưởng phòng) | Có bước nhu cầu của trưởng phòng như mọi nhân viên; Người duyệt chi duyệt chi | MF1§4.2; MF1§5.2 (IT tự xin); SoD-4; SoD-5 | P2 | một phần (R07–R09 ITO đứng chờ) | có (`devices-stop-request.integration-spec.ts` +7) |
| MF1-H-013 | S3 nhu cầu | HAPPY | Trưởng phòng duyệt nhu cầu, checklist trả lời đủ, tất cả *Có* | Request sang chặng tiền (hàng đợi trình lô); lưu bộ trả lời + số phiên bản chính sách; Audit `NEED_APPROVED` | QĐ-111ap; FR-8.13; MF1§4.3 | P1 | có (R14–R16) | có (`group-need-decision.service.spec.ts` +8) |
| MF1-H-014 | S3 trả về | HAPPY | Trưởng phòng *Trả về* (*Hỏi người xin*), người xin bổ sung và gửi lại kèm ghi chú trả lời | `AWAITING_REQUESTER_REVISION` ⟹ gửi lại kèm `replyNote` bắt buộc (chữ thuần) ⟹ quay về bước nhu cầu; lưu trước–sau | QĐ-114q; FR-11.2; QĐ-116f | P1 | có (R01–R03; R06 đã gửi lại) | có (`request-resubmission.service.spec.ts` +6) |
| MF1-H-015 | S3 phiếu | HAPPY | Trưởng phòng chọn nhiều mục của phiếu, trả lời một checklist | Một quyết định ghi một bản cho từng mục đã chọn | QĐ-115ab | P2 | có (T01–T03) | có (`request-ticket-precheck.service.spec.ts` +22) |
| MF1-H-016 | S3 nhóm | HAPPY | Trưởng phòng quyết Request nhóm theo từng người | Phần được duyệt đi tiếp; người bị từ chối được báo kèm lý do | QĐ-82h | P2 | có (G03) | có (`group-need-verdict-writer.service.spec.ts` +2) |
| MF1-H-017 | S5 lô | HAPPY | Trưởng phòng trình lô gồm Request đã xong nhu cầu (kể cả Request nhóm của mình) | Lô là vỏ bọc; kiểm ngân sách từng Request; mở bước duyệt chi; không phải duyệt chi | FR-3.21; QĐ-82j; US-06-14 | P1 | có (R14–R16 chờ trình) | có (`notification-target.policy.spec.ts` +2) |
| MF1-H-018 | S6 ngân sách | HAPPY | Kiểm ngân sách: trong số cơ sở | Tạo bước duyệt chi kèm snapshot (ngân sách hiệu lực, thực chi, cam kết, chờ duyệt, chi phí đang chạy, còn lại) | QĐ-97c; QĐ-111ag; QĐ-116af; US-06-12 | P1 | có (R22) | có (`request-events.policy.spec.ts` +4) |
| MF1-H-019 | S7 dự phòng | HAPPY | Vượt số cơ sở, còn trong dự phòng — Request qua lô: trưởng phòng xác nhận dùng dự phòng kèm lý do + checklist tất cả *Có* | Mở bước duyệt chi, cờ *dùng dự phòng* kèm lý do hiện cho Người duyệt chi | QĐ-97c; QĐ-100u; QĐ-111be; US-06-16 | P1 | có (R17, R18) | có (`request-events.policy.spec.ts` +2) |
| MF1-H-020 | S7 dự phòng | HAPPY | Vượt số cơ sở — Request một bước | Không ai xác nhận hộ; Người duyệt chi thấy cờ dự phòng và tự quyết | QĐ-103o; QĐ-103b | P2 | không rõ | không thấy |
| MF1-H-021 | S8 duyệt chi | HAPPY | Người duyệt chi duyệt lẻ, checklist tất cả *Có* | `SPEND_APPROVED`; bản ghi phê duyệt điện tử + snapshot + bộ trả lời + phiên bản chính sách | QĐ-53a; QĐ-111ap; US-06-01 | P1 | có (R22, R23 chờ quyết) | có (`group-spend-report.service.spec.ts` +9) |
| MF1-H-022 | S8 duyệt lô | HAPPY | Duyệt cả lô với một checklist | Cùng bộ trả lời và cùng quyết định ghi vào từng Request của lô | QĐ-114b; FR-3.21 | P1 | một phần (lô chờ trình) | có (`next-year-budget-except.service.spec.ts` +21) |
| MF1-H-023 | S8 một bước | HAPPY | Người duyệt chi quyết Request một bước của trưởng phòng | Một quyết định gộp nhu cầu + chi (kể cả dùng dự phòng) | QĐ-103b; US-06-17 | P1 | có (R21) | có (`one-step-resubmission.http-spec.ts` +4) |
| MF1-H-024 | S8 phiếu | HAPPY | Người duyệt chi chọn nhiều mục Request một bước cùng phiếu, một checklist | Mỗi mục ghi một bản quyết định | QĐ-116e | P3 | không | không thấy |
| MF1-H-025 | S8 qua năm | HAPPY | Duyệt Request có Thời gian dùng qua năm | Màn duyệt hiện số năm sau "Từ 01/01/…"; ngân sách năm sau đã duyệt mà phần năm sau vượt *còn lại năm sau* ⟹ cảnh báo mềm, vẫn duyệt được | QĐ-111k; QĐ-111al | P2 | không rõ | có (`next-year-budget.policy.spec.ts` +4) |
| MF1-H-026 | S8 thông tin mua | HAPPY | Lần mua gói năm đầu / Request `K2` thuê bao cam kết 12 tháng lúc kho hết | Hiện *tiền phải trả nhà cung cấp cả năm*; dòng ước tính *Nhà cung cấp thu tới dd/mm: khoảng … đ*; không đổi số tiền Request/cam kết/kiểm ngân sách | QĐ-104d(1); QĐ-116ay; QĐ-115e | P3 | không | không thấy |
| MF1-H-027 | S9 cam kết | HAPPY | Duyệt chi xong | Tạo khoản cam kết theo giá gốc, trừ ngay phần năm nay vào ngân sách phòng người thụ hưởng; lưu số năm sau; không có Finance ghi nhận sau duyệt | QĐ-82m; QĐ-111k; US-06-04 | P1 | có (R24–R30) | có (`spend-commitments.integration-spec.ts` +1) |
| MF1-H-028 | S9 nhóm | HAPPY | Request nhóm được duyệt một phần | Một khoản cam kết cho tổng phần được duyệt | MF1§4.13 | P2 | có (G01) | có (`group-need-routing.policy.spec.ts` +18) |
| MF1-H-029 | S9 ngưỡng | HAPPY | Sau ghi cam kết, phần đã dùng chạm 80 % / 100 % số cơ sở | Báo trưởng phòng và Finance; chỉ cảnh báo | QĐ-111af | P2 | không rõ | có (`budget-threshold-alert.integration-spec.ts`) |
| MF1-H-030 | S10 tiếp tục | HAPPY | Request tiếp tục được duyệt | IT kéo dài đúng quyền, đúng gói, ngày kết thúc mới nối tiếp ngày hết hiện tại; không cấp seat mới; bằng chứng có tệp | QĐ-111l; FR-3.22(6); EV §3.2 P2 | P2 | không thấy trong README | có (`request-status-rules-related.policy.spec.ts` +2) |
| MF1-H-031 | S10 kho | HAPPY | Kho còn seat *Trống* cùng gói (kể cả seat từng của phòng khác) | IT phụ trách phòng người xin gán từ kho; chi phí seat cho phòng người nhận từ ngày cấp; *tránh được* ghi một lần (chỉ báo cáo) | QĐ-103f(2); QĐ-111a; QĐ-103k; QĐ-103t(3) | P1 | có (R24) | có (`shared-pool-avoided-cost.repo.spec.ts` +6) |
| MF1-H-032 | S10 mua | HAPPY | Kho hết khi cấp | IT mua 1 khi cấp hoặc *Mua thêm seat* n ≤ số chờ − số Trống; không duyệt chi lại, không cam kết mới; báo IT phụ trách thuê bao; hóa đơn `SBF-19` song song | QĐ-115h; QĐ-116aw; QĐ-110v | P1 | có (R27 Zoom hết ghế) | có (`seat-purchase.service.spec.ts` +3) |
| MF1-H-033 | S10 K1 | HAPPY | Cấp `K1` gói cá nhân trên email công ty của người dùng | Checklist `K1` đủ + bằng chứng có tệp ⟹ hoàn tất | QĐ-111az; QĐ-115m; EV §3.2 P3 | P1 | có (R25) | có (`provisioning-k1-checklist-grant.policy.spec.ts` +5) |
| MF1-H-034 | S10 K4 | HAPPY | Cấp `K4` `ACCOUNT` từ lô còn license | Gán một license của lô; cấp xong giải phóng toàn bộ cam kết | QĐ-115n; QĐ-106d; MF1§5.2 | P2 | có (R26) | có (`license-lot-invoice.service.spec.ts` +17) |
| MF1-H-035 | S11 hoàn tất | HAPPY | Tác vụ cấp hoàn tất | Thời gian dùng bắt đầu từ ngày cấp xong; chốt lại phần năm nay/năm sau theo ngày cấp thật (Request có số tháng: tổng không đổi); báo người xin + trưởng phòng; KPI-2 dừng | QĐ-103f(3); QĐ-116ah; QĐ-117h; QĐ-82k | P1 | có (R31–R39) | có (`request-events.policy.spec.ts` +8) |
| MF1-H-036 | SX rút | HAPPY | Người xin rút Request chưa có quyết định nào | `WITHDRAWN`, không cam kết; báo người liên quan | QĐ-113d; QĐ-116b | P1 | có (R42, R43) | có (`commitment-release-residual.service.spec.ts` +15) |
| MF1-H-037 | SX rút | HAPPY | Trưởng phòng rút Request ở hàng đợi trình / bị trả về / chờ dự phòng / bị chặn, kèm lý do | `WITHDRAWN`; người xin được báo | QĐ-116b; FR-3.20; FR-3.21 | P2 | có (R14–R20 rút được) | có (`access-request-withdrawal.integration-spec.ts` +1) |
| MF1-H-038 | SX rút phiếu | HAPPY | Rút cả phiếu hoặc từng mục trước quyết định đầu tiên của mục | Mục rút thành `WITHDRAWN`, mục khác không đổi | QĐ-115ac; QĐ-116b | P3 | có (T01–T03) | có (`request-ticket-precheck.service.spec.ts` +22) |
| MF1-H-039 | SX SLA | HAPPY | Bước nhu cầu / IT đánh giá / duyệt chi quá 2 ngày làm việc | Chỉ nhắc, không đổi người, không tự duyệt; bước nhu cầu: nhắc trưởng phòng **và người yêu cầu**; bước duyệt chi (kể cả một bước): chỉ Người duyệt chi được nhắc, Super Admin nhận cảnh báo nghẽn (`MF1-E-129`) — *[R] sửa người nhận theo US-05-09* | FR-3.8; US-05-09 AC-1; US-05-09 AC-4; US-05-09 AC-12; QT `1.2`/`1.7` (Hạn) | P2 | không rõ | có (`inbox.policy.spec.ts` +4) |
| MF1-H-040 | SX SLA | HAPPY | Request chờ ở hàng đợi trình quá 2 ngày làm việc | Nhắc trưởng phòng | MF1§4.8 | P3 | không rõ | có (`notification-text.absent.spec.ts` +4) |
| MF1-H-041 | SX AI | HAPPY | Trưởng phòng / Người duyệt chi mở hàng đợi có phân tích AI | Mức *Chưa thấy điểm vướng / Cân nhắc / Cần hỏi thêm*, *x/y câu chính sách hệ thống kiểm đạt* (chỉ câu đối chiếu); người tự quyết | QĐ-115ae; QĐ-115af; QĐ-117d; QĐ-114u | P1 | có (ASK_MORE 5, CONSIDER 1, NO_ISSUE_FOUND 2) | có (`ai-analysis.steps.spec.ts` +8) |
| MF1-H-042 | SX đổi gói | HAPPY | Người giữ `chatgpt-plus` gửi `chatgpt-team` khai `switchFromAssignmentId` | 201; `planSwitch.fromPlan`, `fromPaidThroughOn`; GH-2 tăng 1 | PS §3.2; PS AC-2; Q-7 | P2 | sau gói (R49 theo PS AC-15) | không thấy — gói chưa vào `dev` |
| MF1-H-043 | SX đổi gói | HAPPY | Request đổi gói được duyệt và cấp xong | Đúng một tác vụ thu hồi nguồn `PLAN_SWITCH` trên quyền cũ, `due_on` = ngày cấp + 2 ngày làm việc; IT phụ trách + người giữ được báo; Audit `REVOKE_AFTER_GRANT` | PS §3.3; PS AC-6; Q-3 | P2 | sau gói (R55) | không thấy — gói chưa vào `dev` |
| MF1-H-044 | SX điều chuyển | HAPPY | Người chuyển phòng xin lại đúng nguồn quyền trong ân hạn 5 ngày làm việc | Trưởng phòng mới duyệt, ngân sách phòng mới; giữ nguyên seat/gói/khóa, không mua lại, quyền cũ kết thúc lúc ghi quyền mới, không tác vụ thu hồi; miễn GH-1 (đang có) và GH-2 | QĐ-110q; QĐ-116l; QĐ-114ab | P1 | có (ITO1 Slack, demo D0) | có (`inbox-mf23.policy.spec.ts` +19) |
| MF1-H-045 | S11 qua năm | HAPPY | Request đã duyệt chưa cấp xong tới 31/12 | Không hết hiệu lực; 01/01 thành cam kết năm mới như chi phí đang chạy; cấp tiếp như thường | QĐ-104a | P3 | không | có (`term-limit.spec.ts` +9) |
| MF1-H-046 | S10 K5 | HAPPY | Phần mềm nội bộ `K5`, phòng có trưởng phòng | Trưởng phòng duyệt nhu cầu rồi IT cấp tay kèm bằng chứng; không kiểm ngân sách, không Người duyệt chi, không cam kết | QĐ-50a; QĐ-103p; US-05-20 | P3 | không (seed bỏ P14 K5) | có (`access-request.policy.spec.ts` +33) |
| MF1-H-047 | S2 K5 cấp thẳng | HAPPY | `K5` do trưởng phòng tự xin, hoặc phòng chưa có trưởng phòng | IT cấp thẳng; cờ audit *không có người duyệt nhu cầu* hiện cho Super Admin | QĐ-103p; QĐ-111bc; US-05-24 | P3 | không | có (`request-status-rules-budget-check.policy.spec.ts` +8) |
| MF1-H-049 | SX rút nhóm | HAPPY | [R] Người gửi Request nhóm rút từng người (dòng) trước quyết định đầu tiên của dòng đó | Dòng đó `WITHDRAWN`; các dòng khác không đổi, đi tiếp | QĐ-113d; QĐ-118c(2); QT `1.1` (Hạn) | P3 | có (G01–G03) | có (`group-withdrawal.policy.spec.ts`) |
| MF1-H-050 | S8 lô | HAPPY | [R] Người duyệt chi chọn nhiều mục của lô, *Từ chối* hàng loạt với một lý do chung | Lý do lưu cho từng Request; từng Request `REJECTED`, không cam kết; người xin được báo | US-06-01 AC-20; FR-3.21 | P3 | không | không thấy |
| MF1-H-051 | S1 danh sách phòng | HAPPY | [R] Xin gói có trong danh mục nhưng ngoài danh sách phần mềm của phòng | Case A bình thường; danh sách phòng chỉ hướng dẫn — không chặn, không đổi nhánh, không cờ *ngoài danh sách* | US-05-02 AC-22; QĐ-111c; QĐ-110s | P3 | không rõ | có (`department-software.policy.spec.ts` +2) |
| MF1-E-001 | S1 vai | EXC | Super Admin gửi Request | 403 `ACCESS_REQUEST.SUPER_ADMIN_CANNOT_REQUEST`; không ghi gì | QĐ-103b; CAT | P2 | có (NV-SA) | có (`request-drafts.http-spec.ts` +6) |
| MF1-E-002 | S1 vai | EXC | Nhân viên chưa xếp phòng gửi Request | Chặn ngay: 409 `ACCESS_REQUEST.NO_DEPARTMENT` (route kiểm bên Request: 422 `REQUEST_PARTY.INELIGIBLE`); thông báo bảo liên hệ Super Admin để được xếp phòng; không gì được ghi — *[R] bỏ vế "báo Super Admin" (không có nguồn)* | QĐ-103b; QĐ-93g; US-05-02 AC-14; CAT | P3 | không | có (`request-tickets.http-spec.ts`) |
| MF1-E-003 | S1 vai | EXC | Nhân viên chỉ có lần xếp phòng trong tương lai gửi Request | Từ chối `EMPLOYEE.NOT_STARTED`; không thông báo chờ | QĐ-120j | P3 | không | có (`device-attributes.service.spec.ts` +18) |
| MF1-E-004 | S1 cấu hình | EXC | Phòng chưa có Cost Center hiện hành, gửi Request trả phí | Chỉ lưu nháp; gửi/preview/trình ⟹ 409 `FINANCE.SETUP_INCOMPLETE` (`details.departmentId`); không định tuyến, không kiểm ngân sách, không `KPI-2`; Request nội bộ miễn phí không bị chặn — *[R] thêm mã + vế nội bộ* | QĐ-87g; US-05-02 AC-12; CAT | P2 | không | có (`access-request.policy.spec.ts` +5) |
| MF1-E-005 | S1 case B | EXC | Case B có tên chuẩn hóa / tên miền trang chủ trùng mục đã có (vd. "Chat GPT" + chatgpt.com) | Từ chối `ACCESS_REQUEST.SOFTWARE_IN_CATALOG` kèm mục đã có; Request không tạo | QĐ-111b; US-05-06 | P2 | không | có (`proposal-case-b.http-spec.ts` +1) |
| MF1-E-006 | S1 GH-1 | EXC | Người thụ hưởng đã có quyền cùng gói | 409 `ACCESS_REQUEST.ALREADY_HOLDS_ACCESS`; Request không tạo | QĐ-103c; US-05-22 | P2 | có (người giữ ghế nền) | có (`renewal-request.integration-spec.ts` +4) |
| MF1-E-007 | S1 GH-1 | EXC | Người thụ hưởng đã có Request mở cùng gói | 409 `ACCESS_REQUEST.OPEN_REQUEST_EXISTS` | QĐ-103c; US-05-22 | P2 | có | có (`transfer-grace-rerequest.integration-spec.ts` +2) |
| MF1-E-008 | S1 GH-2 | EXC | Request cấp mới thứ 11 trong tuần lịch (kể cả Request đã rút/bị từ chối) | 422 `ACCESS_REQUEST.OPEN_LIMIT_REACHED` | QĐ-111h; QĐ-103c | P2 | không (seed ≤ 7/tuần) | có (`group-request.policy.spec.ts` +9) |
| MF1-E-009 | S1 GH-2 biên | EXC | Đã đủ 10 Request cấp mới trong tuần, gửi nháp / Request tiếp tục | Nháp và Request tiếp tục không bị đếm, vẫn gửi được | QĐ-103c; QĐ-111l | P3 | không | có (`parameter-definitions.policy.spec.ts` +5) |
| MF1-E-010 | S1 GH ân hạn | EXC | Trong ân hạn điều chuyển, xin lại gói đang giữ khi đã có Request trùng gói đang mở | Vẫn bị GH-1 chặn (`OPEN_REQUEST_EXISTS`) | QĐ-114ab; QĐ-110q | P3 | không | không thấy |
| MF1-E-011 | S1 nhóm | EXC | Trưởng phòng gửi nhóm < 2 người hoặc có chính mình | 422 `GROUP_REQUEST.TOO_FEW_LINES` / từ chối dòng chính mình | QĐ-103b; CAT | P3 | không | có (`mf1-group-request.flow-spec.ts` +2) |
| MF1-E-012 | S1 nhóm | EXC | Nhân viên gửi nhóm > 10 người, hoặc có trưởng phòng; trưởng phòng gửi > 100 người | 422 `GROUP_REQUEST.TOO_MANY_LINES` / dòng vi phạm | QĐ-103u(2); QĐ-114ap | P3 | không | có (`group-request-submit.integration-spec.ts`) |
| MF1-E-013 | S1 nhóm | EXC | Request nhóm có dòng vi phạm GH-1/GH-2 | Trả danh sách dòng vi phạm; không gửi một phần | QĐ-106g | P2 | không | có (`mf1-group-request.flow-spec.ts` +7) |
| MF1-E-014 | S1 nhóm | EXC | Một người được nêu hai lần trong nhóm | 422 `GROUP_REQUEST.DUPLICATE_LINE` | CAT | P3 | không | có (`group-request-submit.integration-spec.ts`) |
| MF1-E-015 | S1 phiếu | EXC | Phiếu 7 mục | 422 `REQUEST_TICKET.TOO_MANY_ITEMS`; không gì được ghi | QĐ-116e; QĐ-120p | P3 | không | có (`http-exception.filter.spec.ts` +5) |
| MF1-E-016 | S1 phiếu | EXC | Phiếu có một mục vi phạm (GH-1 so cả mục của phiếu, GH-2 đếm theo mục) | 422 `REQUEST_TICKET.ITEMS_REFUSED`, lỗi từng mục; không mục nào được gửi | QĐ-115ac; QĐ-116az | P2 | không | có (`request-ticket.http-errors.spec.ts` +2) |
| MF1-E-017 | S1 phiếu | EXC | Phiếu chứa case B / Request tiếp tục / Request nhóm / `K5` | Không cho vào phiếu | QĐ-115ad | P3 | không | không thấy |
| MF1-E-018 | S1 phiếu tiền | EXC | Phiếu của trưởng phòng có một mục bị chặn ngân sách khi gửi | Chỉ mục đó về *chờ người xin sửa*; mục khác đi tiếp; các mục kiểm ngân sách theo thứ tự trong phiếu | QĐ-116e; QĐ-116az | P2 | không | không thấy |
| MF1-E-019 | S1 Thời gian dùng | EXC | Số tháng ngoài khoảng (`K1` tháng 10, `K2` 13) | 422 `ACCESS_REQUEST.TERM_MONTHS_OUT_OF_RANGE` | QĐ-111i; QĐ-115m | P3 | không | có (`term-limit.spec.ts` +20) |
| MF1-E-020 | S1 Thời gian dùng | EXC | `K1` năm nhập khác 12 tháng | 422 `ACCESS_REQUEST.K1_ANNUAL_TERM_FIXED` | QĐ-116d | P3 | không | có (`term-limit.spec.ts` +8) |
| MF1-E-021 | S1 Thời gian dùng | EXC | Nhà thầu có hợp đồng còn < 12 tháng xin `K1` năm | 422 `ACCESS_REQUEST.K1_ANNUAL_CONTRACT_TOO_SHORT`; gợi ý `K1` tháng | QĐ-116al | P3 | không | có (`term-limit.spec.ts` +7) |
| MF1-E-022 | S1 Thời gian dùng | EXC | Gói `K4` gửi kèm số tháng / `K1` chọn *Dùng lâu dài* / `K2` thiếu số tháng | 422 `TERM_NOT_ASKED` / `TERM_LONG_TERM_NOT_ALLOWED` / `TERM_REQUIRED` | QĐ-115q; QĐ-115m; QĐ-111i | P3 | không | có (`term-limit.spec.ts` +8) |
| MF1-E-023 | S1 Thời gian dùng | EXC | Hợp đồng nhà thầu đã hết trước ngày bắt đầu | 422 `ACCESS_REQUEST.TERM_CONTRACT_ENDED` | FR-2.8; CAT | P3 | không | có (`term-limit.spec.ts` +10) |
| MF1-E-024 | S1 gói máy | EXC | Xin gói `K4` `DEVICE_KEY` / `DEVICE_BUNDLED` | 422 `ACCESS_REQUEST.PLAN_BOUND_TO_DEVICE`; IT kích hoạt theo máy, không qua Request | QĐ-115q; QĐ-115r | P3 | không (R36 không dựng được) | có (`provisioning-task-frame.service.spec.ts` +6) |
| MF1-E-025 | S1 danh mục | EXC | Xin gói của ứng dụng đã ngừng dùng | 409 `ACCESS_REQUEST.APPLICATION_RETIRED` | CAT | P3 | có (Skype retired) | có (`proposal-case-b.http-spec.ts` +3) |
| MF1-E-026 | S1 tiền | EXC | Request chưa có giá (`pricing MISSING`) hoặc phần mềm nội bộ (`NOT_APPLICABLE`) ở preview / đánh giá / màn duyệt chi | Khối `costEstimate`/`cost` luôn có mặt, mọi số = 0, `basis` = `NO_PRICE` / `NOT_APPLICABLE`; FE không hiện "0 ₫" như giá; kiểm ngân sách, cam kết không đổi | DEC-1203 (NO_PRICE); NP §Việc 1–3 | P2 | không rõ | không thấy — gói chưa vào `dev` |
| MF1-E-027 | S1 thuế | EXC | Nhà cung cấp chưa có hồ sơ thuế | Ước tính thuế 0, `basis/label` = `NO_PROFILE`; kiểm ngân sách theo giá chưa thuế | no-tax-zero CHANGES (PR #132); QĐ-97d | P2 | có (seed v5 không thuế) | có (`subscription-view-lines.service.spec.ts` +9) |
| MF1-E-028 | S2 không trưởng phòng | EXC | Phòng chưa có trưởng phòng, Request trả phí | Đứng chờ ở bước nhu cầu (`WAITING_CONTROLLED`), không thành một bước; Super Admin được báo | QĐ-110i; QĐ-104f | P1 | có (R07–R09 ITO) | có (`notification-text.absent.spec.ts` +2) |
| MF1-E-029 | S2 không trưởng phòng | EXC | Phòng chưa có trưởng phòng, Request case B | Đứng chờ ở bước nhu cầu như Request trả phí; không đưa IT đánh giá trước | QĐ-114g (R-43) | P3 | không | không thấy |
| MF1-E-030 | S2 gán trưởng phòng | EXC | Super Admin gán trưởng phòng cho phòng đang có Request đứng chờ | Bước chuyển sang trưởng phòng mới; Audit `STEP_ASSIGNED_FROM_WAIT` | QĐ-110i | P2 | có thể demo (ITO) | có (`audit.repo.spec.ts` +7) |
| MF1-E-031 | S2 vừa thành trưởng phòng | EXC | Người xin được gán làm trưởng phòng khi có Request trả phí còn mở | Mọi Request trả phí còn mở của họ thành một bước: kiểm ngân sách lại, mở bước Người duyệt chi, cờ audit; kiểm lại *bị chặn* ⟹ về người xin; dòng trong Request nhóm không tách | QĐ-114r; QĐ-116c; QĐ-118c | P3 | không | có (`request-status-rules-people.policy.spec.ts` +3) |
| MF1-E-032 | S2 kế nhiệm | EXC | Trưởng phòng nghỉ/chuyển khi bước nhu cầu, hàng đợi trình, chờ dự phòng đang mở | Việc chuyển sang kế nhiệm ở ngày kế nhiệm có hiệu lực; hạn không đặt lại | QĐ-110h | P3 | không | có (`request-status-rules-people.policy.spec.ts` +3) |
| MF1-E-033 | S3 checklist | EXC | Checklist nhu cầu có mục *Không* | Khóa *Duyệt*; chỉ *Từ chối* / *Trả về*; lý do tự điền từ mục *Không* | QĐ-111ap; FR-8.13 | P1 | có (POL-MF1) | có (`system-guards.policy.spec.ts` +15) |
| MF1-E-034 | S3 checklist | EXC | Trả lời chưa đủ mọi câu checklist | Không lưu quyết định | QĐ-111ap | P3 | không | có (`system-guards.policy.spec.ts` +15) |
| MF1-E-035 | S3 xác nhận lần hai | EXC | Trả lời *Có* cho câu có luật dữ liệu mà hệ thống kiểm *Không đạt* | Lần đầu không lưu, trả cặp (Request, câu) kèm căn cứ; gửi lại kèm xác nhận ⟹ lưu, Audit `CROSS_CHECK_OVERRIDDEN` từng Request | QĐ-115aj; QĐ-116a | P1 | có (5 audit) | có (`group-need-verdict-writer.service.spec.ts` +9) |
| MF1-E-036 | S3 IDOR | EXC | Trưởng phòng phòng khác (hoặc người không giữ bước) quyết bước nhu cầu | 403 `ACCESS_REQUEST.NOT_THE_ASSIGNEE` | QĐ-103b; CAT | P2 | có (ENGH vs DES) | có (`access-request-need-decision.integration-spec.ts` +2) |
| MF1-E-037 | S3 race | EXC | Quyết bước nhu cầu đã được quyết (hai tab) | 409 `ACCESS_REQUEST.STEP_NOT_PENDING` | CAT | P3 | không | có (`access-request-need-decision.integration-spec.ts` +2) |
| MF1-E-038 | S3 gửi lại | EXC | Gửi lại sau *Trả về* không kèm ghi chú trả lời | 422 `ACCESS_REQUEST.REPLY_NOTE_REQUIRED` | QĐ-114q | P2 | có (R01–R03) | có (`access-requests.controller.spec.ts` +9) |
| MF1-E-039 | S3 gửi lại | EXC | Gửi lại Request không ở trạng thái chờ bổ sung | 409 `ACCESS_REQUEST.NOT_AWAITING_REVISION` | CAT | P3 | không | có (`one-step-resubmission.http-spec.ts` +1) |
| MF1-E-040 | S3 phiếu trả về | EXC | Phiếu bị trả về nhiều mục một lần | Mỗi mục một ghi chú trả lời riêng | QĐ-116az | P3 | không | không thấy |
| MF1-E-041 | S3 từ chối | EXC | Trưởng phòng từ chối nhu cầu | `REJECTED`; người xin nhận lý do; không cam kết | QĐ-111ap; MF1§5.1 | P1 | có (R40) | có (`group-need-decision.service.spec.ts` +1) |
| MF1-E-042 | S3 nhóm | EXC | Duyệt dòng nhóm của người vừa được cấp quyền cùng gói | 409 `GROUP_REQUEST.LINE_HOLDS_ACCESS`; dòng khác không bị đụng | CAT (AC-15) | P3 | không | có (`group-request-need-decision.integration-spec.ts`) |
| MF1-E-043 | S5 vai | EXC | Người không phải trưởng phòng hôm nay trình lô / xác nhận dự phòng | 403 `SPEND.NOT_HEAD` | QĐ-103b; CAT | P2 | không | có (`spend-batches.integration-spec.ts` +1) |
| MF1-E-044 | S5 lô | EXC | Thân lô kèm xác nhận dự phòng cho Request không thuộc lô | 422 `SPEND_BATCH.CONFIRMATION_NOT_IN_BATCH` | CAT | P3 | không | có (`reserve-confirmation.http-spec.ts` +2) |
| MF1-E-045 | S6 chặn | EXC | Vượt cả dự phòng | Kết quả *bị chặn*; không override; trưởng phòng sửa (hồ sơ bổ sung) rồi trình lại hoặc rút | QĐ-97c; US-06-12 AC-4; US-06-12 AC-13 | P1 | có (R19, R20) | có (`request-status-rules-budget-check.policy.spec.ts` +3) |
| MF1-E-046 | S6 chặn | EXC | Phòng chưa có ngân sách hiệu lực của năm (Cost Center chỉ có điều chỉnh *Chuyển* đã duyệt vẫn là có) | *Bị chặn* | QĐ-97c; QĐ-111ag; R-33 | P2 | không | có (`access-request.policy.spec.ts` +18) |
| MF1-E-047 | S6 chặn | EXC | Báo giá hết hiệu lực; hoặc nhiều lý do chặn cùng áp | *Bị chặn*, ghi đủ mọi lý do | US-06-12 AC-8; US-06-12 AC-9; QĐ-82d(3) | P3 | không | có (`access-request.policy.spec.ts` +11) |
| MF1-E-048 | S6 tiền | EXC | Phòng có seat đang gán không có Request (seat nền) | *Còn lại* trừ chi phí đang chạy = giá tháng × số tháng còn lại; seat tính tới min(`valid_until` − 1, `expected_end_date`) | QĐ-116af; DEC-1202 (R4/N1) | P2 | có (ghế nền lùi 130 ngày) | không thấy |
| MF1-E-049 | S6 năm sau | EXC | Phần năm sau vượt ngân sách năm sau | Không chặn (chỉ kiểm phần năm nay) | QĐ-109b; QĐ-111k | P2 | không rõ | có (`pricing.policy.spec.ts` +5) |
| MF1-E-050 | S6 tháng 12 | EXC | Trình lô tháng 12, Thời gian dùng qua năm | Năm tài chính và số tháng theo tháng trình; chỉ phần năm nay đem kiểm/trừ | QĐ-109e; QĐ-111k | P2 | không | có (`request-amount-term.integration-spec.ts` +3) |
| MF1-E-051 | S6 F-1 | EXC | Request tiếp tục `K2` từ 31/12 (quyền cũ đã tính tháng 12) | Năm nay = 0, Audit `NO_CURRENT_YEAR_COMMITMENT`, vẫn qua Người duyệt chi; không ghi số *tránh được* | F1 §6.2; QĐ-109b; DEC-1202 (D-38) | P3 | không | có (`commitment-flags.integration-spec.ts` +2) |
| MF1-E-052 | S6 đèn | EXC | Phòng đang đèn *Vàng/Đỏ* hoặc ≥ 80 % | Chỉ cảnh báo mềm, không đổi kết quả kiểm | QĐ-111af | P3 | không | có (`budget-review.policy.spec.ts` +2) |
| MF1-E-053 | S7 checklist | EXC | Checklist xác nhận dự phòng có mục *Không* | Khóa xác nhận; Request nằm lại hàng trưởng phòng để sửa/rút; bước này không có *Từ chối/Trả về* | QĐ-111be; QĐ-97f | P2 | có (R17, R18) | có (`spend-batch-checklist.integration-spec.ts`) |
| MF1-E-054 | S7 lý do | EXC | Xác nhận dự phòng không có lý do | Không xác nhận được | QĐ-100u; QĐ-97f | P3 | không | không thấy |
| MF1-E-055 | S7 SoD | EXC | Trưởng phòng xác nhận dự phòng cho Request mà mình là người thụ hưởng | 403 `SPEND.RESERVE_CONFIRMER_IS_BENEFICIARY` | QĐ-103b; CAT | P3 | không | có (`reserve-confirmation.http-spec.ts` +1) |
| MF1-E-056 | S7 race | EXC | Xác nhận dự phòng cho Request không còn chờ xác nhận | 409 `SPEND.RESERVE_NOT_PENDING` | CAT | P3 | không | có (`reserve-confirmation.http-spec.ts` +3) |
| MF1-E-057 | S7 bổ sung | EXC | Trưởng phòng lập hồ sơ bổ sung (bỏ người / giảm tháng) thay vì dùng dự phòng | Số tiền tính lại; xác nhận cũ hết hiệu lực; kiểm ngân sách chạy lại | US-06-16 AC-3; QĐ-97f | P3 | không | không thấy |
| MF1-E-058 | S8 checklist | EXC | Checklist duyệt chi lẻ có mục *Không* | Chỉ *Từ chối* / *Trả về* | QĐ-111ap | P2 | không | có (`system-guards.policy.spec.ts` +15) |
| MF1-E-059 | S8 lô | EXC | Checklist duyệt lô có mục *Không* | Chỉ khóa *Duyệt*: *Trả về* cả lô hoặc *Từ chối* từng Request kèm lý do | QĐ-114b; QĐ-111aq | P2 | không | không thấy |
| MF1-E-060 | S8 kiểm lại | EXC | Lúc duyệt, Request qua lô nay *bị chặn* hoặc *dùng dự phòng* chưa xác nhận | Không lưu duyệt; bước đóng không quyết định; Request về trưởng phòng — 409 `SPEND.RECHECKED_RETURNED_TO_HEAD` | QĐ-97g | P2 | không | có (`spend-item-outcome.policy.spec.ts` +10) |
| MF1-E-061 | S8 kiểm lại | EXC | Lúc duyệt, Request một bước nay *bị chặn* | Không lưu; về người xin sửa/gửi lại — 409 `SPEND.RECHECKED_RETURNED_TO_REQUESTER` | QĐ-103u(8) | P3 | không | có (`request-ticket.dto.spec.ts` +4) |
| MF1-E-062 | S8 tháng duyệt | EXC | Duyệt ở tháng khác tháng trình (kể cả qua năm) | Số tiền và năm tính lại theo tháng duyệt | QĐ-97g; QĐ-106a | P3 | không | có (`fx-prices-to-vnd-migration.integration-spec.ts` +2) |
| MF1-E-063 | S8 SoD | EXC | Người duyệt chi là người gửi hoặc người thụ hưởng | 403 `SPEND.OWN_REQUEST` — *[R] chỉ còn là chốt chặn phòng thủ: Người duyệt chi không gửi/nhận được Request (`MF1-E-111`), nên ca này chỉ xảy ra khi vai được gán sau lúc gửi* | QĐ-93b; SoD-7; QĐ-104g | P3 | không | có (`group-request-spend.integration-spec.ts` +2) |
| MF1-E-064 | S8 thiếu người | EXC | Chưa có Người duyệt chi dùng được | Bước duyệt chi chờ có kiểm soát; Super Admin được báo | FR-3.12; US-05-11; QĐ-93d | P3 | không | có (`budget-notifier.service.spec.ts` +8) |
| MF1-E-065 | S8 hỏi | EXC | Người duyệt chi bấm *Hỏi trưởng phòng* | Mở *Trả về* có câu hỏi điền sẵn; Request về hàng đợi trình; trưởng phòng trình lại kèm ghi chú trả lời; Request một bước ⟹ hỏi thẳng người xin; vẫn phải trả lời đủ checklist | QĐ-116f | P2 | không | có (`spend-effects.service.spec.ts` +5) |
| MF1-E-066 | S8 trả về | EXC | Người duyệt chi *Trả về* | Request về hàng đợi trình; trưởng phòng rút kèm lý do hoặc sửa rồi trình lô mới (kiểm ngân sách chạy lại); không cam kết | QĐ-111aq; QĐ-116b; QĐ-103u | P2 | không | có (`spend-effects.service.spec.ts` +5) |
| MF1-E-067 | S8 từ chối | EXC | Người duyệt chi *Từ chối* | `REJECTED`; không cam kết; nếu là Request tiếp tục ⟹ quyền cũ thu hồi khi tới ngày hết (`SBF-03`) | MF1§5.1; QĐ-62h | P1 | có (R41) | có (`spend-decision.policy.spec.ts` +2) |
| MF1-E-068 | S8 lỗi tạm thời | EXC | Duyệt lô gặp lỗi tạm thời giữa chừng | Trả kết quả từng mục; mục lỗi thử lại được; thao tác idempotent | QĐ-115ar; US-06-01 AC-34 | P3 | không | không thấy |
| MF1-E-069 | S8 race | EXC | Quyết bước duyệt chi đã quyết | 409 `SPEND.STEP_NOT_PENDING` | CAT | P3 | không | không thấy |
| MF1-E-070 | S8 chưa kiểm | EXC | Quyết Request chưa kiểm ngân sách (không phải một bước) | 409 `SPEND.NOT_CHECKABLE` | CAT | P3 | không | không thấy |
| MF1-E-071 | S9 chốt lại | EXC | Tác vụ cấp hoàn tất ở tháng khác tháng duyệt / *Dùng lâu dài* | Phần năm nay/năm sau chốt lại theo ngày cấp thật, không duyệt lại; *Dùng lâu dài*: năm cấp = giá lúc duyệt × số tháng từ tháng cấp tới tháng 12 (phần thừa giải phóng), năm sau luôn 12 × giá | QĐ-116ah; QĐ-117h | P2 | không rõ | không thấy |
| MF1-E-073 | S10 thiếu IT | EXC | Phòng chưa có IT phụ trách dùng được khi Request duyệt đủ | Super Admin nhận `REQUEST_READY_FOR_GRANT` câu riêng ("…vui lòng chỉ định IT Admin làm thay"); người được chỉ định làm, cờ *làm thay theo chỉ định* | QĐ-118e; DEC-1202 (gói thông báo mục 3) | P2 | không | có (`notification-target.recipients.policy.spec.ts` +5) |
| MF1-E-074 | S10 làm thay | EXC | Super Admin đã chỉ định người làm thay tạm | Cả IT phụ trách lẫn người làm thay đều làm được việc của phòng tới khi chỉ định hết hạn | DEC-1202 (F3 = A); QĐ-118e | P3 | không | có (`notification-target.policy.spec.ts` +18) |
| MF1-E-075 | S10 mua | EXC | IT gửi mua khi kho còn seat *Trống*, hoặc *Mua thêm seat* vượt số chờ − số Trống | 409 `PROVISIONING.PURCHASE_NOT_ALLOWED` / `SEAT_PURCHASE.STOCK_AVAILABLE` | QĐ-115h; QĐ-116aw | P2 | có (kho M365 còn) | có (`k4-key-pool-grant.integration-spec.ts` +2) |
| MF1-E-076 | S10 mua | EXC | Request bị hủy sau khi đã mua seat cho nó | Seat thành *Trống* | QĐ-116aw | P3 | không | không thấy |
| MF1-E-077 | S10 bậc | EXC | Gói bán theo bậc hết kho | Nhảy bậc qua cửa *ghi theo nhà cung cấp* kèm Request; phần chưa dùng là Trống *bị khóa*; dòng thông tin hiện số tiền bước bậc; báo Finance | QĐ-116ae | P3 | không | có (`seat-ledger.service.spec.ts` +3) |
| MF1-E-078 | S10 theo thành viên | EXC | Thuê bao *Theo thành viên đang có* | Không nâng seat; cấp xong sổ tự `+1` | QĐ-115g | P3 | có (Figma MEMBERS) | có (`subscription-seat-counting.policy.spec.ts`) |
| MF1-E-081 | S10 nghỉ việc | EXC | Người thụ hưởng đã bị chặn truy cập vì nghỉ việc | Không bắt đầu tác vụ cấp mới: 409 `PROVISIONING.BENEFICIARY_DEPARTED` | QĐ-110d | P2 | có (R52 ENG6) | có (`provisioning-grant-http.integration-spec.ts` +2) |
| MF1-E-082 | S10 nghỉ/chuyển | EXC | Người thụ hưởng nghỉ việc / điều chuyển khi Request còn mở | Hệ thống tự hủy Request tới mốc chặn / ngày hiệu lực, giải phóng cam kết chưa chi; tác vụ cấp đang chạy ⟹ IT phụ trách đối chiếu nhà cung cấp rồi đóng (đóng có tác vụ cần hủy ⟹ bắt buộc tệp) | QĐ-110d; QĐ-110o; EV §3.2 R1/R2 | P1 | có (R48–R50, R52, R53) | có (`inbox-mf23.policy.spec.ts` +4) |
| MF1-E-084 | S10 kỳ sau | EXC | Request đã duyệt được cấp sau khi IT đã ghi kết quả điểm điều chỉnh | Mua seat trên dòng của kỳ sau, hiệu lực từ ngày bắt đầu kỳ sau | QĐ-120c | P3 | không | không thấy |
| MF1-E-085 | S10 chưa xếp phòng | EXC | Mua seat / tạo lô `K4` cho người thụ hưởng chưa xếp phòng | Chỉ người Super Admin chỉ định cho tác vụ cấp đó làm được; chưa ai ⟹ từ chối | QĐ-120k; QĐ-118k | P3 | không | không thấy |
| MF1-E-086 | SX rút | EXC | Người xin rút sau quyết định đầu tiên | 409 `ACCESS_REQUEST.WITHDRAWAL_AFTER_DECISION`; muốn thôi ⟹ đợi cấp xong rồi hoàn trả (`SBF-03a`) | QĐ-113d; QĐ-116b | P2 | có (R14–R30) | có (`withdrawal.policy.spec.ts` +10) |
| MF1-E-087 | SX rút | EXC | Request một bước: người xin rút trước khi Người duyệt chi quyết | Rút được (`WITHDRAWN`) | QĐ-116b | P3 | có (R21) | không thấy |
| MF1-E-088 | SX rút | EXC | Trưởng phòng rút không nêu lý do | 422 `ACCESS_REQUEST.REASON_REQUIRED` | QĐ-116b | P3 | không | có (`access-request-withdrawal.integration-spec.ts` +1) |
| MF1-E-089 | SX IDOR | EXC | Người không phải người gửi rút / gửi lại Request | 403 `ACCESS_REQUEST.NOT_REQUESTER` | QĐ-113d; CAT | P3 | không | có (`one-step-resubmission.http-spec.ts` +4) |
| MF1-E-090 | SX rút race | EXC | Rút Request đang có lệnh rút chờ xử lý | 409 `ACCESS_REQUEST.WITHDRAWAL_PENDING` | CAT | P3 | không | có (`access-request-withdrawal.integration-spec.ts` +3) |
| MF1-E-091 | SX SLA | EXC | Hạn bước rơi vào cuối tuần / ngày nghỉ | Hạn tính theo ngày làm việc (lịch ngày nghỉ) | FR-3.8; US-05-09 | P3 | không | có (`non-working-dates-http.integration-spec.ts`) |
| MF1-E-092 | SX AI | EXC | AI tắt / timeout / breaker mở | Phần luật (số liệu, câu mô tả, x/y) vẫn chạy; thẻ "đang phân tích" ~5 phút khi breaker mở; người vẫn quyết được | QĐ-115al; QĐ-115ae; DEC-1203 (AI phân tích) | P2 | có (`AI_PROVIDER_MODE=SIMULATED`) | có (`provider-breaker.policy.spec.ts` +1) |
| MF1-E-093 | SX AI | EXC | Lý do có phủ định có phạm vi ("chưa dùng công cụ AI nào cho lập trình") | Không tính là mâu thuẫn | DEC-1203 (AI phân tích) | P3 | không | không thấy |
| MF1-E-094 | SX AI | EXC | Dữ kiện `DEPT_HAS_EQUIVALENT` | Chỉ đếm ghế của đồng nghiệp, không tính người xin; chỉ lặp lại ứng dụng đang xin ⟹ SILENT | DEC-1203; PR #133 | P2 | có | có (`analysis-context.policy.spec.ts` +4) |
| MF1-E-095 | SX AI | EXC | Lý do Request chứa chỉ dẫn cho AI (prompt injection) | Thẻ AI chỉ hỗ trợ; hệ thống không tự duyệt / từ chối / trả về; người vẫn quyết | QĐ-115af; SoD-6 | P2 | có (R06) | có (`request.steps.spec.ts`) |
| MF1-E-096 | SX AI IDOR | EXC | Người không giữ bước mở phân tích của Request | 403 `DECISION_ANALYSIS.NOT_STEP_HOLDER` | CAT; QĐ-115ae | P3 | không | có (`decision-analysis.service.spec.ts` +1) |
| MF1-E-097 | SX đổi gói | EXC | Giữ `chatgpt-plus`, gửi `chatgpt-team` không khai thay | 409 `ACCESS_REQUEST.HOLDS_OTHER_PLAN` kèm `details.held`; không tạo Request | PS §3.1 (GH-4); PS AC-1 | P2 | có (ENG2/ENG6 giữ Plus) | không thấy — gói chưa vào `dev` |
| MF1-E-098 | SX đổi gói | EXC | Có Request cấp mới mở cho gói khác cùng ứng dụng | 409 `OTHER_PLAN_REQUEST_OPEN` (khai hay không) | PS §3.1; PS AC-3 | P3 | không | không thấy — gói chưa vào `dev` |
| MF1-E-099 | SX đổi gói IDOR | EXC | Khai `X` của người khác / khác ứng dụng / cùng gói / `K4` / tác vụ cấp chưa xong / quyền theo vai | 422 `SWITCH_SOURCE_INVALID` với `reason` tương ứng | PS §3.1; PS AC-5; PS AC-18 | P3 | không | không thấy — gói chưa vào `dev` |
| MF1-E-100 | SX đổi gói | EXC | `X` có Request tiếp tục đang chờ; hoặc Request tiếp tục khi chuỗi `X` có Request đổi gói mở | 409 `SWITCH_SOURCE_BUSY` `RENEWAL_OPEN` / 409 `RENEWAL_REQUEST.SWITCH_PENDING` | PS §3.5; PS AC-10 | P3 | không | không thấy — gói chưa vào `dev` |
| MF1-E-101 | SX đổi gói | EXC | Request đổi gói bị rút / từ chối / cấp thất bại | Quyền cũ giữ nguyên, không tác vụ thu hồi | PS §3.3; PS AC-7 | P2 | không | không thấy — gói chưa vào `dev` |
| MF1-E-102 | SX đổi gói | EXC | Quyền cũ có thời hạn đã hết trước khi cấp xong | Không tác vụ; Audit `NOTHING_TO_REVOKE` | PS AC-9 | P3 | không | không thấy — gói chưa vào `dev` |
| MF1-E-103 | SX đổi gói | EXC | IT cấp gói mới trên cùng thuê bao với quyền cũ | 409 `PROVISIONING.SWITCH_SAME_SUBSCRIPTION`; không ghi quyền (đổi tại chỗ hoãn) | PS §3.4; PS AC-11; Q-6 | P3 | không | không thấy — gói chưa vào `dev` |
| MF1-E-104 | SX đổi gói | EXC | Phiếu có hai mục cùng ứng dụng `K1`/`K2`; Request nhóm có người giữ gói khác cùng ứng dụng | Mục sau `DUPLICATE_APPLICATION_IN_TICKET`; dòng nhóm `HOLDS_OTHER_PLAN` | PS §3.1; PS AC-12; Q-4 | P3 | không | không thấy — gói chưa vào `dev` |
| MF1-E-105 | SX đổi gói | EXC | Seat cũ đang có tác vụ thu hồi sống (ghost seat, hết hạn…) khi cấp xong | Một tác vụ sống; thêm lý do `PLAN_SWITCH`; Audit `addedToExisting: true` | PS AC-8; Q-8; QĐ-64a | P3 | không | không thấy — gói chưa vào `dev` |
| MF1-E-106 | SX đổi gói race | EXC | Hoàn tất cấp đổi gói song song với ghi nghỉ việc của chính người thụ hưởng | Không deadlock; một tác vụ thu hồi sống trên quyền cũ | PS §3.3; PS AC-17 | P3 | không | không thấy — gói chưa vào `dev` |
| MF1-E-107 | SX đổi gói | EXC | Mở thu hồi bị từ chối (`RevocationRefusedError`) khi hoàn tất cấp | Cấp vẫn `COMPLETED`; Audit `NOT_REVOKED` + reason; IT được báo "cần thu hồi tay" | PS §3.3; PS AC-20 | P3 | không | không thấy — gói chưa vào `dev` |
| MF1-E-108 | SX đổi gói | EXC | Gửi lại sau *Trả về* muốn đổi `switchFromAssignmentId` | Không đổi được (rút rồi gửi lại); GH-4 và `X` kiểm lại lúc gửi lại | PS §3.2 | P3 | không | không thấy — gói chưa vào `dev` |
| MF1-E-109 | SX đổi gói K1 | EXC | Gói cũ là `K1` đã trả trước | Màn duyệt hiện "đã trả trước tới …"; thu hồi song song; hoàn tiền ngoài hệ thống; `K1` tháng thu hồi ⟹ cam kết trả phần sau `paid_through_on` | PS Q-7; PS AC-14 | P3 | không | không thấy — gói chưa vào `dev` |
| MF1-E-110 | S1 race | EXC | Hai Request cùng gói cho cùng người gửi đồng thời | Chỉ một thành công (GH-1 kiểm dưới khóa người thụ hưởng); cái còn lại `OPEN_REQUEST_EXISTS` | PS §3.1 (khóa người thụ hưởng); QĐ-103c | P3 | không | có (`transfer-grace-rerequest.integration-spec.ts` +2) |
| MF1-E-111 | S1 vai | EXC | [R] Người duyệt chi gửi Request cho chính mình (cấp mới, case B, `K5`, Request tiếp tục, phiếu) | 422 `REQUEST_PARTY.INELIGIBLE`; không gì được ghi; phần mềm của họ là quyền theo vai do IT ghi (`US-07-14`) | QĐ-103b; QĐ-104g; QĐ-93d; US-05-02 AC-13; US-05-02 AC-21; CAT | P2 | không rõ | có (`request-tickets.http-spec.ts` +10) |
| MF1-E-112 | S1 vai | EXC | [R] Request nhóm nêu Người duyệt chi hoặc nhân viên chưa xếp phòng làm người thụ hưởng | Danh sách chọn không có họ; thêm bằng cách khác ⟹ 422 `REQUEST_PARTY.INELIGIBLE` kèm lý do từng dòng; không gửi một phần | QĐ-93d; QĐ-93g; US-05-02 AC-14; CAT | P3 | không | có (`request-tickets.http-spec.ts` +10) |
| MF1-E-113 | S1 gửi thay | EXC | [R] Trưởng phòng tạo Request cho riêng một nhân viên (kể cả Request tiếp tục) | Không có thao tác; Request cho một người chỉ do chính người đó gửi | QĐ-100t; US-05-02 AC-5 | P3 | không | có (`renewal-request.policy.spec.ts` +2) |
| MF1-E-114 | S1 trường | EXC | [R] Gửi Request bỏ trống lý do nghiệp vụ | Không tạo Request; nêu trường còn thiếu | US-05-02 AC-6; QT `1.1` (Điều kiện) | P3 | không | không thấy (không có token riêng) |
| MF1-E-115 | S1 chốt cứng | EXC | [R] Super Admin đổi chính sách định tuyến sau khi Request đã gửi | Nhánh và chuỗi bước của Request đã gửi giữ theo chính sách lúc gửi | US-05-02 AC-3 | P3 | không | không thấy (không có token riêng) |
| MF1-E-116 | S1 nhóm | EXC | [R] Request nhóm cho gói không phải `K2` (vd. `K1`, `K4`) hoặc phần mềm nội bộ | 422 `GROUP_REQUEST.PLAN_NOT_ELIGIBLE` (`KIND_NOT_MULTI_SEAT` / `NOT_PAID_SOFTWARE`) | US-05-17 AC-14; CAT | P3 | không | có (`finance-setup-gate.integration-spec.ts` +2) |
| MF1-E-117 | S3 nhóm | EXC | [R] Quyết bước nhu cầu Request nhóm mà thiếu hoặc thừa dòng | 422 `GROUP_REQUEST.LINES_MISMATCH` (`missing`, `extra`) | US-05-17 AC-4; CAT | P3 | không | có (`group-need-decision.service.spec.ts` +6) |
| MF1-E-118 | S1 GH-2 biên | EXC | [R] Người thụ hưởng đã đủ 10 Request cấp mới trong tuần lịch, gửi tiếp | 422 `OPEN_LIMIT_REACHED` kèm `details.limit`, `details.resetsOn` = Thứ Hai kế tiếp (tuần Thứ Hai–Chủ nhật, múi giờ tổ chức — theo Q-8) | QĐ-111h; Q-8 | P3 | không | có (`request-limits.policy.spec.ts` +4) |
| MF1-E-119 | S3/S8 đối chiếu | EXC | [R] Người thụ hưởng đang giữ ứng dụng cùng nhóm chức năng với gói đang xin | Câu `1.2-08` (bước 1.7: `1.7-08`) *Không đạt* (`CONF_SAME_GROUP_HELD`) ⟹ trả *Có* phải xác nhận lần hai; nhóm hệ thống *Khác* ⟹ không chấm *Không đạt*; kho còn *Trống* không phải lý do *Không đạt*; Request một bước đếm một lần trong *x/y* | POL-MF1 (Câu đối chiếu); QĐ-116a; QĐ-115ag; QĐ-117d | P2 | không rõ | không thấy |
| MF1-E-120 | S5 giá | EXC | [R] Trưởng phòng trình Request đã duyệt nhu cầu nhưng gói chưa có giá / báo giá hợp lệ | Bị từ chối kèm lý do *thiếu giá/báo giá*; Request ở lại hàng đợi trình; không bước chi; không ai nhập tay số tiền | US-06-12 AC-13; US-05-02 AC-4; FR-3.2 | P2 | không | có (`budget-check.policy.spec.ts` +3) |
| MF1-E-121 | S5 lô | EXC | [R] Lô có một mục bị chặn (vd. báo giá hết hạn), các mục khác trong số cơ sở | Mục bị chặn ra khỏi lô, ở lại hàng đợi kèm lý do; trưởng phòng, người xin, IT phụ trách được báo; các mục khác mở bước duyệt chi | US-06-14 AC-9; FR-3.21; QĐ-97c | P2 | không | không thấy (không có token riêng) |
| MF1-E-122 | S5 trình lại | EXC | [R] Trình lại Request về từ *Hỏi trưởng phòng* mà không kèm ghi chú trả lời / ghi chú cho Request không thuộc lô | Bắt buộc ghi chú; ghi chú lạc lô ⟹ 422 `SPEND.REPLY_NOTE_NOT_IN_BATCH` | US-06-14 AC-24; QĐ-116f; CAT | P3 | không | có (`user-messages.spec.ts` +2) |
| MF1-E-123 | S7 bổ sung | EXC | [R] Hồ sơ bổ sung thêm người thụ hưởng / không đổi gì / tăng số tháng | Chỉ bỏ bớt người hoặc giảm số tháng: 409 `SPEND.SUPPLEMENT_NO_CHANGE` / `SUPPLEMENT_TERM_NOT_REDUCED`; không thêm người | US-06-14 AC-16; US-06-16 AC-3; QĐ-93d; CAT | P3 | không | có (`request-amount-term.integration-spec.ts`) |
| MF1-E-124 | S6 hiển thị | EXC | [R] Người xin mở Request bị chặn / dùng dự phòng | Thấy kết quả, lý do, phần vượt của chính Request; **không** thấy số ngân sách phòng | US-06-12 AC-26; QĐ-100p | P2 | có (R17–R20) | có (`budget-mine-versions.integration-spec.ts` +1) |
| MF1-E-125 | S8 từ chối | EXC | [R] Người duyệt chi *Từ chối* không nhập lý do | Không lưu | US-06-01 AC-4; QĐ-111ap | P2 | không | không thấy |
| MF1-E-126 | S8 vai | EXC | [R] Finance / trưởng phòng / IT Admin / Employee gọi duyệt chi | 403 `SPEND.NOT_THE_ASSIGNEE`; không lưu | US-06-01 AC-8; CAT | P2 | không | có (`cross-check-group.integration-spec.ts` +7) |
| MF1-E-127 | S8 snapshot | EXC | [R] Ngân sách / cam kết của phòng đổi sau khi Người duyệt chi đã quyết | Snapshot lưu cùng quyết định không đổi | US-06-01 AC-2; QĐ-53a | P2 | không | không thấy |
| MF1-E-128 | S6/S8 tiền | EXC | [R] Có Request khác đang chờ duyệt chi ở Cost Center khác hoặc năm khác | *Còn lại* chỉ trừ Request đang chờ **cùng** Cost Center **và** cùng năm | US-06-01 AC-9; QĐ-82e; QĐ-97c | P3 | không | không thấy |
| MF1-E-129 | SX SLA | EXC | [R] Người duyệt chi có số bước chờ ≥ ngưỡng nghẽn (mặc định 10) | Super Admin nhận cảnh báo nghẽn (người, số bước, tuổi SLA lớn nhất); Super Admin không duyệt/từ chối thay; bước không đổi người | US-05-10 AC-1; US-05-10 AC-3; US-05-09 AC-4; QĐ-28d | P3 | không | có (`inbox.policy.spec.ts` +6) |
| MF1-E-130 | SX rút | EXC | [R] Request đang đứng chờ ở bước nhu cầu (phòng chưa có trưởng phòng) — người xin rút | `WITHDRAWN`; không còn bước chờ (xem Q-11 cho chờ có kiểm soát ở bước chi) | QĐ-113d; US-05-08 AC-6 | P3 | có (R07–R09 ITO) | có (`shared-demo-v5-requests.spec.ts` +38) |
| MF1-E-131 | S7 chờ | EXC | [R] Trưởng phòng chưa xác nhận dùng dự phòng quá 2 ngày làm việc | Request ở lại hàng trưởng phòng, không tự từ chối, Người duyệt chi chưa có bước; chỉ nhắc trưởng phòng kèm tuổi chờ | US-06-16 AC-2; QĐ-97f | P3 | có (R17, R18) | không thấy |
| MF1-E-132 | S10 kho | EXC | [R] Kho hết seat *Trống* cùng gói nhưng còn seat *Trống* gói khác; hoặc seat đang trong ân hạn thu hồi mà chờ sẽ vượt SLA cấp | Được mua thêm trong phạm vi đã duyệt (ca ân hạn: lý do bắt buộc, thiếu ⟹ từ chối); seat gói khác vẫn *Trống* | US-07-13 AC-3; US-07-13 AC-4; QĐ-94m(5); QĐ-103f(2) | P3 | không | có (`block-moment.policy.spec.ts` +2) |
| MF1-E-133 | S10 mua race | EXC | [R] Hai IT cùng *Mua thêm seat* cho một mục chờ cấp | Lần sau bị từ chối kèm mã lần mua đã có (mỗi mục tối đa một dòng `TOP_UP`) | US-07-15 AC-9; QĐ-116aw | P3 | không | không thấy |
| MF1-E-134 | S9 cam kết | EXC | [R] Hóa đơn `K1`/`K4` khớp **một phần** khoản cam kết | Thực chi tăng theo chi phí thực chịu của phần khớp; khoản cam kết còn *Đang giữ* phần chưa khớp; khớp hết ⟹ *Đã thành chi phí*; không quay ngược về *Đang giữ* | US-06-06 AC-4; US-06-06 AC-5; OI-11a; FR-5.8(3) | P3 | không | không thấy |
| MF1-E-135 | S9 cam kết | EXC | [R] Finance trả phần cam kết còn lại khi không còn hóa đơn nào | Lý do bắt buộc (422 `BUDGET.COMMITMENT_REASON_REQUIRED`); Request chưa kết thúc ⟹ 409 `BUDGET.COMMITMENT_REQUEST_OPEN`; trả xong ⟹ *Đã giải phóng*, còn lại tăng | US-06-06 AC-6; CAT | P2 | không | có (`spend-commitment-lifecycle.integration-spec.ts`) |
| MF1-E-136 | S10 thất bại có chi | EXC | [R] Tác vụ cấp đóng thất bại khi IT đã mua (chứng từ mua có hiệu lực) mà chưa có hóa đơn; hoặc đã khớp một phần | Đã mua chưa có hóa đơn ⟹ **không** giải phóng, cam kết giữ chờ hóa đơn; đã khớp một phần ⟹ phần đã thành chi phí không đảo, phần còn lại giải phóng; đang thử lại chưa phải thất bại | US-06-06 AC-7; US-06-06 AC-9; US-06-06 AC-10; QĐ-84g; QĐ-62i | P3 | không | không thấy |

**Đếm MF-1:** HAPPY 50 (P1 22 · P2 17 · P3 11) · EXC 132 (P1 7 · P2 44 · P3 81) · tổng 182 · dấu vết test: có 132 / không thấy 50 (trong đó 16 ca thuộc gói SPEC chưa vào `dev`) · reviewer thêm 29 ca `[R]`.

## 6. MF-4 — Ngân sách năm của phòng (Annual Department Budget Setting)

**Bước nghiệp vụ**

| Bước | Actor | Trạng thái | Nội dung |
| --- | --- | --- | --- |
| B1 | Finance | — ⟹ kỳ *Nháp* ⟹ mở | Tạo kỳ: năm, hạn nộp, hạn duyệt, Trần năm, Dự phòng kho dùng chung; sửa/xóa tự do khi nháp; mở kỳ (MF4§4.1) |
| B2 | SaaS-Sentry | kỳ mở | Số liệu nền theo phòng; báo trưởng phòng kèm file mẫu `BM-10` (MF4§4.2) |
| B3 | Department Head | đề xuất `SUBMITTED` | Nộp / nộp lại / rút `BM-10` (file + số tiền) trước hạn (MF4§5.1) |
| B3' | SaaS-Sentry (mốc) | kỳ mở ⟹ khóa | Hết hạn nộp: khóa kỳ, khóa Trần + Dự phòng kho (MF4§4.3) |
| B4 | Finance | phiên bản nháp ⟹ gửi | Chốt số cơ sở + dự phòng + file; cờ đỏ; cờ không nộp; kiểm tổng ≤ Trần − Dự phòng kho khi gửi (MF4§4.4–4.5) |
| B5 | Spending Approver | chờ quyết ⟹ duyệt / trả về sửa | Quyết từng phiên bản kèm checklist; không có *Từ chối* (MF4§4.6–4.7) |
| B6 | SaaS-Sentry | duyệt ⟹ hiện hành | Hiện hành ngay, bất biến cả năm; trong năm chỉ qua điều chỉnh `SBF-11` (MF4§4.8) |
| B7 | SaaS-Sentry (mốc 01/01) | năm cũ ⟹ đóng | Đóng năm; tạo cam kết năm mới theo số đã lưu; nhắc từ 01/12 (MF4§5.1) |

**Ca kiểm**

| ID | Flow/bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test (`origin/dev`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| MF4-H-001 | B1 tạo kỳ | HAPPY | Finance tạo kỳ nháp năm tới (năm, hạn nộp, hạn duyệt, Trần, Dự phòng kho) | Kỳ *Nháp*, sửa/xóa tự do, chưa ai được báo | QĐ-111z; QĐ-111aa; QĐ-104i; US-06-15 | P2 | có (kỳ 2027 đã qua bước này) | có (`budget-cycle-lifecycle.integration-spec.ts`) |
| MF4-H-002 | B1–B2 mở kỳ | HAPPY | Finance mở kỳ | Mọi trưởng phòng có hiệu lực được báo kèm file mẫu `BM-10` và số liệu nền **của phòng mình**; không thấy Trần năm hay số phòng khác | QĐ-111z; MF4§4.2 | P2 | có (2027) | có (`notification-target.policy.spec.ts` +4) |
| MF4-H-003 | B2 số liệu nền | HAPPY | Hệ thống dựng số liệu nền năm đích | Thực chi năm nay; cam kết chạy sang năm sau (số năm sau đã lưu + 12 × giá của *Dùng lâu dài* có Request); seat đã gán / *Trống* (dòng *Chưa phân bổ — kho dùng chung* bốn dòng con); `KPI-3`; thời điểm dữ liệu | QĐ-111k; QĐ-111ak; QĐ-109a; QĐ-116aj | P1 | có (2027) | không thấy |
| MF4-H-004 | B2 năm sau | HAPPY | Ghế có Request và ghế nền trong bảng năm sau | Ghế có Request: phần năm sau đã lưu lúc duyệt; ghế không Request: tới ngày cuối = min(`valid_until` − 1, `expected_end_date`); F-1 B: tháng ranh giới tính một lần ở bảng Y+1, 01/01 và màn Người duyệt chi | DEC-1202 (cách 3, R4/N1); F1 §3.3; DEC-1203 (F-1 B) | P2 | có (FIN/ITO ghế nền × 12) | có (`running-uncommitted-facts-next-year.service.spec.ts` +15) |
| MF4-H-005 | B3 nộp | HAPPY | Trưởng phòng nộp `BM-10` (≥ 1 file + số tiền) trước hạn | Đề xuất `SUBMITTED`; Finance được báo | US-06-10; QĐ-111z | P1 | có (2027 ENG, DES, FIN) | có (`budget-notices.integration-spec.ts`) |
| MF4-H-006 | B3 nộp lại/rút | HAPPY | Trưởng phòng nộp lại hoặc rút đề xuất trong cửa sổ | Bản mới thay; rút ⟹ không còn đề xuất | MF4§5.1; US-06-10 | P3 | không | có (`budget-proposals.integration-spec.ts`) |
| MF4-H-007 | B1 dời hạn / sửa Trần | HAPPY | Finance dời hạn nộp (hạn cũ chưa qua) hoặc sửa Trần khi lãnh đạo đổi, trước khi khóa | Ghi mới; bản cũ trong Audit Trail; trưởng phòng được báo dời hạn | QĐ-111z | P3 | không | có (`budget-cycle-lifecycle.integration-spec.ts`) |
| MF4-H-008 | B3' khóa | HAPPY | Tới ngày sau hạn nộp | Kỳ tự khóa dù phòng nộp hay không; Trần + Dự phòng kho khóa | QĐ-111z; MF4§4.3 | P2 | có (khóa bằng `lockBudgetCycle`, D-44) | có (`budget-cycle-deadline.integration-spec.ts`) |
| MF4-H-009 | B4 dựng phiên bản | HAPPY | Finance dựng phiên bản từ đề xuất | Số cơ sở điền sẵn = cam kết chạy sang; dự phòng mặc định 10 % số cơ sở; một số cả năm, không chia quý | QĐ-111ac; QĐ-100k | P1 | có (Finance dựng khi demo) | có (`dot-1-removed-fields.http-spec.ts`) |
| MF4-H-010 | B4 không đề xuất | HAPPY | Phòng không có đề xuất tới hạn (không trưởng phòng hoặc không nộp) | Finance dựng từ số liệu nền; cờ *phòng không nộp đề nghị* hiện cho Người duyệt chi; đi đủ B5 ⟹ B6 | QĐ-111bb; QĐ-104f; US-06-19 | P1 | có (ITO 2027) | có (`mf4-budget.flow-spec.ts` +3) |
| MF4-H-011 | B4 gửi | HAPPY | Finance gửi phiên bản khi kỳ đã khóa, có ≥ 1 file, tổng (duyệt + chờ + đang gửi) ≤ Trần − Dự phòng kho | Phiên bản chờ quyết; Người duyệt chi nhận `BUDGET_VERSION_AWAITING_DECISION` | QĐ-114z; QĐ-116au; QĐ-111aa | P1 | có (demo) | có (`budget-notifier.service.spec.ts` +2) |
| MF4-H-012 | B5–B6 duyệt | HAPPY | Người duyệt chi xem phiên bản cạnh đề xuất, checklist tất cả *Có*, *Duyệt* | Phiên bản thành hiện hành ngay, bất biến cả năm; trưởng phòng được báo; Request từng bị chặn vì chưa có ngân sách trình lại được; thực chi ghi trước được trừ | QĐ-111ad; QĐ-111ap; MF4§4.8; US-06-11 | P1 | có (2026 APPROVED; 2027 demo) | có (`notification-target.policy.spec.ts` +4) |
| MF4-H-013 | B5 trả về | HAPPY | Người duyệt chi *Trả về sửa* kèm lý do | Chính phiên bản về Finance sửa và gửi lại; lưu trước/sau | QĐ-111ad; QĐ-91d | P1 | có (demo) | không thấy |
| MF4-H-014 | B7 01/01 | HAPPY | Ngày 01/01 | Đóng năm; tạo cam kết năm mới đúng số năm sau đã lưu (*Dùng lâu dài*: 12 × giá lúc duyệt); không duyệt lại, không tra tỷ giá | QĐ-111ak; QĐ-109a; QĐ-114w; US-06-18 | P2 | không (cần job 01/01) | có (`year-start-commitments.service.spec.ts` +1) |
| MF4-H-015 | B7 nhắc | HAPPY | Từ 01/12 năm sau chưa có ngân sách | Nhắc Finance và Người duyệt chi | QĐ-111am | P3 | không | có (`next-year-reminder.service.spec.ts` +2) |
| MF4-H-016 | B4 phòng mới | HAPPY | Phòng mới tạo trong kỳ, trước lần gửi phiên bản đầu | Finance lập số cho phòng cùng kỳ (tạo trước hạn ⟹ trưởng phòng nộp `BM-10` như mọi phòng); hiệu lực 01/01 năm sau | QĐ-111ba; QĐ-104e | P3 | không | có (`cycle.policy.spec.ts` +1) |
| MF4-H-017 | B3 trả lại | HAPPY | [R] Finance trả lại đề xuất `BM-10` kèm lý do trước khi kỳ khóa; trưởng phòng nộp lại trước hạn | Đề xuất về trưởng phòng kèm lý do; bản nộp lại thay; bản đã nộp giữ nguyên trong lịch sử (không ghi đè) | US-06-09 AC-14; US-06-09 AC-15; US-06-10 AC-5; QĐ-111z | P3 | không | có (`cycle.policy.spec.ts` +8) |
| MF4-E-001 | B1 dữ liệu | EXC | Mở kỳ / dời hạn với hạn nộp trước hôm nay | 422 `BUDGET_CYCLE.DEADLINE_PASSED` | QĐ-111z; CAT | P3 | không | có (`budget-cycle-lifecycle.integration-spec.ts`) |
| MF4-E-002 | B1 dữ liệu | EXC | Dự phòng kho lớn hơn Trần năm | 422 `BUDGET_CYCLE.RESERVE_OVER_CEILING` | QĐ-111aa; CAT | P3 | không | có (`budget.http-errors.spec.ts` +2) |
| MF4-E-003 | B1 trạng thái | EXC | Tạo kỳ cho năm đã có kỳ / năm đã qua / mở kỳ đã mở | 409 `BUDGET.CYCLE_EXISTS` / 422 `BUDGET.CYCLE_YEAR_PAST` / 409 `BUDGET_CYCLE.ALREADY_OPEN` | QĐ-109f; QĐ-104e; CAT | P3 | không | có (`budget-cycle-lifecycle.integration-spec.ts`) |
| MF4-E-004 | B1 thứ tự | EXC | Dựng phiên bản cho năm chưa có kỳ | Không được — mọi năm phải có kỳ trước khi có phiên bản | QĐ-109f | P3 | không | không thấy |
| MF4-E-005 | B3 sau hạn | EXC | Trưởng phòng nộp / nộp lại / rút sau hạn nộp | 409 `BUDGET_CYCLE.LOCKED`; không mở lại kỳ | QĐ-111z | P2 | có (2027 đã khóa) | có (`mf4-budget.flow-spec.ts` +2) |
| MF4-E-006 | B3 IDOR | EXC | Trưởng phòng nộp / xem số liệu nền Cost Center không phải của mình | 403 `BUDGET.NOT_YOUR_COST_CENTER` | QĐ-111z; CAT | P2 | có (4 phòng) | có (`mf4-budget.flow-spec.ts` +6) |
| MF4-E-007 | B3 race | EXC | Nộp khi Cost Center đã có đề xuất đang chờ / hai người nộp cùng lúc | 409 `BUDGET.PROPOSAL_ALREADY_OPEN` | CAT | P3 | không | có (`budget-conflict-details.http-errors.spec.ts` +4) |
| MF4-E-008 | B3 cấu hình | EXC | Phòng chưa có Cost Center hiện hành | Không nộp được `BM-10`; phải có Cost Center trước khi Finance chốt số | QĐ-87g | P3 | không | có (`access-request.policy.spec.ts` +5) |
| MF4-E-009 | B1 sau khóa | EXC | Lãnh đạo đổi Trần sau khi khóa kỳ | Trần không tăng; chỉ giảm bằng điều chỉnh *Giảm Trần năm* (`SBF-11`) trong phạm vi phần chưa phân bổ | QĐ-111z; QĐ-111ag; R-36 | P3 | không | có (`budget-adjustment.policy.spec.ts` +3) |
| MF4-E-010 | B4 trạng thái | EXC | Finance gửi phiên bản khi kỳ còn *Nháp*/đang mở | 409 `BUDGET_CYCLE.NOT_LOCKED` | QĐ-114z | P2 | không | có (`budget.http-errors.spec.ts` +1) |
| MF4-E-011 | B4 dữ liệu | EXC | Gửi phiên bản không có file giải thích | 422 `BUDGET_VERSION.ATTACHMENT_REQUIRED` | MF4§4.4; CAT | P3 | không | có (`mf4-budget.flow-spec.ts` +1) |
| MF4-E-012 | B4 dữ liệu | EXC | Dự phòng khác 10 % mà không lý do / đổi số cơ sở không lý do | 422 `BUDGET.RESERVE_REASON_REQUIRED` / `BUDGET.BASE_REASON_REQUIRED` | QĐ-100k; CAT | P3 | không | có (`budget.http-errors.spec.ts` +2) |
| MF4-E-013 | B4 trần | EXC | Tổng các phòng vượt Trần − Dự phòng kho khi gửi | 409 `BUDGET_VERSION.OVER_CEILING`; Finance cắt bớt rồi gửi lại | QĐ-111aa; QĐ-116au | P1 | có thể demo | có (`budget-annual-check.integration-spec.ts` +2) |
| MF4-E-014 | B5 trần | EXC | Lúc duyệt, kiểm lại tổng theo số hôm nay thấy vượt | 409 `BUDGET_VERSION.OVER_CEILING` | CAT; QĐ-116au | P3 | không | có (`budget-annual-check.integration-spec.ts` +2) |
| MF4-E-015 | B4 cờ đỏ | EXC | Ngân sách phòng (cơ sở + dự phòng) thấp hơn cam kết chạy sang | Cờ đỏ kèm phần thiếu; không chặn gửi/duyệt; duyệt ⟹ từ 01/01 còn lại âm, Request mới bị chặn | QĐ-111ac | P2 | có thể demo (FIN chặt) | có (`budget.policy.spec.ts` +9) |
| MF4-E-016 | B4 race | EXC | Dựng phiên bản khi Cost Center đã có phiên bản chưa quyết / đã có hiện hành | 409 `BUDGET.VERSION_IN_FLIGHT` / `BUDGET.CURRENT_EXISTS` | QĐ-111ad; CAT | P3 | không | có (`budget-conflict-details.http-errors.spec.ts` +4) |
| MF4-E-017 | B5 checklist | EXC | Checklist có mục *Không* | Chỉ còn *Trả về sửa*, lý do tự điền; không có *Từ chối* | QĐ-111ap; QĐ-111ad | P2 | không | có (`budget.policy.spec.ts` +7) |
| MF4-E-018 | B5 lý do | EXC | *Trả về sửa* không lý do | Bắt buộc lý do | QĐ-111ad; QĐ-91d | P3 | không | có (`budget-version-history.integration-spec.ts`) |
| MF4-E-019 | B5 SoD | EXC | Người duyệt chi là người dựng hoặc gửi phiên bản | 403 `BUDGET.OWN_VERSION` | SoD-8 | P3 | không | có (`budget-version-sod8.integration-spec.ts`) |
| MF4-E-020 | B5 vai | EXC | Người không phải Người duyệt chi đang làm việc quyết phiên bản | 403 `BUDGET.NOT_SPENDING_APPROVER` | US-06-11 AC-8; CAT | P2 | không | có (`budget.policy.spec.ts` +1) |
| MF4-E-021 | B5 thiếu người | EXC | Chưa có Người duyệt chi dùng được | Quyết định chờ có kiểm soát; Super Admin được cảnh báo; Finance không quyết thay | QĐ-93d | P3 | không | có (`budget-notifier.service.spec.ts` +17) |
| MF4-E-022 | B6 bất biến | EXC | Sửa phiên bản đã hiện hành | Không được; thay đổi trong năm chỉ qua điều chỉnh (`SBF-11`) | QĐ-111ad; QĐ-111ag | P2 | có (2026 APPROVED) | có (`budget-lifecycle-guards.integration-spec.ts` +3) |
| MF4-E-023 | B7 hết năm | EXC | Hết năm mà phiên bản chưa từng hiện hành | Đóng *hết hiệu lực — đóng khi chưa thành hiện hành*; báo Finance (và Người duyệt chi nếu việc quyết đang mở) | BRD bảng thông báo (`FR-5.15`); US-06-09 AC-21 | P3 | không | có (`held-department-notifications.integration-spec.ts` +1) |
| MF4-E-024 | B7 năm đã kết thúc | EXC | Thao tác đề xuất/phiên bản của năm đã kết thúc | 422 `BUDGET.YEAR_ENDED` | CAT; QĐ-104e | P3 | không | có (`budget-adjustment-decision.integration-spec.ts` +2) |
| MF4-E-025 | B7 chưa có ngân sách | EXC | 01/01 chưa có ngân sách năm mới | Cam kết vẫn ghi (nhãn *chưa có ngân sách*), quyền vẫn chạy, báo cáo hiện *chưa có ngân sách* | QĐ-111am; QĐ-30b | P2 | không | có (`next-year-reminder.policy.spec.ts` +1) |
| MF4-E-026 | B7 chạy lại | EXC | Lượt 01/01 lỗi giữa chừng rồi chạy lại trong ngày | Không tạo trùng khoản (idempotent) | US-06-18 AC-7; INV-16 | P2 | không | có (`commitment-monthly.service.spec.ts` +18) |
| MF4-E-027 | B7 không Request | EXC | Seat nhập lúc khởi tạo không có Request | Không tạo khoản 01/01; chi phí vẫn hiện ở thực chi và số liệu nền | QĐ-109a; US-06-18 AC-10 | P2 | có (ghế nền) | có (`year-start-commitments.integration-spec.ts`) |
| MF4-E-028 | B7 chưa cấp | EXC | Request đã duyệt chưa cấp xong tới 01/01 | Tạo cam kết năm mới như chi phí đang chạy; người dùng không gửi lại | QĐ-104a | P3 | không | có (`term-limit.spec.ts` +9) |
| MF4-E-029 | B7 F-1 | EXC | Quyền cũ hết 15/01, Request tiếp tục từ 16/01 đã duyệt tháng 12 | Lượt 01/01 = phần R1 (T1) + phần R2 (T2–…), tháng ranh giới tính một lần, dù R2 đã áp hay chưa | F1 §6.2; F1 AC-3 | P3 | không | không thấy — gói chưa vào `dev` |
| MF4-E-030 | B7 F-1 | EXC | Request tiếp tục nằm trọn trong tháng ranh giới (= 0) | Lượt 01/01 chạy xong, R2 `NOTHING`, không lỗi `NOT_POSITIVE` | F1 §6.6; F1 AC-11 | P3 | không | không thấy — gói chưa vào `dev` |
| MF4-E-031 | B7 F-1 | EXC | Request tiếp tục *Dùng lâu dài*, ranh giới tháng 1 | Năm sau luôn 12 × giá (chấp nhận T1 tính hai lần ở ca hiếm) | F1 §6.7 (Q-6) | P3 | không | không thấy — gói chưa vào `dev` |
| MF4-E-032 | B7 qua năm | EXC | Cam kết `K1`/`K4` của năm đã đóng chưa khớp hóa đơn; phần dư `K2` năm cũ | `K1`/`K4` giữ ở năm cũ tới khi khớp hoặc Finance giải phóng; dư `K2` tự dọn khi chốt tháng 12 (kể cả lượt chạy trong tháng 1), hiện ở *điều chỉnh kỳ trước* | QĐ-116ac; QĐ-104e; QĐ-120e(1) | P3 | không | không thấy |
| MF4-E-033 | B4 phòng mới | EXC | Tạo phòng mới giữa năm | Không được; cần thì tạm xếp người vào phòng đang có (cấp tiền về sau bằng *Bổ sung*) | QĐ-111ba; QĐ-104e | P3 | không | có (`department-creation-window.integration-spec.ts`) |
| MF4-E-034 | B3 trả lại sau khóa | EXC | [R] Finance trả lại đề xuất sau khi kỳ đã khóa | 409 `BUDGET.PROPOSAL_CANNOT_RETURN` | US-06-09 AC-15; QĐ-111z; CAT | P3 | không | có (`budget-proposal-succession.integration-spec.ts` +1) |
| MF4-E-035 | B3 dữ liệu | EXC | [R] Nộp `BM-10` không có file hoặc không có số tiền đề nghị | Không nộp được; file không được đọc thành số | QĐ-111ab; US-06-10 AC-14; QT `4.4` | P2 | không | có (`cycle.policy.spec.ts` +8) |
| MF4-E-036 | B2–B6 quyền xem | EXC | [R] Trưởng phòng mở bảng ngân sách toàn công ty / Trần năm / số phòng khác | Bị từ chối; chỉ thấy kỳ, file mẫu, số liệu nền, đề xuất và (sau duyệt) ngân sách của phòng mình | US-06-09 AC-5; US-06-15 AC-7; US-06-10 AC-7; QĐ-100p; SoD-2 | P2 | có (4 phòng) | có (`budget-mine-versions.integration-spec.ts` +1) |
| MF4-E-037 | B1/B4 vai | EXC | [R] Super Admin / IT Admin / Người duyệt chi / trưởng phòng lập, sửa, gửi phiên bản hoặc nhập Trần năm | Bị từ chối — chỉ Finance | US-06-09 AC-13; US-06-15 AC-3; US-06-15 AC-10 | P3 | không | không thấy (không có token riêng) |
| MF4-E-038 | B5 sửa số | EXC | [R] Người duyệt chi sửa số cơ sở / dự phòng của phiên bản đang chờ | Không có thao tác — chỉ *Duyệt* hoặc *Trả về sửa* | US-06-11 AC-5; QĐ-82f; QĐ-111ad | P3 | không | không thấy |
| MF4-E-039 | B7 ghế đóng | EXC | [R] Ghế có Request đóng trước 31/12; hoặc đóng giữa năm mới | Đóng trước 31/12 ⟹ không có cam kết 01/01; đóng giữa năm mới ⟹ cam kết chỉ tới tháng đóng theo giá lúc duyệt, không quá số đã lưu | QĐ-104a; QĐ-111ak; giai-thich-flow-ngan-sach §3.2 | P3 | không | không thấy |
| MF4-E-040 | B3–B4 đổi trưởng phòng | EXC | [R] Trưởng phòng nghỉ / chuyển khi đề xuất đã nộp đang xử lý | Đề xuất đã nộp và phiên bản Finance đã lập được tiếp tục; Finance không tạo đề xuất mới thay phòng | QĐ-92d(1); US-06-10 AC-11 | P3 | không | có (`budget-proposal-succession.integration-spec.ts`) |

**Đếm MF-4:** HAPPY 17 (P1 7 · P2 5 · P3 5) · EXC 40 (P1 1 · P2 12 · P3 27) · tổng 57 · dấu vết test: có 47 / không thấy 10 (trong đó 3 ca thuộc gói SPEC chưa vào `dev`) · reviewer thêm 8 ca `[R]`.

## 7. SBF-03 — Quyền có thời hạn: hết hạn và Request tiếp tục

**Bước nghiệp vụ**

| Bước | Actor | Trạng thái | Nội dung |
| --- | --- | --- | --- |
| T1 | SaaS-Sentry (job ngày) | quyền có thời hạn còn 30 ngày | Mở cửa sổ, nhắc người giữ + trưởng phòng (SBF03§4.1–4.2) |
| T2 | Requester | cửa sổ mở | Gửi Request tiếp tục cùng quyền/gói ⟹ đi `MF-1` (SBF03§4.3–4.4) |
| T3 | SaaS-Sentry | 7 ngày trước hạn | Nhắc người giữ, trưởng phòng, IT (SBF03§5.1) |
| T4 | SaaS-Sentry (mốc ngày hết) | hết hạn ⟹ giữ quyền / hàng đợi thu hồi | Xét tình trạng Request tiếp tục; giữ quyền khi đang chờ; mở thu hồi (SBF03§4.5–4.7) |
| T5 | IT Admin phụ trách phòng | thu hồi ⟹ `SBF-18` | Thu hồi quyền hết hạn (SBF03§5.1) |

**Ca kiểm**

| ID | Flow/bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test (`origin/dev`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SBF03-H-001 | T1 cửa sổ | HAPPY | Còn 30 ngày tới ngày hết của quyền có thời hạn | Người giữ quyền và trưởng phòng mỗi người một nhắc, nêu hai lựa chọn; trưởng phòng nhận câu "Nhắc nhân viên gửi Request tiếp tục sử dụng" | QĐ-94j; FR-3.22(3); US-05-14 AC-8; DEC-1202 (C-1 = A) | P2 | không thấy trong README | có (`notification-text.clarity-renewal.spec.ts` +2) |
| SBF03-H-002 | T3 nhắc 7 ngày | HAPPY | 7 ngày trước ngày hết | Nhắc người giữ, trưởng phòng, IT: tới hạn sẽ mở thu hồi nếu chưa có Request tiếp tục được duyệt | QĐ-111l | P2 | không rõ | có (`licensing-alerts.policy.spec.ts` +9) |
| SBF03-H-003 | T2 gửi | HAPPY | Người giữ gửi Request tiếp tục trong cửa sổ, đúng quyền + gói, Thời gian dùng hợp lệ | Request mới liên kết Request cũ, không sửa Request cũ, không tự kéo dài; đi `MF-1` (không GH-1, không đếm GH-2) | QĐ-111l; FR-3.22(2); QĐ-116d; US-05-14 | P2 | không rõ | không thấy |
| SBF03-H-004 | T4 duyệt trước hạn | HAPPY | Request tiếp tục được duyệt trước ngày hết | IT kéo dài; ngày kết thúc mới nối tiếp; giữ seat, không thu hồi; cửa sổ nhắc bắt đầu lại theo ngày mới | QĐ-111l; QĐ-108a; ADR-04 | P2 | không | có (`request-status-rules-related.policy.spec.ts` +2) |
| SBF03-H-005 | T4 đang chờ | HAPPY | Request tiếp tục còn chờ tại ngày hết, sau đó được duyệt | Giữ quyền tới khi có quyết định; bước chờ vẫn nhắc SLA; IT không mua trước khi duyệt; duyệt ⟹ tiếp tục theo bản ghi mới | QĐ-94c(4); SBF03§5.1 | P3 | không | có (`renewal-request.integration-spec.ts` +1) |
| SBF03-H-006 | T4–T5 để hết hạn | HAPPY | Không gửi Request tiếp tục | Tới ngày hết vào hàng đợi thu hồi; IT phụ trách phòng (hoặc người làm thay) mở và thu hồi qua `SBF-18` | QĐ-100b; QĐ-120o(1) | P2 | không rõ | có (`renewal-adjustment-alerts.policy.spec.ts` +9) |
| SBF03-H-007 | T2 tiền F-1 | HAPPY | `K2`: quyền cũ hết 15/03 đã tính tháng 3, Request tiếp tục 3 tháng từ 16/03 | Số tiền = 1.800.000 (T4–T6, giá 600.000); tháng ranh giới tính một lần | F1 §4.1; F1 AC-1; DEC-1203 (F-1 B) | P2 | không | không thấy — gói chưa vào `dev` |
| SBF03-E-001 | T2 cửa sổ | EXC | Gửi Request tiếp tục trước khi cửa sổ mở | 422 `RENEWAL_REQUEST.WINDOW_NOT_OPEN` kèm `opensOn` | QĐ-111l; CAT | P2 | không | có (`renewal-request.integration-spec.ts` +2) |
| SBF03-E-002 | T2 IDOR | EXC | Người không phải người giữ quyền (kể cả trưởng phòng) gửi Request tiếp tục | 403 `RENEWAL_REQUEST.NOT_HOLDER` (Request tiếp tục nhóm hoãn) | QĐ-103b; QĐ-118c; CAT | P2 | không | có (`renewal-request.integration-spec.ts` +1) |
| SBF03-E-003 | T2 loại quyền | EXC | Quyền *Dùng lâu dài* hoặc `K4` | Không có cửa sổ tiếp tục; 409 `RENEWAL_REQUEST.ASSIGNMENT_NOT_RENEWABLE` | QĐ-111i; SBF03§5.2 | P3 | không | có (`renewal-request.http-errors.spec.ts` +1) |
| SBF03-E-004 | T2 race | EXC | Quyền đã có Request tiếp tục đang chờ | 409 `RENEWAL_REQUEST.ALREADY_REQUESTED` | CAT | P3 | không | có (`renewal-request.http-errors.spec.ts` +1) |
| SBF03-E-005 | T2 gói khác | EXC | Muốn đổi sang gói khác khi sắp hết hạn | Request tiếp tục chỉ cùng gói; gói khác ⟹ Request cấp mới (theo `PS`: khai *thay cho*) | QĐ-94c; QĐ-96b; PS §1.4 | P3 | không | không thấy |
| SBF03-E-006 | T2 trễ | EXC | Gửi Request tiếp tục sau ngày kết thúc | Là Request mới bình thường, không dừng thu hồi | QĐ-62h; QĐ-94c(3) | P3 | không | có (`renewal-request.integration-spec.ts`) |
| SBF03-E-007 | T4 không duyệt | EXC | Request tiếp tục bị từ chối / rút / chỉ là nháp / không có | Tới ngày hết vào hàng đợi thu hồi; bản nháp không giữ quyền | QĐ-62h; QĐ-87g(4) | P2 | không | không thấy |
| SBF03-E-008 | T4 chờ rồi từ chối | EXC | Còn chờ khi hết hạn, sau đó bị từ chối/rút | Quyền đã giữ vào hàng đợi thu hồi | QĐ-94c(4) | P3 | không | có (`notification-text.absent.spec.ts` +2) |
| SBF03-E-009 | T4 trần chờ | EXC | Request tiếp tục **đứng chờ** (phòng không trưởng phòng) khi quyền tới hạn | Giữ quyền tối đa 10 ngày làm việc sau ngày hết; hết trần chưa có quyết định ⟹ mở thu hồi (chưa code — SBFREM #7) | QĐ-116q; QĐ-116bg | P3 | không | không thấy |
| SBF03-E-010 | T5 quá hạn | EXC | Việc thu hồi quá hạn thu hồi thường (mặc định 5 ngày làm việc) | Nhắc IT Admin phụ trách; mục nợ trên dashboard IT (chưa code ngoài nghỉ việc — SBFREM #7) | QĐ-116q | P3 | không | có (`inbox-mf23.policy.spec.ts` +7) |
| SBF03-E-011 | T1 cấu hình | EXC | Phòng chưa có trưởng phòng / phòng chưa có IT phụ trách | Chỉ người giữ được nhắc (không ai thay trưởng phòng); lời nhắc không gửi Super Admin | QĐ-62c; QĐ-93c; QĐ-120o(2) | P3 | có (ITO không trưởng phòng) | không thấy |
| SBF03-E-012 | T2 cấu hình | EXC | Phòng chưa có Cost Center | Request tiếp tục chỉ lưu nháp; nháp không giữ quyền | QĐ-87g(4) | P3 | không | có (`access-request.policy.spec.ts` +5) |
| SBF03-E-013 | T5 phạm vi IT | EXC | IT không phụ trách phòng bắt đầu thu hồi từ hàng đợi *quyền sắp hết hạn* | Từ chối (chỉ IT phụ trách phòng hoặc người làm thay) | QĐ-120o(1); QĐ-118d | P3 | không | có (`assignment-expiry-reminders.integration-spec.ts`) |
| SBF03-E-014 | T5 trạng thái | EXC | Đánh dấu hết hạn khi ngày kết thúc chưa qua / quyền đã kết thúc / có Request tiếp tục đang chờ | 409 `ASSIGNMENT_EXPIRY.NOT_EXPIRED` / `NOT_OPEN` / `RENEWAL_PENDING` | QĐ-94c(4); CAT | P3 | không | có (`assignment-expiry-queue.integration-spec.ts`) |
| SBF03-E-015 | T2 F-1 biên | EXC | Quyền cũ **chưa** tính tháng ranh giới (seat nền) / duyệt trễ sang tháng sau | Request tiếp tục tính từ ngày bắt đầu (không hở tháng) | F1 §6.1; F1 §6.3 | P3 | không | không thấy — gói chưa vào `dev` |
| SBF03-E-016 | T2 F-1 loại | EXC | Request tiếp tục `K1` / `K5` | Không đổi (tháng cuốn); số tiền và số 01/01 như trước gói F-1 | F1 §6.4; F1 AC-9 | P3 | không | không thấy — gói chưa vào `dev` |
| SBF03-E-017 | T4 F-1 | EXC | R2 bị từ chối/rút | R1 không trả lát tháng ranh giới; R2 không cam kết | F1 §6.5; F1 AC-10 | P3 | không | không thấy — gói chưa vào `dev` |
| SBF03-E-018 | T2 F-1 nhà thầu | EXC | Nhà thầu: R2 nằm trọn trong tháng ranh giới (16–25/03) | 0 đ cả hai năm; vẫn qua Người duyệt chi; không cam kết | F1 §6.6 | P3 | không | không thấy — gói chưa vào `dev` |
| SBF03-E-019 | T2 nghỉ dài | EXC | Người giữ đang nghỉ dài | Nhắc chạy bình thường | SBF03§4.2; SBF-02 | P3 | có (ENG5 nghỉ dài) | có (`long-leaves.http-spec.ts` +3) |
| SBF03-E-020 | T4 tiền | EXC | [R] Quyền `K2` có Request hết **đúng** ngày kết thúc (không Request tiếp tục) | Không giải phóng thêm phần nào (đã dùng tới ngày cuối); khác với thu hồi sớm (tháng sau trả ngay, tháng đang chạy trả phần vượt số ngày thật) | FR-5.8(5); QĐ-116ac; giai-thich-flow-ngan-sach §3.2 | P3 | không | có (`commitment-monthly.service.spec.ts` +7) |

**Đếm SBF-03:** HAPPY 7 (P1 0 · P2 6 · P3 1) · EXC 20 (P1 0 · P2 3 · P3 17) · tổng 27 · dấu vết test: có 17 / không thấy 10 (trong đó 5 ca thuộc gói SPEC chưa vào `dev`) · reviewer thêm 1 ca `[R]`.

## 8. SBF-03a — Hoàn trả quyền / không còn nhu cầu ⟹ thu hồi

**Bước nghiệp vụ**

| Bước | Actor | Trạng thái | Nội dung |
| --- | --- | --- | --- |
| R1 | Employee / Department Head | quyền đang có | Nhân viên tự hoàn trả, hoặc trưởng phòng xác nhận *không còn nhu cầu* (SBF03a§4.1–4.2) |
| R2 | SaaS-Sentry ⟹ IT Admin | mở/thêm lý do tác vụ thu hồi ⟹ `SBF-18` | Gọi `SBF-18` với nguồn quyết định; thu hồi theo kiểu cấp (SBF03a§4.3) |

**Ca kiểm**

| ID | Flow/bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test (`origin/dev`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SBF03A-H-001 | R1 tự hoàn trả | HAPPY | Nhân viên hoàn trả quyền theo account của mình | Không có bước duyệt; mở tác vụ thu hồi nguồn *tự hoàn trả*; IT phụ trách phòng được báo (mã mới của gói thông báo) | QĐ-100b; US-05-13 AC-1; DEC-1202 (gói thông báo mục 5) | P1 | có (T01 ENG1·Slack, T02 ENG2·Jira) | có (`notification-text.absent.spec.ts` +3) |
| SBF03A-H-002 | R1 trưởng phòng | HAPPY | Trưởng phòng xác nhận *không còn nhu cầu* cho nhân viên phòng mình | Tác vụ thu hồi nguồn *trưởng phòng*; không phải bước duyệt | US-05-13 AC-3; US-05-13 AC-4; BR-14.1 | P2 | không | có (`return-request.integration-spec.ts`) |
| SBF03A-H-003 | R2 hoàn tất | HAPPY | IT hoàn tất thu hồi `K2` kèm ≥ 1 tệp bằng chứng | Seat về kho *Trống* kèm một trong ba nhãn; phòng thôi chịu chi phí; giải phóng cam kết còn lại; không ghi tiết kiệm | QĐ-103k; QĐ-111x; QĐ-115k; EV §3.2 P4 | P1 | có (T03 FIN2·Slack) | có (`notification-target.policy.spec.ts` +1) |
| SBF03A-H-004 | R2 K1 | HAPPY | Thu hồi `K1` | Theo checklist `K1`: tắt gia hạn + bằng chứng có tệp; người dùng phối hợp; không đặt lại mật khẩu/khóa hộp thư | QĐ-111az; R-35; EV §3.2 P7 | P2 | không | có (`provisioning-k1-checklist-grant.policy.spec.ts` +7) |
| SBF03A-E-001 | R1 quyền máy | EXC | Quyền gắn máy hiện ở *Phần mềm của tôi* | Không có nút hoàn trả | QĐ-116p | P3 | có (Office trên máy) | không thấy |
| SBF03A-E-002 | R1 cấu hình | EXC | Phòng chưa có trưởng phòng / Cost Center | Vẫn hoàn trả được | US-05-13 AC-9; FR-3.2 | P3 | có (ITO) | không thấy |
| SBF03A-E-003 | R2 nhiều nguồn | EXC | Seat đã có tác vụ thu hồi nguồn khác (ghost seat, hết hạn, nghỉ việc) | Một tác vụ nhiều lý do; cộng lý do vào tác vụ đang có | QĐ-64a; QĐ-114aj | P2 | có (ENG4 có tác vụ) | có (`provisioning-revocation-open.integration-spec.ts`) |
| SBF03A-E-004 | R1 race | EXC | Hoàn trả lần hai khi đã có yêu cầu trả đang chờ | 409 `RETURN_REQUEST.ALREADY_REQUESTED` | CAT | P3 | có (T01, T02) | có (`return-request-conditions.integration-spec.ts`) |
| SBF03A-E-005 | R1 IDOR | EXC | Người không phải người giữ / không phải trưởng phòng của người giữ / trưởng phòng phòng khác | 403 `RETURN_REQUEST.NOT_HOLDER` / `OUTSIDE_DEPARTMENT` | US-05-13; CAT | P2 | không | có (`return-request.integration-spec.ts`) |
| SBF03A-E-006 | R1 trạng thái | EXC | Quyền có Request tiếp tục đang chờ / quyền đã kết thúc | 409 `RETURN_REQUEST.RENEWAL_PENDING` / `ASSIGNMENT_NOT_RETURNABLE` | CAT | P3 | không | có (`renewal-request.integration-spec.ts`) |
| SBF03A-E-007 | R2 nhóm | EXC | Hoàn trả quyền của một người trong Request nhóm | Chỉ thu hồi người đó; thành viên khác không ảnh hưởng | QĐ-94e(1) | P3 | có (G01) | không thấy |
| SBF03A-E-008 | R2 thất bại | EXC | Tác vụ thu hồi đóng thất bại | Quyền còn hiệu lực; không báo đã hoàn trả; cần tác vụ mới | QĐ-62i | P3 | không | có (`request-status-rules-related.policy.spec.ts`) |
| SBF03A-E-009 | R2 bằng chứng | EXC | Hoàn tất thu hồi không có tệp (chỉ chữ) | 422 `EVIDENCE_FILE_REQUIRED`; không ghi gì | EV EF-01; EV EF-02; DEC-1203 | P1 | không | không thấy — gói chưa vào `dev` |
| SBF03A-E-010 | R2 phạm vi IT | EXC | IT không phụ trách phòng người giữ hoàn tất thu hồi | 403 `PROVISIONING.NOT_IN_CHARGE` | QĐ-118d; QĐ-118g | P2 | có | có (`expiry-queue.service.spec.ts` +12) |
| SBF03A-E-011 | R2 quá hạn | EXC | Tác vụ thu hồi quá hạn thu hồi thường 5 ngày làm việc | Chỉ nhắc IT phụ trách (chưa code — SBFREM #7) | QĐ-116q | P3 | không | không thấy |

**Đếm SBF-03a:** HAPPY 4 (P1 2 · P2 2 · P3 0) · EXC 11 (P1 1 · P2 3 · P3 7) · tổng 15 · dấu vết test: có 10 / không thấy 5 (trong đó 1 ca thuộc gói SPEC chưa vào `dev`).

## 9. SBF-07a — Chi tiêu / quyền ngoài quy trình: theo dõi

**Bước nghiệp vụ**

| Bước | Actor | Trạng thái | Nội dung |
| --- | --- | --- | --- |
| O1 | SaaS-Sentry | `SBF-08` xác minh ngoài quy trình | Chống trùng theo (nhà cung cấp, tài khoản); NCC ngoài/trong danh mục (SBF07a§4.1–4.3) |
| O2 | IT Admin (+ Finance) | hồ sơ mở | Điều tra người dùng, người trả, phòng dùng, tài sản công ty (SBF07a§4.4–4.5) |
| O3 | Finance | hồ sơ mở | Ghi phần đã chi (chỉ khi có chứng từ) (SBF07a§4.6) |
| O4 | IT Admin | hồ sơ mở ⟹ đóng | Báo nhầm / chỉ báo cáo / chờ Request cấp mới / đã thu hồi (SBF07a§4.7–4.9) |

**Ca kiểm**

| ID | Flow/bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test (`origin/dev`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SBF07A-H-001 | O1 mở hồ sơ | HAPPY | `SBF-08` xác minh tài khoản ngoài quy trình, chưa có hồ sơ của cặp (NCC, tài khoản); NCC trong danh mục | Mở một hồ sơ; không tạo bản ghi phát hiện theo NCC; đi thẳng tới điều tra; mọi IT thấy hàng đợi | QĐ-98h; QĐ-33c; QĐ-118c | P2 | không (seed bỏ dữ liệu ngoài quy trình) | có (`inbox-mf23.policy.spec.ts` +4) |
| SBF07A-H-002 | O1 NCC ngoài danh mục | HAPPY | NCC chưa duyệt | Tạo/cập nhật bản ghi phát hiện theo NCC (tối đa một mở mỗi NCC), là *cần xem xét*; mức nhạy cảm từ hồ sơ IT, ≥ 5 nhân viên ⟹ cao | INV-13; FR-6.8; SoD-6 | P3 | không | không thấy |
| SBF07A-H-003 | O3 ghi tiền | HAPPY | Finance ghi phần đã chi có chứng từ | Thực chi như đã nhận vào Cost Center phòng dùng; không có bước duyệt; vào mẫu số `KPI-1` và báo cáo kỳ | QĐ-114aa; QĐ-34b; QĐ-103m | P2 | không | có (`out-of-process-case-spend.integration-spec.ts`) |
| SBF07A-H-004 | O4 đã thu hồi | HAPPY | IT dừng/hủy gói ở NCC rồi ghi kết cục *đã thu hồi* kèm *đã hủy gia hạn/thanh toán* + tệp bằng chứng | Hồ sơ đóng; không tạo tác vụ `SBF-18` thật; chỉ cho tài sản công ty | QĐ-114aa; QĐ-114ar; EV §3.2 O1 | P2 | không | có (`out-of-process-case.policy.spec.ts` +1) |
| SBF07A-H-005 | O4 báo nhầm | HAPPY | IT hoặc Finance kết luận *báo nhầm* | Đóng kèm lý do bắt buộc | QĐ-114aa | P3 | không | có (`out-of-process-case.policy.spec.ts` +7) |
| SBF07A-H-006 | O4 chỉ báo cáo | HAPPY | Tài khoản riêng, không thuộc email/workspace công ty | Đóng mức báo cáo; phần đã chi vẫn báo cáo; người dùng + trưởng phòng phòng dùng được báo | QĐ-103m; QĐ-103y(3) | P3 | không | có (`out-of-process-case.policy.spec.ts` +5) |
| SBF07A-H-007 | O4 Request cấp mới | HAPPY | Người dùng đã gửi Request cấp mới qua `MF-1` và được duyệt | Dùng chính thức theo `MF-1`; không thu hồi | QĐ-103y(3); QĐ-103m | P3 | không | không thấy |
| SBF07A-E-001 | O1 lặp | EXC | Phát hiện lặp cùng (NCC, tài khoản) khi đã có hồ sơ mở | Chỉ gắn bằng chứng + nguồn; không thông báo / hạn mới | QĐ-98h | P2 | không | có (`out-of-process-case.policy.spec.ts` +2) |
| SBF07A-E-002 | O3 vai | EXC | Người không phải Finance ghi phần đã chi | 403 `OUT_OF_PROCESS_CASE.FINANCE_ONLY` | QĐ-114aa | P2 | không | có (`vendor-account-review.integration-spec.ts`) |
| SBF07A-E-003 | O4 vai | EXC | Người không phải IT Admin ghi *đã thu hồi* | 403 `OUT_OF_PROCESS_CASE.IT_ADMIN_ONLY` | QĐ-114aa | P3 | không | có (`vendor-account-review.integration-spec.ts`) |
| SBF07A-E-004 | O4 phạm vi IT | EXC | IT không phụ trách phòng (không làm thay) ghi kết cục; dòng chưa khớp danh tính | Ghi chỉ IT phụ trách phòng hoặc người làm thay; dòng chưa khớp danh tính ⟹ mọi IT Admin | QĐ-118d; QĐ-114j | P3 | không | không thấy |
| SBF07A-E-005 | O4 tài sản | EXC | Ghi *đã thu hồi* cho tài khoản không phải tài sản công ty | 422 `OUT_OF_PROCESS_CASE.REVOKE_NOT_ALLOWED` | QĐ-103y(3) | P3 | không | có (`out-of-process-case.policy.spec.ts` +1) |
| SBF07A-E-006 | O4 bằng chứng | EXC | *Đã thu hồi* thiếu `renewalCancelled` / thiếu tệp | `REVOKE_EVIDENCE_MISSING` / `EVIDENCE_FILE_REQUIRED` (`documentIds`, `PURCHASE_DOCUMENT`); `FALSE_ALARM` + `[]` ⟹ 200 | EV §3.2 O1; EV EF-O | P3 | không | có (`out-of-process-case.policy.spec.ts` +1) |
| SBF07A-E-007 | O3 không chứng từ | EXC | IT tìm ra tài khoản nhưng công ty không có hóa đơn/khoản thẻ | Không ghi số tiền; đóng mức báo cáo lý do *không có khoản chi của công ty*; vẫn xét nhánh thu hồi | QĐ-114g (R-45) | P3 | không | có (`out-of-process-case.policy.spec.ts` +1) |
| SBF07A-E-008 | O3 cấu hình | EXC | Không xác định được phòng / phòng chưa có Cost Center | Dòng *Chưa phân bổ Cost Center* kèm lý do; không hồi tố | QĐ-87d; QĐ-88a; QĐ-50c | P3 | không | có (`employee-import-row-validation-parity.policy.spec.ts` +25) |
| SBF07A-E-009 | O3 bất đồng | EXC | Finance và IT không thống nhất phòng chịu; khoản dùng chung nhiều phòng | Finance quyết một phòng, ghi lý do, không chia tỷ lệ; IT ghi ý kiến | QĐ-96j(4); QĐ-100ae | P3 | không | không thấy |
| SBF07A-E-010 | O3 trạng thái | EXC | Ghi tiền lần hai / báo nhầm cho ca đã ghi tiền / thao tác trên ca đã đóng / phần mềm không có NCC | 409 `SPEND_ALREADY_RECORDED` / 422 `SPEND_RECORDED` / 409 `ALREADY_CLOSED` / 422 `NO_VENDOR` | CAT | P3 | không | có (`out-of-process-case-spend.integration-spec.ts`) |
| SBF07A-E-011 | O2 khớp thấp | EXC | Khớp tin cậy thấp chưa xác nhận | Chưa kết luận được | SBF07a§4.4 | P3 | không | không thấy |
| SBF07A-E-012 | O1 thời gian | EXC | Hồ sơ mở quá 90 ngày | Vẫn mở; không ai tự đóng theo thời gian; hệ thống không tự chặn ứng dụng | SoD-6; SBF07a§4.3 | P3 | không | có (`expiry-system-revocation.integration-spec.ts` +2) |
| SBF07A-E-013 | O1 mở lại | EXC | NCC xuất hiện lại sau khi đóng *báo nhầm* / sau khi đóng do thu hồi / khoản chi mới sau *chỉ ghi phần đã chi* | Mở lại bản ghi (sau thu hồi kèm cờ tái xuất hiện, nâng rủi ro); khoản chi mới mở lại hồ sơ | SBF07a§4.3; QĐ-106j | P3 | không | có (`vendor-account-review-sightings.integration-spec.ts`) |

**Đếm SBF-07a:** HAPPY 7 (P1 0 · P2 3 · P3 4) · EXC 13 (P1 0 · P2 2 · P3 11) · tổng 20 · dấu vết test: có 15 / không thấy 5 (trong đó 0 ca thuộc gói SPEC chưa vào `dev`).

## 10. SBF-11 — Chốt chi phí, rà soát và điều chỉnh ngân sách trong năm

**Bước nghiệp vụ**

| Bước | Actor | Trạng thái | Nội dung |
| --- | --- | --- | --- |
| C1 | SaaS-Sentry (mốc ngày làm việc thứ 5) | tháng trước chưa chốt | Gom hóa đơn đã ký, quy chi phí theo seat, dòng kho (SBF11§4.1–4.3) |
| C2 | Finance | — | Ghi khoản chi phí phần mềm nội bộ (SBF11§4.2) |
| C3 | SaaS-Sentry ⟹ Finance | ảnh chụp ⟹ ký đóng tháng | Số ảnh chụp, dự kiến cuối năm, đèn; Finance phát hành + ký (SBF11§4.4–4.5) |
| C4 | Department Head ⟹ Finance | tháng 3/6/9 | Giải trình đèn; Finance ký biên bản quý (SBF11§4.6–4.7) |
| C5 | Finance ⟹ Spending Approver | điều chỉnh `PENDING` ⟹ duyệt / từ chối | Bổ sung / Chuyển / Trả lại / Giảm Trần năm (SBF11§5.1) |
| C6 | SaaS-Sentry | lần chạy độc lập | Ngưỡng 80/100 %, dòng kho vượt Dự phòng kho (SBF11§5.1) |

**Ca kiểm**

| ID | Flow/bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test (`origin/dev`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SBF11-H-001 | C1 chốt tháng | HAPPY | Ngày làm việc thứ 5 của tháng | Chốt số tháng trước: hóa đơn đã ký vào tháng kỳ dịch vụ; `K2` seat đã gán ⟹ seat-tháng × giá tháng VND cho phòng người giữ (tháng gán/thu hồi giữa chừng theo ngày) | QĐ-111ae; QĐ-111w; QĐ-103r; US-12-14 | P2 | có (`seat_month_runs` đã đóng) | có (`seat-month-cost.spec.ts` +33) |
| SBF11-H-002 | C1 dòng kho | HAPPY | Seat *Trống*, lô `DEVICE_KEY`, khóa thay thế, hóa đơn kho lệch | Dòng *Chưa phân bổ — kho dùng chung* bốn dòng con; không trừ ngân sách phòng nào | QĐ-115l; QĐ-116aj; US-12-20 | P2 | có | không thấy |
| SBF11-H-003 | C3 ảnh chụp | HAPPY | Finance phát hành ảnh chụp tháng và ký đóng kỳ | Ảnh chụp không sửa: ngân sách hiệu lực, thực chi, cam kết, còn lại (trừ chi phí đang chạy), dự kiến cuối năm, đèn; chỉ Finance ký; trưởng phòng thấy số phòng mình | QĐ-111ae; QĐ-111ai; QĐ-116at; QĐ-116af | P2 | không (đèn kỳ chốt không dựng được) | có (`notification-target.policy.spec.ts` +4) |
| SBF11-H-004 | C4 quý | HAPPY | Kỳ tháng 3/6/9: phòng *Vàng/Đỏ/Dưới mức* có trưởng phòng | Yêu cầu giải trình hạn 5 ngày làm việc; Finance ký biên bản; báo Người duyệt chi | QĐ-111ah; QĐ-114aq | P3 | không | có (`budget-review-explanation.integration-spec.ts`) |
| SBF11-H-005 | C5 điều chỉnh | HAPPY | Finance lập điều chỉnh (*Bổ sung / Chuyển / Trả lại / Giảm Trần năm*) khi kỳ đã khóa, Người duyệt chi duyệt | Ngân sách hiệu lực = phiên bản + điều chỉnh đã duyệt; kiểm ngân sách `MF-1` dùng ngay | QĐ-111ag; FR-5.18; US-06-20 | P1 | có (ENG bổ sung 5 tr `PENDING`; chuyển ENG ⟹ DES `APPROVED`) | không thấy |
| SBF11-H-006 | C5 từ chối | HAPPY | Người duyệt chi từ chối điều chỉnh | Ngân sách hiệu lực giữ nguyên; Request vượt dự phòng vẫn bị chặn | SBF11§5.1; QĐ-97c | P2 | có thể demo (ENG `PENDING`) | không thấy |
| SBF11-H-007 | C6 ngưỡng | HAPPY | Phần đã dùng vượt 80 % / 100 % số cơ sở | Báo trưởng phòng + Finance một lần mỗi lần vượt; vượt lại sau điều chỉnh thì báo lại; không chặn | QĐ-111af | P2 | không rõ | có (`budget-threshold-alert.integration-spec.ts`) |
| SBF11-H-008 | C6 dòng kho | HAPPY | Lũy kế bốn dòng con vượt Dự phòng kho dùng chung | Cảnh báo Finance | QĐ-116aj; QĐ-104i | P3 | không rõ | có (`budget-review-signature.integration-spec.ts`) |
| SBF11-H-009 | C2 nội bộ | HAPPY | Finance ghi khoản chi phí phần mềm nội bộ của tháng | Vào đúng một Cost Center, không cần hóa đơn/thuê bao/NCC; vào thực chi + ảnh chụp (chưa code — SBFREM #9) | QĐ-49g; US-12-11 | P3 | không | không thấy |
| SBF11-H-010 | C5 đổi CC | HAPPY | Phòng đổi sang Cost Center mới giữa năm | Finance lập *Chuyển* phần còn lại + cam kết đang giữ sang CC mới; seat-tháng sau ngày đổi tiêu cam kết ở CC mới | QĐ-111bh; QĐ-116ai | P3 | không | không thấy |
| SBF11-H-011 | C3 đèn | HAPPY | [R] Hệ thống tính dự kiến cuối năm và đèn ở kỳ chốt | *Đỏ*: dự kiến > cơ sở + dự phòng · *Vàng*: dự kiến > cơ sở hoặc tốc độ chi > 110 % lịch · *Dưới mức*: từ tháng 6, dự kiến < 70 % cơ sở · còn lại *Xanh*; ngưỡng cố định, không phải tham số | FR-5.17(4); QĐ-111ai; POL-MF4 (9); giai-thich-flow-ngan-sach §5.2 | P2 | không (đèn kỳ chốt không dựng được) | có (`budget-targets.spec.ts` +2) |
| SBF11-H-012 | C5 điều chỉnh | HAPPY | [R] Điều chỉnh được duyệt | Chỉ đổi **số cơ sở**, dự phòng giữ nguyên; phiên bản gốc giữ làm mốc; trưởng phòng thấy số hiệu lực của phòng mình | POL-MF4 (10); US-06-09 AC-35; US-06-20 AC-7; QĐ-111ag | P3 | có (ENG ⟹ DES `APPROVED`) | có (`budget-adjustment.policy.spec.ts` +1) |
| SBF11-E-001 | C3 trạng thái | EXC | Đóng tháng chưa kết thúc / seat-tháng chưa tính xong / năm không có ngân sách hiệu lực | 422 `BUDGET_REVIEW.MONTH_NOT_ENDED` / 409 `SEAT_MONTHS_NOT_READY` / 422 `NO_BUDGET_FOR_YEAR`; chưa đóng gì | CAT; QĐ-111ae | P3 | không | có (`budget-review.integration-spec.ts`) |
| SBF11-E-002 | C3 đã ký | EXC | Ký kỳ đã ký | 409 `BUDGET_REVIEW.ALREADY_SIGNED` | CAT | P3 | không | có (`budget-review-signature.integration-spec.ts`) |
| SBF11-E-003 | C3 hóa đơn muộn | EXC | Hóa đơn tới sau ảnh chụp tháng | Vẫn ghi; ảnh chụp đã phát hành không đổi; hiện *thay đổi sau ảnh chụp* ở ảnh sau | QĐ-62m; QĐ-111ae | P3 | không | không thấy |
| SBF11-E-004 | C3 thứ tự | EXC | Chốt tháng không theo thứ tự | Cho phép (không bắt theo thứ tự) | QĐ-114aq | P3 | không | không thấy |
| SBF11-E-005 | C1 ngoại lệ | EXC | Kỳ thuê bao / Request đã cấp chưa có hóa đơn được ký; hóa đơn bị trả chưa nộp lại | Cờ *kỳ này chưa có hóa đơn*, ngoại lệ đang mở; không chặn chốt | QĐ-111x | P3 | không | có (`purchase-invoice-missing-periods-query.service.spec.ts` +4) |
| SBF11-E-006 | C4 chưa giải trình | EXC | Finance ký quý khi còn phòng chưa giải trình | Được ký; phòng ghi *chưa giải trình*; quá hạn nhắc ở ngày hạn rồi mỗi Thứ Hai | QĐ-111ah; R-10 | P3 | không | có (`budget-review-explanation.policy.spec.ts` +1) |
| SBF11-E-007 | C4 không trưởng phòng | EXC | Phòng chưa có trưởng phòng ở kỳ quý | Không bắt giải trình; biên bản ghi *phòng chưa có trưởng phòng* | QĐ-111ah | P3 | có (ITO) | có (`routing.policy.spec.ts` +28) |
| SBF11-E-008 | C4 sai dòng | EXC | Giải trình dòng không yêu cầu (xanh, kỳ tháng, quý đã ký) / Cost Center không phải của mình | 422 `BUDGET_REVIEW.EXPLANATION_NOT_REQUIRED` / 403 `BUDGET.NOT_YOUR_COST_CENTER` | CAT | P3 | không | có (`budget-review-explanation.integration-spec.ts`) |
| SBF11-E-009 | C4 tháng 12 | EXC | Kỳ chốt tháng 12 | Chỉ chốt số, không rà soát quý (đóng năm 01/01 thay thế) | QĐ-116bc | P3 | không | không thấy |
| SBF11-E-010 | C5 chưa khóa | EXC | Lập/duyệt điều chỉnh khi kỳ lập ngân sách của năm chưa khóa | 409 `BUDGET_ADJUSTMENT.CYCLE_NOT_LOCKED` | QĐ-114a | P2 | không | có (`budget-adjustment.integration-spec.ts`) |
| SBF11-E-011 | C5 trần | EXC | Bổ sung / Giảm Trần năm vượt phần chưa phân bổ dưới Trần − Dự phòng kho | 422 `BUDGET_ADJUSTMENT.OVER_UNALLOCATED` | QĐ-116ao; QĐ-111ag | P2 | không | có (`budget-adjustment.policy.spec.ts` +1) |
| SBF11-E-012 | C5 sàn | EXC | *Trả lại* / *Chuyển* làm số cơ sở phòng nguồn < dự kiến cuối năm | 422 `BUDGET_ADJUSTMENT.BELOW_FORECAST_FLOOR`; *Chuyển* do đổi CC được miễn | QĐ-116ao; R-40 | P3 | không | có (`budget-adjustment.policy.spec.ts` +2) |
| SBF11-E-013 | C5 vượt nguồn | EXC | *Trả lại/Chuyển* lấy quá base nguồn; *Chuyển* do đổi CC lấy quá phần còn lại | 422 `OVER_BASE` / `OVER_REMAINING` | CAT; QĐ-116ai | P3 | không | có (`budget-adjustment.integration-spec.ts`) |
| SBF11-E-014 | C5 không ngân sách | EXC | Cost Center chưa có ngân sách năm / đang có đề xuất chờ dựng | 422 `BUDGET_ADJUSTMENT.NO_BUDGET` / 409 `BUDGET_IN_PREPARATION` | CAT | P3 | không | có (`budget-adjustment.integration-spec.ts`) |
| SBF11-E-015 | C5 race | EXC | Quyết điều chỉnh đã quyết | 409 `BUDGET_ADJUSTMENT.ALREADY_DECIDED` | CAT | P3 | có (chuyển `APPROVED`) | có (`budget-adjustment-decision.integration-spec.ts` +1) |
| SBF11-E-016 | C5 vai | EXC | Chưa có Người duyệt chi dùng được / người gọi không phải Người duyệt chi / Người duyệt chi là bên liên quan | Chờ có kiểm soát, Super Admin cảnh báo / 403 `NOT_SPENDING_APPROVER` / 403 `CONFLICT_OF_INTEREST` | QĐ-93d; CAT | P3 | không | có (`budget.policy.spec.ts` +1) |
| SBF11-E-017 | C6 giảm cơ sở | EXC | *Trả lại* / phòng nguồn của *Chuyển* sau điều chỉnh vượt 80/100 % số cơ sở mới | Báo như một lần vượt | QĐ-114y | P3 | không | không thấy |
| SBF11-E-018 | C3 thuế | EXC | Thuế làm phòng vượt cả dự phòng | Cờ *vượt ngân sách* cho Finance và trưởng phòng; không chặn; Request mới của phòng bị chặn ở `MF-1` | QĐ-97d; QĐ-97c | P3 | không | có (`access-request.policy.spec.ts` +24) |
| SBF11-E-019 | C1 kết thúc sớm | EXC | Quyền kết thúc sớm | Phần cam kết còn lại trả theo tháng lịch (tháng đã bắt đầu vẫn tính); chỉ dòng kho tính theo ngày | QĐ-114w; QĐ-111x | P3 | không | không thấy |
| SBF11-E-020 | C1 điều chuyển | EXC | Người giữ seat chuyển phòng | Phí seat trong ân hạn là thực chi phòng mới theo seat-tháng; cam kết quyền cũ giải phóng ngay ngày hiệu lực | QĐ-111bg | P3 | có (ITO1) | có (`seat-release.policy.spec.ts` +3) |
| SBF11-E-021 | C1 K2 dư | EXC | Cam kết `K2` vượt seat-ngày thực của tháng | Cuối tháng tự giải phóng phần dư; chốt tháng 12 (kể cả lượt chạy trong tháng 1) dọn phần dư năm cũ ở *điều chỉnh kỳ trước* | QĐ-116ac; QĐ-120e(1) | P3 | không | không thấy |
| SBF11-E-022 | C1 lô K4 | EXC | Lô `K4` mua cho Request | Chia u = A ÷ n theo chi phí thực chịu; phòng chịu u × số người nhận; license dư vào dòng kho một lần ở tháng hóa đơn lô; cấp license dư lần đầu ⟹ phòng nhận chịu u | QĐ-120a; QĐ-116am; QĐ-117j; QĐ-117n | P3 | không | không thấy |
| SBF11-E-023 | C1 cấu hình | EXC | Phòng chưa có Cost Center hiện hành / quyền theo vai của Người duyệt chi / `K1` mua mà cấp thất bại | Dòng *Chưa phân bổ Cost Center* kèm lý do, không hồi tố | QĐ-87d; QĐ-104g; QĐ-104k | P3 | không | không thấy |
| SBF11-E-024 | C3 đèn biên | EXC | [R] Kỳ chốt trước tháng 6, phòng có dự kiến < 70 % cơ sở | Không bật *Dưới mức* | FR-5.17(4); POL-MF4 (9) | P3 | không | có (`budget-targets.spec.ts` +2) |
| SBF11-E-025 | C5 kiểm lại | EXC | [R] Hai *Bổ sung* đang chờ, cộng lại vượt phần chưa phân bổ | Duyệt cái đầu được; cái sau bị từ chối lúc duyệt (`OVER_UNALLOCATED`) theo số hôm đó | US-06-20 AC-8; QĐ-111ag | P3 | không | có (`budget-adjustment.policy.spec.ts` +1) |
| SBF11-E-026 | C5 SoD | EXC | [R] Finance (người lập điều chỉnh) gọi duyệt điều chỉnh | Bị từ chối (`SoD-8`) | US-06-20 AC-9; SoD-8 | P3 | không | có (`budget.policy.spec.ts` +2) |

**Đếm SBF-11:** HAPPY 12 (P1 1 · P2 6 · P3 5) · EXC 26 (P1 0 · P2 2 · P3 24) · tổng 38 · dấu vết test: có 25 / không thấy 13 (trong đó 0 ca thuộc gói SPEC chưa vào `dev`) · reviewer thêm 5 ca `[R]`.

## 11. SBF-11a — Đối chiếu hóa đơn và xử lý sai lệch

**Bước nghiệp vụ**

| Bước | Actor | Trạng thái | Nội dung |
| --- | --- | --- | --- |
| D1 | SaaS-Sentry | hóa đơn `CONFIRMED` lệch | Mở hồ sơ sai lệch, giữ cả hai giá trị (SBF11a§4.1) |
| D2 | Finance + IT Admin | hồ sơ mở ⟹ đóng | Điều tra nguyên nhân, đóng kèm quyết định (SBF11a§5.1) |

**Ca kiểm**

| ID | Flow/bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test (`origin/dev`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SBF11A-H-001 | D1 mở | HAPPY | Hóa đơn đã ký lệch số lượng / đơn giá theo tiền ghi trên hóa đơn | Mở hồ sơ giữ cả hai giá trị; hóa đơn vẫn là thực chi như đã nhận; không tự sửa thuê bao/hóa đơn | QĐ-99j; QĐ-34b; QĐ-117l(1) | P2 | không thấy trong README | có (`inbox-mf23.policy.spec.ts` +5) |
| SBF11A-H-002 | D1 K2 ngưỡng | HAPPY | Hóa đơn `K2` có tiền hàng chưa thuế lệch số kỳ vọng > 5 % | Mở hồ sơ bất kể nguyên nhân (kể cả tỷ giá/phí thẻ) | QĐ-116ak; QĐ-117l(2); QĐ-120b | P3 | không | không thấy |
| SBF11A-H-003 | D2 chưa ghi thuê bao | HAPPY | Nguyên nhân: mua đã duyệt chưa ghi thuê bao | IT cập nhật thuê bao theo căn cứ; Finance đính chứng từ; đóng | QĐ-62b | P3 | không | không thấy |
| SBF11A-H-004 | D2 NCC tính sai | HAPPY | Nguyên nhân: NCC tính sai | Ghi lỗi tính tiền kèm ghi chú; đóng; điều chỉnh đến sau bằng hóa đơn mới | QĐ-34a; SBF11a§5.1 | P3 | không | không thấy |
| SBF11A-H-005 | D2 nghi ngoài quy trình | HAPPY | Nguyên nhân nghi tài khoản ngoài quy trình | Finance đóng lý do *chuyển `SBF-08`*, ghi số chênh > 0 | QĐ-114aa; QĐ-114ar | P3 | không | không thấy |
| SBF11A-E-001 | D1 dưới ngưỡng | EXC | Hóa đơn `K2` lệch số kỳ vọng ≤ 5 % | Không mở hồ sơ; phần lệch vào *Chênh lệch hóa đơn kho* ở tháng Finance xác nhận | QĐ-115l; QĐ-116ak | P3 | không | không thấy |
| SBF11A-E-002 | D1 thuế | EXC | Lệch do thuế không khấu trừ | Vào *Chênh lệch hóa đơn kho* nhưng không tính vào ngưỡng | QĐ-120b | P3 | không | không thấy |
| SBF11A-E-003 | D1 ngoại tệ | EXC | Gói bán bằng ngoại tệ, tiền gốc khớp, chỉ chênh VND (tỷ giá/phí thẻ) | Không mở theo vế (1); `K2` quá ngưỡng vẫn mở theo vế (2), đóng lý do *Chênh tỷ giá/phí thẻ — đã cập nhật giá dòng*; `K1`/`K4` không mở | QĐ-111an; R-44; QĐ-117l | P3 | không | không thấy |
| SBF11A-E-004 | D2 chưa rõ | EXC | Chưa xác minh được nguyên nhân | Hồ sơ mở chờ chứng từ; kỳ vẫn khép; hiện là ngoại lệ đang mở | US-07-07 | P3 | không | có (`invoice-discrepancy.integration-spec.ts`) |
| SBF11A-E-005 | D2 dữ liệu | EXC | Đóng *nghi ngoài quy trình* với số chênh ≤ 0 / chênh âm | 422 `INVOICE_DISCREPANCY.DIFFERENCE_INVALID` | QĐ-114aa; CAT | P3 | không | có (`invoice-discrepancy-closure.policy.spec.ts` +2) |
| SBF11A-E-006 | D2 race | EXC | Đóng hồ sơ đã đóng / hai người đóng đồng thời | 409 `INVOICE_DISCREPANCY.ALREADY_CLOSED` | CAT | P3 | không | có (`invoice-discrepancy.integration-spec.ts`) |
| SBF11A-E-007 | D2 vai | EXC | Người không phải Finance đóng hồ sơ | Từ chối — mọi hồ sơ do Finance đóng (người đóng không buộc khác người ký) | SBF11a§5.2; QĐ-114aa | P3 | không | có (`invoice-discrepancy.integration-spec.ts`) |

**Đếm SBF-11a:** HAPPY 5 (P1 0 · P2 1 · P3 4) · EXC 7 (P1 0 · P2 0 · P3 7) · tổng 12 · dấu vết test: có 5 / không thấy 7 (trong đó 0 ca thuộc gói SPEC chưa vào `dev`).

## 12. SBF-15 — Đánh giá phần mềm mới (case B) và đưa vào danh mục

**Bước nghiệp vụ**

| Bước | Actor | Trạng thái | Nội dung |
| --- | --- | --- | --- |
| A1 | IT Admin phụ trách phòng người xin | `AWAITING_IT_ASSESSMENT` | Đánh giá ứng dụng/gói, mức kiểm soát, giá VND (SBF15§4.1) |
| A2 | IT Admin | checklist | Checklist tất cả *Có* mới kết luận đạt (SBF15§4.2) |
| A3 | IT Admin | kết luận | Nội bộ / trả phí / không đủ điều kiện; cổng mức kiểm soát (SBF15§4.3–4.4) |
| A4 | IT Admin | ⟹ `MF-1` chặng tiền / danh mục | Hồ sơ mục danh mục; tạo ứng dụng + gói sau duyệt chi (SBF15§4.5) |

**Ca kiểm**

| ID | Flow/bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test (`origin/dev`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SBF15-H-001 | A1–A3 trả phí | HAPPY | IT phụ trách đánh giá đủ, giá VND có hiệu lực, checklist tất cả *Có*, kiểm soát *Đầy đủ* | Kết luận trả phí; Request mang số tiền sang chặng tài chính `MF-1` | QĐ-111a; FR-3.19; QĐ-118g; US-05-06 | P1 | có (R10, R11 chờ) | có (`access-request-assessor-in-charge.integration-spec.ts` +3) |
| SBF15-H-002 | A3 nội bộ | HAPPY | Kết luận nội bộ (`K5`) | Một thao tác tạo ứng dụng + gói `K5`, nhóm chức năng bắt buộc, tick danh sách phòng; không Người duyệt chi, không cam kết | QĐ-111f; QĐ-111g; QĐ-111c | P3 | không | có (`access-request-internal-registration.integration-spec.ts`) |
| SBF15-H-003 | A1 rút gọn | HAPPY | Case B rút gọn: ứng dụng đã có, gói chưa có | IT chỉ đánh giá gói (điều khoản, giá, kiểu cấp) | QĐ-111a | P2 | không | có (`proposal-case-b.integration-spec.ts`) |
| SBF15-H-004 | A3 một phần | HAPPY | Mức kiểm soát *Một phần* | Đi tiếp; Người duyệt chi thấy mức kiểm soát + rủi ro; cổng không trao thẩm quyền chi cho IT | FR-1.9; QĐ-58d | P3 | không | có (`application-intake-http.integration-spec.ts` +5) |
| SBF15-H-005 | A4 danh mục | HAPPY | Sau khi Người duyệt chi duyệt chi | IT phụ trách tạo ứng dụng + gói một thao tác, tick *thêm vào danh sách phòng*; không đòi Business Owner | FR-3.4(c); BR-MF1-04; QĐ-111f | P2 | không | có (`application-state.policy.spec.ts` +4) |
| SBF15-H-006 | A1 Thời gian dùng | HAPPY | IT kết luận kiểu cấp khác số tháng người xin nhập | IT chỉnh Thời gian dùng theo kiểu cấp (`K1` năm ⟹ 12; `K4 ACCOUNT` ⟹ bỏ); người xin được báo | QĐ-116h | P3 | không rõ | không thấy |
| SBF15-H-007 | danh sách phòng | HAPPY | Trưởng phòng đề xuất thêm mục đã có trong danh mục vào danh sách phòng | IT phụ trách chấp nhận (tự thêm) hoặc từ chối kèm lý do | QĐ-110s; QĐ-110t; QĐ-111c | P2 | có (PENDING 2, ACCEPTED 2, REJECTED 1) | có (`department-software-notice.service.spec.ts` +4) |
| SBF15-E-001 | A2 checklist | EXC | Checklist đánh giá có mục *Không* | Khóa kết luận đạt; chỉ từ chối/trả về, lý do tự điền; không tới Người duyệt chi | QĐ-111ap; FR-8.13 | P1 | có (R12, R13) | có (`request-status-rules.policy.spec.ts` +2) |
| SBF15-E-002 | A3 kiểm soát | EXC | Mức kiểm soát *Không kiểm soát được* | IT từ chối kèm lý do + gợi ý thay thế: 409 `ASSESSMENT.CONTROL_LEVEL_UNCONTROLLABLE` | FR-1.9; US-05-18 | P2 | không | có (`access-request-control-gate.integration-spec.ts` +3) |
| SBF15-E-003 | A1 giá | EXC | Chưa có giá/báo giá hợp lệ | Ở lại bước đánh giá (`ASSESSMENT.INCOMPLETE`); không coi là miễn phí; thiếu giá không phải lý do từ chối | QĐ-82n; FR-3.19 | P2 | không | có (`access-request-new-software.integration-spec.ts` +2) |
| SBF15-E-004 | A1 giá | EXC | Báo giá không phải VND / hết hiệu lực vào ngày tính giá / kỳ hiệu lực đảo | 422 `QUOTE_PRICE_NOT_VND` / `QUOTE_NOT_IN_FORCE` / `QUOTE_PERIOD_INVALID` | QĐ-111an; CAT | P3 | không | có (`quote.service.spec.ts` +2) |
| SBF15-E-005 | A3 gói máy | EXC | Kết luận gói `K4` `DEVICE_KEY` / `DEVICE_BUNDLED` | Từ chối Request kèm hướng dẫn kích hoạt theo máy | QĐ-115q; QĐ-115r; QĐ-116h | P3 | không | có (`provisioning-task-frame.service.spec.ts` +6) |
| SBF15-E-006 | A4 trùng | EXC | IT tạo mục có tên chuẩn hóa/tên miền trùng mục đã có | Từ chối thao tác tạo kèm mục đã có; IT gắn Request vào mục đã có (*catalog-link*), Request đi như case A; ứng dụng không khớp ⟹ `CATALOG_LINK_APPLICATION_MISMATCH` | QĐ-111b; R-25 | P3 | không | có (`catalog-link.service.spec.ts` +2) |
| SBF15-E-007 | A2 trả về | EXC | IT *Trả về* ở bước đánh giá | Người xin bổ sung + gửi lại kèm ghi chú trả lời bắt buộc, hoặc rút | FR-11.2; QĐ-114q; QĐ-113d | P2 | có (R03 "Linear") | có (`assessment-checklist.integration-spec.ts`) |
| SBF15-E-008 | A1 phạm vi IT | EXC | IT không phụ trách phòng người xin đánh giá | 403 `ACCESS_REQUEST.ASSESSMENT_NOT_IN_CHARGE` | QĐ-118g | P2 | có (ITA1 vs DES) | có (`assessment-gate.service.spec.ts` +3) |
| SBF15-E-009 | A1 race | EXC | Đánh giá Request không còn ở bước đánh giá | 409 `ACCESS_REQUEST.NOT_AWAITING_ASSESSMENT` | CAT | P3 | không | có (`assessment-gate.service.spec.ts` +6) |
| SBF15-E-010 | A3 nội bộ sai đường | EXC | Bấm *Hoàn tất* cho phần mềm nội bộ / đăng ký nội bộ khi chưa phân loại nội bộ | 409 `INTERNAL_COMPLETES_BY_REGISTRATION` / `NOT_INTERNAL` | CAT; QĐ-111f | P3 | không | có (`access-request-new-software.integration-spec.ts` +1) |
| SBF15-E-011 | A3 liên lạc | EXC | Ứng dụng nhóm *Liên lạc* | Hệ thống tự áp luật chặn thu usage; không còn cờ liên lạc riêng | QĐ-111e; ADR-10 | P3 | có (Slack, Zoom) | có (`vendor-import-preview.integration-spec.ts` +1) |
| SBF15-E-012 | A4 người phụ trách | EXC | Mục cũ không có người tạo | Cờ *cần người phụ trách*; chỉ Super Admin gán; IT không tự nhận | QĐ-111g; QĐ-118f | P3 | không | có (`application-responsibility.policy.spec.ts` +11) |
| SBF15-E-013 | danh sách phòng | EXC | Đề xuất mục chưa có trong danh mục / người không phải trưởng phòng đề xuất / đề xuất trùng đang mở | `DEPARTMENT_SOFTWARE.NOT_IN_CATALOG` / từ chối / `PROPOSAL_ALREADY_OPEN` | QĐ-110t; CAT | P3 | không | có (`proposal-case-b.http-spec.ts` +3) |
| SBF15-E-014 | A1 SLA | EXC | Bước IT đánh giá quá 2 ngày làm việc | Chỉ nhắc IT phụ trách | FR-3.8; US-05-09 | P3 | không | có (`inbox.policy.spec.ts` +4) |
| SBF15-E-015 | A1 tiền | EXC | Báo giá × số người ra số quá lớn | 422 `ASSESSMENT.AMOUNT_TOO_LARGE` | CAT | P3 | không | không thấy |

**Đếm SBF-15:** HAPPY 7 (P1 1 · P2 3 · P3 3) · EXC 15 (P1 1 · P2 4 · P3 10) · tổng 22 · dấu vết test: có 20 / không thấy 2 (trong đó 0 ca thuộc gói SPEC chưa vào `dev`).

## 13. SBF-17 — Thực hiện tác vụ cấp và cấp thất bại

**Bước nghiệp vụ**

| Bước | Actor | Trạng thái | Nội dung |
| --- | --- | --- | --- |
| P1 | SaaS-Sentry | Request duyệt đủ ⟹ tác vụ cấp | Tạo tác vụ, giữ chỗ seat, báo IT phụ trách phòng người nhận; `due_on` = SLA 2 ngày làm việc (SBF17§4.1) |
| P2 | IT Admin phụ trách phòng người nhận (hoặc người làm thay) | `QUEUED` ⟹ `IN_PROGRESS` | Bấm *Cấp* = nhận tác vụ; thực hiện theo kiểu cấp (SBF17§4.1) |
| P3 | IT Admin | `IN_PROGRESS` ⟹ hoàn tất / lỗi | Hoàn tất kèm tệp bằng chứng; lỗi ⟹ thử lại / làm tay / đóng thất bại (SBF17§4.2) |
| P4 | SaaS-Sentry | hoàn tất ⟹ quyền hiệu lực | Seat *Trống* ⟹ *Đã gán*, chi phí cho phòng người nhận, trở về `MF-1` (SBF17§4.3) |

**Ca kiểm**

| ID | Flow/bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test (`origin/dev`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SBF17-H-001 | P1 tạo tác vụ | HAPPY | Request chuyển sang chờ cấp | Tạo tác vụ cấp tách khỏi quyết định; seat/license giữ chỗ suốt thời gian thực hiện kể cả khi lỗi; IT phụ trách phòng người nhận được báo | FR-2.5; US-07-01 AC-5; QĐ-114p | P1 | có (R24–R28) | có (`notification-target.recipients.policy.spec.ts` +5) |
| SBF17-H-002 | P2 nhận | HAPPY | IT bấm *Cấp* | Tự nhận tác vụ; hàng cấp hiện email công ty người nhận | QĐ-111m; QĐ-114n | P1 | có (R29, R30 `IN_PROGRESS`) | có (`access-request-internal-path.integration-spec.ts`) |
| SBF17-H-003 | P3 hoàn tất K2 | HAPPY | Hoàn tất `K2` kèm ≥ 1 tệp bằng chứng (chữ tùy chọn) | Seat dòng *Trống* ⟹ *Đã gán*; chi phí seat-tháng cho phòng người nhận từ ngày cấp theo giá tháng của dòng; Thời gian dùng bắt đầu | QĐ-90a; QĐ-103k; QĐ-115d; EV §3.2 P1 | P1 | có (R24) | có (`provisioning-grant-completion.service.spec.ts` +8) |
| SBF17-H-004 | P3 hoàn tất K1 | HAPPY | Hoàn tất `K1` với checklist `K1` đủ + tệp | Quyền `K1` hiệu lực trên email công ty của chính người dùng | QĐ-111az; QĐ-115m; EV §3.2 P3 | P1 | có (R25) | có (`provisioning-k1-checklist-grant.policy.spec.ts` +7) |
| SBF17-H-005 | P3 hoàn tất K4 | HAPPY | Hoàn tất `K4` `ACCOUNT` | Gán một license của lô cho người đó, không ghi máy; `K4` một lần vào phòng của Request | QĐ-115n; QĐ-115q; QĐ-115t | P2 | có (R26) | có (`license-lot-invoice.service.spec.ts` +17) |
| SBF17-H-006 | P3 định danh | HAPPY | Hoàn tất để trống định danh tài khoản | Hệ thống ghi email công ty của người nhận | QĐ-114n | P3 | không rõ | không thấy |
| SBF17-H-007 | P3 thử lại | HAPPY | Tác vụ lỗi, IT chọn thử lại hoặc chuyển làm tay | Tác vụ chạy lại; lỗi gần nhất vẫn lưu | SBF17§5.1; US-07-04 | P3 | không (`RETRY_SCHEDULED` không dựng được) | có (`provisioning-decision-http.integration-spec.ts` +2) |
| SBF17-H-008 | P3 kéo dài | HAPPY | Tác vụ `EXTEND` cho Request tiếp tục, có tệp | Ngày kết thúc mới nối tiếp; không cấp seat mới | QĐ-111l; EV §3.2 P2 | P2 | không | có (`provisioning-grant-completion.service.spec.ts` +12) |
| SBF17-H-009 | P1 SLA | HAPPY | Tác vụ cấp quá SLA 2 ngày làm việc tính từ quyết định duyệt cuối | Nhắc IT phụ trách (`GRANT_SLA_REMINDER`); `due_on` hiện trên tác vụ; không đổi kết cục | QĐ-94j; US-07-01 AC-19; PR #134 | P2 | không rõ (`due_on` theo seed mới) | có (`notification-text.absent.spec.ts` +3) |
| SBF17-H-010 | P2 làm thay | HAPPY | Người được Super Admin chỉ định làm thay tạm thực hiện | Thao tác mang cờ *làm thay theo chỉ định* | QĐ-118e | P3 | không | có (`notification-target.policy.spec.ts` +6) |
| SBF17-H-011 | P4 đúng nguồn quyền | HAPPY | Request xin lại đúng nguồn quyền khi chuyển phòng | Giữ nguyên seat/gói/khóa, không thao tác ở NCC; quyền cũ kết thúc lúc ghi quyền mới; không tác vụ thu hồi; quyền mới thuộc phòng mới | QĐ-110q; QĐ-116l | P1 | có (ITO1 Slack) | có (`inbox-mf23.policy.spec.ts` +19) |
| SBF17-E-001 | P3 bằng chứng | EXC | Hoàn tất thiếu tệp (vắng hoặc `[]`) | 422 `EVIDENCE_FILE_REQUIRED` `{ field, purpose, maxFiles }`; không ghi gì | EV EF-01; DEC-1203 | P1 | không | không thấy — gói chưa vào `dev` |
| SBF17-E-002 | P3 bằng chứng | EXC | Chỉ chữ, không tệp (FE cũ) | Như trên (EF-02) | EV EF-02 | P2 | không | không thấy — gói chưa vào `dev` |
| SBF17-E-003 | P3 bằng chứng | EXC | Có tệp, không chữ | Thành công; cột chữ `NULL`, đáp `null` | EV EF-03 | P2 | không | không thấy — gói chưa vào `dev` |
| SBF17-E-004 | P3 bằng chứng | EXC | 4 tệp / tác vụ không tồn tại + không tệp | `TOO_MANY` (`PROVISIONING_TASK.EVIDENCE_FILE_INVALID`) / 404; thứ tự lỗi theo EV §5.3 | EV §5.3; EV EF-05 | P3 | không | không thấy — gói chưa vào `dev` |
| SBF17-E-005 | P3 K1 | EXC | Checklist `K1` thiếu / sai thứ tự | 422 `PROVISIONING.K1_CHECKLIST_INCOMPLETE` / `K1_CHECKLIST_OUT_OF_ORDER` | QĐ-111az; CAT | P2 | không | có (`provisioning-k1-checklist-grant.policy.spec.ts` +5) |
| SBF17-E-006 | P3 K1 email | EXC | `K1` với định danh trùng email công ty của nhân viên khác | Từ chối; alias khác trong tên miền công ty vẫn nhận | QĐ-114x | P3 | không | không thấy |
| SBF17-E-007 | P3 email | EXC | Tài khoản ngoài tên miền công ty / người thụ hưởng chưa có email công việc *([R] gộp từ `MF1-E-080`)* | 422 `PROVISIONING.PERSONAL_ACCOUNT` | MF1§3; CAT | P3 | không | có (`provisioning-grant-http.integration-spec.ts`) |
| SBF17-E-008 | P3 K4 | EXC | Tồn license của lô hết lúc cấp `K4` | Chặn; IT mua lô khóa mới trong phạm vi đã duyệt | QĐ-115n; QĐ-115s | P3 | có (Visio kho khóa trống) | không thấy |
| SBF17-E-009 | P3 lỗi | EXC | Lỗi kỹ thuật / hết 3 lượt thử lại tự động | IT chọn thử lại, làm tay hoặc đóng thất bại | QĐ-94j; US-07-04 | P3 | không | có (`provisioning-decision-http.integration-spec.ts` +2) |
| SBF17-E-010 | P3 thất bại | EXC | IT đóng tác vụ thất bại có lý do | Giải phóng phần cam kết còn lại; seat/khóa đã mua về kho *Trống*; Request `FAILED` | QĐ-103r; QĐ-83a | P2 | có (R44, R45) | có (`request-status-rules.policy.spec.ts` +4) |
| SBF17-E-011 | P3 K1 thất bại | EXC | `K1` đã mua mà tác vụ thất bại | IT hủy gia hạn; hóa đơn đã nộp vào *Chưa phân bổ Cost Center* của phòng người dùng | QĐ-104k(4) | P3 | không | có (`invoice.policy.spec.ts` +10) |
| SBF17-E-012 | P2 nghỉ/chuyển | EXC | Người thụ hưởng nghỉ việc / điều chuyển khi tác vụ còn chờ | IT thu lại lời mời nếu đã gửi; tác vụ *đã hủy*, Request *bị hủy*, không ghi thất bại | QĐ-90b; QĐ-110d; QĐ-110o | P1 | có (R52 hệ thống đóng) | có (`notification-target.policy.spec.ts` +7) |
| SBF17-E-013 | P2 đóng có tác vụ | EXC | Đóng Request/dòng khi người nghỉ/chuyển, có tác vụ cấp cần hủy, không tệp; hoặc không có tác vụ mà gửi tệp | 422 `EVIDENCE_FILE_REQUIRED` (`CANCELLATION_EVIDENCE`) / 422 `EVIDENCE_FILE_INVALID` `NOT_APPLICABLE`; không đổi gì | EV §3.2 R1/R2; EV EF-R1; EV EF-R1b | P2 | có (R48–R50 đã đóng) | không thấy — gói chưa vào `dev` |
| SBF17-E-014 | P2 đóng tự động | EXC | Hệ thống đóng tự động khi người nghỉ / người xin rút | Không đòi tệp | EV EF-R3 | P3 | có (R52) | có (`shared-demo-v5-usage.spec.ts` +5) |
| SBF17-E-015 | P2 race | EXC | IT Admin thứ hai bấm *Cấp* | Nhận lại đúng tác vụ đã có, không tạo tác vụ thứ hai | SBF17§5.2 | P3 | không | có (`license-assignment-revocation.integration-spec.ts` +2) |
| SBF17-E-016 | P2 phạm vi IT | EXC | IT không phụ trách phòng người nhận thao tác tác vụ | 403 `PROVISIONING.NOT_IN_CHARGE` | QĐ-118d; QĐ-118g | P2 | có | có (`expiry-queue.service.spec.ts` +12) |
| SBF17-E-017 | P1 thiếu IT | EXC | IT phụ trách không dùng được / phòng chưa có IT phụ trách | Người làm thay được báo; chưa có ⟹ báo Super Admin (câu riêng) | QĐ-114p; QĐ-118e; DEC-1202 (gói thông báo mục 3) | P2 | không | có (`notification-target.recipients.policy.spec.ts` +5) |
| SBF17-E-018 | P2 hủy khi không IT | EXC | Rút/hủy tác vụ cấp khi phòng không có IT phụ trách | Báo Super Admin | QĐ-118g; DEC-1202 (gói thông báo F3) | P3 | không | có (`notification-target.policy.spec.ts` +7) |
| SBF17-E-019 | P2 tự thực thi | EXC | Người nhận là chính IT phụ trách phòng (hoặc người làm thay của phòng) | Tự thực hiện sau khi đủ phê duyệt người khác; cờ *tự thực thi*; báo Super Admin | QĐ-118h; QĐ-77m; SoD-5 | P2 | không | có (`provisioning-task-frame.service.spec.ts` +10) |
| SBF17-E-020 | P1 31/12 | EXC | Tới 31/12 tác vụ chưa hoàn tất | Request không hết hiệu lực; tác vụ vẫn trong hàng đợi; 01/01 cam kết năm mới; người dùng không gửi lại | QĐ-104a | P3 | không | có (`term-limit.spec.ts` +9) |
| SBF17-E-021 | P1 SLA biên | EXC | Phần đang chờ là của nhân viên; tác vụ tạo trước 02/12 | Không nhắc IT; không backfill `due_on` | DEC-1204 (M-6, M-7) | P3 | không | có (`revocation-sla.policy.spec.ts` +41) |
| SBF17-E-022 | P1 SLA ngày nghỉ | EXC | SLA cấp rơi vào cuối tuần / ngày nghỉ | Hạn tính theo ngày làm việc | QĐ-94j; FR-8.2 | P3 | không | có (`parameter-definitions.policy.spec.ts` +2) |
| SBF17-E-023 | P2 chưa bắt đầu | EXC | Người thụ hưởng chỉ có lần xếp phòng trong tương lai | Từ chối `EMPLOYEE.NOT_STARTED` / `PROVISIONING.BENEFICIARY_NOT_STARTED` | QĐ-120j | P3 | không | có (`provisioning-grant-http.integration-spec.ts`) |
| SBF17-E-024 | P3 trạng thái | EXC | Hoàn tất tác vụ không ở `IN_PROGRESS` / Request chưa duyệt hoặc nội dung cấp không khớp | 409 `PROVISIONING_TASK.NOT_IN_PROGRESS` / `PROVISIONING.REQUEST_NOT_APPROVED` | CAT | P3 | không | có (`provisioning-decision-http.integration-spec.ts` +3) |
| SBF17-E-025 | P3 race kho | EXC | [R] Hai IT Admin cùng cấp hai Request khác nhau vào seat cuối cùng | Đúng một thao tác thành công; thao tác còn lại nhận lỗi hết chỗ | US-07-01 AC-2 | P3 | không | không thấy (không có token riêng) |
| SBF17-E-026 | P3 không Request | EXC | [R] Sau khi đóng giai đoạn khởi tạo, IT tạo Assignment không gắn Request (không phải quyền theo vai) | Bị từ chối; chênh lệch với nhà cung cấp đi đối soát sai lệch | US-07-01 AC-13; QĐ-104g | P3 | không | không thấy |

**Đếm SBF-17:** HAPPY 11 (P1 5 · P2 3 · P3 3) · EXC 26 (P1 2 · P2 8 · P3 16) · tổng 37 · dấu vết test: có 27 / không thấy 10 (trong đó 5 ca thuộc gói SPEC chưa vào `dev`) · reviewer thêm 2 ca `[R]`.

## 14. SBF-19 — Nộp hóa đơn mua hàng và Finance ký xác nhận xuất tiền

**Bước nghiệp vụ**

| Bước | Actor | Trạng thái | Nội dung |
| --- | --- | --- | --- |
| I1 | IT Admin | — ⟹ `SUBMITTED` | Đọc hóa đơn một chạm (prefill, tỷ giá), kiểm rồi nộp: cá nhân / thuê bao / lô (SBF19§4.1; INV §3) |
| I2 | SaaS-Sentry | `SUBMITTED` | Chặn trùng, khớp 3 bên, nhãn tự suy, cờ vượt (SBF19§4.2–4.4) |
| I3 | Finance | `SUBMITTED` ⟹ `CONFIRMED` / `RETURNED` | Đối chiếu phiếu F5; ký có cam kết + OTP email, hoặc trả lại (SBF19§4.5–4.6; INV §4) |
| I4 | SaaS-Sentry | `CONFIRMED` | Lưu thời điểm ký; thực chi theo tháng kỳ dịch vụ; lệch ⟹ `SBF-11a` (SBF19§4.7–4.8) |
| I5 | SaaS-Sentry (job) | `SUBMITTED` quá hạn | Nhắc Finance quá 5 ngày làm việc (INV §5) |

**Ca kiểm**

| ID | Flow/bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test (`origin/dev`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SBF19-H-001 | I1 K1 | HAPPY | IT nộp hóa đơn `K1` gắn Request (số lượng 1) | `SUBMITTED`; tiền hàng và thuế tách; nguồn tiền; nhãn *Mua mới* / *Kỳ k/N* | QĐ-111u; QĐ-111w; US-12-16 | P1 | có (W8-INV-10 R25) | có (`purchase-invoice.integration-spec.ts`) |
| SBF19-H-002 | I1 K2 | HAPPY | IT nộp hóa đơn `K2` thuê bao (hóa đơn kỳ / lần nâng / giữa kỳ đến sau), một hóa đơn nhiều dòng hoặc nhiều hóa đơn một dòng | `SUBMITTED`; mỗi loại một số kỳ vọng; nhãn *Gia hạn* | QĐ-115p; QĐ-115d; QĐ-116av | P1 | có (W8-INV-04, 05, 06) | có (`purchase-invoice-line-overlap.integration-spec.ts`) |
| SBF19-H-003 | I1 K4 | HAPPY | IT nộp hóa đơn lô khóa `K4` | Gắn lô; so số license × giá một license | QĐ-115n; QĐ-115p | P2 | có (W8-INV-03) | có (`license-lot-invoice.service.spec.ts` +2) |
| SBF19-H-004 | I1 một chạm | HAPPY | IT tải PDF/ảnh hóa đơn đúng dạng chuẩn | BE trả `reading.prefill` điền mọi ô đọc được theo dạng hóa đơn; ô cần kiểm tô vàng; IT kiểm rồi bấm *Nộp*; hệ thống không tự nộp | INV §1.1; INV §3.5; QĐ-115ai | P1 | có (W9-INV-11 sau gói) | không thấy — gói chưa vào `dev` |
| SBF19-H-005 | I1 ngoại tệ | HAPPY | Hóa đơn USD, có tỷ giá VCB trong 7 ngày trước ngày hóa đơn | Tự quy đổi sang VND theo tỷ giá bán VCB gần nhất + phí thẻ `FX_CARD_FEE_BP`; hóa đơn ghi tỷ giá, nguồn, ngày; IT thấy và sửa được | INV §3.6; DEC-1203 (lần 2 Q-2, Q-10, Q-14) | P1 | có (W9-INV-12 sau gói) | không thấy — gói chưa vào `dev` |
| SBF19-H-006 | I1 thuế | HAPPY | AI đọc được thuế trên hóa đơn | Thuế luôn điền vào *không khấu trừ* + tô kiểm, bất kể hồ sơ thuế NCC | DEC-1203 (lần 4); INV QĐ-INV2 | P2 | có (W9-INV-11) | không thấy — gói chưa vào `dev` |
| SBF19-H-007 | I3 đối chiếu | HAPPY | Finance mở phiếu đối chiếu F5 | Ba cột *tệp ghi — IT nhập — số được duyệt/cam kết*, chỗ lệch tô đỏ; AI chỉ hỗ trợ, luật vẫn chạy khi AI tắt | QĐ-115ae; QĐ-115af; QĐ-115al | P1 | có (bản chụp đối soát 4 hóa đơn) | có (`reconciliation.policy.spec.ts` +3) |
| SBF19-H-008 | I3 ký OTP | HAPPY | Finance bấm *Ký*, nhận mã 6 số qua email công ty (SMTP thật), tick câu cam kết, nhập mã | `CONFIRMED`; bản ghi bất biến (câu + phiên bản, người ký, mã NV, vai, thời điểm, `verifiedEmail`); biên nhận email cho người ký + người nộp | INV §4.1–4.6; QĐ-INV5; DEC-1203 (Q-12, Q-13) | P1 | có (NV-FIN1 hộp thư thật, sau gói) | không thấy — gói chưa vào `dev` |
| SBF19-H-009 | I4 thực chi | HAPPY | Hóa đơn được ký | Lưu thời điểm ký; `K1`/`K4`: cam kết thành thực chi theo chi phí thực chịu, vào tháng kỳ dịch vụ; `K2`: vào kho, lệch số kỳ vọng vào *Chênh lệch hóa đơn kho* | QĐ-111u; QĐ-111v; QĐ-111w; QĐ-104c | P1 | có (W8-INV-01, 02, 03, 09) | có (`purchase-invoice-decision.integration-spec.ts` +1) |
| SBF19-H-010 | I3 trả lại | HAPPY | Finance trả lại kèm lý do (không OTP), IT sửa và nộp lại | `RETURNED` + bản ghi quyết định; nộp lại ⟹ kiểm lại từ đầu | QĐ-103l; INV §4.4 | P1 | có (W8-INV-07, 08) | có (`purchase-invoice-decision.integration-spec.ts` +1) |
| SBF19-H-011 | I5 nhắc | HAPPY | Hóa đơn `SUBMITTED` quá 5 ngày làm việc (không đếm ngày nộp) | Một thông báo `PURCHASE_INVOICE_CONFIRM_OVERDUE`/hóa đơn; danh sách có `confirmDueOn`, `confirmOverdue` + bộ lọc | INV §5; QĐ-INV7 | P2 | có (demo: SA đặt tham số = 1) | không thấy — gói chưa vào `dev` |
| SBF19-H-012 | I4 lệch | HAPPY | Hóa đơn đã ký lệch số lượng / đơn giá | Mở `SBF-11a` song song; xác nhận không chờ hồ sơ | QĐ-103w(2); QĐ-103l | P2 | không rõ | có (`inbox-mf23.policy.spec.ts` +5) |
| SBF19-E-001 | I2 trùng | EXC | Nộp hóa đơn trùng NCC + số đã chuẩn hóa (`inv-2026 001` = `INV-2026001`) | 409 `PURCHASE_INVOICE.NUMBER_TAKEN`, chặn ngay; hóa đơn đại lý: trùng theo hãng + số | QĐ-115p; QĐ-103w(1) | P2 | không | có (`purchase-invoice.integration-spec.ts`) |
| SBF19-E-002 | I1 ngày | EXC | Ngày phát hành sau hôm nay / tháng kỳ dịch vụ ngoài ±12 tháng | 422 `ISSUED_IN_FUTURE` / `SERVICE_MONTH_OUT_OF_RANGE` | CAT | P3 | không | có (`purchase-invoice-dates.policy.spec.ts` +1) |
| SBF19-E-003 | I2 vượt | EXC | Hóa đơn `K1`/`K4` vượt số đã duyệt; `K2` vượt số kỳ vọng | Cờ *vượt* cho Finance; không tự từ chối | QĐ-103w(3); QĐ-103l; QĐ-116av | P2 | không rõ | có (`requests-purchase-invoice-read.api.spec.ts` +7) |
| SBF19-E-004 | I2 ngoài thời hạn | EXC | Hóa đơn `K1` của kỳ nằm ngoài thời hạn đã duyệt | Cờ; Finance trả lại | QĐ-103l; QĐ-104a | P3 | không | có (`term-limit.spec.ts` +9) |
| SBF19-E-005 | I3 SoD | EXC | Finance là người thụ hưởng của hóa đơn | Vẫn tự xác nhận; quyết định mang cờ audit | QĐ-104h | P3 | không | có (`purchase-invoice-decision.integration-spec.ts`) |
| SBF19-E-006 | I3 SoD | EXC | Người ký chính là người nộp | 409 `PURCHASE_INVOICE.SAME_PERSON` | SBF19§4.6; INV §4.4 | P3 | không | có (`purchase-invoice-decision.integration-spec.ts`) |
| SBF19-E-007 | I3 OTP | EXC | Ký không tick câu cam kết / thiếu mã | 422 `STATEMENT_NOT_ACCEPTED` / `SIGNING_CODE_REQUIRED` | INV §4.4; INV §14 tiêu chí 5 | P2 | không | không thấy — gói chưa vào `dev` |
| SBF19-E-008 | I3 OTP | EXC | Nhập mã sai | 422 `SIGNING_CODE_INVALID` kèm `attemptsLeft`; lần thứ 5 ⟹ `SIGNING_CODE_LOCKED` | INV §4.3 | P2 | không | không thấy — gói chưa vào `dev` |
| SBF19-E-009 | I3 OTP | EXC | Mã hết hạn 10 phút / đã bị thay (gửi lại, hai tab) / đã dùng / của người khác | 422 `SIGNING_CODE_EXPIRED` | INV §4.4; INV §10.3 ca 1 | P2 | không | không thấy — gói chưa vào `dev` |
| SBF19-E-010 | I3 OTP | EXC | Gửi lại mã < 60 giây hoặc > 5 mã/(hóa đơn, người ký)/giờ | 429 `SIGNING_CODE_RATE_LIMITED` + `Retry-After` | INV §4.3 | P3 | không | không thấy — gói chưa vào `dev` |
| SBF19-E-011 | I3 OTP | EXC | Phiên bản câu cam kết đã đổi giữa lúc gửi mã và lúc ký | 422 `STATEMENT_OUTDATED` kèm `currentVersion` | INV §4.4 (I12) | P3 | không | không thấy — gói chưa vào `dev` |
| SBF19-E-012 | I3 OTP | EXC | Mã đúng nhưng ký lỗi nghiệp vụ (vd. `NO_PLACE`) | Hoàn tác; mã không bị tiêu, dùng lại được | INV §4.3; INV §10.3 ca 2 | P3 | không | không thấy — gói chưa vào `dev` |
| SBF19-E-013 | I3 race | EXC | 10 lần nhập sai đồng thời | Không vượt 5 lần, không 500 | INV §10.3 ca 3; INV §14 tiêu chí 5 | P3 | không | không thấy — gói chưa vào `dev` |
| SBF19-E-014 | I3 trạng thái | EXC | Ký hóa đơn không ở `SUBMITTED` | 409 `PURCHASE_INVOICE.NOT_SUBMITTED` | INV §4.4 | P3 | không | có (`purchase-invoice-decision.integration-spec.ts`) |
| SBF19-E-015 | I3 email | EXC | Người nhận thư ngoài `MAIL_ALLOWED_RECIPIENTS` (vd. `@saoviet.example`) / SMTP lỗi | Thư bị hủy trước khi gửi (`CANCELLED`); lỗi gửi ⟹ outbox `FAILED`; `MAIL_ALLOWED_RECIPIENTS` bắt buộc khi SMTP không cục bộ | INV §4.6; QĐ-INV8; INV §14 tiêu chí 6 | P2 | có (chỉ FIN1, ITA2 hộp thật) | không thấy — gói chưa vào `dev` |
| SBF19-E-016 | I1 tỷ giá | EXC | Không có tỷ giá trong 7 ngày trước ngày hóa đơn | Ô VND để trống, `prefill.missing` có `netAmount`; IT nhập | INV §3.6; INV §14 tiêu chí 2 | P2 | không | không thấy — gói chưa vào `dev` |
| SBF19-E-017 | I1 tỷ giá | EXC | Job VCB nhận số ngoài khoảng hợp lý / lỗi mạng | Không ghi; Audit `EXCHANGE_RATE.FETCH_REJECTED` / `FETCH_FAILED` | INV §4.7; INV §14 tiêu chí 2 | P3 | không | không thấy — gói chưa vào `dev` |
| SBF19-E-018 | I1 tỷ giá | EXC | IT gửi tỷ giá sau ngày hóa đơn / sai loại tiền / không có trong bảng | 422 `EXCHANGE_RATE_AFTER_ISSUE` / `EXCHANGE_CURRENCY_MISMATCH` / `EXCHANGE_RATE_NOT_IN_TABLE` | INV §4.4 | P3 | không | không thấy — gói chưa vào `dev` |
| SBF19-E-019 | I1 tiền tệ | EXC | Không đọc được loại tiền | `CURRENCY_UNKNOWN`; không bao giờ coi là VND | INV §10.3 ca 4; INV §14 tiêu chí 3 | P3 | không | không thấy — gói chưa vào `dev` |
| SBF19-E-020 | I1 dạng hóa đơn | EXC | Hóa đơn có proration / credit / giảm giá / usage | Số lượng, đơn giá chỉ lấy từ dòng gói; proration/credit chỉ vào tiền; gợi ý `SEAT_PURCHASE_LIKELY` khi giống lần mua | INV §3.7; INV §10.3 ca 5; QĐ-INV4 | P3 | không | không thấy — gói chưa vào `dev` |
| SBF19-E-021 | I1 kỳ | EXC | Hóa đơn không in kỳ dịch vụ | Kỳ = kỳ chưa có hóa đơn sớm nhất của đích; không có ⟹ tháng của ngày hóa đơn; luôn tô kiểm | DEC-1203 (lần 3 Q-9) | P3 | không | không thấy — gói chưa vào `dev` |
| SBF19-E-022 | I1 AI lỗi | EXC | Dịch vụ AI không sẵn sàng / PDF không đọc được / công tắc AI tắt | Bản đọc `FAILED` / `NOT_READABLE`; IT nhập tay như cũ | QĐ-115ai; QĐ-115al | P2 | có (W8-INV-08 FAILED, 03 NOT_READABLE) | có (`invocation-content.json.spec.ts` +6) |
| SBF19-E-023 | I1 lần nâng | EXC | Hóa đơn mua thêm seat `K2` thiếu mã lần mua / nộp qua link `REQUEST` | 422 `PURCHASE_INVOICE.SEAT_PURCHASE_REQUIRED`; lần mua chưa ghi sổ ⟹ phải ghi lần mua trước | QĐ-116be; QĐ-116ay | P3 | không | có (`purchase-invoice-plan.service.spec.ts`) |
| SBF19-E-024 | I1 phạm vi IT | EXC | IT không phụ trách thuê bao/lô nộp hóa đơn thuê bao/lô | 403 `PURCHASE_INVOICE.NOT_RESPONSIBLE` | QĐ-118d; CAT | P3 | không | có (`purchase-invoice-responsible.integration-spec.ts` +1) |
| SBF19-E-025 | I3 nộp lại | EXC | Nộp lại hóa đơn chưa bị trả / nộp lại lần hai | 409 `NOT_RETURNED` / `ALREADY_RESUBMITTED` | CAT | P3 | không | có (`purchase-invoice-responsible.integration-spec.ts` +1) |
| SBF19-E-026 | I4 không chỗ | EXC | Gói `K2` không còn thuê bao lấy được từ hôm nay | 409 `PURCHASE_INVOICE.NO_PLACE` | CAT | P3 | không | không thấy |
| SBF19-E-027 | I1 hạn nộp | EXC | IT nộp quá 5 ngày làm việc từ ngày mua | Chỉ nhắc (INV §1.2 ghi phần này lệch, ngoài gói) | QĐ-115an; QĐ-103w | P3 | không | không thấy |
| SBF19-E-028 | I5 tham số | EXC | Finance sửa tham số hạn ký `PURCHASE_INVOICE_CONFIRM_WORKING_DAYS` | Không được — chỉ Super Admin sửa | INV §5 | P3 | không | không thấy — gói chưa vào `dev` |
| SBF19-E-029 | I5 job | EXC | Quét nhắc chạy nhiều lượt; lượt trước chưa có Finance dùng được | Một thông báo/hóa đơn (`eventKey`); lượt sau có Finance ⟹ báo được | INV §5; INV §14 tiêu chí 7 | P3 | không | không thấy — gói chưa vào `dev` |
| SBF19-E-030 | I4 qua năm | EXC | Hóa đơn của kỳ dịch vụ năm trước tới sau 01/01 | Thực chi thuộc năm của kỳ dịch vụ; chênh ở *điều chỉnh kỳ trước* | QĐ-104e(2) | P3 | không | có (`fiscal-year.spec.ts` +5) |

**Đếm SBF-19:** HAPPY 12 (P1 8 · P2 4 · P3 0) · EXC 30 (P1 0 · P2 8 · P3 22) · tổng 42 · dấu vết test: có 19 / không thấy 23 (trong đó 21 ca thuộc gói SPEC chưa vào `dev`).

## 15. SBF-20 — Kho phần mềm và thuê bao

**Bước nghiệp vụ**

| Bước | Actor | Trạng thái | Nội dung |
| --- | --- | --- | --- |
| K1 | IT Admin | — ⟹ workspace + thuê bao / lô | Khai workspace (≥ 2 admin), thuê bao `K2` nhiều dòng, lô `K4` (SBF20§4.1) |
| K2 | SaaS-Sentry (mốc) | kỳ thuê bao | Điểm điều chỉnh mỗi kỳ; tính số seat cần theo dòng (SBF20§4.2–4.3) |
| K3 | IT Admin phụ trách thuê bao | điểm điều chỉnh ⟹ kết quả | Ghi kết quả nhiều dòng; tiếp tục hoặc hủy (SBF20§4.4–4.5) |
| K4 | SaaS-Sentry | kết quả ⟹ kỳ mới | Sổ số seat, nhãn Trống, báo Finance; hóa đơn kỳ `SBF-19` song song (SBF20§4.6–4.7) |
| K5 | SaaS-Sentry (lần chạy độc lập) | — | Cảnh báo đỏ, kỳ chưa có hóa đơn, tỷ lệ seat Trống, nâng seat, theo thành viên (SBF20§5.1) |

**Ca kiểm**

| ID | Flow/bước | Loại | Mô tả | Kết quả đúng | Nguồn | Ưu tiên | Seed v5 | Dấu vết test (`origin/dev`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SBF20-H-001 | K1 khai | HAPPY | IT khai workspace (danh sách admin ≥ 2 IT Admin đang làm việc) và thuê bao `K2` nhiều dòng | Mỗi dòng một gói + một giá tháng VND; mỗi gói tối đa một dòng đang chạy/workspace; một IT phụ trách thuê bao | QĐ-115c; QĐ-115d; QĐ-114ae | P2 | có (10 thuê bao) | có (`subscription-workspace-duplicate.policy.spec.ts` +2) |
| SBF20-H-002 | K1 sổ | HAPPY | Số seat của dòng | Là tổng sổ số seat chỉ ghi thêm (`INITIAL`/`TOP_UP`/`RENEWAL`/`REDUCE`), không phải ô nhập | QĐ-115f | P2 | có | có (`subscription-change.service.spec.ts` +7) |
| SBF20-H-003 | K2 điểm điều chỉnh | HAPPY | Tới điểm điều chỉnh (1 tháng: 7 ngày trước ngày thanh toán; 12 tháng: 30 ngày trước hạn chót báo hủy) | Kỳ mở để ghi kết quả; danh sách *gần hết hạn* theo điểm này | QĐ-103e; QĐ-115i; QĐ-111o | P1 | có (Zoom D0+5) | có (`renewal-record.policy.spec.ts` +3) |
| SBF20-H-004 | K2 số cần | HAPPY | Hệ thống tính số seat cần theo dòng | = quyền còn hiệu lực qua ngày gia hạn + Request tiếp tục chờ + Request đã duyệt chờ cấp; không seat đệm; mục tiêu = 0 hoặc max(cần, tối thiểu) | QĐ-104d(1); QĐ-103q; QĐ-115i | P2 | có | có (`renewal-record.policy.spec.ts` +4) |
| SBF20-H-005 | K3–K4 ghi kết quả | HAPPY | IT phụ trách thuê bao ghi một kết quả nhiều dòng | Sổ ghi `RENEWAL`/`REDUCE`; kỳ mới ghi ngay không chờ hóa đơn; Finance được báo; cam kết 1 tháng đổi số ⟹ nối dòng kỳ mới | QĐ-103e; QĐ-114k; QĐ-115f | P1 | có (Zoom `OUTCOME_RECORDED`) | có (`renewal-outcome.service.spec.ts` +18) |
| SBF20-H-006 | K4 nhãn | HAPPY | Seat *Trống* sau kỳ | Mang một nhãn: *Lỡ điểm điều chỉnh* > *Giảm được — đang trong cửa sổ* > *Bị khóa tới dd/mm* | QĐ-115k; QĐ-116aq | P2 | có | có (`shared-pool-line-label.policy.spec.ts` +3) |
| SBF20-H-007 | K4 KPI-4 | HAPPY | Seat Trống nhãn *Lỡ điểm điều chỉnh* | `KPI-4` cộng dần theo tháng, theo dòng; seat cấp lại thôi bị đếm | QĐ-115k; US-12-19 | P3 | không rõ | có (`kpi-missed-adjustment.policy.spec.ts` +4) |
| SBF20-H-008 | K5 tỷ lệ | HAPPY | Tỷ lệ chi phí seat/khóa Trống > 10 % | Cảnh báo IT cấp lại hoặc giảm kỳ sau | QĐ-103k; US-12-18 | P3 | không rõ | có (`shared-pool-line-alert.service.spec.ts`) |
| SBF20-H-009 | K5 chưa hóa đơn | HAPPY | Qua 5 ngày làm việc sau ngày thanh toán mà kỳ chưa có hóa đơn | Cờ *kỳ này chưa có hóa đơn*; nhắc IT nộp | QĐ-111x | P3 | không rõ | có (`purchase-invoice-missing-periods-query.service.spec.ts` +4) |
| SBF20-H-010 | K5 nâng seat | HAPPY | Nâng seat / ghi theo nhà cung cấp | Báo IT phụ trách thuê bao; không có Request làm phát sinh ⟹ cờ ngoài quy trình, báo Finance | QĐ-115h | P2 | có (R27 khi demo) | có (`subscription-line-correction.service.spec.ts`) |
| SBF20-H-011 | K5 theo thành viên | HAPPY | Cấp/thu hồi trên thuê bao *Theo thành viên đang có* | Sổ tự `+1` khi cấp; `−1` từ ngày thanh toán kế tiếp khi thu hồi; không điểm điều chỉnh, không `KPI-4` | QĐ-115g | P3 | có (Figma MEMBERS) | có (`subscription-seat-counting.policy.spec.ts`) |
| SBF20-H-012 | K3 hủy | HAPPY | Điểm điều chỉnh: không còn quyền đang gán và Request nào | IT xuất dữ liệu, chuyển owner/admin, hủy với NCC; hệ thống đóng thuê bao, báo Finance | QĐ-104d(2); QĐ-103e | P3 | không | có (`renewal-record.policy.spec.ts` +5) |
| SBF20-H-013 | K1 lô K4 | HAPPY | IT nhập lô khóa `K4` (ngày mua, số license, giá một license, kiểu gắn) | Lô vào kho; tồn = số license − quyền `ACCOUNT` − kích hoạt đang mở − kích hoạt mất theo máy | QĐ-115n; QĐ-115s | P2 | có (2 lô) | có (`license-lot-create.service.spec.ts` +1) |
| SBF20-H-014 | K5 quyền theo vai | HAPPY | Ghi quyền theo vai khi kho `K2` hết | Mua đúng 1 seat qua cửa *mua khi cấp* căn cứ quyền theo vai; cờ *nâng seat không Request — quyền theo vai*; báo Finance + IT phụ trách thuê bao (chưa code — SBFREM #1) | QĐ-117a; QĐ-106f; QĐ-104g | P3 | không | không thấy |
| SBF20-E-001 | K1 admin | EXC | Workspace < 2 admin là IT Admin đang làm việc khi khai thuê bao (kể cả thuê bao thứ hai, lô `K4` có trang quản trị) | 422 `SUBSCRIPTION.VENDOR_ADMINS_REQUIRED`; bước khởi tạo ⟹ cho nhập, bật cờ *thiếu admin* | QĐ-117e; QĐ-114ae | P2 | không | có (`license-lot-create.service.spec.ts` +7) |
| SBF20-E-002 | K1 cấu hình | EXC | Thiếu email tài khoản công ty sở hữu workspace | Cờ `ownerAccountEmailMissing` | QĐ-114ae | P3 | có (Zoom) | có (`subscription-vendor-admins-pool.policy.spec.ts` +3) |
| SBF20-E-003 | K1 admin | EXC | Admin trong danh sách đổi vai / bị khóa | Một thông báo cho IT phụ trách workspace; IT phụ trách không dùng được ⟹ báo Super Admin | QĐ-120i; QĐ-110k | P3 | không | không thấy |
| SBF20-E-004 | K1 trùng | EXC | Thêm dòng cho gói đã có dòng đang chạy trong workspace | 409 `SUBSCRIPTION.DUPLICATE_PLAN` | QĐ-115c | P3 | không | có (`subscription-line.mapper.spec.ts` +7) |
| SBF20-E-005 | K3 sớm | EXC | Ghi kết quả trước điểm điều chỉnh | 409 `SUBSCRIPTION_RENEWAL.BEFORE_ADJUSTMENT_POINT` | QĐ-103e; CAT | P3 | có (các thuê bao D0+13) | có (`renewal-record.policy.spec.ts` +3) |
| SBF20-E-006 | K3 phạm vi IT | EXC | IT không phụ trách thuê bao ghi kết quả; IT phụ trách không dùng được | 403 `SUBSCRIPTION_RENEWAL.NOT_RESPONSIBLE`; báo Super Admin, SA đổi người phụ trách (không có làm thay tạm cho thuê bao) | QĐ-118f; QĐ-114af | P2 | có (ITA1 vs Zoom của ITA2) | có (`renewal-outcome.service.spec.ts` +5) |
| SBF20-E-007 | K3 hủy sai | EXC | Chọn hủy khi còn quyền đang gán / Request mở | 409 `SUBSCRIPTION_RENEWAL.CANCEL_NOT_ALLOWED` | QĐ-104d(2) | P3 | không | có (`renewal-record.policy.spec.ts` +5) |
| SBF20-E-008 | K3 sau hạn chót | EXC | Gói 12 tháng qua hạn chót báo hủy chưa ghi | Số seat kỳ sau mặc định = kỳ cũ; ghi giảm bị từ chối `REDUCTION_AFTER_DEADLINE`; ghi tăng vẫn được | QĐ-120d | P3 | không | có (`subscription-renewal-lines.policy.spec.ts` +2) |
| SBF20-E-009 | K5 cảnh báo đỏ | EXC | Cam kết 12 tháng chưa có kết quả 7 ngày trước hạn chót | Cảnh báo đỏ cho IT phụ trách và Finance | QĐ-103e | P3 | không | có (`subscription-period.service.spec.ts` +13) |
| SBF20-E-010 | K5 qua ngày gia hạn | EXC | Qua ngày gia hạn mà IT chưa ghi, còn quyền đang gán | Tự gia hạn ⟹ hệ thống tự ghi `RENEWAL` (cờ *tự ghi*); không tự gia hạn ⟹ nhãn suy *tạm ngưng do nhà cung cấp* khi đọc, seat-tháng vẫn tính | QĐ-116ap; QĐ-114ac | P3 | không | không thấy |
| SBF20-E-011 | K5 cam kết 1 tháng | EXC | Cam kết 1 tháng chưa có kết quả tới ngày thanh toán | Sổ giữ nguyên; mục tiêu vẫn chốt; seat dư *Lỡ điểm điều chỉnh* (`KPI-4`); nhắc IT; không cảnh báo đỏ | QĐ-103v(5); QĐ-115k | P3 | không | không thấy |
| SBF20-E-012 | K5 sự cố | EXC | Đã ghi giảm/hủy nhưng NCC vẫn tự gia hạn | Sự cố gia hạn ngoài ý muốn; báo Người duyệt chi, IT phụ trách, Finance | QĐ-106i; QĐ-114ao | P3 | không | có (`renewal-adjustment-alerts.policy.spec.ts` +11) |
| SBF20-E-013 | K2 thiếu dữ liệu | EXC | Gói năm thiếu hạn chót báo hủy và số ngày báo trước | Mốc = ngày gia hạn (30 ngày trước); cảnh báo chất lượng dữ liệu *thiếu hạn chót* | QĐ-106i | P3 | không | có (`renewal-adjustment-alerts.policy.spec.ts` +5) |
| SBF20-E-014 | K3 giảm giữa kỳ | EXC | Giảm giữa kỳ khi không bật *Cho giảm giữa kỳ*; giảm vượt số đã mua lần đó | 409 `SEAT_LEDGER.MID_TERM_REDUCTION_NOT_ALLOWED` / `REDUCTION_EXCEEDS_PURCHASE` | QĐ-115i | P3 | không | có (`subscription-line-correction.policy.spec.ts` +4) |
| SBF20-E-015 | K4 sổ | EXC | Ghi sổ làm số seat thấp hơn số đang giữ / ngày hiệu lực ghi tay trước ngày 1 tháng hiện tại | 409 `SEAT_LEDGER.BELOW_OCCUPANCY` / 422 `EFFECTIVE_IN_CLOSED_MONTH` | QĐ-120g; CAT | P3 | không | có (`subscription-line-correction.service.spec.ts` +5) |
| SBF20-E-016 | K4 sửa sai | EXC | Ghi sổ sai cần sửa (`subscriptionLineSeatCorrection`) / hãng hoàn ghế, không có tệp | Ghi dòng đảo, không sửa đè; thiếu tệp ⟹ 422 `EVIDENCE_FILE_REQUIRED`; có tệp không note ⟹ 200 | QĐ-115f; EV §3.2 K2, K4; EV EF-K; DEC-1203 (D-3) | P3 | không | không thấy — gói chưa vào `dev` |
| SBF20-E-017 | K3 bằng chứng | EXC | Kết quả `VENDOR_REFUSED`/`DIFFERENT` hoặc ghế trên nhu cầu vì tối thiểu của hãng, không có tệp | 422 `EVIDENCE_FILE_REQUIRED`; `AS_DECIDED` không đòi; gia hạn tự ghi không đòi | EV §3.2 G1–G3; EV EF-G | P2 | có (Zoom `VENDOR_REFUSED`) | không thấy — gói chưa vào `dev` |
| SBF20-E-018 | K1 lô K4 | EXC | Tồn lô vượt khi gán/kích hoạt; lượt kích hoạt chạm trần | Tồn vượt ⟹ chặn; chạm trần `maxActivations` ⟹ cảnh báo, vẫn ghi | QĐ-115s | P3 | có (Office 4 kích hoạt) | không thấy |
| SBF20-E-019 | K5 hóa đơn lần nâng | EXC | Hóa đơn lần nâng theo cờ *Hãng xuất hóa đơn sau* | Không ⟹ nghĩa vụ nộp 5 ngày làm việc; Có + trả tháng ⟹ không nghĩa vụ riêng; Có + trả năm ⟹ tới 95 ngày | QĐ-117m; QĐ-115p | P3 | có (Figma xuất hóa đơn sau) | có (`seat-purchase-invoice-due.service.spec.ts`) |
| SBF20-E-020 | K4 credit | EXC | Credit tự động của NCC | Ghi như khoản giảm trên hóa đơn sau, vào *Chênh lệch hóa đơn kho*; không phải giảm seat | QĐ-103e; QĐ-115i; QĐ-115l | P3 | không | không thấy |
| SBF20-E-021 | K4 thu hồi | EXC | Thu hồi một người trên thuê bao *Mua cố định* | Seat về *Trống* kèm nhãn; không giảm seat; giảm chỉ ở điểm điều chỉnh | QĐ-115i; QĐ-103j | P3 | có (T03 FIN2) | không thấy |

**Đếm SBF-20:** HAPPY 14 (P1 2 · P2 6 · P3 6) · EXC 21 (P1 0 · P2 3 · P3 18) · tổng 35 · dấu vết test: có 26 / không thấy 9 (trong đó 2 ca thuộc gói SPEC chưa vào `dev`).

## 16. Ngoài phạm vi (không đưa vào ma trận)

| Mục | Căn cứ |
| --- | --- |
| Nhắc lời mời chưa chấp nhận sau 3 ngày, thu lại + đóng thất bại sau 14 ngày (`SBF-17` §5.1 vẫn vẽ) | Owner 03/12 bỏ — `DEC-1204` (PR #134); prompt giao việc |
| `K3` | prompt giao việc |
| Shadow IT discovery tự động (phát hiện ngoài quy trình không qua `SBF-08`) | `QĐ-111y`, `QĐ-103m` |
| Đổi gói **tại chỗ** cùng thuê bao (chỉ giữ ca từ chối rõ `PROVISIONING.SWITCH_SAME_SUBSCRIPTION`, `MF1-E-103`) | `PS` Q-6 (hoãn) |
| Request đổi gói nhóm; Request tiếp tục đổi gói; đổi gói `K3`/`K4`/`K5`, seat cờ máy; hoàn tiền `K1` trả trước (ngoài hệ thống) | `PS` §1.4, Q-4, Q-7 |
| Request tiếp tục nhóm; tách dòng Request nhóm; hàng đợi hai làn; Báo cáo ngoại lệ đầy đủ; xuất CSV Audit Trail; lọc hàng đợi ngoài quy trình theo phòng | `QĐ-118a`, `QĐ-118b`, `QĐ-118c` |
| Bản nháp AI diễn giải báo cáo chi phí cho Finance (`US-15-06`) | `QĐ-115ae` (hoãn có điều kiện) |
| Hóa đơn: lưu/khớp từng dòng; màn nhập tỷ giá; Finance sửa dòng thuế lúc ký; chữ ký số; OTP cho *trả lại*; hóa đơn trên mobile; XML hóa đơn điện tử | `INV` §1.2 |
| Gói tool-vendor + `MF-5` giàu dữ liệu (`SBF-08` số tài khoản ở hãng, `RE_EXECUTION`, job đối soát connector O-1) | `DEC-1202` (Nhóm 3 — sau demo); `SBFREM` §2, O-1 |
| Request do hệ thống tự tạo khi điều chuyển; Request dùng tiếp sau chi ngoài quy trình; loại Request/Assignment *tài khoản dịch vụ* (`US-05-21`) | `QĐ-110q`, `QĐ-103m`, `QĐ-110m` |
| Finance rà soát Request ngoại lệ / hỏi–đáp ngân sách trên đường Request (`US-06-02/03/05/13`) | `QĐ-97c` (Finance không nằm trên đường Request), `QĐ-82m` |
| Mùa Request tiếp tục cuối năm, mốc giữ quyền 31/01 | `QĐ-104a` |
| Seed phần mềm nội bộ `K5` (ca `K5` vẫn trong ma trận, chỉ không có dữ liệu demo) | Owner 02/12 — seed README §4 |

## 17. Mâu thuẫn nguồn đã xử lý theo thứ tự căn cứ (không cần hỏi)

| # | Nguồn cũ | Nguồn thắng (mới hơn) | Ma trận theo |
| --- | --- | --- | --- |
| C-1 | `SBF-19` 3.3: hệ thống không quy đổi tiền tệ (`QĐ-115ai`), không bảng tỷ giá (`QĐ-111an`), Finance ghi dòng thuế + cờ khấu trừ (`FR-5.13`) | `INV` 2.4 + `DEC-1203` lần 2–4: job tỷ giá VCB, tự quy đổi, thuế AI đọc luôn *không khấu trừ*, Finance ký có OTP | `INV` |
| C-2 | `SBF-07a` §4.9: bằng chứng *đã thu hồi* là chữ, tệp tùy chọn (`QĐ-114ai`); `SBF-17`/`QĐ-90a` bằng chứng dạng chữ | `EV` 2.3 + `DEC-1203`: mọi chỗ IT ghi bằng chứng bắt buộc tệp, chữ tùy chọn | `EV` |
| C-3 | `SBF-17` 2.2 §5.1: nhánh lời mời 3/14 ngày | `DEC-1204`: bỏ | bỏ (mục 16) |
| C-4 | `MF-1` §5.2 "Chưa có luật: hai mục cùng gói trong phiếu, thứ tự kiểm ngân sách, ghi chú khi trả về nhiều mục (AUDIT-B B-09)" | `QĐ-116az` (chính `MF-1` §4.1 đã trích) | `QĐ-116az` |
| C-5 | `SBF-03` §5.2 "nhà thầu < 12 tháng xin `K1` năm: chưa có luật (AUDIT-C C-4)" | `QĐ-116al` (chặn) | `QĐ-116al` |
| C-6 | `DEC-1202` (F-1: trước demo giữ A — tháng ranh giới tính hai lần) | `DEC-1203` (F-1 phương án B, SPEC 2.1, giao Bảo, xếp trước demo trong `DEC-1204`) | `F1` B (xem Q-4) |
| C-7 | Seed `DEC-1202`: kỳ 2027 hạn nộp = hôm nay | Seed README v5b: hạn nộp hiển thị = hôm qua, kỳ đã khóa | README (chỉ dữ liệu demo) |
| C-8 | *[R]* `QĐ-94c`(2): trưởng phòng tạo thay Request tiếp tục được | `QĐ-100t` (Request cho một người chỉ do chính người đó gửi) + `QĐ-118c`(1) (bỏ Request tiếp tục nhóm) | `QĐ-100t` — `SBF03-E-002`, `MF1-E-113` |
| C-9 | *[R]* `MF-1`/`SBF-03` sơ đồ: SLA chỉ nhắc người giữ bước | `US-05-09` AC-1/AC-4, QT `1.2`/`1.7`: bước nhu cầu nhắc cả người yêu cầu; bước chi thêm cảnh báo nghẽn cho Super Admin (`US-05-10`) | US + QT — `MF1-H-039`, `MF1-E-129` |

## 18. Câu hỏi Owner

| # | Điểm | Nguồn bên A | Nguồn bên B | Khuyến nghị |
| --- | --- | --- | --- | --- |
| Q-1 | **Người duyệt chi có được gửi Request cho chính mình không?** | `QĐ-103b`, `QĐ-104g`, `QĐ-93d`, `US-05-02` AC-13/AC-21, `POL-MF1` quy định 3: **không** gửi, **không** là người thụ hưởng; code `origin/dev` `36f07b712` đã chặn bằng `RequestPartyEligibilityApi` ⟹ 422 `REQUEST_PARTY.INELIGIBLE` (mô tả API của route nháp, case B, Request tiếp tục cũng ghi vậy) | `PS` §1.1 + AC-18: "Người duyệt chi gửi được", AC-18 kỳ vọng 201 — dựa trên `mayRequest` (chỉ chặn Super Admin) mà bỏ sót cổng `REQUEST_PARTY` riêng | *[R] đã xác minh:* nguồn cao hơn và code cùng một phía, `PS` đọc code sai ⟹ **sửa AC-18 của `PS`** thành 422 `REQUEST_PARTY.INELIGIBLE` (vế `ROLE_RIGHT` giữ) trước khi giao code đổi gói. Ca đã thêm ngay: `MF1-E-111`, `MF1-E-112` (không chờ chốt). Owner chỉ cần xác nhận sửa SPEC |
| Q-2 | **GH-4 thay luật cũ tới đâu?** | `QĐ-96b`: muốn gói khác ⟹ Request cấp mới và "quyền cũ đi tới ngày kết thúc như thường"; `QĐ-115j` ("giữ `QĐ-96b`"; thu hồi quyền cũ do IT làm); `QĐ-116az`(1) cùng ứng dụng khác loại seat thì cho; `QĐ-94c`(5) `F-16` chỉ đặc tả; QT `Quy trình…` MF-1 *Ngoại lệ riêng* ("không vướng GH-1 vì GH-1 so theo gói; quyền cũ … đi tới ngày hết"); `SBF-03` §4.4/§5.2 | `PS` 2.1 §10 (Owner Q-1…Q-9) liệt kê sửa: `QĐ-115j`, `QĐ-116az`(1), `QĐ-103c` (thêm GH-4), `QĐ-90d` (`F-16`), `QĐ-94c`(5), BRD `FR-3.2`, `FR-1.12`(12), dòng 216/223/779/836, `US-05-16` | *[R] sửa nhận định cũ* ("`PS` chỉ nêu `F-16`" là sai — §10 nêu 5 QĐ). Chỗ **ngầm thay mà `PS` không liệt kê**: `QĐ-96b` (đúng câu "quyền cũ đi tới ngày kết thúc" mà `PS` §10 gán nhầm cho `QĐ-94c`(5)), QT `Quy trình…` mục MF-1 *Ngoại lệ riêng*, sơ đồ `SBF-03` §4.4/§5.2. Khuyến nghị: lượt QĐ-121+ thêm `QĐ-96b` + QT + `SBF-03` vào danh sách sửa; ma trận đã đo theo `PS` |
| Q-3 | IT chỉnh *Thời gian dùng* khi kết luận kiểu cấp ở case B | `QĐ-116h`, `SBF-15` §4.1/§5.2, `MF-1` §4.1: IT chỉnh theo kiểu cấp, người xin được báo | `CAT` `ASSESSMENT.TERM_NOT_FIT_KIND`: "Request ở lại với IT Admin, người này nên từ chối cho người gửi đề xuất lại" | Theo `QĐ-116h` (nguồn cao hơn) — ca `SBF15-H-006`; nếu Owner chấp nhận hành vi API hiện tại thì đổi ca thành `EXC` "từ chối kèm lý do" và ghi QĐ |
| Q-4 | F-1 B có vào trước demo? | `DEC-1203`/`DEC-1204`: giao Bảo, xếp trước demo | chưa có trên `origin/dev` `36f07b712` | Mẫu số lấy theo trạng thái merge lúc đo; nếu F-1 chưa merge thì 9 ca `@SPEC` F-1 (`SBF03-H-007`, `SBF03-E-015…018`, `MF4-E-029…031`, `MF1-E-051`) tạm ra khỏi mẫu số, không đo theo A |
| Q-5 | Việc đã chốt nhưng chưa code của gói flow phụ Bảo có tính vào mẫu số trước demo? | `QĐ-116q` (hạn thu hồi thường 5 ngày LV, trần 10 ngày LV khi Request tiếp tục đứng chờ), `QĐ-49g` (khoản chi nội bộ), `QĐ-117a` (quyền theo vai khi kho hết) | `SBFREM` #7, #9, #1: chưa code, chưa SPEC | Tính nếu gói Bảo merge trước demo; nếu không, chuyển 5 ca (`SBF03-E-009`, `SBF03-E-010`, `SBF03A-E-011`, `SBF11-H-009`, `SBF20-H-014`) sang "sau demo" |
| Q-6 | O-2 — bản tóm tắt hằng tháng cho Người duyệt chi (bảng đèn) | `SBF-11` §4.5, `QĐ-99h`, `FR-5.14` | `SBFREM` O-2: chưa chốt, khuyến nghị cũ bỏ khỏi BRD | Bỏ khỏi mẫu số (ma trận không có ca); ghi QĐ khi chốt |
| Q-7 | O-3 — `SBF-07a` liên kết Request cấp mới + trần chờ 10 ngày LV tính tới bước duyệt chi | `SBF-07a` §4.8, `QĐ-104j` | `SBFREM` O-3: chưa chốt, không code | Không đưa trần 10 ngày vào mẫu số; giữ `SBF07A-H-007` (Request được duyệt ⟹ không thu hồi) do IT tự xét |
| Q-8 | GH-2 "tuần lịch" bắt đầu ngày nào, theo múi giờ nào? | `QĐ-111h`, `QĐ-103c`: "tuần lịch" | *[R]* mô tả API BE `origin/dev` (route nháp, case B, Request tiếp tục): Thứ Hai → Chủ nhật, múi giờ tổ chức; Request rút/bị từ chối vẫn đếm; mở lại Thứ Hai kế tiếp (`details.resetsOn`) | Trùng khuyến nghị cũ ⟹ Owner xác nhận để ghi vào sổ QĐ; ca biên đã thêm `MF1-E-118` |
| Q-9 | Hạn IT nộp hóa đơn 5 ngày LV **từ ngày mua** | `QĐ-115an`, `QĐ-103w`, `SBF-19` §4.1 | `INV` §1.2: phần này lệch (code đếm theo kỳ thiếu hóa đơn), để ngoài gói | Giữ `SBF19-E-027` mức P3, chấp nhận lệch trước demo, đưa vào Prompt 4+6 |
| Q-10 | Hồ sơ thuế nhà cung cấp còn vai trò gì? | `US-12-09`, no-tax-zero (`NO_PROFILE` ⟹ thuế ước tính 0 ở preview/thuê bao) | `DEC-1203` lần 4: hóa đơn không dùng hồ sơ thuế | Chỉ còn cho ước tính ở preview/thuê bao (`MF1-E-027`); không ảnh hưởng hóa đơn — xác nhận để audit không coi là lỗi |
| Q-11 | *[R]* Request **chờ có kiểm soát ở bước duyệt chi** (chưa có Người duyệt chi dùng được) — ai rút được? | `QĐ-113d`: người xin chỉ rút trước quyết định đầu tiên (đã có quyết định nhu cầu ⟹ không); `QĐ-116b`: trưởng phòng chỉ rút ở hàng đợi trình / bị chặn / chờ dự phòng | `US-05-08` AC-6: "Request ở trạng thái *chờ có kiểm soát* vì chưa có người duyệt hợp lệ ⟹ người xin rút được", không phân biệt bước | Đọc AC-6 chỉ cho bước nhu cầu đứng chờ (`QĐ-110i`) — đã đo ở `MF1-E-130`; ở bước chi Request nằm chờ tới khi có Người duyệt chi (không ai rút). Nếu Owner muốn cho rút ở bước chi thì cần QĐ mới |

## Review độc lập (Opus, 03/12/2026)

> **Skill Preflight:** `agent-skills:code-review-and-quality` (skill quy trình review; mapping thay `docs-sync-check` — không có trong inventory), `superpowers:verification-before-completion`
> (mọi số đếm và dấu vết test sinh bằng lệnh trong lượt này). Fresh context, tự làm, không subagent; không sửa code, không commit, không chạy test. Ca reviewer thêm mang tiền tố `[R]` ở cột Mô tả;
> dấu vết test của ca `[R]` tính đúng cách §3 (`git grep -l -F` trên `36f07b712`); ca không có token riêng ghi "không thấy (không có token riêng)".

### Nguồn đã đọc thêm

| Nguồn | Phần đã đọc |
| --- | --- |
| `BE-UserStory/epics/EP-05.md` | AC đủ dòng: `US-05-02`, `US-05-08`, `US-05-09`, `US-05-10`; tiêu đề AC cả epic |
| `BE-UserStory/epics/EP-06.md` | AC đủ dòng: `US-06-12`, `US-06-14`, `US-06-16`, `US-06-06`; tiêu đề + đoạn đầu AC: `US-06-01`, `US-06-09`, `US-06-10`, `US-06-11`, `US-06-15`, `US-06-20` |
| `BE-UserStory/epics/EP-07.md` | tiêu đề + đoạn đầu AC: `US-07-01`, `US-07-13`, `US-07-15` (AC-2, AC-3, AC-4, AC-9, AC-13 đọc đủ) |
| `Decisions/Bộ chính sách khởi tạo.md` | `POL-MF1` (quy định 1–13, checklist `1.2`/`1.6`/`1.7`, câu chặn cứng, câu đối chiếu), `POL-MF4` (quy định 1–12, ngoại lệ, checklist `4.7`), `POL-SAAS` (quy định 1–14, ngoại lệ) |
| `Requiments/Quy trình và chính sách theo main flow.md` | mục lục; MF-1 `1.1` (chính sách, điều kiện, Hạn), Hạn của `1.2`→`1.10`, *Ngoại lệ riêng của MF-1*; MF-4 `4.4` điều kiện, *Ngoại lệ riêng của MF-4* |
| `Requiments/giai-thich-flow-ngan-sach.md` (bản 1, 03/12) | §1.2, §2.2, §3.2, §4.2, §5.2, §5.3, §8 |
| Sổ QĐ | toàn văn `QĐ-22`, `QĐ-39b`, `QĐ-93b`, `QĐ-94c`, `QĐ-95d`, `QĐ-96b`, `QĐ-100t`, `QĐ-103b`, `QĐ-104g`, `QĐ-111h`, `QĐ-113d`, `QĐ-115j`, `QĐ-116az`, `QĐ-116e`, `QĐ-116h`, `QĐ-116al`, `QĐ-118c`; đoạn đầu 23 mã khác (kiểm mẫu) |
| BE `origin/dev` `36f07b712` | `plan-switch-2026-12-03/SPEC.md` (header, §1.1, §10, AC-18); `access-request.policy.ts` (`mayRequest`) + spec; `identity-access/README.md` (`RequestPartyEligibilityApi`); thông điệp `REQUEST_PARTY.INELIGIBLE`; mô tả API GH-2 ở controller nháp / case B / Request tiếp tục |
| `CAT` | `REQUEST_PARTY.INELIGIBLE`, `FINANCE.SETUP_INCOMPLETE`, `ACCESS_REQUEST.*`, `GROUP_REQUEST.*`, `SPEND.*`, `BUDGET*.*` (danh sách mã), `BUDGET.COMMITMENT_*`, `ASSESSMENT.TERM_NOT_FIT_KIND` |

**Vẫn chưa đọc:** toàn văn BRD, `mainflows.md`, `Định nghĩa phạm vi & nghiệp vụ.md` phần V, `giai-thich-kho-gia-han-chi-phi-ngan-sach.md`; AC đủ dòng của `US-05-04/06/14/17/22/23/25`,
`US-06-04/17/18/19`, `US-07-04/05/07`, cả `EP-12`; `DEC-1203`/`DEC-1204` (C-1, C-2, C-3, C-6, C-7 chấp nhận theo người viết, không đọc lại).

### Số ca trước / sau theo flow (đếm bằng script trên file)

| Flow | Trước (H / E / Tổng) | Sau (H / E / Tổng) | Thêm `[R]` | Xóa | Sửa |
| --- | --- | --- | --- | --- | --- |
| MF-1 | 48 / 110 / 158 | 50 / 132 / 182 | 29 (3 H, 26 E) | 5 (1 H, 4 E) | 4 |
| MF-4 | 16 / 33 / 49 | 17 / 40 / 57 | 8 (1 H, 7 E) | 0 | 0 |
| SBF-03 | 7 / 19 / 26 | 7 / 20 / 27 | 1 | 0 | 0 |
| SBF-03a | 4 / 11 / 15 | 4 / 11 / 15 | 0 | 0 | 0 |
| SBF-07a | 7 / 13 / 20 | 7 / 13 / 20 | 0 | 0 | 0 |
| SBF-11 | 10 / 23 / 33 | 12 / 26 / 38 | 5 (2 H, 3 E) | 0 | 0 |
| SBF-11a | 5 / 7 / 12 | 5 / 7 / 12 | 0 | 0 | 0 |
| SBF-15 | 7 / 15 / 22 | 7 / 15 / 22 | 0 | 0 | 0 |
| SBF-17 | 11 / 24 / 35 | 11 / 26 / 37 | 2 | 0 | 1 |
| SBF-19 | 12 / 30 / 42 | 12 / 30 / 42 | 0 | 0 | 0 |
| SBF-20 | 14 / 21 / 35 | 14 / 21 / 35 | 0 | 0 | 0 |
| **Tổng** | **141 / 306 / 447** | **146 / 341 / 487** | **45** | **5** | **5** |

Script đếm cho ra đúng số của người viết ở 7 flow không đổi — phương pháp đếm khớp. Mẫu số mới: HAPPY 146/146, EXC ≥ 307/341.

### Sửa của reviewer

| ID | Sửa | Lý do / nguồn |
| --- | --- | --- |
| `MF1-H-039` | Người nhận nhắc SLA: bước nhu cầu nhắc cả **người yêu cầu**; bước chi chỉ Người duyệt chi + Super Admin nhận cảnh báo nghẽn | `US-05-09` AC-1/AC-4/AC-12, QT `1.2`/`1.7` (Hạn) — kết quả cũ "chỉ nhắc người giữ bước" thiếu |
| `MF1-E-002` | Bỏ vế "báo Super Admin"; thêm mã `NO_DEPARTMENT` 409 / `REQUEST_PARTY.INELIGIBLE` 422 | Không nguồn nào nói hệ thống tự báo Super Admin; `CAT` chỉ bảo người dùng liên hệ Super Admin |
| `MF1-E-004` | Thêm 409 `FINANCE.SETUP_INCOMPLETE` và vế Request nội bộ không bị chặn | `US-05-02` AC-12, `CAT` |
| `MF1-E-063` | Ghi rõ chỉ là chốt chặn phòng thủ (Người duyệt chi không gửi/nhận Request được) | `QĐ-104g`; tránh audit coi là đường người dùng thật |
| `SBF17-E-007` | Gộp vế "người thụ hưởng chưa có email công việc" từ `MF1-E-080` | ca trùng (dưới) |
| Xóa `MF1-E-072` | trùng `SBF17-E-016` (cùng `PROVISIONING.NOT_IN_CHARGE`, `QĐ-118d`) | cùng luật đếm hai lần trong mẫu số; giữ ở flow sở hữu bước cấp (`SBF-17`) |
| Xóa `MF1-E-079` | trùng nguyên văn `SBF17-E-006` (`QĐ-114x`) | như trên |
| Xóa `MF1-E-080` | trùng `SBF17-E-007` (`PERSONAL_ACCOUNT`) | như trên; vế thừa đã gộp |
| Xóa `MF1-E-083` | trùng `SBF17-E-010` + `SBF17-E-011` (`QĐ-103r`, `QĐ-83a`, `QĐ-104k`(4)) | như trên |
| Xóa `MF1-H-048` | trùng `SBF17-E-019` (`QĐ-118h`, tự thực thi) — cùng luật mà một bản `HAPPY`, một bản `EXC` | như trên |
| Q-1, Q-2, Q-8 | Viết lại; thêm Q-11, C-8, C-9 | xem dưới |

Không xóa ca nào vì "thuộc phạm vi đã bỏ": không ca nào chạm nhắc/thu lời mời, `K3`, Shadow IT tự động; đổi gói tại chỗ chỉ còn ca từ chối `MF1-E-103` (đúng mục 16).

**Ca `[R]` đã thêm:** MF-1 `H-049…051`, `E-111…136`; MF-4 `H-017`, `E-034…040`; SBF-03 `E-020`; SBF-11 `H-011…012`, `E-024…026`; SBF-17 `E-025…026`. Nhóm chính: Người duyệt chi / chưa xếp phòng
không gửi, không nhận (`E-111/112`); gửi thay, thiếu trường, chốt cứng chính sách, gói không nhận Request nhóm; trình Request thiếu giá, mục bị chặn trong lô, trình lại thiếu ghi chú, hồ sơ bổ sung;
quyền xem số ngân sách; từ chối không lý do, vai sai, snapshot bất biến, phạm vi *đang chờ*; cảnh báo nghẽn; câu đối chiếu `CONF_SAME_GROUP_HELD`; vòng đời cam kết (khớp một phần, trả phần dư, thất bại khi đã mua);
MF-4 trả lại đề xuất, `BM-10` thiếu file/số, quyền xem, vai, Người duyệt chi không sửa số, ghế đóng trước 01/01; đèn và điều chỉnh (SBF-11); race seat cuối, Assignment không Request (SBF-17).

### Kiểm mẫu (~25 %)

Đối chiếu trực tiếp nguồn của khoảng 110 ca, ưu tiên P1, tiền, quyền: các ca trích `QĐ-103b`, `QĐ-104g`, `QĐ-93b`, `QĐ-95d`, `QĐ-100t`, `QĐ-111h`, `QĐ-113d`, `QĐ-116b`, `QĐ-115ac`, `QĐ-116e`, `QĐ-116az`,
`QĐ-111ap`, `QĐ-115aj`, `QĐ-110q`, `QĐ-116l`, `QĐ-118d/e/h`, `QĐ-110d`, `QĐ-103r`, `QĐ-115h`, `QĐ-116aw`, `QĐ-111u/w`, `QĐ-111ad`, `QĐ-114z`, `QĐ-116au`, `QĐ-116af`, `QĐ-111ak`, `QĐ-104h`,
`QĐ-116ah`, `QĐ-111l`, `QĐ-97c`, `QĐ-111ag`, `QĐ-116h`, `QĐ-116al`; cả 13 ca `PS` (`MF1-H-042/043`, `MF1-E-097…109`); các ca MF-4 B4–B7 so với `US-06-09/11/15` và `POL-MF4`. Kết quả: **không** có mã QĐ
trích sai nội dung; 4 ca kết quả đúng thiếu/sai (đã sửa ở bảng trên); 5 cặp trùng chéo MF-1 ↔ `SBF-17`. Ưu tiên: không đổi (P1 của người viết hợp lý). Chưa kiểm lại cột dấu vết test của ca cũ.

### Kiểm Q-1…Q-10 và C-1…C-7

- **Q-1 — đúng, nặng hơn người viết nghĩ.** `QĐ-103b`, `QĐ-104g`, `QĐ-93d`, `US-05-02` AC-13/AC-21, `POL-MF1` (3) đều cấm; code `dev` **đã** chặn bằng `REQUEST_PARTY.INELIGIBLE` (422).
  `PS` §1.1 suy "Người duyệt chi gửi được" từ `mayRequest` (chỉ chặn Super Admin) mà bỏ sót `RequestPartyEligibilityApi` ⟹ AC-18 (kỳ vọng 201) **sai cả nguồn lẫn code**; nếu giữ, test gói đổi gói sẽ đỏ
  hoặc kéo coder nới cổng. Đã thêm ca ngay (`MF1-E-111/112`), không chờ chốt.
- **Q-2 — nhận định "`PS` chỉ nêu `F-16` của `QĐ-90d`" là sai:** `PS` §10 liệt kê `QĐ-115j`, `QĐ-116az`(1), `QĐ-103c`, `QĐ-90d`, `QĐ-94c`(5). Chỗ ngầm thay mà **không** liệt kê: `QĐ-96b` (câu "quyền cũ đi tới ngày
  kết thúc như thường" — `PS` §10 gán nhầm câu này cho `QĐ-94c`(5)), QT `Quy trình…` *Ngoại lệ riêng của MF-1*, sơ đồ `SBF-03` §4.4/§5.2. Khuyến nghị giữ: `PS` thắng; bổ sung danh sách sửa.
- **Q-3** đúng (`CAT` `ASSESSMENT.TERM_NOT_FIT_KIND` bảo IT nên từ chối; `QĐ-116h` + `POL-MF1` (5) bảo IT chỉnh) — giữ khuyến nghị.
- **Q-4, Q-5, Q-6, Q-7, Q-9, Q-10** — nguồn trích khớp, khuyến nghị hợp lý; danh sách 9 ca F-1 và 5 ca SBFREM đúng ID.
- **Q-8** — code đã chọn Thứ Hai–Chủ nhật, múi giờ tổ chức, `resetsOn`; trùng khuyến nghị ⟹ chỉ cần Owner xác nhận để ghi QĐ.
- **C-4** đúng (`QĐ-116az` toàn văn); **C-5** đúng (`QĐ-116al` chặn 422). C-1, C-2, C-3, C-6, C-7 không đọc lại `DEC-1203/1204` — chấp nhận.
- **Mới:** Q-11 (ai rút Request chờ có kiểm soát ở bước chi), C-8 (`QĐ-94c`(2) vs `QĐ-100t`), C-9 (người nhận nhắc SLA).

### Đánh giá độ đầy đủ còn lại

- **MF-1:** AC của các US cốt lõi (gửi, rút, SLA, kiểm ngân sách, lô, dự phòng, duyệt chi, vòng đời cam kết) đã soát; khoảng trống chính còn ở AC đủ dòng của `US-05-17` (Request nhóm), `US-05-22` (GH),
  `US-05-25` (phiếu), `US-06-17` (một bước) — ước 5–10 ca biên P3 chưa có.
- **MF-4 / SBF-11:** đã soát `POL-MF4` + AC chính; tài liệu đính kèm phiên bản/đề xuất (`BUDGET_ATTACHMENT.*`, `US-06-09` AC-24→26, `US-06-10` AC-14→16) chưa thành ca — ước 3–5 ca P3.
- **SBF-17/19/20:** chưa đọc `EP-12` (`US-12-16/17/18/20`) và `giai-thich-kho-gia-han-chi-phi-ngan-sach.md` — đây là phần **rủi ro thiếu ca lớn nhất** còn lại (kho, seat-tháng, hóa đơn kho); nên có một lượt soát riêng trước Prompt 4+6.
- **Nợ đã biết** (không thành ca vì `giai-thich-flow-ngan-sach` §8 tự khai): bảng ngân sách năm sau của Finance thiếu Request đã duyệt chưa cấp / `K1` có Request — có thể lệch màn Người duyệt chi (hoãn Prompt 4+6).
