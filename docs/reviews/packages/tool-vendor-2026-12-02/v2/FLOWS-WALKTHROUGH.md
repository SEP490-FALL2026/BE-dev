# Đi qua luồng nghiệp vụ — gói "Tool + vendor → BE (MF-5)" (bản cho Owner, 04/12/2026)

> **Skill đã đọc/dùng:** `agent-skills:spec-driven-development` (nêu giả định, tách "hôm nay" và "định làm", liệt kê điểm mở thay vì tự
> quyết), `agent-skills:planning-and-task-breakdown` (gom điểm cần chốt theo phụ thuộc/ưu tiên), `superpowers:verification-before-completion`
> (mọi khẳng định về code có `file:line` đã đọc trong lượt này trên `origin/dev` = `154fcff94`; điều chưa đọc ghi **chưa xác minh**).
> Chỉ đọc code, không sửa, không chạy test/seed, không commit.
>
> **Mục đích:** Owner hiểu và kiểm lại luồng nghiệp vụ trước, rồi mới map/sửa dần và cập nhật thành SPEC 2.1. Tài liệu này **chưa phải SPEC**.
> **Đã đọc:** BE `origin/dev` `154fcff94` (có #157 it-evidence, #152 budget-lite, #158 budget-review-v2, #160 plan-switch); Tool `Tool-SEP` `main`
> `7a436aa` (không đổi từ SPEC 2.0); `v2/SPEC.md`, `PLAN.md`, `OPEN-QUESTIONS.md`, `REVIEW-APPLIED.md`, `REVIEW-READINESS-opus.md`;
> `coordinator/2026-12-03d/DECISIONS.md`, `coordinator/2026-12-04b/DECISIONS.md`; `coordinator/2026-12-03/SBF-REMAINING.md` §2; Docs: `SBF-08`, `SBF-01`,
> `US-03-03`, `US-07-07`, `US-02-04`, `QĐ-116q`, `QĐ-98g`, `QĐ-103m`, BRD dòng 108 (KPI-5), 128 (TC-2); research `nguon-usage-theo-vendor-2026-12-02.md` §2.12.
>
> Viết tắt: **D0** = ngày chạy seed; **LV** = ngày làm việc; **ghế** = seat/quyền đang gán; **khuyến nghị** = ghost-seat recommendation; người demo theo
> seed v5 (ENG1, ENGH, ITA1…). Cột/ô **Căn cứ** mới có tên file/route/field.

---

## 1. Bức tranh một trang

MF-5 (ghế ma) đi qua năm khúc. Gói này chạm vào khúc **1 (dữ liệu vào)** nhiều nhất, thêm một ít ở khúc 2, 4, 5 và các luồng phụ SBF-08, SBF-01, SBF-02.

```mermaid
flowchart LR
  subgraph IN["1. Dữ liệu vào"]
    V["File hãng IT nhập<br/>(M365, Jira, Figma, ChatGPT…)"]
    C["Collector trên máy<br/>(Codex, Claude Code, agy)"]
    N["Ô số tài khoản ở hãng<br/>(QĐ-116k)"]
  end
  subgraph RULE["2. Luật hằng tuần"]
    G["Cổng loại trừ<br/>(tài khoản máy, nghỉ dài,<br/>ghế mới, phủ dữ liệu…)"]
    A["Đếm ngày không dùng<br/>30/60/90 ⟹ G3/G4"]
  end
  REC["3. Khuyến nghị<br/>G1/G2/G3/G4"]
  DEC["4. Trưởng phòng quyết<br/>(giữ / miễn trừ / thu hồi)"]
  REV["5. Tác vụ thu hồi SBF-18<br/>(IT làm, có hạn)"]
  S08["SBF-08 hồ sơ tài khoản lệch<br/>(NO_ASSIGNMENT, COLLECTOR_UNLISTED,<br/>ACCOUNT_COUNT)"]
  V --> G
  C --> G
  G --> A --> REC --> DEC --> REV
  V --> S08
  C --> S08
  N --> S08
  S08 -->|"#6 Thu hồi lại / Cấp lại"| REV
  classDef pkg fill:#fde68a,stroke:#b45309
  class V,C,N,S08 pkg
```

| Khúc             | Gói chạm gì                                                                                                                            | Luồng con ở §2 |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| 1. Dữ liệu vào   | ChatGPT Members + Leaderboard; collector có lịch sử 31 ngày, allowlist v1→v2, máy STALE; Tool tự gửi + gửi bù; usage theo tài khoản AI | 1, 3, 4, 5, 11 |
| 1 → SBF-08       | Ô số tài khoản ở hãng ⟹ hồ sơ `ACCOUNT_COUNT`; Shadow IT `COLLECTOR_UNLISTED`; #6 thực thi lại                                         | 2, 3, 6        |
| 2. Luật          | Ghế K1 không nhận kết luận vắng từ nguồn workspace (Q-7); 3 bẫy TC-2                                                                   | 1, 10          |
| 3–4. Khuyến nghị | #10 tạm dừng khi nghỉ dài, mở lại khi quay lại                                                                                         | 7              |
| 5. Thu hồi       | #7 hạn thu hồi 5 ngày LV + nhắc quá hạn cho thu hồi nguồn MF-5                                                                         | 9              |
| SBF-01 khởi tạo  | #11a checklist bước 5 đọc trạng thái usage thật                                                                                        | 8              |

**Ba điều nền cần nhớ khi đọc các luồng (đúng theo code hôm nay):**

1. **Collector chỉ "cứu" ghế, không bao giờ kết luận "không dùng".** Nguồn collector không bao giờ được coi là bằng chứng vắng; một ứng dụng chỉ có
   collector tươi ⟹ ghế ra `INSUFFICIENT_EVIDENCE`. Căn cứ: `usage/usage-evidence/usage-evidence.policy.ts:22-35`,
   `optimization/usage-rules/usage-gates.policy.ts:97-113` (câu "only the collector is fresh: its silence never says not used").
2. **Cổng về ghế đứng trước cổng về dữ liệu.** Thứ tự: tài khoản máy → nghỉ dài/bàn giao → chưa dùng được/ghế mới (ân hạn 14 ngày) → quyền sắp hết →
   miễn trừ → đang thu hồi (`usage-gates.policy.ts:64-82`); sau đó mới tới nguồn, định danh, độ phủ (`usage-rules-seat.service.ts:116-136`).
   Ghế mới cấp < 14 ngày luôn ra `EXCLUDED` dù có dữ liệu gì (`operating-parameters/parameter-definitions.policy.ts:352-362`).
3. **Ngưỡng 30/60/90 ngày** (theo dõi / cần xem / cần xử lý) và ngưỡng độ phủ "cần xem" = 60 ngày phủ dữ liệu
   (`parameter-definitions.policy.ts:341-350`; cổng độ phủ `usage-gates.policy.ts:135-143`).

---

## 2. Từng luồng con

### Luồng 1 — Nhập file hãng ChatGPT Business (Members + Leaderboard), ghép roster, cửa sổ ngày ⟹ G1/G3/G4/NO_ASSIGNMENT

**(a) Hôm nay hệ thống làm gì**

| #   | Ai · hành động                                                      | Dữ liệu / trạng thái sau                                                                                                          | Căn cứ                                                                                                                             |
| --- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 1   | IT (ITA1) tạo nguồn "ChatGPT Business — Members", nhập file Members | Chỉ là **danh sách thành viên** (ai có trong workspace), không có ngày dùng ⟹ nguồn chỉ phát hiện được G1/G2                      | `usage-evidence.policy.ts:37-47` (`detectableGroupsOf`); seed `fixture/shared-demo-v5/usage.ts:125-134`                            |
| 2   | Luật tuần                                                           | Ghế ChatGPT Team của ITA1: `INSUFFICIENT_EVIDENCE` ("chỉ danh sách thành viên")                                                   | README v5 §8 dòng 182 (đo 01/12)                                                                                                   |
| 3   | File Leaderboard (Tokens theo người trong khoảng ngày)              | **Chưa nhập được**: hệ thống chưa có kiểu dòng "có dùng trong cửa sổ"; enum chỉ có `ACTIVE_DATE`, `LAST_ACTIVITY`                 | `prisma/models/usage.prisma:219-222`; `git grep ACTIVE_IN_WINDOW origin/dev -- src prisma` = 0 dòng code                           |
| 4   | Ghế ChatGPT Team hiện có (sau plan-switch)                          | Mua: ITA1 + 2 ghế dư; R55 (ENGH đổi Plus → Team, cấp từ kho **hôm nay**) lấy 1 ⟹ còn **1 ghế dư** (G1); ENGH ghế mới ⟹ `EXCLUDED` | `catalog.ts:98` (`monthly(…, 2)` = dư 2 sau baseline, `catalog-kit.ts:23-29`); `seats.ts:34`; `requests-extra.ts` R55 dòng 211-221 |

**(b) Gói định làm gì khác** (SPEC 2.0 §4 + Owner: Q-1 = A, Q-2' = A, Q-6 = A, Q-7 = A)

- Kiểu dòng mới "**có dùng trong cửa sổ**": mỗi người có `Tokens > 0` trong khoảng ngày của file ⟹ một ngày dùng ghi ở **ngày cuối khoảng** (thận trọng).
- Nguồn Leaderboard được phép **kết luận vắng** chỉ khi **mỗi lần nhập ghép với một file Members xuất cùng ngày cuối khoảng** (luật R1–R4, mã
  `USAGE_IMPORT.ROSTER_REQUIRED` / `ROSTER_NOT_ALLOWED` / `ROSTER_INVALID`). Không ghép ⟹ bị từ chối.
- Người **trong** Members nhưng 0 token ⟹ "không dùng theo số ngày" (G4); người có ghế mà **không** có trong Members lẫn Leaderboard ⟹ G3.
- Là thành viên **không** tính là "đăng nhập" (bỏ câu "logged in after…" ở G4).
- Người có dòng dùng mà **không có ghế** ⟹ hồ sơ `NO_ASSIGNMENT` (SBF-08).
- Màn theo ngày không đếm ngày cửa sổ; FE ghi chú "ngày cuối khoảng báo cáo" (Q-6 A, không cột mới).
- Q-7 A: ghế K1 Plus (tài khoản cá nhân, ngoài workspace) **không** nhận kết luận vắng từ nguồn workspace.

**(c) Ví dụ demo** (theo Q-2' A: G4 và G3 là người **ngoài ENG**; tên cụ thể chờ F-1)

| Người                      | Ghế                      | Members   | Tokens W1/W2/W3/W4 (4 cửa sổ: D0−120..−76, −75..−46, −45..−16, −15..−1) | Kết quả                                                                  |
| -------------------------- | ------------------------ | --------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| ITA1                       | Team (nền)               | có        | >0 cả 4                                                                 | `ACTIVE`                                                                 |
| FIN1 (đề xuất)             | Team (nền, lùi 130 ngày) | có        | >0 / 0 / vắng / vắng                                                    | dùng cuối D0−76 ⟹ 75 ngày ⟹ **G4 "cần xem"**, FINH quyết                 |
| DES1 (đề xuất)             | Team (nền)               | **không** | vắng cả 4                                                               | **G3 "cần xử lý"**, DESH quyết                                           |
| ENG1                       | **không** ghế ChatGPT    | có        | vắng / vắng / >0 / >0                                                   | `NO_ASSIGNMENT` ⟹ hồ sơ SBF-08 (khớp máy SV-LT-001 dùng Codex workspace) |
| ENGH                       | Team cấp hôm nay (R55)   | không     | —                                                                       | `EXCLUDED` ghế mới                                                       |
| ENG4, ENG6 (nghỉ đột ngột) | Plus K1                  | không     | —                                                                       | G2 như hiện có (không đổi)                                               |
| G1                         | —                        | —         | —                                                                       | 1 ghế Team dư (sau R55)                                                  |

**(d) Điểm cần Owner kiểm/chốt**

- **F-1** Chọn người G4/G3 ChatGPT. Ràng buộc đã kiểm: không trùng Request ChatGPT đang chờ (FIN2 có R19 `BLOCKED`, DES2 có R23 chờ duyệt chi —
  `requests.ts` R19, R23; ENG1 có nháp D01) và không ở ENG (giữ ngân sách ENG). **A (khuyến nghị):** G4 = FIN1 (FINH quyết), G3 = DES1 (DESH quyết).
  **B:** G4 = ITA2 (phòng ITO không trưởng phòng ⟹ `WAITING_FOR_HEAD`, giống ca M365). Ngân sách FIN/DES tự tính lại từ ghế (`steps/budget-targets.ts:13-19`), phải đo lại.
- **F-2** G3 "chưa vào workspace" vs SBF-08: theo SBF-08 bước 6, người có quyết định cấp mà **không có tài khoản ở hãng** là ca "cấp chưa xong ⟹ **cấp lại**"
  (`SBF-08…md` dòng 39, `US-07-07` AC-9); MF-5 lại gọi là G3. Hai luồng cùng đúng, nhưng lời kể nên nói rõ. **A (khuyến nghị):** giữ G3 cho demo, lời kể
  "trưởng phòng quyết thu hồi; IT kiểm thấy chưa từng vào workspace". **B:** G3 là người có trong Members từ ngày đầu nhưng 0 token suốt — theo SPEC 2.0 §4.5 người đó ra **G4** (không phải G3), nên B làm mất G3.
- **F-3** Dữ liệu thật: file Leaderboard còn dòng của người đã rời/email lạ ⟹ một định danh chưa khớp chặn G3 của **mọi** người chưa thấy
  (`usage-gates.policy.ts:119-132`). Seed không bị. **Khuyến nghị:** ghi vào runbook dữ liệu thật "khớp tay/bỏ qua định danh cũ trước khi đọc G3".

---

### Luồng 2 — Ô "số tài khoản đang hoạt động ở hãng" (QĐ-116k) ⟹ hồ sơ `ACCOUNT_COUNT` (SBF-08)

**(a) Hôm nay:** **chưa có gì.** Không bảng, không route, không nguồn hồ sơ `ACCOUNT_COUNT`: enum nguồn hồ sơ chỉ có `NO_ASSIGNMENT`, `UNMATCHED_IDENTITY`,
`INVOICE_DIFFERENCE`, `COLLECTOR_UNLISTED` (`prisma/models/usage.prisma:415-420`; `vendor-account-review.dto.ts:9`).

**(b) Gói định làm** (SPEC 2.0 §5, Owner Phần C = A):

1. IT phụ trách thuê bao mở dòng thuê bao (vd ChatGPT Team) ⟹ thấy **gợi ý** số tài khoản = số dòng file Members mới nhất (chỉ khi dòng là K2 duy nhất của ứng dụng trong workspace).
2. IT bấm ghi (có thể sửa số) ⟹ lưu một bản ghi chỉ-ghi-thêm (ngày quan sát, số, nguồn: nhập tay/từ Members).
3. Hệ thống so với **số quyền đang gán của dòng vào ngày quan sát** (gồm quyền đang thu hồi). Lệch ⟹ mở **một** hồ sơ `ACCOUNT_COUNT` mức dòng (chưa biết tài khoản nào).
4. IT phụ trách thuê bao quyết hồ sơ: _báo nhầm_ hoặc _ngoài quy trình_ (như các hồ sơ SBF-08 khác); lý do bắt buộc, **không** bắt tệp (lý do của quyết định trong hệ thống — D-4 của gói it-evidence, `docs/reviews/packages/it-evidence-file-2026-12-03/SPEC.md:169`). Finance chỉ xem.

**(c) Ví dụ demo:** ngày quan sát D0−1, dòng Team có quyền phủ D0−1: ITA1, FIN1, DES1 = **3** (ENGH cấp hôm nay chưa tính); Members cùng ngày: ITA1, FIN1, ENG1, ITA2 = **4**
⟹ lệch 4/3 ⟹ 1 hồ sơ `ACCOUNT_COUNT` mở. (Số này phụ thuộc F-1; đo lại ở vòng seed.)

**(d) Điểm cần chốt**

- **F-4** Members vừa là nguồn usage (cho G-luật) vừa là **gợi ý** cho ô QĐ-116k, trong khi `QĐ-114v` ghi "không import tệp danh sách tài khoản" cho đối soát.
  **A (khuyến nghị):** cho phép, vì file chỉ **gợi ý**, IT vẫn là người ghi số (đúng tinh thần QĐ-116k "IT đọc ở trang quản trị rồi nhập"); ghi làm rõ QĐ-114v. **B:** bỏ gợi ý, IT gõ tay số.
- **F-5** Hồ sơ `ACCOUNT_COUNT` cũng là nơi duy nhất có thể dẫn tới "**Cấp lại**" của #6 (số tài khoản ít hơn số quyền) — xem F-13.

---

### Luồng 3 — Collector trên máy: xác nhận, allowlist (v1 ⟹ v2 thêm Claude), gửi lô, STALE, Shadow IT `COLLECTOR_UNLISTED`

**(a) Hôm nay hệ thống làm gì**

| #   | Ai · hành động                                                                | Kết quả                                                                                                                                                                        | Căn cứ                                                                                                                                                              |
| --- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Người giữ máy xác nhận thông báo theo dõi                                     | Máy bắt đầu được nhận dữ liệu **từ lúc xác nhận** (không lùi được quá 6 tháng)                                                                                                 | `devices/credential/session/credential-session.policy.ts:25-35`                                                                                                     |
| 2   | IT công bố allowlist (công cụ AI nào được ghi)                                | Mỗi **ngày** dùng allowlist có hiệu lực ngày đó ⟹ allowlist công bố hôm nay từ chối mọi ngày cũ                                                                                | `usage/allowlist/allowlist.policy.ts:64-85`                                                                                                                         |
| 3   | Tool gửi lô (≤ 7 ngày; BE nhận ≤ 14)                                          | Công cụ ngoài allowlist của ngày đó bị **bỏ riêng** (không lưu); ngày chỉ có công cụ ngoài allowlist ⟹ `NOT_IN_ALLOWLIST`                                                      | `ai-usage-day.policy.ts:57-60,73-75`; `ai-usage.dto.ts:34-38`; Tool `be_batch.py:11` `MAX_DAYS = 7`                                                                 |
| 4   | Cùng lúc nhận lô: công cụ **không có trong allowlist đang hiệu lực lúc nhận** | Mở/cập nhật hồ sơ SBF-08 `COLLECTOR_UNLISTED` — **một hồ sơ cho mỗi công cụ**, ghi "Tool CLAUDE_CODE was reported"; **không** ghi người, không ghi máy                         | `ai-usage-batch.service.ts:88-101`; `vendor-account-intake.service.ts:121-153` (`employeeId: null`, `identity: tool`); `vendor-account-discrepancy.policy.ts:51-53` |
| 5   | Luật tuần                                                                     | Ngày collector gán cho người giữ máy; chỉ dương; lỗi thời sau 14 ngày                                                                                                          | `usage-evidence.policy.ts:8,22-35`                                                                                                                                  |
| 6   | Seed v5 hôm nay                                                               | Allowlist v1 công bố **hôm nay** qua API, gồm `CLAUDE_CODE` **nếu** danh mục có ứng dụng `claude` (hiện không có ⟹ chỉ Codex); 2 máy gửi 1 ngày; **không dựng được** máy STALE | `steps/devices.steps.ts:80-89,174-188`; README v5 §8 dòng 192                                                                                                       |

**(b) Gói định làm** (SPEC 2.0 §11 + Owner 04/12 Q-3/Q-3a/Q-4, Phần F, Q-T3 = A)

- Seed có lịch sử ~31 ngày cho 6 máy: lùi mốc xác nhận về D0−31, đặt máy STALE (gửi cuối D0−16), qua **thao tác vận hành chỉ cho seed** (cùng loại D-44, có audit).
  Đường nạp facade theo Q-T3 A: dưới `src/cli/seed`, không đổi luật tầng.
- **Dòng thời gian Shadow IT (Q-3a):** allowlist **v1 (D0−31)** = Codex, agy ⟹ collector thấy ENG2 dùng Claude Code ngoài allowlist ⟹ công ty mua **Claude Team** ⟹
  allowlist **v2 (~D0−10)** thêm Claude ⟹ hồ sơ cũ đã xử lý.
- agy vào allowlist với ứng dụng "Google Antigravity" K1, không thuê bao, không ghế (Q-4).

**(c) Ví dụ demo:** SV-LT-002 (ENG2) gửi Codex + Claude Code. Lượt gửi trước v2: Claude bị bỏ, hồ sơ `COLLECTOR_UNLISTED` "CLAUDE_CODE" mở; IT quyết hồ sơ;
v2 công bố; lượt sau: ngày Claude từ D0−10 được nhận. SV-LT-008 (DESH) STALE: gửi cuối D0−16.

**(d) Điểm cần chốt**

- **F-6 (quan trọng — code khác kỳ vọng)** Hồ sơ Shadow IT **không nói ai/máy nào**: chỉ "Tool CLAUDE_CODE was reported", và ngày dùng Claude trước v2 bị bỏ, không lưu
  ở đâu (`vendor-account-intake.service.ts:132-142`; `ai-usage-day.policy.ts:73-75`). Lời kể "collector ghi **ENG2** dùng Claude Code" không thấy được trên màn.
  **A (khuyến nghị, 0 code):** kể "một máy công ty báo Claude Code ngoài allowlist"; IT tra máy theo lời kể. **B (~1 giờ):** thêm mã tài sản máy vào giá trị "phía hãng" của hồ sơ (không tên người) — đổi hành vi, cần Owner duyệt.
- **F-7 (quan trọng — thứ tự seed)** Hồ sơ Shadow IT chỉ sinh khi **lúc nhận lô** allowlist đang hiệu lực chưa có Claude (`ai-usage-batch.service.ts:88-91`, "Not the allowlist of the day").
  Nếu seed công bố v2 rồi mới gửi lịch sử ⟹ **không có hồ sơ nào**. Seed phải: v1 → gửi các lượt trước D0−10 → IT quyết hồ sơ → v2 → gửi các lượt sau.
  Thao tác seed SPEC 2.0 `publishFirstAsOf` chỉ làm được phiên bản **đầu tiên**; v2 lùi ngày cần thao tác "công bố phiên bản kế tiếp theo ngày quá khứ" (ngày phải sau v1, không quá hiện tại).
  **Khuyến nghị:** một thao tác chung `publishAsOf` cho mọi phiên bản, kiểm ngày tăng dần. Không cần Owner quyết luật, chỉ ghi nhận.
- **F-8** "Hồ sơ cũ đã xử lý" bằng quyết định nào? **A (khuyến nghị):** _ngoài quy trình_, tài khoản **không** phải tài sản công ty (ENG2 dùng tài khoản cá nhân trước khi công ty mua) ⟹ mở hồ sơ SBF-07a
  rồi đóng _chỉ báo cáo_ — đúng câu chuyện Shadow IT, có dấu vết. **B:** _báo nhầm_ ("công ty đã mua, thêm vào allowlist") — gọn hơn nhưng mất ý nghĩa Shadow IT.

---

### Luồng 4 — Tool T-1/T-2/T-3 và thông báo minh bạch có cờ tài khoản

**(a) Hôm nay**

- Tool hỏi người dùng **mỗi lượt** gửi (`desktop_requests.py:17` `RunGate`), gửi tối đa 7 ngày gần nhất (`be_batch.py:11,23`), không gửi bù từ lần thành công cuối.
- Phiên máy (`GET /device-session`) trả trạng thái, cửa sổ nhận, allowlist; **không** có số phiên bản thông báo (`credential-session.dto.ts:9-24`).
- Phát hành thông báo mới có yêu cầu xác nhận lại ⟹ **mọi máy** về "chờ xác nhận" tới khi người giữ xác nhận lại (`devices/notice/notice.repo.ts:78-88`); luật hiện có: thêm mục "trạng thái công cụ" mà không đòi xác nhận lại ⟹ lỗi (`notice.policy.ts:11-16`).

**(b) Gói định làm** (Owner Phần E: đủ T-1 + T-2 + T-3; Q-5 = A, Q-9 = A)

- **T-1 xác nhận đứng:** người dùng đồng ý **một lần** cho (phiên bản thông báo, tập tài khoản AI đã thấy); sau đó tự gửi theo lịch 17:00; **hỏi lại** khi thông báo đổi phiên bản hoặc có tài khoản mới; menu tạm dừng / thu hồi đồng ý.
- **T-2 gửi bù:** từ lần gửi thành công cuối, tối đa 14 ngày.
- **T-3:** gửi thêm usage **theo tài khoản AI** (luồng 5).
- Thông báo theo dõi có cờ mới "**gồm định danh tài khoản AI**"; bật cờ mà không đòi xác nhận lại ⟹ bị từ chối (cùng mẫu luật trạng thái công cụ).

**(c) Ví dụ:** ENG1 cài Tool mới, đồng ý một lần ⟹ hằng ngày 17:00 tự gửi; tắt máy 3 ngày ⟹ lần sau gửi bù đủ 3 ngày; công ty phát hành thông báo v3 ⟹ Tool hỏi lại.

**(d) Điểm cần chốt**

- **F-9 (vận hành sát demo)** Q-9 A: phát hành thông báo có cờ **cùng đợt deploy 06/12** ⟹ **mọi máy thật dừng gửi** tới khi người giữ xác nhận lại. Cần chốt **ai xác nhận lại máy nào trước 07/12**
  (máy của Owner/Phú dùng khi demo Tool thật). **Khuyến nghị:** phát hành ngay sau deploy, Owner xác nhận lại máy demo cùng buổi; ghi vào runbook deploy.
- **F-10** Thông số T-1/T-2: giờ tự gửi 17:00, gửi bù tối đa 14 ngày. **Khuyến nghị:** giữ (khớp BE đã nhận 14 ngày).

---

### Luồng 5 — Usage theo tài khoản AI (COMPANY / OTHER)

**(a) Hôm nay:** **chưa có.** Collector chỉ gửi theo máy; Tool lưu cục bộ email Codex, không lưu mã workspace thô (`Tool-SEP/ai_collector/codex_account_snapshots.py` hàm `snapshot_from_session`:
đọc `chatgptAccountId` nhưng chỉ lưu `workspace_known` và `key` băm). Không có route/bảng tài khoản (`git grep ai-account-usage origin/dev` = 0).

**(b) Gói định làm** (SPEC 2.0 §6, Q-5 = A, Q-8 = A)

- Workspace trong danh mục ghi **mã tenant ở hãng** (ChatGPT: workspace ID; Claude: organization ID).
- Tool phân loại tài khoản: thuộc workspace công ty ⟹ **COMPANY** (gửi email + số dùng theo ngày); ngoài ⟹ **OTHER** (chỉ "có dùng", **không** danh tính, gộp một mục).
- BE không tin mù: COMPANY mà mã tenant lạ ⟹ từ chối, **không lưu email**. Chỉ là bằng chứng dương.
- Ngày theo **máy** của công cụ đã có kênh tài khoản không còn gán cho người giữ máy (để tài khoản cá nhân trên máy công ty không "cứu" ghế).
- IT và chính người giữ máy xem tab "Theo tài khoản"; trưởng phòng, Finance không xem (QĐ-101i).

**(c) Ví dụ:** SV-LT-001 (ENG1) Codex đăng nhập workspace ChatGPT công ty ⟹ COMPANY `eng1@…`; SV-LT-002 (ENG2) Codex bằng Plus cá nhân ⟹ OTHER, không email;
ENG2 Claude Code bằng tài khoản Claude Team công ty ⟹ COMPANY (sau khi có Claude Team, luồng 11).

**(d) Điểm cần chốt**

- **F-11** Hệ quả của "ngày theo máy không gán người giữ khi đã có kênh tài khoản": từ ngày đầu tài khoản xuất hiện, **chỉ** tài khoản COMPANY khớp email mới cứu ghế. Người dùng
  tài khoản công ty nhưng email Tool đọc được khác email trong hồ sơ (bí danh) ⟹ mất bằng chứng. **Khuyến nghị A:** chấp nhận (chỉ khớp chính xác, như SPEC 2.0); ghi giới hạn.
- **F-12** Email tài khoản AI là **loại dữ liệu cá nhân mới** (rủi ro R1 của SPEC 2.0). **Khuyến nghị:** Owner duyệt câu thông báo minh bạch §8.4 SPEC 2.0 trước khi Tool code.

---

### Luồng 6 — #6 SBF-08 "Cấp lại / Thu hồi lại" (nguồn `RE_EXECUTION`)

**(a) Hôm nay hệ thống làm gì**

| #   | Ai · hành động             | Kết quả                                                                                                             | Căn cứ                                                                                                                     |
| --- | -------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 1   | IT mở hồ sơ tài khoản lệch | Chỉ chọn được **2 quyết định**: _báo nhầm_ hoặc _ngoài quy trình_ (+ cờ tài sản công ty); lý do bắt buộc, không tệp | `vendor-account-review.dto.ts:11-12,23-38`; `vendor-account-decision.service.ts:13-18`                                     |
| 2   | Nguồn `RE_EXECUTION`       | Có sẵn trong danh sách nguồn **thu hồi** nhưng **không ai gọi**                                                     | `prisma/models/licensing.prisma:230-249`; `licensing/public/licensing.types.ts:285-300`                                    |
| 3   | Cổng mở thu hồi chung      | Chỉ mở được trên quyền **đang mở** (chưa kết thúc); quyền đã thu hồi xong là "hết ghế"                              | `licensing/provisioning/revocation.policy.ts:47,71`; `licensing/public/licensing.api.ts:57-71`                             |
| 4   | Tác vụ cấp                 | Mỗi quyền chỉ một tác vụ cấp **đang mở**; tác vụ cấp gắn Request (không có cột "nguồn" cho tác vụ cấp)              | migration `20261029100400_provisioning_open_grant_task/migration.sql:9-11`; `licensing.prisma` cột `requestId` (dòng ~159) |

**Luật (Docs):** SBF-08 bước 6–7 — tài khoản ở hãng **khác quyết định đã có**: quyết định cấp chưa xong/tài khoản bị mất ⟹ **cấp lại** qua tác vụ cấp thường (SBF-17);
tài khoản **còn sau quyết định thu hồi** ⟹ **thu hồi lại** qua SBF-18 với lý do "thực thi lại sau sai lệch", không bàn giao dữ liệu (`SBF-08…md` dòng 39-40; `QĐ-98g`; `QĐ-110g`);
tác vụ đóng thất bại ⟹ hồ sơ vẫn mở (`US-07-07` AC-9).

**(b) Gói định làm** (Owner 04/12: **làm trước demo**, ~5 giờ ước): thêm quyết định _Cấp lại_ / _Thu hồi lại_ ⟹ mở tác vụ SBF-17/SBF-18 nguồn `RE_EXECUTION`; tệp bằng chứng bắt buộc ở **lúc IT hoàn tất tác vụ** (luật #157 đã áp cho tác vụ), quyết định chỉ cần lý do (D-4).

**(c) Ví dụ demo (cần thêm dữ liệu):** một người có ghế ChatGPT Team **đã thu hồi xong** ~30 ngày trước nhưng vẫn có trong Members/Leaderboard ⟹ hồ sơ `NO_ASSIGNMENT` ⟹ IT chọn _Thu hồi lại_.
Hiện seed **chưa có** người như vậy (ENG4/ENG6 là Plus K1, không thuộc workspace).

**(d) Điểm cần chốt**

- **F-13 (quan trọng — ước lượng 5 giờ có thể thiếu)** "Thu hồi lại" rơi đúng vào ca **quyền đã kết thúc**, mà cổng mở thu hồi hôm nay **từ chối** quyền đã kết thúc (`revocation.policy.ts:47`).
  **A:** tác vụ thu hồi kiểu mới trên quyền đã kết thúc (không trả ghế lần hai, chỉ ghi IT đã gỡ ở hãng + tệp) — đúng hình SBF-08/QĐ-98g, nhưng sửa lõi `licensing` sát demo (+3–4 giờ, rủi ro).
  **B (khuyến nghị cho demo):** quyết định _Đã thu hồi lại ở hãng_ ghi ngay trên hồ sơ, **bắt tệp bằng chứng** (việc ngoài hệ thống), đóng hồ sơ; không tạo tác vụ SBF-18 — gọn, an toàn, nhưng **lệch QĐ-98g** (cần Owner chấp nhận và ghi QĐ). **C:** để sau demo.
- **F-14 (reachability)** "**Cấp lại**" hiện **không có ca nào dẫn tới**: 4 nguồn hồ sơ hôm nay đều là "có ở hãng mà không có quyền"/hóa đơn/công cụ lạ; không nguồn nào nói "có quyền mà hãng không có tài khoản".
  Chỉ `ACCOUNT_COUNT` (luồng 2, số ở hãng **ít hơn** số quyền) gợi ý được, nhưng không nói của ai. **A (khuyến nghị):** chỉ làm _Thu hồi lại_ trước demo; _Cấp lại_ để sau, ghi nhãn "chưa có ca dẫn tới".
  **B:** _Cấp lại_ từ hồ sơ `ACCOUNT_COUNT`, IT chọn quyền của dòng ⟹ tác vụ cấp mới cho quyền đã cấp xong — phải kiểm tác động sổ ghế khi hoàn tất tác vụ cấp lần hai (**chưa xác minh**).
- **F-15** Hệ thống có kiểm "đã có quyết định trước" không? **Khuyến nghị:** có — _Thu hồi lại_ chỉ cho khi người đó từng có quyền của ứng dụng kết thúc bằng thu hồi đã hoàn tất; ngược lại từ chối với mã mới (vd `VENDOR_ACCOUNT_REVIEW.NO_DECISION_TO_REDO`).

---

### Luồng 7 — #10 Tạm dừng khuyến nghị khi nghỉ dài + quay lại (KPI-5, bẫy TC-2)

**(a) Hôm nay hệ thống làm gì**

| #   | Sự kiện                                                   | Kết quả                                                                                                                                                                                                | Căn cứ                                                                                                                                                                  |
| --- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Super Admin ghi người X nghỉ dài; luật tuần chạy          | Ghế của X bị cổng 3 ⟹ `EXCLUDED`, **không sinh khuyến nghị mới** (đúng US-03-03 AC-1)                                                                                                                  | `usage-gates.policy.ts:69-70`; `usage-rules-seat.service.ts:91-104`                                                                                                     |
| 2   | X đã có khuyến nghị G3/G4 **chưa quyết** từ trước         | Bị **đóng** lý do `OUT_OF_SCOPE` ("trưởng phòng không quyết ghế như vậy; lượt sau xét lại khi về") — **trái** US-03-03 AC-2 ("tạm dừng, không đóng")                                                   | `usage-rules-seat.service.ts:180-197`                                                                                                                                   |
| 3   | X quay lại                                                | Ngày nghỉ được trừ khỏi số ngày không dùng (đã có); khuyến nghị cũ đã đóng ⟹ lượt sau tạo khuyến nghị **mới** nếu vẫn không dùng                                                                       | `usage-rules-seat.service.ts:220-226` (`leaves`)                                                                                                                        |
| 4   | Cơ chế **tạm dừng** đã có — nhưng chỉ cho **điều chuyển** | Trạng thái `PAUSED` + cột `pause_transfer_id`; job hằng ngày tạm dừng/tiếp tục; trưởng phòng quyết khuyến nghị đang dừng ⟹ 409 `GHOST_SEAT.PAUSED`. DB bắt **mọi** lần tạm dừng phải có mã điều chuyển | `ghost-seat-state.policy.ts:8-16`; `decision/decision-transfer.service.ts:41-63,103-140`; migration `20261109200400_optimization_ghost_seat_decisions/migration.sql:17` |

**(b) Gói định làm** (Owner 04/12: **làm trước demo**): khuyến nghị chưa quyết của người nghỉ dài ⟹ **tạm dừng** (không đóng); khi quay lại ⟹ **tự mở lại**.
Cần: thêm "lý do tạm dừng = nghỉ dài" (migration nới CHECK), job tạm dừng/tiếp tục theo mẫu điều chuyển.

**(c) Ví dụ demo**

- **ENG5 · Jira G3 "cần xử lý"** đang chờ ENGH quyết; thông báo nghỉ dài N01 của ENG5 **chưa xác minh** (Q-T2 A, `fixture/shared-demo-v5/notices.ts:11-14`) ⟹ luật vẫn xét (đúng).
  Nếu trong demo Super Admin **xác minh N01** ⟹ sau #10 khuyến nghị Jira của ENG5 chuyển **tạm dừng** (hôm nay: bị đóng `OUT_OF_SCOPE`).
- **Bẫy TC-2 số 2** (người **đã ghi** nghỉ dài, ghế ≥ 90 ngày không dùng): vẫn **0 khuyến nghị**, vì seed ghi sự kiện nhân sự **trước** lượt luật đầu
  (`seed-steps.ts:138` `PERSONNEL_STEPS` trước `:144` `USAGE_STEPS`) ⟹ cổng 3 chặn từ đầu, không có khuyến nghị nào để tạm dừng. "Tạm dừng" chỉ xảy ra với khuyến nghị **có trước** kỳ nghỉ.
- **KPI-5:** mẫu số = khuyến nghị **sinh ra** trong kỳ (theo ngày tạo, mọi trạng thái), trừ lý do "để tự hết hạn" và "bị thay thế"; tử số = giữ lại / miễn trừ / bị dữ liệu phủ định
  (`ghost-seat-state.policy.ts:87-109`; BRD dòng 108). Hôm nay khuyến nghị đóng `OUT_OF_SCOPE` **vẫn ở mẫu số**, không ở tử số. Sau #10: khuyến nghị tạm dừng **vẫn ở mẫu số** (đã sinh ra) ⟹ **mẫu số không đổi**.
  Khác biệt duy nhất: nếu sau khi quay lại người đó dùng ⟹ khuyến nghị bị phủ định ⟹ **vào tử số** (hôm nay không bao giờ, vì đã đóng). Nghỉ dài chuyển nghỉ việc ⟹ G2 thay thế ⟹ ra khỏi cả hai (BRD dòng 108).

**(d) Điểm cần chốt**

- **F-16 (quan trọng)** Tạm dừng **khi nào**? US-03-03 AC-2 nói "khi chuyển nghỉ dài". **A (khuyến nghị):** job hằng ngày + kiểm ngay trước khi trưởng phòng quyết (đúng mẫu điều chuyển, `decision-transfer.service.ts:41-81`) — trễ tối đa một ngày, không thêm listener nhân sự.
  **B:** tạm dừng ngay trong giao dịch ghi nghỉ dài (listener từ `personnel`) — tức thì nhưng thêm điểm nối module.
- **F-17** Mở lại **về đâu**? **A (khuyến nghị):** như điều chuyển — vào lại hàng đợi trưởng phòng với **hạn mới** tính từ ngày mở lại; mức "theo dõi" về mở. **B:** về đúng trạng thái và hạn cũ.
- **F-18** Người **đang bàn giao nghỉ việc** (không qua nghỉ dài): **khuyến nghị giữ** đóng `OUT_OF_SCOPE` như hôm nay (G2 sẽ xử lý); chỉ đổi cho nghỉ dài. Ca nghỉ dài → nghỉ việc: giữ tạm dừng tới khi G2 thay thế (US-03-03 AC-6).
- **F-19** KPI-5: chấp nhận thay đổi nhỏ ở tử số nêu trên? **Khuyến nghị:** chấp nhận (đúng định nghĩa BRD "bị dữ liệu mới phủ định").
- **F-20** Demo #10 bằng cách nào? **A (khuyến nghị):** xác minh N01 của ENG5 **trực tiếp trong demo** rồi chạy job ⟹ Jira G3 tạm dừng (lời kể Q-T2 thêm vế "ghi xong ⟹ tạm dừng"). **B:** seed thêm một người riêng (khuyến nghị có trước, nghỉ dài sau) — cần thêm bước seed sau lượt luật.

---

### Luồng 8 — #11a Checklist khởi tạo bước 5 (usage)

**(a) Hôm nay:** bước 5 "USAGE" **luôn** `NOT_AVAILABLE` lý do `NOT_BUILT_YET` (`onboarding/onboarding.service.ts:47-52,201`).
**Luật:** SBF-01 bước 8 — usage là **tùy chọn**, không có thì hệ thống chạy với G1/G2 (`SBF-01…md` dòng 43, 51); US-02-04 chỉ ghi "(5) usage nếu có", AC-1 "bước 5 chưa làm" — **không** định nghĩa "xong".

**(b) Gói định làm** (Owner: làm trước demo, ~1,5 giờ): bước 5 đọc trạng thái usage thật.

**(c) Ví dụ:** dữ liệu v5 có 7 nguồn file đã nhập + 2 máy collector ⟹ bước 5 "xong"; tổ chức mới chưa nhập gì ⟹ "chưa làm" nhưng **không chặn** bước nào.

**(d) Điểm cần chốt**

- **F-21 (kiến trúc — chặn code)** `onboarding` và `usage` **cùng tầng** (`scripts/arch/tiers.cjs:9`), danh sách ngoại lệ cùng tầng không có cặp này (`tiers.cjs:17-22`);
  `onboarding` hôm nay chỉ dùng module tầng thấp hơn. Extension point cũng không giúp (chiều ngược lại cũng cùng tầng). **A (khuyến nghị):** thêm `onboarding: ['usage']` vào `SAME_TIER` (một dòng, đổi luật kiến trúc ⟹ cần Owner duyệt). **B:** bỏ #11a khỏi gói.
- **F-22** Thế nào là "xong"? **A (khuyến nghị, gọn):** `DONE` khi có ≥ 1 lần nhập usage đã xác nhận **hoặc** ≥ 1 ngày collector đã nhận; không thì `INCOMPLETE` lý do "chưa có usage", không chặn bước khác, không thêm trường chỉ để xem. **B:** chỉ tính nhập file.

---

### Luồng 9 — #7 (phần MF-5): hạn thu hồi thường 5 ngày LV + nhắc quá hạn cho tác vụ thu hồi nguồn MF-5

**(a) Hôm nay hệ thống làm gì**

| #   | Sự kiện                            | Kết quả                                                                                                                                  | Căn cứ                                                                                                                                          |
| --- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Trưởng phòng quyết _Thu hồi_ G3/G4 | Mở tác vụ thu hồi nguồn `GHOST_SEAT` với **"không trước ngày"** = hết ân hạn 7 ngày lịch (người giữ được báo); **không có hạn hoàn tất** | `optimization/decision/decision-reclaim.service.ts:73-85`; `parameter-definitions.policy.ts:376-386`                                            |
| 2   | Tác vụ có cột "hạn" (`dueOn`)      | Hiện ở màn tác vụ, nhưng MF-5 không đặt                                                                                                  | `licensing.prisma` cột `dueOn`; `provisioning-task-view.service.ts:85,443`; `licensing.types.ts:373-378`                                        |
| 3   | Nhắc quá hạn                       | Chỉ có cho **nghỉ việc** (hạn 1 ngày LV, job mỗi giờ, một lần/ca/ngày, báo IT phụ trách + Super Admin); cố ý **không** áp nguồn khác     | `personnel/departure-deadline/revocation-overdue.service.ts:28-37`; `revocation-overdue.job.ts:9-13`; `parameter-definitions.policy.ts:165-175` |
| 4   | Tham số "hạn thu hồi thường"       | **Không có**                                                                                                                             | `parameter-definitions.policy.ts` (chỉ `DEPARTURE_REVOCATION_WORKING_DAYS`, `GHOST_SEAT_REVOCATION_GRACE_DAYS`)                                 |

**Luật:** `QĐ-116q` — tham số hạn thu hồi thường **5 ngày LV từ lúc mở tác vụ**, cho hết hạn, hoàn trả, hết ân hạn điều chuyển và **MF-5**; quá hạn **chỉ nhắc IT Admin phụ trách**.

**(b) Gói định làm** (Owner: phần MF-5 trước demo): tham số mới (mặc định 5 LV), đặt hạn cho tác vụ thu hồi nguồn `GHOST_SEAT`, job nhắc quá hạn (mẫu: job nghỉ việc; job "việc kho quá hạn" của budget-lite đã có loại thông báo `STOCK_IDLE_TASK_OVERDUE`, `notifications.types.ts:153`).

**(c) Ví dụ demo:** FINH · Figma G4 đã quyết thu hồi hôm nay (README v5 §8 dòng 178), ân hạn 7 ngày ⟹ tác vụ có hạn. Seed **không** có tác vụ quá hạn (quyết hôm nay) ⟹ demo chỉ thấy **ngày hạn**; nhắc quá hạn kiểm bằng test.

**(d) Điểm cần chốt**

- **F-23 (quan trọng — luật mơ hồ)** Đếm 5 ngày LV **từ lúc mở tác vụ** (chữ QĐ-116q) thì với MF-5, 7 ngày lịch ân hạn (IT **chưa được làm**) ≈ 5 ngày LV ⟹ hạn rơi đúng/ngay sau ngày IT bắt đầu được làm.
  **A (khuyến nghị):** với tác vụ có "không trước ngày", đếm 5 ngày LV **từ ngày IT được làm** (hết ân hạn). **B:** đúng chữ QĐ — từ lúc mở (IT gần như không có thời gian).
- **F-24** Phạm vi: **khuyến nghị** chỉ nguồn `GHOST_SEAT` (G3/G4 trưởng phòng quyết). G2 của nghỉ việc/nghỉ đột ngột là MF-2 (giữ 1 ngày LV, job cũ). Hết hạn/hoàn trả/điều chuyển để phần còn lại của #7 (sau demo).
- **F-25** Nhắc ai, bao lâu một lần? QĐ: "chỉ IT Admin phụ trách". **Khuyến nghị:** người đã nhận tác vụ nếu có, không thì IT phụ trách phòng của tác vụ, không có thì mọi IT Admin; **một lần mỗi tác vụ mỗi ngày LV** (như nghỉ việc); không báo Super Admin.

---

### Luồng 10 — 3 bẫy TC-2 (Q-B13 = A, bắt buộc trước demo)

**(a) Hôm nay:** BRD TC-2 = "số báo động giả trên các hồ sơ đặt bẫy = 0"; 5 loại bẫy: nhân viên mới vào, đang nghỉ dài, cờ tài khoản máy, định danh chưa khớp, quyền ngoài cửa sổ dữ liệu (BRD dòng 128-132).
Seed v5 có: ghế mới (FIN1·Figma 5 ngày, ENG3·M365 hôm nay), định danh chưa khớp (CEO·Figma) — README v5 §8 dòng 170-180. **Chưa có** 3 bẫy còn lại (`git grep machine-account src/cli/seed` = 0).
Hạ tầng luật đã có: cổng 2 tài khoản máy, cổng 3 nghỉ dài, cổng 5 độ phủ (`usage-gates.policy.ts:64-82,135-143`); route bật cờ tài khoản máy (`licensing/machine-account/machine-account.controller.ts:34-35`).

**(b) Gói định làm** (chỉ seed): (1) ghế bật cờ _tài khoản máy_ không dùng ≥ 90 ngày; (2) người **đã ghi** nghỉ dài có ghế ≥ 90 ngày không dùng; (3) ghế cấp **sau** khi cửa sổ dữ liệu bắt đầu, đủ 14 ngày ân hạn, độ phủ < 60 ngày. Mỗi bẫy **0 khuyến nghị**, ghế ra `EXCLUDED` / `EXCLUDED` / `INSUFFICIENT_EVIDENCE` (độ phủ).

**(c) Ví dụ đề xuất** (chờ F-26): (1) ITA2 · Jira mới (nền, Jira "last seen" 100 ngày) + cờ tài khoản máy; (2) một người ngoài ENG có ghế M365 dòng cuối 100 ngày + sự kiện nghỉ dài ghi trong seed;
(3) ghế Figma cấp D0−40 (cửa sổ Figma 120 ngày) ⟹ độ phủ 40 < 60. ENG5 giữ nguyên lời kể Q-T2.

**(d) Điểm cần chốt**

- **F-26** Cờ tài khoản máy **chỉ bật được cho ghế của IT Admin đang làm** (lỗi `LICENSE_ASSIGNMENT.MACHINE_ACCOUNT_HOLDER_NOT_IT_ADMIN`, `machine-account.controller.ts:67`) ⟹ bẫy (1) phải là ghế của ITA1/ITA2.
  **Khuyến nghị:** Owner duyệt danh sách người ở (c) hoặc giao lane seed chọn theo ràng buộc (không đụng ca G đang có, không ở ENG).

---

### Luồng 11 — Claude Team 2 ghế ENG2 / ENG1: ENG1 có ra G4 theo luật hiện hành không?

**(a) Hôm nay:** danh mục v5 **không có** ứng dụng Claude; seed tự thêm `CLAUDE_CODE` vào allowlist **nếu** có ứng dụng `claude` (`steps/devices.steps.ts:80-89`).

**(b) Owner chọn** (04/12 Q-3/Q-3b): thêm Claude Team (K2), 2 ghế: ENG2 (dùng đều, kỳ vọng `ACTIVE` từ collector) + ENG1 (có ghế, không dùng, kỳ vọng G4); không ghế dư; cân ngân sách ENG.

**(c) Kết quả theo code hiện hành (không đổi luật):**

| Ca                                                          | ENG2 (dùng đều qua collector)                           | ENG1 (có ghế, không dùng)                        | Căn cứ                                                                   |
| ----------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------ |
| Ghế cấp lúc mua (~D0−10, theo dòng thời gian Q-3a)          | `EXCLUDED` — ghế mới (ân hạn 14 ngày)                   | `EXCLUDED` — ghế mới                             | `usage-gates.policy.ts:71-74`; `parameter-definitions.policy.ts:352-362` |
| Sau 14 ngày, Claude **chỉ có collector**                    | `INSUFFICIENT_EVIDENCE` ("only the collector is fresh") | `INSUFFICIENT_EVIDENCE`                          | `usage-gates.policy.ts:97-113`; `usage-evidence.policy.ts:22-35`         |
| Có thêm nguồn file hãng P&N cho Claude **và** ghế ≥ 74 ngày | `ACTIVE`                                                | G4 khi ≥ 60 ngày không dùng **và** phủ ≥ 60 ngày | `usage-rules-seat.service.ts:126-161`                                    |

⟹ **Kỳ vọng của Owner không khớp code:** collector **không** làm ENG2 thành `ACTIVE` và **không** làm ENG1 thành G4 (collector chỉ là bằng chứng dương — `FR-4.14a`, `DA6-14`);
thêm nữa, mua Claude ~D0−10 thì cả hai ghế còn trong ân hạn ghế mới. Collector của ENG2 vẫn có ích: nếu sau này có nguồn hãng, ngày Claude của ENG2 "cứu" ghế.

**(d) Điểm cần chốt**

- **F-27 (quan trọng nhất — code khác kỳ vọng)** Chọn một:
  **A (khuyến nghị, 0 đổi luật):** giữ dòng thời gian Q-3a; board hiện cả hai ghế "ghế mới"; lời kể: "collector chỉ chứng minh có dùng, không kết luận bỏ không; Claude Team chưa có file hãng nên chờ" — đúng FR-4.14a.
  **B:** thêm nguồn file hãng cho Claude Team theo research §2.12 (Members CSV + Analytics CSV "tổng theo người trong khoảng ngày" — **cùng dạng Leaderboard ChatGPT**, dùng lại luồng 1) **và** cho ghế Claude cấp từ ~D0−90 ⟹ ENG2 `ACTIVE`, ENG1 G4 — nhưng **phá dòng thời gian Shadow IT** (đã có Claude Team mà Claude Code vẫn ngoài allowlist ⟹ thành "IT quên thêm allowlist", không còn là Shadow IT) và tăng chi phí ENG nhiều kỳ. Header CSV thật của Claude **chưa xác minh** (research U18).
  **C:** coi collector "đã xác nhận, công cụ trong allowlist, 0 phản hồi" là bằng chứng vắng — **đổi luật** FR-4.14a/QĐ-101b, không khuyến nghị.
- **F-28** Ngân sách ENG: thêm 2 ghế Claude (giá chưa chốt). Seed tính lại "base" ngân sách phòng từ ghế để giữ đúng màu đèn (`steps/budget-targets.ts:13-19`), nhưng các ca budget-lite (trần dự phòng 20 %/Request) và budget-review-v2 phụ thuộc số tiền — **chưa xác minh** có giữ nguyên. **Khuyến nghị:** giá Claude Team đặt theo giá công bố; vòng seed thật so trước/sau mục ngân sách README v5; lệch thì chỉnh fixture ngân sách, không chỉnh luật.

---

## 3. Bảng tổng các điểm cần Owner chốt (theo ưu tiên)

Ưu tiên: **P0** = chặn code hoặc làm sai kỳ vọng demo; **P1** = cần trước khi viết SPEC 2.1 phần đó; **P2** = ghi nhận/chấp nhận mặc định được.

| Ưu tiên | Mã   | Luồng | Tóm tắt                                                                                                            | Khuyến nghị                                                                        |
| ------- | ---- | ----- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| P0      | F-27 | 11    | Claude Team: collector không làm ENG2 `ACTIVE`, ENG1 không thành G4; ghế mua D0−10 còn ân hạn                      | A: giữ luật, kể "ghế mới / collector chỉ dương"                                    |
| P0      | F-13 | 6     | "Thu hồi lại" trên quyền đã kết thúc bị cổng thu hồi chặn                                                          | B: quyết định có tệp, không tạo tác vụ SBF-18 (ghi lệch QĐ-98g); hoặc A (+3–4 giờ) |
| P0      | F-14 | 6     | "Cấp lại" không có ca nào dẫn tới                                                                                  | A: chỉ làm Thu hồi lại trước demo                                                  |
| P0      | F-21 | 8     | #11a vướng luật tầng (`onboarding`↔`usage` cùng tầng)                                                              | A: thêm `onboarding: ['usage']` vào `SAME_TIER`                                    |
| P0      | F-7  | 3     | Hồ sơ Shadow IT chỉ sinh nếu gửi lô **trước** khi công bố v2; cần thao tác seed công bố phiên bản kế tiếp lùi ngày | Thứ tự seed v1 → lượt cũ → quyết hồ sơ → v2 → lượt mới; facade `publishAsOf`       |
| P0      | F-23 | 9     | Hạn 5 ngày LV đếm từ lúc mở hay từ hết ân hạn 7 ngày                                                               | A: từ ngày IT được làm                                                             |
| P0      | F-16 | 7     | Tạm dừng khi nào (job ngày / tức thì)                                                                              | A: job ngày + kiểm trước khi quyết (mẫu điều chuyển)                               |
| P1      | F-6  | 3     | Hồ sơ Shadow IT không nêu người/máy                                                                                | A: kể chung "một máy công ty"                                                      |
| P1      | F-8  | 3     | Hồ sơ Claude cũ đóng bằng quyết định nào                                                                           | A: ngoài quy trình, không phải tài sản công ty, đóng "chỉ báo cáo"                 |
| P1      | F-1  | 1     | Người G4/G3 ChatGPT                                                                                                | FIN1 (G4), DES1 (G3)                                                               |
| P1      | F-17 | 7     | Mở lại về đâu                                                                                                      | A: vào hàng đợi, hạn mới                                                           |
| P1      | F-20 | 7     | Cách demo #10                                                                                                      | A: xác minh N01 trực tiếp trong demo                                               |
| P1      | F-22 | 8     | Bước 5 "xong" khi nào                                                                                              | A: ≥ 1 import xác nhận hoặc ≥ 1 ngày collector                                     |
| P1      | F-26 | 10    | Người cho 3 bẫy TC-2 (bẫy máy phải là ghế IT Admin)                                                                | Duyệt đề xuất §2 luồng 10 hoặc giao lane seed                                      |
| P1      | F-9  | 4     | Ai xác nhận lại máy thật sau khi phát hành thông báo có cờ (06/12)                                                 | Owner xác nhận máy demo ngay sau deploy                                            |
| P1      | F-15 | 6     | Kiểm "đã có quyết định trước" khi Thu hồi lại                                                                      | Có, mã lỗi mới                                                                     |
| P1      | F-24 | 9     | Phạm vi hạn/nhắc: chỉ `GHOST_SEAT`                                                                                 | Đồng ý                                                                             |
| P1      | F-25 | 9     | Nhắc ai, tần suất                                                                                                  | Người nhận việc → IT phụ trách → mọi IT; 1 lần/tác vụ/ngày LV                      |
| P1      | F-28 | 11    | Ngân sách ENG khi thêm 2 ghế Claude                                                                                | Đo trước/sau, chỉnh fixture ngân sách                                              |
| P2      | F-2  | 1     | G3 "chưa vào workspace" vs SBF-08 "cấp lại"                                                                        | A: giữ G3, kể rõ                                                                   |
| P2      | F-4  | 2     | Members làm gợi ý ô QĐ-116k vs QĐ-114v                                                                             | A: cho phép, chỉ gợi ý                                                             |
| P2      | F-5  | 2     | `ACCOUNT_COUNT` là đường duy nhất tới "Cấp lại"                                                                    | Theo F-14                                                                          |
| P2      | F-18 | 7     | Bàn giao nghỉ việc vẫn đóng `OUT_OF_SCOPE`                                                                         | Giữ                                                                                |
| P2      | F-19 | 7     | KPI-5: tử số có thể tăng khi khuyến nghị tạm dừng bị phủ định sau khi quay lại                                     | Chấp nhận                                                                          |
| P2      | F-3  | 1     | Leaderboard thật có email lạ chặn G3                                                                               | Ghi runbook                                                                        |
| P2      | F-10 | 4     | 17:00, gửi bù 14 ngày                                                                                              | Giữ                                                                                |
| P2      | F-11 | 5     | Khớp email tài khoản AI chỉ chính xác                                                                              | Chấp nhận, ghi giới hạn                                                            |
| P2      | F-12 | 5     | Câu thông báo minh bạch cho email tài khoản AI                                                                     | Owner duyệt câu trước khi Tool code                                                |

---

## 4. Chỗ SPEC 2.0 đã cũ (sẽ sửa khi viết SPEC 2.1)

| Mục SPEC 2.0                     | Cũ                                            | Nay (đã kiểm)                                                                                                                              |
| -------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| A1, §9 tên migration             | `20261220*`                                   | Migration cuối `dev`: `20261225000400_brv2_version_awaiting_issue_index`; không nhánh remote nào có `2026122[6-9]*` ⟹ gói dùng `20261226*` |
| A12 ChatGPT                      | "Team mua 3, giữ 1; Plus ENG2 R39, ENG4 R25"  | Team: ITA1 + 2 dư, R55 (ENGH) lấy 1 ⟹ dư 1; Plus: R39 là **ENG4**, thêm R51 (ENG6), R54 (ENGH, đang thu hồi `PLAN_SWITCH`)                 |
| §11.2/§11.5 ghế ChatGPT          | ENGH G4, ENG3 G3                              | ENGH nhận Team hôm nay (R55) ⟹ không thể G4; theo Q-2' A người ngoài ENG (F-1)                                                             |
| §11.6 "trước gói"                | G2 ×3                                         | README v5 §8 (đo 01/12): G1 ×10, G2 ×5, G3 ×2, G4 ×3; sau #158/#160 **chưa đo lại** ⟹ SPEC 2.1 đo chênh lệch trên cùng DB tạm (N-2)        |
| Q-3 (ngoài allowlist giữ nguyên) | Không thêm Claude                             | Owner 04/12: thêm Claude Team, kể theo dòng thời gian (luồng 3, 11)                                                                        |
| §17 / N-4 chồng file             | plan-switch, it-evidence, budget-lite đang mở | Đã merge (#157, #152, #158, #160); không còn chồng với nhánh mở đó                                                                         |
| §6.3 tầng `devices`↔`catalog`    | "chưa xác minh"                               | `devices` (tầng 5) được dùng `catalog` (tầng 4) — `tiers.cjs:7-8` (N-7)                                                                    |
| Phạm vi                          | không có #6, #10, #11a, #7-MF5, 3 bẫy TC-2    | Owner 04/12: làm trước demo (luồng 6–10)                                                                                                   |

## 5. Chưa xác minh trong lượt này

- `dependency-cruiser` có cho `src/cli/seed` dùng `usage/public` (đường facade Q-T3 A) hay không — chưa chạy `pnpm arch:check`.
- Tác động lên sổ ghế khi hoàn tất tác vụ **cấp lần hai** cho cùng một quyền (F-14 B).
- Số đo seed sau #158/#160 (README v5 §8 là số 01/12); số ngân sách khi thêm ghế ChatGPT/Claude (F-28).
- Khi G2 sinh cho người đang có khuyến nghị **tạm dừng**, code có "thay thế" (`SUPERSEDED`) khuyến nghị đó không — đã thấy hàm thay thế (`ghost-seat/ghost-seat.service.ts:114-140`) nhưng chưa lần tới nơi gọi.
- Header CSV thật của Claude Team (research U18) và Leaderboard ChatGPT U15 (Tokens gồm Chat hay chỉ Codex).
- Không chạy test, seed hay CI.
