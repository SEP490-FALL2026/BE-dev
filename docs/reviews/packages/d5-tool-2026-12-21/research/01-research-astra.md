**Skill đã đọc và áp dụng:** `context-engineering`, `api-and-interface-design`, `verification-before-completion`.

# Nghiên cứu kiến trúc Đợt 5 — Tool ↔ Backend cho MF-5

**Thời điểm nghiên cứu:** 21/12/2026. **Phạm vi:** chỉ đọc, phục vụ thiết kế SPEC. Chưa thay đổi code, tài liệu hay quyết định nghiệp vụ.

| Nguồn    | Phiên bản đã kiểm tra                                                  |
| -------- | ---------------------------------------------------------------------- |
| Tool-SEP | `origin/main` — `8d6283879917`, 12/12/2026                             |
| Backend  | `origin/dev` — `4fc6f0cdcfb5`, 20/12/2026                              |
| Docs     | `main` — `ec21388d45f7`, 20/12/2026, đang trước `origin/main` 3 commit |

Tôi dùng `git show` và `git grep` trên các phiên bản trên. Đây là các remote-tracking ref đang có tại máy, chưa xác nhận lại SHA trực tiếp với GitHub.

Quy ước dẫn chứng bên dưới để tránh lặp đường dẫn quá dài:

- **T/** = `Code/Tool-SEP/ai_collector/`
- **B/** = `Code/BE-dev-software-license-management/src/modules/`
- **TV/** = BE `docs/reviews/packages/tool-vendor-2026-12-02/v2/`
- **QĐ** = Docs `Decisions/project-decisions.md`
- **BRD** = Docs `Requiments/BRD - HỆ THỐNG QUẢN TRỊ BẢN QUYỀN PHẦN MỀM & TỐI ƯU CHI PHÍ CÔNG NGHỆ.md`
- **EP** = Docs `BE-UserStory/epics/`

---

# Kết luận điều phối

**Đợt 5 đã có phần lớn hạ tầng để chạy thử MF-5 với dữ liệu Tool theo máy. Phần chưa có là kênh bằng chứng theo tài khoản doanh nghiệp và bằng chứng chạy xuyên suốt trên môi trường thật.**

| Thành phần                                           | Trạng thái hiện tại                              |
| ---------------------------------------------------- | ------------------------------------------------ |
| Tool đọc lịch sử sử dụng AI trên máy                 | Đã có                                            |
| Tool phân tích tài khoản cục bộ                      | Đã có một phần, khác nhau giữa từng hãng         |
| Ghi danh, credential, xoay token, xác nhận, dừng thu | Đã có hai phía                                   |
| Gửi số response và token theo ngày                   | Đã có hai phía                                   |
| Gửi trạng thái đăng nhập và hạn mức                  | Đã có hai phía                                   |
| Scheduler 17:00                                      | Đã có, còn phụ thuộc cơ chế xác nhận của Desktop |
| Tự gửi sau một lần xác nhận                          | Chưa hoàn chỉnh                                  |
| Gửi bù 14 ngày                                       | Chưa có                                          |
| Gửi usage theo tài khoản AI                          | Chưa có                                          |
| Xác định tài khoản thuộc workspace công ty           | Chưa có xuyên suốt                               |
| Import Members + Leaderboard                         | Đã có BE                                         |
| Kết hợp vendor với collector trong luật G3/G4        | Đã có BE, còn điểm lệch cần xử lý                |
| Khuyến nghị và hàng đợi trưởng phòng                 | Đã có BE                                         |
| Chạy thật Tool → VPS → MF-5 → màn trưởng phòng       | Chưa có bằng chứng xác nhận                      |

**Khuyến nghị của tôi:** tách Đợt 5 thành hai phần.

- **Đ5A — trước 30/12:** chạy được xuyên suốt bằng hợp đồng hiện tại, kết hợp nguồn vendor phù hợp, xử lý các lỗi có thể dẫn đến kết luận sai và kiểm chứng trên máy thử.
- **Đ5B — kênh tài khoản:** thiết kế riêng sau khi Owner chốt phạm vi dữ liệu, cách xác định workspace, cách xử lý Codex và quyền dùng định danh.

Lý do quan trọng nhất là `QĐ-101c` hiện vẫn giới hạn giai đoạn 1 ở số response, tổng token và bao phủ theo ngày. BRD cũng yêu cầu quyết định riêng trước khi đưa định danh tài khoản vào G3/G4.

**Bằng chứng:** QĐ:1052; BRD:918–923,939; TV/SPEC-2.2.md:41,441.

---

# 1. TOOL ĐANG LÀM GÌ

## 1.1. Ba loại dữ liệu cần phân biệt

Tool hiện có ba loại thông tin mà khi thiết kế SPEC rất dễ nhầm lẫn.

| Loại                 | Ví dụ                                                | Ý nghĩa đối với MF-5                     |
| -------------------- | ---------------------------------------------------- | ---------------------------------------- |
| Lịch sử trên máy     | Codex ghi 12 response, 100.000 token ngày 20/12      | Có hoạt động trên máy trong ngày đó      |
| Trạng thái hiện tại  | Đăng nhập tài khoản A, đã dùng 40% quota tuần        | Trạng thái tại thời điểm kiểm tra        |
| Usage theo tài khoản | Hãng trả về 500.000 token của tài khoản A ngày 20/12 | Có thể bao gồm nhiều máy hoặc nhiều kênh |

Ba số này không được cộng với nhau.

Đặc biệt, trạng thái đăng nhập của A tại thời điểm kiểm tra không chứng minh A là chủ của các response đã diễn ra trước đó.

Tool đã có quy tắc thận trọng này trong `T/account_status.py:10–25`. Khi không có định danh tại thời điểm response, hàm trả về `unknown`.

## 1.2. Ma trận nguồn dữ liệu thực tế

| Công cụ và nguồn                                  | Thu được                                                        | Định danh tài khoản                 | Độ tin cậy                                     | Hiện gửi BE           |
| ------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------- | ---------------------------------------------- | --------------------- |
| Codex CLI                                         | Response, token, thời điểm, phiên, client                       | Có gợi ý người tạo phiên            | Tốt cho response trên version đã kiểm          | Có                    |
| Codex extension VS Code                           | Chung kho lịch sử Codex, phân biệt bằng client khi có           | Như CLI                             | Phụ thuộc log do extension ghi                 | Có, gộp `CODEX`       |
| Codex Desktop                                     | Chung kho lịch sử nếu ghi cùng định dạng                        | Như CLI                             | Phụ thuộc client và version                    | Có, gộp `CODEX`       |
| Codex app-server                                  | Login, quota, token toàn tài khoản, bucket ngày                 | Email, user ID, workspace ID nếu có | Tốt cho snapshot tài khoản, yếu cho quy về máy | Chỉ auth/quota        |
| Claude Code CLI                                   | Response, token, session, subagent                              | Lịch sử thông thường không đủ       | Tốt ở version có oracle                        | Có                    |
| Claude Code extension                             | Chung kho Claude projects                                       | Như CLI                             | Phụ thuộc định dạng session                    | Có, gộp `CLAUDE_CODE` |
| Claude Workflow                                   | Agent workflow và token đọc được                                | Không đủ                            | Cận dưới                                       | Không                 |
| Claude OTel                                       | API request, token, account, tổ chức                            | Có ở từng request khi đủ trường     | Mạnh nhất về định danh cục bộ trong ba công cụ | Không                 |
| Claude Enterprise Analytics                       | Token theo actor/ngày UTC                                       | User ID và email                    | Nguồn hãng, cần quyền riêng và kiểm chứng      | Không                 |
| Antigravity CLI                                   | Bước model hoàn thành, token, conversation                      | Có thể gắn bằng hook/statusLine     | Thử nghiệm, có đối chiếu một số version        | Có                    |
| Antigravity IDE/VS Code extension                 | Transcript của hub dùng chung                                   | Có thể quan sát account của hub     | Thiếu generation, cận dưới                     | Không                 |
| Gemini CLI                                        | Message, token, session trong nguồn được chỉ định               | Chưa đủ cho seat công ty            | Giới hạn version                               | Không                 |
| Command Code                                      | Response assistant và token                                     | Chưa đủ                             | Chủ yếu fixture                                | Không                 |
| OpenCode                                          | Token của message hoàn thành, session, fork                     | Chưa đủ                             | Một số ca đã kiểm live                         | Không                 |
| ChatGPT/Claude web, ứng dụng chat desktop độc lập | Không có adapter lịch sử tương ứng                              | Không                               | Không quan sát                                 | Không                 |
| Browser extension theo FR-4.17                    | Chưa thấy pipeline triển khai tương ứng trong bộ nguồn đang xét | Không xác định account SaaS         | Nguồn bổ sung dự kiến                          | Không qua route AI    |

**Bằng chứng tổng hợp:** `T/be_batch.py:10–20`; `T/report.py:229–260`; `T/contract.py:8–59`; `USER_GUIDE_VI.md:95–102,145–153`; QĐ:1044–1047,1053–1055.

### Lưu ý quan trọng về chữ CLI

`QĐ-101d` ghi Claude Code, Codex, Antigravity bản CLI. Code hiện thực chỉ lọc riêng `agy-cli`.

Đối với Codex và Claude, `be_batch.py` phân loại bằng `provider`, không lọc `originator` hoặc `entrypoint`. Vì vậy response do extension và Codex Desktop ghi chung kho có thể đi lên BE.

Đây là **điểm cần làm rõ phạm vi**, vì nếu Owner muốn chỉ thu đúng tiến trình CLI thì implementation hiện tại chưa bảo đảm.

Bằng chứng: `T/adapters.py:241–244,269–270,337–343`; `T/be_batch.py:16–20,68–71`; `T/report.py:680–681`.

## 1.3. Codex

### A. Lịch sử trên máy

Tool đọc record `token_usage_record`, lấy `response_id`, `thread_id`, version, client và bộ đếm token.

Các biện pháp chống đếm sai đã có:

- Metadata đầu tiên quyết định phiên sở hữu file.
- Không nhận response kế thừa từ thread khác.
- Không coi snapshot `token_count` tích lũy là response.
- Kiểm token tổng và các thành phần.
- Phát hiện version chưa kiểm chứng, thay đổi định dạng.

Công thức đang dùng:

`totalTokens = input_tokens + output_tokens`

Cache và reasoning là thành phần nằm trong các số trên, không cộng thêm lần nữa.

Bằng chứng: `T/adapters.py:232–270`; `T/contract.py:197–201`; `tests/test_adapters.py:20–59`; `tests/test_p23_codex.py:18–40`.

### B. Nhóm theo người tạo phiên

Đây là thay đổi đáng chú ý so với audit cũ.

Reader hiện lấy:

- `creator_user_id`
- `creator_account_id`

Sau đó tạo mã băm theo cặp này và gắn vào observation để phân nhóm báo cáo. Bản sao xung đột hoặc thiếu thông tin dẫn đến nhóm chưa xác định.

Bằng chứng: `T/reader.py:220–235`; `T/validation.py:399–411,742,796`; `tests/test_codex_creator_groups.py:17`; `USER_GUIDE_VI.md:36`.

**Giới hạn:** đây là người tạo phiên. Nếu người dùng đổi tài khoản giữa phiên, chưa có bằng chứng rằng mỗi response đều thuộc tài khoản tạo phiên ban đầu.

Ngoài ra, mã băm nhóm tạo phiên và mã băm snapshot tài khoản dùng hai chuỗi phân loại khác nhau. Không thể lấy hai giá trị hiện tại so bằng trực tiếp.

### C. Snapshot toàn tài khoản

`T/codex_account_snapshots.py:50–88` thực hiện:

1. `account/read`.
2. `account/usage/read`.
3. `account/read` lần nữa.
4. Loại kết quả nếu danh tính trước và sau khác nhau.

Snapshot chứa:

| Trường            | Nội dung                             |
| ----------------- | ------------------------------------ |
| `key`             | Digest của user và workspace         |
| `email`           | Email đọc được                       |
| `workspace_known` | Có biết workspace hay không          |
| `observed_at`     | Thời điểm chụp                       |
| `lifetime_tokens` | Tổng token toàn thời gian nếu hợp lệ |
| `daily`           | Các cặp ngày và token                |

Snapshot mới thay snapshot cũ cùng account. Không cộng hai lần.

Bằng chứng: `T/codex_account_snapshots.py:29–47,50–88,157–170,206–223`; `tests/test_codex_account_snapshots.py:19,49–81`.

**Ba giới hạn thiết kế:**

1. Số liệu này là usage toàn tài khoản do provider báo. Có thể bao gồm thiết bị/kênh khác.
2. Code hiện không lưu riêng workspace ID để BE đối chiếu với danh mục doanh nghiệp.
3. Các bucket ngày thiếu phải giữ trạng thái chưa biết. Code không xác nhận timezone nghiệp vụ của bucket hãng giống timezone tổ chức.

Tài liệu cũ nói 14 ngày gần nhất. Code snapshot hiện lọc theo retention 30 ngày, giới hạn 62 bucket đầu vào hợp lệ. Phạm vi thực tế còn phụ thuộc provider trả bao nhiêu ngày.

Bằng chứng: `T/provider_status.py:154–163`; `T/usage_retention.py:8–9`; `spec.md:390`; `USER_GUIDE_VI.md:121–122`.

**Đánh giá:** Codex phù hợp nhất để thử luồng theo máy. Chưa đủ căn cứ chọn số toàn tài khoản làm usage của một máy công ty.

## 1.4. Claude Code

### A. Log CLI và extension

Tool đọc usage của message assistant, định danh bằng message ID, request ID và session ID.

Công thức:

`totalTokens = input + output + cache_read + cache_write`

`thinking_tokens` là một phần output.

Tool có xử lý các trường hợp:

- Subagent hợp lệ.
- Message lặp.
- Iteration phản chiếu usage đã tính.
- Advisor iteration chưa hỗ trợ.
- Workflow được đếm cục bộ rồi loại khi dựng batch BE.

Bằng chứng: `T/adapters.py:284–343`; `T/reader.py:94–109`; `T/be_batch.py:51–56`; `tests/test_adapters.py:9,75`; `tests/test_p23_claude.py:33–70`.

`T/report.py:229,256–257` ghi nhận oracle trên một số phiên bản Claude cụ thể. Không nên mở rộng kết luận đó cho mọi phiên bản.

### B. Claude auth và quota

`claude auth status` cung cấp email và `orgId` khi trạng thái hợp lệ. Trước và sau khi chạy `/usage`, Tool kiểm tra lại danh tính. Nếu đổi account hoặc tổ chức thì bỏ kết quả.

Bằng chứng: `T/claude_accounts.py:30–43,75–104`; `tests/test_claude_accounts.py:44–93`.

Quota gắn được vào account hiện tại. Quota không dùng để suy ngược account đã tạo log lịch sử.

### C. Claude OTel

Đây là nguồn có tiềm năng tốt nhất cho bằng chứng **theo account tại thời điểm phát sinh request**.

Code đọc sự kiện `api_request` của `claude-code`, yêu cầu:

- `user.account_uuid`
- `organization.id`
- `user.email`
- `session.id`
- Thời điểm sự kiện.
- Bộ đếm token.
- `request_id`, hoặc khóa thay thế từ session, sequence và thời điểm.

Có chống replay và cách ly xung đột. Có receiver loopback được xác thực.

Bằng chứng:

- `T/claude_usage.py:163–199,285–311,355–375`.
- `T/claude_otel.py:21–22,63–87,162–188`.
- `tests/test_claude_usage.py:62–168`.
- `tests/test_claude_otel.py:56–117`.

**Mâu thuẫn cần Owner xử lý:** `QĐ-74b` và `ADR-13` loại OTel khỏi baseline. Repo Tool đã có OTel cục bộ, nhưng điều đó chưa cấp quyền đưa dữ liệu OTel vào BE hoặc dùng để đánh giá seat.

Bằng chứng: QĐ:1044; BRD:176,2118.

### D. Claude Enterprise Analytics

Có code truy vấn theo actor, nhóm 1 ngày UTC, tối đa 20 actor mỗi lần gọi hàm, kiểm phân trang và tính nhất quán watermark.

Bằng chứng: `T/claude_enterprise.py:34–72`; `T/__main__.py:205–215`; `tests/test_claude_enterprise.py:14–50`.

Chưa thấy bằng chứng đã đối chiếu live với tenant doanh nghiệp trong phạm vi đã đọc. Gói TV-T cũ còn đề nghị loại chức năng này khỏi Tool.

Nếu sau này cần Analytics chính thức của doanh nghiệp, tôi nghiêng về đặt nó ở kênh vendor do tổ chức quản lý.

## 1.5. Antigravity

### A. Lịch sử CLI

Adapter chỉ nhận bước hợp lệ ở trạng thái `DONE`.

Khóa sự kiện theo conversation, `step_index` và `created_at`, vì cùng index có thể được tái sử dụng sau retry hoặc rewind.

Token được tính bằng input + output + cache read.

Bằng chứng: `T/adapters.py:140–168`.

| Nguồn          | Mức kiểm chứng repo tự ghi nhận               |
| -------------- | --------------------------------------------- |
| CLI 1.4.10     | Đã đối chiếu headless và một số hoạt động TUI |
| CLI 1.4.12     | Đã đối chiếu headless có tool                 |
| Hub IDE 1.4.12 | Mới kiểm tra cấu trúc, có thiếu generation    |
| Version khác   | Phụ thuộc version gate và shape check         |

Bằng chứng: `T/report.py:236–245,440–446`; `USER_GUIDE_VI.md:145–153`.

### B. Gắn tài khoản bằng ba cơ chế

| Cơ chế               | Cách làm                                                          | Hạn chế                                        |
| -------------------- | ----------------------------------------------------------------- | ---------------------------------------------- |
| Polling hub          | `GetUserStatus` + `GetAuthStatus`, so các lần lấy mẫu             | Không bắt được A → B → A giữa hai lần lấy mẫu  |
| Hook theo invocation | Gắn trước/sau lần gọi, đối chiếu transcript và tiến trình         | Thiếu hook, đổi account, sai hub thì không gắn |
| CLI `statusLine`     | Email, trạng thái, version, tiến trình gọi, dữ liệu tối đa 5 giây | CLI print mode không có cơ chế này             |

Bằng chứng:

- `T/agy_account_usage.py:1–5,30–41,241–262,396–405`.
- `T/agy_invocation.py:76–110,280–334`.
- `T/agy_cli_account.py:21,75–106`.
- `tests/test_agy_invocation.py:44–97,194–224`.
- `tests/test_agy_cli_account.py:31–69,130–148`.

Hook theo invocation có ưu tiên cao hơn polling, kể cả trường hợp hook xác định không đủ bằng chứng để gắn.

**Điểm mới so với audit 30/11:** Tool đã có cơ chế theo dõi account chi tiết hơn, đặc biệt `statusLine` cho CLI. Tuy nhiên, email quan sát được vẫn chưa chứng minh một tenant trả phí của công ty. Chưa nên đưa Antigravity account vào rule xác định seat.

### C. IDE và extension

Hai nguồn CLI và IDE được tách riêng. IDE dùng kho chung của hub, không nên cộng thêm một kho extension trùng với hub.

Bằng chứng: `tests/test_agy_canonical_sources.py:34–105`; `T/be_batch.py:16–20`.

## 1.6. Các công cụ khác và giới hạn fixture

| Nguồn               | Dữ liệu                                         | Bằng chứng và mức kiểm                                                                                                                   |
| ------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Gemini CLI          | Message, token, cache, một số trường nullable   | `T/adapters.py:26–90`; `T/contract.py:186–191`; `tests/test_gemini_adapter.py:36–69`. Có parser và test synthetic                        |
| Command Code 1.88.2 | Assistant entry, input/output, session          | `T/commandcode.py:58–78,129`; `T/report.py:231,235,242`. **Fixture-only**, chưa có phiên thật đối chiếu                                  |
| OpenCode 1.19.5     | Finished assistant message, step, session, fork | `T/opencode.py:194–212,239–340`; `tests/test_p25_opencode.py:130–196`. Có vài ca live theo `T/report.py:232–235`, chưa đủ mọi trường hợp |
| Claude Enterprise   | Token theo actor/ngày                           | Có adapter và fixture, tôi chưa xác minh live                                                                                            |
| Antigravity IDE     | Bước đọc được từ transcript                     | Có code thật, thiếu oracle hoàn chỉnh                                                                                                    |
| BE upload           | HTTP request, retry, lỗi và trạng thái          | `tests/test_be_uploader.py:33–55` dùng `FakeBe`; chưa phải bằng chứng chạy cùng NestJS thật                                              |

**Kết luận phần Tool:** có thể chứng minh Tool có khả năng thu và phân tích. Không thể từ việc có parser hoặc unit test mà suy ra đã đo chính xác toàn bộ usage của một seat.

---

# 2. LUỒNG GỬI HIỆN CÓ

## 2.1. Hai pipeline đang tồn tại

Đây là phát hiện kiến trúc quan trọng nhất phía Tool.

| Pipeline             | Thành phần                                                                   | Mục đích                                          |
| -------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------- |
| Prototype theo event | `reader.py`, `store.py`, `contract.py`, `transport.py`                       | Checkpoint, event ledger, revision, outbox, retry |
| Tích hợp Backend     | `be_uploader.py`, `report.py`, `be_batch.py`, `be_status.py`, `be_client.py` | Dựng lại báo cáo rồi gửi tổng hợp theo ngày       |

`T/store.py:27–36,68–145` có bảng event/outbox thật. Nhưng `be-upload` gọi `collect_report_data`, sau đó `build_days` và `build_snapshots`.

Bằng chứng: `T/be_uploader.py:163–216`; `T/report.py:726–785`.

**Hệ quả:** không được mô tả rằng `be-upload` đã có hàng đợi SQLite bền vững chỉ vì repo tồn tại `store.py`.

## 2.2. Trình tự thực tế

### Bước 1 — IT đăng ký và giao máy

IT tạo lần đăng ký thiết bị cho người giữ, lưu bản ký BM-06 và ghi nhận cài collector.

Điều kiện xác nhận:

- Registration còn hiệu lực.
- Collector đã cài.
- Có bản ký.
- Có thông báo hiện hành.
- Phiên bản thông báo phù hợp.

Bằng chứng: `B/devices/acknowledgement/acknowledgement.policy.ts:23–32`.

### Bước 2 — IT tạo mã ghi danh

`POST /api/v1/device-registrations/{id}/enrollment-codes`

- Mã hiệu lực 24 giờ.
- AI collector dùng đúng một lần.
- BE lưu dạng băm.
- Registration phải có bản ký.

Bằng chứng: `B/devices/credential/credential.policy.ts:4–11`; `credential.dto.ts:14–28`; `enrollment/credential-enrollment.service.ts:49–91`; `openapi.json:78599`.

### Bước 3 — Tool đổi mã lấy credential

`POST /api/v1/device-enrollments`

Tool gửi body:

```json
{
  "enrollmentCode": "<mã ghi danh>"
}
```

Kèm `Idempotency-Key` ngẫu nhiên dài 43 ký tự base64url, được lưu trước khi gọi.

BE trả `token` và `expiresAt`.

Nếu mất phản hồi, cùng mã và cùng key có thể cấp lại secret cho credential chưa dùng. Sau khi credential đã sử dụng hoặc bị thu hồi, key cũ không tiếp tục cấp lại.

Bằng chứng: `T/be_uploader.py:53–83`; `T/be_credential.py:31–33`; `B/devices/credential/enrollment/credential-enrollment.service.ts:107–159`.

### Bước 4 — Chính người giữ máy xác nhận

`POST /api/v1/me/device-registrations/{id}/acknowledgements`

BE ghi thời điểm xác nhận, phiên bản thông báo và audit.

Bằng chứng: `B/devices/acknowledgement/acknowledgement.service.ts:45–94`; `openapi.json:78169`.

Cần phân biệt xác nhận này với việc tick chọn tài khoản trên Desktop. Hai thao tác đang phục vụ hai mục đích khác nhau.

### Bước 5 — Tool lấy phiên

`GET /api/v1/device-session`

Ví dụ cấu trúc dựa trên fixture `tests/test_be_uploader.py:14–20`:

```json
{
  "state": "ACTIVE",
  "expiresAt": "2027-02-01T00:00:00Z",
  "timezone": "Asia/Bangkok",
  "acceptFromAt": "2026-11-03T00:00:00Z",
  "acceptUntilAt": null,
  "allowlist": {
    "version": 1,
    "entries": [
      { "kind": "AI_TOOL", "key": "CODEX" },
      { "kind": "AI_TOOL", "key": "CLAUDE_CODE" }
    ]
  }
}
```

| Trạng thái                 | Hành vi của `be-upload`                  |
| -------------------------- | ---------------------------------------- |
| `ACTIVE`                   | Đọc nguồn, dựng và gửi lô                |
| `AWAITING_ACKNOWLEDGEMENT` | Dừng, exit 5                             |
| `COLLECTION_STOPPED`       | Xóa upload state, giữ credential, exit 4 |
| Trạng thái không biết      | Dừng vì lỗi hợp đồng                     |

BE xác định `acceptFromAt` bằng mốc muộn hơn giữa ngày xác nhận và giới hạn nhìn lại 6 tháng.

Tool tự giới hạn thêm cửa sổ 7 ngày địa phương.

Bằng chứng: `T/be_uploader.py:170–198`; `T/be_batch.py:23–39`; `B/devices/credential/session/credential-session.policy.ts:20–35`.

### Bước 6 — Xoay token

`POST /api/v1/device-session/rotations`

Body `{}`.

| Tham số                   | Hiện tại                                               |
| ------------------------- | ------------------------------------------------------ |
| Tuổi thọ credential       | 90 ngày                                                |
| Tool chủ động xoay        | Khi còn dưới 7 ngày                                    |
| Secret cũ                 | Tối đa 24 giờ hoặc tới lần đầu dùng secret mới         |
| Mất phản hồi sau khi xoay | Có thể thử lại bằng secret cũ trong thời gian cho phép |

Bằng chứng: `T/be_uploader.py:112–126`; `B/devices/credential/credential.policy.ts:4–8,58–68,86–97`.

### Bước 7 — Đọc dữ liệu và gửi

Tool lấy timezone BE, áp cửa sổ, gọi thu thập với `include_conversations=False`, dựng hai payload riêng.

1. `POST /api/v1/ai-usage-batches`
2. `POST /api/v1/ai-tool-status-snapshots`

BE có cả hai route tại `openapi.json:85611,86244`.

---

## 2.3. Payload usage thật

Dưới đây là payload dựng từ fixture có sẵn, theo `tests/test_be_uploader.py:14–30,124–135` và `T/be_batch.py:42–86`.

```json
{
  "generatedAt": "2026-11-05T09:00:00+00:00",
  "days": [
    {
      "date": "2026-11-03",
      "tools": [
        {
          "tool": "CODEX",
          "coverage": "COVERED",
          "responses": 0,
          "totalTokens": 0
        }
      ]
    },
    {
      "date": "2026-11-04",
      "tools": [
        {
          "tool": "CODEX",
          "coverage": "COVERED",
          "responses": 2,
          "totalTokens": 20
        }
      ]
    },
    {
      "date": "2026-11-05",
      "tools": [
        {
          "tool": "CODEX",
          "coverage": "PARTIAL",
          "responses": 0,
          "totalTokens": 0
        }
      ]
    }
  ]
}
```

**Một điểm fixture đang che mất:** ngày 03/11 trong fixture có `acceptFromAt` lúc 00:00 UTC, tức 07:00 tại Bangkok. Nếu gửi đúng payload trên sang BE thật, ngày đầu bị `INVALID_COVERAGE` do chưa được quan sát trọn ngày. Fake BE trong test không kiểm điều kiện này.

Luồng tạo report thật có hàm tính coverage ngày biên, nên đây là sự thiếu nhất quán của fixture, chưa đủ để kết luận production luôn sai.

Bằng chứng: `T/report.py:276–287`; `B/usage/ai-usage/ai-usage-day.policy.ts:64–84`.

## 2.4. Đối chiếu từng trường usage

DTO thật: `B/usage/ai-usage/ai-usage.dto.ts:7–55`.

| Trường                                         | Tool gửi                                  | BE nhận                               | Khớp/lệch         | Hậu quả                                        |
| ---------------------------------------------- | ----------------------------------------- | ------------------------------------- | ----------------- | ---------------------------------------------- |
| `generatedAt`                                  | ISO datetime UTC có offset                | ISO datetime có offset                | Khớp              | Dùng chọn bản dựng mới hơn                     |
| `days`                                         | Array, tối đa 7 ngày                      | Array 1–14 ngày                       | Khớp một phần     | BE rộng hơn QĐ hiện hành                       |
| `days[].date`                                  | `YYYY-MM-DD` theo timezone phiên          | Business date, không trùng            | Khớp              | Phải giữ đúng ngày tổ chức                     |
| `tools`                                        | Danh sách công cụ đã lọc                  | 1–10, không trùng key                 | Khớp              | Tool bỏ ngày không còn công cụ                 |
| `tool`                                         | `CODEX`, `CLAUDE_CODE`, `ANTIGRAVITY_CLI` | Ba enum tương ứng                     | Khớp              | Hỗ trợ đúng ba khóa                            |
| `coverage`                                     | `COVERED`, `PARTIAL`, `NOT_OBSERVABLE`    | Ba enum tương ứng                     | Khớp              | BE kiểm thêm tính hợp lệ theo thời gian        |
| `responses`                                    | Integer không âm                          | Integer 0–1.000.000                   | Có chênh giới hạn | Tool chưa thấy giới hạn riêng 1 triệu ở mapper |
| `totalTokens`                                  | Integer không âm                          | Integer tới `Number.MAX_SAFE_INTEGER` | Khớp thông thường | Cần test tràn khi gộp nguồn                    |
| `deviceId`                                     | Không gửi trong body                      | Suy từ credential                     | Khớp              | Tránh client tự chọn máy                       |
| `registrationId`                               | Không gửi                                 | Suy từ credential                     | Khớp              | Phân biệt lần giữ máy                          |
| `employeeId`                                   | Không gửi                                 | Suy từ registration khi đọc evidence  | Khớp kỹ thuật     | Có nguy cơ gán nhầm tài khoản cá nhân          |
| `applicationId`                                | Không gửi                                 | BE ánh xạ allowlist theo ngày         | Khớp              | Cần cấu hình ứng dụng đúng                     |
| `timezone`                                     | Không gửi trong batch                     | BE dùng timezone tổ chức              | Khớp              | Phụ thuộc timezone phiên chính xác             |
| `accountRef`, email, tenant                    | Không gửi                                 | Không có trong DTO                    | Chưa hỗ trợ       | Thêm trực tiếp sẽ bị strict schema từ chối     |
| `sessionCount`, client, model, token breakdown | Không gửi                                 | Không có trong DTO                    | Đúng giai đoạn 1  | Không dùng để phân tích sâu ở BE               |

### Một ca biên cần test thêm

`T/be_batch.py:77–81` gộp nhiều source của cùng tool bằng cách cộng số, lấy coverage yếu nhất.

Nếu một nguồn trả `NOT_OBSERVABLE, 0, 0`, nguồn kia có 2 response, kết quả có thể là `NOT_OBSERVABLE, 2, ...`. BE từ chối cả ngày.

`T/report.py:667–677` đã ngăn khai trùng cùng kho hoặc kho lồng nhau, nhưng chưa loại trừ mọi cấu hình nhiều nguồn độc lập cùng provider.

Bằng chứng: `tests/test_be_batch.py:80–84`; `B/usage/ai-usage/ai-usage-day.policy.ts:79–84`.

---

## 2.5. Payload trạng thái và hạn mức thật

Dựng từ `tests/test_be_uploader.py:23–27` và `T/be_status.py:36–87`.

```json
{
  "snapshots": [
    {
      "tool": "CODEX",
      "observedAt": "2026-11-05T08:59:00Z",
      "auth": {
        "status": "LOGGED_IN"
      },
      "quota": {
        "status": "OK",
        "windows": [
          {
            "code": "PRIMARY",
            "usedPercent": 9,
            "resetsAt": null
          }
        ]
      }
    }
  ]
}
```

DTO thật: `B/usage/tool-status/tool-status.dto.ts:6–50`.

| Trường                       | Tool gửi                                              | BE nhận                | Kết luận                     |
| ---------------------------- | ----------------------------------------------------- | ---------------------- | ---------------------------- |
| `snapshots`                  | Tối đa 20                                             | 1–20                   | Khớp                         |
| `tool`                       | Ba khóa AI                                            | Cùng enum              | Khớp                         |
| `observedAt`                 | ISO datetime                                          | ISO datetime có offset | Khớp                         |
| `auth.status`                | `LOGGED_IN`, `LOGGED_OUT`, `UNKNOWN`, `NOT_SUPPORTED` | Cùng enum              | Khớp                         |
| `quota.status`               | `OK`, `FAILED`, `NOT_SUPPORTED`                       | Cùng enum              | Khớp                         |
| `windows`                    | Gộp theo mã cửa sổ                                    | Tối đa 3               | Khớp với ba adapter hiện tại |
| `code`                       | Theo từng provider                                    | Enum theo tool         | Khớp                         |
| `usedPercent`                | Integer 0–100                                         | Integer 0–100          | Khớp                         |
| `resetsAt`                   | ISO datetime hoặc null                                | ISO datetime hoặc null | Khớp                         |
| Email, plan, credit, version | Không gửi                                             | Không nhận             | Đúng QĐ-101e                 |

Mã cửa sổ:

- Codex — `PRIMARY`, `SECONDARY`.
- Claude — `SESSION`, `WEEKLY_ALL`, `WEEKLY_MODEL`.
- Antigravity — `FIVE_HOUR`, `DAILY`, `WEEKLY`.

Tool chuyển phần trăm còn lại của agy thành phần trăm đã dùng. Với version chưa kiểm chứng, quota được gửi `NOT_SUPPORTED`, không gửi giá trị chưa kiểm chứng.

Bằng chứng: `T/be_status.py:14–64`; `B/usage/tool-status/tool-status.policy.ts:10–14,53–60`.

**Điểm cần lưu ý:** BE có cổng cho phép nhận status, nhưng session hiện không trả cờ `toolStatusAcknowledged` cho Tool. Tool có thể đã đọc quota rồi mới bị BE từ chối gửi bằng HTTP 403.

---

## 2.6. Gửi lại, chống trùng và mất mạng

| Tình huống                            | Hành vi hiện tại                                          |
| ------------------------------------- | --------------------------------------------------------- |
| Gửi lại cùng nội dung                 | BE trả `UNCHANGED`, không cộng thêm                       |
| Bản cũ đến sau                        | Không ghi đè bản có `generatedAt` mới hơn                 |
| Cùng thời điểm, nội dung khác         | SQL hiện cho phép ghi đè                                  |
| Lô mới bỏ sót một tool                | Dòng cũ của tool đó vẫn còn                               |
| Tool không thuộc allowlist ngày đó    | Bỏ tool đó, chỉ từ chối cả ngày nếu không còn tool hợp lệ |
| `413`                                 | Chia đôi lô một lần                                       |
| `429`, lỗi mạng, HTTP 5xx             | Exit 6, giữ credential                                    |
| Ngày `REJECTED` trong HTTP thành công | Đếm theo lý do                                            |
| `401 REVOKED/EXPIRED`                 | Xóa credential và upload state                            |
| `403 COLLECTION_STOPPED`              | Giữ credential, xóa upload state                          |
| `403 NOT_ACKNOWLEDGED`                | Dừng                                                      |
| `403 TOOL_STATUS_NOT_ACKNOWLEDGED`    | Bỏ phần status, giữ kết quả usage                         |

Khóa chống trùng hiện tại:

| Bảng BE                 | Khóa duy nhất                          |
| ----------------------- | -------------------------------------- |
| `ai_usage_days`         | `(registration_id, tool, usage_date)`  |
| `tool_status_snapshots` | `(registration_id, tool, observed_at)` |

Bằng chứng: `prisma/models/usage.prisma:90–126`; `B/usage/ai-usage/ai-usage.repo.ts:66–94`; `B/usage/tool-status/tool-status.repo.ts:32–40`; `T/be_uploader.py:27–40,129–153,205–216`.

### Ba khoảng trống đáng xử lý

**1. Gửi bù chưa bền vững.**

`be-upload-state.json` chỉ lưu `lastRunAt` và `results`. Chưa có checkpoint xác nhận thành công cho từng ngày/tool.

Nếu máy mất mạng 12 ngày, cửa sổ chạy lại hiện chỉ đọc 7 ngày gần nhất. Có thể mất 5 ngày cũ.

**2. Cùng timestamp nhưng khác nội dung.**

Tool tạo `generatedAt` chính xác tới giây. SQL dùng điều kiện `<=` khi nội dung khác.

Hai lượt dựng cùng giây, nội dung khác nhau có thể phụ thuộc thứ tự đến. Nên quy định trường hợp bằng timestamp nhưng khác hash trước khi mở rộng.

**3. Ngày bị từ chối có thể nằm trong một lượt báo thành công.**

Tool vẫn ghi `uploaded: true` khi HTTP thành công và có ngày `REJECTED`. Desktop có thể chỉ nhìn exit code.

Do đó tiêu chí nghiệm thu phải kiểm `results[]`, không chỉ kiểm ứng dụng báo gửi thành công.

Bằng chứng: `T/be_uploader.py:144–153,200–217`; `tests/test_be_uploader.py:157–176,236–256`.

---

## 2.7. Scheduler và xác nhận Desktop

Repo đã có scheduler thật:

- `scripts/install_schedule.ps1:12–15` — 17:00 UTC+07:00, chạy mỗi ngày, `StartWhenAvailable=true`.
- `scripts/scheduled_upload.ps1:16–44` — gọi Desktop hoặc launcher nguồn.
- `tests/test_schedule.py:38–90` — có test cho hai đường chạy.

Tuy nhiên:

- Desktop đang có cơ chế xác nhận theo từng lượt.
- Lệnh `desktop-upload` chuyển vào cửa sổ điều khiển.
- Bản đóng gói không cho chạy tùy ý `be-upload` ngoài cơ chế này.
- Đường chạy source có thể tạo report trước rồi mới gọi BE.

Bằng chứng: `T/desktop_requests.py:1,27–68`; `T/desktop_cli.py:56–75`; `T/desktop.py:144–146`.

**Đây là lý do BL-#27/T-1 vẫn còn đúng**, dù lịch 17:00 đã tồn tại.

## 2.8. Dừng thu và đổi người giữ máy

### Trường hợp người giữ yêu cầu dừng

BE cho phép gửi tới khi IT xử lý hoàn tất. Sau đó:

- Credential vẫn còn.
- Registration chuyển sang dừng.
- Cổng nhận từ chối.
- Nếu bật lại cần xác nhận mới.

Bằng chứng: `B/devices/stop-request/stop-request-completion.service.ts:22–23,44–70`; `B/devices/registry/registry.repo.ts:330–344`; QĐ:1056.

### Khoảng trống nghiêm trọng trên Desktop

`T/desktop_worker.py:558–568` có nhánh khi BE từ chối trước lúc thu thập, Desktop vẫn chạy `_refresh_once()` để giữ hành vi báo cáo cục bộ.

Điều này còn được test chủ động tại `tests/test_desktop_integration.py:142–145`.

Như vậy:

- `be-upload` đơn lẻ có chặn đọc nguồn khi phiên không active.
- Toàn bộ ứng dụng Desktop chưa bảo đảm dừng thu cục bộ.
- Hook agy, Claude OTel, tài khoản snapshot có lifecycle riêng.

**BL-#32 là vấn đề thật, cần ưu tiên trước khi chạy trên máy công ty có dữ liệu người dùng.**

### Trường hợp đổi người giữ máy

BE thực hiện kết thúc registration cũ rồi tạo registration mới. Credential cũ bị thu hồi.

Bằng chứng: `B/devices/lifecycle/holder-change.service.ts:62–100`; `B/devices/registry/registration-end.service.ts:40–77`.

Tuy nhiên, phía Tool cần ngăn:

- Tái sử dụng snapshot của người cũ.
- Dùng lịch sử cùng ngày trước thời điểm xác nhận mới.
- Tiếp tục ghi hook theo account cũ.
- Gửi bù ngày của registration cũ bằng credential mới.

Đặc biệt, `be-upload` hiện lưu credential và kết quả, chưa có định danh registration ổn định trong response phiên để ràng buộc toàn bộ trạng thái cục bộ.

---

# 3. NGHIỆP VỤ MF-5 CẦN GÌ

## 3.1. MF-5 chưa có luật thu hồi dựa trên lượng token thấp

Điểm này cần thống nhất ngay từ tên Đợt 5.

MF-5 hiện đánh giá **chưa từng sử dụng hoặc đã ngừng sử dụng**, dựa trên ngày hoạt động, cửa sổ bằng chứng và ngưỡng thời gian.

Một người sử dụng 100 token và một người sử dụng 100.000 token trong cùng ngày đều có thể được coi là hoạt động.

`QĐ-101c` quy định ít nhất một response/bước trong ngày là hoạt động. Tổng token chỉ để hiển thị.

Bằng chứng: QĐ:1052; BRD:902–914; `B/usage/usage-evidence/usage-evidence.repo.ts:210–218`.

Nếu Owner muốn phát hiện **dùng rất ít nhưng vẫn dùng hằng ngày**, đó là nghiệp vụ mới, cần định nghĩa riêng.

## 3.2. Bốn nhóm ghost seat

| Nhóm | Ý nghĩa                          | Có cần Tool?                      |
| ---- | -------------------------------- | --------------------------------- |
| G1   | Seat trống, chưa gán             | Không                             |
| G2   | Seat của người đã nghỉ việc      | Không                             |
| G3   | Seat đã gán, chưa từng hoạt động | Tool chỉ bổ sung bằng chứng dương |
| G4   | Seat đã gán, từng dùng rồi ngừng | Tool chỉ bổ sung bằng chứng dương |

Nguồn: `Requiments/mainflows.md:1074–1087`; `Diagrams/specs/MF-5.json:60,148`; `B/optimization/usage-rules/usage-rules.service.ts:22–25`.

## 3.3. Điều kiện đánh giá G3/G4

BE hiện có các nhóm kiểm tra tương ứng:

1. Gói thuộc phạm vi xét theo seat.
2. Không phải tài khoản máy.
3. Người giữ không nghỉ dài, không bàn giao hoặc thuộc ca loại trừ điều chuyển.
4. Seat đã dùng được và qua ân hạn mới cấp, mặc định 14 ngày.
5. Đủ số ngày bao phủ tính từ khi seat dùng được.
6. Nguồn bằng chứng còn đủ mới.
7. Không còn miễn trừ.
8. Không tạo trùng khuyến nghị hoặc thu hồi đang xử lý.

Quyền có thời hạn còn không quá một tháng được để hết hạn theo quy tắc hiện hành.

Bằng chứng:

- `Requiments/mainflows.md:1101–1110,1127–1130`.
- `B/optimization/usage-rules/usage-gates.policy.ts:54–81,91–112,134–159`.
- `B/optimization/usage-rules/usage-rules-seat.service.ts:90–141,228–246`.
- QĐ:835.

### Ngưỡng mặc định

| Mức         | Điều kiện                       | Xử lý                     |
| ----------- | ------------------------------- | ------------------------- |
| Theo dõi    | 30–59 ngày                      | IT xem, có cơ chế đẩy sớm |
| Cần xem xét | 60–89 ngày                      | Trưởng phòng quyết        |
| Cần xử lý   | Từ 90 ngày hoặc G3 đủ điều kiện | Khuyến nghị ưu tiên cao   |

Ngưỡng ứng dụng được ưu tiên hơn ngưỡng tổ chức và mặc định.

Code còn có cổng yêu cầu số ngày bao phủ đạt ngưỡng _Cần xem xét_. Vì thế nguồn chỉ mới thu 7 ngày không thể tự tạo một khuyến nghị ở cấu hình mặc định.

Bằng chứng: `B/optimization/usage-rules/usage-assessment.policy.ts:5–31,102–125`; `usage-rules-seat.service.ts:231–246`; EP-10.md:129–130.

## 3.4. Tool và vendor được trộn như thế nào

Đường đọc xuyên module hiện tại:

1. `UsageEvidenceApi.evidenceFor()`.
2. `UsageEvidenceService` nạp nguồn vendor và collector.
3. `UsageRulesContextService` lấy Assignment và khoảng dùng được.
4. `UsageRulesSeatService` đánh giá từng seat.
5. `UsageAssessmentPolicy` hợp nhất ngày hoạt động.
6. `GhostSeatService` lưu khuyến nghị.
7. `DecisionRoutingService` phân vào hàng trưởng phòng.

Bằng chứng: `B/usage/public/usage-evidence.api.ts:6–23`; `B/usage/usage-evidence/usage-evidence.service.ts:35–55`; `B/optimization/usage-rules/usage-rules-context.service.ts:72–99`; `usage-rules-seat.service.ts:118–169`.

### Quy tắc kết hợp hiện hành

| Nguồn                                       | Chứng minh đã dùng           | Chứng minh không dùng     |
| ------------------------------------------- | ---------------------------- | ------------------------- |
| Collector có response                       | Có, theo quan sát máy        | Không                     |
| Collector không có response                 | Không có bằng chứng dương    | Không                     |
| Collector thiếu log/offline                 | Không                        | Không                     |
| Vendor `POSITIVE_ONLY`                      | Có                           | Không                     |
| Vendor chỉ có danh sách thành viên          | Có tên trong roster          | Không                     |
| Vendor `POSITIVE_AND_NEGATIVE` đủ điều kiện | Có                           | Có, trong cửa sổ hợp lệ   |
| Vendor quá cũ                               | Vẫn giữ ngày hoạt động dương | Không dùng để kết luận âm |
| Collector quá cũ                            | Vẫn giữ ngày hoạt động dương | Không                     |

Nguồn vendor có chức năng kết luận âm phải hỗ trợ ngày hoạt động cuối, sự kiện hoặc `ACTIVE_IN_WINDOW`.

Tuổi nguồn tính từ cuối cửa sổ bao phủ:

- Vendor quá 7 ngày thì stale.
- Collector quá 14 ngày thì stale.

Bằng chứng: `B/usage/usage-evidence/usage-evidence.policy.ts:9–43`; `B/usage/vendor-source/vendor-source.policy.ts:116–133`; `B/optimization/usage-rules/usage-gates.policy.ts:91–112`; QĐ:798.

### Cách đếm ngày

BE hợp các khoảng bao phủ đủ điều kiện, cắt từ `usableOn`, loại ngày nghỉ dài và không cộng trùng ngày giao nhau.

Ví dụ:

- Nguồn hãng bao phủ tháng 6 và tháng 8.
- Ngày hoạt động cuối 10/6.
- Tháng 7 không có bằng chứng bao phủ.

Số ngày không hoạt động được tính là 20 + 31 = 51 ngày. Tháng 7 bị bỏ qua.

Nếu collector có response ngày 25/8, ngày hoạt động cuối chuyển thành 25/8.

Bằng chứng: `B/optimization/usage-rules/usage-assessment.policy.ts:44–85,97–125,175–189`.

## 3.5. ChatGPT Business là ứng viên phù hợp nhất cho thử nghiệm

Theo `QĐ-131a`:

- Members cung cấp danh sách thành viên.
- User leaderboard cung cấp hoạt động trong cửa sổ.
- Ghép hai báo cáo cùng ngày cuối.
- Ghi rõ định nghĩa hoạt động lỏng.
- Leaderboard có thể cung cấp bằng chứng âm sau khi đủ điều kiện.

BE đã có:

- `rosterImportId`.
- Kiểm tra roster đúng loại, cùng ứng dụng, đã hoàn thành và cùng `coverageTo`.
- Dòng có số lượng vượt ngưỡng được ghi `VALUE` tại cuối cửa sổ.
- `K1` không nhận kết luận âm từ `ACTIVE_IN_WINDOW`.

Bằng chứng: QĐ:825–826; `B/usage/vendor-import/preview/vendor-import-preview.service.ts:55–63`; `confirmation/vendor-import-confirmation.policy.ts:16–24`; `parse/vendor-import-parse.policy.ts:219–235`; `B/optimization/usage-rules/usage-rules-seat.service.ts:128–131`.

Có test integration trong `test/integration/usage/chatgpt-active-window.integration-spec.ts:17,42,76,105,133`.

Hai điều kiện phải giữ:

- Ngày cuối cửa sổ là mốc đại diện, không khẳng định đó là ngày dùng thực tế.
- Mọi dữ liệu phải thuộc cùng workspace. Đây chính là giới hạn BL-#22.

## 3.6. Các trường hợp thực tế dễ kết luận sai

| Tình huống                                      | Hệ quả với code hiện tại                                                       | Hướng xử lý đề xuất                                                         |
| ----------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Dùng Codex Plus cá nhân trên máy công ty        | Response có thể được gắn cho người giữ máy và làm seat công ty có vẻ đang dùng | Giữ nhãn P-05, chưa khẳng định đúng account                                 |
| Một người có hai máy công ty                    | Có dữ liệu từ hai registration                                                 | Hợp tập ngày, tránh nhân đôi token toàn account                             |
| Một máy đổi người giữ                           | BE có hai registration                                                         | Tách state theo lần giữ và thời điểm xác nhận                               |
| Máy dùng chung đồng thời                        | Registration hiện không đủ phân biệt người thao tác thực tế                    | Loại khỏi suy luận theo người nếu chưa có cơ chế đủ tin cậy                 |
| Nhân viên không có máy công ty                  | Không có dữ liệu collector                                                     | Vẫn đánh giá bằng vendor đủ điều kiện                                       |
| Dùng ChatGPT trên web                           | Log Codex local có thể bằng 0                                                  | Dựa vào nguồn vendor phù hợp                                                |
| Dùng Claude web                                 | Không có trong Claude Code history                                             | Không kết luận vắng từ log Claude Code                                      |
| Dùng IDE agy                                    | Không nằm trong batch hiện tại                                                 | Ghi nhận vùng không quan sát                                                |
| Máy mất mạng hoặc xóa log                       | Thiếu lịch sử                                                                  | Giữ gap, không thêm ngày không sử dụng                                      |
| Thay đổi timezone                               | Có thể lệch ngày giữa máy, BE, hãng                                            | Tách ngày tổ chức và bucket ngày hãng, không tự đổi ngày khi thiếu timezone |
| Cùng ứng dụng có nhiều workspace                | Một roster có thể bị áp cho seat ở workspace khác                              | BL-#22, cần scope workspace                                                 |
| Cùng người có nhiều loại seat của cùng ứng dụng | Evidence đang lấy theo application + employee                                  | Cần phân biệt đúng entitlement/workspace nếu mở rộng account                |

## 3.7. Những điểm lệch nghiệp vụ đã tìm thấy trong BE

### A. Ngày có 0 response vẫn đánh dấu người đã xuất hiện — ưu tiên cao

BE đọc collector với:

```typescript
active: row.responses > 0;
```

Sau đó tạo evidence:

```typescript
activeDates: distinctSorted(
  observed.filter((day) => day.active).map((day) => day.date)
),
appeared: observed.length > 0
```

Bằng chứng: `B/usage/usage-evidence/usage-evidence.repo.ts:210–218`; `usage-evidence.service.ts:155–176`.

Xét ca:

- Vendor đủ dữ liệu nhưng nhân viên chưa từng có hoạt động.
- Tool trên máy có ngày `COVERED`, `responses=0`.
- `appeared=true`, dù không có ngày hoạt động.

`assessUsage` dùng `!lastActiveDate && !appeared` để phân loại G3, nên ca này có thể chuyển từ G3 thành G4.

Nghiêm trọng hơn, `unmatchedGateOf` dùng `!appeared` khi chặn danh tính chưa khớp. Một snapshot 0 response có thể làm thay đổi kết quả cổng này.

Bằng chứng: `B/optimization/usage-rules/usage-assessment.policy.ts:110–125,181–189`; `usage-gates.policy.ts:119–131`.

**Khuyến nghị:** xác nhận lại ý nghĩa `appeared` cho collector. Tôi đề xuất chỉ sử dụng bằng chứng dương thực sự để ghi nhận sự xuất hiện từ collector AI.

Đây là phát hiện cần đưa vào SPEC Đ5, kể cả khi chưa triển khai kênh tài khoản.

### B. Gán account cá nhân cho seat công ty

Evidence collector được nối theo `registrationHolders`, sau đó theo `employeeId`. Không có bước xác minh tenant/account AI.

Bằng chứng: `B/usage/usage-evidence/usage-evidence.service.ts:115–173`.

Điều này phù hợp với giới hạn bằng chứng theo máy của giai đoạn 1 nhưng có thể tạo **âm tính giả** cho MF-5, tức seat công ty thực sự bỏ không nhưng hệ thống không phát hiện.

### C. Màn trưởng phòng chưa nhận đủ siêu dữ liệu theo QĐ

Snapshot nội bộ có:

- `matchMethod`.
- `confidence.reasons`.
- `labels`, gồm P-05.
- `activityDefinition`.
- Độ cũ nguồn.

Nhưng `headEvidenceOf` chỉ trả một phần. DTO còn ghi rõ loại các trường nêu trên.

Bằng chứng:

- `B/optimization/usage-rules/usage-evidence-snapshot.policy.ts:26–41,51–73`.
- `B/optimization/ghost-seat/ghost-seat-state.policy.ts:155–175`.
- `B/optimization/decision/decision.dto.ts:73–75`.
- `decision-queue.service.ts:90–104`.

Trong khi QĐ:800 và EP-10.md:153,176 yêu cầu siêu dữ liệu và nhãn P-05.

**Đề xuất:** xử lý ở API hàng đợi trưởng phòng trước nghiệm thu NEW-03. Không mở token, email hay chi tiết usage cho trưởng phòng.

### D. Nhãn P-05 và mức tin cậy chưa cùng một cách xác định

Code tạo `P-05` khi ứng dụng có bất kỳ nguồn collector. Code hạ mức tin cậy dựa trên `person.inCollector`.

Một người không có dữ liệu collector vẫn có thể nằm trong khuyến nghị dùng snapshot chứa nguồn collector của người khác cùng ứng dụng.

Bằng chứng: `usage-rules-seat.service.ts:353–365`; `usage-evidence-snapshot.policy.ts:38–41`; `confidence.policy.ts:37–50,98–105`.

Cần chốt nhãn và hạ mức theo bằng chứng thực sự tham gia đánh giá seat nào.

### E. Dữ liệu collector mới chưa kích hoạt phủ định tức thời như import vendor

BE có listener khi confirm vendor import, có thể đóng khuyến nghị chưa quyết hoặc đánh cờ khi đã quyết. Tôi chưa thấy listener tương đương phát từ `AiUsageBatchService`.

Bằng chứng: `B/optimization/usage-rules/usage-import.listener.ts:11–23`; `usage-negation.service.ts:20–50`; `B/usage/ai-usage/ai-usage-batch.service.ts:103–122`.

Nếu nhân viên sử dụng trở lại sau lần quét, Tool gửi thành công và trưởng phòng quyết trước lần quét kế tiếp, cần kiểm soát nguy cơ quyết theo bằng chứng cũ.

### F. User Story còn cách diễn đạt dễ hiểu sai

EP-10.md:129 có ví dụ thêm bằng chứng vendor xác nhận giữ seat thì có thể sinh khuyến nghị. Code hiện yêu cầu nguồn đủ khả năng kết luận âm và đủ bao phủ.

Không nên diễn giải rằng chỉ cần Members cộng với sự im lặng của Tool là đủ. `QĐ-119b`, `QĐ-101c` và BRD:918–923 có thẩm quyền cao hơn.

---

# 4. KHOẢNG TRỐNG THEO BACKLOG

Nguồn đối chiếu: BE `docs/reviews/backlog/TONG-HOP-VIEC.md:132–151`; `BACKLOG.md:63,68–84,98`.

Ước lượng dưới đây là đánh giá kiến trúc, chưa phải cam kết thời gian.

- **S:** khoảng nửa đến một ngày công.
- **M:** khoảng 2–3 ngày công.
- **L:** từ 4 ngày công, thường có thay đổi xuyên module hoặc migration.

Cột _Trước demo_ được đánh giá theo lát cắt Đ5A đề xuất ở phần 7.

| BL         | Hiện trạng kiểm tra hôm nay                                                                                                          | Phụ trách    | Trước demo                                                   | Cỡ                      | Phụ thuộc                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------ | ------------------------------------------------------------ | ----------------------- | ------------------------------------------------ |
| **#22**    | Còn đúng. `UsageSource` theo application, chưa theo workspace. Roster cũng chỉ so application                                        | BE + Docs    | Có nếu nhiều workspace. Có thể giới hạn pilot một workspace  | L                       | Catalog workspace, nguồn, import, evidence, seat |
| **#27**    | Đúng một phần. Có lịch 17:00, xác nhận theo lượt, upload 7 ngày. Thiếu T-1 đứng, T-2 14 ngày, T-3                                    | Tool         | T-1 nếu cần unattended. T-2 nên làm. T-3 sau                 | L                       | #28, #29, notice                                 |
| **#28**    | Còn đúng. Chưa thấy route/bảng/cờ account                                                                                            | BE           | Sau nếu dùng giai đoạn 1                                     | L                       | #22, #29, bảo mật, migration                     |
| **#29**    | Còn đúng. Có thêm nhóm creator nhưng chưa chứng minh account tại response                                                            | Owner + Tool | Chốt nếu mở T-3                                              | S nghiên cứu quyết định | Phạm vi Codex                                    |
| **#30**    | Còn đúng. Claude ledger lưu email, tổ chức và timestamp từng request. agy lưu event                                                  | Tool         | Sau nếu tắt nguồn account không cần thiết. Trước khi bật T-3 | L                       | #31, #32, dedup, retention                       |
| **#31**    | Còn đúng. Credential JSON và dữ liệu account chưa thấy DPAPI/ACL riêng                                                               | Tool         | **Có cho máy thật**, tối thiểu bảo vệ credential             | M                       | Windows user context, đóng gói                   |
| **#32**    | Còn đúng. Desktop giữ local refresh sau BE từ chối, hook độc lập                                                                     | Tool         | **Có**                                                       | M–L                     | Session, hook, OTel, scheduler                   |
| **#33**    | Còn đúng. Job 6 tháng có, chưa thấy nhánh xóa collector theo nghỉ việc +30 ngày                                                      | BE           | Sau theo QĐ-131g, trước mở rộng production                   | M                       | Personnel, DevicesApi, retention                 |
| **#34**    | Còn đúng. Dashboard còn plan và lifetime token                                                                                       | Tool         | Nên làm trước trình diễn                                     | S                       | `report_html.py`                                 |
| **#35**    | Còn đúng. Workspace Desktop có thể tự chạy `codex logout` khi thiếu hai cửa sổ quota                                                 | Tool + Docs  | **Có nếu dùng Desktop Codex thật**                           | S                       | Chính sách readiness                             |
| **#36**    | Vẫn gửi `totalTokens`, đúng QĐ-101c                                                                                                  | Tool + BE    | Không cần thay đổi                                           | S nếu đổi hợp đồng      | QĐ mới nếu bỏ                                    |
| **#37**    | Chưa hoàn thành. HTML còn email đầy đủ, Claude Enterprise còn code. Có lọc agent bỏ chọn nhưng chưa thấy purge đầy đủ                | Tool + Docs  | Che email và hướng dẫn trước demo, phần còn lại sau          | M                       | #30–#32                                          |
| **#38**    | Còn rủi ro. Route resolve/dismiss/end mapping chưa thấy chặn tự xử lý theo danh tính đích                                            | BE + Docs    | Trước khi dùng ca tự xử lý thực tế                           | M                       | Quy tắc SoD, #22                                 |
| **#39**    | Một phần đã được QĐ làm rõ. P-05/confidence còn lệch. `Never` và Shadow IT không còn là yêu cầu sửa theo hướng cũ                    | Docs + BE    | P-05 và evidence trước demo                                  | M                       | G3/G4, queue API                                 |
| **#40**    | **Một phần đã có test.** Đã test ended subscription bằng mock, IT không usable trả null. Chưa xác minh test xuyên DB riêng cho DRAFT | BE test      | Nên bổ sung                                                  | S                       | Catalog granting                                 |
| **#41**    | Còn đúng về thiếu unit sát lớp. Có integration overdue và pause, có unit recipient policy                                            | BE test      | Sau, trừ phần thay code liên quan                            | M                       | Licensing, optimization                          |
| **#42**    | Còn đúng một phần. Có các hàm và integration. Chưa thấy unit kiểm đủ đường gọi của từng use case                                     | BE test      | Bổ sung các đường Đ5 thực sự sửa                             | M                       | #40, #41                                         |
| **#43**    | Còn đúng về chưa code. QĐ đã quyết định tính thủ công                                                                                | BE           | Sau, ngoài Đ5A                                               | M                       | PP-3, dữ liệu chi tiêu                           |
| **#57**    | Có test pause → handover → G2 thay thế, vẫn thiếu xử lý ngay theo sự kiện nghỉ việc                                                  | BE           | Sau nếu pilot không có nghỉ việc                             | M                       | Personnel event, optimization                    |
| **NEW-03** | Chưa có bằng chứng chạy thật xuyên Tool, VPS, rule và màn trưởng phòng                                                               | Nhóm         | **Bắt buộc**                                                 | M                       | Máy thử, vendor, assignment, FE, VPS             |

## 4.1. Bằng chứng cho các mục dễ đánh giá nhầm

### BL-#22 — chưa giải quyết workspace

`prisma/models/usage.prisma:255–278` có `organizationId`, `applicationId`, `name`, capability và cấu hình. Không có `workspaceId`.

`B/usage/vendor-import/confirmation/vendor-import-confirmation.policy.ts:16–24` kiểm cùng application và ngày, chưa có so sánh workspace.

`B/optimization/usage-rules/usage-rules-context.service.ts:72–95` cũng lấy evidence theo application.

Đây là vấn đề xuyên ba tầng, không thể giải quyết đầy đủ chỉ bằng việc thêm `vendorTenantRef` vào Tool.

### BL-#30–#37 — audit cũ phải cập nhật theo Tool mới

| Mục                                     | Bằng chứng hiện tại                                                   |
| --------------------------------------- | --------------------------------------------------------------------- |
| Ledger Claude còn email và organization | `T/claude_usage.py:34–36,197–199,308–311`                             |
| Credential JSON                         | `T/be_credential.py:27–49`                                            |
| Desktop vẫn refresh                     | `T/desktop_worker.py:558–568`                                         |
| Hiển thị plan                           | `T/report_html.py:456`                                                |
| Hiển thị email và lifetime              | `T/report_html.py:635–636,749,801`                                    |
| Tự logout                               | `T/desktop_accounts.py:95–115`                                        |
| Chọn agent                              | `T/desktop.py:250–266`; `tests/test_desktop_agent_selection.py:22–75` |
| Enterprise Analytics còn active path    | `T/__main__.py:205–215`                                               |

Ngoài ra `USER_GUIDE_VI.md:38` có câu Tool không upload gì. Câu này cần giới hạn rõ trong chế độ báo cáo local vì repo hiện có `be-upload` và lịch tích hợp BE.

### BL-#38 — phân biệt hai loại quyền

- Route xử lý hồ sơ vendor có cơ chế kiểm `OWN_DISCREPANCY`, với test tại `B/usage/vendor-account-review/vendor-account-decision.service.spec.ts:96–121`.
- `B/usage/identity/identity.service.ts:27–58,67–82,93–110` dùng actor cho audit nhưng chưa thấy kiểm actor so với người được gắn trên các đường tương ứng.

Đúng là còn khoảng trống theo `TV/ERRATA-2.3.md:79`. Tuy nhiên phạm vi cấm tự xử lý cần Owner xác định cho route identity vì `QĐ-114j` cho mọi IT tiếp cận danh tính chưa khớp.

### BL-#39 — không nên mở lại tất cả các mục cũ

| Phát hiện cũ                      | Đánh giá hiện tại                                   |
| --------------------------------- | --------------------------------------------------- |
| M-6 confidence collector          | Còn cần đồng bộ                                     |
| M-7 KPI-5 loại Theo dõi           | Code có quy tắc rõ, kiểm lại tài liệu               |
| Seed chưa đo lại                  | Chưa kiểm, cần thực nghiệm                          |
| M-9 P&N event log                 | Cần chứng minh đủ điều kiện QĐ-119b                 |
| M-10 `Never` bị lỗi               | Đúng QĐ-119d, IT phải để ô trống                    |
| M-11 Shadow IT không nhận từ Tool | Đã loại khỏi phạm vi sản phẩm theo QĐ-130a, QĐ-145a |

Bằng chứng: QĐ:201,817,819,942; `B/optimization/ghost-seat/ghost-seat-state.policy.ts:88–110`; TV/VERIFY-BUSINESS.md:84–86,109.

### BL-#40–#42 — có tiến triển về test

`B/usage/vendor-source/vendor-source-responsibility.service.spec.ts:25–74` đã có:

- Chủ ứng dụng.
- Chủ thuê bao còn cấp ghế.
- Thuê bao hết hiệu lực qua kết quả mock rỗng.
- IT không usable, trả `null`.
- Thuê bao của ứng dụng khác.

`B/catalog/subscription/subscription-granting.repo.ts:334–351` lọc `ACTIVE` và thời hạn.

Tôi vẫn khuyến nghị bổ sung integration thực tế DRAFT/hết hạn để tránh mock che mất sai sót query.

Các vị trí cần unit bổ sung:

- `B/usage/vendor-source/vendor-source.service.ts:80,115`.
- `B/usage/vendor-import/vendor-import.service.ts:107,218`.
- `B/usage/vendor-import/confirmation/vendor-import-confirmation.service.ts:65–70`.
- `B/optimization/decision/decision-transfer.service.ts:138–171`.
- `decision-leave.service.ts:105–127`.
- `decision.service.ts:80`.

### BL-#43 và #57

`QĐ-130g` đã nói KPI-1 tính từ chi tiêu đã ghi, bỏ phần chi ngoài quy trình do phát hiện. Không thấy cơ sở bắt buộc phải dựng lại SBF-07a để làm KPI-1.

Bằng chứng: QĐ:977; BRD:110,118–120.

Với #57, test hiện hữu còn chủ động xác nhận recommendation vẫn `PAUSED` cho tới khi G2 thay:

`test/integration/optimization/ghost-seat-leave-pause.integration-spec.ts:77–110`.

Trong khi `QĐ-131m` yêu cầu đóng ngay khi ghi nghỉ việc. Cần thêm đường sự kiện và thay kỳ vọng đúng trường hợp áp dụng, không chỉ thêm lịch chạy nhanh hơn.

---

# 5. PHƯƠNG ÁN KIẾN TRÚC CHO KÊNH THEO TÀI KHOẢN

**Phần này là nghiên cứu phương án, chưa phải hợp đồng được duyệt.**

## 5.1. Điều kiện chung trước khi chọn route

Dù chọn phương án nào cũng cần phân biệt:

| Khái niệm        | Ý nghĩa                                                  |
| ---------------- | -------------------------------------------------------- |
| Registration     | Máy đang được giao cho ai, trong thời gian nào           |
| Provider account | Tài khoản sử dụng công cụ AI                             |
| Vendor tenant    | Workspace/tổ chức của hãng                               |
| Employee         | Nhân viên bên SaaS-Sentry                                |
| Assignment       | Quyền sử dụng được cấp                                   |
| Evidence basis   | Bằng chứng từ máy, từ provider hay chỉ quan sát suy luận |

Không có quan hệ mặc định một-một giữa sáu đối tượng này.

Thiết kế cũ tại `TV/FLOWS-WALKTHROUGH.md:211–226` đề xuất COMPANY/OTHER, tenant mapping và gửi email. Đây là tài liệu định hướng cũ. `TV/SPEC-2.2.md:41,441` đã chuyển triển khai account sang sau demo.

## 5.2. Phương án A — mở rộng `POST /ai-usage-batches`

Giữ hợp đồng hiện tại, bổ sung `accounts` tùy chọn trong từng tool/day.

Ví dụ đề xuất:

```json
{
  "generatedAt": "2026-12-21T10:00:00Z",
  "days": [
    {
      "date": "2026-12-20",
      "tools": [
        {
          "tool": "CLAUDE_CODE",
          "coverage": "PARTIAL",
          "responses": 5,
          "totalTokens": 12000,
          "accounts": [
            {
              "tenantRef": "tenant-demo",
              "accountRef": "account-demo",
              "basis": "DEVICE_OBSERVED",
              "active": true
            }
          ]
        }
      ]
    }
  ]
}
```

### Lưu trữ

Giữ `ai_usage_days`, thêm bảng con dạng `collector_account_days`.

Khóa ví dụ:

```text
registrationId
+ tool
+ usageDate
+ tenantRef
+ accountRef
+ basis
```

### Ưu điểm

- Một lần gửi theo ngày.
- Có thể ghi nguyên tử usage máy và usage account.
- Dùng chung xác thực, allowlist, thời gian và cơ chế trả kết quả.
- Client cũ vẫn gửi được khi BE đã nâng cấp schema tương thích.

### Nhược điểm

- BE cũ dùng `z.strictObject`, sẽ từ chối client có trường mới.
- Một account lỗi có thể làm hỏng cả ngày của nhiều công cụ.
- Khó biểu diễn token Codex toàn tài khoản trong record theo máy.
- Quyền gửi account và quyền gửi usage thường có thể khác nhau.
- Cần xử lý việc danh sách account trong bản sửa bị thiếu một phần.
- Phải thay đổi quy tắc content hash để không bỏ qua thay đổi account khi tổng theo máy không đổi.

### Độ phức tạp

**M–L.** Có lợi khi tất cả nguồn account thực sự là thành phần của tổng usage trên máy.

Điều kiện này hiện chưa đúng với Codex.

---

## 5.3. Phương án B — route riêng `POST /ai-account-usage-batches`

Giữ nguyên hai route cũ. Kênh account có schema, cổng và retention riêng.

### Hợp đồng nghiên cứu

Ví dụ với bằng chứng account quan sát trực tiếp trên máy:

```json
{
  "generatedAt": "2026-12-21T10:00:00Z",
  "days": [
    {
      "date": "2026-12-20",
      "tool": "CLAUDE_CODE",
      "tenantRef": "tenant-demo",
      "accountRef": "account-demo",
      "basis": "DEVICE_OBSERVED",
      "coverage": "PARTIAL",
      "active": true
    }
  ]
}
```

Ví dụ có chủ đích không đưa email, token toàn tài khoản hoặc session vào hợp đồng.

Nếu Owner cho phép Codex account-wide thì cần loại evidence riêng, ví dụ `PROVIDER_REPORTED_ACCOUNT_WIDE`, cùng định nghĩa ngày của provider đã được xác minh.

### Thành phần BE cần thiết

| Thành phần        | Đề xuất nghiên cứu                                         |
| ----------------- | ---------------------------------------------------------- |
| Catalog/workspace | Tham chiếu tenant hãng được kiểm soát                      |
| Devices           | Phiên cho biết có được gửi thông tin account hay không     |
| Monitoring notice | `includesAccountIdentity`, phiên bản, yêu cầu xác nhận lại |
| Usage             | Capability `account-usage/` riêng                          |
| Database          | `collector_account_days`                                   |
| Identity          | Ánh xạ account công ty tới nhân viên phù hợp               |
| Evidence          | Chuyển thành tập ngày hoạt động theo đúng phạm vi          |
| Retention         | Xóa theo hạn, chấm dứt và quyền chủ thể                    |

Khuyến nghị tránh gửi danh sách toàn bộ tenant của công ty xuống mỗi máy. Nếu cần `accountTenants`, chỉ cung cấp phạm vi liên quan đến máy/người giữ và dữ liệu đã được duyệt.

### Khóa chống trùng

Phải phân biệt hai loại dữ liệu.

**A. Account quan sát trên máy**

```text
registrationId
+ tool
+ tenantId
+ accountRef
+ usageDate
+ basis
```

**B. Account-wide của provider**

```text
organizationId
+ tool
+ tenantId
+ accountRef
+ providerDate
+ basis
```

Với loại B, không cộng bản quan sát từ hai máy. Có thể lưu provenance lần quan sát riêng nếu cần.

Ví dụ cùng account Codex báo 100.000 token ngày 20/12 trên hai máy thì số toàn tài khoản vẫn là 100.000, không phải 200.000.

Nếu chỉ cần MF-5, phép hợp `active=true` theo account/ngày có thể tránh phải gửi cả số token này.

### Tương thích ngược

- Tool cũ tiếp tục gọi hai route hiện tại.
- Tool mới chỉ bật account khi BE công bố khả năng tương ứng và có xác nhận đúng phiên bản.
- Lỗi từ route account không làm hỏng lô usage máy đã gửi.
- Không tự động giảm xuống chế độ suy đoán account khi kênh account thất bại.

### Nhược điểm

- Hai lô có thể đến khác thời điểm.
- Phải định nghĩa bằng chứng ưu tiên khi hai nguồn mâu thuẫn.
- Cần test trạng thái đồng bộ một phần.
- Phải xử lý riêng việc một thiết bị bị thu hồi sau khi đã gửi observation account-wide.

### Độ phức tạp

**L.** Chi phí ban đầu cao hơn về schema và chính sách, nhưng ít ảnh hưởng đường gửi hiện hành.

---

## 5.4. So sánh

| Tiêu chí                        | A. Mở rộng batch | B. Route riêng                      |
| ------------------------------- | ---------------- | ----------------------------------- |
| Giữ nguyên hợp đồng cũ          | Trung bình       | Tốt                                 |
| Dùng lại code intake            | Tốt              | Tốt nếu tách đúng policy dùng chung |
| Ghi nguyên tử hai loại usage    | Dễ               | Phải xử lý riêng                    |
| Cách ly dữ liệu cá nhân         | Trung bình       | Tốt                                 |
| Tách quyền xác nhận account     | Phức tạp hơn     | Rõ hơn                              |
| Hỗ trợ account-wide             | Khó              | Phù hợp                             |
| Chống trùng nhiều máy           | Khó              | Thiết kế riêng được                 |
| Lỗi account ảnh hưởng usage máy | Có thể           | Có thể cách ly                      |
| Rủi ro ảnh hưởng Đợt 4          | Trung bình       | Thấp hơn ở phần source              |
| Khối lượng ban đầu              | M–L              | L                                   |
| Khả năng triển khai từng hãng   | Trung bình       | Tốt                                 |

### Ước tính khối lượng dữ liệu

Giả sử có 100 máy, 3 tool trên mỗi máy và 2 account trên mỗi tool.

| Dữ liệu                | Tối đa giả định mỗi ngày | Khoảng 180 ngày |
| ---------------------- | -----------------------: | --------------: |
| Usage theo máy         |                 300 dòng |     54.000 dòng |
| Usage account theo máy |                 600 dòng |    108.000 dòng |

Đây là phép tính dung lượng logic minh họa, chưa phải benchmark. Chưa tính status, index, audit, bản ghi bị từ chối và backup.

Với cỡ đồ án, khác biệt số lần HTTP và số dòng này chưa phải lý do đủ mạnh để gộp hai kênh.

## 5.5. Khuyến nghị

**Chọn B cho Đ5B, giữ hợp đồng hiện tại cho Đ5A.**

Tôi đề xuất B vì:

1. Codex account-wide và usage máy có phạm vi khác nhau.
2. Account là loại dữ liệu cá nhân mới, cần quản lý vòng đời riêng.
3. Có thể thử một provider trước.
4. Không buộc triển khai T-3 để chứng minh hạ tầng MF-5.
5. Hợp với hướng nghiên cứu cũ của BL-#28.

### Khi nào khuyến nghị B có thể sai?

Nếu nghiên cứu tiếp theo chứng minh được đồng thời:

- Chỉ thu usage account phát sinh trên chính máy.
- Mọi account được xác định tại từng sự kiện.
- Không dùng account-wide.
- Người dùng xác nhận cùng phạm vi và thời hạn.
- Không cần xử lý riêng trường hợp account bị từ chối.

Khi đó phương án A có thể đơn giản hơn.

Một khả năng khác là Owner chỉ cần phát hiện seat doanh nghiệp từ vendor authoritative và giữ collector làm nguồn bổ sung. Trong trường hợp đó có thể bỏ hẳn T-3, tiết kiệm đáng kể công sức.

---

# 6. QUYỀN RIÊNG TƯ VÀ AN TOÀN

## 6.1. Ranh giới dữ liệu

| Dữ liệu                                | Giai đoạn 1               | Đề xuất kênh account        |
| -------------------------------------- | ------------------------- | --------------------------- |
| Response/bước theo ngày                | Được                      | Không cần gửi trùng         |
| Tổng token trên máy                    | Được theo QĐ-101c         | Chỉ bổ sung nếu có mục đích |
| Bao phủ                                | Được                      | Được                        |
| Login/quota                            | Route riêng               | Tiếp tục route riêng        |
| Account công ty đã chuẩn hóa           | Chưa được duyệt           | Cần Owner chốt              |
| Tenant workspace                       | Chưa có                   | Chỉ theo phạm vi cần thiết  |
| Email cá nhân                          | Không gửi                 | Không gửi                   |
| Account ngoài công ty                  | Không gửi định danh       | Đề xuất bỏ hoàn toàn        |
| Lifetime token                         | Không gửi                 | Không cần                   |
| Tên gói cá nhân                        | Không gửi                 | Không cần                   |
| Prompt, transcript, response thô       | Cấm gửi                   | Cấm gửi                     |
| Source code, tool arguments/results    | Cấm gửi                   | Cấm gửi                     |
| URL, title, phím bấm, ảnh màn hình, IP | Cấm                       | Cấm                         |
| Secret và credential vendor            | Cấm đọc theo quy tắc Tool | Không đưa vào collector     |

Nguồn: BRD:935–947,1982–1995,2112–2123; `Tool-SEP/AGENTS.md` mục 3.

Lưu ý có mâu thuẫn nội bộ:

- `Tool-SEP/AGENTS.md` cấm persist email cá nhân.
- Code local hiện lưu email account AI.
- `QĐ-131i` yêu cầu thông báo đúng sự thật rằng Tool có đọc và lưu email tại máy.

Nên giải quyết mâu thuẫn này bằng phạm vi dữ liệu và quy trình lưu rõ ràng trước khi mở rộng, không dựa vào việc đã có code.

## 6.2. Thông báo và quyền rút

Các điều kiện hiện hành:

- Máy công ty, có người giữ hợp lệ.
- BM-06 được ký và lưu.
- Nhân viên xác nhận chủ động trên hệ thống.
- Khi đổi loại dữ liệu hoặc mục đích, phát hành notice cần xác nhận lại.
- Nhân viên có quyền gửi yêu cầu dừng.
- IT phụ trách xử lý trong 2 ngày làm việc.
- Khi hoàn tất dừng, giữ credential nhưng không nhận usage.
- Muốn hoạt động lại phải xác nhận mới.

Bằng chứng: QĐ:1041,1045,1056,1074; BRD:1486–1487; EP-09.md:144–146,188,204–219.

**Ảnh hưởng vận hành:** `B/devices/notice/notice.repo.ts:78–87` xóa `acknowledged_from` của các registration mở khi notice yêu cầu xác nhận lại.

Nếu triển khai `includesAccountIdentity` theo cùng cơ chế hiện tại, có khả năng mọi máy đang thu trong tổ chức phải dừng chờ xác nhận.

Đây là lý do không nên phát hành notice account chỉ để thử kết nối.

## 6.3. Thời hạn lưu

| Dữ liệu                | Nghiệp vụ                                                      | Hiện thực              |
| ---------------------- | -------------------------------------------------------------- | ---------------------- |
| Usage chi tiết BE      | 6 tháng hoặc 30 ngày sau ngày làm việc cuối, lấy mốc đến trước | Có job 6 tháng         |
| Status/quota BE        | Chính sách collector                                           | Có job xóa theo cutoff |
| Intake rejection       | Có retention                                                   | Có job                 |
| Account ledger cục bộ  | Code đặt 30 ngày                                               | Có cơ chế prune        |
| Tổng hợp phi định danh | 24 tháng theo BRD                                              | Chưa kiểm chứng đầy đủ |
| Nhánh nghỉ việc        | Xóa chi tiết trong hạn                                         | Còn BL-#33             |

Bằng chứng: BRD:1846,1901–1902,2205; QĐ:1072; `T/usage_retention.py:8–9,73–102`; `B/usage/collector-retention/collector-retention.policy.ts:4`; `collector-retention.repo.ts:24–35`; `B/usage/usage.module.ts:173–175`.

Prune ledger không đồng nghĩa mọi bản HTML, file tạm và bản sao dữ liệu cũ đều đã được xóa. Phần này cần thử riêng.

## 6.4. Bảo vệ credential

Điểm tốt đã có:

- HTTPS bắt buộc ngoại trừ localhost được bật rõ.
- Kiểm đường dẫn `/api/v1`.
- Không theo redirect.
- Không sử dụng proxy mặc định.
- Credential không in trong `repr`.
- BE kiểm token và trạng thái máy.
- Có rate limit và kiểm loại credential.

Bằng chứng: `T/be_client.py:32–65`; `B/../infrastructure/security/guards/device-authentication.guard.ts:35–95`; `B/devices/credential/credential-verifier.service.ts:29–46`.

Điểm còn yếu:

`T/be_credential.py:27–49` ghi token vào JSON bằng thao tác file nguyên tử. `chmod(0600)` và quyền thư mục người dùng không tương đương một cơ chế bảo vệ credential đầy đủ trên Windows.

Khuyến nghị cho pilot máy thật:

- DPAPI theo Windows user.
- ACL thư mục riêng.
- Không chứa token trong log, lịch Task Scheduler, tham số CLI hoặc file báo cáo.
- Thu hồi credential khi đổi người giữ.
- Xóa các trạng thái upload cũ theo registration.

## 6.5. Giả mạo số liệu

Credential chứng minh request đến từ một credential được cấp. Nó không chứng minh số response là có thật.

BE hiện có thể kiểm:

- Credential và registration.
- Loại collector.
- Allowlist.
- Thời gian và độ phủ.
- Schema và miền giá trị.
- Trùng lặp.

BE không có oracle độc lập để xác nhận toàn bộ số liệu do máy tự báo.

Rủi ro nghiệp vụ là dữ liệu dương không đúng có thể khiến seat đáng thu hồi không bị phát hiện.

Đề xuất:

1. Luôn hiển thị nguồn và mức tin cậy.
2. Dùng nguồn vendor đối chiếu khi có.
3. Ghi audit về lô sửa, thời điểm và dữ liệu mâu thuẫn, không ghi payload nhạy cảm.
4. Không cho collector tự quyết định bất kỳ thao tác thu hồi nào.
5. Chỉ coi tính toàn vẹn của số liệu là giả định trong phạm vi máy được quản lý, chưa tuyên bố chống giả mạo hoàn toàn.

Đây là phân tích theo chính sách dự án, chưa phải đánh giá tuân thủ pháp luật hay kiểm định an toàn triển khai thực tế.

---

# 7. LÁT CẮT NHỎ NHẤT TRƯỚC 30/12/2026

## 7.1. Mục tiêu nên chọn

**Chứng minh MF-5 sử dụng được bằng chứng thực từ Tool để tránh đề nghị thu hồi sai và sử dụng được bằng chứng vendor đủ điều kiện để tạo khuyến nghị đúng.**

Tôi đề xuất pilot:

- Một ứng dụng ChatGPT được gắn với khóa `CODEX`.
- Một workspace công ty.
- Một máy công ty dành cho thử nghiệm.
- Một credential AI Collector.
- Hai hoặc ba nhân viên thử nghiệm có Assignment phù hợp.
- Một trưởng phòng nhận khuyến nghị.
- Một nguồn Members và một nguồn Leaderboard cùng workspace, cùng ngày cuối.

Nếu không có quyền export ChatGPT Business thật, vẫn có thể dùng CSV synthetic đúng mẫu để chứng minh integration, nhưng phải ghi rõ phần vendor chưa được kiểm chứng bằng dữ liệu thật.

Không nên dùng usage Codex làm bằng chứng cho seat Jira chỉ để có khuyến nghị xuất hiện.

## 7.2. Ba ca nghiệm thu chính

| Ca                            | Thiết lập                                                                             | Kết quả mong đợi                                        |
| ----------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| A — Có sử dụng                | Vendor đủ bao phủ, trước đó không thấy hoạt động gần đây. Tool gửi response mới cho A | Không còn kết luận A không hoạt động theo bằng chứng cũ |
| B — Có căn cứ đề nghị thu hồi | Vendor đủ điều kiện cho thấy B đã ngừng dùng đủ ngưỡng, không có bằng chứng dương mới | Sinh G4, vào hàng trưởng phòng                          |
| C — Thiếu bằng chứng          | Chỉ có Tool hoặc nguồn vendor không đủ bao phủ                                        | `INSUFFICIENT_EVIDENCE`, không đề nghị thu hồi          |

Nên có thêm ca G3 riêng để kiểm lỗi `appeared=true` từ số 0.

### Vì sao cần ít nhất hai người?

Nếu dùng một người vừa tạo response mới vừa kỳ vọng hệ thống đánh dấu không sử dụng thì ca demo tự mâu thuẫn.

Ca A chứng minh giá trị của collector đối với MF-5. Ca B chứng minh hệ thống phát hiện được lãng phí. Ca C chứng minh hệ thống không kết luận khi thiếu dữ liệu.

## 7.3. Các bước chạy thử dự kiến

| Bước | Thao tác                                              | Bằng chứng nghiệm thu                                          |
| ---- | ----------------------------------------------------- | -------------------------------------------------------------- |
| 1    | Chuẩn bị ứng dụng, workspace, Assignment đã dùng được | Đúng ứng dụng, người giữ, ngày bắt đầu                         |
| 2    | IT khai nguồn vendor, allowlist `CODEX`               | Session trả đúng key                                           |
| 3    | Giao máy, BM-06, cài collector                        | Registration hợp lệ                                            |
| 4    | Ghi danh, kiểm phiên trước xác nhận                   | Không thu, không gửi                                           |
| 5    | Người giữ xác nhận                                    | Session `ACTIVE`                                               |
| 6    | Chạy lượt thu được phép trên máy thử                  | Có ngày, coverage, response hợp lệ                             |
| 7    | Gửi lên BE, gửi lại                                   | `ACCEPTED` rồi `UNCHANGED`                                     |
| 8    | Đối chiếu GET usage theo máy                          | Số liệu bằng bản Tool đã dựng                                  |
| 9    | Nhập và xác nhận Members + Leaderboard                | Roster và cửa sổ phù hợp                                       |
| 10   | Chạy luật G3/G4 bằng route có sẵn                     | Có run ID và lý do từng seat                                   |
| 11   | Trưởng phòng mở hàng đợi                              | Đúng người, ứng dụng, căn cứ và giới hạn quyền                 |
| 12   | Thử dừng thu và thu hồi credential                    | Không nhận lô tiếp theo, local không tiếp tục thu trái phạm vi |
| 13   | Thử đổi người giữ                                     | Không tái sử dụng dữ liệu người cũ                             |

BE đã có các route cần thiết:

| Route                                     | Dòng `openapi.json` |
| ----------------------------------------- | ------------------: |
| `POST /api/v1/device-enrollments`         |               79336 |
| `GET /api/v1/device-session`              |               79498 |
| `POST /api/v1/device-session/rotations`   |               79618 |
| `POST /api/v1/ai-usage-batches`           |               85611 |
| `POST /api/v1/ai-tool-status-snapshots`   |               86244 |
| `/api/v1/usage-sources`                   |               87066 |
| `/api/v1/usage-imports`                   |               88270 |
| `/api/v1/usage-imports/{id}/confirm`      |               89265 |
| `/api/v1/ghost-seat-rule-runs`            |              121940 |
| `/api/v1/ghost-seat-rule-runs/{id}/skips` |              122350 |
| `/api/v1/ghost-seat-queue`                |              122721 |
| `/api/v1/ghost-seat-decisions`            |              122892 |

Điểm thuận lợi là `POST /ghost-seat-rule-runs` đã cho IT Admin hoặc Super Admin chạy ngay. Service gọi `followUp.routeNow()` sau khi hoàn tất.

Bằng chứng: `B/optimization/board/board.controller.ts:206–231`; `board-rule-run.service.ts:39–54`; `B/optimization/decision/decision.controller.ts:74–75`.

**Không cần đợi lịch quét tuần để demo.**

## 7.4. Xử lý vấn đề 7 ngày và ngưỡng 60 ngày

Cần tách bốn con số đang dễ nhầm:

| Mốc     | Ý nghĩa                                                                      |
| ------- | ---------------------------------------------------------------------------- |
| 7 ngày  | Giới hạn số ngày mỗi lô Tool theo QĐ-131l                                    |
| 14 ngày | Cửa sổ gửi bù dự kiến T-2 và ngưỡng stale collector, hai khái niệm khác nhau |
| 14 ngày | Ân hạn seat mới cấp mặc định                                                 |
| 60 ngày | Ngưỡng mặc định Cần xem xét và cổng đủ bao phủ hiện tại                      |

Đề xuất giữ tối đa 7 ngày mỗi request. Nếu cần gửi bù 14 ngày thì chia thành hai lô ≤ 7 ngày.

Không cần thay QĐ chỉ để thực hiện việc gửi bù.

Còn dữ liệu lịch sử 60 ngày phải đến từ nguồn vendor thực sự bao phủ được khoảng đó hoặc cấu hình demo đã được duyệt.

`QĐ-119e` hiện duyệt ngưỡng demo 3/5/7 cho **Jira**, không mặc nhiên áp cho ChatGPT.

Bằng chứng: QĐ:820,835,1075.

## 7.5. Lịch dự kiến

Nếu bắt đầu ngay 21/12 và có hai người làm song song:

| Thời gian | Tool                                                  | Backend và điều phối                                 |
| --------- | ----------------------------------------------------- | ---------------------------------------------------- |
| 21–22/12  | Kiểm luồng Desktop, phạm vi nguồn, dừng thu           | Chốt phạm vi Đ5A, chuẩn bị ca vendor, kiểm evidence  |
| 23–24/12  | Bảo vệ credential, không tự logout, chặn thu khi dừng | Xử lý `appeared`, P-05, căn cứ hàng đợi              |
| 25–26/12  | Gửi bù, hiển thị kết quả từng lô, test synthetic      | Test integration Tool fixture ↔ DTO, vendor và G3/G4 |
| 27/12     | Thử trên Windows được chỉ định                        | Thử BE môi trường riêng                              |
| 28/12     | Thử mất mạng, gửi lại, đổi người giữ                  | Kiểm dữ liệu, rule, quyền và hàng trưởng phòng       |
| 29/12     | Sửa lỗi và diễn tập                                   | Chốt bằng chứng NEW-03                               |
| 30/12     | Dự phòng                                              | Dự phòng                                             |

Đây là lịch khả thi có điều kiện. Chưa có căn cứ cam kết hoàn thành kênh account đầy đủ cùng lịch này.

## 7.6. Chia làn code song song

### Làn Đ5-Tool

Repo duy nhất `Tool-SEP`.

Các vùng dự kiến:

```text
ai_collector/
  be_batch.py
  be_uploader.py
  be_credential.py
  desktop_worker.py
  desktop_requests.py
  desktop_accounts.py
  desktop_panel.py
  report_html.py
scripts/
  scheduled_upload.ps1
tests/
  test_be_*.py
  test_desktop_*.py
  test_schedule.py
```

Phạm vi:

- Xác nhận và dừng thu.
- Bảo vệ token.
- Retry và gửi bù.
- Không tự logout ngoài chính sách được duyệt.
- Che dữ liệu nhạy cảm.
- Không thay schema usage hiện hành.

### Làn Đ5-BE

Repo duy nhất Backend.

```text
src/modules/usage/
  ai-usage/
  usage-evidence/
  intake-gate/
  collector-retention/
src/modules/optimization/
  usage-rules/
  ghost-seat/
  decision/
test/integration/
  usage/
  optimization/
```

Phạm vi:

- Phân biệt dữ liệu quan sát và hoạt động dương.
- Nhãn P-05 và bằng chứng trưởng phòng.
- Kiểm tra phản ứng khi có hoạt động mới.
- Test đúng cửa sổ, registration và allowlist.
- Không mở kênh account trong Đ5A nếu Owner chọn phương án tối thiểu.

### Làn phối hợp kiểm chứng

Một người chịu trách nhiệm duy nhất cho:

- Bộ fixture dùng chung đã loại định danh.
- Bảng hợp đồng và mã lỗi.
- Cấu hình máy thử, VPS, account và nguồn vendor.
- Biên bản chạy NEW-03.
- Sinh lại OpenAPI khi các làn BE đã tích hợp.

## 7.7. Có đụng Đợt 4 không?

Đã đối chiếu `docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/PLAN.md:7,24,35–38`.

| Vùng                                      | Đợt 4                     | Đợt 5 đề xuất             | Nguy cơ                    |
| ----------------------------------------- | ------------------------- | ------------------------- | -------------------------- |
| Tool-SEP                                  | Không                     | Toàn bộ làn Tool          | Không đụng                 |
| `usage/usage-overview/`                   | Làn T sửa                 | Tránh sửa trong Đ5A       | Thấp                       |
| `usage/ai-usage/`                         | Không thuộc T5            | Đ5 kiểm intake            | Thấp                       |
| `usage/usage-evidence/`                   | Không thuộc T5            | Đ5 sửa evidence           | Thấp                       |
| `optimization/usage-rules/`               | Không phải vùng chính T/S | Đ5 kiểm G3/G4             | Thấp về file               |
| `licensing/assignment/rule-seats.repo.ts` | Làn S3 sửa                | Đ5 đọc qua facade         | **Có phụ thuộc logic**     |
| `licensing.prisma`                        | Làn S1 sửa                | Không sửa Đ5A             | Tránh được                 |
| `openapi.json`                            | T và S cùng thay          | Có thể đổi nếu Đ5 sửa DTO | **Chắc chắn cần phối hợp** |
| Migration/schema                          | S có migration            | Đ5B cần migration mới     | Cần tuần tự theo baseline  |

**Kết luận:** Đ5A có thể code song song với Đ4 nếu giữ ranh giới trên.

Tuy nhiên, Đ4-S thay đổi truy vấn seat và cơ chế đổi gói tại chỗ. Sau khi tích hợp phải chạy lại ca:

- Seat đang đổi gói.
- Chuỗi Assignment có nhiều mắt xích.
- Không phát sinh hai khuyến nghị cùng chuỗi.
- Không dùng nhầm ngày cấp lại làm reset `usableOn`.

BE đang lấy khoảng Assignment qua public API tại `B/optimization/usage-rules/usage-rules-context.service.ts:78–88`.

Không nên mở thêm một query trực tiếp bảng licensing từ Usage để né sự phụ thuộc này. Quy tắc module tại `docs/rules/module-structure.md:192–195,219` yêu cầu dùng public facade hoặc extension point.

---

# 8. CÂU HỎI THẬT SỰ CẦN OWNER CHỐT

Tôi chỉ giữ các câu làm thay đổi thiết kế, quyền dữ liệu hoặc tiêu chí nghiệm thu.

## Câu 1 — Đợt 5 trước 30/12 có bắt buộc xác định đúng tài khoản AI không?

| Phương án                                           | Hệ quả                                                                     |
| --------------------------------------------------- | -------------------------------------------------------------------------- |
| **A. Chứng minh MF-5 bằng Tool theo máy và vendor** | Dùng được phần lớn code hiện tại, rủi ro tiến độ thấp hơn                  |
| B. Bắt buộc T-3 theo tài khoản                      | Cần notice, tenant mapping, migration, identity, retention và test bổ sung |

**Khuyến nghị A.** Nếu chọn B, cần giảm số provider và phạm vi demo.

## Câu 2 — Đối với số Codex toàn tài khoản, cho phép sử dụng tới đâu?

| Phương án                                                  | Hệ quả                                                                |
| ---------------------------------------------------------- | --------------------------------------------------------------------- |
| **A. Chỉ giữ trên máy, BE dùng response lịch sử local**    | Ít thay đổi, giữ ranh giới dữ liệu hiện hành                          |
| B. Gửi cờ hoạt động theo ngày công ty, ghi rõ account-wide | Cần tenant xác định, thông báo mới, dedup nhiều máy                   |
| C. Gửi token toàn tài khoản                                | Có thêm thống kê nhưng mở rộng dữ liệu cá nhân và dễ hiểu sai phạm vi |

**Khuyến nghị A cho Đ5A, cân nhắc B cho Đ5B.** Không đề xuất C nếu mục tiêu duy nhất là MF-5.

## Câu 3 — CLI bao gồm các client dùng chung lịch sử không?

| Phương án                                                                                          | Hệ quả                                            |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| **A. Cho phép lịch sử Codex/Claude Code do CLI, VS Code extension và Codex Desktop ghi chung kho** | Khớp cách code đang đọc, cần mô tả rõ trên notice |
| B. Chỉ nhận response từ tiến trình CLI xác định được                                               | Cần lọc client và xử lý unknown, giảm bao phủ     |

**Khuyến nghị A**, với điều kiện Owner xác nhận lại phạm vi `QĐ-101d`. Giữ agy IDE và Claude Workflow local-only.

## Câu 4 — Khi Tool chỉ báo 0 response thì có được coi nhân viên đã xuất hiện không?

| Phương án                                                                      | Hệ quả                                                               |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| **A. Không, collector chỉ tạo sự xuất hiện khi có bằng chứng hoạt động dương** | Tránh làm đổi G3/G4 và cổng unmatched bằng số 0                      |
| B. Có, vì máy đã được quan sát                                                 | Giữ code hiện tại nhưng cần giải thích trường hợp G3 chuyển thành G4 |

**Khuyến nghị A.** Đây là câu cần chốt trước code Đ5-BE.

## Câu 5 — Khi có kênh account, bằng chứng theo máy còn được phép bảo vệ seat công ty không?

| Phương án                                                                                          | Hệ quả                                                                      |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **A. Chỉ chuyển sang account khi nguồn account được chứng minh đủ tin cậy cho tool và phạm vi đó** | Phải lưu trạng thái đủ điều kiện và thời điểm bắt đầu áp dụng               |
| B. Có account một lần thì từ đó bỏ bằng chứng theo máy                                             | Đơn giản nhưng có thể làm mất hoạt động hợp lệ khi account thiếu dữ liệu    |
| C. Luôn cộng mọi bằng chứng dương theo máy                                                         | Ít nguy cơ thu hồi nhầm, nhưng account cá nhân có thể tiếp tục che lãng phí |

**Khuyến nghị A.** Khi dữ liệu account thiếu hoặc mâu thuẫn, ưu tiên trạng thái cần kiểm tra thay vì diễn giải thành không dùng.

## Câu 6 — Có cho phép Claude OTel làm nguồn account chính thức không?

| Phương án                                                    | Hệ quả                                                                   |
| ------------------------------------------------------------ | ------------------------------------------------------------------------ |
| **A. Giữ OTel ngoài baseline hiện hành**                     | An toàn về phạm vi, chưa có nguồn Claude account theo request chính thức |
| B. Cho phép OTel cục bộ có điều kiện để tạo tổng hợp account | Cần sửa QĐ-74b, thông báo, quyền cấu hình, dừng thu, retention           |

**Khuyến nghị A trước 30/12.** Nếu Đ5B bắt buộc account quan sát trên máy, B là hướng đáng nghiên cứu nhất về chất lượng định danh.

## Câu 7 — Phạm vi workspace của pilot là một hay nhiều?

| Phương án                                                                               | Hệ quả                                               |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| **A. Một workspace thực sự cho mỗi ứng dụng thử nghiệm, kiểm soát bằng cấu hình pilot** | Cho phép chạy NEW-03 trước khi hoàn thành BL-#22     |
| B. Nhiều workspace ngay trong Đ5                                                        | BL-#22 trở thành blocker, phải sửa cả import và rule |

**Khuyến nghị A cho pilot.** Không tuyên bố hỗ trợ đúng nhiều workspace trước khi hoàn thành B.

## Câu 8 — Tự gửi và dừng thu cục bộ hoạt động theo chính sách nào?

| Phương án                                                                                                               | Hệ quả                                                                         |
| ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **A. Xác nhận tự gửi một lần theo phạm vi đã duyệt, hỏi lại khi phạm vi thay đổi, dừng cả thu và gửi khi mất hiệu lực** | Cần state rõ ràng, xử lý scheduler và hook                                     |
| B. Mỗi lần gửi đều cần thao tác xác nhận                                                                                | Dễ kiểm soát cho demo có người thao tác, không đáp ứng tự động hoàn toàn       |
| C. Dừng gửi BE nhưng vẫn theo dõi cục bộ                                                                                | Phải tách thành chức năng local độc lập với thông báo, mục đích và quyền riêng |

**Khuyến nghị A.** Với trường hợp mất mạng, cần chốt thời gian được phép dùng trạng thái xác nhận đã lưu trước khi buộc kiểm tra lại.

## Câu 9 — Có cần xử lý ngay khi Tool gửi bằng chứng hoạt động mới không?

| Phương án                                                                                  | Hệ quả                                                                |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| **A. Khi BE nhận ngày hoạt động mới, kiểm phủ định khuyến nghị liên quan tương tự vendor** | Thêm listener, kiểm tuổi dữ liệu, chống xử lý trùng                   |
| B. Chờ lượt quét tiếp theo                                                                 | Ít thay đổi nhưng có khoảng thời gian quyết theo dữ liệu cũ           |
| C. Kiểm tra lại ngay trước quyết định thu hồi                                              | Giảm rủi ro tại điểm quyết định, có thêm query và điều kiện đồng thời |

**Khuyến nghị A kết hợp kiểm cuối ở C** nếu hệ thống cho phép thu hồi thật. Pilot có thể chứng minh trước bằng chạy lại luật thủ công.

---

# 9. TỆP ĐÃ ĐỌC VÀ NHỮNG ĐIỀU CHƯA KIỂM ĐƯỢC

Danh sách dưới đây gom theo nhóm. Tôi đọc nguyên phần liên quan tới nghiên cứu, truy vấn theo dòng, hàm và các test tương ứng. Không tuyên bố đã đọc nguyên văn mọi dòng của mọi file trong ba repo.

## 9.1. Tool-SEP

**Hướng dẫn và hợp đồng**

- `AGENTS.md`
- `spec.md`
- `USER_GUIDE_VI.md`
- `be-integration/spec.md`
- `be-integration/plan.md`
- `be-integration/test-plan.md`

**Thu thập, mapping và gửi**

- `ai_collector/be_batch.py`
- `be_client.py`
- `be_credential.py`
- `be_status.py`
- `be_uploader.py`
- `contract.py`
- `store.py`
- `reader.py`
- `adapters.py`
- `report.py`
- `report_html.py`
- `validation.py`
- `provider_status.py`
- `__main__.py`
- `usage_retention.py`
- `runtime.py`

**Account và adapter**

- `account_status.py`
- `codex_account_snapshots.py`
- `claude_accounts.py`
- `claude_usage.py`
- `claude_otel.py`
- `claude_enterprise.py`
- `agy_account_usage.py`
- `agy_cli_account.py`
- `agy_invocation.py`
- `agy_local.py`
- Nhóm `agy_hook_*`, `agy_invocation_steps.py` qua truy vấn liên quan.
- `commandcode.py`
- `opencode.py`

**Desktop**

- `desktop.py`
- `desktop_agents.py`
- `desktop_accounts.py`
- `desktop_cli.py`
- `desktop_requests.py`
- `desktop_worker.py`
- `desktop_cleanup.py`
- Nhóm `desktop_*` qua các điểm gọi upload, account, scheduler, cleanup.
- `scripts/install_schedule.ps1`
- `scripts/scheduled_upload.ps1`

**Tests trọng tâm**

- `tests/test_be_batch.py`
- `test_be_client.py`
- `test_be_status.py`
- `test_be_uploader.py`
- `test_accuracy.py`
- `test_adapters.py`
- `test_codex_account_snapshots.py`
- `test_codex_creator_groups.py`
- `test_claude_accounts.py`
- `test_claude_usage.py`
- `test_claude_otel.py`
- `test_claude_enterprise.py`
- `test_agy_invocation.py`
- `test_agy_cli_account.py`
- `test_agy_canonical_sources.py`
- `test_agy_windows_attribution.py`
- `test_desktop_integration.py`
- `test_desktop_worker.py`
- `test_desktop_agent_selection.py`
- `test_schedule.py`
- Nhóm `test_p23_*`, `test_p25_*`, `test_gemini_adapter.py`.

## 9.2. Backend

**Thiết bị và bảo mật**

- `AGENTS.md`
- `src/infrastructure/security/guards/device-authentication.guard.ts`
- `src/modules/devices/credential/` — policy, DTO, verifier, repository, enrollment, session, revocation.
- `devices/acknowledgement/`
- `devices/notice/`
- `devices/stop-request/`
- `devices/registry/registry.repo.ts`
- `devices/registry/registration-end.service.ts`
- `devices/lifecycle/holder-change.service.ts`
- `devices/devices-collection-state.policy.ts`

**Usage**

- `usage/ai-usage/`
- `usage/tool-status/`
- `usage/allowlist/`
- `usage/intake-gate/`
- `usage/collector-retention/`
- `usage/usage-evidence/`
- `usage/public/usage-evidence.api.ts`
- `usage/public/usage-evidence.types.ts`
- `usage/vendor-source/`
- `usage/vendor-import/parse/`, `preview/`, `match/`, `confirmation/`
- `usage/vendor-account-review/`
- `usage/identity/`
- `usage/usage-overview/usage-overview.repo.ts`
- `usage/usage.module.ts`

**Optimization**

- `optimization/usage-rules/`
- `optimization/ghost-seat/ghost-seat-state.policy.ts`
- `optimization/decision/` — queue, routing, follow-up, leave, transfer, decision, DTO.
- `optimization/internal-rules/internal-rules-g2.service.ts`
- `optimization/internal-rules/internal-rules.job.ts`
- `optimization/board/board-rule-run.service.ts`
- `optimization/board/board.controller.ts`
- `optimization/optimization.module.ts`
- `catalog/subscription/subscription-granting.repo.ts`

**Schema, API và bằng chứng test**

- `openapi.json` — các route liên quan.
- `prisma/models/usage.prisma`, `devices.prisma`, `optimization.prisma` — truy vấn cấu trúc liên quan.
- `test/integration/usage/usage-intake.integration-spec.ts`
- `usage-evidence.integration-spec.ts`
- `chatgpt-active-window.integration-spec.ts`
- `test/integration/optimization/ghost-seat-leave-pause.integration-spec.ts`
- Các unit test policy/service tương ứng đã dẫn ở trên.

**Rules**

- `docs/rules/api-contract.md`
- `docs/rules/module-structure.md`
- `docs/rules/database-business.md`
- `docs/rules/security-jobs.md`

## 9.3. Gói cũ và backlog

- `docs/reviews/packages/tool-vendor-2026-12-02/README.md`
- `v2/AUDIT-TOOL-DATA.md`
- `v2/FLOWS-WALKTHROUGH.md`
- `v2/ERRATA-2.3.md`
- `v2/OPEN-QUESTIONS.md`
- `v2/PROMPT-TV-T-tool.md`
- `v2/SPEC-2.2.md`
- `v2/PLAN-2.2.md`
- `v2/VERIFY-BUSINESS.md`
- `docs/reviews/backlog/TONG-HOP-VIEC.md`
- `docs/reviews/backlog/BACKLOG.md`
- `docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/PLAN.md`

Có hai mốc tài liệu cũ cần tránh dùng làm trạng thái hiện hành:

- `AUDIT-TOOL-DATA.md:16` đánh giá Tool ở SHA `7a436aa71fd0`.
- `TONG-HOP-VIEC.md:135` còn ghi Tool `4b22f32`, trong khi phần cập nhật đầu tệp đã ghi `8d62838`.

Code nghiên cứu lần này dùng `8d6283879917`.

## 9.4. Docs

- `AGENTS.md`, `rules/README.md`.
- `Decisions/project-decisions.md` — các nhóm QĐ liên quan collector, vendor, MF-5, quyền xem, retention.
- BRD — FR-4.x, FR-10.x, BR-45.9, BR-45.10, ADR-10, ADR-13, INV-17 và điều kiện triển khai.
- `Requiments/mainflows.md` — MF-5, đặc biệt dòng 1039–1135.
- `Diagrams/specs/MF-5.json`.
- `Diagrams/specs/SBF-04.json`.
- `Diagrams/specs/SBF-04a.json`.
- `Diagrams/specs/SBF-09.json`.
- `Diagrams/specs/SBF-10.json`.
- `BE-UserStory/epics/EP-09.md`.
- `EP-10.md`.
- `EP-11.md`.
- `EP-13.md`.

SBF-09 hiện là xử lý phiếu báo lỗi SaaS. SBF-10 là xuất và chỉnh sửa dữ liệu cá nhân. EP-11 tập trung gia hạn. Ba nguồn này có liên quan gián tiếp, không phải nơi định nghĩa hợp đồng Tool.

## 9.5. Chưa kiểm được

| Nội dung                                                        | Trạng thái                         |
| --------------------------------------------------------------- | ---------------------------------- |
| SHA GitHub mới nhất ngoài local ref                             | Chưa fetch hoặc xác minh trực tiếp |
| Unit/integration test có chạy xanh ở SHA hiện tại               | Chưa chạy                          |
| Tính chính xác trên dữ liệu thật của Codex, Claude, agy         | Chưa chạy collector                |
| Gửi Tool thật tới VPS                                           | Chưa thực hiện                     |
| Mapping `CODEX` tới đúng ứng dụng/workspace trong DB triển khai | Chưa kiểm                          |
| Workspace có export Members/Leaderboard đủ lịch sử              | Chưa kiểm                          |
| Claude Enterprise và OTel trên tenant công ty                   | Chưa kiểm live                     |
| UI trưởng phòng FE có hiển thị đủ evidence                      | Chưa kiểm FE, chỉ kiểm API BE      |
| DPAPI, ACL và khả năng dừng hook trên Windows thật              | Chưa thực nghiệm                   |
| Nhánh xóa dữ liệu qua mọi lifecycle nhân sự                     | Chưa kiểm xuyên DB                 |
| Benchmark dung lượng, tải và tỷ lệ retry                        | Chưa chạy                          |
| Tuân thủ pháp lý thực tế                                        | Chưa có kết luận                   |

---

# Đề xuất thứ tự xử lý cho điều phối

| Ưu tiên | Việc                                                                                                 |
| ------- | ---------------------------------------------------------------------------------------------------- |
| **P0**  | Chốt phạm vi Đ5A hay bắt buộc T-3, xác định workspace và nguồn vendor có thể dùng                    |
| **P0**  | Giải quyết hành vi Desktop tiếp tục thu khi bị dừng và việc tự logout Codex                          |
| **P0**  | Kiểm và xử lý ảnh hưởng `appeared=true` từ ngày 0 response                                           |
| **P0**  | Kiểm nhãn P-05, căn cứ API trưởng phòng và ca sử dụng trở lại                                        |
| **P1**  | Bảo vệ credential, gửi bù có checkpoint, che email, chỉnh hướng dẫn                                  |
| **P1**  | Chạy NEW-03 với ca có dùng, không dùng và thiếu bằng chứng                                           |
| **P2**  | Workspace scope đầy đủ, account channel, ledger tối thiểu, retention nghỉ việc và các test còn thiếu |

**Kết luận cuối:** với code hiện có, tôi đánh giá mục tiêu chạy xuyên suốt MF-5 theo máy trước 30/12 là khả thi có điều kiện. Chưa đủ cơ sở để cam kết cùng thời hạn cho kênh định danh tài khoản đầy đủ cả ba hãng.

Tôi chưa viết SPEC, chưa chạy Tool/test, không đọc `.env` hay hồ sơ người dùng thật, không sửa file, commit, push hoặc thao tác VPS. Rủi ro lớn nhất còn lại là nhầm hoạt động trên máy với hoạt động của đúng seat doanh nghiệp.
