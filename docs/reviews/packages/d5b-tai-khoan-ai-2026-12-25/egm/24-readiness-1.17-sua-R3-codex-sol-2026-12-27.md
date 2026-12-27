**Chưa giao được.** SPEC 1.17 và prompt R3 còn các điểm có thể làm coder lưu quyền tự gửi từ lời đồng ý đã cũ, xử sai lịch của lần ghi danh trước, báo sai kết quả gửi hoặc viết test xanh mà bỏ lọt lỗi. Tôi đối chiếu mã Tool tại `8c4eb7a`. Dưới đây, `SPEC` là `SPEC-DOT-5.md` và `PROMPT` là `PROMPT-DOT-5-FIX-R3.md`.

### Critical và Required

**R-1 · Required · §15.1 khoản 1, VD-101 và MUT-58 — lời đồng ý còn khe hở trước khi lưu tự gửi.**  
Sau khi so lời đồng ý với đĩa, app có thể nhận `epoch` mới từ `check_cached()` rồi dùng vé mới để lưu tập công cụ của cú bấm cũ. Worker từ chối grant cũ nhưng `autoSend` đã lưu. Ngoài ra, câu “lệch thì câu ở nguyên chỗ hiện” đụng VD-86(e), nơi rút hết công cụ thì phải bỏ câu hỏi riêng. VD-101(d) cần giữ thông điệp của cú bấm thật để đưa tới app sau khi câu hiện đã đổi, vì nút đọc ID hiện hành lúc phát thông điệp. Bằng chứng `SPEC:701,735–737,774,792`, `ai_collector/desktop.py:1173–1196,1229–1250`, `ai_collector/collection_policy.py:1284–1299`, `ai_collector/desktop_panel.py:1075–1082`.

**Chữ thay**  
> Xác nhận `enrollmentId`, `epoch` và tập công cụ theo đúng bản chụp của cú bấm. Nếu chọn tự gửi, so lại ba giá trị trong khóa trạng thái đang dùng để ghi `autoSend`. Lệch thì không ghi, không cấp quyền, bỏ tick và báo thay đổi. Giữ câu hiện nếu tập còn công cụ; riêng câu hỏi có `scope` đã rỗng thì bỏ theo VD-86(e). Lỗi ghi thuần túy vẫn theo §12.1 khoản 2. VD-101(d) giữ thông điệp từ nút thật rồi chuyển thông điệp cũ vào `on_action` sau khi câu hiện đã đổi. Cả bốn ca kiểm `autoSend` chưa đổi sau cú bấm bị từ chối. MUT-58 vế thông điệp riêng phải đỏ ở VD-100 khi kiểm số thông điệp phát từ một cú bấm.

**R-2 · Required · §15.1 khoản 2 và VD-102(c) — ca `consent_missing` chưa dựng được ở mức C\*.**  
Đổi `epoch` trước lúc nhận grant thật tạo `consent_changed`. Sau khi nhận grant, câu chỉ có `scope={Claude}` và đã duyệt Claude thì tập giới hạn bởi `scope` không thể tăng. Thêm một công cụ ngoài Claude vào phiên giả vẫn không đưa ca (c) tới kết cục yêu cầu. Bằng chứng `SPEC:492–495,610,738,775,793`, `ai_collector/desktop_requests.py:480–498,727–732`, `ai_collector/be_uploader.py:682–691`.

**Chữ thay**  
> VD-102(a), (b), (d) giữ mức C\* và làm đổi `epoch` trước lúc broker tiêu thụ grant. VD-102(c) ở mức C: dùng app và hàng đợi thật, trả `consent_missing` tại biên kết quả worker. (a), (b), (c) kiểm câu tạo lại mang loại `retry_scope`, giữ lần ghi danh và hiện Claude dù Claude đã nằm trong `autoSend.tools`. Thêm ca trả `binding_mismatch` cho câu có `scope`: không tạo câu hỏi lại.

**R-3 · Required · §15.1 khoản 5, VD-104 và luật lịch cũ — dấu sở hữu chưa đủ rõ để thực thi và để bắt MUT-60.**  
VD-90(f) vẫn đòi tự ghi _Có_ chỉ vì lịch trỏ đúng thư mục trạng thái. VD-104(e) chỉ chuyển được theo luật mới nếu có `schedule_enrollment` của lần ghi danh hiện tại. VD-104(a) có thể xanh khi bỏ phép so ID nếu fixture chưa từng tạo dấu A. Ở (f), A và B dùng chung thư mục, nên chuỗi `--state` trước và sau giống nhau. Câu “tệp ghi lỗi thì lần mở sau là lịch còn sót” cũng xung đột với nhánh giữ câu _Có_ nếu chỉ ghi preferences thất bại mà câu _Có_ vẫn còn trên đĩa. Bằng chứng `SPEC:587–593,675–680,705,744–747,777,794`, `ai_collector/desktop.py:2220–2245,2268–2292`, `ai_collector/desktop_schedule.py:335–381`.

**Chữ thay**  
> Khoản này thay điều kiện tự nhận, đổi dạng và chuyển lịch tại §12.1 khoản 7, §13 khoản 14 và §14 khoản 5. VD-90(f) thêm dữ kiện `schedule_enrollment` bằng ID hiện tại; giữ ca thiếu dấu và thiếu câu trả lời để kiểm lịch còn sót. VD-104(a), (d), (f), (g) tạo lịch thật qua đường ứng dụng với Scheduler giả, xác nhận dấu A còn trên đĩa sau lỗi xóa rồi mới ghi danh B và xác nhận ID B khác A. (e) chuyển thư mục cài kèm dấu của cùng ID, giữ nguyên thư mục trạng thái và làm mất riêng tệp câu trả lời. (f) kiểm đăng ký lại đúng một lần, lưu dấu B và lưu câu _Có_. Lần mở sau phân loại theo dữ kiện thực sự đọc được; nếu không còn bằng chứng thì coi là lịch còn sót. Giữ ngoại lệ ổ đầy của khoản 7 §14: vẫn gỡ, vẫn thử xóa và dùng dấu trong bộ nhớ trong phiên hiện tại.

**R-4 · Required · §15.1 khoản 4 và VD-113 — đối chứng mở tay hiện cũng để lọt ngoại lệ.**  
`claim_runtime` nằm trước khối bắt lỗi chung. Chỉ bắt `OSError` khi `--scheduled` sẽ làm VD-113 xanh nhưng mở tay gặp cùng lỗi vẫn thoát ngoại lệ, trái câu “mở tay thì vẫn có hộp”. Bằng chứng `SPEC:740,786`, `ai_collector/desktop.py:2738–2749,2769–2773`.

**Chữ thay**  
> `claim_runtime` ném `OSError` khi khởi động app thì trả mã 1. Có `--scheduled` thì không hiện hộp; mở tay thì hiện đúng một hộp lỗi khởi động. VD-113 thử hai chế độ với cùng lỗi và kiểm số hộp tương ứng là 0 và 1. `--scheduled-run` giữ mã 2 theo §14 khoản 14(f).

**R-5 · Required · VD-105, VD-106 và S3/S7 — kỳ vọng PowerShell sai giao diện, cùng một test được giao hai lần.**  
`_REMOVE_SCRIPT` chỉ trả mã xóa, không trả dạng hay đường dẫn. VD-105 đòi kết quả đó cho cả hai script, còn `utf8_mode == 0` riêng lẻ không bảo đảm codec mặc định khác UTF-8. S3 cần VD-106 và MUT-60 đỏ trước khi sửa, nhưng phần sửa chung VD-90(i) lại nằm ở S7. Bằng chứng `SPEC:748–749,778–779,794`, `PROMPT:19,25,29,35,51–52,58`, `ai_collector/desktop_schedule.py:54–101,135–148,209–216`, `scripts/install_schedule.ps1:27,40–64`, `setup.ps1:532–551`, `tests/test_r2_r3.py:338–370`.

**Chữ thay**  
> S3 sở hữu VD-90(i), VD-105, VD-106, MUT-60 và phần chặn Scheduler giả cần dùng trong `tests/_profile_guard.py`. VD-105 chạy qua `run_powershell` thật: `inspect_schedule` kiểm owner, dạng và từng ký tự đường dẫn ở ca current/previous; `remove` kiểm mã kết quả và số lần `DeleteTask` trên Scheduler giả. Ca đột biến ép codec mặc định khác UTF-8 tại biên Python→PowerShell và dùng tên mẫu có byte khác nhau. VD-106 dùng chung fixture với VD-90(i), chạy đúng nhánh gọi của `setup.ps1`, kiểm cả lời báo lỗi tiếng Việt và mã thoát. Nhánh `-File` của `scripts/install_schedule.ps1` cũng thuộc S3 khi chuẩn hóa UTF-8 ở đầu PowerShell.

**R-6 · Required · §15.1 khoản 8, VD-107 và MUT-61 — ngân sách ghi hàng chưa có điểm kết thúc.**  
Cổng có thể gọi hàm xả hàng nhiều lần trong một lần dựng. Nếu mỗi lần vào lại có ba lần thử, hoặc để hàng còn lại cho lần tra sổ kế tiếp, một lần dựng có thể vượt ngân sách và dùng sổ vừa được cập nhật sau khi đã phân loại Codex là chưa gắn. Cũng cần tránh hỏi lại cổng khi `guarded_write` còn giữ `state_lock`, vì đường xác minh cũng lấy khóa đó. VD-107(b) hiện không kiểm số lần thử hay thân gửi. Bằng chứng `SPEC:688,693,753–756,780,795`, `ai_collector/be_uploader.py:619–659,730–732,810–825`, `ai_collector/account_refs.py:385–423`, `ai_collector/collection_policy.py:947–950,1233–1251`.

**Chữ thay**  
> Với đầu hàng, lần ghi đầu tính là lần 1. Nếu vé bị từ chối theo khoản này, thoát `guarded_write` để nhả khóa trước khi hỏi lại cổng, rồi thử lại chính mục đó. Tổng tối đa ba lần ghi cho mục này trong lần dựng, kể cả khi đi qua nhiều cổng. Chỉ lấy mục đã ghi ra khỏi hàng; hết ngân sách thì đánh dấu lỗi ghi cho cả phần Codex của lần dựng và bỏ phần hàng còn lại khi kết thúc lần dựng. VD-107(b) kiểm đúng ba lần thử, toàn bộ lượt Codex chưa gắn trong thân gửi và không gửi lại ngày đã xong chỉ vì lỗi ghi. VD-107(d) giữ cửa sổ hợp lệ và có lượt của công cụ khác, để đi qua bước dựng thân mà không có phiên Codex.

**R-7 · Required · §15.1 khoản 9–10 và VD-108–109 — thiếu nhánh thẻ còn hợp lệ và thiếu cách tiếp tục khi tập refresh hẹp đi.**  
Bỏ chọn Claude làm `check_cached` từ chối vé mang cả Claude, dù `epoch` không đổi. Giữ yêu cầu “tập không đổi” để cấp vé mới cho mọi ca sẽ làm VD-108(a), (b) không dựng HTML Codex. Với lượt gửi, khoản 10 chỉ liệt kê vé cũ đủ năm điều kiện và “mọi trường hợp còn lại”, nên đọc theo chữ sẽ bỏ cả HTML của lượt bình thường khi cổng đã cho qua. §13 khoản 6, 10 và bảng §12.1 cần chốt ranh giới giữa dừng trước lô kế và chặn đọc sau kết quả cuối. Bằng chứng `SPEC:478–482,579,583,686–687,757–760,781–782`, `ai_collector/collection_policy.py:1168–1174,1197–1213`, `ai_collector/desktop_worker.py:783–803,1137–1199`.

**Chữ thay**  
> Với `refresh`, sau kiểm tài khoản tính lại tập đã duyệt giao với tập hiện được phép và đang chọn. Tập rỗng trả `tool_not_allowed`. Tập hẹp đi thì lấy vé hiện hành cho phần còn lại và chỉ đọc khi cổng cho phần đó qua. Chỉ lệch `epoch` và năm điều kiện khoản 11 §14 còn đúng thì lấy vé mới một lần. Với lượt gửi, nếu cổng HTML cho qua thì dựng theo §14 khoản 10. Nếu cổng từ chối vì vé cũ thì thử lấy vé mới một lần theo năm điều kiện và kiểm lại. Các lần từ chối còn lại thì bỏ đọc bổ sung và HTML. §12.1 và §13 khoản 6, 10 áp tới trước khi phần gửi có kết cục cuối. Sau mốc đó giữ kết quả gửi kể cả lỗi mạng, đồng thời giữ cổng chống ghi nhầm lần ghi danh. VD-109(d) dùng ít nhất hai lô: lô đầu trả kết quả có một ngày `REJECTED`, lô cuối lỗi mạng, rồi mới lưu tạm dừng; kiểm mã 6, `retry_later` và giữ nguyên biên nhận lô đầu.

**R-8 · Required · §15.1 khoản 11, VD-110 và S6 — kết quả gộp vẫn có thể báo sai và bỏ mất `sentTools` ở đường cấp quyền lỗi.**  
Một ngày `REJECTED` đã chốt ở lần đầu có thể được đánh dấu `done`. Lần sau chỉ gửi các ngày còn lại và trả `COMPLETE`. Nếu chỉ gộp `days` theo §15, app sẽ báo “Đã gửi đủ” dù `days` còn ngày bị từ chối. Đường cấp lại grant thất bại còn gọi `broker.finish` trực tiếp, bỏ qua bước dùng `sentTools` để thu hẹp câu hỏi lại. Câu tổng kết hiện in số ngày, nên VD-110 cần kiểm số 10 trên màn và kiểm từng ngày ở hai đầu ra JSON. Bằng chứng `SPEC:671,687,761,783,796`, `ai_collector/be_uploader.py:959–967,1028–1034`, `ai_collector/desktop.py:105–128,760–772,785–795,1263–1283`, `ai_collector/desktop_requests.py:325–334,365–382`.

**Chữ thay**  
> S6 gộp `days` theo ngày trước mọi đường kết thúc lượt tự gửi, kể cả cấp lại grant lỗi. Giữ kết cục lỗi hoặc dừng của lần cuối; khi kết thúc thành công, suy ra `NOTHING_TO_SEND`, `PARTIAL` hoặc `COMPLETE` và mã thoát từ `days` đã gộp. `sentTools` là hợp các công cụ thuộc ngày `ACCEPTED` hoặc `UNCHANGED` qua mọi lần thử; dùng nội bộ để thu hẹp câu hỏi lại trước khi xét câu mới, kể cả khi cấp lại grant lỗi và vẫn cùng lần ghi danh. VD-110 dùng 10 ngày đã qua trong cửa sổ, bảy ngày đầu đủ điều kiện `done`; lần chạy lại chỉ POST ba ngày còn lại. Hai đầu ra JSON có đủ 10 ngày duy nhất và màn báo đã gửi đủ 10 ngày. Thêm đối chứng ngày `REJECTED` đã chốt ở lần đầu và đối chứng cấp lại grant lỗi sau khi từng có Claude được nhận.

**R-9 · Required · S7 và MUT-63 — fixture có đủ công cụ vẫn có thể bỏ lọt từng cổng sổ.**  
Nếu tắt cờ trước cổng Codex hoặc trước sổ Claude, lần dựng có thể dừng trước sổ Antigravity. Bỏ cổng Antigravity khi đó vẫn xanh. Antigravity còn cần nguồn `agy-cli`; có lượt từ nguồn khác vẫn không đi vào nhánh mở sổ. VD-95(d) phải đi qua cả `authorized_worker_main`, `guarded_accounts_check` và `check_accounts` thật để bắt được hai vế chuyển hàng. Bằng chứng `SPEC:634,710,797`, `PROMPT:37–39`, `ai_collector/validation.py:991–1005,1049–1058`, `ai_collector/desktop_requests.py:748–759`, `ai_collector/desktop_accounts.py:348–355`, `tests/test_r2_r5.py:233–242`.

**Chữ thay**  
> VD-80 có hai ca độc lập. Cho các cổng trước sổ đích qua, rồi đổi cờ ngay trước cổng của đúng sổ cần thử. Ca Antigravity dùng lượt `agy-cli` có `event_id` nối được với sổ. Với từng đột biến, kiểm sổ đích bị mở dù cờ vừa tắt; bản chuẩn phải có số lần mở sổ đích bằng 0. VD-95(d) giữ thật ba hàm chuyển hàng, dùng ảnh chụp CLI hợp lệ, chỉ giả RPC CLI và kiểm lần đọc A mới có đúng giờ gốc trước B trong sổ. VD-99(d) kiểm cả tập của bước kiểm tài khoản lẫn `status_providers` của lần dựng lại.

### Kết quả xác nhận

- **Đã có chỉ dẫn đủ rõ trên giấy** cho U-05, U-11, U-12 và U-14. VD-111 dựng được từ khung VD-92(b) nếu chọn cả hai công cụ, giữ credential khớp `enrollmentId`, tắt dấu tạm dừng và làm lỗi đúng bước ghi giờ mất lịch sử. VD-112 dựng được từ đường `--scheduled-run` của EXE với tệp trạng thái thật có sẵn; kiểm thông báo tại điểm vào có stdout và kiểm mã 2 cùng byte tệp trên bản đóng gói. S8 tách được khỏi sửa hành vi khi chạy sau S1–S7.
- **Còn hở trong tài liệu hoặc bằng chứng test** ở U-01–U-04, U-06–U-10, U-13 và U-15 như các mục trên. Không thấy §15 đòi đổi schema SQLite hay trigger. Điểm cần chốt về thứ tự khóa là nhả khóa ghi trước khi xin lại vé ở R-6.
- **Chưa kiểm bằng thực thi** các VD, từng vế MUT, PowerShell giả, EXE đóng gói hoặc các ca W của Owner. Lượt này chỉ đọc. Khi sửa xong các điểm trên, điều kiện phát hành SPEC và prompt lên `origin/dev` ở `PROMPT:9` vẫn cần được đáp ứng trước khi coder bắt đầu.

