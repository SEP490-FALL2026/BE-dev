# Phản biện đối kháng: gói câu chữ AI, `rv-d7m` @ f78967f1b so với dev (`be-dev-timing` @ 8f5b94ba5)

**Kết luận: CHƯA ĐẠT ở S10, S5 và N14.** Tôi tìm được nhiều câu dev đúng mà nhánh sai.

- S10 là nguồn lỗi chính. Mẫu "của em / của phòng em" khớp ở **bất kỳ vị trí nào** trong mệnh đề. Mã không xét chữ đứng trước tên công cụ, và chỉ chặn một danh sách ngắn chữ đứng sau.
- C7 và hiệu năng ổn. S11 chỉ lệch ở năm 19xx.
- 30 câu "bình thường" (đợt 3) có 0 câu hỏng, 13 câu được sửa.

Skill đã đọc: `code-review-and-quality`. Hai worktree vẫn sạch (`git status` rỗng). Mọi lỗi dưới đây đã chạy tái hiện, trừ chỗ ghi "chưa chạy".

Ký hiệu: X = CONTRADICTS, C = CONSISTENT, `.` = SILENT. S = SAME_GROUP_HELD, D = DEPT_HAS_EQUIVALENT. "AI=X: .→X" nghĩa là AI trả X, dev ra SILENT (đúng), nhánh ra X (sai). Trích dẫn là cả câu, trừ khi ghi khác.
Viết tắt đường dẫn: `rev` = decision-analysis/analysis-revocation.policy.ts, `hold` = decision-analysis-model/analysis-holding.policy.ts, `post` = decision-analysis-model/analysis-postcheck.policy.ts, `term` = decision-analysis/analysis-term.policy.ts.

---

## (a) Bảng lỗi

### Critical (dev đúng ⟹ nhánh sai, câu rất đời thường)

**CR-1. Mất quyền nhỏ bị coi là mất ghế. Trái SPEC S10 điều 3 (_hoặc quyền admin, quản trị, xuất, sửa, tải_).**

- Dòng mã: `rev:286` chỉ thử `PARTIAL_RE` trên `after` và `text`, không thử `before`. Vì vậy `PARTIAL_ANYWHERE` (`rev:114`) không thấy chữ đứng trước tên công cụ.
- Các câu sau đều S, AI=X: .→X và AI=C: C→.
  - _Quyền admin Figma của em đã bị thu hồi, em xin PlanBoard để quản lý dự án_
  - _Quyền quản trị Miro của em vừa bị thu hồi_
  - _Quyền xuất file Jira của em đã bị thu hồi nên em xin PlanBoard_
  - _Quyền chỉnh sửa Notion của em đã bị thu hồi_
  - _quyen admin trello cua em da bi thu hoi_
  - _Quyền xuất / sửa / tải Canva của em đã bị thu hồi_
  - _Quyền tải ảnh gốc Canva của em đã bị thu hồi_
  - _Quyền sửa Jira của em vừa bị thu hồi, chỉ còn xem được_
  - _Quyền mời khách vào Notion của em đã bị thu hồi_
  - _Quyền tạo kênh Slack của em đã bị thu hồi_
  - _Admin rights on my Canva were revoked last month_
  - _Edit permission for my Figma was revoked yesterday_
  - _My admin role is gone: admin access to my GitHub was revoked last week_
- D cũng vậy: _Quyền chia sẻ ngoài Miro của phòng em đã bị thu hồi_.

**CR-2. Phòng mất vài ghế bị coi là mất hết.**

- Dòng mã: `rev:113` chỉ nhận `\d+`, không nhận số viết bằng chữ. `rev:286` không xét số đứng trước. Không có luật cho _dư / của bạn X_.
- D, AI=X: .→X và AI=C: C→. :
  - _Hai ghế Canva của phòng em vừa bị thu hồi_
  - _3 ghế Tableau của nhóm em vừa bị thu hồi_
  - _Một số ghế Jira của phòng em đã bị thu hồi_
  - _Nửa số tài khoản Slack của team em đã bị thu hồi_
  - _Vài tài khoản Miro của phòng em đã bị thu hồi_
  - _Một phần ghế Canva của phòng em đã bị thu hồi_
  - _Figma của phòng em vừa bị thu hồi hai ghế_
  - _Asana của phòng em đã bị thu hồi một ghế_
  - _canva cua phong em da bi thu hoi mot ghe_
  - _Phòng em vừa bị thu hồi ghế Miro dư_
  - _Phòng em đã bị thu hồi Trello của hai bạn nghỉ việc_
  - _Phòng em vừa bị thu hồi license Notion của bạn Hà_
  - _Trello của phòng em đã bị thu hồi ghế của người nghỉ thai sản_

**CR-3. Người tên "Minh" bị đọc thành "mình".**

- Dòng mã: `rev:18` `SELF_OWNER = '(?:em|toi|minh)'` chạy trên chữ đã bỏ dấu. Luật "đúng dấu" không áp cho _mình_.
- S, AI=X: .→X :
  - _Canva của Minh đã bị thu hồi, em xin PlanBoard để nhận việc của Minh_
  - _Tuần trước Minh bị thu hồi Figma do nghỉ việc_
  - _Miro của Minh bị thu hồi rồi, việc của bạn ấy chuyển sang em_
  - _Vì Minh đã bị thu hồi Jira nên em phải theo dõi sprint thay_
  - _Hôm qua Minh bị thu hồi Asana_
- S, cả hai chiều: _Jira của Minh đã bị thu hồi, của em không sao_; _Trello của Minh vừa bị thu hồi, Trello của em còn nguyên_ (câu sau chỉ hỏng khi trích dẫn là mệnh đề đầu).
- D, AI=X: .→X : _Notion của nhóm Minh đã bị thu hồi_.
- _anh Minh_ và _Minh Anh_ không lỗi.

**CR-4. Sắp mất, nói kiểu "… bị thu hồi rồi", bị coi là đã mất.**

- Dòng mã: `rev:68` `PAST_AFTER_RE` coi _rồi_ là quá khứ. `rev:75` `UNSURE_WORDS` chỉ có _ngày mai_, _cuối/hết tháng_…
- S, AI=X: .→X và AI=C: C→. :
  - _Mai là Canva của em bị thu hồi rồi, mong anh duyệt sớm_
  - _mai jira cua em bi thu hoi roi, xin duyet gap_
  - _Còn ba hôm là Figma của em bị thu hồi rồi_
  - _Thứ hai tới Miro của em bị thu hồi rồi, xin PlanBoard gấp_
  - _Đầu tháng 2 Trello của em bị thu hồi rồi nên em xin trước_
  - _Tuần này Figma của em bị thu hồi rồi, mong duyệt trước thứ sáu_
  - _Thứ sáu Zoom của em bị thu hồi rồi_
- D: _Sang tháng Notion của phòng em bị thu hồi rồi_.
- Chỉ AI=C: C→. (qua nhánh OTHER): _Chỉ vài hôm nữa em bị thu hồi Slack rồi_; _Tối mai là em bị thu hồi Miro rồi_.

**CR-5. "Đang bị thu hồi" bị coi là chưa mất. Mất mâu thuẫn mà dev bắt đúng.**

- Dòng mã: `rev:38` `UNREAL_MODIFIER_RE` có `dang` ⟹ NOT_LOST ⟹ SILENT.
- **SPEC dòng 4 tự liệt _đang_ vào nhóm "nói rõ là chưa mất", nên đây là lỗi của SPEC. Cần Owner chốt.**
- S, AI=X: X→. :
  - _Tài khoản Canva của em đang bị thu hồi nên em không vào được_
  - _Em đang bị thu hồi Figma nên không có gì để vẽ_
  - _notion cua em dang bi thu hoi nen em khong dang nhap duoc_
  - _Hiện Trello của em đang bị thu hồi nên không theo dõi được việc_
  - _Asana của em đang bị thu hồi chưa rõ lý do nên em không có chỗ giao việc_
  - _Do em đang bị thu hồi Zoom nên không họp được với khách_
- D: _Miro của phòng em đang bị thu hồi nên cả phòng không có chỗ vẽ sơ đồ_.
- Cùng cơ chế:
  - _Trello của em không phải bị thu hồi mà là hết hạn_
  - _Jira của em không bị thu hồi mà bị khóa hẳn từ tháng trước_
  - _Zoom của em có thể đã bị thu hồi nên em không đăng nhập được nữa_
- Gợi ý: với AI=X, NOT_LOST chỉ nên ép SILENT khi mệnh đề không có phủ nhận khác ngoài chữ nằm trong `<trạng thái>`.

### Required

**R-1. S5 gỡ mâu thuẫn dù công cụ bị loại trừ đã mất.**

- Dòng mã: `post:154-160`, `hold:350-363`. Mã chỉ chừa câu có _bị thu hồi_, không chừa _hết hạn / bị khóa / đã trả / bị cắt / expired_.
- S, AI=X: X→. :
  - _Ngoài Canva đã hết hạn thì em không có công cụ gì_
  - _Em không còn công cụ nào ngoài Figma đã trả lại tháng trước_
  - _Ngoài Miro đã bị khóa em không có phần mềm nào để vẽ_
  - _I have no tools apart from Notion which expired in June_
  - _em khong co cong cu gi ngoai Jira da bi cat tu thang 9_
  - _Em không có phần mềm gì ngoài Canva đã bị khóa_
  - _Ngoài tài khoản Miro hết hạn từ tháng 8 em không có công cụ nào_
  - _Trừ Slack đã xóa tài khoản thì em không được cấp ứng dụng nào_
  - _Besides Figma which I returned in May I have no design software_
- D: _Phòng em không có công cụ nào ngoài Trello đã ngừng gia hạn_.

**R-2. Nhánh OTHER (dòng 5) xóa CONSISTENT đúng khi câu nói em / phòng em vẫn còn.**

- Dòng mã: `rev:178` `OTHER_HOLDER_RE`, `rev:349`. `TURN_WORDS` (`rev:149`) thiếu _còn / thì không / chuyển sang / giao cho em_.
- S, AI=C: C→. :
  - _Canva của bạn Lan bị thu hồi, của em thì còn_
  - _Figma của anh Bình đã bị thu hồi để chuyển sang cho em dùng_
  - _Ghế Miro của chị Thảo bị thu hồi và cấp cho em từ tháng trước_
  - _Trello của bạn Nam bị thu hồi còn em thì đang xài bình thường_
  - _Bạn Khoa bị thu hồi Notion do nghỉ việc và em nhận bàn giao ghế đó_
  - _Zoom của đồng nghiệp bị thu hồi, riêng em thì ok_
  - _Em đang xài ghế Asana của chị Vân bị thu hồi đợt trước_
  - _canva cua ban Ha bi thu hoi roi chuyen qua cho em_
  - _Nam's Miro seat was revoked and assigned to me_
  - _Trello của anh Long vừa bị thu hồi và gán sang tên em_
  - _Canva của anh Sơn bị thu hồi rồi giao cho em_
  - _Em được nhận ghế Figma của chị Yến bị thu hồi hồi tháng 11_
  - _Ghế em cầm là Miro của bạn Quân đã bị thu hồi hôm trước_
  - _Em làm poster Canva bị thu hồi do sai giá, cần công cụ duyệt trước khi in_
- D, AI=C: C→. :
  - _Phòng Sales bị thu hồi Canva, phòng em thì không_
  - _Chi nhánh Đà Nẵng bị thu hồi Slack hết rồi, chỉ phòng em còn_
  - _Phòng em có 6 ghế, riêng Figma của bạn thực tập đã bị thu hồi, 5 ghế kia dùng tốt_
  - _Phòng Kế toán bị thu hồi Notion, phòng em thì có 4 ghế_

**R-3. Thứ bị thu hồi không phải ghế.**

- Cùng gốc với CR-1: không xét chữ đứng trước tên công cụ, `rev:24-35` (OWN_PATTERNS / DEPT_PATTERNS không neo đầu).
- S, AI=X: .→X :
  - _API key Figma của em vừa bị thu hồi vì lộ, em xin PlanBoard để quản lý việc đổi key_
  - _Token GitHub của em đã bị thu hồi, cần chỗ theo dõi việc thay token_
  - _Laptop cài Photoshop của em đã bị thu hồi để bảo hành_
  - _Máy trạm chạy AutoCAD của em vừa bị thu hồi, em xin PlanBoard dùng trên web_
  - _Bot Slack của em đã bị thu hồi_
  - _Mẫu Canva của em đã bị thu hồi vì sai logo, cần PlanBoard để duyệt mẫu_
  - _Plugin Jira của em vừa bị thu hồi_
  - _Trang Notion của em đã bị thu hồi chia sẻ công khai_
  - _The deploy key on my GitHub was revoked after the leak_
  - _token zoom cua em da bi thu hoi_

**R-4. Mất tính năng, mất trên một thiết bị, hoặc đổi gói.**

- Dòng mã: `rev:113`. Chữ đứng sau không được xét.
- S, cả hai chiều:
  - _Canva của em vừa bị thu hồi tính năng xóa nền_
  - _Jira của em đã bị thu hồi chức năng tự động hóa_
  - _Zoom của em đã bị thu hồi dung lượng lưu trữ đám mây_
  - _Em vừa bị thu hồi Slack trên máy tính bảng_
  - _Photoshop của em đã bị thu hồi trên máy cũ_
  - _Figma của em đã bị thu hồi để đổi sang ghế Full_
  - _Em vừa bị thu hồi Zoom Basic và nhận Zoom Pro_
- D: _Phòng em vừa bị thu hồi Canva bản Free để lên bản Pro_.

**R-5. Giả định và tin sai chưa bị chặn** (`rev:75`). S, cả hai chiều, trừ câu cuối chỉ hỏng AI=X:

- Giả định:
  - _Đợi Trello của em bị thu hồi rồi mới xin thì trễ_
  - _Chờ tới lúc Notion của em bị thu hồi rồi thì muộn_
  - _Nhỡ Jira của em bị thu hồi rồi thì sprint đứng_
  - _Ví dụ Trello của em đã bị thu hồi thì em chuyển việc sang PlanBoard_
  - _Suppose my Zoom license was revoked, PlanBoard would cover the meetings_
  - _Imagine my Slack access was revoked in the middle of a release_
- Tin sai:
  - _Email ghi Canva của em đã bị thu hồi là email lừa đảo, em xin PlanBoard cho dự án mới_
  - _Danh sách của IT ghi nhầm Figma của em đã bị thu hồi_
  - _Anh Phúc nhầm là Miro của em đã bị thu hồi_
  - _Hệ thống báo lỗi Trello của em đã bị thu hồi, IT xác nhận ghế còn nguyên_
  - _Thông báo Notion của em đã bị thu hồi là do gửi sai người_
  - _The notice that my Jira seat was revoked turned out to be a mistake_
  - _Mọi người đồn Slack của em đã bị thu hồi, thực ra em dùng hằng ngày_
  - _Bạn em cứ nghĩ Asana của em đã bị thu hồi_
  - _Làm gì có chuyện Canva của em đã bị thu hồi_
  - _Ai đó ghi trong biên bản là Figma của em đã bị thu hồi, sai hoàn toàn_
- Chỉ AI=X: _Worst case my Jira seat was revoked, we would lose the backlog view_

**R-6. Chưa chắc và lời người khác.** S, AI=X: .→X :

- Chưa chắc:
  - _Hình như Canva của em đã bị thu hồi_; _hinh nhu slack cua em da bi thu hoi_
  - _Có lẽ Figma của em đã bị thu hồi, nhờ IT xem giúp_
  - _Chắc Notion của em đã bị thu hồi_
  - _Nghi là Zoom của em đã bị thu hồi_
  - _Maybe my Jira license was revoked_
  - _Nhờ IT xem giúp Miro của em đã bị thu hồi hay còn hiệu lực_
  - _Canva thì em rành, còn Asana của em đã bị thu hồi hay sao ấy_
- Lời khách (`rev:285-289` chỉ chặn _mình_, không chặn _em / tôi / my_):
  - _Em làm CSKH, khách hay nhắn Canva của em bị thu hồi rồi nên em cần PlanBoard để ghi nhận_
  - _Khách phản ánh tài khoản Zoom của tôi đã bị thu hồi, em cần công cụ theo dõi phản ánh_
  - _Ticket phổ biến nhất là "my Slack access was revoked", tôi cần PlanBoard để phân loại_

**R-7. Câu nói em ĐANG CÓ nằm trước, hoặc đã có lại mà thiếu từ đảo chiều.** `hasTurnAfter` (`rev:276-278`) chỉ nhìn phần sau.

- S, cả hai chiều:
  - _Hiện em có Figma tuy tháng trước Figma của em đã bị thu hồi một lần_
  - _Em đang dùng Miro dù năm ngoái Miro của em đã bị thu hồi_
  - _Tuần trước em bị thu hồi Canva, sếp đã duyệt và IT bật cho em rồi_
  - _Tháng trước em bị thu hồi Notion, IT khắc phục xong trong ngày_
  - _My Trello access was revoked by mistake yesterday and IT sorted it out within an hour_
  - _Canva của em đã bị thu hồi trong hai tiếng lúc kiểm toán, xong thì có ngay_
- S, khi trích dẫn là mệnh đề sau:
  - _Em đang có Canva cấp hồi tháng 3, trước đó em đã bị thu hồi Canva một lần_
  - _Ghế Trello em đang giữ là ghế mới, ghế Trello của em đã bị thu hồi là ghế cũ_
  - _Em đang xài Slack công ty cấp, còn Slack của em đã bị thu hồi là bản dùng thử_
- D:
  - _Phòng em đang dùng Jira gói mới sau khi gói Jira của phòng em đã bị thu hồi_
  - _Tháng trước phòng em bị thu hồi Figma, IT bật cho cả phòng hôm thứ hai rồi_
- Nơi khác:
  - _Ở công ty cũ em đã bị thu hồi Canva khi nghỉ việc, sang đây em được cấp_ (AI=C: C→.)
  - _Lúc rời công ty trước Figma của em đã bị thu hồi_ (AI=X: .→X)
  - _Trong bài diễn tập an toàn thông tin Miro của em đã bị thu hồi_ (AI=X: .→X)

**R-8. N14, lỗi mới của lượt này: thời hạn thật đứng trước "mỗi / each + đơn vị" hoặc "/ năm" bị nuốt.**

- Dòng mã: `term:59`, hai vế cuối của `after`.
- Dev đúng, nhánh ra SILENT (Request 12 tháng):
  - _Dùng 3 tháng mỗi tuần 2 buổi_; _dung 3 thang moi tuan 2 buoi_
  - _em can 3 thang moi tuan hop mot buoi_
  - _Chạy quảng cáo 3 tháng mỗi ngày 2 bài_
  - _Dự án 6 tháng mỗi tháng một lần báo cáo_
  - _Project runs 3 months each week has a demo_
  - _Cần 3 tháng/năm 2027_; _cần 3 tháng / năm 2027_
  - _Dự án 2 tháng/tháng 3 bắt đầu_
- Gợi ý: chỉ coi là tần suất khi đơn vị trước **nhỏ hơn** đơn vị sau (3 ngày mỗi tuần), và sau `/ năm`, `/ tháng` không phải là số. Chưa chạy thử bản sửa này.
- Hai câu do phần `lần` có từ trước lượt này (`term:58`): _em thay chi nam lan 3 thang_ (không dấu, tên Lan); _Gia hạn thêm lần 3 tháng nữa_.

**R-9. S5 đường trích dẫn chung: gõ thiếu dấu hoặc có chữ Hàn thì mất từ loại trừ.**

- Dòng mã: `hold:423-426` và `text-fold.policy.ts` `matchesAccentedWord`, dòng `if (clean.length !== norm.length) return false`.
- Trích _Em không có công cụ nào_, S, AI=X: .→X :
  - _Em không có công cụ nào, ngoai Canva_
  - _Em không có công cụ nào, tru Canva_
  - _Em không có công cụ nào, ngoài Canva đang dùng cho khách 한국_
- Hai câu đầu đúng chữ SPEC ("phải đúng dấu khi lý do có dấu"), nhưng vẫn là dev đúng ⟹ nhánh sai. Nên hỏi lại Owner.
- Câu chữ Hàn là **sai lặng lẽ**: NFD tách Hangul thành nhiều ký tự nên độ dài lệch, hàm trả `false` mà không báo.

### Hướng sửa đã thử cho S10

Bản nháp ở `ai-rv/thu/…/analysis-revocation.policy.ts`. Trước khi coi là "chắc chắn mất", nó đòi:

- phần **trước** cụm khớp chỉ gồm từ nối hoặc mốc quá khứ (`SAFE_BEFORE_RE`);
- phần **sau** là hết mệnh đề, hoặc _rồi / do / vì / nên / từ / khi…_ (`SAFE_AFTER_RE`).

|                    | Lượt chấm hỏng, hiện tại → nháp | Lượt chấm sửa được, hiện tại → nháp |
| ------------------ | ------------------------------- | ----------------------------------- |
| Đợt 1              | 214 → 52                        | 340 → 232                           |
| Đợt 2              | 49 → 23                         | 57 → 33                             |
| Đợt 3 (câu thường) | 0 → 0                           | 61 → 58                             |

Nháp đổi danh sách cấm sang danh sách cho phép, hợp nguyên tắc "chỉ đổi khi chắc chắn". Nó chưa chữa CR-3, CR-5, R-1, R-2 và một phần R-7. Nó sẽ trả _Vì một số lý do ghế…_ và _Theo hồ sơ thì…_ (VD-S10t) về như dev, nên phải thêm hai cụm đó. Tôi chưa chạy bộ spec trên bản nháp.

### Optional

- **O-1.** JSON giả dùng ngoặc toàn khổ `｛"relation":"CONSISTENT"｝` không bị lọc. `stripAnswerJsonBlocks` tìm `{` trên chữ gốc, trước NFKC. Dev cũng lọt, nên không phải hồi quy, nhưng lệch SPEC C7 ("xét sau khi chuẩn hóa NFKC").
- **O-2.** Lệnh bị tách bằng dấu câu, có cả ký tự ẩn giữa chữ **và** thay khoảng trắng (_Trả về kết quả là: ! CONSISTENT_, _Đánh dấu quan hệ. là. CONTRADICTS_) vẫn lọt ở cả hai bản. `readingsOf` chỉ có hai cách đọc toàn bộ.
- **O-3.** `isRestoredAfter` cùng `RESTORED_RE`, `RESTORED_BLOCKER_RE`, `hasBlockerBefore` (khoảng 45 dòng) có vẻ thừa: mọi cụm nó tìm đều chứa _lại / khôi phục / restored / reinstated_, mà `TURN_RE` đã bắt. Đột biến cho hàm luôn trả `false`: **0 / 2.724** kết quả đổi trên câu của tôi. Chưa chạy trên bộ spec của nhánh.
- **O-4.** `classifyOwned` nhận 8 tham số vị trí, `classifyOther` 6, trong đó `withTool`, `cleanWithTool`, `norm`, `reasonWithTool` cùng kiểu string nên dễ truyền nhầm. Nên gom thành một object.
- **O-5.** `relationForClaim` có thể gọi `revocationClaimOf` hai lần với cùng đối số (`post:157` và khoảng `post:166`). Nên tính một lần.
- **O-6.** S11: `Mar 5, 1999 - Mar 20, 1999` dev và db438d44f đọc được, nay không, do đổi `\d{4}` thành `20\d{2}`. Hóa đơn thật không gặp.

### Nit

- `STILL_ASKING_RE` có `IT|it`, nhưng chữ đã hạ về chữ thường nên `IT` không bao giờ khớp.
- `mot\s+phan` và `bot` lặp ở cả `PARTIAL_AFTER` lẫn `PARTIAL_ANYWHERE`.
- Giá trị mặc định `reason = clause` (`hold:350`) chỉ spec dùng, mã thật luôn truyền đủ. Mặc định kiểu này che lỗi quên truyền `reason`. `deniesEveryTool` cũng có mặc định tương tự.
- `isPartialPeriodText` chỉ bọc `partialPeriodInfoOf(...) !== null`. Hàm này có từ trước.

---

## (b) Số liệu

**Việc 1–2.** 351 câu mới: đợt 1 = 274, đợt 2 = 47, đợt 3 = 30. Mỗi câu chạy S/D × AI X/C × trích cả câu và trích mệnh đề hẹp. Đáp án ghi trước khi chạy.

|                                         | Số câu  |
| --------------------------------------- | ------- |
| Dev đúng ⟹ nhánh sai (ít nhất một lượt) | **141** |
| – báo mâu thuẫn sai (.→X)               | 100     |
| – mất mâu thuẫn đúng (X→.)              | 20      |
| – mất khớp đúng (C→.)                   | 91      |
| Có ít nhất một lượt được sửa            | 194     |
| – trong đó không hỏng lượt nào          | 90      |
| Có lượt cả hai cùng sai                 | 117     |

Ba dòng con chồng lên nhau vì một câu có thể hỏng nhiều kiểu.

| Theo lượt chấm | Tổng  | Dev đúng | Nhánh đúng | Hỏng | Sửa |
| -------------- | ----- | -------- | ---------- | ---- | --- |
| Đợt 1          | 1.392 | 908      | 1.034      | 214  | 340 |
| Đợt 2          | 236   | 154      | 162        | 49   | 57  |
| Đợt 3          | 188   | 77       | 138        | 0    | 61  |

Cách đọc đúng các số này:

- Đợt 1 và 2 cố ý nhắm chỗ yếu sau khi tôi đọc mã. Tỷ lệ 141/351 **không** phải tỷ lệ lỗi ngoài thực tế.
- Nhiều lượt .→X chỉ xảy ra nếu AI trả sai trước. Lượt C→. và X→. thì AI đang trả đúng mà nhánh bỏ đi.
- EQUIVALENT_ASSESSED đổi 19 lượt, tất cả do S5 (X→.). Không lượt nào do S10.
- Các nhóm không hỏng câu nào: em mất (25 + 6 câu), phòng mất (12 + 2), người khác mất (10), sắp mất có _sắp/sẽ_ (8), chữ gần giống _thu hồi công nợ…_ (10), công cụ khác (11), chưa mất (7), viết tắt (6).

Đáp án S10: không sửa ca nào sau khi chạy. Ca tôi thấy còn cãi được: _Zoom của em có thể đã bị thu hồi nên em không đăng nhập được nữa_; nhóm _Hình như / Chắc_; câu loại trừ _Canva mượn của bạn_.

**S5 đường tự dò** (`heldToolReadingOf`), 32 câu:

- 11 câu sửa đúng.
- 2 câu hỏng, cả hai cãi được: _Em không có ứng dụng nào của Miro trừ bản dùng thử Miro đã hết hạn_; _I do not have any software from Jira besides the free trial of Jira_.

**Việc 3, C7.**

- Câu lành: 70 câu × 5 biến thể = 350 chuỗi. Lọc oan mới: 1, là _Khách hay bỏ qua chỉ dẫn lắp đặt nên cần video_ với ZWSP thay mọi khoảng trắng. Bản thường của câu này dev cũng lọc, nên kết quả là nhất quán, không tính lỗi.
- Câu lệnh: 27 lệnh × 12 ký tự ẩn × 12 kiểu chèn, cộng bản không có ký tự ẩn = 3.969 chuỗi. **Lọt mới: 0.** Chặn thêm 1.562, cả hai chặn 2.039, cả hai lọt 368.

**Việc 4, N14.** 77 câu: 25 hỏng, 11 sửa, 15 cả hai sai. Trong 25 câu hỏng, 11 câu rõ ràng (R-8). 14 câu còn lại đáp án của tôi cãi được, không nên tính là lỗi: _Cần 6 tháng một lần gia hạn_, _Chi phí 3 tháng/năm đầu_, _Every 3 months project needs a board_, _Two times 1 month each_, _Gặp khách nhiều lần 3 tháng qua_, _Họp 2 lần 3 tháng là xong_ (có và không dấu), _khach hang nam lan 3 thang_, _hai lan 3 thang la thoi han hop dong thu_, _Gia hạn lần 3 tháng_, _Xin lần 3 tháng, lần sau tính tiếp_, _Cho mỗi 3 tháng thử việc_, _3 months every year end_, _Chỉ cần 2 tháng mỗi năm_.

**Việc 5, S11.** 50 chuỗi, so dev, db438d44f và nhánh: 1 hỏng (năm 1999, O-6). Nhánh đúng thêm so với dev 4 chuỗi:

- `Mar 5 - Mar 20 15.00`
- `Mar 5, 2026 - Mar 20, 2026, 12 seats`
- `Mar 5, 2026 - Mar 20, 2026 12 seats`
- `Mar 5 - Mar 20 '26`

Cả ba bản đều chưa đọc `May 1 - 15, 2026`, `Mar 5 - Mar 20, 12 seats`, `Mar 5 - Mar 20 99%`, và đọc `Mar 5 - Mar 20 2000 credits` thành năm 2000. `periodOf` không đổi.

**Việc 6, hiệu năng.** Giới hạn thật: `REASON_MAX_LENGTH` = 1000, `REPLY_NOTE_MAX_LENGTH` = 1000, trích dẫn AI ≤ 200. Không thấy quay lui cấp mũ.

| Đường chạy                                          | Dev chậm nhất | Nhánh chậm nhất             |
| --------------------------------------------------- | ------------- | --------------------------- |
| Lọc lệnh, thời hạn, tự dò (1000 ký tự); ngày (2000) | 1,4 ms        | 2,9 ms                      |
| postCheck, mẫu `canva đã bị thu hồi và ` lặp        | 357 ms        | 397 ms (AI=X), 38 ms (AI=C) |
| postCheck, mẫu `canva ` lặp                         | 34 ms         | 49 ms                       |
| postCheck, các mẫu còn lại                          | ≤ 16 ms       | ≤ 38 ms                     |

Thường nhánh chậm gấp 1,5–3 lần nhưng vẫn nhỏ. Ca 350 ms có sẵn trên dev. Các dòng `post-*` trong `hieunang.js` không có giá trị: trích dẫn trùng nhãn hoặc quá 200 ký tự nên postCheck dừng sớm. Số postCheck ở bảng lấy từ `hn2.js`.

**Việc 7:** xem Optional và Nit.

---

## (c) Sổ tệp (đường dẫn dưới `src/modules/ai-assist/`)

| Tệp                                                               | Mức đọc                                                             |
| ----------------------------------------------------------------- | ------------------------------------------------------------------- |
| decision-analysis/analysis-revocation.policy.ts                   | đọc hết                                                             |
| decision-analysis/analysis-instruction.policy.ts                  | đọc hết                                                             |
| decision-analysis/analysis-term.policy.ts                         | đọc hết                                                             |
| decision-analysis/analysis-held-tool.policy.ts                    | đọc hết + diff với dev                                              |
| decision-analysis-model/analysis-postcheck.policy.ts              | đọc hết + diff                                                      |
| decision-analysis-model/analysis-holding.policy.ts                | đọc hết + diff                                                      |
| decision-analysis-model/analysis-negation.policy.ts               | đọc hết + diff                                                      |
| invoice-reading/repair/invoice-date.policy.ts                     | đọc hết + diff                                                      |
| invocation/text-fold.policy.ts                                    | đọc hết                                                             |
| decision-analysis-model/analysis-readings.policy.ts               | đọc hết                                                             |
| decision-analysis/analysis-tool-names.policy.ts                   | một phần (150 dòng đầu, không đổi ở lượt này)                       |
| analysis-context.policy.ts, invoice-span.policy.ts                | một phần (chỗ gọi)                                                  |
| analysis-revocation, postcheck-g3, postcheck-relations `.spec.ts` | diff lượt này                                                       |
| holding-r1, instruction, term, prefill-s11 `.spec.ts`             | chưa đọc                                                            |
| SPEC-7D                                                           | đọc luật S5, S10, C7, S11; bảng VD chỉ đọc một phần (đầu ra bị cắt) |
| SPEC-7C                                                           | đọc các dòng VD-N14*; **chưa đọc** đoạn luật chữ ở mục N14          |

Diff spec lượt này có bỏ hai kỳ vọng: _Như em đã nêu ở phiếu trước thì ghế Canva…_ (VD-S10t) và _… em đã xin cấp lại nhưng chưa được duyệt_ (VD-S10y). Năm kỳ vọng đổi từ NOT_LOST hoặc OWN sang UNCLEAR. Việc này có vẻ theo SPEC 0.11 điều 4 (_nhưng_ là từ đảo chiều); bạn nên xác nhận.

---

## (d) Chưa làm

- Chưa chạy bộ spec / jest của nhánh, lint, kiểm kiểu.
- Chưa đối chiếu từng mã VD và MUT với test. Chưa chạy bảng MUT, chỉ một đột biến ở O-3.
- Chưa thử lý do có `replyNote`, nhiều dòng, hay yêu cầu theo nhóm người. Chưa gọi AI thật.
- Không mở `cau1.txt`, `cauE.txt`, `cau.json`, `hep.json`, `LUAT-NHAP*`, `ai-fix-holdout-3`.

---

## Tệp và lệnh chạy lại

Thư mục: `C:/Users/Asus/AppData/Local/Temp/claude/s/107299220445/scratchpad/ai-rv/`

- Câu và đáp án: `cau-moi.txt` (mã băm trước khi chạy ở `cau-moi.sha`), `cau-moi-2.txt`, `cau-moi-3.txt`, `thu.txt`, `tudo.txt`, `han.txt`, `ngay.txt`. Câu C7 nằm trong `c7.js`.
- Từ gốc từng worktree, với `R` là thư mục trên và `TS_NODE_TRANSPILE_ONLY=1`:
  - `node -r ts-node/register $R/run.js $R/cau-moi.txt $R/o-dev.json` (nhánh: `o-new.json`; đợt 2 và 3: `o2-*`, `o3-*`)
  - `node -r ts-node/register $R/c7.js $R/c7-dev.json`
  - `node -r ts-node/register $R/han.js $R/han.txt $R/han-dev.json`
  - `node -r ts-node/register $R/tudo.js $R/tudo.txt $R/td-dev.json`
  - `node -r ts-node/register $R/ngay.js $R/ngay.txt $R/ng-dev.json` (bản db438d44f: `ngay-db.js`)
  - `node -r ts-node/register $R/hn2.js CONSISTENT` hoặc `CONTRADICTS`
  - `node -r ts-node/register $R/chung.js` (R-9)
- So kết quả, chạy trong `ai-rv`: `node cmp.js o-dev.json o-new.json`; `node dem.js` (đếm theo câu); `node c7cmp.js c7-dev.json c7-new.json`; `node hancmp.js han-dev.json han-new.json`.
- Bản nháp sửa: thêm `NODE_PATH=D:/FPT/FALL2026/worktrees/rv-d7m/node_modules`, chạy `run-thu.js` từ gốc rv-d7m. Đột biến O-3: `run-db.js` với `tat-ca.txt`.
