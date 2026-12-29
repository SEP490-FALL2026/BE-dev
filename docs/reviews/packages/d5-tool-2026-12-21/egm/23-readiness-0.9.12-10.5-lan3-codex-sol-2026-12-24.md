# Readiness lượt 3 (lượt cuối), SPEC-5A 0.9.12 §10.5 — Codex `gpt-6.2-sol` high — 24/12/2026

Nguyên văn. Các điểm đã xử lý ghi ở lịch sử SPEC.

---

**Chưa đạt.** §10.5 bản 0.9.12 còn hai điểm phải chốt về quyền thu và dọn trạng thái, cùng ba nhóm ca kiểm chưa bảo đảm bắt đúng đột biến. Tôi đối chiếu văn bản trong worktree với Tool tại HEAD detached `4b75612c95b2201561a0e34d215f0e5bd3db3fe3`. [SPEC §10.5](D:/FPT/FALL2026/worktrees/be-docs-coordinator/docs/reviews/packages/d5-tool-2026-12-21/SPEC-5A.md:778) · [Báo cáo lượt 2](D:/FPT/FALL2026/worktrees/be-docs-coordinator/docs/reviews/packages/d5-tool-2026-12-21/egm/22-readiness-0.9.12-10.5-lan2-codex-sol-2026-12-24.md:7)

## Đối chiếu các mục “Còn thiếu” và C1, R1–R4

| Mục trong `egm/22` | Kết quả trên văn bản hiện tại |
|---|---|
| Dòng 17 · Ghi danh, `be-session`, `REVOKED`, binding | **Đã xử lý.** SPEC:792–793 chốt quyết định dưới khóa và ưu tiên `CLOSED` trước lỗi credential. SPEC:807 chốt thông báo theo binding. Luật dọn `REVOKED` ở SPEC:725 vẫn áp dụng. |
| Dòng 19 · Ghi bảo trì và thứ tự dọn | **Một phần.** SPEC:788–789 đã nêu nơi được xóa dấu, cách gỡ lại và cách báo lỗi. Thứ tự tại SPEC:784 vẫn mâu thuẫn với SPEC:789–790. Xem B1. |
| Dòng 25 · Cờ gỡ, receiver, UI và broker | **Đã xử lý về hành vi.** SPEC:804–806 tách `show` khỏi hàng đợi thu và giới hạn hiệu lực của cờ trong phiên app. SPEC:790 chốt hủy theo ID ngay khi đóng. Thứ tự thực hiện còn vướng B1. |
| Dòng 28 · Nhận diện hook và `statusLine` | **Đã xử lý.** SPEC:820–822 chốt BOM, hai dạng argv, runner, so theo đoạn đường dẫn, nhận diện dùng chung và so toàn bộ định nghĩa khi xóa. |
| Dòng 29 · Nguồn lịch sử, trạng thái và log | **Đã xử lý về luật.** SPEC:811–815 chốt tập nguồn gốc, đích log, ngoại lệ Antigravity và tập công cụ sau grant. Ca VD-77(d) còn vướng B4. |
| Dòng 35 · VD-63/73/74, MUT-48/58/59 | **Một phần.** SPEC:767, 795, 836–837 và 848–849 đã sửa kỳ vọng MUT-48, thêm ca chung `B`, GET khác tiến trình, nhả credential và kiểm các điểm vào broker. VD-73(i)/(o) vẫn có thể cho MUT-58 lọt. Xem B3. |
| Dòng 36 · VD-75/76/79, MUT-60/61/64 | **Đã xử lý.** SPEC:809–810, 824, 838–839, 842 và 850–854 xác định các nơi nhận cảnh báo khi exit 0, marker có định nghĩa lệch, ba mốc thử lại và ca chỉ còn mục của bản khác. |
| Dòng 37 · VD-72(b)/77, MUT-62 | **Một phần.** SPEC:830 đã chốt lược đồ, thư mục ngày, loader và bộ thu. SPEC:840, 852 đã bổ sung dữ liệu mặc định và đường chạy. Vé của VD-77(d) vẫn thiếu Antigravity. Xem B4. |
| Dòng 38 · VD-78/80, MUT-63/65/66 và chốt hồ sơ | **Một phần.** SPEC:831–832, 841, 843, 853 và 855–856 đã bổ sung kiểm tiến trình con, lỗi sau POST, vòng Win32, `Esc` và các ca MUT-66. VD-78 còn vướng B5. Cách cô lập Windows Known Folder có thể chốt qua GAP. |
| C1 · Dấu đóng hỏng | **Đã xử lý đường từ chối thu.** SPEC:786–787, 791–793 buộc từ chối cả khi còn `ACTIVE`, trước nâng cấp legacy và trước GET. Đường khôi phục khi binding lệch ID còn vướng B2. |
| R1 · `be-session` | **Đã xử lý về luật.** SPEC:792 bao cả hai lối GET, lỗi đọc credential, khóa bận và legacy chỉ khi cả ba tên tệp đều vắng. Ca kiểm khóa còn vướng B3. |
| R2 · Hủy vé và dọn khi đã đóng | **Một phần.** SPEC:788–790 đã chốt giữ dấu và kiểm ID khi `consume`. Thứ tự và ranh giới khóa còn vướng B1. |
| R3 · `show` khi cờ bật | **Đã xử lý.** SPEC:804–806 tách lệnh `show`, giữ đường thử gỡ lại và mô tả đúng phạm vi của cờ. |
| R4 · `agy-app` và giới hạn grant | **Đã xử lý về luật.** SPEC:811–815 quy định chuyển nguồn trước lọc, giữ giới hạn, phân biệt mã log và lấy `status_providers` sau khi thu hẹp vé. |

## Đối chiếu từng hàng mục 3 của `egm/22`

| Hàng | Kết quả |
|---|---|
| Dòng 44 · VD-73/MUT-58, VD-63/MUT-48 | **Một phần.** SPEC:767, 784 và 836 đã sửa nghĩa “gỡ xong”, tách ngoại lệ ba tệp, chỉ định hook thật, nhả credential và thêm ca bảo trì. Còn B3. |
| Dòng 45 · VD-74/MUT-59 | **Đã xử lý.** SPEC:837, 849 yêu cầu yêu cầu chờ và vé có sẵn, RPC `request`/`consume`/`show`, gọi nội bộ `issue_grant`, đếm khởi động setup và thử lại sau gỡ. |
| Dòng 46 · VD-75/76/79, MUT-60/61/64 | **Đã xử lý.** SPEC:838–839, 842, 850–851, 854 bao đủ cảnh báo exit 0, định nghĩa đã sửa tay, đồng hồ thử lại và `statusLine` không thuộc bản đang thử. |
| Dòng 47 · VD-77/MUT-62 | **Một phần.** SPEC:840, 852 đã cho cấu hình sau lọc qua loader và yêu cầu kết quả riêng cho lịch sử và trạng thái. Ca (d) còn vướng B4. Đường EXE có thể xác định qua GAP. |
| Dòng 48 · VD-78/MUT-63 | **Một phần.** SPEC:841 đặt sẵn câu cũ và kiểm 10 nhịp. Tiền điều kiện `STOPPED` và khóa của câu cũ vẫn chưa đủ để bắt gán thẳng. Xem B5. |
| Dòng 49 · VD-81/MUT-65 | **Đã xử lý.** SPEC:832, 843–844, 855 bắt thứ tự khôi phục trước khi dò vùng, phân biệt hai trạng thái cửa sổ và kiểm phím qua vòng tin nhắn thật. |
| Dòng 50 · MUT-66 và điều kiện đỏ | **Đã xử lý.** SPEC:856 yêu cầu mỗi biến thể có test riêng, xanh trên mã gốc, đỏ trên bản đột biến và có dòng sửa. Prompt:18, 35 tách điều kiện đỏ của test hồi quy và cho phép bộ cài hook thật trên hồ sơ tạm. |

## Chặn bàn giao cho coder

**B1 · Required mới — Thứ tự dọn và hủy broker mâu thuẫn.** SPEC:784 yêu cầu xóa `.blocked` trước credential và checkpoint trong cùng lần giữ khóa. SPEC:789 đảo thứ tự, còn SPEC:790 yêu cầu hủy broker trước khi dọn. Nếu gọi `cancel_enrollment` ngay trong khóa theo cách đọc SPEC:784, đường gỡ giữ `state.lock` rồi chờ `broker.lock`, trong khi `enqueue` giữ `broker.lock` và gọi `_persist` để lấy `state.lock`. Mã R3 hiện gọi hủy sau khi đã rời `state.lock`. (`ai_collector/enrollment.py:258–288`, `ai_collector/desktop_requests.py:129–145,171–183,222–228`)

Thay câu thao tác ở SPEC:784 và câu đầu SPEC:790 bằng:

> “Dưới `state.lock`, ghi `CLOSED` hoặc, nếu ghi lỗi, đổi tên tệp thường hay `.blocked` thành `.closed`. Khi xác nhận đã đóng, nhả `state.lock` rồi gọi `cancel_enrollment(enrollmentId)` trước mọi bước dọn. Khi dọn `B`, lấy lại `state.lock`, kiểm lại ID và thử xóa riêng credential, checkpoint, `.blocked` và tệp thường theo thứ tự đó. Xóa dấu đóng sau cùng và giữ dấu nếu có bước dọn lỗi.”

**B2 · Required mới — Khôi phục dấu hỏng chưa phân biệt binding cũ với binding hiện hành.** SPEC:786 cho lấy ID từ binding, nhưng SPEC:789 đòi kiểm lại đúng ID trước khi xóa dấu mà lúc đó không đọc được. Hai binding khác ID cùng trỏ `B` là trạng thái có thể dựng từ code: dọn `R` giữ `be-binding.json`, còn bước 3 chỉ ghi binding của bản đang ghi danh. `forget_device` hiện chỉ dọn chung khi đối chiếu được ID với state hoặc credential. Cần chốt cả ca chỉ còn dấu hỏng sau khi credential đã được dọn và ca bản cũ vẫn giữ binding. (`ai_collector/enrollment.py:13–20,853–868,902–909,975–1025`, `ai_collector/desktop_uninstall.py:371–406`)

Thay đoạn “Lối ra…” tại SPEC:786 bằng:

> “Khi `.closed` hỏng, _Gỡ_ và bước 2 của ghi danh mới kiểm lại dưới `state.lock` các ID còn đọc được từ tệp thường, `.blocked` và credential. Nếu chúng xác nhận một ID khác với binding đang thao tác, bản đó chỉ được dọn `R` của mình và phải giữ nguyên `B`. Nếu các ID đọc được mâu thuẫn, giữ nguyên `B` và báo `state_write_failed`. Nếu không còn ID nào đọc được, dùng ID từ binding hợp lệ của bản đang thao tác trỏ đúng `B` làm ID khôi phục, rồi tiếp tục dọn hoặc ghi danh mới theo thứ tự quy định.”

**B3 · Required mới — VD-73(i)/(o) có thể xanh khi hai đột biến MUT-58 vẫn tồn tại.** Với (i), đọc một `.closed` có sẵn ngoài khóa vẫn trả từ chối và không GET. Với (o), broker đã hủy vé thì `consume` từ chối vì vé vắng, kể cả khi bỏ so ID. Đây là hai đường từ chối độc lập trong code. (SPEC:836, 848 · `ai_collector/be_uploader.py:126–165`, `ai_collector/desktop_requests.py:249–267`)

Thay tiền điều kiện và hậu điều kiện riêng của (i), (o) tại SPEC:836 bằng:

> “(i) Với cả trạng thái `ACTIVE` và credential legacy khi chưa có tệp trạng thái, chặn `be-session` ngay trước khi lấy `state.lock`, tạo `.closed` dưới khóa từ tiến trình khác, rồi cho lệnh chạy tiếp. Cả hai ca phải trả `enrollment_closed` và không GET. (o) Tách hai phép kiểm: broker của thao tác gỡ phải hủy vé cũ dù dọn lỗi. Ở broker kiểm `consume`, giữ một vé cũ hợp lệ, đúng root, chưa hết hạn và còn trong kho vé sau khi ID mới có hiệu lực. `consume` vé đó phải từ chối, còn vé cùng điều kiện mang ID mới phải qua.”

**B4 · Required mới — VD-77(d) kế thừa vé chỉ có Codex và Claude.** SPEC:840 thêm ca Antigravity nhưng chưa cấp quyền Antigravity cho ca này. Bộ lọc loại nguồn theo công cụ trong vé trước khi có thể quan sát lịch sử `agy-cli`. Ca đủ điều kiện vì thế không thể đạt kỳ vọng nếu giữ vé chung của hàng. (`ai_collector/collection_policy.py:1210–1239`, `ai_collector/desktop_worker.py:402–419`)

Thay riêng VD-77(d) tại SPEC:840 bằng:

> “(d) Dựng hai ca riêng có Antigravity trong vé và grant, kho `agy-cli` trên hồ sơ tạm có dữ liệu và cấu hình gốc chỉ khai một nguồn `agy-app`. Nguồn đủ điều kiện phải đọc lịch sử từ `agy-cli` với đúng `days` và `max_files`. Nguồn thiếu `experimental` phải bị loại và lượt đó không đọc lịch sử Antigravity. Cả hai ca vẫn kiểm trạng thái Antigravity.”

**B5 · Required mới — VD-78 chưa cố định nhánh `STOPPED` và khóa câu trạng thái.** SPEC:841 ghi “credential đã bị loại”. Nếu fixture xóa credential, code đi bước 2 trước khi đến nhánh báo đã ghi danh. Nếu vẫn giữ credential nhưng khóa câu trước trùng cặp lúc thao tác mới kết thúc, một chỗ gán thẳng có thể giữ câu qua 10 nhịp rồi xóa đúng lúc cặp đổi, nên MUT-63 vẫn xanh. (SPEC:819, 841, 853 · `ai_collector/enrollment.py:685–704,730–740,776–800`, `ai_collector/desktop.py:473–489`)

Thay tiền điều kiện ca `STOPPED` và câu kiểm khóa tại SPEC:841 bằng:

> “Ca `STOPPED` giữ credential hợp lệ, cùng ID với state và binding, đã xác nhận loại (`kindConfirmed=true`). GET lúc bấm _Ghi danh_ vẫn trả `STOPPED`, không có POST, rồi nhịp sau trả `ACTIVE`. Ngay trước thao tác của mỗi ca MUT-63, đặt câu cũ qua hàm đặt câu với khóa khác cặp tại lúc thao tác kết thúc. Kiểm câu mới còn nguyên qua 10 nhịp giữ cặp và mất đúng ở nhịp cặp đổi.”

## Coder có thể giải quyết qua GAP

- **VD-73(k)/(p), cách dựng fixture.** Dùng tiến trình test gọi `verify_now` cho GET đang bay. CLI `be-session` lấy `.Refresh`, cùng khóa mà thao tác gỡ cần. Với (p), dựng hai thư mục cài chung `B` và đi qua nhánh ghi bảo trì, chẳng hạn nhánh bộ gỡ với binding lệch ID. (`SPEC:836`, `ai_collector/__main__.py:52–56,308–315`, `ai_collector/enrollment.py:80–103`, `ai_collector/collection_policy.py:784–831`, `ai_collector/desktop_uninstall.py:383–392,425–432`)
- **VD-77, đường chạy và điểm quan sát.** Dùng `python -m ai_collector scheduled-run` cho đường trực tiếp và `scheduled-run` của EXE cho đường broker/worker. Gắn điểm quan sát riêng ở vòng kiểm trạng thái và vòng đọc lịch sử. (`SPEC:840`, `ai_collector/__main__.py:330–345`, `ai_collector/desktop_cli.py:39–42,165–169`, `ai_collector/report.py:805–811,823–837`)
- **Khoản 12, cách ly Windows Known Folder.** Coder có thể chọn cơ chế cách ly trong harness rồi kiểm đường dẫn thực tế ở tiến trình con. Chỉ đổi biến môi trường chưa đủ bằng chứng vì code gọi `SHGetKnownFolderPath` trực tiếp. (`SPEC:831`, `ai_collector/context.py:25–46,71–97`, `tests/__init__.py:117–124`)

Điều kiện giao đã biết từ lượt 1 vẫn hiện diện: Prompt:9 đòi `origin/dev` chứa 0.9.12, trong khi ref `origin/dev` cục bộ còn ghi 0.9.11. Trạng thái remote chưa được xác minh. Nếu giao bằng revision khác, câu thay thế ở Prompt:9 là “Chỉ bắt đầu khi điều phối cung cấp SHA tài liệu chứa `SPEC-5A.md` 0.9.12 và `PROMPT-5A-T-FIX-R4.md` tương ứng.”

Tôi chỉ kiểm tĩnh. Chưa chạy unittest, mutation, vòng Win32 hoặc EXE. Không sửa tệp, commit hay push.

**Phán quyết lượt 3: Chưa đạt.**
