# Flow phụ (SBF) còn lại — 03/12/2026

> **Skill đã dùng:** `superpowers:verification-before-completion` — mỗi trạng thái code dưới đây lấy từ lệnh `git grep` / `git show` trên
> `origin/dev` = `2e27dfe6b` (fetch 03/12) trong lượt này; điều không chạy thì ghi "chưa xác minh". Không chạy test, không sửa code.
>
> **Nguồn gốc danh sách:** file kiểm kê gốc là Docs `Research-AI/redesign-2026-11-21/SBF-CODE-INVENTORY-2026-11-25.md` (viết tắt **INV**,
> kiểm trên `origin/int/redesign-w3` `444e6fc3`); handoff gọi nó là "SBF-INVENTORY" (`coordinator-2026-11-25/HANDOFF-CHAT.md:33,42`,
> `coordinator-2026-11-28/HANDOFF-CHAT.md:83`, `redesign-w8-2026-12-01/SPEC.md:63`). Lộ trình Owner: đợt 8 ⟹ **đợt 7 = flow phụ còn lại**
> (implement + test, seed chỉ cho 5 MF và vài flow phụ quan trọng) ⟹ Prompt 4+6 (`coordinator-2026-11-30/HANDOFF-CHAT.md:29`); 02/12: "SPEC/PLAN các
> flow phụ chưa code (giao Bảo)" (`coordinator-2026-12-02/HANDOFF-CHAT.md:45`). Danh sách SBF hiện hành: 22 file `Docs/Diagrams/supporting-business-flows/SBF-*.md`
> (không đổi từ `d5425bd` 23/11).
>
> Viết tắt: `m/` = `src/modules/`; `DEC-1202` = BE `docs/reviews/coordinator-2026-12-02/DECISIONS.md`; `DEC-1203` = `coordinator-2026-12-03/DECISIONS.md`
> (nhánh `docs/specs-2026-12-03`); `TV2` = BE `docs/reviews/tool-vendor-2026-12-02/v2/SPEC.md`; QĐ = Docs `Decisions/project-decisions.md`.

## 1. Tóm tắt

- 11 SBF **đủ** theo INV:31–35,40–43 (`01a`, `03a`, `04`, `04a`, `05`, `05a`, `07a`, `11a`, `13`, `15`, `16`); `SBF-19`, `SBF-20` phần đợt 3–6 đã vào `dev`.
- **Còn 11 việc đợt 7** (INV:75–87) + **3 điểm cần Owner** (INV:89–93) + **1 việc mới** do Owner chốt 02–03/12 (bằng chứng tệp bắt buộc,
  `DEC-1202:141-150`, đã có SPEC). Kiểm lại trên `origin/dev` 03/12: **chưa việc nào trong 11 việc được code** (bằng chứng ở cột 4).
- Dính gói **Tool + vendor ⟹ MF-5**: việc #5 (ô QĐ-116k — đã nằm trong `TV2` §5), điểm Owner O-1 (job đối soát connector), và các phần mở rộng
  `SBF-04`/`04a`/`05`/`05a` của `TV2` (không phải việc đợt 7 nhưng chạm cùng flow). Owner đã dời cả gói tool-vendor sang **Nhóm 3: sau demo**
  (`DEC-1202:167-170`).
- Không tìm thấy gói tên `plan-switch` trong BE (`git grep`/`git log --grep` 0 kết quả) — cột "gộp" không dùng tên này.

## 2. Bảng flow phụ còn việc

Cỡ theo INV:73 (S ≤ 1 ngày, M 2–3 ngày, L > 3 ngày). Ưu tiên đề xuất: **P1** = trước/sát demo hoặc đã có SPEC; **P2** = đợt 7 chính; **P3** = sau demo / chờ Owner.

| # | Mã SBF / tên | Việc còn thiếu (thiết kế · code · test · seed · FE) | Code trên `origin/dev` (route? test?) | Tool-vendor + MF-5? | SPEC | Gộp với gói | Ưu tiên |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | **Nhiều SBF** (`09`, `05a`, `08`, `07a`, `17`, `18`, `20`) — bằng chứng IT Admin | Mọi chỗ IT ghi bằng chứng: **tệp bắt buộc**, chữ tùy chọn, một mã `EVIDENCE_FILE_REQUIRED`; cả `deviceVoid`, `saasIssueMarkDuplicate`, `subscriptionLineSeatCorrection` · code + test + OpenAPI + FE cùng đợt + seed v5b xanh (`it-evidence-file-2026-12-03/SPEC.md` §1.1; `DEC-1203:48-54`) | Hiện tệp **tùy chọn**: `m/licensing/provisioning/provisioning.dto.ts:54,65,97,102,118`, `m/usage/vendor-account-review-queue/vendor-account-review.dto.ts:58` (`DEC-1202:145-148`) — chưa code luật mới | Không (chạm `SBF-08`/`07a` hồ sơ tài khoản nhưng không đụng usage/collector) | **Có** — `docs/reviews/it-evidence-file-2026-12-03/SPEC.md` 2.2 + `PLAN.md` | `it-evidence-file` (prompt `NEON-PROMPT-it-evidence-file.md`) | **P1** (Owner: làm ngay, `DEC-1203:6`) |
| 1 | **`SBF-17` + `SBF-20`** — Quyền theo vai `ROLE_RIGHT` | Thiết kế: route IT ghi thẳng không Request, căn cứ `ROLE_RIGHT` ở sổ số seat + `roleBasis`, mua đúng 1 seat khi kho hết, giữ 5 ngày LV rồi thu hồi qua `SBF-18` (`ROLE_RIGHT_KEEP_WORKING_DAYS`), danh sách cho Super Admin · code · test · FE (INV:77; QĐ:214 `QĐ-104g`, :216 `QĐ-106f`, :393 `QĐ-117a`) | **Không có**: `git grep "ROLE_RIGHT\|roleBasis\|birthright"` = 0; `POST /provisioning-tasks` vẫn bắt `requestId` (`m/licensing/provisioning/provisioning.dto.ts:22`) | Không (đối soát `SBF-08` chỉ cần coi là có căn cứ — điểm nối nhỏ) | Chưa | Riêng (đợt 7) — **L** | P2 |
| 2 | **`SBF-10`** Personal Data Export & Correction | Toàn bộ: gửi yêu cầu xuất/sửa, chống trùng, file đọc được (kể cả quyền gắn máy `QĐ-116p`), link có kiểm soát, định tuyến, 4 điểm `QĐ-116r`, đổi email ⟹ việc IT · thiết kế + code + test + FE (INV:38,78; QĐ:889) | **Chưa có route nào**: `git grep "personal-data\|PersonalData\|data-export-request\|correction-request"` = 0 (chỉ khớp `closure.dataExported` của gia hạn, không liên quan) | Không | Chưa | Riêng — **L** | P2 (flow duy nhất "Chưa có"; nên có tối thiểu cho bảo vệ đồ án) |
| 3 | **`SBF-09`** SaaS Issue — báo lỗi quyền gắn máy (W2-24) | `POST /me/device-software/{activationId}/issues`, cột `saas_issues.device_activation_id`, đổi `saasIssueList/Get`, guard · migration + code + test + **báo FE** (phá contract 2 operation) (INV:37,79; QĐ:383 `QĐ-116p`) | **Chưa**: `git grep device_activation_id\|deviceActivationId` = 0; `routes.md:279` chỉ có `GET /me/device-software` | Không | Chưa (căn cứ cũ `redesign-w2-2026-11-22/SPEC.md:64`, W2-Q2) | Có thể gộp với `it-evidence-file` (cùng sửa đóng phiếu SaaS) — **M** | P2 |
| 4 | **`MF-3`/thu máy** — máy bàn `PC` khi điều chuyển sinh việc thu máy | **Cần QĐ mới** (trái `QĐ-115w`/MAY-09) · migration nguồn điều chuyển · code + test (INV:80) | **Chưa**: `DeviceReturnTask.offboardingCaseId` vẫn bắt buộc (`prisma/models/devices.prisma:165`; migration `20261124100100_devices_register_lifecycle/migration.sql:66` NOT NULL) | Không | Chưa | Riêng — **S–M** | P3 (chờ Owner ra QĐ) |
| 5 | **`SBF-08`** — ô *số tài khoản đang hoạt động ở hãng* (QĐ-116k) + hồ sơ mức dòng | Bảng `subscription_line_vendor_account_counts`, `PUT/GET /subscription-lines/{id}/vendor-account-count`, gợi ý từ import Members, hồ sơ `ACCOUNT_COUNT` · code + test + FE + seed (INV:81; QĐ:795; `TV2:188-200`) | **Chưa**: `git grep "VENDOR_ACCOUNT_COUNT\|ACCOUNT_COUNT"` = 0 | **Có** — so số tài khoản ở hãng với ghế đã cấp, gợi ý từ file vendor Members (`DEC-1202:116`) | **Có** — `docs/reviews/tool-vendor-2026-12-02/v2/SPEC.md` §5 (2.0, **chưa review**, `DEC-1202:170`) | **tool-vendor** | P3 (gói tool-vendor sang sau demo, `DEC-1202:169`) |
| 6 | **`SBF-08`** — thực thi lại (`RE_EXECUTION`) | Quyết định *cấp lại* / *thu hồi lại* mở tác vụ `SBF-17`/`SBF-18` nguồn `RE_EXECUTION` · thiết kế (mở rộng DTO quyết định) + code + test + FE (INV:36,82) | **Chưa**: enum có (`prisma/models/licensing.prisma:241`, `m/licensing/public/licensing.types.ts:293`) nhưng quyết định chỉ `FALSE_ALARM`/`OUT_OF_PROCESS` (`m/usage/vendor-account-review-queue/vendor-account-review.dto.ts:12`) | **Một phần** — hồ sơ `SBF-08` sinh từ đối soát vendor/collector (`NO_ASSIGNMENT`, `COLLECTOR_UNLISTED`) của MF-5; nhưng việc là nhánh xử lý, không đụng usage/Tool | Chưa (`TV2:199` giữ DTO chặn quyết định khác) | Nên làm **sau** tool-vendor (cùng hàng `SBF-08`) — **M** | P2 |
| 7 | **`SBF-03` + `SBF-18`** — `QĐ-116q` hạn thu hồi thường + trần giữ quyền | Tham số hạn thu hồi thường 5 ngày LV + nhắc quá hạn cho hết hạn/hoàn trả/điều chuyển/`MF-5`; trần 10 ngày LV khi Request tiếp tục đứng chờ ⟹ mở thu hồi · tham số + job + test (INV:29,45,83; QĐ:703) | **Chưa**: `REVOCATION_OVERDUE` chỉ ở nghỉ việc (`m/personnel/README.md:121`, `m/personnel/departure-deadline/revocation-overdue.job.ts`); `hasPendingRenewal` không có trần (`m/requests/renewal-request/renewal-hold.listener.ts:30`) | **Một phần** — thu hồi do `MF-5` (ghế ma) cũng phải có hạn/nhắc; không đụng Tool/vendor | Chưa | Riêng — **S–M** | P2 |
| 8 | **`SBF-17`** — nhánh lời mời chưa nhận + SLA cấp 2 ngày LV | Nhắc sau 3 ngày, thu lại + đóng thất bại sau 14 ngày; cảnh báo quá SLA cấp (`QĐ-94j`, QĐ:807) · job + test (INV:44,84) | **Chưa**: `INVITATION_REMINDER_DAYS` chỉ ở định nghĩa/kiểm tham số (`m/operating-parameters/parameter-definitions.policy.ts:257,534,537`), không job đọc; SLA chỉ `NEED/IT_ASSESSMENT/SPEND_APPROVAL` (`m/requests/sla/step-sla.policy.ts`, `SLA_STEP_KINDS`) | Không | Chưa | Có thể đi cùng #7 (cùng kiểu job nhắc/hạn) — **M** | P2 |
| 9 | **`SBF-11`** — khoản chi phí phần mềm nội bộ do Finance ghi | Route/bảng ghi khoản nội bộ vào 1 Cost Center, vào thực chi + ảnh chụp tháng · code + test + FE (INV:39,85; QĐ:721 `QĐ-49g`) | **Chưa**: `git grep "internalCost\|internal_cost\|INTERNAL_COST"` = 0 | Không | Chưa | Gần `invoice-one-touch` / F-1 (`f1-boundary-month-2026-12-03`) vì cùng thực chi Finance; nên tách riêng — **S–M** | P2 |
| 10 | **`SBF-02`** — tạm dừng khuyến nghị khi nghỉ dài | Khuyến nghị chưa quyết **tạm dừng** thay vì đóng `OUT_OF_SCOPE`, tiếp tục khi quay lại (`US-03-03` AC-1/2) · code + test (INV:28,86) | **Chưa**: vẫn đóng `OUT_OF_SCOPE` khi cổng `LEAVE_OR_HANDOVER` (`m/optimization/usage-rules/usage-rules-seat.service.ts:185-196`) | **Có** — nằm trong luật ghế ma `MF-5`/`SBF-04` (`usage-rules-seat.service.ts`, cùng file `TV2` Q-7 sửa: `TV2:184,543`) | Chưa | **tool-vendor** (cùng file usage-rules, tránh xung đột) — **S** | P2/P3 (theo lịch tool-vendor) |
| 11 | **`SBF-01`** — dọn nhỏ | (a) Bước 5 checklist đọc trạng thái import usage thật; (b) cột cờ *tài khoản máy* trong mẫu nhập ghế (`QĐ-116z`, QĐ:385) · code + test (INV:26,87) | **Chưa**: bước 5 luôn `NOT_AVAILABLE`/`NOT_BUILT_YET` (`m/onboarding/onboarding.service.ts:201`); import cố ý không ghi cờ máy (`m/data-import/seat-baseline-import/seat-baseline-rows.policy.ts:129`) | **(a) Có** — bước 5 = có nguồn/import usage (MF-5); (b) không | Chưa | (a) **tool-vendor**; (b) riêng — **S** | P2 |

**Test của lõi các flow trên** (đếm file spec/test có tên module trên `origin/dev`, chỉ để biết có nền test, không phải test cho việc còn thiếu):
`saas-issue` 19, `provisioning` 63, `vendor-account` 10, `usage-rules` 9, `seat-baseline` 19, `onboarding` 5, `long-leave` 4, `expiry` 12,
`renewal-hold` 1, `budget-review` 12, `device-return` 8, `revocation-overdue` 0. **Việc còn thiếu (1–11) chưa có test nào** vì chưa có code.

### 2.1. Phần mở rộng của gói tool-vendor trên SBF "đủ" (không phải việc đợt 7, ghi để thấy phạm vi MF-5)

| SBF | Phần mở rộng | Nguồn |
| --- | --- | --- |
| `SBF-04a` Usage Evidence Intake | `rowMeaning` `ACTIVE_IN_WINDOW`, `MEMBER_LIST`, ghép roster, hồ sơ nguồn ChatGPT Business | `TV2:106-175`; `DEC-1202:115,158` |
| `SBF-04` Ghost-Seat | Q-7 chặn ghế K1 nhận kết luận vắng từ nguồn workspace | `TV2:183-184,543` |
| `SBF-05` / `SBF-05a` Device + Collector | Khóa wire Tool hiện tại; kênh mới `POST /ai-account-usage-batches` + `collector_account_days`; thông báo minh bạch QĐ-62q; Tool T-1/T-2/T-3 | `TV2:81-104,205-295,312-352`; `DEC-1202:133` |
| Seed MF-5 | 6 máy ~30 ngày lịch sử Codex/Claude/agy, vendor ChatGPT đủ G1–G4 | `DEC-1202:152-159` |

## 3. Ba điểm cần Owner (INV:89–93; nhắc ở `coordinator-2026-11-25/HANDOFF-CHAT.md:42`)

| # | Điểm | Khuyến nghị đã ghi | Tool-vendor + MF-5? | Trạng thái 03/12 |
| --- | --- | --- | --- | --- |
| O-1 | **Job đối soát connector hằng ngày** của `SBF-08` (GitHub đọc thật) — **L** | Không code; ghi giới hạn, demo MF-5 dùng file mô phỏng (V-Q2, V-Q8) (INV:91) | **Có** — nguồn vendor tự động cho MF-5 | Chưa thấy Owner chốt trong `DEC-1202`/`DEC-1203`; `TV2` không có connector (chỉ file vendor + Tool). Code: không có `*.job.ts` đối soát (chỉ `m/usage/vendor-account-review/vendor-account-evidence-retention.job.ts`) |
| O-2 | **Bản tóm tắt hằng tháng cho Người duyệt chi** (`FR-5.14`, bảng đèn) | O1 đề xuất bỏ khỏi BRD (INV:92) | Không | Chưa chốt. Code chỉ có cảnh báo license `FR-5.14` vào inbox (`m/licensing/licensing-alerts.policy.ts:6`), không có bản tóm tắt tháng |
| O-3 | **`SBF-07a`** liên kết Request cấp mới + trần chờ 10 ngày LV (`QĐ-104j`, QĐ:789) — **S** | Owner đã coi `SBF-07a` đủ ở `QĐ-118c` (QĐ:510) (INV:93) | Một phần (hồ sơ ngoài quy trình sinh từ đối soát MF-5) | Chưa chốt; không có code |

## 4. Thứ tự đề xuất

1. **P1** `it-evidence-file` (đã SPEC 2.2, Owner chốt) — chạm nhiều SBF, nên xong trước để các việc sau theo luật tệp mới.
2. **P2 không đụng MF-5** (có thể giao Bảo song song): #2 `SBF-10` (L), #1 `ROLE_RIGHT` (L), #7 + #8 (job hạn/nhắc), #3 (gộp/đi sau `it-evidence-file`), #9, #11(b), #6 (sau tool-vendor nếu kịp).
3. **Theo lịch tool-vendor (sau demo)**: #5, #10, #11(a), phần mở rộng §2.1; hỏi O-1 cùng lúc review `TV2`.
4. **Chờ Owner**: #4 (QĐ mới), O-2, O-3.

## 5. Giới hạn của bảng này

- Trạng thái "đủ" của 11 SBF lấy từ INV (25/11, ref `444e6fc3`); lượt này **chỉ kiểm lại 11 việc còn thiếu** trên `origin/dev` `2e27dfe6b`,
  không kiểm lại toàn bộ 11 SBF đủ (đó là việc của Prompt 4+6, `coordinator-2026-11-30/PROMPT-4-6-TASKS.md:37` nhóm A1-SBF).
- Không chạy test/CI; số file test chỉ là đếm tên file.
- FE: không đọc repo FE — cột "FE" chỉ ghi việc FE sẽ phải làm theo thiết kế.

## Chia gói (Owner 03/12)

| Gói | Việc |
| --- | --- |
| **tool-vendor + MF-5** (Owner) | #5, #6, #10, #11a, O-1, phần MF-5 của #7 |
| **flow phụ** (Bảo) | E (bằng chứng có tệp — SPEC 2.2), #1, #2, #3, #4, #7 phần chung, #8, #9, #11b, O-2, O-3 |
