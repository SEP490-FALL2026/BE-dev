# PLAN Đợt 5B — làn T (Tool-SEP) — bản 1.3 — 25/12/2026

> **Cho coder (Neon, `D25-20`):** thực hiện từng task theo thứ tự, dùng skill `executing-plans` và `test-driven-development`. Mỗi bước có ô `- [ ]`. Tới **Điểm dừng** thì chạy đủ lệnh ở đó rồi mới đi tiếp.

**Mục tiêu:** Tool gửi kèm mỗi (ngày, công cụ) danh sách tài khoản AI đã dùng, chỉ khi nhân viên đã xác nhận thông báo mới.

**Cách làm:** mỗi bộ đọc gắn từng lượt **đã đếm** với một `ref`; `be_batch` gom thành `accounts`; đường gửi, dựng lại sau 409, checkpoint của 5A được dùng lại, không tạo đường gửi thứ hai.

**Công nghệ:** Python 3.13, thư viện chuẩn, `unittest`. Không thêm phụ thuộc.

**SPEC:** [SPEC-5B.md](SPEC-5B.md) 0.11, chủ yếu §3, §6, §7, §8.2. Khác nhau thì theo SPEC. PLAN này đối chiếu với Tool `98e45fe` (R9), **trước** khi T3 của 5A xong: tên hàm lệch thì ghi GAP loại (d) và áp đúng hành vi.

`A/` = `ai_collector/`.

## 1. Điều kiện bắt đầu

- 5A đã xong R9 và T3, điều phối đã review đạt. Nhánh mới `feat/5b-t-account-usage` rẽ từ commit cuối của T3.
- Làn B đã xong hết (Điểm dừng 6), điều phối đã review đạt. Dùng `openapi.json` ở SHA cuối của làn B; điều phối ghi SHA này và SHA cuối của T3 vào tin giao việc.
- Bước 0 của SPEC §6: **đã đạt** 25/12.

## 2. Ràng buộc chung

- Mọi test đặt hồ sơ giả. Tuyệt đối không ghi vào `C:/Users/Asus/.claude`. Không gọi máy chủ thật.
- Email **do 5B thêm** chỉ được có ở: thân request, `.runtime/ai-accounts.json`, sổ Claude và sổ Antigravity đang có, báo cáo HTML. Kho ảnh chụp Codex và phần hiện hạn mức đang có giữ nguyên. Không ở stdout, log, thông báo lỗi, checkpoint, `scheduled-upload-status.json`.
- Cổng quyền thu, cờ dừng, một lần dựng lại mỗi lượt của 5A giữ nguyên. Không thêm lịch đọc tài khoản mới.
- Số lượt và token của `accounts` luôn lấy từ tập lượt **đã đếm** cho tổng. Sổ chỉ cho biết tài khoản.
- Tên test bắt đầu `test_5B_VD_…`, vì 5A đã dùng `test_VD_34` và vài số trùng; ghi **mức thật** (U hay C). VD mức C đi qua `desktop_worker.upload_main` với `FakeBe`.

## 3. Phụ thuộc

```text
U1 cờ và vé ───────────────────────────────┐
U2 ref và sổ tài khoản ─┬─ U3 Codex ───────┤
                        ├─ U4 Claude ──────┼─ U6 dựng và gửi ── U7 checkpoint ── U8 hiển thị ── U9 ghép thử
                        └─ U5 Antigravity ─┘
```

## 4. Task

### U1. Cờ xác nhận trong trạng thái và vé

**Tệp:** `A/collection_policy.py`, `A/be_uploader.py`, `tests/gate_fixture.py`; tạo `tests/test_account_consent.py`.

**Giao:** `Ticket.account_identity: bool` (mặc định `False`); khóa `accountIdentityAcknowledged` và `accountIdentitySeq` trong `collection-state.json`.

- [ ] Test đỏ: VD-30b phần vé (phần POST thật làm ở U6); phiên vắng trường, trả `false`, trả chuỗi `"true"` đều ra vé `False`; chỉ `True` kiểu `bool` ra `True`; cờ đổi thì `epoch` đổi; tệp trạng thái cũ không có khóa vẫn đọc được và là `False`.
- [ ] `apply_session`: lưu `session.get("accountIdentityAcknowledged") is True`; kèm `accountIdentitySeq = ask_seq`; khác giá trị đang lưu ⟹ `rotate = True`.
- [ ] `_make_ticket`: cờ là `True` chỉ khi giá trị lưu `is True` **và** `accountIdentitySeq == appliedSeq`.
- [ ] `check_cached`: vé có `account_identity` mà trạng thái hiện tại không còn cờ hiệu lực ⟹ từ chối `verification_stale`. Không cần đổi `epoch`: bản 5A không biết cờ nên không đổi `epoch` khi cờ hết tin.
- [ ] MUT-20 vế 3, 4.
- [ ] `_post_batch`: cổng từ chối vì `verification_stale` mà trạng thái vẫn `ACTIVE`, cùng ghi danh, và `acceptFromAt` **hoặc** cờ hiệu lực đã khác vé ⟹ xử như 409 (đang có cho `acceptFromAt`).
- [ ] Commit `feat(5b-u1): carry account consent in the ticket`.

### U2. `ref` và sổ tài khoản

**Tệp:** tạo `A/account_refs.py`, `tests/test_account_refs.py`; sửa ba đường đọc `A/codex_account_snapshots.py`, `A/desktop_codex_status.py`, `A/provider_status.py`, và nơi gọi chúng (`A/desktop_accounts.py`, `A/report.py`, `A/__main__.py`) để truyền hàm ghi.

**Giao:**

```python
def account_ref(tool: str, a: str, b: str) -> str: ...          # digest("ai-account/v1", tool, a, b)
class AccountBook:                                              # .runtime/ai-accounts.json, ghi nguyên tử
    def note_codex(self, user: str, workspace: str | None, email: str | None, at: float) -> None: ...
    def email_of(self, ref: str) -> str | None: ...
    def codex_cut(self, user: str, workspace: str, opened_at: float) -> float | None: ...

def raw_codex_identity(result) -> tuple[str, str | None, str | None] | None: ...   # (user, workspace, email hợp lệ hoặc None)
```

`codex_cut` trả mốc theo SPEC §6: `None` nghĩa là cả phiên thuộc người mở; `-inf` nghĩa là cả phiên chưa gắn (phiên mở trước giờ **mất lịch sử**); còn lại, lượt có giờ **muộn hơn** mốc thì chưa gắn.

Ba đường đọc nhận tham số tùy chọn `observe: Callable[[user, workspace, email, at], None] | None`. Nơi gọi chỉ đưa hàm ghi khi vé có `account_identity`; không có thì `None`, tức không mở sổ. Không giữ vé trong biến toàn cục. Hàm ghi bọc `note_codex` trong `guarded_write(..., ticket=vé của lượt)` và bỏ qua khi bị từ chối: lượt đọc có thể kéo dài qua lúc cờ đổi. `email_of` cũng chỉ gọi sau khi `check_cached` với vé đó cho qua. Đường `desktop_accounts` hiện chưa nhận vé của lượt gửi: truyền thêm.

- [ ] Test đỏ gọi thẳng `AccountBook`: VD-31b, 33, 33b, 33d (chạy cả bước dọn thật với đồng hồ giả), 33g, 33i, 33j, 33k. VD-33 ký đạt ở U3, qua bộ đọc thật.
- [ ] VD-38: test vòng đời, gọi đúng luồng gỡ, ghi danh lại, đổi người giữ, gỡ tiếp sau gián đoạn; đặt sẵn cả sổ và HTML trước khi chạy.
- [ ] Phần sổ của VD-30b: `appliedSeq` đổi **giữa** lúc đọc tài khoản và lúc ghi ⟹ sổ không có dòng mới.
- [ ] Test đỏ đi qua **bộ đọc thật** với phiên app-server giả: VD-33c, 33e, 33h, mỗi ca cho từng đường đọc mà nó áp dụng. `provider_status.py` chỉ đọc tài khoản một lần mỗi lượt, nên cần hai lượt.
- [ ] Mỗi `account/read` có mã người dùng gọi `observe` một lần với giờ của chính nó, **trước** `_identity` và trước khi so hai lần đọc: lượt thăm dò bị bỏ, hay thiếu email, vẫn đã ghi. `_identity` và luật an toàn của đường hạn mức giữ nguyên.
- [ ] Tệp lưu mã đã băm, không lưu mã thô; mỗi khoảng có mã người dùng đã băm và `ref` (có thể rỗng). Tối đa 1000 khoảng. Khóa `historyLostAt` theo SPEC §6: đặt khi bỏ khoảng cũ hoặc khi dựng lại tệp hỏng; tệp chưa từng có thì không đặt.
- [ ] Tệp **không** nằm trong `KEEP_IN_RUNTIME`: gỡ ghi danh, ghi danh lại, đổi người giữ đều xóa.
- [ ] MUT-25 vế 1, 2, 4, 6, 7, 8, 9; MUT-21 vế 1.
- [ ] Commit `feat(5b-u2): add account book with switch history`.

### U3. Codex

**Tệp:** `A/reader.py`, `A/validation.py`, `A/report.py`; tạo `tests/test_accounts_codex.py`.

**Giao (dùng chung cho U3 → U6):**

- mỗi mục `histories` có thêm `accounts_by_local_date: {date: [{ref, events, total}]}`; lượt chưa gắn không có mặt ở đây;
- mô hình trong bộ nhớ có thêm `account_emails: {ref: str | None}`, chỉ khi vé có `account_identity`. Email không đạt dạng ở SPEC §3 ⟹ `None`. Hai email khác nhau cho một `ref` trong một lần dựng ⟹ bỏ `ref` đó khỏi `accounts_by_local_date` và khỏi khóa này, lượt thành chưa gắn. Mọi chỗ ghi mô hình ra JSON, stdout hay tệp phải bỏ khóa này.

- [ ] Test đỏ bằng bộ đọc thật trên kho JSONL giả: VD-31 (phần dựng), VD-33.
- [ ] `ref` của 5B tính **lúc đọc đầu phiên**, khi còn mã gốc, là giá trị khác với `codex-creator-group` đang dùng cho báo cáo cũ; giữ cả hai.
- [ ] `ref` lấy từ cặp `creator_user_id`, `creator_account_id` ở đầu phiên; thiếu một trong hai ⟹ chưa gắn; bản sao mâu thuẫn giữ luật hiện có của `creator_groups` (chưa gắn). Giờ mở phiên là giờ của dòng `session_meta`.
- [ ] `report.py` cho qua đúng ba khóa, `ref` khớp 64 ký tự hex.
- [ ] Commit `feat(5b-u3): attribute codex usage to accounts`.

> **Điểm dừng 1** (sau U1 → U3): toàn bộ `python -m unittest discover -s tests`, `compileall`, kiểm hồ sơ Claude thật không đổi.

### U4. Claude

**Tệp:** `A/claude_usage.py`, `A/adapters.py` (chỉ xuất hàm băm dùng chung), `A/validation.py`; tạo `tests/test_accounts_claude.py`.

**Giao:** cột `match_key`, `account_ref` (cho phép `NULL`) của `usage_request`; `UsageLedger.accounts_by_match_key(keys) -> dict[str, tuple[str, str]]` trả (`ref`, email); cùng hai khóa như U3.

- [ ] Test đỏ, đi qua **hai bộ đọc thật**: VD-32, 32b, phần Claude của 32c.
- [ ] `_store_request` so trùng cả bộ `fields` và cộng `fields[-4:]`: **không** nối hai cột mới vào bộ đó, truyền riêng. Test: nhận lại một dòng có trước khi thêm cột ra `duplicates`, không bị cách ly.
- [ ] Khóa ghép phía log là `events.request_hash` có sẵn trong kho; bộ đọc hiện chưa lấy cột này.
- [ ] Sổ cũ được thêm cột bằng `ALTER TABLE`; dòng cũ để `NULL`, không ghép. Không đổi cách băm phía log.
- [ ] Dòng cách ly, thiếu mã yêu cầu, hai dòng cùng khóa ghép ⟹ không ghép. Lượt workflow bị loại như ở tổng.
- [ ] MUT-21 vế 2, 3.
- [ ] Commit `feat(5b-u4): attribute claude usage to accounts`.

### U5. Antigravity

**Tệp:** `A/agy_invocation.py` hoặc `A/agy_account_usage.py` (chỉ thêm hàm đọc), `A/validation.py`; tạo `tests/test_accounts_antigravity.py`.

- [ ] Test đỏ: VD-34, từng ca trong ô.
- [ ] Ghép `events.store = invocation_events.store` và `events.id = invocation_events.event_id` với lượt đã đếm; email lấy từ `events.email` sau đối soát; tự loại nguồn khác `agy-cli`.
- [ ] MUT-22, MUT-25 vế 3. MUT-22 vế 1 cần một ca chạy chuỗi gọi thật (trước lần gọi, sau lần gọi, rồi đọc lượt), không chèn thẳng `events.email`.
- [ ] Commit `feat(5b-u5): attribute antigravity usage to accounts`.

### U6. Dựng và gửi

**Tệp:** `A/be_batch.py`, `A/be_uploader.py`, `A/__main__.py` (che email ở `--dry-run`), `tests/be_fake.py`; tạo `tests/test_accounts_upload.py`.

**Giao:** mỗi mục `tools[]` có `accounts` khi vé có `account_identity`; vắng hẳn trường khi không. `upload(..., on_days_accepted=None)`: gọi sau mỗi lô được nhận với đúng các mục ngày **đã gửi** có kết quả `ACCEPTED` hoặc `UNCHANGED`. U8 dựng HTML từ đây; dữ liệu này không vào `days`, JSON trả về hay checkpoint.

- [ ] `StatefulUsageBe` hiểu `accounts`: kiểm như SPEC §3, giữ mức lớn nhất, trả 403 mã mới khi chưa xác nhận.
- [ ] Test đỏ mức C: VD-30, 30b (thân POST), 31, 32c(b), 35, 35b (phần gửi), 37.
- [ ] Gộp nhiều kho của một công cụ theo `ref`. Trần 20 theo SPEC. Tổng của công cụ **không đổi** một đơn vị nào so với trước 5B.
- [ ] `NOT_OBSERVABLE` ⟹ `accounts: []`.
- [ ] 403 `DEVICE.ACCOUNT_IDENTITY_NOT_ACKNOWLEDGED` ⟹ nhánh dựng lại chung với 409, dùng chung bộ đếm một lần; phiên không `ACTIVE` ⟹ dừng.
- [ ] MUT-20 vế 1, 2; MUT-23 vế 1.
- [ ] Commit `feat(5b-u6): send account breakdown after consent`.

> **Điểm dừng 2** (sau U4 → U6): như điểm dừng 1, thêm chạy lại toàn bộ test T2 và R9 của 5A mà không sửa kỳ vọng.

### U7. Gửi bổ sung

**Tệp:** `A/be_uploader.py`; tạo `tests/test_accounts_backfill.py`.

**Giao:** checkpoint thêm `pendingRefs: {tool: {date: [ref]}}`, `sentUnattributed: {tool: {date: số lượt}}`; tệp cũ thiếu hai khóa vẫn đọc được.

- [ ] Test đỏ mức C: VD-32c(a), 33f, 36, 36b, 36c.
- [ ] `_load_checkpoint` dựng lại object chỉ với khóa cũ, và cuối lượt còn tải lại một lần: thêm hai khóa mới ở đó, kiểm kiểu, cắt ngày quá 14 ngày. Thiếu số chưa gắn của cặp đã xong ⟹ coi như đã gửi toàn bộ lượt là chưa gắn.
- [ ] Mỗi lượt đã đọc trọn cửa sổ (`D25-12`), nên đổi thứ tự trong `upload`: dựng số cho cả cặp đã xong, rồi mới quyết `needed_pairs` và lọc (hiện `needed_pairs` rỗng thì thoát trước khi dựng). Vẫn bỏ các ngày trong `sent_ok_dates` khi dựng lại: thêm cặp mà `accounts` sau khi cắt 20 có `ref` đang chờ kèm email, và cặp có phần chưa gắn lớn hơn số đã gửi. Chỉ xét khi vé có `account_identity`.
- [ ] Cập nhật theo thân request được `ACCEPTED` hoặc `UNCHANGED`, độc lập với `done` (ngày `REJECTED` cũng có thể vào `done`). `ref` rời danh sách khi request **có đúng `ref` đó kèm email** được nhận ở ngày đó.
- [ ] MUT-24, MUT-25 vế 5.
- [ ] Commit `feat(5b-u7): resend days when an account becomes known`.

### U8. Hiển thị và văn bản

**Tệp:** `A/report_html.py`, `A/desktop_worker.py`, `A/desktop.py`, `USER_GUIDE_VI.md`, `WINDOWS-APP-VI.md`, `docs/RUNBOOK-IT.md`; tạo `tests/test_accounts_display.py`.

- [ ] Test đỏ: VD-39, phần HTML của VD-35b, và bốn dòng của bảng HTML ở SPEC §6, trong đó mã 0, 6 và 7 mỗi mã một ca; ca mã 7 có một ngày nhận, một ngày bị từ chối, chỉ ngày nhận vào bảng. MUT-23 vế 2.
- [ ] Worker gom các ngày từ `on_days_accepted` vào bộ nhớ của lượt rồi đưa cho phần dựng HTML; không lấy từ `collected_snapshot`.
- [ ] `docs/RUNBOOK-IT.md` do T3 tạo; chưa có thì tạo. Phần HTML đang nói mọi số liệu chỉ ở máy cũng phải đổi theo cờ.
- [ ] Câu cam kết không gửi email đổi theo cờ ở cả ba chỗ SPEC nêu. Email trong HTML được thoát ký tự như mọi chuỗi khác.
- [ ] Runbook thêm thứ tự: BE → phát hành thông báo → nhân viên xác nhận → cài Tool mới.
- [ ] Commit `feat(5b-u8): show accounts sent and update the notices`.

### U9. Đóng gói và ghép thử

- [ ] Đóng gói EXE **trước**, đặt `AI_COLLECTOR_DESKTOP_ZIP` trỏ tới ZIP của chính bản vừa đóng, rồi chạy `tests/test_desktop_frozen.py` và `tests/test_desktop_uninstall_frozen.py`. Ghi số test bị bỏ qua; thiếu biến này thì hai bộ đó tự bỏ qua mà vẫn xanh.
- [ ] Ghép với BE cục bộ của làn B, hồ sơ giả, dữ liệu tổng hợp: ghi danh → xác nhận → gửi → đọc `GET /devices/{id}/usage` → so từng số.
- [ ] Viết các bước VD-40 và VD-41 cho Owner chạy trên máy thật. Neon không chạy với tài khoản thật, không ghi hai ca này là đã đạt.
- [ ] `PROGRESS-5B-T.md` trong `be-integration/`.

> **Điểm dừng 3:** toàn bộ test, MUT-20 → MUT-25, EXE. Dừng, báo Owner, chờ review.

## 5. Rủi ro SPEC không nêu thành VD

| Ca | Phải ra | Task |
| --- | --- | --- |
| Nâng cấp từ bản 5A: trạng thái, checkpoint, sổ Claude cũ còn trên máy | đọc được cả ba, không ghi danh lại, không mất ngày đã gửi | U1, U4, U7 |
| Hai bản cài dùng chung thư mục trạng thái, một bản 5A, một bản 5B | bản 5A giữ khóa lạ; bản 5B không tin cờ cũ (VD-30b) | U1 |
| `ai-accounts.json` hỏng | dựng sổ mới, không dừng lượt gửi; phiên mở trước lúc dựng lại thì chưa gắn (VD-33g) | U2 |
| Email dài hoặc có ký tự HTML trong báo cáo | hiện nguyên văn, không chạy như mã | U8 |
| Một lô 7 ngày, ba công cụ, mỗi cặp 20 tài khoản vượt 100 KiB | chia đôi theo đường 413 sẵn có, không mất ngày nào | U6 |

## 6. Lệnh

```bash
python -m unittest discover -s tests
python -m compileall -q ai_collector tests scripts
python -m ai_collector demo
python scripts/build_desktop.py
```
