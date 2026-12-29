**Chưa giao được.** SPEC 1.12 còn để coder tự quyết ở các điểm có thể đọc ngoài phạm vi đã duyệt, gắn lượt Codex sai người, bỏ nhầm câu hỏi Claude hoặc ghi đè lịch của bản khác. Ngoài ra, `origin/dev` cục bộ vẫn chứa SPEC 1.10 và chưa có prompt R2. Theo điều kiện ở Prompt dòng 9, coder nhận đúng ref đó phải dừng.

Tôi đối chiếu SPEC và prompt trên đĩa với D27-18 đến D27-20, hai báo cáo R1 và mã Tool tại `28cbb93`. Số dòng `SPEC` và `Prompt` dưới đây là của tệp trên đĩa. Số dòng mã Tool là của commit đã pin.

## Kiểm lại R-01 đến R-21

| Mã | Trạng thái | Lý do |
| --- | --- | --- |
| R-01 | Còn | Khoản 10 đã giới hạn tập đọc, nhưng chưa chốt cổng ngay trước đường dựng tại máy. VD-99(a) chỉ thử sau 409. |
| R-02 | Còn | Khoản 12 giữ được lần đọc bị chặn, nhưng thứ tự vẫn có thể đảo giữa lần phát lại và lần ghi thành công ở bước sau. |
| R-03 | Đóng | Khoản 13 xác định bằng chứng theo từng cặp, loại lỗi sổ và giữ `pendingRefs` cùng quy tắc cập nhật checkpoint. |
| R-04 | Còn | Luật dùng vé mới cho từng POST đã rõ. VD-99(b) chưa phân biệt được lỗi A-08 với đường đổi `epoch` vốn đã chạy tiếp. |
| R-05 | Còn | Đã yêu cầu bỏ cả hai khóa email trước HTML. Phạm vi cấm mở sổ khi cờ tắt vẫn chưa rõ ở đường hiển thị tại máy. |
| R-06 | Còn | Đã chốt hai root thuộc phạm vi nhận diện. Đường gọi thẳng script đăng ký vẫn có thể ghi đè lịch khác. |
| R-07 | Đóng | Đã chốt dấu thử lại trong phiên, hướng dẫn sau khi mở lại, và giữ cách xử lý của gỡ cài đặt. |
| R-08 | Đóng | Đã có một hạn chung, chỉ EXE tự chuyển và VD-89 kiểm phần 5 giây còn lại. |
| R-09 | Còn | Luật ghi trạng thái theo nỗ lực tối đa đã rõ. VD-92(a) chưa buộc bước gắn lại thật sự chạy và lỗi. |
| R-10 | Còn | Đã chốt bỏ khóa khi danh sách rỗng. Chưa chốt mốc lấy lần ghi danh và việc trả cùng kết quả cho người gọi bản nguồn. |
| R-11 | Còn | VD-88 đã tách các kết cục. Luật im lặng vẫn bỏ hai đường `show_error` khi khởi động `--scheduled`. |
| R-12 | Đóng | Prompt yêu cầu cú bấm mang ID của câu đã vẽ. Khoản 1 giữ bản chụp trước khi tính lại và dựng quyền từ bản chụp đã so. |
| R-13 | Còn | Đã giữ loại và lần ghi danh qua các chỗ chờ. App hiện thiếu dữ liệu xác định công cụ nào có ngày được nhận. |
| R-14 | Còn | Luật đã chọn lượt xếp lại làm chủ, nhưng mã hiện tính lại toàn bộ tập và còn ghép ở một đường khác chỉ theo `state`. VD-98(b) chỉ so kết quả hai mã. |
| R-15 | Còn | VD-98(c) đã thêm bước ghi thành công trước khi mở lại. Luật chưa chỉ cách giữ dấu trước khi gắn lại xóa dữ liệu, và chưa giải quyết ca _Tiếp tục_ ghi lỗi. |
| R-16 | Đóng | VD-87(a) và (c) đã tách, khớp MUT-52 vế 2 và 3. Vế 4 có vấn đề riêng ở R-24 bên dưới. |
| R-17 | Còn | Đã sửa thời điểm đổi `epoch` và thêm lượt thứ tư của VD-84. VD-96(e) chưa đặt lần đọc A vào đúng khoảng thời gian để kỳ vọng đúng một lượt chưa gắn. |
| R-18 | Còn | Prompt đã bù phần lớn các chốt. Ca khóa sổ Claude rồi hồi phục và ca mở app không xác định được chủ lịch vẫn thiếu chỉ dẫn kiểm. |
| R-19 | Còn | Đã chỉ đúng điểm bỏ callback và cách kiểm `WorkingDirectory`. MUT-51(2) và chốt qua nửa đêm vẫn có thể xanh hoặc đỏ vì nhánh khác. |
| R-20 | Đóng | R8 đã yêu cầu chuyển các nơi gọi trước khi xóa, gồm test `_post_batch`, fixture sổ Codex và các chốt Claude. |
| R-21 | Còn | Đã sửa thứ tự bộ chặn và phạm vi TDD. Điều kiện phát hành chưa thỏa trên ref cục bộ, R3 còn thiếu đường đăng ký thật. |

## Critical

**R-01 · Critical — Nhánh HTML tại máy có thể mở kho với vé hoặc tập đã cũ.**  
Trích SPEC dòng 686, “`upload_main` không nhận `agents` ⟹ lấy từ lời đồng ý”. Nếu coder chỉ điền `agents` một lần từ `consent.tools`, nhánh cửa sổ rỗng vẫn dùng lại tập đó sau khi quyền đổi. `_refresh_once` chuyển vé vào `local-report`, và `local-report` nhận vé truyền vào rồi bắt đầu thu mà chưa kiểm lại chính lời đồng ý. Ngay cả nhánh dùng ảnh đã thu cũng gọi lại `local-report`, nơi còn đọc ảnh chụp Codex và sổ hiển thị Claude. VD-99(a) chỉ kiểm nhánh sau 409, nên bản sửa riêng nhánh đó vẫn xanh. `desktop_worker.py:604–636,663–677,1081–1095`; `__main__.py:577–665`.

**Chữ thay đề xuất** — “Ngay trước mọi lần đọc bổ sung để dựng HTML, kể cả khi dùng lại ảnh đã thu, kiểm lại lần ghi danh và quyền còn hiệu lực của chính lượt. Tập đọc là giao của tập đã duyệt còn lại, công cụ được phép và đang chọn, cùng `autoSend.tools` nếu là lượt tự gửi, trừ công cụ đã loại. Tập rỗng thì không mở kho. Nếu toàn bộ công cụ bị rút giữa lượt, áp §13 khoản 10. Thêm VD-99(a0) cửa sổ rỗng ngay từ đầu và VD-99(a1) cửa sổ đóng sau 409. Cả hai đặt sẵn kho Claude và kiểm số lần mở bằng 0.”

**R-02 · Critical — Phát lại đúng thứ tự trong bộ đệm vẫn có thể làm sai thứ tự trong sổ Codex.**  
Trích SPEC dòng 688, “giữ lần đọc trong bộ nhớ của lần dựng … đúng thứ tự” và “trước lần nạp sổ đầu tiên để gắn”. Bước kiểm EXE có thể giữ A vì vé cũ. Sau đó `upload()` làm mới vé và observer của bước trạng thái ghi B ngay. Ghi lại A sát lúc nạp sổ tạo thứ tự B → A, dù bộ đệm tự nó đúng thứ tự. `note_codex` nối vào cuối sổ, còn `codex_cut` duyệt theo thứ tự các đoạn trong sổ. Hai observer hiện có cũng giữ vé riêng. `desktop_accounts.py:231–255`; `desktop_worker.py:990–996`; `be_uploader.py:767–791`; `account_refs.py:265–293,302–359`.

**Chữ thay đề xuất** — “Giữ một luồng quan sát Codex cho mỗi lần dựng, dùng chung giữa bước kiểm tài khoản và bước đọc trạng thái. Khi một lần đọc phải chờ vé mới, ghi các lần đang chờ theo giờ và thứ tự gốc trước khi cho lần đọc mới hơn của cùng lần dựng vào sổ. Có thể giữ cả phần còn lại rồi ghi theo thứ tự sau khi CLI trả về. Trước khi ghi, kiểm cùng lần ghi danh, cờ còn bật và Codex còn trong lượt. Nếu lần dựng bị bỏ, bỏ phần đang giữ. Nếu ghi vẫn lỗi, áp §13 khoản 19. Thêm VD-95(d2) với lần đọc ở bước kiểm bị giữ và lần đọc muộn hơn ở bước trạng thái đã có vé mới. Kiểm thứ tự trong sổ và số lượt được gắn.” Thêm `desktop_requests.py:710–714` vào R5 để chỉ rõ điểm nối giữa hai bước.

**R-06 · Critical — Prompt bỏ đường đăng ký lịch có thể đè lịch của bản khác.**  
Trích SPEC dòng 675, “Tạo … đều dùng phép này, và chỉ đè hoặc xóa khi là hai kết quả đầu”. R3 chỉ giao luồng Python. `setup.ps1` gọi thẳng `scripts/install_schedule.ps1`, tài liệu Windows cũng hướng dẫn gọi thẳng, và script đăng ký bằng `-Force`. Ngay cả luồng Python cũng đang kiểm chủ ở một bước rồi gọi script đăng ký ở bước riêng. Ngoài root, kết quả nhận diện còn phải giữ dạng `legacy` hoặc `exe` để thực hiện đúng khoản 5. `setup.ps1:537–540`; `WINDOWS-APP-VI.md:138–139`; `scripts/install_schedule.ps1:27–28`; `desktop_schedule.py:31–63,99–136`.

**Chữ thay đề xuất** — “Tách kết quả nhận diện thành tình trạng sở hữu và, khi thuộc một root đã biết, dạng `legacy` hoặc `exe`. Dùng cùng phép nhận diện ở đường UI, CLI, gỡ, `setup.ps1` và gọi trực tiếp `install_schedule.ps1`. Ngay tại bước đăng ký hoặc xóa, xác minh định nghĩa sắp thao tác còn khớp root đã nhận diện. Khi chưa có lịch, dùng thao tác tạo không ghi đè. Khi lịch thuộc bản khác hoặc không xác định, giữ nguyên lịch và báo mã an toàn. Thêm script đăng ký, nơi gọi trực tiếp và bộ chặn tương ứng vào R3. Giữ `-Plan` chỉ xuất XML cho test.”

**R-23 · Critical — Cổng POST có thể cho qua bằng vé còn hạn dù `autoSend.tools` đã hẹp đi.**  
Trích SPEC dòng 687, “Mỗi POST … dùng vé, credential và `epoch` mà lần kiểm ngay trước nó vừa xác nhận”, đối chiếu §12.1 dòng 441 và 451. `_check_live_gate` trả sớm khi `check_cached` cho qua. Phép kiểm lời đồng ý ngay trước đó chỉ xác minh `autoSend` còn tồn tại và công cụ trong lô từng được duyệt. Nếu danh sách tự gửi đã bị thay bằng tập con mà vé vẫn cho cả hai công cụ, lô đã dựng có thể còn chứa công cụ bị bỏ. Sửa riêng đường vé cũ hoặc thay giá trị `asked_epoch` sẽ giữ nguyên lỗ này. `be_uploader.py:627–637,654–677`; `collection_policy.py:1187–1203,1400–1420`.

**Chữ thay đề xuất** — “Ngay trước mỗi POST, kể cả từng nửa sau 413, tính lại tập hiệu lực của lượt dù vé còn hạn. Nếu tập hẹp đi, bỏ thân cũ và dùng chung ngân sách dựng lại của §13 khoản 21. Tập rỗng thì áp §13 khoản 10. Chỉ tiếp tục bằng vé mới mà không dựng lại khi tập, cờ và mốc của lần dựng đều giữ nguyên. Thêm ca `autoSend` vẫn tồn tại nhưng mất Claude giữa hai lô, trong khi vé và quyền công ty vẫn cho Claude. Kiểm lô kế chỉ có Codex.”

## Required

**R-04 · Required — VD-99(b) chưa bắt được A-08.**  
Trích SPEC dòng 714, “giữa lượt công ty rút Claude”. Đổi quyền công ty có thể đổi `epoch`, đưa mã hiện tại vào nhánh làm mới vé ở `be_uploader.py:679–702`. A-08 nằm ở đường `check_cached` từ chối `tool_not_allowed` vì lựa chọn tại máy hẹp đi, trong khi `epoch` và tập tự gửi vẫn giữ nguyên. Ca đó rơi xuống dòng 704–705. VD-99(c) cũng cần quan sát giá trị dùng cho POST, vì chỉ thấy nửa sau được máy chủ giả nhận chưa chứng minh `asked_epoch` đã đổi. `collection_policy.py:1187–1195`; `be_uploader.py:414–444`.

**Chữ thay đề xuất** — “VD-99(b) có hai ca. Ca công ty rút Claude. Ca bỏ Claude khỏi lựa chọn lưu tại máy sau khi lấy vé có cả hai công cụ, giữ nguyên `epoch` và `autoSend {Codex}`. Cả hai gửi tiếp Codex, không dựng lại. VD-99(c) kiểm credential và `asked_epoch` thực tế ngay tại `_call` của nửa sau.”

**R-05 · Required — Điều kiện cờ email vẫn chưa phân biệt hai mục đích đọc.**  
Trích §13 khoản 17, “Chưa có cờ thì vẫn không mở, không ghi sổ”, và §14 khoản 14(g), “chỗ bỏ `account_emails` trước `render_html` cũng bỏ `account_emails_by_day`”. `local-report` vẫn có đường đọc `report_snapshot` của Claude để hiển thị tại máy. Điều kiện cờ đặt cho toàn bộ đường này có thể làm mất chức năng hiển thị; lọc trường ở renderer lại quá muộn nếu đó là mở sổ để gắn cho lượt gửi. `__main__.py:594–605,650–677`.

**Chữ thay đề xuất** — “Cờ email và cổng của lượt được kiểm trước khi mở sổ, ghi quan sát hoặc tra email **để gắn tài khoản cho lượt gửi**. Phần hiển thị tại máy theo §6, giới hạn bởi tập đọc của khoản 10. Trước `render_html`, bỏ cả `account_emails` và `account_emails_by_day`. Bảng tài khoản đã gửi chỉ lấy từ biên nhận. Test cờ tắt phân biệt các lời gọi dùng cho hiển thị với các lời gọi dùng để gắn cho thân POST.”

**R-09 · Required — VD-92(a) có thể xanh mà chưa hề gặp lỗi gắn lại.**  
Trích SPEC dòng 707, “chép sang thư mục mới, ghi `desktop-state.json` lỗi … `.runtime` có liên kết cùng lần ghi danh”. Nếu fixture đã có root mới trong `runtimes`, `needs_rebind()` trả `False`. `scheduled-run` khi đó đi thẳng đến nhánh `paused` thường, vẫn ghi được tệp trạng thái và thỏa cột _Thì_. `enrollment.py:1362–1402,1491–1504`; `__main__.py:389–419,442–446`.

**Chữ thay đề xuất** — “VD-92(a) có binding đúng và cùng lần ghi danh nhưng root mới chưa nằm trong `runtimes`. VD-92(b) thiếu binding tại root mới và truyền rõ thư mục trạng thái đang ghi danh. Cả hai phải đi qua `rebind_if_needed()` thật, lỗi đúng tại lần ghi `desktop-state.json`, rồi trả `paused`, 0/null, mã 3. So dữ liệu `.runtime` trước và sau, trừ `scheduled-upload-status.json` được phép tạo ở (a). Kiểm (b) không tạo tệp.”

**R-10 · Required — Điểm kết thúc chung chưa có mốc xác định “cùng lần ghi danh”.**  
Trích SPEC dòng 682, “cho mọi kết cục … cùng lần ghi danh”. Bản nguồn hiện lấy EID sau bước gắn lại, rồi in JSON worker trước khi thêm `awaitingTools` vào bản ghi. Khi gắn lại lỗi hoặc lần ghi danh đổi giữa lượt, nếu lấy EID mới ở điểm kết thúc thì có thể tính công cụ của người kế tiếp hoặc thử ghi nhầm kết quả. Nếu chỉ đưa đoạn tính hiện tại vào hàm chung, stdout và tệp vẫn khác nhau. `__main__.py:389–419,506–537`; `collection_policy.py:1423–1438`.

**Chữ thay đề xuất** — “Chốt thư mục trạng thái chuẩn hóa và EID của yêu cầu trước bước có thể gắn lại hoặc đổi trạng thái. Nếu root chưa có binding, chỉ dùng EID đã xác minh từ thư mục trạng thái yêu cầu; thiếu căn cứ thì bỏ `awaitingTools`. Khi kết thúc, đọc lại binding và trạng thái, đối chiếu với EID đã chốt, sau đó tính danh sách nếu còn `ACTIVE`, còn tự gửi và không tạm dừng. Dùng cùng kết quả cho stdout và lần ghi trạng thái qua `may_record`. VD-94 thêm ca EID đổi, kiểm không có `awaitingTools`, không hỏi và tệp của lần mới không bị ghi đè.”

**R-11 · Required — App do lịch mở vẫn có hai đường hiện hộp lỗi.**  
Trích SPEC dòng 669, “không hiện bảng, hộp hỏi quyền thay đổi máy, hộp đăng xuất Codex”. Danh sách bỏ `show_error` khi runtime thuộc người Windows khác hoặc khi khởi động thất bại trong nhánh `--scheduled`. Khoản 14(f) chỉ nhắc điểm vào `--scheduled-run`. Hai tham số đi vào hai nhánh khác nhau. `desktop.py:2509–2547,2554–2564`.

**Chữ thay đề xuất** — “Khi app do `--scheduled` mở còn im lặng, mọi hộp do app tạo đều ẩn, kể cả hộp lỗi khởi động và lỗi runtime thuộc người Windows khác. Giữ mã thoát của từng lỗi. Riêng điểm vào `--scheduled-run`, bắt `OSError` ở cả bước nhận runtime và lời gọi `desktop_cli._scheduled_run`, trả mã 2 im lặng. Thêm ca khởi động lỗi trong lúc im lặng, kiểm mã thoát và không gọi `show_error`.”

**R-13 · Required — App thiếu biên nhận theo công cụ để bỏ đúng phần câu hỏi lại.**  
Trích SPEC dòng 671, “có ngày `ACCEPTED` hoặc `UNCHANGED` của công cụ nào thì bỏ công cụ đó khỏi câu” và “lỗi hay bị bỏ qua thì giữ”. `days` qua worker chỉ có ngày, kết quả và mã lý do. Ví dụ lô chứa Codex nhưng thiếu Claude, lấy `days` giao với tập quyền chạy vẫn có thể bỏ nhầm câu Claude. Ngay lúc xử biên nhận, `_record_batch` có cả ngày nhận và công cụ trong thân lô. Khoản 4 cũng chưa nói biên nhận đã nhận có ưu tiên khi lô sau lỗi hay không. `be_uploader.py:294–322,880–919`; `desktop_worker.py:886–911,1149–1159`; `desktop.py:1113–1124,1254–1264`.

**Chữ thay đề xuất** — “Worker chuyển cho app danh sách tên công cụ thực sự xuất hiện trong thân của ngày `ACCEPTED` hoặc `UNCHANGED`, lấy từ callback biên nhận. Chỉ truyền tên công cụ. Khi lượt tự gửi kết thúc trong đúng lần ghi danh, bỏ các công cụ này khỏi câu hỏi lại ở mọi chỗ chờ, kể cả khi lô sau lỗi. Lỗi hoặc bỏ qua chỉ giữ phần chưa có biên nhận phù hợp. Nếu câu đổi phạm vi, đổi ID, chụp lại và bỏ tick. Xử lý việc này trước khi xét tạo câu hỏi riêng mới. Thêm `be_uploader.py` và `desktop_worker.py` vào R6. VD-97(b) kiểm thêm ca chỉ Codex được nhận và ca Claude được nhận rồi lô sau lỗi.”

**R-14 · Required — Ghép đúng người gọi vẫn có thể mở rộng tập của lượt xếp lại.**  
Trích SPEC dòng 693(b), “giữ lượt xếp lại (tập đã duyệt, công cụ đã loại, số lần thử, thời gian chờ)”. Hai nhánh xếp lại đặt `consent=None`. `_tick_auto_send` sau đó tính `base_tools` từ quyền hiện tại mà không truyền tập đã duyệt. Chỉ sửa phép gán `auto_pending` sẽ giữ được hai ID nhưng có thể thêm công cụ vào lượt cũ. Đường `RunGate.request()` ghép yêu cầu khi đã có `auto_pending` cũng mới so `state`. `desktop.py:778,893–912,1215–1244`; `desktop_requests.py:29–53,286–343`.

**Chữ thay đề xuất** — “Khi xếp lại, giữ tập đã duyệt độc lập với vé và `epoch` sẽ cấp lại. Lần thử lại chỉ thu hẹp từ tập đó. Mọi đường ghép chỉ ghép khi thư mục trạng thái chuẩn hóa và EID cùng khớp. Lượt đang xếp lại giữ phạm vi và ngân sách của nó, yêu cầu mới chỉ thêm người gọi. VD-98(b) kiểm hai ID, trạng thái lịch cuối, tập công cụ, số lần thử và thời gian chờ. Thêm ca yêu cầu thứ hai thuộc lần ghi danh khác, lượt cũ trả `binding_mismatch` và không ghi đè trạng thái mới.”

**R-15 · Required — Giữ `paused` trong biến sau gắn lại chưa đủ để bảo vệ lần chạy kế.**  
Trích SPEC dòng 693(c), “tạm dừng đang có hiệu lực trong bộ nhớ không bị gắn lại đổi thành _không dừng_”, và VD-98(d), “theo giá trị trong bộ nhớ”. `rebind_if_needed()` đọc tệp trên đĩa **trước** khi xóa. Nếu bấm _Tạm dừng_ mà ghi lỗi và đĩa còn `false`, giữ biến sau gắn lại vẫn để lại khoảng trống trước lần lưu tiếp theo. Ngược lại, _Tiếp tục_ ghi lỗi có thể để `false` trong RAM trong khi dấu `true` trên đĩa vẫn phải được tôn trọng. `desktop.py:1140–1161,2359–2369,2444–2457`; `desktop_worker.py:173–178`; `enrollment.py:1491–1515`.

**Chữ thay đề xuất** — “Nếu app đang tạm dừng trong RAM nhưng chưa lưu, lưu dấu `paused=true` trước khi cho phép gắn lại xóa `.runtime`. Ghi vẫn lỗi thì trả `state_busy` ở app và giữ trạng thái dừng. Nếu _Tiếp tục_ ghi lỗi, giữ yêu cầu lưu lại giá trị `false` trong app, còn lịch vẫn đọc dấu `true` đã lưu cho đến khi ghi `false` thành công. VD-98(c) kiểm cả lần ghi dấu tiếp tục lỗi và lần ghi lại thành công. VD-98(d) kiểm lịch trước và sau khi ghi tiếp tục thành công.” Thêm `enrollment.py` vào phần việc này nếu truyền trạng thái còn chờ lưu qua đường gắn lại chung.

**R-17 · Required — VD-96(e) chưa cố định mốc cắt để ra đúng một lượt chưa gắn.**  
Trích SPEC dòng 711, “phiên Codex mở sau giờ mất lịch sử … có một lượt sau lần đọc A cuối”. Nếu lần đọc A còn lại xảy ra trước khi mở phiên, hoặc sổ mới chỉ có B, `codex_cut()` dùng thời điểm mở phiên làm mốc. Khi đó nhiều hơn một lượt có thể bị cắt mà mã vẫn đúng luật. `account_refs.py:302–323`.

**Chữ thay đề xuất** — “VD-96(e) dựng theo thứ tự `historyLostAt` < mở phiên A < bốn lượt đầu < lần đọc A cuối < lượt thứ năm < lần CLI đọc B. Trước khi thấy B, ngày đó đã được nhận với năm lượt gắn A và `sentUnattributed=0`. Sau khi thấy B, kiểm chỉ gửi lại đúng ngày đó với bốn lượt A, một lượt chưa gắn; lượt kế không gửi lại ngày đó.”

**R-18 · Required — R7 còn thiếu hai phép kiểm đã được nêu trong báo cáo R1.**  
Trích Prompt dòng 44, “(d) khóa sổ thật bằng một kết nối SQLite khác, so byte tệp”, và dòng 52, “chỉ giả PowerShell”. VD-81(d) dẫn lại cả hai ca của (a), trong khi R7 chỉ giao ca khóa kéo dài. Với lịch, VD-90 có `other` và xóa lỗi nhưng thiếu ca mở EXE mà **không xác định được chủ lịch**. `other` được bỏ `schedule_root`, còn không xác định phải giữ. Nếu test chỉ giả sẵn chữ `other`, cũng chưa xác nhận được lịch của bản khác thực sự còn nguyên. Báo cáo tài khoản dòng 57 và báo cáo lịch dòng 68–71.

**Chữ thay đề xuất** — “VD-81(d) có hai ca với kết nối SQLite thật giữ khóa. Ca đầu thả khóa trước lần thử lại, kiểm vẫn gắn đúng. Ca sau giữ khóa qua hết lượt, kiểm không gửi lại ngày đã xong và sổ giữ nguyên byte. Khi mở EXE với `schedule_root` cũ, giả lần đọc chủ trả lỗi hoặc kết quả không xác định. Kiểm giữ lịch, giữ `schedule_root`, hiện mã lỗi an toàn và không gọi đăng ký hay xóa. Với ca `other`, so định nghĩa lịch trong bộ giả trước và sau.”

**R-19 · Required — Hai MUT chưa có phép kiểm phân biệt đúng hành vi.**  
Trích Prompt dòng 73, “MUT-51(2) phải đỏ ở số POST hoặc thân POST”, và dòng 45, “lượt 23:59 không được cộng vào `ref` của ngày 21/12”. Nếu chỉ đột biến đường tra sổ thành dựng tiếp không email, cổng trước POST vẫn độc lập chặn thân cũ ở VD-80(b). Muốn ép nó đỏ ở POST bằng cách bỏ cả cổng sau sẽ kiểm hai lỗi cùng lúc. Với MUT-57 vế 3, dòng ghép sai ngày có thể làm tổng của `ref` vượt tổng ngày 21/12; bộ dựng lô sẽ bỏ cả `ref`. Phép kiểm riêng “không cộng lượt 23:59” vẫn xanh nếu không kiểm lượt hợp lệ còn đó. `be_uploader.py:627–677,943–950`; `validation.py:1010–1022`; `be_batch.py:131–144`.

**Chữ thay đề xuất** — “MUT-51(2) đột biến tại quyết định dùng lại lần dựng cũ để cho phép chính thân bỏ email của lần đó đi tới `_call`; giữ nguyên chốt mở sổ và ghi rõ điểm đột biến. Nếu chỉ đột biến đường tra sổ, báo riêng rằng cổng POST vẫn chặn và kiểm lần dựng cũ đã đi sai nhánh. Với MUT-57 vế 3, dùng cùng một `ref` và email B cho lượt 23:59 ghép sai ngày và lượt hợp lệ ngày 21/12. Kiểm thân POST ngày 21/12 vẫn có `ref` B với đúng một lượt và đúng token, đồng thời lượt 23:59 chưa gắn ở ngày 20/12.”

**R-21 · Required — Điều kiện đầu vào đang chặn bàn giao.**  
Trích Prompt dòng 9, “SPEC … **1.12** … và prompt này đều có trên `origin/dev`”. Ref cục bộ trả SPEC 1.10; `git cat-file` xác nhận prompt R2 chưa có trong ref đó. Tôi chưa xác minh remote. Về danh sách tệp R3, xem đường script ở R-06.

**Chữ thay đề xuất** — “Chỉ giao R2 sau khi Owner cung cấp SHA BE đã công bố chứa đồng thời SPEC 1.12 và chính prompt này. Coder đọc cả hai bằng `git show <SHA>:<tệp>` và ghi SHA vào PROGRESS. Nếu nguồn giao là `origin/dev`, ref sau fetch phải chứa đúng SHA đó.”

**R-24 · Required — MUT-52 vế 4 có thể xanh trên bản sửa đúng.**  
Trích SPEC dòng 720, “tính lại `scope` rồi mới lấy bản chụp để so”. Prompt R1 yêu cầu cú bấm mang `consent_id` của câu đã vẽ. Nếu mutant chỉ dời vị trí lấy bản chụp, phép so ID của sự kiện với ID mới vẫn từ chối cú bấm ở VD-86(d). Khi ấy VD xanh đúng, mặc dù đã áp đúng chữ đột biến. `desktop.py:623–651,1037–1065`; `desktop_panel.py:753–759,1075–1083`; Prompt dòng 23.

**Chữ thay đề xuất** — “MUT-52 vế 4 thay ID và bản chụp của cú bấm bằng ID và bản chụp lấy từ slot sau khi đã tính lại `scope`. VD-86(d) bấm bằng ID của câu đã vẽ, rút Antigravity trước khi xử lý sự kiện, rồi kiểm không cấp quyền chạy, không lưu ô tự gửi và tick bị xóa.”

**Kết luận bàn giao** — Chưa giao R2 cho coder. Cần chốt bốn mục Critical, sửa các điểm Required trong SPEC và prompt, rồi phát hành một SHA BE chứa cả hai tệp.

**Phần chưa đọc hoặc chưa xác minh** — Chưa rà toàn bộ mã BE, toàn bộ test Tool, PLAN và các báo cáo ngoài phạm vi R1 được giao. Kết luận về VD và MUT dựa trên đọc mã tĩnh. Tôi không chạy test, Python, EXE hay Task Scheduler, không fetch, không sửa tệp và không đổi trạng thái Git.