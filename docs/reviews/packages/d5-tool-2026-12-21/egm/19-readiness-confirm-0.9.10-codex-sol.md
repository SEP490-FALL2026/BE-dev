## 1. Xác nhận lượt trước

| Phát hiện | Kết quả |
|---|---|
| Blocker §10.3.2 — GET và vé cũ qua `.blocked` | **CHƯA.** `STOPPED` và epoch mới chặn đường cũ, nhưng nhánh đổi tên sau khi lỗi ghi `askSeq` còn cần ràng buộc vào cùng lần áp kết quả, xem mục 2. |
| Major §10.3.2–3 — ghi metadata, checkpoint và kiểm loại | **CHƯA.** Quy tắc “bất kỳ đường nào” vẫn để hở cách xử lý 422 ở bước 5, xem mục 2. |
| Major §10.3.1 — tập hiệu lực và khóa lựa chọn | **ĐÃ.** Vé mang tập hiệu lực, grant chỉ được thu hẹp, batch lấy tập cuối và lựa chọn được ghi dưới khóa của `B`. |
| Major §10.3.4 — ghi danh khi `INVALID` | **CHƯA.** Đã quy định gọi ngoài khóa và dùng URL lưu, nhưng POST thử trả 403 `COLLECTION_STOPPED` hoặc `NOT_ACKNOWLEDGED` vẫn có thể rơi vào `kind_unconfirmed` rồi thành `retry_later`. |
| Blocker §10.3.14 — gỡ khi thiếu `R` | **CHƯA.** Đã có nhánh trước `claim_runtime`, nhưng cách xác nhận hook bản nguồn và xử lý `--previous` lỗi còn thiếu, xem mục 4. |
| Major §10.3.14 — chạy lại sau lỗi bước `files` | **CHƯA.** Việc `R` vắng trong `runtimes` chưa chứng minh lượt trước đã dọn xong, xem mục 5. |
| Major §10.3.15 — báo cáo thật mang tên mẫu | **CHƯA.** Cấm tên ở lượt ghi mới vẫn để báo cáo thật từ bản cũ bị nhận nhầm, xem mục 5. |
| Major §10.3.9 — nút trả lời và Stop | **CHƯA.** Hai điểm kiểm Stop đã rõ, nhưng “nút trả lời chạy ngay” xung đột với giới hạn tác dụng phụ khi đã có thao tác chờ. |
| Major §10.3.11, .13 — lỗi credential | **ĐÃ.** SPEC chọn mã riêng cho lỗi đọc, mã 2 cho CLI và ưu tiên thông báo gỡ dở sau `CLOSED`. |
| Major §10.3.12, .17 — câu trả lời *Không* | **CHƯA.** Đã tách chế độ không tương tác, nhưng còn thiếu nghĩa của `-SkipAntigravityHooks` và hợp đồng của `consent set … no`. |
| Major MUT-38, 40, 41, 42, 44 | **ĐÃ.** VD tương ứng đã kiểm trực tiếp tập trong vé, kiểm loại lại, trạng thái sau ghi danh, `DENY` sau gỡ và Stop ở cả hai thời điểm. |
| Major MUT-39, 45, 46 | **CHƯA.** VD-50 chỉ quan sát hook ở ca (a), VD-61 thiếu ca thiếu bằng chứng phục hồi, và MUT-46 chưa chốt fixture khiến `.blocked` còn tới bước xóa cuối. |

## 2. Khoản 2 và toàn bộ 21 chỗ `allow_blocked=True`

| Nơi đọc tại `68adb17` | Kết quả khi áp khoản 2 |
|---|---|
| `collection_policy.py:521,718,800,1041,1066` | Epoch lệch loại GET và 422 đã bắt đầu trước khi chặn. `STOPPED` chặn cấp vé ở lần đọc lại. Còn lỗi ở nhánh thu hồi, fallback và xác nhận bước 5 bên dưới. |
| `desktop.py:152,318,522` | `STOPPED` vẫn được hỏi lại mỗi 5 phút, tập công cụ khay rỗng và khóa nhận diện hộp Codex đổi. |
| `enrollment.py:241,402,562,631,767` | Đóng `CLOSED` và sửa `runtimes` không tự cấp quyền. Dòng 631 dùng `kindConfirmed=false` để phân loại, có thể đẩy ghi danh cũ sang bước 5 hoặc nhánh dọn `R`. |
| `enrollment.py:928,955,1028,1043,1113,1137` | Gỡ và rebind vẫn dựa vào ID và `runtimes`. Rebind có thể ghi bản chính `STOPPED`, rồi nhịp xác minh phục hồi. Gỡ đúng ID vẫn xóa cả hai tệp. |
| `desktop_uninstall.py:340,390` | Phân loại vẫn theo ID. Bỏ `R` khỏi danh sách có thể ghi bản chính `STOPPED`, quyền thu vẫn đóng. |

- **Blocker — quyền thu.** `collection_policy.py:536–546,789–796,1091–1107`. Lỗi xóa credential có thể thoát trước khi ghi trạng thái cấm. Fallback hiện còn đổi tên ở lần lấy khóa thứ hai. **Sửa SPEC-5A.md:639:** “Áp mọi phản hồi cấm theo §3.1, kể cả từ POST thử. Dưới cùng `state.lock`, kiểm lại ID, epoch và token, ghi trạng thái cấm hoặc đổi tên ngay nếu ghi lỗi. Với thu hồi, chặn thu trước khi xóa credential và cho phép thử lại bước xóa.”
- **Major — ghi danh và phục hồi.** `enrollment.py:440–479,673–684,749–774`, `collection_policy.py:1064–1087`. Bước 5 bỏ qua kết quả `apply_session`; 422 sau đó có thể xác nhận bản `STOPPED` thuộc epoch khác. Reset cờ cũng khiến bản đã ghi danh có thể bị hỏi URL hoặc bị dọn `R` theo nhánh ghi danh dở. **Sửa SPEC-5A.md:635–650:** “Phục hồi từ `.blocked` dùng URL đã lưu và kiểm binding, ID, `runtimes` trước khi gọi BE. Chỉ xác nhận 422 và cấp vé sau GET `ACTIVE` đã áp thành công cho cùng ID, token và epoch. Giữ đường tiếp tục checkpoint `NOT_ENROLLED` và đường đóng `CLOSED`.”

## 3. Khoản 1 và thứ tự khóa

Ghi riêng `save_agents()` dưới `state.lock` không tạo vòng khóa. **Major nếu giữ khóa qua phần còn lại của `_select_agents`** vì `telemetry.close()` chờ luồng nhận đang có thể đợi chính khóa đó. **Sửa SPEC-5A.md:632:** “Chỉ giữ `state.lock` của `B` đã gắn để kiểm lại binding và ghi lựa chọn. Nhả khóa trước khi cập nhật UI hoặc dừng telemetry.” `desktop.py:768–786`, `claude_otel.py:140–153,270–274`.

## 4. Khoản 14 khi thiếu `R`

**Làm được cho hook EXE và hook nguồn khớp định nghĩa dựng lại.** `_collector_bridge` trả về root và `--previous`. `decode_previous` khôi phục **cả đối tượng** `statusLine`. `hook_definition` cần đúng interpreter, trong khi `setup.ps1` có thể đã dùng venv khác.

**Blocker — thiếu quy tắc khi không dựng lại được.** **Sửa SPEC-5A.md:669:** “So root chuẩn hóa. Chỉ gỡ `HOOK_NAME` khi toàn bộ định nghĩa khớp dạng nguồn hoặc EXE đã xác minh. Giữ nguyên và báo lỗi nếu không chứng minh được quyền sở hữu. Khôi phục toàn bộ `statusLine` từ `--previous` hợp lệ, bỏ mục nếu tham số vắng và giữ nguyên nếu tham số lỗi. Khôi phục bản gốc nếu lần ghi thứ hai thất bại. Không tạo `R`.” `install_agy_invocation_hooks.py:35–66,189–192,214–256,295–314`, `agy_invocation.py:364`, `agy_cli_account.py:126`, `setup.ps1:317`.

## 5. Câu còn hai nghĩa

| Mức và vị trí | Câu SPEC đề xuất |
|---|---|
| **Major** — `SPEC-5A.md:659`, `desktop.py:895–945` | “Nút trả lời chạy ngay khi chỉ có GET nền. Khi đã có thao tác ghi danh hoặc gỡ đang chờ, tạm khóa nút trả lời tới khi thao tác kết thúc hoặc bị hủy.” |
| **Major** — `SPEC-5A.md:662,674`, `setup.ps1:67–74`, `__main__.py:290–294` | “Bản nguồn lưu `no` trước rồi gọi hàm gỡ. `consent set` chỉ lưu lựa chọn. `-SkipAntigravityHooks` bỏ qua bước này và giữ lựa chọn cũ.” |
| **Major** — `SPEC-5A.md:671`, `desktop_uninstall.py:330–334,439–447,555–572` | “Chỉ tiếp tục bước `files` khi có dấu hoàn tất bước `data` của đúng bản cài, còn đọc được sau khi xóa binding và `R`. Xác nhận credential và trạng thái ở `B` cùng thuộc bản khác trước khi trả `credential_of_other_installation`.” |
| **Major** — `SPEC-5A.md:672`, `report.py:630–643,862–871` | “Chỉ miễn báo cáo có bằng chứng do đường demo tạo. Tệp cũ trùng tên mà thiếu bằng chứng vẫn được tính là dữ liệu.” |
| **Major** — `SPEC-5A.md:680,691,697,703–705` | “VD-50(a) kiểm bản chính đã lưu `STOPPED` với epoch đổi, VD-50(e) kiểm kết quả cũ không được áp. VD-61 kiểm cấu hình được giữ khi thiếu bằng chứng, gồm báo cáo thật trùng tên mẫu. MUT-46 tạo fixture để `.blocked` còn đến bước xóa cuối và kiểm tệp biến mất.” |

**NOT READY.** Đối chiếu tĩnh tại `68adb17`. Chưa chạy test, mutation hoặc bộ gỡ Windows.
