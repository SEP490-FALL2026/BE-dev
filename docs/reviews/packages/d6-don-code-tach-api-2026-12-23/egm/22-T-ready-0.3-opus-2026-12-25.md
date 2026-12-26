# Readiness lát T: SPEC 0.3, PLAN 0.3 (Opus, chỉ đọc)

Mã đối chiếu: `fix12`. Đường dẫn mã tính từ `ai_collector/` nếu không ghi khác. Không chạy Python, test hay build.

**Kết luận: CHƯA giao được.** 0 Critical, 4 Required. Cả bốn sửa bằng chữ, không đổi thiết kế. Chép chữ thay vào và phiên chính đọc lại là đủ, không cần lượt readiness nữa.

## Required

### R-1 · Required · Lưu lựa chọn xong mà khóa trạng thái bận thì chưa nói phải làm gì
- **Vị trí:** SPEC T3 khoản 5, 6; PLAN dòng 118 (`_select_agents`).
- **Kịch bản:**
  1. Lan bỏ Claude, chọn _Có_. `save_agents` lấy khóa trạng thái, ghi tệp, rồi nhả khóa.
  2. Lần lấy khóa thứ hai (để xóa) gặp lúc hook đang giữ khóa. Hook mở SQLite khi đang giữ khóa này, với hạn chờ 10 giây, lâu hơn hạn 5 giây của `state_lock`. `StateBusy` bị ném.
  3. Mẫu có sẵn trong hàm là bắt `StateBusy`, báo `state_busy` rồi `return`. Làm theo mẫu đó thì tệp trên đĩa đã bỏ Claude, nhưng `self.agents` vẫn còn Claude.
  4. Hậu quả: `tick()` mở lại bộ nhận Claude, quyền chạy vẫn cấp cho Claude, và màn hình nói chưa lưu được dù đã lưu.
- **Cùng chỗ:** gói ghi danh còn mà thư mục trạng thái đã mất thì `state_lock(create=False)` ném `FileNotFoundError`. `save_agents` đã tránh ca này bằng `is_dir()`, còn bước xóa thì PLAN chưa nói.
- **Bằng chứng:** `desktop.py:1043-1060` (mẫu bắt lỗi; `self.agents` chỉ gán sau đó), `:1355-1362` (mở lại bộ nhận), `:354-356`, `:390` (tập công cụ của quyền chạy lấy từ `self.agents`); `desktop_agents.py:44-64`; `collection_policy.py:86` (`StateBusy` là `RuntimeError`), `:361-388`; `scripts/agy_invocation_hook.py:62-64`; `agy_account_usage.py:213`.
- **Chữ thay:**
  - PLAN dòng 118, sau _→ `save_agents`_, thêm: _→ cập nhật ngay trạng thái trong bộ nhớ như mã hiện nay (`self.agents`, `_sync_effective_agents`, hủy hộp đăng xuất Codex, `gate`, `needs_setup`, `selection_pending`)_.
  - Cuối gạch đó thêm: _Từ lúc `save_agents` xong thì lựa chọn đã có hiệu lực: mọi lỗi ở bước xóa (`StateBusy`, `OSError`) không trả lựa chọn cũ, không báo `state_busy`, chỉ hiện `tool_data_left`. Thư mục trạng thái không còn ⟹ coi như chưa ghi danh, chỉ giữ `.Refresh`._
  - SPEC T3 khoản 6, thay _Còn tệp sót ⟹_ bằng _Còn tệp sót, hoặc đã lưu lựa chọn mà không lấy được khóa trạng thái ⟹_.

### R-2 · Required · VD-T3h không chắc bắt được MUT-T3d
- **Vị trí:** SPEC dòng 132 (VD-T3h), dòng 155 (MUT-T3d).
- **Kịch bản:**
  1. Bỏ dòng đặt `historyLostAt`. Sổ sau khi xóa là rỗng.
  2. Tài khoản đang đăng nhập là B. Chọn lại lúc 11:00, Tool đọc thấy B và mở khoảng B đầu tiên.
  3. Phiên của A mở 09:00: khoảng đầu tiên khác A là B, trước nó không có khoảng nào, nên mốc là 09:00. Mọi lượt sau 09:00 vẫn thành chưa gắn.
  4. Kết quả giống hệt khi có `historyLostAt`, nên đột biến sống. Vế _không vào B_ cũng luôn đúng, vì `ref` lấy từ mã người tạo ở đầu phiên.
- **Bằng chứng:** SPEC-DOT-5 dòng 217 (_không có khoảng nào trước nó thì mốc là `t`_). VD-33l (dòng 349) phải ghi _sau đó chỉ đọc thấy A_, đúng vì lý do này.
- **Chữ thay** (cả dòng VD-T3h):
  _| VD-T3h | Codex: đọc thấy A lúc 09:10, B lúc 09:30, A lúc 09:50; bỏ Codex 10:00, chọn lại 11:00, từ đó chỉ đọc thấy A; phiên P1 do A mở 09:00, có lượt lúc 09:40 và 11:20; phiên P2 do A mở 11:10, có lượt lúc 11:15 | dựng lô | mọi lượt của P1 chưa gắn; lượt của P2 thuộc A | C |_

### R-3 · Required · Ba kỳ vọng cũ chắc chắn đỏ sau T2c mà PLAN không cho phép sửa
- **Vị trí:** PLAN T2c (chỉ ghi _thêm ca vào test của từng tệp_) và Điểm dừng 1 (_trọn bộ test_).
- **Kịch bản:** `tests/test_codex_retention.py` đọc thẳng JSON trên đĩa và so với dòng có `email`. Làm đúng T2c thì tệp chỉ còn `email_sealed`, nên ba test đỏ. Coder không được tự sửa kỳ vọng cũ. Khi đó hoặc coder dừng, hoặc giữ thêm `email` thường trong tệp cho xanh, tức là làm hỏng T2.
- **Bằng chứng:** `tests/test_codex_retention.py:54`, `:66`, `:118`, qua hàm `read_rows()`. Ca ở dòng 118 đỏ vì tệp dạng cũ phải ghi lại dù nội dung không đổi. Dòng 112 không đỏ, vì tệp có liên kết bị từ chối trước khi ghi.
- **Chữ thay** (PLAN T2c, thêm gạch):
  _Test cũ phải đổi: chỉ hàm `read_rows()` trong `tests/test_codex_retention.py`, thành đọc JSON rồi với mục có `email_sealed` thì thay bằng `email = open_text(email_sealed)`. Ba test dùng nó (`test_prune_drops_…`, `test_save_replaces_…`, `test_expired_incoming_…`) giữ nguyên kỳ vọng. Thêm một ca khẳng định tệp trên đĩa không có khóa `email`. Test cũ khác đỏ vì đổi dạng lưu ⟹ ghi GAP, không tự sửa kỳ vọng._

### R-4 · Required · Đột biến giao ở T2b nhưng test bắt nó tới T2c mới có
- **Vị trí:** PLAN dòng 73 (T2b: _MUT-T2 cho từng cột, … T2g_) và dòng 84 (T2c không giao MUT nào).
- **Kịch bản:** luật chung đòi mỗi task phải xanh cả đột biến rồi mới commit. Ở T2b thì chưa làm được:
  - MUT-T2 chỉ có VD-T2 bắt, mà VD-T2 thuộc T2c.
  - Vế _bỏ mục Codex không đọc được_ của MUT-T2g chỉ có VD-T2l bắt, cũng thuộc T2c.
  - MUT-T2 ở hai tệp JSON không được giao cho task nào.

  Đây là phần còn sót của S-1.
- **Bằng chứng:** SPEC dòng 145 và dòng MUT-T2g; PLAN dòng 73, 84.
- **Chữ thay:**
  - Dòng 73: _MUT-T2c, T2e, T2f; MUT-T2d phần SQLite; MUT-T2g trừ vế Codex._
  - Dòng 84, thêm gạch mới: _MUT-T2 cho từng nơi trong bảng T2 (năm cột SQLite và hai tệp JSON); MUT-T2d phần JSON; vế Codex của MUT-T2g._

## Phát hiện cũ đã đóng chưa

| Báo cáo | Kết quả |
| --- | --- |
| 20 (D-1 → D-6, C-1 → C-10, I-1 → I-9) | Đóng hết. Vế _tệp chính không còn mà tệp kèm còn_ của I-6 không chép nguyên, nhưng T3 khoản 2 và khoản 7 đọc chung đã phủ |
| 21 (Z-1, V-1, V-2, H-1 → H-5, S-2 → S-4) | Đóng hết |
| 21, S-1 | Đóng phần VD và Điểm dừng 1, còn phần MUT (R-4) |
| Z-2 (không nhận) | Không có bằng chứng mới, không nêu lại |

## Các điểm brief yêu cầu soát kỹ

- **Lồng khóa: đạt, trừ R-1.**
  - Ba nơi gọi `purge_unselected` không lấy `.Refresh` hai lần: `local-report` do worker gọi có `lease_held=True` (`desktop_worker.py`, `_refresh_once`, `_write_collected_report`).
  - Không có vòng chờ giữa `.Refresh`, khóa trạng thái và khóa ảnh chụp Codex. `seal_stores` lấy hai khóa sau tách rời nhau, không ở trong `guarded_write` nào.
  - Đóng bộ nhận Claude trước khi lấy khóa trạng thái là đúng: yêu cầu đang xử lý cần chính khóa đó để kết thúc.
  - `seal_stores` lúc mở app không giữ `.Refresh`, nên có thể ghi lại ảnh chụp Codex mà một CLI vừa xóa. Lần mở app hoặc lượt sau dọn tiếp, không phải lỗi phải sửa.
- **`convert` khi hook đang ghi: đạt.** Hook và bộ nhận đã ghi trong `BEGIN IMMEDIATE`; PLAN thêm cho statusline. Vì `token` nằm cùng giao dịch với dòng dùng nó, bước xóa nhãn mồ côi không xóa nhầm. Bản cũ ghi email thường sau khi đã chuyển vẫn được bắt ở lần gọi kế.
- **Trước và sau lượt Antigravity: đạt.** So bằng `reveal` đúng với VD-T2m; `_reconcile` không còn chép email thường.
- **Thứ tự task:** ngoài R-3 và R-4, không thấy task nào làm bộ test đỏ giữa chừng.
- **VD:** VD-T3h phải đổi dữ kiện (R-2). Các VD còn lại dựng được và ra đúng cột _Thì_ khi làm đúng PLAN.
- **MUT:** các mã còn lại có test bắt, trừ ghi chú về MUT-T1b ở dưới.

## Phần chưa kiểm

- Mã 5B chưa có (`account_refs.py`, `accounts_by_match_key`, bộ đọc Antigravity mới): chỉ đối chiếu qua SPEC-DOT-5 §6, §12 và PLAN-DOT-5 Phần 2, 3. R-2 dựa trên luật tính mốc ghi ở đó.
- Không chạy DPAPI, ACL hay SQLite thật: thời gian `VACUUM`, thời gian đặt quyền khi `R` có nhiều tệp, hook có kịp hạn không.
- Chưa xác nhận `SetNamedSecurityInfoW` trên junction tác động vào liên kết hay thư mục đích. Nếu vào liên kết thì vế _đi theo junction_ của MUT-T1b có thể sống. Nên thử khi làm T1.
- Đọc danh sách test cũ bằng tìm chuỗi, không đọc hết mọi tệp test. Ngoài ba test ở R-3 có thể còn test khác đỏ.
- Chưa mở ZIP, `verify-and-package.py` của T4, luồng gỡ cài đặt và phần mở đăng nhập (`R/login`).

