**Readiness: PROMPT-DOT-5, PLAN 1.2, SPEC 1.2, SPEC-5A §10.11, PATCH-R10**

Chỉ đọc. Mã đối chiếu: Tool `98e45fe`, BE `origin/dev` `f40d30661` (`src`, `prisma`, `test` không đổi so với `369d98dcb`). Không chạy collector hay test. Việc duy nhất có chạy: `git apply` PATCH-R10 trên bản chép ở thư mục nháp, để đo kiểu xuống dòng.

## Kết luận: CHƯA sẵn sàng
1 Critical, 18 Required, 8 Nit. Thứ tự Phần 0 → 2 → 1 → 3 chạy được. Mọi điểm sửa được bằng chữ. Nên sửa trước tiên: N-01 (VD không thể ra đúng), N-12 (test đụng Task Scheduler thật của Owner), N-02, N-03, N-04 (coder gặp ngay ở Phần 0).

Điều kiện bắt đầu của PROMPT hiện **sai**: trên `origin/dev` (bản cục bộ, không fetch) chưa có `SPEC-DOT-5.md`, `PLAN-DOT-5.md`, `PATCH-R10.diff`; `SPEC-5A.md` còn 0.9.17. Phải merge PR tài liệu trước khi giao.

## 1. Các điểm của egm/11

| Mã | SPEC | PLAN | Kết quả |
| --- | --- | --- | --- |
| RD-1 | khoản 1, 6 | L2, L3 | Đóng (a), (b), (d). (c) còn hở ở bước `consume`: N-07. Chú thích `RunConsent.tools` lệch SPEC: N-05 |
| RD-2 | `scope` | L2, L3 | Đóng. Sinh N-14 (ô tick và sẵn sàng của lượt có `scope`) |
| RD-3 | ba chỗ | L3 | Đóng, trừ ca yêu cầu mới đến khi lượt có `scope` đang hiện: N-14 |
| RD-4 | khoản 1, 4 | L2, L3 | Đóng cho giữa lượt. Hủy **trước** khi chạy chưa có mã: N-06 |
| RD-5 | khoản 3, VD-53g | L3 | **Chưa đóng:** N-01 |
| RD-6 | hai dấu | L2, L3 | Đóng |
| RD-7 | bảng kết quả | L3 | Đóng phần bảng. Không VD nào kiểm: N-17 |
| RD-8 | khoản 2, 4 | L1, L2 | Đóng cả bốn |
| RD-9 | khoản 8, VD-54(e) | L4 | Đóng. Ca không còn lần dựng nào: N-09 |
| RD-10 | khoản 3, 7 | L3 | (a), (b), (c), (d) đóng. Luật chuyển thư mục mới thêm không làm được: N-11 |
| RD-11 | khoản 1 | L2 | Đóng cho giữa lượt. Mất trạng thái dừng lúc mở app: N-10 |
| RD-12 | VD-50 | L3 | Đóng |
| RD-N1 → N6, N8 | có | có | Đóng |
| RD-N7 | khoản 7 | không có bước | Chưa đóng: N-11 |

## 2. Đi từng VD của §12.2

| VD | Kết quả | Vì sao |
| --- | --- | --- |
| 50 | Đạt | `verify_now` chỉ ghi `askSeq` trước khi gọi mạng (`collection_policy.py:880-886`), 503 ⟹ `retry_later`, mã 6; `_finish_run` chép `uploadExit` ra `code` (`desktop.py:408-411`) |
| 51(a), (c) | Đạt | `run_may_continue` không so `epoch`; tập = phiên ∩ `autoSend.tools` |
| 51(b) | Đạt | 409 ⟹ `on_ticket(None)`, rồi `consent_missing`, mã 2, không HTML. Khớp Phần 0 |
| 51b | Đạt nếu phép so đứng trước `before_collect` | PLAN đã ghi _sau lần hỏi phiên đầu_ |
| 51c | **Không đạt theo PLAN** | Cấu hình chỉ dựng một lần nên không có nguồn Claude: N-05 |
| 52, 52b | Đạt | `cancel` ra mã 3; `may_record` nhận `STOPPED` và không đòi mạng |
| 53, 53f | Đạt | Cần chốt ô tick của lượt `scope`: N-14 |
| 53g | **Không đạt trên đường thật** | N-01 |
| 53b | Đạt | |
| 53c | Đạt | `apply_session` chép `dict(current)` nên giữ `autoSend` |
| 53d(a), (b) | Thiếu dữ kiện | `consume` chỉ trả `approved: false`; mã thoát không có trong bảng: N-06 |
| 53d(c) | Đạt | |
| 53e | Đạt ở mức U, hở ở đường thật | N-07 |
| 54(a) → (e) | Đạt | Ca mốc mới đóng cửa sổ chưa có: N-09 |
| 55 | Đạt trên giấy | Cách chạy test chưa an toàn: N-12. Chuyển thư mục: N-11 |
| 56 | Của Owner | |

**Các ca được yêu cầu soát thêm**

| Ca | Kết quả |
| --- | --- |
| Bấm tay cùng lúc với lịch | Đủ: chờ `current` xong |
| Hộp hỏi đang mở khi lịch chạy | Đủ nhờ ô riêng |
| App khay đóng | Đủ (`_start_ui`) |
| Gỡ rồi ghi danh lại | Đủ |
| Cờ email đổi giữa lượt (Phần 3) | Đủ, cùng đường `_AcceptWindowChanged`, nên 403 mới cũng qua `on_ticket(None)` |

**MUT-30 → 36:** đúng số vế và đúng vị trí, trừ hai vế:
- MUT-35 vế 2 không bị VD-53d(b) bắt (N-06).
- MUT-35 vế 4 không có ca _đang dừng sẵn rồi lịch chạy_ (N-17).

## 3. Phát hiện mới

### N-01 — Critical — VD-53g: worker chỉ chạy một lần, rồi lượt tự gửi treo mãi
- **Vị trí:** SPEC khoản 3 (_Lỗi tài khoản_), VD-53g; PLAN L3 (_Tự duyệt_, _Tệp trạng thái_).
- **Kịch bản:** Codex đã đăng xuất. Worker chạy lần 1, trả lỗi tài khoản. App tạo lại với `needs_setup=True` và kiểm lại bằng đúng phép kiểm của worker (`check_accounts`), nên cũng ra chưa đăng nhập. `accounts_ready` sai (`desktop_accounts.py:177-181`), `tick()` không duyệt. Ô tự gửi đầy mãi, tệp trạng thái không có kết quả, hôm sau lịch lại ghép vào lượt treo này. Test dùng setup giả luôn _sẵn sàng_ sẽ xanh và che lỗi. Ca ảnh chụp ghi chưa sẵn sàng ngay từ đầu cũng treo.
- **Chữ thay, SPEC khoản 3, gạch _Lỗi tài khoản_:**
  > Worker báo lỗi tài khoản ⟹ app kiểm lại **một** lần. Kiểm lại thấy sẵn sàng ⟹ chạy lại một lần; vẫn lỗi ⟹ kết thúc với mã lỗi đó. Kiểm lại thấy **chưa** sẵn sàng ⟹ kết thúc ngay với mã lỗi của công cụ đó, không chạy worker nữa. Ảnh chụp lúc lịch tới ghi chưa sẵn sàng thì cũng kiểm lại một lần rồi theo đúng luật này. Lượt tự gửi không bao giờ chờ người đăng nhập. Kết thúc: `reportExit` 2, `uploadExit` null, `error` là mã lỗi, mã thoát 2. Lượt chạy lại giữ nguyên `clients` và dấu của yêu cầu cũ, broker chưa đóng yêu cầu ở giữa.
- **VD-53g, cột _Thì_:**
  > (a) kiểm lại vẫn chưa đăng nhập: worker chạy đúng **một** lần; (b) kiểm lại ghi sẵn sàng mà worker vẫn lỗi: đúng **hai** lần. Cả hai: tệp trạng thái có mã lỗi tài khoản, ô tự gửi trống, lịch hôm sau chạy bình thường.

  MUT-36 vế 5 bắt bằng ca (b).

### N-02 — Required — VD-118b không xảy ra trên đường thật
- **Vị trí:** SPEC-5A §10.11 khoản 3 gạch 2, VD-118b.
- **Bằng chứng:** app luôn lưu lựa chọn vào `desktop-agents.json`. Chọn Codex mà phiên chỉ còn Claude ⟹ `effective_tools` rỗng ⟹ `verify_now` trả `tool_not_allowed` (`collection_policy.py:987-989`) ⟹ `UploadStop` mã 2, không phải `NOTHING_TO_SEND` hay `COMPLETE`. VD chỉ xanh khi test truyền `agents=` mà không có tệp lựa chọn. Coder làm test đường thật sẽ đỏ dù đã áp PATCH, mà không được sửa VD.
- **Chữ thay, VD-118b:**
  > Cho: `desktop-agents.json` chỉ có Codex… Thì: mã 2, `tool_not_allowed`; (a) `days` rỗng, (b) `days` 7 ngày; cả hai không có HTML mới.

  Khoản 3 gạch 2 bỏ cụm _hoặc công cụ của lượt bị rút hết_; thêm vào gạch 3: _mọi công cụ người dùng chọn đều bị rút ⟹ `tool_not_allowed`, mã 2, không HTML mới_.

### N-03 — Required — F3 làm hỏng lại kiểu xuống dòng F1 vừa sửa
- **Vị trí:** PLAN F1, F3; khoản 9.
- **Đã thử:** đưa hai tệp về CRLF rồi `git apply --ignore-whitespace`. Kết quả `be_batch.py` 165 CR trên 173 dòng, `validation.py` 859 trên 860. PATCH là LF nên dòng thêm mới là LF.
- **Chữ thêm vào F3:**
  > Áp xong, đổi các dòng mới của `A/be_batch.py`, `A/validation.py` sang CRLF trước khi commit. `git ls-files --eol` của hai tệp phải ra `i/crlf w/crlf`.

  Thêm lệnh này vào Điểm dừng 0.

### N-04 — Required — Mã lỗi mới bị app lọc mất
- **Vị trí:** PATCH-R10 (`desktop_errors.py`), PLAN F4 và L2.
- **Bằng chứng:** PATCH chỉ thêm câu vào `REASON_LABELS_VI`. App lọc bằng `safe_error(…, WORKER_ERRORS)` (`desktop_worker.py:247`), mã lạ thành `collector_exit_2`, màn ghi _Lỗi chưa rõ_. `auto_send_off` và `paused` ở L2 cũng vậy.
- **Chữ thay:**
  > Thêm `rebuild_failed` (F4), `auto_send_off`, `paused` (L2) vào **cả** `WORKER_ERRORS` và `REASON_LABELS_VI`. Test đọc câu trên màn, không chỉ đọc JSON của worker.

  L2 thêm `A/desktop_errors.py` vào danh sách tệp.

### N-05 — Required — VD-51c: công cụ trở lại nhưng không có nguồn để đọc
- **Bằng chứng:** `_ensure_prepared` trả lại cấu hình đã dựng ở lần đầu (`desktop_worker.py:825-843`), đã lọc theo vé cũ. Claude trở lại sau 409 không có trong `sources`, `be_batch.py:116-119` ghi mọi ngày vào `missing`. Lượt vẫn `COMPLETE` mà không gửi Claude.
- **Chữ thêm vào L3, mục _Tập công cụ khi dựng lại_:**
  > Tập của lượt đổi sau khi dựng lại ⟹ dựng lại cấu hình tạm theo vé mới, giữ nguyên tên báo cáo đã giữ chỗ. VD-51c kiểm số Claude trong thân POST và `missing` không có Claude.
- **Chú thích trong L2 trái SPEC.** Thay `tools` thành:
  > tập của lượt lúc bấm hoặc lúc xếp hàng, tên `codex`/`claude`/`antigravity`; dùng cho `consent_still_valid`. `run_may_continue` so với `consent.tools` ở lượt hỏi, với `autoSend.tools` **đang lưu** ở lượt tự gửi.

### N-06 — Required — Hủy trước khi chạy: thiếu mã, và MUT-35 vế 2 không bị bắt
- **Vị trí:** SPEC khoản 4 (bảng), VD-53d(a), (b); PLAN L2.
- **Bằng chứng:** `_dispatch('consume')` chỉ trả `approved: false`, worker in `fresh_account_confirmation_required` (`desktop_requests.py:466-498`). App không biết là bỏ, tạm dừng hay `epoch` đổi, mà ba ca xử khác nhau. Bảng chỉ có dòng _giữa lượt_. Bỏ phép kiểm ở `consume` thì `run_may_continue` vẫn dừng với cùng kết quả, nên VD-53d(b) vẫn xanh.
- **Chữ thêm vào bảng khoản 4:**
  > bỏ tự gửi / tạm dừng khi còn ở hàng đợi hoặc chưa dùng quyền chạy: `auto_send_off` / `paused`, 0 / null, mã 3, không `days`.
- **PLAN L2:**
  > `consume` bị từ chối trả thêm `reason` là `auto_send_off`, `paused` hoặc `consent_changed`; worker in nguyên. `consent_changed` ở lượt tự gửi ⟹ xếp lại một lần, lần hai ⟹ kết thúc mã 6 `retry_later`; ở lượt hỏi ⟹ hỏi lại.
- **VD-53d(b), thêm:** _máy chủ giả không nhận request nào, kể cả GET phiên_.

### N-07 — Required — Chạy lại sau `rebind_required` bị chính `consume` từ chối
- **Vị trí:** SPEC khoản 1, khoản 6; PLAN L2.
- **Kịch bản:** quyền chạy mới vẫn đi qua `consume`, mà `consume` dùng `consent_still_valid`: so cả `epoch` và đòi tập bằng nhau. `epoch` đổi, hoặc một công cụ bị rút trong lúc gắn lại ⟹ bị hủy, trái _ít hơn vẫn đi tiếp_.
- **Chữ thêm:**
  > Quyền chạy cấp lại sau `rebind_required` mang dấu `resumed`; `consume` thấy dấu này thì dùng `run_may_continue`, không so `epoch`. `enrollmentId` khác ⟹ hủy, hỏi lại.

  VD-53e thêm ca `epoch` đổi trong lúc gắn lại, đi qua `consume`.

### N-08 — Required — Lượt `refresh` có thể đọc công cụ chưa được đồng ý
- **Vị trí:** PLAN L3 (_Tập công cụ khi dựng lại_, _`run_may_continue` được hỏi…_).
- **Kịch bản:** đồng ý {Codex} cho lượt cập nhật tại máy, phiên vừa thêm Claude. PLAN bảo lượt hỏi truyền công cụ đã chọn, và mọi chỗ gọi `run_may_continue` đều nằm trong `upload`. Đổi `enabled_agents` thành tập đã chọn thì `refresh_main` đọc `agents ∩ vé` = {Codex, Claude} (`desktop_worker.py:738`).
- **Chữ thêm:**
  > Lượt `refresh` luôn truyền **tập đã đồng ý**, không truyền tập đã chọn; công cụ mới được phép thì bỏ qua, không dừng. `run_may_continue` được hỏi sau `verify_now` của `refresh_main`. VD-51b thêm ca (c): lượt `refresh` ⟹ không mở lịch sử Claude, vẫn có báo cáo Codex.

### N-09 — Required — Mốc mới đóng cửa sổ: báo cáo ghi sai
- **Vị trí:** chỗ nối §10.11 khoản 3, 4 với PLAN L4; SPEC khoản 8.
- **Kịch bản:** như VD-118, lô 1 nhận 7 ngày, mốc mới muộn hơn giờ chạy. HTML dựng bằng `_refresh_once`, đường _cập nhật tại máy_, nên câu mặc định là _Báo cáo này chưa được gửi đi_ dù đã gửi 7 ngày. Nếu có truyền biên nhận thì `on_days_planned` không được gọi lại (`window is None` rồi `break`, `be_uploader.py:515-517`), danh sách cuối vẫn là 14 ngày, thành _Đã gửi một phần_ trong khi kết quả là `COMPLETE`.
- **Chữ thêm vào L4:**
  > Lần dựng lại không còn gì để gửi (`window is None`, hết cặp, hoặc không dựng được ngày nào) ⟹ gọi `on_days_planned([])`. `_refresh_once` nhận cùng biên nhận và dùng cùng `send_statement` khi được gọi trong lượt gửi. VD-54(f), mức C: dữ kiện VD-118 ⟹ _Đã gửi lên máy chủ công ty_ với đúng 7 ngày.

  U8 dùng đúng đường này cho bảng tài khoản.

### N-10 — Required — Mở app sau khi chuyển thư mục làm mất _Tạm dừng_
- **Vị trí:** SPEC khoản 1, gạch cuối.
- **Bằng chứng:** lúc mở app, việc gắn lại chạy **trước** khi `RefreshController` nạp `desktop-state.json` (`desktop.py:119` rồi `:128`). Tệp này không nằm trong `KEEP_IN_RUNTIME` nên bị xóa, bộ nhớ chưa có gì để ghi lại.
- **Kịch bản:** Lan tạm dừng, thoát app, chuyển thư mục, mở lại ⟹ 17:00 tự gửi.
- **Chữ thay:**
  > Mọi đường gắn lại, kể cả lúc mở app, đọc `paused` **trước** khi xóa và ghi lại ngay sau đó; không đọc được ⟹ ghi là đang dừng. Test: đang dừng, gắn lại lúc mở app ⟹ vẫn dừng.

### N-11 — Required — _Chuyển thư mục cài thì sửa lịch_ không làm được theo cách nêu
- **Vị trí:** SPEC khoản 7, gạch cuối; PLAN L3 không có bước.
- **Bằng chứng:** chuyển thư mục ⟹ `needs_rebind` đúng (`enrollment.py:1366`) ⟹ `desktop-consents.json` bị xóa, app mất câu _Có_. Phép kiểm chủ so với thư mục **mới** nên lịch cũ thành _không thuộc bản cài này_ và không được đè. Mục tự khởi động nhớ lệnh cũ trong `desktop-preferences.json`, tệp được giữ.
- **Chữ thay:**
  > Tạo lịch xong thì ghi `schedule_root` vào `desktop-preferences.json`; xóa lịch thì bỏ. Mở app thấy `schedule_root` khác thư mục hiện tại ⟹ kiểm lịch bằng `Test-CollectorAction` với `schedule_root` **cũ**; đúng thì tạo lại cho thư mục mới và ghi lại câu _Có_; sai thì không đụng, dòng `SCHEDULE` thành chưa trả lời.

  Thêm ca này vào VD-55, mức U.

### N-12 — Required, làm trước khi giao — Test có thể tạo hoặc xóa lịch thật trên máy Owner
- **Vị trí:** PLAN L3 (nhóm `SCHEDULE`, `forget_device`); PROMPT mục _An toàn_.
- **Bằng chứng:** `Register-ScheduledTask … -Force` chạy với tên cố định dùng chung. 23 tệp test nhắc tới gỡ ghi danh; khi `forget_device` xóa lịch, các test đi qua hàm này sẽ gọi PowerShell thật, mỗi lần chờ tối đa 25 giây. `_profile_guard` không chặn Task Scheduler.
- **Chữ thêm vào PROMPT _An toàn_:**
  > Test không được đọc, tạo hay xóa lịch Windows thật. Ca VD-55 mức W chỉ Owner chạy.
- **PLAN L3:**
  > Tạo và xóa lịch đi qua một hàm nhận `runner`; `forget_device` nhận `remove_schedule=None` như `remove_hooks`. `tests/_profile_guard.py` chặn hàm mặc định cho mọi test (gọi tới là lỗi). Có một test khẳng định bộ chặn này.

### N-13 — Required — Test cũ dùng `scheduled-run` bản nguồn sẽ đỏ, PROMPT cấm đổi dữ liệu
- **Bằng chứng:** `test_r9…:678` (VD-111(b)) và `test_schedule.py:89-95` chạy bản nguồn không có `autoSend` và chờ gửi. `test_r5c…:206-210` chờ `enrollment_closed`, nên kiểm `autoSend` trước cổng là sai.
- **Chữ thêm vào L3:**
  > Thứ tự ở bản nguồn: `state_mismatch` → cổng (đã đóng, gỡ dở, dừng thu… trả lý do của cổng) → tạm dừng → `autoSend`. Test cũ chạy `scheduled-run` bản nguồn để kiểm việc **gửi** được thêm `auto_send` vào phần dựng cảnh (`gate_fixture.setup_gate` có sẵn tham số), không đổi kỳ vọng; liệt kê các test đó trong thân commit.

### N-14 — Required — Lượt hỏi có `scope`: ô tick, sẵn sàng và yêu cầu đến sau
- **Bằng chứng:** `RunGate.approve` đòi tick mọi công cụ đang được phép, `_ready()` đòi mọi tài khoản. Câu hỏi riêng cho Claude vẫn bắt tick Codex, và Codex đăng xuất thì không duyệt được Claude. Khi lượt {Claude} đã lên chỗ đang hiện, _Cập nhật ngay_ hoặc `desktop-upload` đến sẽ bị `RunGate.request` gộp vào (`desktop_requests.py:34-45`): người gọi nhận `COMPLETE` mà Codex không được gửi.
- **Chữ thêm vào khoản 3:**
  > Lượt có `scope` chỉ đòi ô tick và sẵn sàng của công cụ trong `scope`. Không yêu cầu nào gộp vào lượt có `scope`: yêu cầu hỏi khác đến lúc nó đang hiện thì yêu cầu mới lên chỗ hiện, lượt có `scope` về chỗ chờ, đồng ý chưa bấm thì bỏ.

### N-15 — Required — Lịch chạy khi máy không `ACTIVE`; tập rỗng giữa lượt
- **Kịch bản:** đang dừng thu hoặc chờ xác nhận ⟹ `_effective_agents` trả rỗng (`desktop.py:356-357`) ⟹ theo bảng khoản 4 thành `tool_not_allowed`, sai lý do. Ngoài ra dòng _tập của lượt rỗng_ (mã 2) đụng §10.11 khoản 3 khi `autoSend` {Codex} và phiên sau 409 chỉ còn Claude: Phần 0 ra mã 0.
- **Chữ thêm:**
  > Máy không `ACTIVE` khi lịch chạy ⟹ không xếp lượt, ghi lý do của trạng thái (`collection_stopped` 4, `not_acknowledged` 5, `credential_revoked` 3, `credential_invalid` 2) vào `error`, `reportExit` 0, `uploadExit` bằng mã đó. Dòng _tập của lượt rỗng_ chỉ áp **trước** khi lượt bắt đầu; giữa lượt theo `SPEC-5A` §10.11 khoản 3.

### N-16 — Required — Danh sách công cụ đổi do lượt xác minh nền
- **Vị trí:** SPEC khoản 1 (_`epoch` đổi không hủy, áp khoản 6_), khoản 6; `_post_batch`.
- **Kịch bản:** app hỏi phiên mỗi 5 phút. Phiên bỏ Claude giữa lượt ⟹ `epoch` đổi, mốc giữ nguyên ⟹ `verification_stale`, mã 2 (`be_uploader.py:343-353`). SPEC khoản 6 nói bỏ công cụ bị rút rồi gửi tiếp; PLAN U1 chỉ thêm trường hợp cờ.
- **Chữ thêm vào L3:**
  > `_post_batch`: cổng trả `verification_stale` mà trạng thái `ACTIVE`, cùng ghi danh và `epoch` **khác vé** ⟹ đi nhánh dựng lại chung như 409. `epoch` như cũ (quá 15 phút) ⟹ dừng như hiện nay.

  U1 khi đó chỉ cần làm `epoch` đổi theo cờ, và thêm riêng ca `appliedSeq` đổi. VD-51d: lượt nền bỏ Claude giữa hai lô ⟹ Codex gửi tiếp, mã 0.

### N-17 — Required — Bảng kết quả khoản 4 không VD nào kiểm
Các dòng _đang tạm dừng_, _tập rỗng_, `awaitingTools` và lệnh `on` ở EXE không có VD. MUT-35 vế 4 (_tạm dừng không chặn lịch_) trỏ VD-53d, nhưng ca đó bấm dừng **sau** khi xếp hàng.
- **Thêm VD-53h, mức C, qua `scheduled-run` bản EXE và bản nguồn:**
  > (a) đang tạm dừng rồi lịch chạy ⟹ `paused`, 0 / null, mã 3, `autoSend` còn; (b) công cụ duy nhất bị rút ⟹ `tool_not_allowed`, mã 2; (c) bản nguồn, có công cụ mới ⟹ gửi công cụ cũ, `awaitingTools` có tên công cụ mới; (d) EXE `auto-send on` ⟹ từ chối, không lưu.

  MUT-35 vế 4 trỏ **VD-53h(a)**.

### N-18 — Required — L3 quá lớn, thiếu tệp, thiếu chữ ký
- 11 VD, 4 nhóm MUT, app, broker, worker và Task Scheduler trong một commit.
- Thiếu tệp: `A/enrollment.py` (`forget_device`), `A/desktop_uninstall.py` (phép kiểm chủ lịch), `A/desktop_errors.py`, `tests/test_r1_ui_and_consents.py`, `tests/_profile_guard.py`.
- Không có khối **Giao** cho chỗ nối worker với `upload`.
- **Tách:** L3a (dấu, ba chỗ, tự duyệt: VD-52, 53, 53f, 53g); L3b (worker, `upload`: VD-50, 51, 51b, 51c, 53c, 53d); L3c (bản nguồn, bảng kết quả: VD-52 bản nguồn, 53h); L3d (`SCHEDULE`: VD-55).
- **Giao cho L3b:**
  > `upload(…, consent: RunConsent | None = None)`, `upload_main(…, consent=None)`. `None` chỉ dùng cho lệnh `be-upload` người dùng tự gõ và test cũ: hành vi như hiện nay. `desktop-worker` và `scheduled-run` luôn truyền; quyền chạy thiếu `RunConsent` ⟹ từ chối.
- Hàm `tools_of_run`, `consent_still_valid`, `run_may_continue` nên đặt ở `collection_policy.py`, vì `be_uploader.py` không nên import `desktop_requests.py`.

### N-19 — Required — Phần 3: gắn lại bản cài xóa sổ tài khoản mà không đánh dấu mất lịch sử
- **Vị trí:** SPEC §6 (_mất lịch sử_), PLAN U2.
- **Kịch bản:** sổ đã thấy B lúc 10:05. Gắn lại lúc 11:00 xóa `.runtime` trong **cùng** lần ghi danh. Tài khoản lại là A. Sổ mới chỉ có A ⟹ cả phiên mở 09:00 thuộc A, gồm lượt của B. Đây là gắn sai, loại lỗi có thể gây thu hồi oan.
- **Chữ thêm:**
  > Gắn lại bản cài trong cùng lần ghi danh ⟹ sổ mới có `historyLostAt` bằng giờ gắn lại.

  VD-33l, mức U: như VD-33 rồi gắn lại lúc 11:00, chỉ đọc thấy A ⟹ mọi lượt của phiên 09:00 chưa gắn.

### Nit
- **N-20.** Hai nghĩa của _T3_, _T2_ trong PROMPT: dòng 6 là gói T3 của 5A, dòng 31 là task T3 của Phần 1, dòng 38 là gói T2. Owner cũng gọi lịch tự gửi là T3. Đổi task Phần 1 thành **B1 → B15**, hoặc ghi _(Phần 1, task T3)_ và _gói T2 của 5A_.
- **N-21.** SPEC §9 còn dòng `D25-20` ghi thứ tự cũ và thiếu `D25-32`. Thêm `D25-32`, ghi ở `D25-20`: _thứ tự đã thay bằng `D25-32`_.
- **N-22.** Tin sửa Phần 0 hoặc 2 đến khi đang làm Phần 3 thì sửa ở nhánh nào chưa ghi. Đề xuất: _sửa trên `feat/5a-t2-delivery`, rồi merge vào `feat/5b-t-account-usage`; ghi cả hai SHA_.
- **N-23.** Lệnh có sẵn `consent set SCHEDULE yes` (`__main__.py:303`) ghi _Có_ mà không tạo lịch. Cho nó gọi cùng hàm, hoặc từ chối nhóm này.
- **N-24.** Dòng `SCHEDULE` khi máy đang dừng thu hoặc chờ xác nhận: ghi rõ _chỉ mờ khi chưa ghi danh_, để vẫn bấm _Không_ được.
- **N-25.** _Không treo màn_ mà PLAN không nói cách; `answer_consent` chạy trên luồng giao diện. Ghi: _chạy ở luồng nền, tối đa 25 giây, dòng hiện _Đang xử lý_ và khóa nút_.
- **N-26.** _Tạm dừng_ khi **chưa** có `autoSend`: câu ở khoản 5 áp cho mọi lịch, `D25-27` chỉ nói ca đã bật. Đề xuất: đang tạm dừng ⟹ luôn `paused`, không hỏi.
- **N-27.** Nên hỏi Owner: `autoSend` có cả Codex và Claude, Claude đăng xuất thì theo định nghĩa _sẵn sàng_ cả Codex cũng không gửi, dễ hiểu nhầm với câu _Claude chưa đăng nhập không được chặn Codex_. Quá 14 ngày là mất số. Khuyến nghị: gửi công cụ sẵn sàng, ghi công cụ còn lại vào tệp trạng thái.

## 4. Thứ tự, tên, lệnh
- Phần 2 không cần gì của Phần 1. Phần 3 vẫn đúng sau Phần 0 và 2, miễn sửa N-09, N-16.
- `feat/5a-t2-delivery` đang ở `98e45fe`, cây sạch. `be-5b-b` chưa tồn tại, coder tự tạo như PROMPT ghi. Các lệnh `pnpm` ở PLAN 1.5 tôi đối chiếu đều có trong `package.json`. Mốc migration `20261231010900` đúng là cuối cùng.
- Task Phần 0, L1, L2, L4 vừa cỡ. Hai tệp PROGRESS không trùng nhau. Tiền tố tên test nhất quán giữa PROMPT và PLAN.

## 5. Đọc hoặc gửi khi chưa đồng ý, lộ email
- **Đọc hoặc gửi khi chưa đồng ý:** N-08 (đọc), N-10 (gửi khi đã tạm dừng).
- **Gắn sai người:** N-19.
- **Lộ email:** không thấy đường mới trong Phần 2. Phần 3 giữ email ngoài `days`, checkpoint và tệp trạng thái, đúng SPEC §6.

## Chưa kiểm
- Không chạy test, EXE, app khay, Task Scheduler. Kết luận hành vi là đọc mã, trừ N-03 đã đo.
- Phần 1 chỉ kiểm nhất quán, lệnh, migration và nhánh; không soát lại từng task trên mã BE.
- §6 chỉ soi chỗ nối với Phần 0 và 2; không đi lại VD-30 → VD-39.
- Không chạy lại PATCH-R10 qua VD-115 → 120; chỉ đọc PATCH và áp thử.
- Bố cục màn điều khiển, hành vi `Register-ScheduledTask` với lịch của tài khoản khác: chưa thử.
- Không fetch, `origin/dev` là bản cục bộ.
