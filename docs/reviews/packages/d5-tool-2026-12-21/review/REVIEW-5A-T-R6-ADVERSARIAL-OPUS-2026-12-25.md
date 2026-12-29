# Phản biện đối kháng Tool-SEP R6 (`f7ed757..a72b91d`)

**Kết luận: chưa đạt.** Có 1 Critical, 6 Required, 6 điểm Nhỏ. Các ca VD-86 → VD-93 đã nêu tên đều chạy đúng, nhưng ba luật của §10.7 chưa đúng "với mọi tổ hợp". Nặng nhất: báo _Đã gỡ_, mở lại app thì máy tự gắn lại và cổng mở.

**Cách kiểm**
- Bấm nút thật bằng `WM_COMMAND`. Tệp bị giữ bằng `open` hoặc `CreateFileW` share=0, chỉ đọc bằng `chmod` thật.
- "Đĩa đầy" là giả lập: thay `_write_atomic`.
- Phần lớn ca chạy cả trên bản R6 (`src`) và bản `f7ed757` để tách lỗi cũ với hồi quy.
- Kịch bản ở `D:/FPT/FALL2026/.dev/tool-r6-review/agent/`. Chạy lại: `cd .dev/tool-r6-review/scripts && bash one.sh agent-x ../agent/s1.py p2`. Thêm `SRC=agent/base` để chạy bản cũ.

## 1. Lỗi trong mã

### N-01 — Critical — Báo _Đã gỡ_ khi token và trạng thái `ACTIVE` còn; mở lại app thì máy thu lại
`enrollment.py:1185-1222` (nhánh không khớp), `desktop.py:118`. **Đã tái hiện. Có từ trước R6, R6 không chặn.**

`matches_state` chỉ đúng khi đọc được trạng thái hoặc credential. Không đọc được thì mã coi là "không khớp": dọn `R`, **xóa binding**, trả `forgotten: True`.

| Ca | Thao tác | Kết quả |
| --- | --- | --- |
| a (`s3.py r1`) | Tệp thường và credential cùng bị mở độc quyền, binding tốt, bấm _Gỡ_, nhả, mở lại app | _Đã gỡ ghi danh_, binding mất. Mở lại: `needs_rebind` thấy `ACTIVE` ⟹ gọi `GET /device-session`, ghi lại binding, màn hình _Đã ghi danh_, **cổng mở** |
| b (`s1.py p2b`) | Tệp thường hỏng và credential hỏng | _Đã gỡ_, hai tệp còn nguyên |
| c (`s1.py p1b`) | Tệp thường hỏng, còn `.closed` cũ của A, credential B tốt và trùng binding | `read_state` trả `.closed` của A (`collection_policy.py:466`) ⟹ "không khớp" ⟹ _Đã gỡ_, **token B còn**. Dòng 1215 còn ghi `CLOSED` của A đè tệp thường của B |
| d (`s4.py u3`) | Như c, nhưng gỡ cài đặt | `ok=True`, cảnh báo `credential_of_other_installation`, token của chính bản này còn |
| đ (`s3.py r2`) | Binding mất, trạng thái `ACTIVE` có ghi `R`, bấm _Gỡ_, mở lại app | _Đã gỡ_, rồi tự gắn lại, cổng mở. Hẹp: app tự gắn lại lúc mở, nên binding phải mất khi app đang chạy |

- Phạm: tiêu đề khoản 1 "Chỉ báo Đã gỡ khi thật sự đã gỡ" và "giữ binding".
- SPEC giới hạn chữ ở "nhánh khớp", nên có hai nghĩa. Vùng nhạy cảm mà coder không ghi GAP.
- Hướng sửa: binding đúng thư mục mà credential hoặc tệp trạng thái **có mặt nhưng không đọc được** ⟹ không rơi vào nhánh không khớp. Đừng so ID của `.closed` cũ khi tệp thường có mặt mà không đọc được.

### N-02 — Required — `.closed` của ID khác bị tính là "đã đóng" ⟹ cờ tắt sai, nhả tệp là thu lại
`desktop.py:501-503`, `collection_policy.py:466`. **Đã tái hiện** (`s1.py p1`, `s3.py r4`). Có từ trước.
- Thao tác: tệp thường `ACTIVE` B bị mở độc quyền, còn `.closed` của A, bấm _Gỡ_, nhả.
- Kết quả: _Chưa gỡ xong…_, cờ **tắt**. Nhả ra: tệp thường `ACTIVE`, token còn, cổng mở. Ba nhịp 5 phút gọi 3 lần `GET /device-session`, màn hình thành _Đã ghi danh_.
- Phạm: khoản 3, hàng một chỉ tính "`.closed` **cùng ID**". Đúng ra là hàng ba, bật cờ.

### N-03 — Required — `.closed` không đọc được, còn `.blocked` cũ: không ghi `CLOSED`, nhả ra là thu lại
`enrollment.py:1171-1172`. **Đã tái hiện** (`s1.py p3`, `p3b`). Hành vi có từ trước; câu chữ mới là của R6.
- (a) `ACTIVE` B, `.blocked` của A, `.closed` của A bị mở độc quyền; bấm _Gỡ_, nhả. Dừng ngay vì "hai ID", trước khi đóng. Tệp thường vẫn `ACTIVE`, cờ tắt, **cổng mở**. Đây là VD-89 thêm một tệp sót.
- (b) `.closed` hỏng thật, B đủ bộ và trùng binding, `.blocked` của A: bấm _Gỡ_ ba lần đều ra câu "hai lần ghi danh", không dọn được.
- Phạm khoản 1: "Tệp thường đọc được và trùng ID ⟹ `.blocked`, `.closed` khác ID là tệp sót, dọn luôn" và "vẫn ghi `CLOSED` vào tệp thường".
- §10.5 "các ID khác nhau ⟹ giữ nguyên" mâu thuẫn, nhưng §10.7 thắng. Không có GAP.

### N-04 — Required — Đóng thất bại khi `.closed` không đọc được: cờ không bật, `lock_failed` không còn ai đọc
`enrollment.py:326-338`, `desktop.py:497-500`. **Đã tái hiện** (`s1.py p4`).
- Thao tác: `.closed` của A mở độc quyền, credential bị giữ, đĩa đầy, bấm _Gỡ_, nhả hết.
- Kết quả: `close_enrollment` ném `lock_failed=True`, nhưng `desktop.py` không còn đọc thuộc tính này. Màn hình _Chưa gỡ xong_, cờ tắt; nhả ra thì `ACTIVE`, **cổng mở**.
- Phạm khoản 1: "`close_enrollment` không đóng được mà credential còn ⟹ xử như hàng ba (bật cờ)".
- Bảng khoản 3 lại ghi "`.closed` hỏng ⟹ tắt". Hai nghĩa ở vùng nhạy cảm, không có GAP. Nên tách "hỏng" (đọc được, sai nội dung) với "không đọc được" (bị giữ).

### N-05 — Required — Tệp trạng thái chỉ đọc: _Gỡ_, nhập mã, gỡ cài đặt đều kẹt vĩnh viễn
**Đã tái hiện** (`s1.py p6`, `p6b`; `s2.py q5`, `q7`, `q10`). Có từ trước.

| Tổ hợp | Kết quả |
| --- | --- |
| Tệp thường chỉ đọc + `.closed` hỏng | _Gỡ_ ba lần đều _Chưa gỡ xong_, nhập mã cũng vậy (0 lời gọi BE), gỡ cài đặt `credential_failed` cả hai lần |
| Tệp thường và `.closed` của A cùng chỉ đọc | _Gỡ_ ba lần và nhập mã đều _Không ghi được tệp trạng thái_ |
| `.closed` hỏng + hai ID + credential chỉ đọc | _Gỡ_ bảo "Nhập mã ghi danh mới"; nhập mã lại ra đúng câu đó, lặp mãi |
| Đĩa đầy + `.closed` của A chỉ đọc + credential bị giữ | Đổi tên thất bại vì đích chỉ đọc ⟹ bật cờ, tệp thường vẫn `ACTIVE`, cổng mở |

- Nguyên nhân 1: `close_enrollment` ghi hoặc đổi tên đè lên tệp chỉ đọc mà không bỏ thuộc tính (dòng 327, `collection_policy.py:518`), rồi ném lỗi **trước** khi tới đoạn dọn.
- Nguyên nhân 2: bước 2 của `enroll_device` xóa credential, `.blocked`, tệp thường mà không gọi `_clear_readonly_file` (dòng 987, 1000-1002).
- Phạm: "Xóa tệp nào cũng bỏ thuộc tính chỉ đọc trước", và khoản 2 "nhập lại đúng mã đó phải vào được".

### N-06 — Required — Hồi quy: bước 3 dừng trước khi ghi binding, để lại lần ghi danh dở mà _Gỡ_ không dọn
`enrollment.py:1048-1054`. **Đã tái hiện** (`s2.py q6`). **R6 gây ra**; bản cũ không kẹt.
- Thao tác: đã `CLOSED`, `.blocked` của A bị giữ; nhập mã với địa chỉ máy chủ gõ sai; nhả; nhập lại địa chỉ đúng.
- Kết quả: lần một `state_write_failed`, 0 lời gọi BE (đúng), nhưng credential chờ (chưa có token) và `NOT_ENROLLED` của ID mới đã ghi, binding vẫn ID cũ. Lần hai `pending_other_server`. _Gỡ_ báo _Đã gỡ_ nhưng credential chờ và trạng thái còn. Nhập lại vẫn `pending_other_server`.
- Cùng địa chỉ máy chủ thì theo mã sẽ đi tiếp bước 3 (chưa chạy ca này). Không mất mã ghi danh.

### N-07 — Required (cần Owner chốt) — Binding hỏng, không có trạng thái, credential còn: không có lối ra
`enrollment.py:1157-1158`. **Đã tái hiện** (`s2.py q1`).
- _Gỡ_ ba lần đều bật cờ; nhập mã bị chặn vì cờ. Mở lại app: nhập mã ra `credential_invalid`; gỡ cài đặt ra `credential_failed`.
- Đúng chữ VD-90(b), nhưng nhánh này ném lỗi mà không thử xóa credential như §10.5 khoản 1. SPEC chưa nói lối ra; coder không ghi GAP.

### Nhỏ (đều đã tái hiện)
- **N-08 — Hồi quy.** `s2.py q4`: binding có ID khác trạng thái (thư mục dùng chung), binding bị giữ, bấm _Gỡ_ ⟹ **bật cờ**, _Chưa khóa được việc thu_, dù cổng đã đóng. Bản cũ không bật. Hàng một ghi "chỉ còn binding chưa xóa được ⟹ tắt".
- **N-09.** `desktop.py:512`, `s2.py q3`: thư mục trạng thái mất hẳn, binding bị giữ ⟹ _Không ghi được tệp trạng thái_, đúng ra _Chưa gỡ xong_.
- **N-10.** `s2.py q2`, `q11`: binding hỏng, trạng thái ở thư mục khác mặc định, hoặc CLI `be-forget --state` sai đường dẫn ⟹ _Đã gỡ_ / `forgotten: true`, mã thoát 0, token còn. R6 còn **xóa luôn binding**; bản cũ giữ. "Không bao giờ coi là đã gỡ" không được áp khi thư mục đang xét trống; không có GAP.
- **N-11.** `desktop.py:674-676`, `s3.py r8`: `WipeIncomplete` khi **chưa đóng** (tệp thường bị giữ, một tệp trong `R` bị giữ) ⟹ hàm chung trả "bật" nhưng mã chỉ xét `halt is False`. Cờ tắt, nhả ra cổng mở. SPEC chỉ nói ca đã đóng.
- **N-12.** `s4.py u5`: `state.lock` bận quá 5 giây ⟹ bật cờ, đóng telemetry; bấm _Gỡ_ lại thì hết. Đúng chữ bảng (GAP-26), nhưng câu "thoát ứng dụng và báo IT" quá nặng cho lỗi thoáng qua.
- **N-13.** Chỉ đọc mã: nhánh `except CredentialError` của `forget()` cũng bật cờ, ngoài phạm vi `state_write_failed` / `state_busy`. Tôi không thấy đường nào ném lỗi này ra tới đó.

## 2. Bảng VD ⟹ test

| Ca | Test | Đánh giá |
| --- | --- | --- |
| VD-86(a) | `test_VD_86_a_…readonly_stale_blocked…` | Đủ kỳ vọng, nhưng **không bắt được MUT-70(1)** như SPEC đòi: `_write_state` đã xóa `.blocked` trước đoạn so ID. Chỉ (b) đỏ; PROGRESS cũng chép (b) mà không nói lệch SPEC |
| VD-86(b) | `test_VD_86_b_…` | Đủ |
| VD-87(a), (b) | `test_VD_87_a_…`, `test_VD_87_b_…` | Đủ |
| VD-88(a) | `test_VD_88_a_…` | Đủ; gọi hàm, không bấm nút |
| VD-88(b) | `test_VD_88_b_…` | Đủ cho `.closed`; `.blocked` thì không có test (bảng dưới) |
| VD-89 | `test_VD_89_…` | Đủ |
| VD-90(a), (b) | `test_VD_90_a_…`, `test_VD_90_b_…` | Đủ |
| VD-91 | `test_VD_91_…` | Yếu: lỗi đổi tên dựng bằng `_close_state_on_disk_full` trả `False`; nhập mã gọi `app.enroll`, không bấm nút |
| VD-92(a) | `test_VD_92_a_…` | Đủ |
| VD-92(b) | `test_VD_92_b_…` | Yếu: cùng kiểu hàm giả |
| VD-92(c) | `test_VD_92_c_…` | Yếu: chỉ ca trạng thái khác credential; không kiểm thư mục còn nguyên; thiếu ca `.blocked` (N-03) |
| VD-93 | `test_VD_93_…` | Yếu: credential **hỏng JSON**, không phải bị khóa; "nguyên vẹn" chỉ so tên tệp. Mã đúng khi khóa thật (`s4.py u1`) |
| VD-94, 10 ca | tên trong PROGRESS | Có tên hàm; tôi **không chạy EXE** |
| VD-94, 2 ca âm | `test_VD_94_negative_…` | Yếu: chỉ đòi mã thoát khác 0 và 0 yêu cầu, không kiểm lý do. EXE lỗi sớm vì chuyện khác vẫn xanh; không có ca đối chứng `be-session` thành công cùng cách dựng |
| VD-73(b) | `test_VD_73_b_…` | Phần hook: đủ, có đối chứng. Phần `scheduled-run`: **không chứng minh gì** (dưới) |

- **VD-73(b), `scheduled-run`** (`test_r5c…:181`): chỉ đòi mã thoát khác 0. Tôi chạy trên máy `ACTIVE`, **không có `.closed`** (mốc kiểm đã cũ): vẫn mã 2, `{"reportExit": 0, "uploadExit": 2}`, vì không nối được BE. Phải kiểm mã lỗi cụ thể và thêm đối chứng. Phép so `.runtime` của repo cũng chỉ so tên tệp.
- **VD-73(b) đỏ 2/6 lượt** khi chạy chung mười tệp test, gồm một lượt trên mã **không đổi**. Chạy riêng 10/10 xanh; chạy chung tám tệp không lặp lại. Chưa bắt được thông báo lỗi, nên chưa rõ do test hay do môi trường của tôi.

### Đột biến tôi chạy
Bị bắt: MUT-70(1), 70(3), 72, 73(2). Các đột biến sau **lọt** (bốn tệp R5b/R6a-c, rồi tám đến mười tệp liên quan; chưa chạy trọn bộ):

| Đột biến | Ý nghĩa |
| --- | --- |
| Bước 3 không đòi `.blocked` đã mất | Khoản 2 đòi "cả hai đã mất" |
| Bỏ hẳn `_state_dir_clean` | Hàm "một phép kiểm cuối" không có test riêng nào giữ |
| Không xóa được binding vẫn báo _Đã gỡ_ | Chưa có test |
| `WipeIncomplete` không tắt cờ | Khoản 3 có nêu |
| Không bỏ chỉ đọc của credential khi gỡ | Chỉ `.blocked` và `.closed` có test |
| Bộ gỡ chỉ chặn credential hỏng, bỏ qua credential bị khóa | Khoản 4 |
| Dấu hỏng, ghi `CLOSED` lỗi thì nuốt lỗi | Khoản 1; gắn với N-04 |
| Xóa `.closed` cùng ID hoặc hỏng trước tệp thường | Khoản 1, thứ tự xóa |

Đột biến "chỉ còn binding thì dùng câu cũ" lọt ở bốn và tám tệp. Ở lượt mười tệp có một ca khác đỏ (`test_running_hidden_tray_is_stopped_before_uninstall`), nhưng lúc đó tôi lỡ chạy chồng một tiến trình, nên không kết luận từ lượt ấy.

## 3. PROGRESS và GAP
- GAP thiếu: N-01 (phạm vi "nhánh khớp"), N-03 (§10.5 với §10.7), N-04 (bật hay tắt cờ), N-07 và N-10 (binding hỏng). Cả năm thuộc vùng nhạy cảm, theo luật phải dừng và hỏi.
- PROGRESS ghi VD-73(b) "PASS … deny" cho cả `scheduled-run`; phần đó test không chứng minh.
- "26/26 CAUGHT" chỉ đúng với danh sách coder chọn.

## 4. Chưa soi
- Không chạy EXE, bộ cài, bộ gỡ thật; VD-94 chỉ đọc mã. Bộ gỡ chỉ chạy qua hàm `uninstall()` với dịch vụ giả.
- Không chạy trọn 1777 test. Không tự chạy MUT-70(2), 71, 73(1), 74(1)-(3), 75.
- Đĩa đầy vật lý, nhiều tài khoản Windows, ổ mạng, liên kết/junction, bấm _Gỡ_ đúng lúc hook hay lượt lịch ở tiến trình khác đang chạy.
- Nhiều runtime chỉ thử một ca (`r7`, sạch). `setup.ps1` chưa soi.

**An toàn:** `git status` của worktree sạch; `C:/Users/Asus/.claude/settings.json` không có `OTEL_` hay `ai_collector` sau khi chạy. Tệp tạm nằm trong `.dev/tool-r6-review/agent/` (có `base/`, `m/`, `m2/` là bản sao mã) và hồ sơ giả `.dev/adv-home-agent/agent-x`, `agent-m`, xóa được.