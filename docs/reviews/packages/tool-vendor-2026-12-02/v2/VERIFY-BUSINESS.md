# VERIFY-BUSINESS — gói tool-vendor / MF-5 (reviewer độc lập, 04/12/2026)

> **Skill đã đọc/dùng:** `agent-skills:code-review-and-quality` (5 trục, mức Critical/Important/Minor, đọc code thật trước khi kết luận),
> `agent-skills:source-driven-development` (dữ kiện hãng/pháp lý phải có URL chính thức + trích nguyên văn; không có ⟹ ghi **chưa tìm được nguồn**),
> `superpowers:verification-before-completion` (mọi khẳng định về code có `file:line` đã đọc trong lượt này; điều chưa chạy ghi **chưa xác minh**).
>
> **Đã đọc:** BE `origin/main` = `86d075778` (qua `git show`/`git grep`, đường dẫn dưới đây là của `origin/main`); Tool `Tool-SEP` `main` = `7a436aa`;
> `coordinator/2026-12-04b/DECISIONS.md` (toàn bộ), `coordinator/2026-12-03d/DECISIONS.md`; `v2/FLOWS-WALKTHROUGH.md`, `v2/SPEC.md`; BRD FR-4.8…FR-4.16, KPI-3, KPI-5,
> TC-1…TC-4; research `nguon-usage-theo-vendor-2026-12-02.md` §2.10, §3; `SBF-05` dòng 37, 103; `project-decisions.md` QĐ-58f, QĐ-59b.
> **Không** sửa code/tài liệu, **không** chạy test/seed/CI, không commit. Kết quả seed lấy từ README v5 §8 (đo **01/12**, trước #158/#160/#162…#165 — **chưa đo lại** trên `86d075778`).
> **Web:** một lần tải trang OpenAI bị từ chối trong phiên; sau đó điều phối đổi trọng tâm sang hiện trạng code ⟹ phần pháp lý VN và thực hành SaaS (Zylo…) **chưa tìm được nguồn
> chính thức trong lượt này**. Một nguồn OpenAI đã đọc được: <https://learn.chatgpt.com/docs/enterprise/governance> (trích ở §2-L1).

Viết tắt: **LV** ngày làm việc · **P&N** `POSITIVE_AND_NEGATIVE` · **P-O** `POSITIVE_ONLY` · **ghế** seat/quyền đang gán · **[HT]** hiện tại (đường chạy được hôm nay) ·
**[DC]** chỉ dữ liệu cũ · **[LT]** lý thuyết · **[DT]** chỉ khi dùng dữ liệu thật (không chạm seed).

---

## 0. Hiện trạng code (`origin/main` `86d075778`)

### 0.1. Luật G1–G4 và vòng đời khuyến nghị

| Phần | Đã code? (file:line) | Có test? | Đúng luật? | Đã chạy thật trên seed? | Thiếu/sai |
| --- | --- | --- | --- | --- | --- |
| Lịch chạy | `RULE_SCHEDULE_G1_G2` mặc định `DAILY`, `RULE_SCHEDULE_G3_G4` `WEEKLY` (`operating-parameters/parameter-definitions.policy.ts:387-415`); job G3/G4 hỏi mỗi giờ, nhận kỳ một lần (`optimization/usage-rules/usage-rules.job.ts:5-13`) | unit `rule-run.policy.spec.ts`; integration `ghost-seat-rule-run-now.integration-spec.ts`; http `ghost-seat-rule-run-now.http-spec.ts` | Đúng FR-4.12b | Seed chạy lượt luật trong bước seed (README v5 §8) | — |
| Cổng về ghế (2 máy, 3 nghỉ dài/bàn giao, 4 chưa dùng được/ghế mới 14 ngày, 7 miễn trừ, quyền hết trong 1 tháng, đang thu hồi) | `usage-gates.policy.ts:64-82`; ân hạn 14 ngày `parameter-definitions.policy.ts:352-362` | unit `usage-gates.policy.spec.ts`; integration `ghost-seat-g3-g4.integration-spec.ts` | Đúng FR-4.9 (2)(3)(4)(7); "ân hạn điều chuyển" làm bằng **tạm dừng** khuyến nghị (`usage-rules-seat.service.ts:298-323`) thay vì loại — khớp QĐ-117b | Có: `EXCLUDED` 20 ghế (README §8 dòng 190) | Khuyến nghị chưa quyết của người nghỉ dài bị **đóng** `OUT_OF_SCOPE` (`usage-rules-seat.service.ts:185-197`) — trái US-03-03 AC-2 (gói #10 sửa) |
| Phán quyết nguồn (`verdictOfSources`) + cổng định danh + cổng độ phủ (gate 5, 6) | `usage-gates.policy.ts:92-113` (USABLE/NO_DATA/STALE/INSUFFICIENT), `:119-132` (định danh chưa khớp), `:135-143` (độ phủ < ngưỡng *Cần xem xét* 60); độ mới 7/14 ngày `usage/usage-evidence/usage-evidence.policy.ts:8,18-20` | unit `usage-gates.policy.spec.ts:110-136`, `usage-evidence.policy.spec.ts` | Đúng FR-4.9 (5)(6), FR-4.10, FR-4.14a(1)(4), TC-4 | Có: GitHub `STALE_SOURCE`, Adobe/ChatGPT `INSUFFICIENT_EVIDENCE`, CEO·Figma `UNMATCHED_IDENTITY` | **I-3:** định danh đã **bỏ qua** (`DISMISSED`) vẫn chặn G3 của mọi người chưa thấy (`usage-evidence.repo.ts:150-173` đọc cả `DISMISSED`; gate không lọc trạng thái `usage-gates.policy.ts:124`) — không có test cho ca này |
| Đếm ngày không dùng, ngưỡng 30/60/90, G3 = chưa từng thấy | `usage-assessment.policy.ts:102-126` (đếm trên ngày **có bao phủ**, trừ nghỉ dài `:45-79`); ngưỡng app > tổ chức > mặc định `:18-33` | unit `usage-assessment.policy.spec.ts`; integration `ghost-seat-g3-g4`, `ghost-seat-tc1` | Đúng FR-4.10, FR-4.12, FR-4.13, FR-4.3a | Có: DESH·M365 79 ngày G4, ENG5·Jira G3, FINH·Figma 95 ngày G4 | — |
| Độ tin cậy | `confidence.policy.ts:33-52` (6 yếu tố + mâu thuẫn, 1 ⟹ Trung bình, ≥2 ⟹ Thấp) | unit `confidence.policy.spec.ts` | Gần đúng FR-4.14 | Có (bằng chứng trong khuyến nghị) | **M-6:** yếu tố collector hạ bậc khi người **có xuất hiện** ở collector (`:41`, `:104`), BRD ghi "bằng chứng *không dùng* chỉ từ bộ thu thập" — lệch chữ, không gây báo động giả |
| Gói bằng chứng chụp lại (TC-3) | `usage-evidence-snapshot.policy.ts` (gọi ở `usage-rules-seat.service.ts:343-369`) | unit `usage-evidence-snapshot.policy.spec.ts`, `ghost-seat-evidence.json.spec.ts` | Đúng FR-4.14, TC-3 | Có | — |
| Phủ định khi có usage mới | Khi xác nhận import: `usage-import.listener.ts` → `usage-negation.service.ts:36-59` (đóng `NEGATED`, hoặc gắn cờ nếu đã quyết thu hồi); lượt tuần cũng phủ định `usage-rules-seat.service.ts:200-213` | integration `ghost-seat-follow-up`, `ghost-seat-g3-g4` | Đúng US-10-04 AC-5, Q-92 | Không có ca phủ định trong seed | Lô collector **không** kích phủ định ngay (chỉ lượt tuần) — chấp nhận được |
| Quyết định trưởng phòng + checklist POL-MF5 | `decision/decision.controller.ts:147-183` (checklist trả lời một lần cho lô, câu *Không* ⟹ chỉ được thu hồi) | integration `ghost-seat-checklist`, `ghost-seat-decision`; http `ghost-seat-decision.http-spec.ts`; flow `mf5-ghost-seat.flow-spec.ts` | Đúng FR-4.12, POL-MF5 (bước 5.4 **chưa đối chiếu chữ** với `Bộ chính sách khởi tạo.md`) | Có: FIN1·Jira miễn trừ, FINH·Figma thu hồi | — |
| G1, G2 (dữ liệu nội bộ, G2 thẳng IT) | `internal-rules/internal-rules-g1.service.ts`, `-g2.service.ts` | unit + integration `ghost-seat-g1`, `ghost-seat-g2`, `ghost-seat-g2-reclaim`, `ghost-seat-tc1` | Đúng TC-1 (theo test, không chạy) | Có: G1 ×10, G2 ×5 | — |
| Tác vụ thu hồi + ân hạn 7 ngày | `decision/decision-reclaim.service.ts:60-95` (`source: 'GHOST_SEAT'`, `timing.notBefore`, báo người giữ) ; tham số `:376-386` | integration `ghost-seat-decision`, `provisioning-revocation-open` | Đúng QĐ-94j | Có: FINH·Figma tác vụ `QUEUED` | **Không có hạn hoàn tất** (`dueOn`) và không nhắc quá hạn cho nguồn `GHOST_SEAT` — trái QĐ-116q (gói #7 sửa) |
| KPI-3 | `catalog/plan/plan.policy.ts:146-149` (`activeSeats ÷ purchasedSeats`); số dùng 30 ngày `optimization/usage-rules/plan-usage.policy.ts:5-35` | unit `plan-usage.policy.spec.ts` | Đúng BRD dòng 106 (mẫu số theo sổ) | Không đo trong README | — |
| KPI-5 | `ghost-seat/ghost-seat-state.policy.ts:~87-110` (loại `LEFT_TO_EXPIRE`, `SUPERSEDED`; tử số `KEPT`/`EXEMPTED`/`NEGATED`; **loại tầng Theo dõi**) ; `board/board-kpi.service.ts:25-35` | unit `ghost-seat-state.policy.spec.ts` | Gần đúng BRD dòng 108 | Không đo | **M-7:** BRD ghi mẫu số = "tổng khuyến nghị sinh ra" (chỉ trừ *tự hết hạn*, *bị thay thế*); code còn loại tầng *Theo dõi* (DA6-39) — cần một câu trong BRD |
| Kết quả G của seed v5 | — | spec fixture seed | — | README §8 (01/12): G1 ×10, G2 ×5, G3 ×2, G4 ×3, khớp chú thích `fixture/shared-demo-v5/usage.ts:15-27` | **M-8:** chưa đo lại sau #158/#160 và các merge tới `86d075778` |

### 0.2. Nhập file vendor + ghép định danh

| Phần | Đã code? | Có test? | Đúng luật? | Đã chạy trên seed? | Thiếu/sai |
| --- | --- | --- | --- | --- | --- |
| Tạo nguồn: template cột, `reportShape` `AGGREGATE`/`EVENT`, năng lực, chiều bằng chứng, định nghĩa hoạt động, độ chặt `STRICT`/`LOOSE` | `usage/vendor-source/vendor-source.dto.ts:18-29`; luật template `vendor-source.policy.ts:72-82`; G phát hiện được `:85-90`; kết luận vắng `:93-95` | unit `vendor-source.policy.spec.ts`; integration `vendor-source-http` | Đúng FR-4.2, FR-4.4, FR-4.16. **Không có** `rowMeaning`/`ACTIVE_IN_WINDOW` (đó là SPEC 2.0) | 6 nguồn tạo qua API | **M-9:** P&N chỉ là lời khai của IT; nguồn nhật ký sự kiện (Figma) được P&N dù không phải "danh sách đầy đủ thành viên" (FR-4.10 điều kiện 1) — BRD cần câu "nhật ký đầy đủ của workspace tương đương" |
| Upload / xem trước / xác nhận / hủy | `vendor-import/vendor-import.controller.ts:210-352` | integration `vendor-import-preview`, `vendor-import-confirm`; http `vendor-usage.http-spec.ts` | Đúng FR-4.1, FR-4.3 | Có | — |
| Đọc file: ô ngày trống, `AUTH_ONLY` cho người chỉ "có tên" | `vendor-import/parse/vendor-import-parse.policy.ts:201-210`; ngày sai ⟹ `DATE_INVALID` `:146,156` | unit `vendor-import-parse.policy.spec.ts`, `-empty-date.policy.spec.ts` | Đúng QĐ-119b/119d | Có | **M-10:** chữ `Never` của Jira thành dòng **lỗi** (`DATE_INVALID`) chứ không phải "chưa từng" (QĐ-119d) — kết quả G3 vẫn đúng vì người đó coi như vắng, nhưng IT thấy dòng lỗi ở xem trước |
| Ghép định danh `EXACT_EMAIL` / `ACCOUNT_IDENTIFIER` / `ALIAS_RULE` / `MANUAL`, mơ hồ không đoán | `vendor-import/match/vendor-import-match.policy.ts:29-61,93-111` | unit `vendor-import-match.policy.spec.ts`, `identity.policy.spec.ts` | Đúng FR-4.5, FR-4.6, TC-2 (bí danh không mở `NO_ASSIGNMENT` — `vendor-import-people.service.ts:143-144`) | Có | — |
| Hàng chưa ai nhận (resolve / dismiss), gỡ mapping | `identity/identity.controller.ts:105-227` | integration `usage-identity-queue`, `usage-identity-scope`, `vendor-account-review-identity` | Đúng FR-4.6 | Có: 1 (CEO·Figma) | **I-3** (dismiss không gỡ chặn G3) |
| `NO_ASSIGNMENT` (FR-4.8) | Mở khi người **đã khớp** có ngày `VALUE`/`PASSIVE` trong cửa sổ mà không ghế nào phủ (`vendor-import/confirmation/vendor-import-people.service.ts:135-196`, lọc ở `:147`) ⟹ hồ sơ SBF-08 (`vendor-account-review/vendor-account-intake.service.ts:37-87`) | integration `vendor-account-review*.integration-spec.ts` (4 file) | Đúng chữ FR-4.8 ("có hoạt động") | Có 1 hồ sơ — suy từ generator: nhiều khả năng FIN1·Figma (sự kiện `Edited file` D0−8 trước ghế cấp D0−5, `steps/vendor-files.ts:176-177`) — **chưa xác minh** | **I-2:** người **có trong danh sách thành viên** mà không ghế (roster `AUTH_ONLY`) **không** mở gì ⟹ "IT tự thêm mình vào workspace rồi không dùng" không bị bắt (xem §2-L2) |

**Từng nguồn mẫu trong seed** (`src/cli/seed/fixture/shared-demo-v5/usage.ts:41-136`, file sinh ở `steps/vendor-files.ts`; header so research §3):

| Nguồn | Header so research | Template / chiều | Hệ thống đọc ra gì | Ra G nào (README §8) | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| M365 Office 365 active user detail | Khớp 24 cột §3.1 (HEADER CT) (`vendor-files.ts:63-110`) | `User Principal Name` · `Exchange Last Activity Date`, P&N, STRICT | Ngày cuối Exchange; ô trống = chưa từng | G4 DESH, G3 ITA2 | [DT] chỉ đọc Exchange — người chỉ dùng Teams/OneDrive thành vắng; M365 mặc định ẩn danh tên người ⟹ cả file thành định danh lạ (research §3.1 "biến thể ẩn danh") — ghi runbook |
| Jira Export users | Khớp 9 cột §3.10 (HEADER CT) (`:115-150`) | `Email` · `Last seen in Jira - …`, P&N | Ngày cuối; `Never` ⟹ dòng lỗi | G3 ENG5, G4 FIN1 (miễn trừ) | M-10 |
| Figma activity log | **SUY TỪ MÔ TẢ** (U06), cột `Event,Team member,Email,Date (UTC),Product,Team` (`:157-195`) | `EVENT`, `Viewed/Edited file` = VALUE, `Signed in` = AUTH_ONLY, P&N | Ngày sự kiện | G4 FINH; CEO `UNMATCHED_IDENTITY` | M-9; định danh lạ của CEO chặn G3 Figma (I-3) |
| Adobe Admin users | Khớp 17 trường §3.9 (`:200-240`) | roster, P-O | Chỉ "có tên" | `INSUFFICIENT_EVIDENCE` | Đúng (chỉ G1/G2) |
| GitHub members | Suy từ mô tả (`:247-266`) | roster, P-O, xuất 10 ngày trước | Chỉ "có tên", nguồn cũ | `STALE_SOURCE` | Đúng |
| ChatGPT Business Members | Khớp header thật `name,email,role,seat_type` (§2.10 [THẬT]) (`:268-285`) | roster, P-O | Chỉ "có tên" | ITA1 `INSUFFICIENT_EVIDENCE` | Đúng theo code hôm nay |

**ChatGPT User leaderboard — hôm nay thiếu chính xác gì:** (1) không có kiểu dòng "có dùng trong cửa sổ" (`git grep ACTIVE_IN_WINDOW origin/main -- src prisma` = 0) và template không có cột số (`activityAmount`); (2) template `AGGREGATE` buộc có cột ngày trừ khi là roster
(`vendor-source.policy.ts:38-43`) ⟹ file Leaderboard (không cột ngày) **chỉ nhập được như roster**: mọi dòng, **kể cả `Tokens = 0`**, thành "có tên" `AUTH_ONLY` — sai nghĩa nếu IT thử;
(3) không có ghép roster Members cùng ngày (R1–R4 SPEC §4.4); (4) không có `NO_ASSIGNMENT` theo cửa sổ; (5) `MEMBER_LIST` vẫn vào `lastAuthOnlyDate` (câu "logged in after…") — SPEC §4.5.

### 0.3. Tool (collector) ↔ BE

| Phần | Đã code? | Có test? | Đúng luật? | Đã chạy thật? | Thiếu/sai |
| --- | --- | --- | --- | --- | --- |
| Đăng ký máy, enroll, credential, xoay vòng | BE `devices/credential/**`; Tool `be_uploader.py:53-83` (enroll), `:112-126` (xoay khi < 7 ngày) | BE integration `devices-credential-enrollment`, `-lifecycle`; Tool unit | Đúng FR-4.18 | Seed: SV-LT-001/002 | — |
| Xác nhận thông báo, phiên máy, cửa sổ nhận | BE `credential-session.dto.ts:9-24` (`state`, `acceptFromAt/UntilAt`, `allowlist.entries ≤ 3`); cửa sổ từ lúc xác nhận | integration `devices-acknowledgement`; unit `credential-session.policy.spec.ts` | Đúng FR-10.4, QĐ-58f (BM-06 "xác nhận đã biết rõ") | Có (SV-LT-003 chờ xác nhận) | — |
| Allowlist (theo ngày) | `usage/allowlist/allowlist.policy.ts:4` (`CLAUDE_CODE`, `CODEX`, `ANTIGRAVITY_CLI`) | unit `allowlist.policy.spec.ts` | Đúng QĐ-101 | Có (chỉ Codex) | — |
| `POST /ai-usage-batches` — wire | BE `ai-usage.dto.ts:9-39` (strict; ≤ 14 ngày, ≤ 10 công cụ/ngày, `coverage`/`responses`/`totalTokens`); Tool `be_batch.py:61-86` + `be_uploader.py:129-141` gửi `{generatedAt, days[{date, tools[{tool, coverage, responses, totalTokens}]}]}` | BE unit `ai-usage-batch.service.spec.ts`, `ai-usage-day.policy.spec.ts`; http `usage-routes.http-spec.ts`; Tool unit | **Khớp** (khóa, kiểu, giới hạn; Tool 7 ≤ BE 14) | Seed gửi đúng dạng Tool (README §8) | Không có spec "khóa wire" (SPEC 2.0 §3.1 định thêm) |
| Trạng thái công cụ | `POST /ai-tool-status-snapshots`; Tool `be_status.py`, `be_uploader.py:208-214` | unit `tool-status.policy.spec.ts` | Đúng | Có | — |
| STALE (14 ngày) | `usage-evidence.policy.ts:8`; thông báo `usage-stale-notice.service.ts` | unit + integration `usage-stale-recipients` | Đúng FR-4.9(6) | **Không dựng được** (README §11) | Gói seed SPEC §11.1 dựng bằng facade |
| Ngày máy gán cho ai | Theo **người giữ máy** trong `[validFrom, validUntil]` của registration (`usage-evidence.service.ts:155-172`), `active = responses > 0` (`usage-evidence.repo.ts:206`) | integration `usage-evidence`, `usage-device-scope` | Đúng FR-4.14a, FR-4.16 | Có | [LT] Codex đăng nhập tài khoản **cá nhân** trên máy công ty vẫn "cứu" ghế ChatGPT công ty của người giữ (SPEC 2.0 §6.5 "lỗi T1") — bỏ sót ghế ma, không báo động giả |
| Collector chỉ bằng chứng dương | `usage-gates.policy.ts:105-107`; `usage-evidence.policy.ts:26-35` | unit | Đúng FR-4.14a(1), DA6-14 | Có | — |
| Khi nào Tool gửi | Task Scheduler 17:00 +07 hằng ngày (`Tool-SEP/scripts/install_schedule.ps1:12-13`), qua desktop thì hỏi mỗi lượt (`desktop_requests.py` `RunGate`); tối đa 7 ngày gần nhất (`be_batch.py:11,23-30`), **không gửi bù** | Tool unit | Đúng QĐ-101a (bản cũ) | — | Máy tắt > 7 ngày ⟹ mất ngày dương (chỉ giảm "cứu", không báo động giả). Đường dự phòng `run.cmd` (`scheduled_upload.ps1`) chạy không qua hộp hỏi — FYI |
| `COLLECTOR_UNLISTED` (Shadow IT) | BE `ai-usage-batch.service.ts:88-101` | integration `vendor-account-review-sightings` | — (đã bỏ khỏi phạm vi) | Chỉ có nhờ seed gửi `CLAUDE_CODE` | **M-11:** Tool thật **lọc theo allowlist trước khi gửi** (`be_batch.py:70`, khóa từ `be_uploader.py:104-109`) ⟹ với Tool thật, hồ sơ này gần như không bao giờ sinh. Câu chuyện Shadow IT cũ chỉ tồn tại trong seed |

### 0.4. Bảng tổng

| Nhóm | Đã xong & đúng | Đã xong nhưng lệch | Chưa có |
| --- | --- | --- | --- |
| Luật G1–G4 | Lịch; cổng 2/3/4/5/6/7/8; đếm ngày theo bao phủ; ngưỡng 3 tầng; G3 chưa từng; độ tin cậy; TC-3 chụp bằng chứng; phủ định; checklist trưởng phòng; G1/G2; ân hạn 7 ngày; KPI-3 | **I-3** định danh `DISMISSED` chặn G3 mãi [HT]; nghỉ dài đóng `OUT_OF_SCOPE` thay tạm dừng [HT, gói #10]; **M-6** độ tin cậy collector; **M-7** KPI-5 loại tầng Theo dõi; **M-8** số seed chưa đo lại | Hạn hoàn tất + nhắc quá hạn tác vụ thu hồi MF-5 (gói #7); tạm dừng khi nghỉ dài (#10) |
| Nhập file + định danh | Nguồn/template/năng lực/độ chặt; upload–xem trước–xác nhận; 4 cách khớp; hàng chưa khớp; `NO_ASSIGNMENT` theo hoạt động; 6 nguồn mẫu khớp header research | **I-2** thành viên không ghế không bị bắt [HT]; **M-9** P&N cho nhật ký sự kiện; **M-10** `Never` thành dòng lỗi | ChatGPT Leaderboard (`ACTIVE_IN_WINDOW`, ghép roster) — gói SPEC 2.0 §4 |
| Tool ↔ BE | Enroll/xoay; xác nhận; phiên; allowlist; wire usage + trạng thái khớp; gán theo người giữ; chỉ dương | **M-11** Shadow IT không tới được từ Tool thật (FYI, đã bỏ) | Gửi bù 14 ngày (T-2), xác nhận đứng (T-1), kênh theo tài khoản (T-3); STALE dựng được trong seed |
| Kiểm soát nội bộ SBF-08 | Hồ sơ `NO_ASSIGNMENT`/`UNMATCHED_IDENTITY`, quyết một lần có lý do, mở lại khi có bằng chứng mới (`vendor-account-review.repo.ts:33-67`) | **C-1** IT tự quyết hồ sơ về chính mình, Super Admin không thấy hàng [HT]; **I-4** IT tự bật cờ tài khoản máy cho ghế mình ⟹ ghế ra khỏi MF-5, không báo Super Admin [HT] | Đường đóng hồ sơ hợp thực tế khi bỏ `SBF-07a` |

**Lệch nặng nhất:** C-1 (kiểm soát "IT tự lấy seat" bị chính IT vô hiệu), I-2 (thành viên không ghế không bị bắt), I-3 (dismiss không gỡ chặn G3 — vô hiệu khuyến nghị dữ liệu thật ChatGPT), I-4 (cờ tài khoản máy tự bật).

---

## 1. Danh sách phát hiện

| Mã | Mức | Nhãn | Tóm tắt | Đường kích hoạt (API → code) | Sửa đề xuất | Khi | Giờ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **C-1** | Critical (nghiệp vụ) | [HT] | Kiểm soát "IT tự gán seat cho mình ngoài hệ thống" bị chính IT vô hiệu: (a) **mọi** `IT_ADMIN` quyết được hồ sơ, kể cả hồ sơ về chính mình (không kiểm `actor.employeeId ≠ discrepancy.employeeId`); (b) thông báo mở hồ sơ đi tới **IT phụ trách ứng dụng** — có thể chính là người bị phát hiện; Super Admin chỉ nhận khi ứng dụng không có IT phụ trách; (c) Super Admin không có route xem hàng (`@RequireRoles('IT_ADMIN')`, tài khoản một vai) | `POST /vendor-account-discrepancies/{id}/decision` → `vendor-account-decision.service.ts:29-76` (không kiểm người); `vendor-account-discrepancies.controller.ts:48-49,68-69`; `vendor-account-review-notifier.service.ts:40-67,107-116` | Cấm tự quyết hồ sơ về mình (403 mã mới); hồ sơ `NO_ASSIGNMENT` mà người bị phát hiện là IT Admin ⟹ báo Super Admin (dùng lại mẫu `IT_ADMIN_SELF_EXECUTED`, `provisioning-task-frame.service.ts:207-224`) + cho Super Admin `GET` hàng (thêm vai ở route) | SPEC 2.1 | 2–3 |
| **I-2** | Important | [HT] | Người **có trong danh sách thành viên** workspace mà không có ghế **không** sinh hồ sơ: `NO_ASSIGNMENT` chỉ xét ngày `VALUE`/`PASSIVE`, roster ra `AUTH_ONLY`. ChatGPT Business tính tiền theo thành viên ⟹ đúng ca hội đồng hỏi mà không bị bắt. SPEC 2.0 §11.5 chính ghi "ITA2 có trong Members, không ghế ⟹ không gì" | `POST /usage-imports/{id}/confirm` → `vendor-import-people.service.ts:146-150` | Nguồn roster (`memberList`, không ngày): người đã khớp có tên ở `window.to` mà không ghế nào phủ ngày đó ⟹ mở `NO_ASSIGNMENT` (giá trị hãng "Member on dd/mm"); cần QĐ làm rõ FR-4.8 "hoạt động **hoặc là thành viên trả phí**" | SPEC 2.1 (nếu Owner chọn) | 2–3 |
| **I-3** | Important | [HT] seed Figma; [DT] ChatGPT | Định danh đã **bỏ qua** vẫn chặn G3 của mọi người chưa thấy của ứng dụng, mãi mãi (không giới hạn thời gian/cửa sổ). Runbook F-3 "khớp tay/**bỏ qua** định danh cũ" sẽ **không** gỡ chặn. Leaderboard thật còn dòng người đã rời (research §2.10 [THẬT]) ⟹ G3 ChatGPT thật gần như không bao giờ ra | Lượt tuần → `usage-evidence.service.ts:41,50-54` → `usage-evidence.repo.ts:150-173` (`status IN ('OPEN','DISMISSED')`) → `usage-gates.policy.ts:124` | A: chỉ `OPEN` chặn; `DISMISSED` (IT ghi lý do "không phải người công ty") không chặn. B: giữ, runbook đổi thành "phải **khớp** (resolve) mọi định danh trước khi đọc G3". Thêm test cho ca đã chọn | SPEC 2.1 | A 1–1,5 / B 0,3 |
| **I-4** | Important | [HT] | IT Admin bật cờ *tài khoản máy* cho **ghế của chính mình** ⟹ ghế ra `EXCLUDED` ở cổng 2 vĩnh viễn, chỉ ghi audit, không báo ai. Cùng vectơ "IT tự lấy seat" | `POST /license-assignments/{id}/machine-account` → `machine-account.controller.ts:34-48` (chỉ đòi người giữ là IT Admin) → `usage-gates.policy.ts:66-67` | Cấm tự bật cho ghế của mình **hoặc** báo Super Admin mỗi lần bật (khuyến nghị: báo Super Admin; bẫy TC-2 (1) vẫn dựng được: ITA1 bật cho ghế ITA2) | SPEC 2.1 | 1 |
| **I-5** | Important | [DT] | `Tokens` của User leaderboard có thể chỉ đếm Codex (bảng có `Credits`, `Lines of code`; OpenAI: *"Codex analytics focuses on Codex activity."* — <https://learn.chatgpt.com/docs/enterprise/governance>). Nếu đúng, người chỉ chat ChatGPT ⟹ 0 token ⟹ G4/G3 giả, phạm TC-2. Trang này **không** nói Leaderboard thuộc Codex analytics ⟹ **chưa xác minh** | Sau gói: import Leaderboard P&N → G-luật | Giữ Q-1 A: seed dùng, dữ liệu thật chỉ bật P&N sau thử U15 với một người chỉ chat; ghi rõ trong định nghĩa hoạt động; cân nhắc mặc định nguồn này là P-O ở bản phát hành thật | Ghi SPEC 2.1 + runbook | 0,5 |
| **I-6** | Important | Tài liệu | Câu Tool T-1 dùng chữ **"Đồng ý"** ("rồi bấm Đồng ý", "Đồng ý để tiếp tục tự gửi?", menu "Thu hồi đồng ý") trong khi QĐ-58f/SBF-05 dòng 37 cố ý gọi là *xác nhận đã biết rõ*, **không** phải *đồng ý*, và OQ-16/OQ-23 (đồng ý tự nguyện theo Luật 91/2025) còn mở (`SBF-05` dòng 103, QĐ-59b). Dùng chữ "đồng ý" kéo theo nghĩa vụ "rút đồng ý ⟹ ngừng xử lý", nhưng "thu hồi" của T-1 chỉ quay về hỏi mỗi lượt | SPEC 2.0 §8.1, §8.4 | Đổi chữ thành "Xác nhận tự gửi hằng ngày"; "Tắt tự gửi" thay "Thu hồi đồng ý"; ghi rõ ngừng thu thập là yêu cầu dừng ở web (FR-10.5) | SPEC 2.1 | 0,5 (Tool chữ) |
| **I-7** | Important | Tài liệu | Hai mục DECISIONS 04/12 mâu thuẫn: lượt 2 "**Không** đưa ENG1 vào file ChatGPT" (dòng 78) vs mục sau "Seed giữ 1–2 hồ sơ `NO_ASSIGNMENT`… ca ENG1 · ChatGPT dùng lại được" (dòng 137-138) | — | SPEC 2.1 chọn một (khuyến nghị: **có** ENG1 trong file — mục sau thay mục trước) | SPEC 2.1 | 0 |
| **I-8** | Important | [HT] khi seed như mô tả | Bẫy TC-2 (3) ghế Figma cấp D0−40: nếu người đó **không có sự kiện nào** trong nhật ký ⟹ `appeared = false` ⟹ cổng **định danh chưa khớp** (CEO còn mở) đứng **trước** cổng độ phủ ⟹ ghế ra `UNMATCHED_IDENTITY`, không phải `INSUFFICIENT_EVIDENCE`/độ phủ. Vẫn 0 khuyến nghị nhưng **không trình diễn đúng loại bẫy** "ngoài cửa sổ dữ liệu" | `usage-rules-seat.service.ts:126-131` (cổng nguồn/định danh) trước `:221-228` (độ phủ); `appeared` gồm cả `AUTH_ONLY` (`usage-evidence.service.ts:97-112`) | Seed cho người bẫy (3) có sự kiện `Signed in` (AUTH_ONLY) trong cửa sổ sau D0−40 ⟹ `appeared` ⟹ cổng độ phủ (40 < 60) | Seed lane | 0,3 |
| **I-9** | Important | [HT] | Đóng hồ sơ `NO_ASSIGNMENT` khi bỏ `SBF-07a`: chỉ có `FALSE_ALARM`/`OUT_OF_PROCESS` (`vendor-account-review.dto.ts:12`); "đã gỡ khỏi workspace" hôm nay phải đi 2 bước qua hồ sơ ngoài quy trình rồi `REVOKED` với `renewalCancelled` (nghĩa "đã hủy gia hạn/thanh toán" — `out-of-process-case.policy.ts:70-83`) — sai nghĩa, Finance thấy hồ sơ | `POST …/decision` → `vendor-account-decision.service.ts:40-47`; `POST /out-of-process-cases/{id}/closure` | Xem câu Owner Q-V1 | SPEC 2.1 | 0–3 |
| **M-1** | Minor | Thiết kế | R4 "Members xuất cùng ngày cuối cửa sổ" chỉ là ngày IT **gõ** (`coverageTo`), file Members không có ngày ⟹ kiểm "cùng ngày" là tự khai | SPEC 2.0 §4.4 | Kiểm thêm: Members **được tải lên** trong `[window.to, window.to + 2 ngày]` theo giờ hệ thống | SPEC 2.1 | 0,5 |
| **M-2** | Minor | Thiết kế | Ghi ngày dùng ở **cuối cửa sổ** làm số ngày không dùng **thiếu** tối đa (độ dài cửa sổ − 1) — thận trọng (ít báo động giả) nhưng tầng có thể thấp hơn thực; W1 45 ngày của seed ⟹ sai số tới 44 ngày | `usage-assessment.policy.ts:110-114` | Runbook: xuất cửa sổ ≤ 31 ngày, liền nhau; lời giải thích hội đồng | Runbook | 0 |
| **M-3** | Minor | [LT] | Q-7: nguồn workspace P&N áp cho ghế K1 Plus (tài khoản cá nhân, không bao giờ trong Members) ⟹ G3 giả — đã có quyết định sửa | SPEC 2.0 §4.6 | Giữ | SPEC 2.1 | — |
| **M-6…M-11** | Minor | xem §0 | Độ tin cậy collector; KPI-5 loại tầng Theo dõi; seed chưa đo lại; P&N cho nhật ký sự kiện; `Never` thành dòng lỗi; Shadow IT không tới được từ Tool thật | — | Ghi tài liệu/đo lại | Sau demo (trừ M-8: vòng seed) | ≤ 1 mỗi mục |

Tổng: **1 C · 8 I · 9 M** (M-1, M-2, M-3, M-6…M-11).

---

## 2. Verify từng luồng

### L1 — ChatGPT Business (Members + User leaderboard)

- **File có thật như SPEC:** header Members `name,email,role,seat_type` và Leaderboard `Rank,User ID,Name,Email,Credits,Estimated costs,Estimated cost currency,Tokens,Lines of code`, khoảng ngày tùy chọn (mặc định 30 ngày),
  người đã rời vẫn còn dòng — **chỉ** từ quan sát thật 02/12 của dự án (research §2.10 [THẬT], ghi chú trong NOTE MD của Owner — reviewer không mở). Release notes OpenAI **không** nhắc export Leaderboard (research §2.10).
  Ai xuất được: workspace Owner/Admin — **chưa tìm được nguồn chính thức**. Có dòng cho người 0 token không (U15): **chưa xác minh** ⟹ thiết kế "vắng = 0 token" (người trong Members, không có dòng) là đúng hướng an toàn.
- **Ghép roster cùng ngày (P&N):** hợp lý về logic (Members là "tập đầy đủ" mà FR-4.10 đòi), nhưng "cùng ngày" là tự khai (M-1). Nguồn thứ hai của rủi ro là ngữ nghĩa `Tokens` (I-5).
- **G3 = có ghế nhưng không trong Members và không trong Leaderboard:** đúng nghĩa ghost seat ("đã gán, chưa từng dùng") khi Members là danh sách thành viên hiện tại. Ca thực tế: người được cấp ghế nhưng **chưa nhận lời mời** — SBF-08 bước 6 gọi đó là "cấp chưa xong ⟹ cấp lại" (F-2 walkthrough); với MF-5 vẫn là ghế trả tiền không dùng ⟹ G3 chấp nhận được, lời kể "IT kiểm thấy chưa vào workspace".
- **G4 = trong Members, ≥ 60 ngày không token:** đúng nghĩa nếu `Tokens` đếm mọi hoạt động; sai nếu chỉ Codex (I-5).
- **Ngày dùng ở ngày cuối cửa sổ:** thận trọng, thiếu ngày (M-2) — không tạo báo động giả.
- **Q-7:** cần (M-3). **Định danh lạ trong Leaderboard:** I-3 làm runbook F-3 sai.
- **Seed demo (F-1 = A):** FIN1 G4 (FINH quyết), DES1 G3 (DESH quyết). Lưu ý: chọn người phải **không** làm DES1 có sự kiện ChatGPT nào; ITA1 phải có Tokens mọi cửa sổ.

**Câu Owner:** không thêm (Q-1 A đã có điều kiện U15). Khuyến nghị ghi rõ trong SPEC 2.1: dữ liệu thật để nguồn Leaderboard **P-O** tới khi U15 đóng.

### L2 — Đối soát thành viên (`NO_ASSIGNMENT`/`UNMATCHED_IDENTITY`) làm kiểm soát nội bộ

**Hôm nay:** sinh khi **xác nhận import** vendor (`vendor-account-intake.service.ts:37-87`); một hàng mở cho mỗi phát hiện, thấy lại chỉ dời ngày; đã quyết mà có bằng chứng **mới hơn** ⟹ mở hàng mới nối hàng cũ (`vendor-account-review.repo.ts:33-67`).
Ai thấy: mọi `IT_ADMIN` (`vendor-account-discrepancies.controller.ts:48-49`); Finance và IT thấy hồ sơ ngoài quy trình (`out-of-process-cases.controller.ts:88-89`); Super Admin không có route.
Thông báo: IT phụ trách ứng dụng, không có thì Super Admin (`vendor-account-review-notifier.service.ts:107-116`).
Quyết định: `FALSE_ALARM` chỉ ghi; `OUT_OF_PROCESS` mở/gộp hồ sơ `SBF-07a` cùng giao dịch (`vendor-account-decision.service.ts:40-47`), hồ sơ đó đóng bằng `FALSE_ALARM`/`REPORT_ONLY`/`RECORD_SPENT` (Finance, ghi tiền)/`REVOKED` (IT, tài sản công ty + `renewalCancelled` + tệp) (`out-of-process-case-closure.service.ts:63-98`).

**Vấn đề:** C-1 (tự quyết, thông báo về chính mình), I-2 (thành viên không ghế không bị bắt), I-9 (đóng sai nghĩa khi bỏ SBF-07a).

**Đề xuất nhỏ nhất đúng thực tế:**

| Kết cục thực tế | Ai | Hôm nay map vào | Đề xuất |
| --- | --- | --- | --- |
| Báo nhầm (định danh sai, người đã có quyền ở dòng khác) | IT phụ trách ứng dụng (không phải người bị phát hiện) | `FALSE_ALARM` + lý do | Giữ |
| Đã có Request hợp lệ (người dùng trước khi cấp xong) | như trên | `FALSE_ALARM` + lý do ghi mã Request | Giữ, lý do bắt buộc nêu mã Request |
| Đã gỡ khỏi workspace | như trên | `OUT_OF_PROCESS` (tài sản công ty) ⟹ hồ sơ ⟹ `REVOKED` + tệp | **A:** giữ 2 bước, đổi nhãn FE "Đã gỡ khỏi workspace" (0 code BE). **B:** quyết định mới `REMOVED_AT_VENDOR` bắt tệp, đóng ngay (enum + migration, ~3 giờ) |
| Người bị phát hiện là IT Admin | — | không có gì riêng | **Bắt buộc**: cấm tự quyết + báo Super Admin (C-1) |

### L3 — Collector + Tool (T-1, T-2, T-3) và pháp lý

- **Minh bạch (QĐ-62q, ND-3):** cờ `includesAccountIdentity` + bắt xác nhận lại khi bật (SPEC 2.0 §6.2) là đúng hướng "biết rõ trước khi thu". Lệch chữ "đồng ý" (I-6).
- **"Xác nhận đứng một lần":** hợp lý về vận hành vì gắn với (phiên bản thông báo, tập tài khoản) và hỏi lại khi đổi; tính hợp lệ theo Luật 91/2025 / NĐ 13/2023 (đồng ý phải rõ ràng, cụ thể, rút được) — **chưa tìm được nguồn chính thức trong lượt này**; dự án đã chọn không tuyên bố "đã tuân thủ" (QĐ-59b).
- **`OTHER` chỉ "có dùng":** đạt tối thiểu hóa (không danh tính, CHECK DB + DTO strict, SPEC 2.0 §9 M3), nhưng hôm nay **không** dùng vào luật nào (OTHER không cứu ai — §6.5) ⟹ câu hỏi "thu để làm gì": chỉ để hiển thị cho IT/chính người giữ. Khuyến nghị giữ, ghi mục đích "hiển thị minh bạch cho người giữ máy".
- **Lưu giữ:** `collector_account_days` "theo cùng chính sách `ai_usage_days`" — **chưa xác minh** có job xóa (SPEC §9). Cần một dòng thời hạn lưu trong thông báo.
- **Collector chỉ dương:** hợp lý (FR-4.14a); và với Tool thật, Shadow IT không tới được (M-11).

### L4 — #10 tạm dừng khi nghỉ dài

Code hôm nay đóng `OUT_OF_SCOPE` (`usage-rules-seat.service.ts:185-197`) — trái US-03-03 AC-2; F-16…F-20 đã chốt. Kiểm thêm cho SPEC 2.1: (1) cổng nghỉ dài đọc `leaves` theo ngày hôm nay (`:96-98`) — job ngày tạm dừng phải dùng **cùng** định nghĩa; (2) KPI-5: khuyến nghị tạm dừng vẫn ở mẫu số (đúng BRD), nghỉ dài ⟹ nghỉ việc thì `SUPERSEDED` ra khỏi cả hai (`KPI5_EXCLUDED_REASONS`); (3) bẫy TC-2 nghỉ dài **đã ghi** ra 0 khuyến nghị vì sự kiện nhân sự ghi trước lượt luật đầu (walkthrough đã kiểm). ENG5 (nghỉ dài **chưa** ghi) có G3 Jira: theo chữ TC-2 đó là báo động giả trên "đang nghỉ dài" — lời kể GĐ-7 phải nói rõ.

### L5 — #7 hạn thu hồi MF-5

Tác vụ đã có `claimedByAppUserId` (`provisioning-task.repo.ts:212`) và `dueOn` (`provisioning-task.types.ts:59`) ⟹ "nhắc người nhận → IT phụ trách → mọi IT" làm được không thêm cột. K1: thu hồi = **hủy gia hạn**, quyền chạy tới hết kỳ đã trả (`revocation.policy.ts:77-78,164-190`) ⟹ 5 LV cho IT hủy gia hạn là hợp lý. Trong thời gian quyền K1 còn chạy, người giữ dùng lại ⟹ khuyến nghị `RECLAIM_DECIDED` bị **gắn cờ** (không phủ định — `usage-assessment.policy.ts:252-255`), đúng Q-92. K4: trả license về lô — **chưa đọc** đường này.

### L6 — #11a checklist bước 5 + `SAME_TIER`

`onboarding` bước 5 luôn `NOT_AVAILABLE`/`NOT_BUILT_YET` (`onboarding/onboarding.service.ts:47-52`). `onboarding` và `usage` cùng tầng (`scripts/arch/tiers.cjs:9`), `SAME_TIER` một chiều (`:17-22`). Hôm nay `usage` **không** import `onboarding` (git grep = 0) ⟹ thêm `onboarding: ['usage']` không tạo vòng. Rủi ro còn lại: tiền lệ mở cạnh cùng tầng cho việc "chỉ đọc số đếm" — giảm bằng cách chỉ đọc qua `usage/public` một hàm đếm.

### L7 — Seed MF-5

| Bẫy | Đường qua cổng (code hôm nay) | Ra | Ghi chú |
| --- | --- | --- | --- |
| (1) ITA2·Jira cờ tài khoản máy, 100 ngày | `seatGateOf` cổng 2 (`usage-gates.policy.ts:66-67`) | `EXCLUDED`, 0 khuyến nghị | Cần thêm ghế Jira cho ITA2 + dòng Jira; người bật cờ nên là ITA1 (I-4) |
| (2) người ngoài ENG, M365 100 ngày, nghỉ dài đã ghi | cổng 3 (`:70`), sự kiện ghi trước lượt luật | `EXCLUDED`, 0 | Đúng |
| (3) Figma cấp D0−40 | **nếu không có sự kiện**: cổng định danh (CEO mở) đứng trước ⟹ `UNMATCHED_IDENTITY`; **nếu có `Signed in`**: cổng độ phủ 40 < 60 ⟹ `INSUFFICIENT_EVIDENCE` | 0 cả hai | I-8 |

Collector 6 máy chỉ Codex + agy: không kết quả G nào phụ thuộc collector (chỉ dương). ChatGPT FIN1/DES1/(ENG1 nếu I-7 chọn có): xem L1.

### L8 — Câu hội đồng khó (sau khi bỏ Shadow IT)

| # | Câu | Trả lời ngắn | Trả lời được? |
| --- | --- | --- | --- |
| 1 | IT tự gán seat Trống cho mình **trong** hệ thống? | Tác vụ cấp cần Request đã duyệt (SoD-5); IT tự thực thi ⟹ cờ + báo Super Admin `IT_ADMIN_SELF_EXECUTED` (`provisioning-task-frame.service.ts:207-224`) | Có |
| 2 | IT thêm mình vào workspace **ngoài** hệ thống? | Chỉ bắt khi người đó **có dùng** (FR-4.8); là thành viên mà không dùng thì không bắt; và chính IT có thể đóng hồ sơ về mình | **Không** — C-1, I-2 |
| 3 | IT bật cờ "tài khoản máy" cho ghế của mình để né MF-5? | Hôm nay được, chỉ audit | **Không** — I-4 |
| 4 | Collector có biết tài khoản nào đăng nhập? | Không; chỉ "công cụ trả lời trên máy công ty" (FR-4.14a); kênh theo tài khoản (T-3) chỉ định danh tài khoản thuộc workspace công ty | Có (sau T-3) |
| 5 | Vì sao collector im lặng không kết luận "không dùng"? | Máy tắt, dùng máy khác, công cụ khác — không có dữ liệu ≠ không dùng (FR-4.3a, FR-4.14a) | Có |
| 6 | Người chỉ chat ChatGPT, không dùng Codex, có bị G4? | Phụ thuộc `Tokens` có đếm chat không — chưa xác minh (U15); dữ liệu thật chưa bật P&N | **Một phần** — I-5 |
| 7 | Người nghỉ thai sản 4 tháng quay lại có bị đòi thu hồi? | Ghi nghỉ dài ⟹ loại cổng 3, ngày nghỉ trừ khỏi bao phủ; khuyến nghị cũ tạm dừng (sau #10) | Có (sau #10); nếu chưa ghi nghỉ ⟹ vẫn bị xét (GĐ-7) |
| 8 | Một email lạ trong file có làm hỏng kết quả? | Không kết luận G3 cho người chưa thấy tới khi IT khớp; **bỏ qua** cũng không gỡ | **Một phần** — I-3 |
| 9 | Trưởng phòng không quyết thì sao? | Hạn 5 LV, nhắc + cảnh báo IT (`GHOST_SEAT_DECISION_WORKING_DAYS`); không tự thu hồi (INV-09) | Có |
| 10 | IT không làm tác vụ thu hồi thì sao? | Sau #7: hạn 5 LV từ hết ân hạn, nhắc người nhận → IT phụ trách → mọi IT | Có (sau #7) |
| 11 | Số ngày không dùng tính thế nào khi file chỉ có khoảng ngày? | Ngày dùng ghi ở cuối khoảng ⟹ đếm thiếu, không đếm thừa (thận trọng) | Có (M-2) |
| 12 | Theo dõi nhân viên có hợp pháp? | Thông báo + xác nhận đã biết rõ (BM-06), tối thiểu hóa, không nội dung; dự án không tuyên bố đã tuân thủ (QĐ-59b) | **Một phần** — chưa có nguồn pháp lý chính thức; I-6 |
| 13 | KPI-5 cao/thấp nghĩa là gì? | Tỷ lệ khuyến nghị bị bác/phủ định — đo độ nhạy ngưỡng/chất lượng dữ liệu; tầng Theo dõi không vào mẫu | Có (M-7 cần câu BRD) |
| 14 | PP-4 trong bản đăng ký đồ án nay ở đâu? | Viết lại thành "kiểm soát tài khoản trong workspace công ty" (DECISIONS dòng 139-140) | **Một phần** — mạnh chỉ khi sửa C-1/I-2 |

---

## 3. Câu hỏi Owner

| Mã | Câu | A (khuyến nghị) | B | C |
| --- | --- | --- | --- | --- |
| **Q-V1** | Kiểm soát `NO_ASSIGNMENT` (C-1, I-9) | Cấm tự quyết hồ sơ về mình; người bị phát hiện là IT Admin ⟹ báo Super Admin; Super Admin xem được hàng; đóng "đã gỡ" vẫn qua `REVOKED` với nhãn FE mới (~2–3 giờ, 0 migration) | A + quyết định mới `REMOVED_AT_VENDOR` có tệp (~5–6 giờ, migration enum) | Không code, lời kể dựa audit (hội đồng câu 2 trả lời yếu) |
| **Q-V2** | Thành viên workspace không ghế (I-2) | Roster mở `NO_ASSIGNMENT` "Member on dd/mm" + QĐ làm rõ FR-4.8 (~2–3 giờ) | Ghi giới hạn, chỉ bắt khi có dùng | — |
| **Q-V3** | Cờ tài khoản máy (I-4) | Báo Super Admin mỗi lần bật (~1 giờ) | Cấm bật cho ghế của chính mình | Giữ |
| **Q-V4** | Định danh đã bỏ qua (I-3) | Chỉ `OPEN` chặn G3 (~1–1,5 giờ + test) | Giữ chặn, runbook "phải khớp hết" | — |
| **Q-V5** | Chữ "đồng ý" ở Tool (I-6) | Đổi thành "xác nhận tự gửi", "tắt tự gửi"; giữ QĐ-58f | Giữ "đồng ý", mở lại OQ-16/OQ-23 | — |
| **Q-V6** | ENG1 trong file ChatGPT (I-7) | **Có** (demo `NO_ASSIGNMENT`) | Không | — |

---

## 4. Chưa xác minh

- Kết quả seed trên `86d075778` (README §8 là số 01/12); hồ sơ `NO_ASSIGNMENT` duy nhất của seed là ai (suy luận FIN1·Figma).
- Ngữ nghĩa `Tokens` của User leaderboard (chat hay chỉ Codex), có dòng 0 token không (U15); ai xuất được; bản Business có Leaderboard export ở trang chính thức không.
- Pháp lý: Luật 91/2025/QH15, NĐ 13/2023/NĐ-CP, Bộ luật Lao động 2019 về giám sát người lao động — chưa đọc văn bản gốc (vbpl.vn/chinhphu.vn) trong lượt này.
- Thực hành SaaS management (Zylo, Productiv, Torii) về ngưỡng ghost seat/nghỉ dài — chưa tìm nguồn.
- Job xóa `ai_usage_days`/`collector_account_days`; đường thu hồi K4 nguồn `GHOST_SEAT`; chữ POL-MF5 bước 5.4 so checklist code.
- Không chạy test, seed, CI, `arch:check`.
