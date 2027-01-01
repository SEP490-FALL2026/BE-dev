# SPEC Đợt 6 lát T — Tool: bảo vệ và dọn dữ liệu trên máy nhân viên

- **Bản:** 0.5 (29/12/2026, thêm `D29-16` ở T3 khoản 7); 0.4 ngày 25/12/2026, theo EGM hai lượt và readiness ([tổng hợp](egm/00-TONG-HOP.md)). Đã code ở nhánh `feat/d6-tool-local-data`, đang sửa lượt R3. Mã đối chiếu: Tool-SEP 1.5.11 kèm bản vá R10, đọc tĩnh. Đợt 5 còn sửa cùng các tệp này nên coder phải đọc lại mã lúc bắt đầu.
- **Quyết định:** `D25-38` (nợ #31, #37; bỏ ý che email trong báo cáo). Kế thừa SPEC-5A §10 (cổng quyền thu, dọn khi gỡ) và SPEC-DOT-5 §6, §12.
- **Bắt đầu khi** Neon làm xong Phần 3 của Đợt 5. Tách nhánh từ commit cuối của Phần 3; không chờ `main`. Không phụ thuộc lát nào của máy chủ.
- `R` = thư mục `.runtime` trong thư mục cài. Đường dẫn mã tính từ `ai_collector/`.
- **Thuật ngữ.** `.Refresh`: khóa toàn máy theo người dùng, mỗi lượt thu giữ từ đầu tới cuối (`refresh_lease`). Khóa trạng thái: khóa tệp trong thư mục trạng thái (`state_lock`). Cổng quyền thu: phép kiểm trước mỗi lần đọc hoặc ghi (`check_cached`, `guarded_write`). Vé: kết quả cho phép của cổng (`Ticket`). Gắn lại bản cài: `rebind_if_needed`, có xóa dữ liệu trong `R`.

## Mục tiêu

Lan dùng Claude và Codex trên máy công ty. Hôm nay:

1. Email tài khoản AI của Lan nằm dạng đọc được trong `R`. Người dùng Windows khác trên cùng máy, hoặc ai chép được thư mục, đều đọc được.
2. Lan bỏ chọn Claude thì Tool thôi thu, nhưng số liệu Claude cũ vẫn nằm trên máy.
3. Tool còn mang phần gọi Claude Enterprise Analytics không ai dùng.

**Xong khi:** không tệp nào trong `R`, trừ báo cáo HTML, chứa email dạng đọc được; tài khoản Windows thường khác không mở được `R`; bỏ chọn công cụ thì số liệu của công cụ đó trong `R` không còn, trừ báo cáo HTML người dùng tự tạo bằng lệnh và báo cáo cũ của công cụ đã bỏ chọn từ trước bản này; không còn mã Claude Enterprise.

**Không làm:** che email trong báo cáo HTML (chính Lan cần xem); mã hóa cả tệp SQLite hay số token; đổi quyền thư mục trạng thái (mặc định ở `%LOCALAPPDATA%`, Windows đã khóa theo người dùng, và không chứa email); chống quản trị viên của máy hay mã độc chạy dưới chính tài khoản của Lan.

## T1. Khóa quyền thư mục `R` (nợ #31)

1. Quyền của `R`: **bỏ kế thừa**, chỉ còn ba chủ thể có toàn quyền, truyền xuống tệp và thư mục con: người dùng Windows đang giữ `R`, `SYSTEM`, nhóm `Administrators`.
2. Đặt quyền **sau** khi `claim_runtime` xác nhận `R` thuộc người đang chạy. Kiểm lúc mở app và đầu mỗi lượt thu; đang đúng thì không ghi gì. Hook của Antigravity và statusline **không** đặt quyền, để không chậm.
3. Chỉ đụng `R`. Không đụng thư mục cài, không đi theo liên kết: `R` là symlink hoặc junction thì bỏ qua bước này, các luật chặn liên kết sẵn có giữ nguyên.
4. Đặt không được (ổ `exFAT`, chính sách của máy) ⟹ báo mã `runtime_acl_not_applied` và **chạy tiếp**: app ghi vào `desktop.log`; worker và CLI in một dòng `{"warning":"runtime_acl_not_applied"}` ra **stderr**, stdout và mã thoát không đổi. Email vẫn được bảo vệ bởi T2.
5. Tài khoản Windows khác mở Tool ở cùng thư mục cài: không đọc được `owner.json` nữa. Kết quả vẫn phải là `runtime_other_user` với câu hiện có, không lỗi lạ, không tạo `R` mới.
6. Gỡ cài đặt, gỡ ghi danh, chuyển thư mục cài chạy như cũ.

## T2. Mã hóa email lưu trong `R` (nợ #31)

**Cách làm.** Dùng DPAPI của Windows, phạm vi người dùng (`CryptProtectData`, không hộp thoại): chỉ tài khoản Windows của Lan trên máy đó giải được. Không thêm thư viện, không tự giữ khóa.

DPAPI mỗi lần mã hóa ra một chuỗi khác nhau, nên trong SQLite không so sánh trực tiếp được. Vì vậy cột `email` lưu một **nhãn**, còn email thật nằm một lần duy nhất ở bảng riêng trong cùng tệp:

- `label_key`: một dòng, khóa ngẫu nhiên 32 byte đã mã hóa bằng DPAPI.
- `sealed_label(token, sealed)`: `token` = `v1:` + 64 ký tự hex của HMAC-SHA256(khóa, email); `sealed` = email đã mã hóa bằng DPAPI.
- Hai lần ghi cùng một email trong cùng một tệp ra cùng một `token`. Không dùng hàm băm không khóa, vì email công ty đoán được.

| Nơi lưu | Đổi thành |
| --- | --- |
| `claude-account-usage.db`, `usage_request.email` | nhãn |
| `antigravity-account-usage.db`, `events.email` | nhãn |
| `antigravity-invocation-usage.db`: `events.email`, `invocations.email_before`, `email_after`, `cli_account_status.email` | nhãn |
| `codex-account-snapshots.json` | mỗi mục thay `email` bằng `email_sealed` (DPAPI, base64) |
| `ai-accounts.json` (5B) | như trên, ở mọi chỗ có email |

**Luật.**

1. Email chỉ có mặt dạng đọc được ở: bộ nhớ, thân request gửi máy chủ (theo SPEC-DOT-5), báo cáo HTML trong `R/reports`. Không ở log, stdout, thông báo lỗi.
2. Số liệu, cách gộp theo tài khoản, `ref` của 5B và nội dung báo cáo **không đổi** so với trước khi mã hóa.
3. **Dữ liệu cũ.** Đọc được cả dạng cũ lẫn dạng mới. Lúc mở app, ở mọi trạng thái ghi danh, và trong mỗi lượt thu được phép chạy, chuyển dạng cũ sang mới trong một giao dịch cho mỗi tệp, rồi dọn để bản cũ không còn trong phần trống của tệp SQLite, WAL hay journal. Dọn chưa được vì tệp đang bận ⟹ lần sau làm lại, tới khi xong. Hook **không** chuyển dữ liệu cũ. Chuyển dữ liệu chạy cho **cả** công cụ không nằm trong lượt, tức công cụ vẫn được chọn nhưng công ty chưa cho thu. Công cụ không được **chọn** thì xóa theo T3, không chuyển. Bước này cũng xóa tệp tạm sót lại, tên đúng mẫu `.codex-account-snapshots.json-<16 hex>.tmp` (khi đang giữ khóa ảnh chụp Codex) và `.ai-accounts.json.<hex>.tmp` (khi đang giữ khóa trạng thái).
4. **Không giải mã được** (quản trị viên đặt lại mật khẩu Windows, chép `R` sang máy khác): không dừng lượt, không xóa số liệu, tổng token giữ nguyên. Email đó thành _không rõ_:
   - Claude: mục tài khoản vẫn còn, `email = null`, báo cáo ghi _Tài khoản chưa đọc được email_. Tài khoản có dòng mới hơn đọc được thì dùng email của dòng đó.
   - Antigravity: lượt tính vào phần chưa gắn tài khoản.
   - Codex: mục đó không vào báo cáo nhưng **giữ nguyên văn trong tệp** qua mọi lần ghi, tới khi hết hạn 30 ngày hoặc được thay bằng ảnh chụp mới cùng `key`.
   - `ai-accounts.json`: `email = null`, khoảng dùng và `ref` giữ nguyên.
5. Khóa cũ không giải được mà cần ghi ⟹ tạo khóa mới, ghi tiếp. Khi so một bản ghi Claude cũ với bản gửi lại: email cũ không đọc được thì coi là khớp, chỉ so các trường còn lại; **không** đánh dấu mâu thuẫn.
6. **Không mã hóa được lúc ghi:** không bao giờ ghi email dạng đọc được để thay. Claude ghi nhãn `v0:unknown`; Antigravity **vẫn ghi lượt**, cột email `NULL`, lý do `label_unavailable`; Codex không lưu ảnh chụp; `ai-accounts.json` ghi `email = null`.
7. Trộn hai sổ Antigravity để lập báo cáo: giải nhãn **trước** khi trộn, vì mỗi tệp có khóa riêng.
8. Email không còn dòng nào dùng thì xóa luôn khỏi `sealed_label`, chậm nhất ở lượt thu kế tiếp sau khi dòng cuối cùng hết hạn.

## T3. Dọn khi bỏ chọn công cụ (nợ #37)

1. Người dùng bỏ dấu một công cụ đang chọn, và trong `R` còn số liệu của nó ⟹ hộp hỏi, nút mặc định là _Không_:

   > Bỏ chọn Claude? Số liệu theo tài khoản của Claude và các báo cáo HTML do ứng dụng này tạo trên máy sẽ bị xóa. Báo cáo bạn tự chạy lệnh để tạo vẫn còn. Lịch sử của chính ứng dụng Claude và số đã gửi công ty không bị ảnh hưởng.

   _Có_ ⟹ lưu lựa chọn, rồi xóa. _Không_ ⟹ không đổi gì. _Còn số liệu_ = có ít nhất một tệp ở bảng dưới của công cụ đó, kể cả sổ rỗng; dòng **Cả ba** không tính, nên chỉ còn báo cáo HTML thì không hỏi và không xóa báo cáo; riêng `ai-accounts.json` chỉ tính khi có ít nhất một khoảng dùng hoặc một email. Không còn ⟹ lưu luôn, không hỏi. Bỏ nhiều công cụ một lúc ⟹ một hộp, nêu đủ tên.

2. Tệp bị xóa, gồm cả tệp `-wal`, `-shm`, `-journal` đi kèm:

   | Công cụ | Xóa trong `R` |
   | --- | --- |
   | Claude | `claude-account-usage.db` |
   | Codex | `codex-account-snapshots.json`; mọi khoảng dùng và cặp mã ⟷ email trong `ai-accounts.json` (sổ này chỉ chứa Codex; **giữ tệp** với `historyLostAt`); tệp tạm cùng hai mẫu ở T2 khoản 3 |
   | Antigravity | `antigravity-account-usage.db`, `antigravity-invocation-usage.db`, `antigravity-invocation-hook.log` |
   | Cả ba | báo cáo HTML do app tạo, vì một báo cáo gộp mọi công cụ |

3. **Giữ:** checkpoint gửi máy chủ, `autoSend`, thông tin cài hook (`antigravity-invocation-install.json`, cần để gỡ hook), cấu hình của chính hãng, báo cáo người dùng tự lưu nơi khác, hai tệp chẩn đoán hook `agy-hook-check.json`, `agy-statusline-health.json` (không có email, không có số liệu).
4. Phần Codex trong `ai-accounts.json` bị xóa thì ghi _giờ mất lịch sử_ (SPEC-DOT-5 §6, khóa `historyLostAt`) bằng giờ xóa, **chỉ khi** lần đó thật sự bỏ một khoảng dùng hoặc một email: phiên mở trước lúc đó sẽ là chưa gắn, không gán nhầm cho tài khoản đang đăng nhập khi chọn lại.
5. Thứ tự: lấy khóa `.Refresh` → lưu lựa chọn (cổng quyền thu chặn hook và bộ nhận ghi thêm) → **ghi dấu chờ xóa cho báo cáo HTML, ngay sau khi lưu, không việc nào chen giữa (31/12/2026)** → đóng bộ nhận Claude **nếu Claude bị bỏ** → lấy khóa trạng thái → xóa → nhả cả hai. Khóa `.Refresh` giữ cho một lượt đang chạy ở tiến trình khác không ghi lại thứ vừa xóa. Không lấy được `.Refresh` ⟹ không lưu, không xóa, màn báo `collector_busy`. Luôn lấy `.Refresh` trước khóa trạng thái. Chưa ghi danh thì không có khóa trạng thái, chỉ giữ `.Refresh`. Lỗi lưu lựa chọn ⟹ không xóa gì.
6. Mỗi sổ SQLite: xóa tệp chính trước, xóa được mới xóa `-wal`, `-shm`, `-journal`; tệp chính không xóa được ⟹ để nguyên cả bốn, vì thiếu nhật ký khôi phục thì sổ còn lại có thể hỏng. Còn tệp sót, hoặc đã lưu lựa chọn mà không lấy được khóa trạng thái ⟹ dòng trạng thái hiện mã `tool_data_left`: _Đã bỏ chọn công cụ. Còn dữ liệu cũ chưa xóa được, ứng dụng sẽ thử lại lần sau._
7. **Xóa sót** (tệp đang bị giữ, app tắt giữa chừng) ⟹ lần mở app sau và đầu mỗi lượt thu xóa nốt mọi tệp ở bảng trên của công cụ **không** được chọn, không hỏi lại. Nhờ vậy số liệu của công cụ đã bỏ chọn từ trước bản này cũng được dọn. Chỉ làm khi đọc được tệp lựa chọn; tệp thiếu hoặc hỏng ⟹ không xóa gì. **Báo cáo HTML** (`D29-16`, thay luật _chỉ xóa ở lúc bỏ chọn_): tệp xóa trượt lúc bỏ chọn được đánh dấu chờ xóa trong sổ báo cáo của app; bước này thử xóa lại **chỉ** các tệp có dấu, kể cả khi không công cụ nào còn số liệu. Báo cáo tạo sau lúc bỏ chọn không bị đụng.
8. Công ty rút quyền thu một công cụ **không** phải là bỏ chọn: không xóa theo mục này.
9. Chọn lại sau đó: số lượt và token vẫn đủ vì đọc từ lịch sử của hãng; phần theo tài khoản bắt đầu từ lúc chọn lại, phần trước đó là chưa gắn.

## T4. Gỡ Claude Enterprise (nợ #37)

1. Xóa `claude_enterprise.py`, nhánh gọi trong `__main__.py`, hai biến môi trường `CLAUDE_ENTERPRISE_ANALYTICS_KEY`, `CLAUDE_ENTERPRISE_ACTOR_IDS`, và phần hiện trong `report_html.py`.
2. Xóa test của phần đó. Test chung chỉ bỏ ca Enterprise, các ca khác giữ nguyên kỳ vọng.
3. Tài liệu: bỏ mục Enterprise và dòng nguồn S19 trong tệp `docs/usage-explained/AI-Collector-1.5.2-…md`, sửa chỗ nhắc _[S19]_, dựng lại ZIP cùng thư mục từ tệp đã sửa; trong `verify-and-package.py` đổi số nguồn thành 18 và bỏ phép kiểm `VERSION`. `README.md`, `USER_GUIDE_VI.md` không có mục này. `docs/ghi-chu-thay-doi.md` là nhật ký: giữ mục cũ, thêm một mục mới ghi đã gỡ.
4. Đặt hai biến môi trường đó thì Tool không gọi mạng và không báo lỗi.

## Tài liệu và phiên bản

- `USER_GUIDE_VI.md`: thêm email được mã hóa thế nào, ai mở được `R`, bỏ chọn công cụ thì xóa gì.
- Tăng phiên bản Tool. Bản mới đọc được dữ liệu bản cũ; cài lùi về bản cũ sau khi đã chuyển thì phần theo tài khoản không dùng được. Ghi rõ điều này trong ghi chú phát hành.

## Ví dụ nghiệp vụ

Mức test: U = unit; W = cần Windows thật (DPAPI, ACL), chạy trong thư mục tạm; C = đi qua lệnh hoặc app thật với hồ sơ giả.

| Mã | Cho | Khi | Thì | Test |
| --- | --- | --- | --- | --- |
| VD-T1 | `R` kế thừa quyền, nhóm `Users` đọc được | mở app | quyền của `R` và một tệp con chỉ còn người dùng, `SYSTEM`, `Administrators`; mở lần hai không ghi lại quyền | W |
| VD-T1b | `R` có quyền chỉ cho `SYSTEM` (giả người dùng khác) | mở app, chạy CLI, chạy hook | app và CLI báo `runtime_other_user`; hook trả `{}`; không có tệp nào được tạo | W |
| VD-T1c | đặt quyền lỗi | (a) mở app; (b) chạy `local-report` | (a) `desktop.log` có `runtime_acl_not_applied`; (b) stderr có mã đó, stdout vẫn là một JSON, mã 0 | C |
| VD-T1d | `R` là junction trỏ ra thư mục khác | mở app | quyền thư mục đích không đổi | W |
| VD-T1e | `R` đã khóa quyền | gỡ cài đặt; ca hai: gỡ ghi danh rồi ghi danh lại | chạy xong như trước T1 | W |
| VD-T2 | Claude `lan@congty.vn` 3 lượt 600 token; Antigravity 2 lượt nguồn `agy-cli`, tài khoản nhận qua **chính lệnh statusline**, có đủ `PreInvocation` và `PostInvocation`; thêm 1 lượt ghi thẳng bằng `Ledger.record` vào `antigravity-account-usage.db`; Codex một ảnh chụp; sổ 5B có một tài khoản | chạy đủ một lượt, rồi quét byte **mọi** tệp trong `R` trừ `reports/`, cả UTF-8 lẫn UTF-16 | không tệp nào có `lan@congty.vn`; báo cáo HTML có; tổng và số tài khoản như trước khi mã hóa | C + W |
| VD-T2b | cùng email ghi hai lần vào một sổ; ghi vào hai sổ | đọc cột `email` | trong một sổ: cùng nhãn; giữa hai sổ: khác nhãn; cả hai không bằng SHA-256 của email | W |
| VD-T2c | sổ của bản cũ: 200 dòng Claude, 50 dòng Antigravity, 1 ảnh chụp Codex, một tệp tạm Codex sót lại; người dùng **vẫn chọn cả ba**, công ty chỉ cho thu Codex; mỗi sổ đã có 100 dòng với email `cu@congty.vn` bị xóa trước đó khi `PRAGMA secure_delete=OFF` (test xác nhận byte `cu@congty.vn` có trong tệp) | mở app | cả ba nơi đã sang dạng mới; tệp tạm mất; quét byte không còn cả hai email; tổng theo tài khoản bằng trước | W |
| VD-T2d | như VD-T2c, tiến trình khác đang giữ `BEGIN IMMEDIATE` trên sổ Claude | mở app; rồi thả khóa, mở lại | lần đầu không lỗi, báo cáo vẫn đúng; lần sau quét byte không còn email | W |
| VD-T2e | hook Antigravity ghi vào sổ còn dòng dạng cũ của cùng email | lập báo cáo | **một** tài khoản, tổng gồm cả dòng cũ và mới | W |
| VD-T2f | khóa DPAPI không giải được (giả lỗi giải mã), đang có Claude 600, Antigravity 100, Codex một ảnh chụp | lập báo cáo | Claude: một tài khoản không rõ email, 600; Antigravity: 100 chưa gắn; Codex: không ảnh chụp cũ; lượt kết thúc mã 0 | C |
| VD-T2g | như VD-T2f; Claude gửi lại đúng một yêu cầu cũ, rồi một yêu cầu mới của cùng tài khoản | nhận | yêu cầu cũ là trùng, không thành mâu thuẫn; tài khoản hiện lại email từ dòng mới, tổng gồm cả dòng cũ | U |
| VD-T2h | mã hóa lỗi lúc ghi | nhận một lượt Claude; một lượt Antigravity qua hook thật; một ảnh chụp Codex; một lần đọc tài khoản vào `ai-accounts.json` | hai lượt vẫn được đếm, không gắn email; tệp ảnh chụp không đổi, báo cáo ghi `snapshot_save_failed`; khoảng dùng và `ref` vẫn được ghi, `email = null`; quét byte không có email | U |
| VD-T2i | sổ Antigravity theo khoảng và sổ theo hook, cùng email, khác lượt | lập báo cáo | một tài khoản, tổng là tổng hai sổ | W |
| VD-T2j | 5B: trước và sau khi chuyển dạng | dựng lô | `accounts` giống hệt, kể cả `ref` | C |
| VD-T2k | sổ Claude có một dòng email không giải được và một dòng mới đọc được, cùng `ref`, 5 lượt | dựng lô | `accounts` có đúng `ref` đó, 5 lượt, kèm email | U |
| VD-T2l | ảnh chụp Codex của A và B không giải được; đang đăng nhập A | chạy một lượt; đọc lại tệp | mục của A là ảnh chụp mới; mục của B còn nguyên văn | U |
| VD-T2m | `PreInvocation` do bản cũ ghi (email thường), `PostInvocation` do bản mới ghi, cùng email | lập báo cáo | lượt gắn đúng tài khoản; `events.email` là nhãn `v1:`, không phải email | U |
| VD-T2n | sổ có 1 dòng của `cu@congty.vn` 31 ngày tuổi và 1 dòng mới của `lan@congty.vn`, đã ở dạng mới | chạy một lượt | `sealed_label` chỉ còn một dòng, của `lan@congty.vn` | W |
| VD-T3 | đang chọn cả ba, đủ số liệu | bỏ Claude, chọn _Có_ | tệp Claude và báo cáo HTML mất; tệp Codex, Antigravity và checkpoint nguyên từng byte; lựa chọn còn Codex, Antigravity | C |
| VD-T3b | như trên | bỏ Claude, chọn _Không_, hoặc đóng hộp | lựa chọn và mọi tệp không đổi | C |
| VD-T3c | chưa có số liệu Claude nào, nhưng có một báo cáo HTML | bỏ Claude | không hỏi, lưu luôn, báo cáo còn nguyên | U |
| VD-T3d | tiến trình khác đang mở một kết nối SQLite tới sổ Claude | bỏ Claude, _Có_; đóng kết nối; mở lại app | lần đầu lựa chọn đã lưu, app báo `tool_data_left`, cả bốn tệp của sổ còn nguyên; lần sau tệp mất, không hỏi | W |
| VD-T3e | tệp lựa chọn (a) thiếu, (b) hỏng, (c) có danh sách rỗng hợp lệ | mở app | (a), (b) không xóa gì; (c) xóa số liệu cả ba công cụ | U |
| VD-T3f | vẫn chọn cả ba, công ty chỉ còn cho thu Codex | mở app, chạy lượt | số liệu Claude và Antigravity còn nguyên | C |
| VD-T3g | bỏ Antigravity, _Có_; hook vẫn được Antigravity gọi | hook chạy | không tệp nào của Antigravity được tạo lại | C |
| VD-T3h | Codex: đọc thấy A lúc 09:10, B lúc 09:30, A lúc 09:50; bỏ Codex 10:00, chọn lại 11:00, từ đó chỉ đọc thấy A; phiên P1 do A mở 09:00, có lượt lúc 09:40 và 11:20; phiên P2 do A mở 11:10, có lượt lúc 11:15 | dựng lô | mọi lượt của P1 chưa gắn; lượt của P2 thuộc A | C |
| VD-T3i | lưu lựa chọn lỗi | bỏ Claude, _Có_ | không tệp nào mất | U |
| VD-T3k | một lượt CLI đang chạy, đang giữ `.Refresh` | bỏ Claude, _Có_ | không lưu, không xóa, app báo `collector_busy` | C |
| VD-T4 | đặt hai biến môi trường Enterprise | chạy `local-report` | không kết nối mạng nào tới Anthropic; mã 0; báo cáo không có chữ _Enterprise_ | C |

Không có VD-T3j.

## Đột biến

| Mã | Đột biến | Test phải bắt |
| --- | --- | --- |
| MUT-T1 | giữ kế thừa / thêm quyền đọc cho `Users` | VD-T1 |
| MUT-T1b | đặt quyền trước khi xác nhận chủ / đi theo junction | VD-T1b / VD-T1d |
| MUT-T2 | bỏ mã hóa ở **từng** nơi trong bảng T2 (mỗi nơi một đột biến) | VD-T2 |
| MUT-T2b | nhãn là SHA-256 không khóa | VD-T2b |
| MUT-T2c | không dọn phần trống / chỉ chuyển công cụ của lượt | VD-T2c |
| MUT-T2d | mã hóa lỗi thì ghi email thường | VD-T2h |
| MUT-T2e | gộp theo nhãn thay vì email / trộn trước khi giải nhãn | VD-T2e / VD-T2i |
| MUT-T2f | email cũ không đọc được thì coi là mâu thuẫn / coi là một email khác khi tính `ref` | VD-T2g / VD-T2k |
| MUT-T2g | so tài khoản trước và sau bằng chuỗi nhãn / bỏ mục Codex không đọc được khi ghi lại / chép thẳng email dạng cũ sang `events` / không dọn `sealed_label` | VD-T2m / VD-T2l / VD-T2m / VD-T2n |
| MUT-T3 | xóa trước khi lưu lựa chọn | VD-T3i |
| MUT-T3b | coi tệp thiếu hoặc hỏng là không chọn gì | VD-T3e |
| MUT-T3c | dọn theo công cụ công ty cho phép thay vì công cụ được chọn | VD-T3f |
| MUT-T3d | không đặt `historyLostAt` | VD-T3h |
| MUT-T3e | không giữ `.Refresh` khi xóa | VD-T3k |

## Kiểm khi làm

- Hook chạy dưới Antigravity có cùng tài khoản Windows với app không, và mỗi lần ghi thêm bao nhiêu mili giây do DPAPI. Hook có hạn 15 giây, khóa SQLite của statusline chờ 0,4 giây.
- Thời gian đặt quyền lần đầu khi `R` có Git kèm theo (rất nhiều tệp); quyền có truyền qua junction nằm **bên trong** `R` hay không. Có ⟹ GAP.
- Sau Đợt 5 có thêm nơi nào lưu email trong `R` không: quét byte ở VD-T2 là phép thử cuối, không dựa vào bảng.
