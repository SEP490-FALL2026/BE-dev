# Tool + file xuất vendor → BE: kiểm lại D1–D10 và thiết kế đích (02/12/2026)

> **Skill đã đọc/dùng:** `agent-skills:spec-driven-development` (process: hiện trạng → giả định → thiết kế → tiêu chí, chưa code),
> `superpowers:verification-before-completion` (mọi khẳng định có `file:line` hoặc dữ liệu đã chạy; điều không kiểm được ghi **chưa xác minh**).
> Mapping: bảng skill của `CLAUDE.md` không có hàng "thiết kế đối soát tool/vendor"; gần nhất là _Spec/plan cho wave mới_ ⟹ dùng
> `spec-driven-development`; không dùng `doubt-driven-development` (cần subagent — không được giao).
> **Read-only**: không sửa code/tài liệu nào ngoài file này. Không chép email/tên thật từ CSV; chỉ đếm bằng script.

Revision đã đọc: Tool `Code/Tool-SEP` `7a436aa` (30/11) · BE `Code/w8-audit` `2dea6f6af` (01/12) · FE `Code/FE-web` `3e4b5cb3` (30/11) ·
`Docs/Decisions/project-decisions.md` · BRD 4.19 · `Research-AI/vendors/khao-sat-nha-cung-cap-demo-usage-2026-11-23.md` ·
`Research-AI/usage-tracking/tool-vendor-usage-research-backlog.md` · `Code/audit-tools/Tools/workstreams/vendor-sources/` (tool sinh JSON chuẩn hóa).

**Làm rõ của Owner (02/12, qua coordinator) đã áp vào thiết kế:** chỉ **OpenAI ChatGPT Business/Codex** có dữ liệu thật; mọi vendor khác dùng
**file mẫu dựng theo tài liệu hãng**, mỗi vendor/mỗi gói có thể là CSV, XLSX, API hoặc không có gì ⟹ BE phải **trung lập vendor**: một
_hồ sơ nguồn_ theo vendor/gói (loại, cột/trường, khóa định danh, ý nghĩa một dòng, chiều bằng chứng), và kênh tool phải vào **cùng mô hình bằng chứng**.

---

## 0. Kết luận ngắn

1. **D1 phải đổi**: muốn "làm chuẩn" thì usage **theo tài khoản** từ tool **nên lên BE** — hiện BE gán ngày collector cho **người giữ máy**
   (`usage/usage-evidence/usage-evidence.service.ts:116-178`), nên tài khoản cá nhân/người khác trên máy công ty vẫn "cứu" seat công ty. Thiết kế:
   endpoint mới, bảng mới, chỉ gửi định danh khi tài khoản thuộc **tenant công ty** (workspace/org), vẫn **chỉ bằng chứng dương**. Cần sửa `QĐ-101c`, `FR-4.14a`, `BR-45.10`.
2. **D6 giữ nhưng hệ quả phải nói rõ**: với `POSITIVE_ONLY`, `verdictOfSources` trả `INSUFFICIENT` (`optimization/usage-rules/usage-gates.policy.ts:97-113`)
   ⟹ ChatGPT **không bao giờ** có khuyến nghị `G3`/`G4`. Đường lên `POSITIVE_AND_NEGATIVE` đúng `QĐ-119b`: **ghép Members (roster đầy đủ) + Leaderboard
   cùng ngày xuất**; chặn bởi một điểm **chưa xác minh**: cột `Tokens` có tính cả Chat hay chỉ Codex.
3. **Câu "6 dòng vs 5 thành viên" không chứng minh Leaderboard bỏ người 0 token**: đếm thật ⟹ 5/5 thành viên đều có `Tokens > 0`; dòng thứ 6 là người
   **không còn trong Members** (23.982 token, 0 dòng code). Leaderboard **có người đã rời** ⟹ nó **không phải roster**. Việc người 0 token có dòng hay không: **chưa xác minh**.
4. **QĐ-116k chưa có trong BE** (không có cột trên `SubscriptionLine` — `prisma/models/catalog.prisma:675-705`; enum `VendorAccountDiscrepancySource`
   không có giá trị đếm — `prisma/models/usage.prisma:415-420`) ⟹ D8 giữ (phải làm ô nhập tay), thêm **gợi ý từ lần import roster đã xác nhận**.
5. Xác nhận theo **từng lượt** của desktop (`ai_collector/desktop_requests.py:1`, `WINDOWS-APP-VI.md:3,62-76`) **không do BRD bắt buộc** — BRD chỉ bắt xác nhận
   chủ động **theo phiên bản thông báo** (`FR-4.18`, `INV-17`, `QĐ-62q`). Nó làm upload nền của `QĐ-101a` không chạy được ⟹ đề xuất đổi ở Tool.
6. Cửa sổ tool 7 ngày (`ai_collector/be_batch.py:11,23-30`) neo vào **hôm nay**, không neo vào lần gửi cuối ⟹ máy bỏ lỡ > 7 ngày **mất ngày** vĩnh viễn;
   BE nhận ≤ 14 ngày (`usage/ai-usage/ai-usage.dto.ts:37`) và lỗi thời collector 14 ngày (`usage-evidence/usage-evidence.policy.ts:8`) ⟹ nâng tool lên 14.

---

## 1. Bảng D1–D10 đã kiểm

Chi phí là **ước lượng** người-ngày (BE · FE · Tool · Docs), chưa gồm CI đầy đủ.

| #       | Khuyến nghị cũ                                                  | Kết luận                             | Khuyến nghị đã kiểm                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Lý do / bằng chứng                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Chi phí                               |
| ------- | --------------------------------------------------------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| **D1**  | Chưa gửi usage theo tài khoản lên BE                            | **Đổi**                              | Gửi **usage theo tài khoản** qua endpoint mới `POST /ai-account-usage-batches`, bảng `collector_account_days`; định danh (email chuẩn hóa + user ID của hãng) **chỉ** khi tài khoản thuộc tenant công ty; ngoài tenant chỉ gửi cờ ngày _dùng bằng tài khoản ngoài công ty_, không định danh. Gắn người qua `judgeIdentity`/`usage_identity_mappings` sẵn có, gắn seat qua `Workspace.vendorTenantRef` → `SubscriptionLine` → `LicenseAssignment.normalizedAccountIdentifier`. **Chỉ bằng chứng dương** (14 ngày lỗi thời). Pha: Codex → Claude → agy | (1) BE gán theo người giữ máy: `usage-evidence.service.ts:116-178`, `usage-evidence.repo.ts:177-208` (đọc ở bản trước). (2) Tool đã có danh tính đủ mạnh: Codex `account/read` trước/sau `account/usage/read`, có `email`, `userId`, `workspaceRouting.chatgptAccountId`, bucket theo ngày của **hãng** (`codex_account_snapshots.py:50-82`); Claude theo account UUID + org mỗi sự kiện OTel (`AI-Collector-1.5.2-Cach-thu-thap-usage.md` §4.2); agy email trước/sau invocation (`agy_invocation.py:160-166`, bản trước). (3) Chặn bởi `QĐ-101c` (_"Tài khoản đã chuẩn hóa … không gửi ở giai đoạn 1 (chờ OQ-27)"_), `FR-4.14a` (_"cách dùng định danh đó cho G3/G4 cần quyết định riêng"_) — đó chính là quyết định cần ghi | BE 5–7 · FE 1.5–2 · Tool 2–3 · Docs 1 |
| **D2**  | OTel chỉ cục bộ                                                 | **Giữ, ghi rõ**                      | OTel **loopback** là **đầu vào cục bộ** của collector cho Claude (danh tính theo từng request); BE **không** nhận OTLP; BE chỉ nhận tổng hợp theo `BR-45.10`. Ghi QĐ làm rõ `QĐ-74b`/`QĐ-31b`, sửa câu BRD dòng 170                                                                                                                                                                                                                                                                                                                                  | `QĐ-74b` loại _OpenTelemetry của client AI_ như **nguồn BE** (`FR-4.20` cũ: _"Hệ thống nhận metric/log OTLP"_ — backlog §2.4 dòng 69). Không có đường nào khác gán chắc request Claude cho tài khoản (JSONL không có danh tính — tài liệu tool §4.2). Nếu không làm rõ, D1 cho Claude trái chữ `QĐ-74b`                                                                                                                                                                                                                                                                                                                                                                                                                       | Docs 0.5                              |
| **D3**  | Cho gửi hằng ngày                                               | **Giữ + mở rộng**                    | Sửa `QĐ-101a`: _gửi ít nhất mỗi tuần, cho phép hằng ngày_; **thêm**: bỏ xác nhận theo lượt (xem §4.1), cửa sổ dựng lô 14 ngày (§4.2)                                                                                                                                                                                                                                                                                                                                                                                                                 | BE upsert theo (registration, tool, ngày), bản `generatedAt` mới thắng (`usage.prisma:90-110`); không thấy throttle riêng cho `POST /ai-usage-batches` (chỉ thấy `@Throttle` ở enrollment — `device-enrollment.controller.ts:27`) — giới hạn tần suất credential: **chưa xác minh**                                                                                                                                                                                                                                                                                                                                                                                                                                           | Docs 0.5 · Tool 1–2                   |
| **D4**  | Để agy ngoài                                                    | **Đổi lý do, giữ kết quả cho demo**  | `QĐ-101d` **cho** agy ở giai đoạn 1 với nhãn _thử nghiệm_, BE đã có `AI_TOOL_EXPERIMENTAL` (`allowlist.policy.ts:7-8`) ⟹ không cần QĐ chặn. Không đưa agy vào allowlist demo **vì chưa có ứng dụng/gói trong danh mục để gắn seat** (agy dùng tài khoản Google — gói nào: **chưa xác minh**). Sửa tài liệu Tool cho khớp code (bản trước §A4)                                                                                                                                                                                                        | `be_batch.py:10,16-20` gửi `ANTIGRAVITY_CLI` khi allowlist có; allowlist unique `(versionId, applicationId)` (`usage.prisma:85-86`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Docs Tool 0.2                         |
| **D5**  | Leaderboard: `Tokens > 0` ⟹ một ngày `VALUE` ở ngày cuối cửa sổ | **Đổi cách làm, giữ ý nghĩa**        | Thêm kiểu dòng **`ACTIVE_IN_WINDOW`** chính thức (cột số + ngưỡng `> 0`), lưu **cả cửa sổ** trên ngày hoạt động; khi tính `G4` coi ngày hoạt động cuối = `window.to` (thận trọng, nghiêng về giữ seat) và hiện _"có dùng trong [from, to]"_ thay vì một ngày giả. Khuyến nghị IT xuất **mỗi tuần** (sai số ≤ 6 ngày)                                                                                                                                                                                                                                 | Hack "ngày cuối" ghi một ngày `VALUE` giả vào `usage_activity_days` (`usage.prisma:332-352`, `basis` chỉ `ACTIVE_DATE`/`LAST_ACTIVITY` — `:219-222`), làm `QĐ-101i`/`QĐ-77e` hiện _ngày hoạt động cuối_ sai cho trưởng phòng. Parser hiện đặt dòng chỉ-xuất-hiện ở `window.to` với `AUTH_ONLY` (`parse/vendor-import-parse.policy.ts:200-211`) — cùng mốc, nhưng là _xuất hiện_, không phải _dùng_                                                                                                                                                                                                                                                                                                                            | BE 1.5–2 · FE 0.5                     |
| **D6**  | Giữ `POSITIVE_ONLY`                                             | **Giữ mặc định; thêm đường lên P&N** | Mặc định `POSITIVE_ONLY` (ChatGPT chỉ `G1`/`G2` + bằng chứng dương). Thêm **ghép roster**: import hoạt động được khai `POSITIVE_AND_NEGATIVE` chỉ khi gắn với **một import roster đã xác nhận cùng ngày xuất** của cùng workspace (đúng 3 điều kiện `QĐ-119b`). Bật cho ChatGPT **sau** khi kiểm được `Tokens` gồm cả Chat                                                                                                                                                                                                                           | `canConcludeAbsence` đòi `POSITIVE_AND_NEGATIVE` + (`capLastActivity` ∨ `capEventDetail`) (`usage-evidence.policy.ts:26-35`) ⟹ `ACTIVE_IN_WINDOW` cần được tính là năng lực tương đương. Dữ liệu: Leaderboard có người đã rời ⟹ không phải roster (§3). Nếu `Tokens` chỉ là Codex, người chỉ dùng Chat sẽ bị coi _không dùng_ ⟹ đề xuất thu hồi nhầm                                                                                                                                                                                                                                                                                                                                                                          | BE 2–3 · FE 1                         |
| **D7**  | Ghép theo EMAIL                                                 | **Giữ + thêm khóa phụ**              | `identifierType = EMAIL`; thêm **định danh phụ** `ACCOUNT_ID` (`User ID` `user-…`) trong hồ sơ nguồn, mapping ghi cả hai ⟹ hãng đổi email không mất mapping; khớp chéo với `userId` của Codex nếu cùng giá trị (**chưa xác minh**)                                                                                                                                                                                                                                                                                                                   | Match chỉ chính xác với `workEmail`/`accountIdentifier`; luật bí danh bỏ domain công cộng (`match/vendor-import-match.policy.ts:33-67,73-107`); 6/6 email là gmail.com (đếm bằng script)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | BE 1 · FE 0.3                         |
| **D8**  | Ô nhập tay QĐ-116k                                              | **Giữ + gợi ý**                      | Làm ô **"số tài khoản đang hoạt động ở hãng"** theo `QĐ-116k` (BE **chưa có**); thêm **gợi ý** từ import roster `MEMBER_LIST` đã xác nhận gần nhất của cùng workspace (IT bấm _dùng số này_, vẫn là IT ghi). Ghi QĐ làm rõ: Members nhập như **nguồn usage** `MEMBER_LIST` không phải "import danh sách tài khoản" bị `QĐ-114v` cấm                                                                                                                                                                                                                  | `QĐ-114v` cấm _luồng import danh sách tài khoản_ của `SBF-08`; nhưng `FR-6.3(a)` ghi _"… IT nhập … **hoặc nguồn usage**, so với quyền đã ghi"_ và `FR-4.4` có năng lực _danh sách thành viên_. Members = 5 dòng = 5 seat đã gán (khớp console 5/5) ⟹ đủ cho con số; Pending invites không có trong CSV (tab riêng)                                                                                                                                                                                                                                                                                                                                                                                                            | BE 1.5–2 · FE 1 · Docs 0.3            |
| **D9**  | Owner workspace tính một seat                                   | **Giữ (đã có bằng chứng)**           | Owner chiếm seat Standard: Members 1 `account-owner` + 4 `standard-user`, cả 5 `seat_type=default`, console 5 assigned/0 available. Trong BE: Assignment của nhân viên là `Workspace.primaryOwnerEmployeeId`; nếu tài khoản owner chỉ để quản trị, không ai dùng ⟹ cờ `isMachineAccount` (`QĐ-110m`) để rule loại; gắn hết danh tính trước khi chạy rule (`QĐ-119d`)                                                                                                                                                                                 | `Workspace.ownerAccountEmail`, `emergencyOccupiesSeat` (`catalog.prisma` model `Workspace`); `isMachineAccount` (`licensing.prisma` `LicenseAssignment` dòng 33-36 của model)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 0 (seed/vận hành)                     |
| **D10** | `CODEX` → ứng dụng ChatGPT Business                             | **Giữ + chặt hơn**                   | Giữ một mục allowlist `CODEX` → ứng dụng ChatGPT Business. Bổ sung `Workspace.vendorTenantRef` (= workspace ID của ChatGPT) để bằng chứng tài khoản gắn đúng **workspace → dòng thuê bao → gói**; tài khoản Codex Plus/cá nhân/API key không còn "cứu" seat Business sau D1                                                                                                                                                                                                                                                                          | Allowlist chỉ map khóa công cụ → ứng dụng (`usage.prisma:76-88`), không phân biệt gói/workspace; `chatgptAccountId` của Codex có trùng UUID workspace trên URL console hay không: **chưa xác minh**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | BE 0.5 · FE 0.3                       |

---

## 2. Các điểm phải kiểm thêm (đã cố kiểm, còn mở)

| #   | Điểm                                                                | Đã kiểm gì                                                                                                                                                                                         | Trạng thái                      | Cách đóng                                                                            |
| --- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------ |
| K1  | Leaderboard có bỏ người 0 token không                               | 5/5 thành viên đều `Tokens > 0`; dòng thứ 6 không có trong Members                                                                                                                                 | **chưa xác minh**               | Không cần đóng nếu dùng ghép roster (vắng hay `0` đều = không dùng trong cửa sổ)     |
| K2  | `Tokens` (Leaderboard) có tính Chat không                           | Trang Leaderboard có cột _Lines of code_, _Credits_; trang Usage có bộ lọc _Product_ + _User_, hạt _Day_, xuất _Daily active users_ một dòng/ngày (`page-2026-12-01T06-27-03-290Z.yml:96-119,250`) | **chưa xác minh**               | Một thành viên chỉ chat (không Codex) 1 ngày, xuất Leaderboard ngày đó, xem `Tokens` |
| K3  | `chatgptAccountId` của Codex = UUID workspace trên console          | Tool đọc `workspaceRouting.chatgptAccountId` (`codex_account_snapshots.py:59-60`)                                                                                                                  | **chưa xác minh**               | Owner so trên máy mình (không chép ra file)                                          |
| K4  | `userId` của Codex = `User ID` (`user-…`, 29 ký tự) của Leaderboard | Định dạng Leaderboard đã đếm                                                                                                                                                                       | **chưa xác minh**               | Như K3                                                                               |
| K5  | Múi giờ `dailyUsageBuckets.startDate` của Codex                     | Tool chỉ kiểm định dạng ngày (`codex_account_snapshots.py:29-47`)                                                                                                                                  | **chưa xác minh**               | So một ngày dùng muộn (23h UTC+7)                                                    |
| K6  | Bucket Codex theo tài khoản có gồm dùng ở máy khác/cloud            | Tài liệu tool: _"không được mặc định là chỉ phát sinh trên máy đang cài tool"_ (§3.3)                                                                                                              | đã biết là **của cả tài khoản** | Lưu `basis = PROVIDER_REPORTED` để tách khỏi số quan sát tại máy                     |
| K7  | Giới hạn tần suất credential thiết bị                               | Không thấy throttle trên controller usage                                                                                                                                                          | **chưa xác minh**               | Đọc guard credential trước khi bật gửi hằng ngày                                     |
| K8  | Ứng dụng danh mục cho agy                                           | —                                                                                                                                                                                                  | **chưa xác minh**               | Owner chọn gói Google; nếu không có thì agy chỉ hiển thị tại máy                     |

---

## 3. Dữ liệu thật đã đếm (không chép định danh)

Script chạy trên hai file (`python -I`, chỉ in số):

- `active-members.csv`: 5 dòng; `role`: 4 `standard-user`, 1 `account-owner`; `seat_type`: 5 `default`; 5/5 email gmail.com.
- `leaderboard-…-2026-11-02-to-2026-12-01.csv`: 6 dòng; `Credits` = 0 và `Estimated costs` = 0 USD ở cả 6; `Tokens` từ ~24 nghìn tới ~651 triệu;
  `User ID` dạng `user-…` dài 29; 5 dòng khớp Members, **1 dòng không có trong Members** (ít token nhất, 0 dòng code); **0** thành viên vắng khỏi Leaderboard.
- Cửa sổ chỉ có trong **tên file** (`2026-11-02-to-2026-12-01`), không có cột ngày.

Hệ quả: (a) Leaderboard ⊄ roster ⟹ không bao giờ tự là `POSITIVE_AND_NEGATIVE` theo `QĐ-119b(1)`; (b) dòng ngoài roster là người đã rời — nếu còn
Assignment thì là bằng chứng dương trong cửa sổ; nếu không còn Assignment thì **không** nên mở `NO_ASSIGNMENT` khi roster cùng ngày không có họ
(họ đã bị gỡ khỏi workspace), tránh hàng đợi `SBF-08` nhiễu; (c) Members đủ cho **con số** QĐ-116k và cho `G1`/`G2`.

---

## 4. Xác nhận theo lượt, lịch, cửa sổ

### 4.1. Xác nhận của người mỗi lượt

- Hiện trạng: _"Mỗi lượt tạo báo cáo, kể cả chu kỳ 15 phút và lịch gửi backend, chỉ chờ xác nhận … rồi nhấn OK"_ (`WINDOWS-APP-VI.md:3`);
  `desktop-upload` chờ OK, không OK thì không gửi (`WINDOWS-APP-VI.md:117-130`); module tự mô tả _"Per-run human consent"_ (`desktop_requests.py:1`).
- Luật nghiệp vụ: chỉ cần **một** xác nhận chủ động theo **phiên bản thông báo** trước khi nhận (`FR-4.18`, `INV-17`), xác nhận lại khi loại dữ liệu đổi
  (`QĐ-62q`); BE đã chặn bằng `NOT_ACKNOWLEDGED` (`usage.prisma:50-52`). Không QĐ nào đòi bấm mỗi lượt.
- Hệ quả: không có upload tự động ⟹ `QĐ-101a` (_thu hằng ngày, gửi mỗi tuần_) không đạt; máy không ai bấm ≥ 14 ngày ⟹ nguồn collector lỗi thời.
- **Đề xuất (Tool, cần tác giả tool đồng ý):** _xác nhận đứng_ — một lần cho mỗi (phiên bản thông báo BE, tập dấu vân tay tài khoản đã xác minh); mỗi lượt
  tool **tự** kiểm danh tính trước/sau như hiện nay; **chỉ** hỏi người khi xuất hiện tài khoản mới/khác hoặc BE báo phiên bản thông báo mới. Lịch ngày
  (`scripts/install_schedule.ps1` đã có) gọi chế độ này. Chi phí Tool 1–2 ngày.

### 4.2. 7 ngày (tool) vs 14 ngày (BE)

- Tool: `since = max(acceptFromAt, nửa đêm 6 ngày trước)` (`be_batch.py:23-30`), tối đa 7 ngày (`:11,36`).
- BE: lô ≤ 14 ngày (`ai-usage.dto.ts:37`), cổng lỗi thời collector 14 ngày (`usage-evidence.policy.ts:8`, `QĐ-101b`).
- Rủi ro: một tuần bỏ lỡ ⟹ ngày cũ không bao giờ gửi lại ⟹ ngày _không quan sát được_ (an toàn theo `FR-4.3a`, nhưng giảm bao phủ, chạm `CF-4`
  bao phủ < 80 % và cổng bao phủ `coverageGateOf` — `usage-gates.policy.ts:135-140`).
- **Đề xuất:** `MAX_DAYS = 14` (khớp BE), giữ upsert theo ngày. Chi phí Tool 0.1 ngày + test.

---

## 5. Thiết kế đích

### 5.1. Mô hình bằng chứng chung (vendor-agnostic)

Mọi nguồn — file vendor (CSV/XLSX/JSON), API vendor, collector theo máy, collector theo tài khoản — trả lời cùng một câu cho
`UsageEvidenceService.evidenceFor` (`usage-evidence.service.ts:34-56`): _với ứng dụng A, người E, những ngày nào có dùng, nguồn nói được gì về sự vắng mặt_.
Khác nhau chỉ ở **hồ sơ nguồn**:

| Trường hồ sơ nguồn | Hiện có                                                                                                             | Thêm                                                                                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nguồn gốc          | ngầm: vendor (bảng `usage_sources`) / collector (không có bản ghi)                                                  | `origin`: `VENDOR_FILE` · `VENDOR_API` · `COLLECTOR_DEVICE` · `COLLECTOR_ACCOUNT`                                                                                             |
| Phạm vi            | `applicationId`                                                                                                     | `workspaceId` (tùy chọn) — nhiều workspace cùng ứng dụng không lẫn                                                                                                            |
| Khóa định danh     | `identifierType`                                                                                                    | `secondaryIdentifierType` + cột (vd. `User ID`)                                                                                                                               |
| Ý nghĩa một dòng   | suy từ `reportShape` + `capLastActivity`/`capEventDetail`/`capMemberList`                                           | `rowMeaning`: `LAST_ACTIVITY` · `ACTIVE_DATES` · `EVENT_LOG` · `ACTIVE_IN_WINDOW` · `MEMBER_LIST`                                                                             |
| Cột                | `template.columns{identifier, activeDates?, lastActivityDate?, date?, eventType?}` (`vendor-source.types.ts:18-29`) | `activityAmount?` + `activityThreshold` (mặc định `> 0`); `role?`, `seatType?` (cho roster: phát hiện owner/admin, loại seat)                                                 |
| Vỏ file            | CSV, JSON (`usage.prisma:184-187`)                                                                                  | **XLSX** = vỏ của cùng mẫu CSV (một sheet, khai tên sheet) — tái dùng đọc XLSX đã có (`exceljs` 4.4.0, `data-import/employee-import/preview/employee-import-xlsx.service.ts`) |
| Cửa sổ             | IT nhập hoặc suy từ dữ liệu                                                                                         | `coverageFromFileName` (regex tùy chọn) cho file chỉ ghi cửa sổ trong tên                                                                                                     |
| Chiều bằng chứng   | `evidenceDirection`                                                                                                 | `requiresRoster` — P&N chỉ khi import gắn roster cùng ngày (§5.4)                                                                                                             |
| Loại lỗi thời      | hằng theo loại (`STALE_AFTER_DAYS` VENDOR 7 / COLLECTOR 14)                                                         | giữ; `COLLECTOR_ACCOUNT` = 14                                                                                                                                                 |

Bảng áp cho các vendor (chi tiết vendor để agent web-research cập nhật; đây chỉ là cách khai):

| Vendor/gói                            | Dữ liệu                                   | `rowMeaning`                                              | Chiều                                          | Ghi chú                                                                                    |
| ------------------------------------- | ----------------------------------------- | --------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------ |
| ChatGPT Business (**thật**)           | Members CSV                               | `MEMBER_LIST`                                             | — (roster)                                     | `G1`/`G2`, gợi ý QĐ-116k                                                                   |
| ChatGPT Business (**thật**)           | Leaderboard CSV theo khoảng ngày          | `ACTIVE_IN_WINDOW` (`Tokens > 0`)                         | `POSITIVE_ONLY`; P&N khi ghép roster + K2 đóng | xuất mỗi tuần                                                                              |
| ChatGPT Business (**thật**, tùy chọn) | Usage › User › Day › _Daily active users_ | `ACTIVE_DATES`                                            | `POSITIVE_ONLY`                                | mỗi người một file, không có cột định danh ⟹ phải qua `vendor-sources` sinh JSON; tốn công |
| Codex (**thật**, qua tool)            | `account/usage/read`                      | `ACTIVE_DATES` (`COLLECTOR_ACCOUNT`, `PROVIDER_REPORTED`) | `POSITIVE_ONLY`                                | §5.2                                                                                       |
| Jira (QĐ-119a)                        | Export users                              | `LAST_ACTIVITY`                                           | P&N (`LOOSE`)                                  | đã có                                                                                      |
| M365 / Copilot / Figma (mô phỏng)     | Active User Detail / seats JSON / events  | `LAST_ACTIVITY` / `LAST_ACTIVITY` / `EVENT_LOG`           | theo `QĐ-119b`                                 | đã có cách khai                                                                            |
| Notion / Slack                        | thành viên / chặn                         | `MEMBER_LIST` / —                                         | —                                              | `FR-4.4`, `FR-1.8`                                                                         |

### 5.2. Kênh tool theo tài khoản (D1)

```text
Máy công ty (Tool, đã enroll, credential sstd_)
  ├─ Codex : account/read → account/usage/read → account/read (giống nhau) ─┐
  ├─ Claude: OTel api_request → 127.0.0.1:4319 (account UUID, org, email) ──┤ ledger cục bộ (đã có, 30 ngày)
  └─ agy   : hook Pre/Post (email trước/sau) [thử nghiệm] ───────────────────┘
        │  phân loại tại máy theo danh sách tenant công ty lấy từ GET /device-session:
        │    tenant khớp  ⟹ COMPANY  {email chuẩn hóa, vendorUserRef}
        │    không khớp   ⟹ OTHER    {không định danh}
        ▼
POST /api/v1/ai-account-usage-batches   (credential thiết bị, cổng INV-17 + phiên bản thông báo mới QĐ-62q)
        ▼
collector_account_days  ──judgeIdentity / usage_identity_mappings──▶ Employee E
        │                                  │
        │ tenantRef → Workspace.vendorTenantRef → SubscriptionLine → Plan → LicenseAssignment(E, normalizedAccountIdentifier)
        ▼
UsageEvidenceService: nguồn COLLECTOR_ACCOUNT (dương, 14 ngày) + VENDOR (Members, Leaderboard…) + COLLECTOR_DEVICE (chỉ bao phủ khi đã có kênh tài khoản)
        ▼
MF-5 (G3/G4: ngày hoạt động cuối = max mọi nguồn dương; kết luận vắng chỉ từ nguồn VENDOR P&N)  ·  SBF-08 (OTHER/không khớp ⟹ tín hiệu)
```

**Body đề xuất** (lược đồ chặt `ADR-13`, trường ngoài lược đồ ⟹ từ chối cả bản ghi):

```json
{
  "generatedAt": "2026-12-02T10:00:00+07:00",
  "accounts": [
    {
      "tool": "CODEX",
      "accountClass": "COMPANY",
      "identifier": { "type": "EMAIL", "value": "<email đã chuẩn hóa>" },
      "vendorUserRef": "<user ID của hãng>",
      "tenantRef": "<workspace/org ID của hãng>",
      "identityProof": "ACCOUNT_READ_STABLE",
      "days": [
        {
          "date": "2026-12-01",
          "basis": "PROVIDER_REPORTED",
          "coverage": "COVERED",
          "responses": 0,
          "totalTokens": 12345
        }
      ]
    },
    {
      "tool": "CODEX",
      "accountClass": "OTHER",
      "identityProof": "ACCOUNT_READ_STABLE",
      "days": [
        { "date": "2026-12-01", "basis": "DEVICE_OBSERVED", "coverage": "COVERED", "responses": 4, "totalTokens": 900 }
      ]
    }
  ]
}
```

- `identityProof`: `ACCOUNT_READ_STABLE` (Codex) · `PER_EVENT_IDENTITY` (Claude OTel) · `HOOK_BEFORE_AFTER` (agy, _thử nghiệm_).
- `basis`: `DEVICE_OBSERVED` (đếm tại máy, theo tài khoản của chính sự kiện) · `PROVIDER_REPORTED` (bucket của hãng cho **cả tài khoản**, K6).
- **Không bao giờ gửi:** prompt, response, transcript, tên model, session ID, đường dẫn, tên repo, IP, tên tổ chức dạng chữ, nhãn gói (giữ `QĐ-74d`, `QĐ-101e`).
- Token chỉ để hiển thị cho IT/chính nhân viên, không bao giờ là ngưỡng, trưởng phòng không thấy (`QĐ-101c`, `QĐ-101i`, `QĐ-111aw`).

**Mô hình tin cậy:**

1. _Máy là ai_: credential `sstd_` ⟹ tổ chức, máy, registration, người giữ (`QĐ-32c`, `QĐ-101g`) — không đổi.
2. _Được nhận chưa_: xác nhận chủ động theo phiên bản thông báo **mới** nêu loại dữ liệu "định danh tài khoản AI" (`QĐ-62q`); thiếu ⟹ `ACCOUNT_NOT_ACKNOWLEDGED`.
3. _Tài khoản là ai_: bằng chứng của chính client (`identityProof`), tool kiểm trước/sau; BE **không tin mù**: kiểm lại `tenantRef` thuộc
   `Workspace.vendorTenantRef` của tổ chức, khớp người bằng `judgeIdentity` (chính xác email/accountIdentifier = HIGH; bí danh = MEDIUM; không khớp ⟹ hàng đợi).
4. _Giả mạo_: máy có thể bịa ngày dương để giữ seat — chấp nhận vì nguồn chỉ dương (`FR-4.14a(1)`), không bao giờ dùng để thu hồi; kết luận vắng chỉ từ vendor P&N.
5. _Tín hiệu chéo_ (tùy chọn, sau): tài khoản COMPANY của người E thấy trên máy người H ≠ E ⟹ mục _cần xem xét_ cho IT (chia sẻ tài khoản), không tự xử lý.

**Gắn seat:** một người có tối đa một quyền hiệu lực mỗi gói (`INV-02`) nên bằng chứng theo (ứng dụng, người) đủ cho seat; `tenantRef` chọn đúng workspace khi
một ứng dụng có nhiều workspace. Với công cụ đã bật kênh tài khoản, ngày theo **máy** của công cụ đó **không** gán cho người giữ máy nữa (chỉ dùng hiển thị bao phủ)
— đây là chỗ sửa lỗi T1.

**Kết hợp với vendor:** ngày hoạt động cuối = ngày muộn nhất trên mọi nguồn dương (đã đúng ở `assessUsage` — `usage-assessment.policy.ts:102-126`, nguồn lỗi
thời vẫn tính ngày dương); `ACTIVE_IN_WINDOW` đóng góp `window.to`; kết luận _không dùng_ chỉ khi có nguồn VENDOR P&N còn mới (`concludesAbsence` —
`usage-gates.policy.ts:91-96`). Nhãn `P-05` (`usage-evidence-snapshot.policy.ts:37-40`) tách hai câu: _quan sát trên thiết bị — không xác định tài khoản_
(theo máy) và _tài khoản công ty đã xác minh trên thiết bị công ty_ (theo tài khoản).

**SBF-08:** `OTHER` lặp lại trên máy công ty ⟹ tín hiệu _dùng công cụ bằng tài khoản ngoài công ty_ (ca gmail cá nhân `QĐ-111y` R-18), không có email;
COMPANY nhưng không khớp người ⟹ `UNMATCHED_IDENTITY`; khớp người không có quyền ⟹ `NO_ASSIGNMENT` (cùng đường `vendor-account-intake.service.ts:37-87`).

### 5.3. `ACTIVE_IN_WINDOW` (D5)

- Parser: dòng có `activityAmount > activityThreshold` ⟹ một bản ghi `VALUE`, `basis = ACTIVE_IN_WINDOW`, `activity_date = window.to`, kèm `window_from/window_to`;
  dòng `≤ ngưỡng` ⟹ _xuất hiện_ (như `MEMBER_LIST`) — không phải _chưa từng hoạt động_ (khác `QĐ-119d`, vì nguồn không có ngày cuối).
- Rule: ngày hoạt động cuối dùng `window.to` (thận trọng); màn hiện _"có dùng trong 02/11–01/12"_; thêm yếu tố hạ tin cậy _ngày cuối chỉ biết theo cửa sổ > 7 ngày_ (đề xuất `CF-8`, cần QĐ — hoặc gộp vào `CF-2` định nghĩa lỏng).
- Bao phủ: cửa sổ nối nhau của nhiều import cộng thành bao phủ (đã có `coveredRanges` — `usage-assessment.policy.ts:45-79`).

### 5.4. Ghép roster (đường lên P&N, D6)

- `UsageImport.rosterImportId` trỏ tới import `MEMBER_LIST` **đã xác nhận** của cùng ứng dụng/workspace, `exportedOn` **cùng ngày**.
- Khi có roster: thành viên roster vắng (hoặc ≤ ngưỡng) trong file hoạt động ⟹ _không hoạt động trong cửa sổ_; dòng hoạt động **ngoài** roster ⟹ chỉ dương, không mở
  `NO_ASSIGNMENT` nếu người đó không còn quyền (đã rời workspace).
- `canConcludeAbsence` mở rộng: `POSITIVE_AND_NEGATIVE` ∧ (`capLastActivity` ∨ `capEventDetail` ∨ (`rowMeaning = ACTIVE_IN_WINDOW` ∧ import có roster)).
- Điều kiện vận hành cho ChatGPT: K2 đóng (Tokens gồm Chat) — nếu không, khai định nghĩa _"có dùng Codex"_ là `LOOSE` và **không** bật P&N.

### 5.5. Endpoint thêm/đổi

| Endpoint                                                                                  | Ai                                  | Việc                                                                                                                                |
| ----------------------------------------------------------------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/device-session` (đổi)                                                        | thiết bị                            | thêm `accountEvidence: { noticeAcknowledged, tenants: [{ tool, tenantRef }] }`                                                      |
| `POST /api/v1/ai-account-usage-batches` (mới)                                             | thiết bị `AI_COLLECTOR`             | §5.2; ≤ 14 ngày; upsert theo (registration, tool, accountKey, ngày, basis), `generatedAt` mới thắng                                 |
| `GET /api/v1/devices/:id/account-usage`, `GET /api/v1/me/devices/:id/account-usage` (mới) | IT phụ trách phòng; chính nhân viên | ngày × công cụ × lớp tài khoản; email chỉ cho chính nhân viên và IT                                                                 |
| `POST/PATCH /api/v1/usage-sources` (đổi)                                                  | IT_ADMIN                            | trường hồ sơ §5.1                                                                                                                   |
| `POST /api/v1/usage-imports` (đổi)                                                        | IT_ADMIN                            | nhận `.xlsx`; `rosterImportId`, `exportedOn`                                                                                        |
| `PUT /api/v1/subscription-lines/:id/vendor-account-count` (mới)                           | IT phụ trách thuê bao               | `{ count, observedOn, basis: MANUAL \| FROM_MEMBER_IMPORT, importId? }`; lệch số quyền ⟹ một hồ sơ mức dòng (`QĐ-116k`, `QĐ-116bd`) |
| `GET /api/v1/subscription-lines/:id/vendor-account-count/suggestion` (mới)                | IT, Finance xem                     | số từ import roster gần nhất + ngày                                                                                                 |
| `PATCH /api/v1/workspaces/:id` (đổi)                                                      | IT/Super Admin theo luật hiện có    | `vendorTenantRef`                                                                                                                   |

FE phải thêm: màn tạo/sửa nguồn usage (hiện **không có** — `usageSourceCreate` không được gọi ngoài code sinh), ô QĐ-116k + gợi ý, tab _Thu thập_ hiện
theo tài khoản, chọn roster khi import.

### 5.6. Migration (thứ tự)

1. `workspaces.vendor_tenant_ref text null` + unique `(organization_id, vendor_id, vendor_tenant_ref)` khi không null.
2. `usage_sources`: `origin` enum, `workspace_id uuid null`, `row_meaning` enum, `secondary_identifier_type` null, `requires_roster bool default false`; backfill `row_meaning` từ `report_shape` + `cap_*` hiện có.
3. `UsageActivityBasis` thêm `ACTIVE_IN_WINDOW`; `usage_activity_days.window_from/window_to date null` + CHECK (`basis = ACTIVE_IN_WINDOW` ⇔ cả hai có).
4. `UsageImportFormat` thêm `XLSX`; `usage_imports.roster_import_id uuid null`, `exported_on date null`.
5. Bảng `collector_account_days` (id, organization_id, device_id, registration_id, credential_id, tool, application_id, workspace_id null, account_class enum,
   identifier_type null, normalized_identifier null, vendor_user_ref null, tenant_ref null, identity_proof enum, basis enum, usage_date, coverage, responses,
   total_tokens, generated_at, content_hash, received_at); unique `(registration_id, tool, account_key, usage_date, basis)`; CHECK `account_class = OTHER` ⇒ định danh null;
   trigger chỉ ghi thêm/thay theo `generatedAt` như `ai_usage_days`; lưu 6 tháng (`QĐ-01`, `QĐ-20`).
6. `IntakeEndpoint` thêm `AI_ACCOUNT_USAGE_BATCH`; `IntakeRejectionReason` thêm `ACCOUNT_NOT_ACKNOWLEDGED`, `TENANT_UNKNOWN`.
7. Bảng `subscription_line_vendor_account_counts` (chỉ ghi thêm: line, count, observed_on, basis, import_id null, recorded_by, recorded_at);
   `VendorAccountDiscrepancySource` thêm `ACCOUNT_COUNT`.
8. (Tool, không phải DB) `MAX_DAYS = 14`; builder lô tài khoản từ ledger sẵn có; chế độ xác nhận đứng.

### 5.7. Thứ tự làm đề xuất

1. QĐ (§6) → 2. BE migration 1–4 + hồ sơ nguồn + `ACTIVE_IN_WINDOW` + XLSX + QĐ-116k (không phụ thuộc tool) → 3. FE màn nguồn + QĐ-116k →
2. Import ChatGPT thật (Members + Leaderboard tuần) → 5. BE kênh tài khoản (migration 5–6) → 6. Tool Codex trước, rồi Claude → 7. Ghép roster + bật P&N sau K2.

Tổng ước lượng: BE ~14–19 ngày, FE ~6–8, Tool ~4–6, Docs ~3 (chưa gồm CI, review).

---

## 6. QĐ cần ghi (đề xuất số tạm `QĐ-121*`, Owner đánh số)

| Mã tạm    | Nội dung                                                                                                                                                                                                                                                                                                                                                                                | Sửa/làm rõ                                                                                  |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `QĐ-121a` | Collector gửi **định danh tài khoản đã chuẩn hóa** (email + user ID hãng) chỉ cho tài khoản thuộc **tenant công ty**; ngoài tenant chỉ cờ ngày; bằng chứng tài khoản là **dương**, gắn người qua ánh xạ định danh, gắn seat qua workspace; ngày theo máy của công cụ có kênh tài khoản không gán cho người giữ máy. Đóng vế _cách lấy tài khoản / dùng định danh cho G3/G4_ của `OQ-27` | sửa `QĐ-101c`, `QĐ-74d`, `QĐ-74f`; `FR-4.14a`, `FR-4.16`, `BR-45.10`, nhãn `P-05`           |
| `QĐ-121b` | OTel **loopback** là đầu vào cục bộ của collector; BE không nhận OTLP                                                                                                                                                                                                                                                                                                                   | làm rõ `QĐ-74b`, `QĐ-31b`; BRD dòng 170                                                     |
| `QĐ-121c` | Gửi **ít nhất mỗi tuần, cho phép hằng ngày**; lô ≤ 14 ngày; xác nhận chủ động theo **phiên bản thông báo** + khi có **tài khoản mới**, không theo lượt                                                                                                                                                                                                                                  | sửa `QĐ-101a`; `FR-4.1`, `FR-4.19`                                                          |
| `QĐ-121d` | Thêm loại dữ liệu "định danh tài khoản AI" ⟹ phát hành phiên bản thông báo _cần xác nhận lại_ trước khi nhận                                                                                                                                                                                                                                                                            | áp `QĐ-62q`, `FR-10.4`, Phụ lục D.1/D.2                                                     |
| `QĐ-121e` | Hồ sơ nguồn có `rowMeaning`; kiểu **hoạt động trong cửa sổ** (cột số > ngưỡng), ngày cuối = cuối cửa sổ; định nghĩa phải khai sản phẩm được đếm                                                                                                                                                                                                                                         | bổ sung `FR-4.2`, `FR-4.10`, `FR-4.11`, `FR-4.16`; làm rõ `QĐ-119d` (không áp cho kiểu này) |
| `QĐ-121f` | Nguồn hoạt động gắn **roster cùng ngày xuất** đạt điều kiện (1) của `QĐ-119b`; dòng ngoài roster chỉ dương, không mở `NO_ASSIGNMENT` khi người đã rời                                                                                                                                                                                                                                   | làm rõ `QĐ-119b`; `FR-4.10`                                                                 |
| `QĐ-121g` | XLSX là **vỏ chứa** của mẫu CSV (một sheet), không phải định dạng thứ ba                                                                                                                                                                                                                                                                                                                | sửa `QĐ-119c`, `QĐ-101h`; `FR-4.1`                                                          |
| `QĐ-121h` | Nhập Members như **nguồn usage `MEMBER_LIST`** được phép; `QĐ-114v` chỉ cấm luồng import danh sách tài khoản riêng của `SBF-08`; ô QĐ-116k có **gợi ý** từ import roster đã xác nhận, IT vẫn ghi                                                                                                                                                                                        | làm rõ `QĐ-114v`, `QĐ-116k`, `FR-6.3(a)`                                                    |
| `QĐ-121i` | ChatGPT Business lên **tầng A — dữ liệu thật** (Members + Leaderboard; Codex qua tool); vendor khác giữ file mô phỏng theo hồ sơ nguồn                                                                                                                                                                                                                                                  | sửa `QĐ-21` (_"ChatGPT chỉ có trong dữ liệu mẫu"_), bổ sung `QĐ-119a`                       |
| `QĐ-121j` | `Workspace` ghi **mã tenant của hãng**; bằng chứng tài khoản và import theo workspace                                                                                                                                                                                                                                                                                                   | bổ sung `QĐ-101d` (allowlist vẫn theo ứng dụng)                                             |

Không đổi: `QĐ-101b` (7/14 ngày), `QĐ-101d` (agy thử nghiệm), `QĐ-101i`/`QĐ-77e` (trưởng phòng không thấy khối lượng), `QĐ-110m`, `FR-4.14a(1)` (collector không bao giờ
một mình kết luận/thu hồi).

---

## 7. Rủi ro

| #   | Rủi ro                                                                                                             | Mức            | Giảm                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------ | -------------- | -------------------------------------------------------------------------------------------------------- |
| R1  | `Tokens` chỉ đếm Codex (K2) ⟹ người chỉ chat bị coi không dùng nếu bật P&N                                         | Cao            | Không bật P&N trước khi kiểm; mặc định `POSITIVE_ONLY`                                                   |
| R2  | Gửi email tài khoản AI là dữ liệu cá nhân mới; câu hỏi pháp lý `OQ-11`/`OQ-16`/`OQ-23` còn mở (`QĐ-59b`, `QĐ-74g`) | Cao            | Chỉ tenant công ty; `OTHER` không định danh; thông báo mới + xác nhận lại; không phát biểu _đã tuân thủ_ |
| R3  | K3/K4 sai (ID workspace/ID người khác giữa tool và console)                                                        | Trung bình     | Kiểm trước khi code phân loại tenant; dự phòng: tenant theo domain email/`ownerAccountEmail` (yếu hơn)   |
| R4  | Thay đổi Tool phụ thuộc tác giả tool (khác người) và hợp đồng wire chặt                                            | Trung bình     | Endpoint mới, không đổi `POST /ai-usage-batches`; spec + fixture trước                                   |
| R5  | Bỏ xác nhận theo lượt có thể bị xem là giảm minh bạch                                                              | Trung bình     | Thông báo có phiên bản, hỏi lại khi tài khoản mới, nút dừng thu thập (`FR-10.5`) giữ nguyên              |
| R6  | Máy gửi ngày dương giả                                                                                             | Thấp           | Chỉ dương, không thu hồi; tín hiệu chéo máy ↔ tài khoản                                                  |
| R7  | Phạm vi lớn so với hạn demo; QĐ chưa báo GVHD/hội đồng                                                             | Trung bình     | Làm theo thứ tự §5.7; bước 2–4 có giá trị riêng kể cả khi chưa làm kênh tài khoản                        |
| R8  | Leaderboard xuất tháng ⟹ sai số ngày cuối ≤ 29 ngày, đẩy seat sang _giữ_                                           | Thấp (an toàn) | Xuất tuần; hiện _"có dùng trong [from, to]"_                                                             |
| R9  | Email gmail.com ⟹ không có luật bí danh; một người đổi email ở hãng mất mapping                                    | Thấp           | Khóa phụ `User ID` (D7)                                                                                  |
| R10 | Device-level evidence cũ (trước kênh tài khoản) vẫn đã "cứu" seat trong lịch sử                                    | Thấp           | Chỉ áp quy tắc mới từ ngày bật; lịch sử giữ nguyên                                                       |

---

## 8. Việc đã/không kiểm

- Đã đọc code: `usage.prisma` (toàn bộ), `catalog.prisma` (`SubscriptionLine`, `Workspace`), `usage-evidence.*`, `usage-gates.policy.ts`,
  `usage-assessment.policy.ts`, `vendor-import-parse.policy.ts`, `json-report.policy.ts`, `vendor-import-match.policy.ts`, `vendor-source.types.ts`,
  `allowlist.policy.ts`, `ai-usage.dto.ts`; Tool `be_batch.py`, `codex_account_snapshots.py`, `desktop_requests.py`, `WINDOWS-APP-VI.md`, tài liệu usage 1.5.2 §3–4.
- Lấy lại từ bản trước, **không đọc lại** dòng: `usage-evidence.repo.ts:177-208`, `agy_invocation.py:160-166`, `vendor-account-intake.service.ts:37-87,121-155`,
  `csv-report.policy.ts:146-148`.
- Không chạy BE/Tool/test (chính sách _không chạy test khi chưa hỏi_); không đăng nhập console vendor.
