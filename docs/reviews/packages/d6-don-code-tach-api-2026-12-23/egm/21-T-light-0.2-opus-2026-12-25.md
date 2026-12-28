# Báo cáo EGM bốn vai nhẹ: lát T, bản 0.2 (Opus, chỉ đọc)

Mã đối chiếu: `fix12` (Tool 1.5.11 kèm R10), đường dẫn tính từ `ai_collector/`. Chỉ đọc tĩnh, không chạy lệnh Python hay test nào.

**Kết luận: CHƯA sẵn sàng giao.** 0 Critical, 7 Required, 6 Nit. Hướng thiết kế giữ nguyên, sửa chữ là đủ.

---

## Vai 1: Zoom-out

Phạm vi đúng với `D25-38`. Có một chỗ sót vấn đề gốc (Z-1) và một chỗ có thể gọn hơn (Z-2).

### Z-1 · Required · Email mã hóa không bao giờ hết hạn
- **Vị trí:** SPEC T2 _Cách làm_; PLAN T2a `convert`.
- **Kịch bản:** hôm nay dòng quá 30 ngày bị xóa thì email mất theo. Theo bản 0.2, email nằm ở `sealed_label`, còn bước dọn hạn chỉ xóa `usage_request`, `events`, `invocations`, `cli_account_status`. Lan đổi tài khoản, sau 30 ngày số liệu cũ đã mất nhưng email cũ vẫn nằm trong sổ và vẫn giải được. SPEC và PLAN không nhắc tới việc này.
- **Bằng chứng:** `claude_usage.py:259`, `:285`; `agy_account_usage.py:234-235`; `agy_invocation.py:178-193`.
- **Chữ thay:**
  - SPEC T2, thêm khoản 8: _Email không còn dòng nào dùng thì xóa luôn khỏi `sealed_label`, chậm nhất ở lượt thu kế tiếp sau khi dòng cuối cùng hết hạn._
  - PLAN `convert`, thêm: _Trong cùng giao dịch, xóa dòng `sealed_label` có `token` không còn ở cột nào trong `columns`; `columns` phải đủ mọi cột email của tệp đó._
  - PLAN bảng T2b, dòng `seal_stores`: đổi _ngay trước `maintain_usage`_ thành _ngay **sau** `maintain_usage`_, để dòng vừa hết hạn được dọn trong cùng lượt.
  - Thêm VD-T2n (W): _sổ có 1 dòng của `cu@congty.vn` 31 ngày tuổi và 1 dòng mới của `lan@congty.vn` | chạy một lượt | `sealed_label` chỉ còn một dòng, của `lan@congty.vn`_.

### Z-2 · Nit · Khóa HMAC có thể bỏ (không bắt buộc)
- **Vị trí:** SPEC T2 _Cách làm_, khoản 5; PLAN `token`.
- **Lý do:** khóa HMAC chỉ dùng để tìm lại nhãn cũ của cùng email. Mỗi sổ chỉ có vài email, nên có thể giải từng dòng `sealed_label` để tìm. Cách đó bỏ được việc tạo khóa và thay khóa. Đánh đổi: mỗi lần hook ghi phải giải vài dòng DPAPI, chưa đo.
- **Chữ thay** (chỉ khi muốn gọn; giữ như cũ vẫn đúng): _`token` = `v1:` + 32 byte ngẫu nhiên dạng hex. `token(email)` giải các dòng `sealed_label` đang có, trùng email thì dùng lại, không thì tạo dòng mới._ Khi đó bảng `label_key` chỉ còn cột `compacted`.

---

## Vai 2: Inventive catalyst

Không thấy thỏa hiệp sai ở mức kiến trúc. Hai điểm dưới là hai yêu cầu kéo ngược nhau.

### V-1 · Required · Lượt mở trước khi nâng cấp làm hook ghi email dạng đọc được
- **Vị trí:** PLAN bảng T2b, dòng `InvocationLedger.handle, _reconcile` (_`email_before`, `email_after` là nhãn, chép thẳng sang `events`_); trái SPEC T2 khoản 6 (_không bao giờ ghi email dạng đọc được_).
- **Kịch bản:** đúng ca VD-T2m. `PreInvocation` do bản cũ ghi nên `email_before` là `lan@congty.vn`. `PostInvocation` do bản mới chạy, `_reconcile` đọc `email_before` rồi chèn thẳng vào `events.email`. Mã mới vừa ghi email thường vào một dòng mới. Hook không chuyển dữ liệu cũ, nên email nằm đó tới lượt sau. VD-T2m chỉ xét gắn đúng tài khoản nên vẫn xanh.
- **Bằng chứng:** `agy_invocation.py:264-266` (đọc `email_before`), `:324-325` (chèn vào `events`).
- **Chữ thay:**
  - PLAN: thay _chép thẳng sang `events`_ bằng _`_reconcile` chép sang `events` khi giá trị bắt đầu bằng `v1:`; còn ở dạng cũ thì ghi `token(email_before)`; `token` lỗi ⟹ `NULL`, `reason = 'label_unavailable'`_.
  - SPEC VD-T2m, cột _Thì_, thêm: _; `events.email` là nhãn `v1:`, không phải email_.

### V-2 · Required · Mở app có thể đứng nhiều giây vì chờ khóa
- **Vị trí:** PLAN bảng T2b dòng `seal_stores`; PLAN T2c gạch 3.
- **Kịch bản:** PLAN đặt `timeout=1` cho SQLite để tránh chờ lâu, nhưng hai tệp JSON lại dùng khóa mặc định: khóa trạng thái 5 giây, khóa ảnh chụp Codex 3 giây. `seal_stores` chạy trong hàm khởi tạo app, trước khi có biểu tượng khay và cửa sổ. Hai khóa đều bận thì người dùng chờ tới 8 giây mà không thấy gì.
- **Bằng chứng:** `collection_policy.py:361` (`timeout=5`); `codex_account_snapshots.py:217` (`timeout=3`); `desktop.py:148-149` (khay và cửa sổ tạo sau).
- **Chữ thay:** PLAN dòng `seal_stores`, thêm: _Mọi khóa trong hàm này chờ tối đa 1 giây: `state_lock(…, timeout=1, create=False)`; `_snapshot_lease` nhận thêm tham số `timeout`, mặc định 3, ở đây truyền 1. Quá giờ ⟹ tên tệp vào danh sách trả về._

---

## Vai 3: Comprehension

**Tài liệu đề xuất gì:** khóa quyền thư mục `.runtime`; thay email trong ba sổ SQLite bằng nhãn, email thật mã hóa bằng DPAPI; hai tệp JSON mã hóa từng mục; bỏ chọn công cụ thì hỏi rồi xóa số liệu của nó; gỡ phần Claude Enterprise.

**Hệ thống hiện nay, theo tài liệu:** Tool lưu email dạng đọc được ở năm tệp trong `.runtime`. Hook và statusline của Antigravity cùng bộ nhận Claude ghi vào sổ, song song với app và CLI. Bỏ chọn công cụ chỉ làm Tool ngừng thu.

### H-1 · Required · `purge_unselected` chưa nói giữ khóa nào, và chỗ gọi đọc ra hai nghĩa
- **Vị trí:** SPEC T3 khoản 7; PLAN T3, gạch _`purge_unselected` gọi lúc mở app và đầu lượt thu, sau khi xác nhận chủ `R`_ và danh sách _Tệp_.
- **Kịch bản:**
  - (a) _Sau khi xác nhận chủ_ trong worker là **trước** khi có khóa `.Refresh`. Coder đặt ở đó thì bước xóa chạy song song với lượt của tiến trình khác, trái khoản 5.
  - (b) Nếu coder cho hàm tự lấy `.Refresh` rồi gọi bên trong lượt, nó chờ chính khóa đang giữ và luôn báo bận, vì khóa này không lấy lồng được.
  - (c) Sửa `ai-accounts.json` cần khóa trạng thái, nhưng khoản 7 không nhắc.
  - (d) CLI `local-report` chạy thẳng không qua `desktop_worker.py`, mà `A/__main__.py` không có trong _Tệp_ của T3, nên đường này không xóa nốt.
- **Bằng chứng:** `desktop_worker.py:698` (xác nhận chủ), `:719`, `:819` (mới lấy khóa); `desktop_windows.py:104-110` và `desktop_coordination.py:20-28` (khóa đã có người giữ thì chờ rồi báo lỗi); `__main__.py:408`.
- **Chữ thay** (PLAN, thay cả gạch đó): _`purge_unselected` không tự lấy `.Refresh`; nơi gọi phải đang giữ. Ba nơi gọi:_
  - _`TrayApplication.__init__`, bọc `refresh_lease(timeout=0)`, bận thì bỏ qua lần này;_
  - _`refresh_main` và `upload_main`, ngay sau khi vào `refresh_lease()` và biết không cần gắn lại bản cài;_
  - _`local-report` khi `lease_held` là sai và không phải `--demo`, ngay sau khi có khóa._
  
  _Có tệp cần xóa mới lấy khóa trạng thái (`timeout=1`); chưa ghi danh thì không cần khóa này; khóa bận ⟹ để lần sau._ Thêm `A/__main__.py` vào _Tệp_ của T3.

### H-2 · Required · _Báo cáo HTML đã tạo sẽ bị xóa_ không đúng với phần được xóa thật
- **Vị trí:** SPEC _Xong khi_; T3 khoản 1 (câu trong hộp), bảng khoản 2, khoản 7; PLAN T3 gạch _Báo cáo HTML_.
- **Kịch bản:**
  - Báo cáo do lệnh `local-report` tạo không có trong `desktop-report-owned.json`, nên không bị xóa. Hộp hỏi lại nói mọi báo cáo _đã tạo trên máy này_ sẽ mất.
  - Báo cáo của app còn dấu `pending` (app tắt giữa lúc ghi) bị bỏ qua mãi, dù có email Claude.
  - Công cụ bỏ chọn từ trước bản này: khoản 7 không xóa HTML, nên câu _số liệu của công cụ đó trong `R` không còn_ ở _Xong khi_ sai.
- **Bằng chứng:** `desktop_cleanup.py:177-197` (chỉ ghi sổ báo cáo của worker), `:241-242` (bỏ qua `pending`), `:164-167` (tên chỉ được giữ chỗ khi tệp chưa tồn tại, nên tệp `pending` là của Tool).
- **Chữ thay:**
  - Câu trong hộp: _…và các báo cáo HTML do ứng dụng này tạo trên máy sẽ bị xóa. Báo cáo bạn tự chạy lệnh để tạo vẫn còn…_
  - _Xong khi_: _bỏ chọn công cụ thì số liệu của công cụ đó trong `R` không còn, trừ báo cáo HTML người dùng tự tạo bằng lệnh và báo cáo cũ của công cụ đã bỏ chọn từ trước bản này_.
  - PLAN gạch _Báo cáo HTML_, thêm: _Dòng `pending` trong sổ cũng xóa tệp tương ứng, vì đang giữ `.Refresh` nên không lượt nào còn ghi nó; tệp phải là tệp thường, tên khớp `_REPORT`._

### H-3 · Required · _Còn số liệu_ có tính báo cáo HTML hay không
- **Vị trí:** SPEC T3 khoản 1: _có ít nhất một tệp ở bảng dưới của công cụ đó_.
- **Kịch bản:** bảng có dòng _Cả ba: báo cáo HTML_. Coder có thể hiểu dòng này thuộc mọi công cụ. Khi đó máy có báo cáo mà chưa có sổ Claude vẫn hiện hộp hỏi, trái VD-T3c. Hiểu ngược lại thì không hỏi, và báo cáo giữ nguyên. SPEC chưa nói bên nào.
- **Chữ thay** (T3 khoản 1, sau _kể cả sổ rỗng_): _; dòng **Cả ba** không tính, nên chỉ còn báo cáo HTML thì không hỏi và không xóa báo cáo_. VD-T3c, cột _Cho_: _chưa có số liệu Claude nào, nhưng có một báo cáo HTML_; cột _Thì_, thêm: _, báo cáo còn nguyên_.

### H-4 · Nit · _Phần Codex trong `ai-accounts.json`_
- **Vị trí:** SPEC T3 bảng và khoản 4.
- **Kịch bản:** sổ này của 5B chỉ có hàm ghi cho Codex (`note_codex`, PLAN-DOT-5 U2). Coder sẽ đi tìm phần của công cụ khác, không thấy, rồi xóa cả tệp và làm mất `historyLostAt`.
- **Chữ thay:** _Codex: … mọi khoảng dùng và cặp mã ⟷ email trong `ai-accounts.json` (sổ này chỉ chứa Codex); **giữ tệp** với `historyLostAt`_.

### H-5 · Nit · Thuật ngữ dùng mà không giải thích
- **Vị trí:** SPEC và PLAN dùng _cổng quyền thu_, _vé_, _khóa trạng thái_, _`.Refresh`_, _gắn lại bản cài_.
- **Chữ thay** (thêm vào cuối phần đầu SPEC): _**Thuật ngữ.** `.Refresh`: khóa toàn máy theo người dùng, mỗi lượt thu giữ từ đầu tới cuối (`refresh_lease`). Khóa trạng thái: khóa tệp trong thư mục trạng thái (`state_lock`). Cổng quyền thu: phép kiểm trước mỗi lần đọc hoặc ghi (`check_cached`, `guarded_write`). Vé: kết quả cho phép của cổng (`Ticket`). Gắn lại bản cài: `rebind_if_needed`, có xóa dữ liệu trong `R`._

---

## Vai 4: Structural và style

### S-1 · Required · Thứ tự task làm Điểm dừng 1 không thể xanh
- **Vị trí:** PLAN dòng 4, ô kiểm của T2b (_VD-T2c → T2i_), Điểm dừng 1, T2c.
- **Kịch bản:** Điểm dừng 1 đứng sau T2b và đòi trọn bộ test xanh. Nhưng VD-T2c, VD-T2f, VD-T2h cần phần Codex, và VD-T2h cần cả `ai-accounts.json`; hai phần này tới T2c mới viết. Ngoài ra `seal_stores` của T2b phải gọi _sau `purge_unselected`_, hàm tới T3 mới có. Coder sẽ viết trước phần của task sau, hoặc nới kỳ vọng.
- **Chữ thay:**
  - Ô kiểm T2b: _VD-T2d, T2e, T2g, T2i, T2k, T2m; phần SQLite của VD-T2c, T2f, T2h._
  - Ô kiểm T2c: _VD-T2 (quét byte toàn `R`), VD-T2j, T2l; phần Codex và `ai-accounts.json` của VD-T2c, T2f, T2h._
  - Dòng `seal_stores`: thêm _T2b viết phần ba sổ, T2c thêm hai tệp JSON và tệp tạm; T3 chèn `purge_unselected` lên trước chỗ gọi này._
  - Chuyển _Điểm dừng 1_ xuống sau T2c.

### S-2 · Nit · Mã ACL ở app phải ghi sau khi mở log
- **Vị trí:** SPEC T1 khoản 4; PLAN T1 (_lúc mở app, sau `claim_runtime`_).
- **Kịch bản:** `desktop.log` chỉ mở khi tạo `RefreshController`, mà bước này phải đứng sau bước gắn lại bản cài. Coder mở log sớm để ghi mã thì phá thứ tự đó.
- **Bằng chứng:** `desktop.py:93`, `:118-128`; `desktop_worker.py:301-309`.
- **Chữ thay** (PLAN T1): _App giữ kết quả của `lock_runtime` rồi ghi `runtime_acl_not_applied` ngay sau khi tạo `RefreshController`; không mở `desktop.log` sớm hơn._

### S-3 · Nit · Đóng bộ nhận Claude cả khi không bỏ Claude
- **Vị trí:** SPEC T3 khoản 5; PLAN `_select_agents` (_→ `self.telemetry.close()` →_).
- **Kịch bản:** bỏ Antigravity mà vẫn chọn Claude, bộ nhận bị đóng và có thể tới 10 giây sau mới mở lại. Lượt Claude trong lúc đó có thể thành chưa gắn. Mã hiện nay chỉ đóng khi Claude không còn được chọn.
- **Bằng chứng:** `desktop.py:1060`, `:1355-1362`.
- **Chữ thay:** SPEC: _đóng bộ nhận Claude **nếu Claude bị bỏ**_. PLAN: _→ `self.telemetry.close()` khi `claude` không còn trong lựa chọn →_.

### S-4 · Nit · Tham chiếu và câu chữ lệch
- _Ở mọi trạng thái ghi danh_ (SPEC T2 khoản 3) không đúng với đường `local-report`: máy đã dừng thu thì lệnh thoát ở `__main__.py:418-420`, trước chỗ gọi `seal_stores`. **Chữ thay:** _Lúc mở app, ở mọi trạng thái ghi danh, và trong mỗi lượt thu được phép chạy, …_
- Mã VD nhảy từ VD-T3i sang VD-T3k. **Chữ thay** (dưới bảng VD): _Không có VD-T3j._
- PLAN T5 bảo sửa `README.md`, còn SPEC không giao nội dung nào cho tệp này. **Chữ thay:** bỏ `README.md` khỏi dòng đầu của T5.

---

## Thứ tự nên sửa

1. H-1, V-1: dễ làm coder viết sai khóa hoặc ghi email thường.
2. Z-1, H-2, H-3, S-1, V-2.
3. Các Nit.

Sửa xong bảy điểm Required thì chạy readiness được.

## Phần chưa kiểm

- `account_refs.py`, `accounts_by_match_key`, bộ đọc Antigravity của 5B chưa có mã, chỉ đối chiếu qua SPEC và PLAN Đợt 5.
- Chưa đo DPAPI, ACL, thời gian `VACUUM`; con số 8 giây ở V-2 là cộng các hạn chờ trong mã.
- Chưa thử việc truyền quyền qua junction bên trong `R` (SPEC đã ghi ở _Kiểm khi làm_).
- Chưa đọc hết luồng gỡ cài đặt, gỡ ghi danh và mở đăng nhập (`R/login`). Tìm chữ `email` trong `ai_collector/*.py` không thấy nơi ghi email nào ngoài bảng T2, nhưng cách này không loại được đầu ra của CLI hãng.
- Không mở nội dung ZIP và `verify-and-package.py` của T4.
