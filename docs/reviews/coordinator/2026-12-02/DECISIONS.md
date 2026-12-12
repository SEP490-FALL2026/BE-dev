# Đợt 8 — quyết định điều phối sáng 02/12/2026 (mọi làn đọc file này cùng ERRATA)

Luật chung (Owner 02/12): **chạy qua đêm/tự động thì không dừng để hỏi**. Việc cần chọn ⟹ tự chọn phương án an toàn nhất,
phù hợp SPEC/ERRATA, ghi vào `OVERNIGHT-DECISIONS-<làn>.md` (quyết định + lý do + cách đảo ngược), rồi làm tiếp.
Chỉ dừng khi: xóa test/code chưa được duyệt, đổi nghiệp vụ ngoài SPEC, push lên `dev`/`main`, hoặc hành động phá dữ liệu.
Push nhánh làn của mình (`fix/w8-tests`, `feat/w8-ai`, `feat/w8-seed`) và chạy CI tay trên nhánh đó: **được phép, không cần hỏi**.

## Phân công từ 02/12

| Làn  | Nhánh / worktree                  | Người/agent | Ghi chú                                                               |
| ---- | --------------------------------- | ----------- | --------------------------------------------------------------------- |
| TEST | `fix/w8-tests` / `Code/w8-tests`  | Codex       | Tiếp T6 → đo CI từng tên; T7 chỉ xóa đúng các dòng Owner duyệt ở dưới |
| AI   | `feat/w8-ai` (đã push `11d9ec70`) | **Bảo**     | A0 xong; tiếp A3S (ưu tiên — làn SEED S4 chờ) → A1…A8 → D1            |
| SEED | `feat/w8-seed` / `Code/w8-seed`   | **Cursor**  | Tiếp S0a (local `0d7f8aef`) → S0b…S3 → S5 → S6; S4 chờ A3S vào `int`  |

## Thứ tự ưu tiên (Owner 02/12)

1. **Đợt 8 = TEST + SEED** (trọng tâm). Làn AI: Bảo code đủ A0…D1 theo nhịp riêng, **không chặn** đợt 8.
   - Khi Bảo xong **A0 (kèm spec harness) + A3S** ⟹ điều phối gộp `feat/w8-ai` tới commit đó vào `int` (SEED cần `withSimInvoiceMarker` cho S4).
   - **S4:** làm khi A3S có trên `int`. Nếu A6a/A6b1b/A6b2 chưa vào `int` lúc đó ⟹ S4 **rút gọn** (hóa đơn có dấu hiệu + thẻ phân tích, chưa có bản chụp F5);
     phần bản chụp bổ sung khi làn AI vào.
   - Phần AI còn lại: vào `int` nếu xong trước PR đợt 8; xong sau ⟹ nhánh mới từ `dev` sau khi đợt 8 squash (không dùng lại nhánh đã squash).
2. **Tool ↔ BE + map Excel/CSV vendor** (gói business 5 seat), rồi FE, demo sơ bộ.
3. Đợt AI còn lại + flow phụ + track AI eval ⟹ **Prompt 4+6** ⟹ tài liệu cuối (QĐ-121+).

## Quyết định thay Owner (điều phối chốt, có thể đảo)

- **A0 — giữ tên class `AnalysisRunService`**, chỉ đổi tên file `*.job.ts`: chấp nhận (đổi tên class là refactor, để Prompt 4+6).
- **A0 — timeout đọc qua `AiServiceClients.timeoutMs()`** thay vì inject `ConfigService`: chấp nhận (một nguồn cấu hình, tránh vượt 8 tham số).
- **A0 — thiếu spec kiểm harness** (`createHttpTestApp` có `AI_ANALYSIS_LOOP_ENABLED=0`, `options.env` đè được): Bảo bổ sung trước khi A0 vào `int`.
- **Cron ping 2h30 làn AI:** bỏ (Bảo code trực tiếp).
- **SEED — 18 người trong fixture** (Super Admin do installation tạo, như v4): chấp nhận; SEED-TABLE §1 đếm 19 là gồm Super Admin.

## Làn SEED — trả lời `OVERNIGHT-DECISIONS-w8-seed.md` (mặc định điều phối, Owner có thể đảo)

- **D-1** NV-DES4 giữ email v4 (`khoi.nguyen@…`, cùng người điều chuyển DES→FIN): duyệt.
- **D-2** NV-CEO (Người duyệt chi) thuộc phòng FIN: duyệt.
- **D-3** fixture 18 người + Super Admin do installation: duyệt. **D-5** đăng ký v5 ở S5: duyệt.

## Danh sách xóa test TX (`pkg/tx.md`) — chờ Owner tick

Đề xuất điều phối: **xóa cả 16 ca** (VPS là môi trường duy nhất ngoài local, đã deploy qua đợt 3/W6 ⟹ migration đã áp; local seed lại được).
Code nguồn còn sót (guard `seatIncrease.told`, preflight lịch sử) **không** xóa ở đợt 8 — ghi vào Prompt 4+6.

| #   | Ca                                                                                          | Đề xuất                    | Owner |
| --- | ------------------------------------------------------------------------------------------- | -------------------------- | ----- |
| 1   | `workspace-migration`: ca 118, 207 (giữ 242)                                                | xóa                        | ☐     |
| 2   | `subscription-seat-increase-http`: 7 ca notice 95,113,121,132,143,152,161 (giữ 189,210,219) | xóa                        | ☐     |
| 3   | `unit-only-upgrade-history`: 5 ca 207,261,301,328,364 (giữ 189)                             | xóa                        | ☐     |
| 4   | `unit-only-cost-attribution`: ca 115, 138 (giữ 224)                                         | xóa                        | ☐     |
| —   | seat-month facade, K3, K4 bridge, legacy pricing                                            | giữ/sửa fixture, không xóa | —     |

## Owner duyệt 02/12 (sau khi điều phối kiểm nguồn)

**TX: xóa cả 16 ca** ở bảng trên ☑ (T7). Đã kiểm: PATCH số seat bị chặn ở `subscription.policy.ts:346` ⟹ `tellSeatIncrease`
(`subscription-change.service.ts:302`) không còn đường tới; luật `QĐ-110v`/`QĐ-115h` (báo IT phụ trách thuê bao khi mua thêm seat) **vẫn sống** qua
`SeatLedgerApi.notifySeatsBought` → `SUBSCRIPTION_SEATS_BOUGHT` (`assignment.service.ts:540`, có spec `seat-purchase.service.spec.ts`,
`assignment-tx.spec.ts`). Migration W3 (`be5b24e8`, #97) đã deploy ⟹ ca diễn tập migration/unit-only lịch sử không còn môi trường cần.
Code nguồn chết (`SubscriptionSeatIncreaseService`, nhánh PATCH, preflight unit-only lịch sử) ⟹ **Prompt 4+6**, không xóa ở đợt 8.

**Làn TEST — `OVERNIGHT-DECISIONS-w8-tests.md`:**

- D-1…D-7, D-9…D-13, D-15…D-17: **duyệt**.
- **D-18:** mở lại T2 — áp `NOTE MD/CodexCron/w8-T2.patch`, sửa cast enum thành `"PlanKeyBinding"`
  (`prisma/migrations/20261124100200_device_activations/migration.sql:6`), chạy lại CI.
- **D-8:** làn TEST **được sửa riêng** `src/modules/requests/purchase-invoice/confirmation/purchase-invoice-confirmation.service.spec.ts`: cố định đồng hồ
  (`jest.useFakeTimers().setSystemTime(...)` tháng 11/2026, khôi phục sau ca), **giữ nguyên** assertion `varianceMonth = 2026-11-01`; không sửa service
  (service dùng `new Date()` ở :57 là đúng — tháng chênh lệch = tháng xác nhận).
- **D-14** (đã đối chiếu `QĐ-118d/e/f/g`):
  - `it-handover-http`: source đúng (`it-handover.service.ts:55` chỉ `SUPER_ADMIN` — `QĐ-118f`: chỉ Super Admin đổi người phụ trách). Ca kỳ vọng
    IT_ADMIN được phép / SUPER_ADMIN 403 là luật cũ ⟹ **sửa kỳ vọng theo `QĐ-118f`** (IT_ADMIN 403 `FORBIDDEN`, SUPER_ADMIN được), mỗi ca 1 dòng `FIX-TEST`.
  - `provisioning-grant-http` P-DES: **sửa fixture, giữ assertion** — actor phải là IT phụ trách phòng (`a1`) thay vì bổ nhiệm `it1` làm thay tạm
    (`QĐ-118e`: làm thay tạm chỉ khi IT phụ trách không dùng được). P-NOIT giữ nguyên premise thiếu IT.
  - Ca khác cùng dạng: nguồn hiện hành khớp `QĐ-118*` ⟹ sửa test/fixture theo QĐ + `FIX-TEST`; nguồn **trái** QĐ ⟹ ghi `pkg/t0-src-bugs.md`, không sửa src.
- Từ giờ: tự quyết theo luật đầu file, không treo "CHỜ OWNER".

## Owner duyệt 02/12 (chiều) — sau Opus review r1 làn TEST

- **F3 = phương án A:** khi Super Admin đã chỉ định người làm thay tạm, **cả IT phụ trách phòng lẫn người làm thay** đều làm được việc của phòng tới khi
  chỉ định hết hạn (giữ code hiện tại, không sửa test). Ghi QĐ mới ở lượt tài liệu cuối (QĐ-121+).
- **S-1** (500 thay 422 khi thuê bao không phục vụ gói của Request): sửa ở pha gộp `int` theo phác thảo `pkg/review-opus-r1.md` + test 422/201/K4.
- F2, F4–F7 (ghi chú/độ phủ): ghi vào danh sách Prompt 4+6.

## Owner duyệt 02/12 (tối) — 149 tên còn đỏ (`pkg/remaining-149-classified.md`)

- **D (18 ca):** xóa [84][87][88][120][123][124][125][21][22][25][26][139][66]; **viết lại** [85][86] qua ledger (nếu spec ledger chưa phủ cách đếm),
  [67] (race: cùng một IT phụ trách gửi hai request đồng thời), [113] (IT phụ trách xử lý phiếu; IT khác 403 `SAAS_ISSUE.NOT_IN_CHARGE`),
  [127] (assert phòng không có IT phụ trách **không** vào hàng chung).
- **Đổi người giữ máy = A:** sửa `src` theo chữ `QĐ-118i` — đổi người giữ chỉ cần IT phụ trách **phòng người đang giữ** (hoặc người làm thay tạm);
  giao máy mới vẫn theo phòng người nhận. Sửa `judgeDeviceActor` + spec + 5 ca `usage-device-scope`.
- **S-1:** sửa trong làn TEST (commit `fix(catalog)` riêng) theo `pkg/review-opus-r1.md`.
- Làn TEST vòng 2 giao **Sonnet** (Codex/Neon hết token).

## Điều phối chốt 02/12 (sau Opus r2 làn TEST) — Owner có thể đảo

- **D-38 (số "tránh được"):** cấp `K2` vào năm **không có** cam kết của năm cấp ⟹ không ghi số tránh được (đúng chữ "phần năm nay", QĐ-116as/120e). Ghi QĐ ở lượt tài liệu cuối.
- Làn TEST vòng 3 (Sonnet): I-1, I-2 (src 1 dòng `NEXT_PERIOD_SEATS`), D-38 bằng Request thật, M-1/M-2/M-4/M-5. M-3, F-1…F-3 chỉ ghi nhận.
- Làn AI vòng 2: Bảo sửa R2-1, R2-2, R2-4, R2-5, R2-6 (`w8-ai-fix-r2-for-bao.md`); R2-3 sang track AI eval.

## Owner duyệt 02/12 — gói thông báo (sau đợt 8, nhánh mới từ `dev`), theo `notifications-audit-2026-12-02.md`

1. Thông báo gửi IT/Super Admin in người dạng **"Họ tên (mã NV)"** + phòng (NameKind `EMPLOYEE_DETAIL` cho người thụ hưởng/người gửi).
2. Thông báo gia hạn **không** in số tiền (giữ luật `FIGURE_WORDS`).
3. `REQUEST_READY_FOR_GRANT` gửi Super Admin (phòng chưa có IT dùng được): câu riêng — "Yêu cầu X cho Y (phòng Z) đã duyệt đủ nhưng phòng chưa có IT Admin phụ trách dùng được; vui lòng chỉ định IT Admin làm thay." (tách intent theo `audience`).
4. Nhắc hết hạn quyền gửi trưởng phòng nêu việc cần làm: "Trưởng phòng có thể tạo Request tiếp tục thay nhân viên" (QĐ-94c).
5. **Thêm** thông báo cho IT phụ trách phòng khi tác vụ thu hồi mở do trả quyền / thu hồi ghế bỏ (mã mới).
6. Sửa luôn lệch QĐ: F3 (rút/hủy tác vụ cấp khi phòng không có IT ⟹ báo Super Admin, QĐ-118g), F4 (`USAGE_SOURCE_STALE` theo QĐ-118g/f), F2 (kiểm phòng người nhận = phòng người thụ hưởng), F5–F7 (catalogue FE, comment, mã chết ghi chú read-only).
   Phạm vi: ưu tiên 1 (cấp/thu hồi) + ưu tiên 2 (gia hạn) + lô chỉ sửa câu (mục 7.3). Không migration, không đổi OpenAPI.

## Owner chốt 02/12 — gói Tool + vendor → BE (bản gọn)

- **Không sửa Tool** (`Tool-SEP` = Tool-service `7a436aa`): logic đọc usage theo tài khoản bám CLI của hãng, đã đúng. BE thích nghi với Tool như hiện tại
  (kênh gửi theo máy `device-enrollments`/`device-session`/`ai-usage-batches`/`ai-tool-status-snapshots`; xác nhận mỗi lượt; cửa sổ 7 ngày).
  ⟹ Bỏ D1 (kênh usage theo tài khoản), D3 phần sửa Tool; ghi giới hạn: usage theo tài khoản chỉ hiển thị tại máy, BE lấy usage theo người từ file vendor.
- **Bản gọn (BE + seed):** kiểu dòng `ACTIVE_IN_WINDOW` (lưu cửa sổ from/to); hồ sơ nguồn ChatGPT Business thật (Members `MEMBER_LIST` + Leaderboard);
  file mẫu theo research cho vendor khác; ô QĐ-116k (số tài khoản đang hoạt động ở hãng, nhập tay, gợi ý từ import Members); kiểm BE khớp đúng wire Tool hiện tại.
- Để sau: XLSX, ghép Members+Leaderboard ra G3/G4 cho ChatGPT, kênh theo tài khoản.

## Owner chốt 02/12 (chiều) — review SPEC gói thông báo

- **C-1 = A:** giữ QĐ-100t/QĐ-118c(1); câu cho trưởng phòng ở nhắc hết hạn quyền: "Nhắc nhân viên gửi Request tiếp tục sử dụng"; bỏ tách intent HOLDER/REQUESTER.
- **D-2:** `STEP_ASSIGNED` (trưởng phòng, Người duyệt chi) chỉ in họ tên (`:name`), **không** mã NV.
- Giữ `NOTE MD/Prompts/` và `NOTE MD/e2e-w5/`.

- **Q1 gói Tool + vendor = A** (Owner 02/12): theo khả năng thật của hãng; G3/G4 của Canva/Adobe chuyển sang M365; Adobe/GitHub chỉ MEMBER_LIST; Canva không nguồn; làn SEED sửa SEED-TABLE §3.10.

## Owner chốt 02/12 (tối) — ngân sách + Tool vào đợt 8

- Sửa lỗi chi phí năm sau (Y+1) **trong đợt 8**, theo cách 3 (ghế có Request dùng phần năm sau đã lưu lúc duyệt, như QĐ-104a; ghế không Request tính tới ngày cuối = min(valid_until, expected_end_date)).
- **Rà toàn bộ flow ngân sách** cho chuẩn nhất (audit + sửa trong đợt 8).
- **Bỏ mọi dữ liệu seed ngân sách ngoài quy trình** (hóa đơn/chi ngoài quy trình) khỏi v5; số tiền Y+1 của FIN/ITO tính theo ghế nền × 12.
- **Tool hoàn thiện trong đợt 8:** được sửa logic **gửi**; **không** sửa logic bắt usage (đọc CLI hãng).
- **Tool (logic gửi) trong đợt 8 — Owner duyệt:** T-1 xác nhận một lần (tự gửi theo lịch, chỉ hỏi lại khi tài khoản mới / thông báo minh bạch mới); T-2 gửi bù từ lần gửi thành công cuối, tối đa 14 ngày; T-3 gửi usage theo tài khoản (Codex + Claude; agy sau) qua endpoint BE mới + bảng `collector_account_days`, chỉ định danh khi tài khoản thuộc workspace công ty. Giữ nguyên logic bắt usage. Code Tool: Sonnet trên nhánh mới của Tool-service, Phú review. Cần thông báo minh bạch phiên bản mới (QĐ-62q) + đổi QĐ-101c/74d/FR-4.14a.
- Audit ngân sách: mọi flow, cả happy lẫn unhappy case.

- **D-44 = A** (Owner 02/12): chấp nhận `lockBudgetCycle` và `markClosedSeatMonths` là thao tác vận hành của seed qua service sở hữu (không SQL thẳng); ghi vào `docs/rules/operational-commands.md` khi gộp seed.
- Audit ngân sách Q1–Q5 = A (Owner 02/12).

- **R4 / N1 (Owner 02/12 tối):** mọi năm (cả năm hiện tại), seat được tính chi phí tới ngày cuối = min(`valid_until` − 1, `expected_end_date`); ghi QĐ làm rõ QĐ-116af/117i ở lượt tài liệu cuối.

## Owner chốt 02/12 (khuya) — bằng chứng của IT Admin (task cho lượt flow phụ)

- **Mọi chỗ IT Admin nộp bằng chứng: tệp là bắt buộc, ô chữ không bắt buộc.** Đưa vào SPEC/PLAN flow phụ (giao Bảo) một task riêng:
  rà **mọi** route/màn IT Admin ghi bằng chứng và đổi luật cho thống nhất. Điểm khởi đầu đã thấy trên `dev` (chưa đủ, phải rà tiếp):
  `src/modules/licensing/provisioning/provisioning.dto.ts:54,65,97,102,118` (`evidence`/`accessEvidence` hiện là chữ, mặc định `''`; tệp đi riêng qua
  `evidence-files/`, tối đa 3 tệp/mục đích, hiện **không** bắt buộc), `grant-cancellation.policy.ts:54-62` (`EVIDENCE_REQUIRED` theo `hasEvidence`),
  `src/modules/usage/vendor-account-review-queue/vendor-account-review.dto.ts:58` (`documentIds` tùy chọn), `src/modules/devices/return-task/device-return-task.dto.ts`
  và `devices/lifecycle/lifecycle.dto.ts` (ghi chú tình trạng), thu hồi `K1` (checklist `QĐ-111az`), đóng phiếu SaaS, chi/hóa đơn ngoài quy trình.
  Với mỗi chỗ: luật hiện tại ↔ luật mới, mã lỗi khi thiếu tệp (thống nhất một mã), OpenAPI/FE đổi, test; chỗ nào nghiệp vụ không có tệp hợp lý thì hỏi Owner.
  Ghi QĐ mới ở lượt tài liệu cuối (QĐ-121+), cập nhật mô tả API.

## Owner chốt 02/12 (khuya) — seed MF-5 theo Tool + vendor ChatGPT (gộp vào gói tool-vendor)

- **Lịch sử usage của Tool:** thêm thao tác vận hành chỉ cho seed (cùng loại D-44, qua service sở hữu, ghi `docs/rules/operational-commands.md`)
  lùi ngày xác nhận/enroll của máy demo khoảng 30 ngày; seed gửi usage từng lượt ≤ 7 ngày đúng wire Tool hiện tại. Khoảng 6 máy, đủ **Codex + Claude Code + agy**,
  đủ ca: dùng đều, ít dùng, không dùng, ngoài allowlist, STALE (> 14 ngày không gửi), trạng thái hạn mức.
- **agy (`ANTIGRAVITY_CLI`) có trong allowlist** (cờ thử nghiệm giữ nguyên), seed thêm ứng dụng/gói cho agy, có máy gửi usage + trạng thái `FIVE_HOUR`/`DAILY`/`WEEKLY`.
- **Vendor ChatGPT (Codex):** làm cùng gói tool-vendor — BE thêm `ACTIVE_IN_WINDOW` + hồ sơ nguồn ChatGPT Business Members + Leaderboard; seed file thật nhiều người, đủ G1–G4 cho ChatGPT.
- Gói tool-vendor: áp `packages/tool-vendor-2026-12-02/REVIEW-opus.md` + phạm vi Tool T-1…T-3 + các mục trên vào SPEC/PLAN ⟹ review độc lập ⟹ giao code.

## Owner chốt 02/12 (khuya) — seed ngân sách: năm hiện hành + năm sau tới bước của Finance

- Seed v5 dựng ngân sách **2026** như hiện nay và **2027** tới đúng bước Finance làm trong buổi demo: kỳ 2027 mở, trưởng phòng đã nộp đề xuất, hạn nộp = **hôm nay**,
  không có phiên bản nào — Finance tự lập phiên bản và gửi Người duyệt chi khi demo. Vì kỳ chỉ tự khóa từ ngày sau hạn nộp và gửi phiên bản cần kỳ đã khóa, seed khóa kỳ 2027
  bằng `lockBudgetCycle` (D-44). Bỏ kỳ 2028 và các stage `PROPOSAL_RETURNED`/`VERSION_SENT`. Gộp vào gói seed `seed-sa-mf23` (Y4).

## Owner chốt 02/12 (khuya) — phạm vi trước demo

- Gói **tool-vendor + MF-5 giàu dữ liệu** (Tool T-1…T-3, vendor ChatGPT, seed Codex/Claude/agy, rà file vendor — kể cả phần giao Neon) chuyển sang **Nhóm 3: sau demo**.
  SPEC/PLAN v2 viết xong thì giữ làm đầu vào cho sau demo; chưa review, chưa giao code.
- Trước demo chỉ: `fix/dec-date-tests`, PR #122, `feat/seed-demo-v5b`, `fix/w8-budget-next-year`, `feat/notify-clarity`, `fix/w8-ai-r5` (+ AI-SERVICE). `fix/seed-v5-no-tax` (bỏ thuế ước tính) để sau demo.

## Owner 02/12 (khuya) — F-1 review năm sau

- Tháng ranh giới giữa Request cũ và Request tiếp tục tính ở cả hai (theo `QĐ-104a`/`QĐ-104k` "tháng đã bắt đầu tính trọn"), như nhau ở bảng Y+1, lượt 01/01 và màn Người duyệt chi.
  Ví dụ: ghế K2 600.000 đ/tháng, quyền cũ hết 15/03/2027, Request tiếp tục từ 16/03/2027 ⟹ tháng 3/2027 tính 2 lần (dư 600.000 đ/ghế, hướng thận trọng).
- **Trước demo = A:** giữ như hiện tại, không đổi code; ghi QĐ làm rõ ở lượt tài liệu cuối (Owner xác nhận sau khi được giải thích).
- **Sau demo = B (việc đã lưu):** chỉ tính tháng ranh giới một lần (vd. Request tiếp tục tính từ tháng kế tiếp, hoặc quyền cũ dừng ở tháng trước) — đổi luật `QĐ-104a`, sửa đồng thời 3 nơi
  (bảng ngân sách năm sau / chi phí đang chạy, lượt 01/01 `year-start-commitments`, màn Người duyệt chi `next-year-budget*`) + cả số năm hiện tại nếu cùng luật, kèm test; cần SPEC + review trước khi code.
