# Codex (gpt-6.2-sol, high, chỉ đọc) — readiness lượt 6 hẹp (`D22-29`), SPEC khẩn cấp 0.8.1 — 22/12/2026 — NGUYÊN VĂN

# EGM Implementation Readiness · Lượt 6 · SPEC 0.8.1

Đã áp dụng `egm-review` và `verification-before-completion`. Tôi so [SPEC.md](<C:/Users/Asus/AppData/Local/Temp/claude/s/705335705991/scratchpad/be-docs/docs/reviews/packages/emergency-seat-2026-12-21/SPEC.md>) với blob tại `984bc9758` và đối chiếu mã qua hai ref cục bộ được giao. Các ref hiện trỏ tới `271531186` và `d4a4ed5eb`, khác SHA ghi ở `SPEC.md:8`. Dẫn chứng BE dưới đây thuộc hai ref hiện tại, với mã đổi gói tại chỗ lấy từ `origin/feat/d4-doi-goi`.

## Đối chiếu các điểm phải sửa của egm/10

| Điểm ở egm/10 | Trạng thái | Bằng chứng |
|---|---|---|
| L4 và thứ tự khóa nhiều kỳ | **MỘT PHẦN** | Đã trở lại `ORDER BY id` và yêu cầu khóa trước kỳ đích. Vòng thu hồi vẫn lấy kỳ mới sau khóa cấp thấp hơn. Cấp quyền và thu hồi còn lấy khóa người muộn, tạo vòng chờ với bàn giao. `SPEC.md:137–150` |
| Biên `e` và `s` | **MỘT PHẦN** | Đã sửa ca PATCH có `closed_on > end_date`. Ghi kỳ kế sau khi đã mở khoảng vẫn cho kết quả khác ở cùng fixture. `SPEC.md:169–176,233–238` |
| VD-34(g)(h)(i)(k), MUT-44 | **ĐÃ** | Bốn biến thể đã tách. Ba nhánh mutant có ba oracle riêng. `SPEC.md:369,437` |
| VD-34d, MUT-43 | **MỘT PHẦN** | Có barrier, hai chiều UUID và oracle mua một seat. Chưa ghim điều kiện để cấp thật sự carry và điểm dừng buộc hai bên giữ hai kỳ khác nhau khi chạy mutant. `SPEC.md:153,372,436` |
| §5.3, ngày hết dự kiến và quyền chờ | **MỘT PHẦN** | Đã thêm điều kiện sau `seatsToCarry` và `carriedPast`, cùng các biên 07/01, 08/01. Còn câu mâu thuẫn về ngày cắt `N`, thứ tự khi thiếu seat do khoảng khẩn cấp và fixture quyền chờ. `SPEC.md:253–256,378` |
| Fixture VD-14 và VD-15/15c/15d | **ĐÃ** | Đã ghim điểm điều chỉnh, ngày gia hạn, ngày bắt đầu và luồng outcome legacy có khoảng dựng sẵn. `SPEC.md:311,336,338–341` |
| Năm cờ và VD-21(a) | **MỘT PHẦN** | Hai fixture vai đã tách. VD-39 vẫn thiếu workspace đối chứng để chứng minh lọc trước phân trang. `SPEC.md:349,379` |
| §8, seed và rerun | **MỘT PHẦN** | Đã ghim điều kiện `present`, thứ tự seed, `NV-ITOH` và số tổng `16 : 0`. Ngày 31/12/Y đã ghi trong fixture, nhưng gate chưa yêu cầu assert riêng cho R58 và R59. `SPEC.md:299–305` |

## Lịch khóa §3.2

Dùng `P` cho PATCH writer, `C` cho cấp quyền K2, `V` cho vòng mở thu hồi, `R` cho ghi kỳ kế, `H` cho bàn giao, `W` cho đổi workspace và `D` cho hoàn tất đổi gói tại chỗ. `S` là kỳ nguồn, `S'` là kỳ đích. Lịch dưới đây áp dụng khi hai giao dịch cùng chạm tài nguyên nêu trong ô.

| Cặp | Lịch và kết quả |
|---|---|
| P–C | Cả hai lấy `min(S.id,S'.id)` rồi `max(...)`. Bên chậm chờ ở tầng 6 trước khi giữ dòng. Carry trực tiếp chạm kỳ đích qua FK. Nhánh mua gọi lại `lockSeatTarget(S')` sau tầng 8, với khóa kỳ đã giữ nếu L4 được đặt đúng chỗ. |
| P–V | P khóa cả tập theo UUID. V lấy kỳ UUID nhỏ, dòng, plan, quyền và tác vụ, rồi mới lấy kỳ UUID lớn. Cùng thứ tự UUID loại vòng chờ giữa hai khóa kỳ trong cặp này. |
| P–R | P giữ workspace rồi chờ kỳ nguồn. R giữ kỳ nguồn, chèn kỳ/dòng/khoảng với FK `KEY SHARE` tương thích khóa workspace `FOR NO KEY UPDATE`. P đọc lại chuỗi và thử lại nếu có kỳ mới. |
| P–H, P–W | H hoặc W lấy workspace trước kỳ. P lấy khóa người giữ trước workspace. Hai bên xếp hàng tại người giữ hoặc workspace chung. Nếu H đổi version workspace trước, PATCH có thể nhận lỗi stale hiện có. |
| P–D | D giữ một kỳ, hai dòng rồi plan và quyền. Bên đến sau chờ kỳ chung. D đọc lại `renewedById` dưới khóa. |
| C–V | C khóa tập kỳ theo UUID trước dòng. V đi theo UUID qua từng lượt. Hai bên xếp hàng tại kỳ chung đầu tiên nếu tập và thứ tự đã được chốt đúng. |
| C–R | R giữ người `KEY SHARE` rồi kỳ nguồn. Nếu R ghi kỳ đích trước, C phải rollback khi đọc lại thấy tập kỳ đổi. Nếu C vào trước, R chờ kỳ nguồn rồi đọc lại tập quyền. |
| C–H | **Có vòng chờ.** H giữ `employees(A)` rồi chờ kỳ mà C đang giữ. C có thể chờ A khi khóa người phụ trách tài khoản `SERVICE`, chèn tác vụ cấp hoặc ghi người mua seat. |
| C–W, C–D | W lấy workspace rồi kỳ. D lấy kỳ chung rồi hai dòng. C lấy cả tập kỳ trước. Điểm chờ là kỳ chung, trước khi hai bên tranh dòng hoặc plan. |
| V–R | Nếu người bị thu hồi thuộc tập L2, R và V xếp hàng từ tầng người. Nếu không, R chỉ giữ kỳ nguồn đã chọn, còn V tiến theo UUID. R đọc trạng thái tác vụ trước khi quyết định carry. |
| V–H | **Có vòng chờ.** V giữ kỳ rồi chèn tác vụ có `defaultResponsibleEmployeeId = A`. H giữ A `FOR UPDATE` rồi chờ kỳ đó. |
| V–W, V–D | W và D chờ kỳ chung trước khi lấy dòng. V có thể quay từ quyền/tác vụ của kỳ đầu về tầng 6 của kỳ thứ hai. Trong hai cặp này, W và D chỉ lấy một kỳ hiện hữu và không cần kỳ trước đó của V. |
| R–H | Nếu R vào trước, `KEY SHARE(A)` giữ H ở tầng người. Nếu H vào trước, R đọc lại người phụ trách sau khi lấy kỳ, rồi rollback và khóa lại nếu tập đổi. |
| R–W, R–D | W lấy workspace trước kỳ, còn FK workspace của R tương thích với khóa đó. D và R xếp hàng ở kỳ chung. R ghi trước thì D kiểm lại và trả `NEXT_PERIOD_RECORDED`. |
| H–W, H–D, W–D | H và W xếp hàng ở workspace chung trước kỳ. Với D, H hoặc W chờ kỳ chung. D đã lấy hai dòng dưới cùng kỳ trước plan và quyền. |

Căn cứ cho thứ tự trên nằm ở `seat-target.service.ts:117–174`, `subscription-line.repo.ts:228–241`, `subscription-period.service.ts:256–288`, `subscription-change.service.ts:245–272`, `responsibility-handover.service.ts:82–87` và `in-place-switch-completion.service.ts:98–159`.

### Điểm phải sửa về khóa

**Critical · §3.2 L4 — Cấp quyền và thu hồi còn quay về tầng người khi đang giữ kỳ.** Chọn A là IT Admin còn làm việc, đang phụ trách `S` và có hồ sơ đủ điều kiện bàn giao. Cho H dừng sau `FOR UPDATE(A)`. Cho C hoặc V lấy `S`, rồi chạy H tới lúc chờ `S`. C chờ `FOR SHARE(A)` nếu A là người phụ trách tài khoản `SERVICE`, hoặc chờ FK khi chèn tác vụ hay ghi giao dịch mua với A. V chờ FK khi A là người phụ trách mặc định của tác vụ thu hồi. L4 khóa kỳ theo UUID vẫn để nguyên cả hai vòng chờ. `it-handover.service.ts:58–82`, `it-handover.policy.ts:32–42`, `provisioning-holder.service.ts:165–219`, `provisioning-grant-writer.service.ts:67–89`, `seat-ledger.service.ts:106–130`, `provisioning-revocation-open.service.ts:59–79`, `20261020220000_licensing_provisioning_tasks/migration.sql:69–70`, `20261203000100_w3_subscription_lines_seat_ledger/migration.sql:197,206`.

> **Câu sửa:** “Trước tầng 6, luồng cấp K2 và vòng mở thu hồi phải xác định và khóa theo UUID mọi hàng `employees` sẽ khóa hoặc tham chiếu qua FK, gồm người giữ tài khoản `SERVICE`, người phụ trách mặc định của tác vụ và người ghi mua seat khi có. Kiểm lại dưới khóa những giá trị sẽ ghi. Nếu cần thêm người ngoài tập đã khóa, rollback và thử lại cả giao dịch. Thêm lịch hai connection với bàn giao A, kiểm cả hai thứ tự và dữ liệu đã commit.”

**Required · §3.2 L4 — Điểm lấy cả tập và lần quay lại tầng 6 cần ghi theo giao dịch thực.** `createFromRequest` được gọi sau `lockGrantTarget` và `reserveSeat`. Đặt bước L4 ngay trước `AssignmentService` vẫn quá muộn. Vòng thu hồi hiện giữ khóa quyền/tác vụ của kỳ thứ nhất rồi mới gọi `lockSeatTarget` cho kỳ thứ hai. Còn nhánh mua bù và hoàn tất đổi tại chỗ gọi lại tầng 6 trên kỳ đã khóa. `SPEC.md:137–150`, `provisioning-grant-writer.service.ts:57–77,98–107,153`, `assignment.service.ts:436–454`, `offboarding-revocation.service.ts:87–92`, `assignment-end.service.ts:35–41`, `in-place-switch-completion.service.ts:107–145`.

> **Câu sửa:** “Trong `ProvisioningGrantWriter`, khóa tập kỳ ngay sau khi xác định `subscriptionId` và trước `lockGrantTarget`, áp dụng cho từng giao dịch cấp cá nhân hoặc từng dòng nhóm. Với vòng mở thu hồi nhiều quyền, khóa cả tập kỳ của các quyền đã chọn theo UUID trước lượt đầu và đọc lại tập dưới khóa. Các lần `lockSeatTarget` sau đó chỉ được lấy lại khóa kỳ đã giữ. Tập kỳ thay đổi thì rollback và thử lại cả giao dịch.”

## Biên mở khoảng và §5.3

**Critical · §3.3 và §5.1 — Mở trước và mở sau khi ghi kỳ kế cho hai kết quả ở VD-34(k).** Kỳ nguồn hết 20/12, kỳ kế bắt đầu 01/01, và `closeLines(RENEWED)` ghi 31/12. PATCH sau khi ghi kỳ kế dừng ở 21/12 theo `e < s`. PATCH ngày 10/12 trước khi ghi kỳ kế tạo khoảng mở. §5.1 sau đó cắt ở 01/01 và chèn khoảng đích. Kết quả thứ hai giữ seat nguồn thêm 11 ngày và tự giữ một seat ở kỳ đích. `SPEC.md:46,169–176,229–238,369`, `subscription-period.service.ts:269–272`, `subscription-line.policy.ts:28–35`.

> **Câu sửa:** “Khi ghi kỳ kế, tính `e` theo §3.3 từ `end_date` của kỳ nguồn và `closed_on` thực ghi sau `closeLines`. Nếu `e < s`, kết thúc khoảng nguồn tại `e` với `LINE_CLOSED` theo quy tắc giữ lý do cũ, gửi thông báo và bỏ khoảng đó khỏi kiểm sức chứa và bước chèn ở kỳ đích. VD-34(k) chạy cả hai thứ tự và cùng cho một đoạn `[10/12,21/12)`.”

**Required · §3.3 — Bảng thiếu nhánh `s <= f`.** Với kỳ nguồn từ 01/01, sổ dòng mở 10/01, ghi hồi tố kỳ kế từ 06/01 có thể làm `closeLines` chặn `closed_on` ở 10/01. PATCH đúng 10/01 vẫn có thể thấy dòng nguồn phục vụ qua kiểm ngày, nhưng bảng mở khoảng yêu cầu `[10/01,06/01)`. Khi `s = f`, bảng cũng chưa nói rõ có chèn đoạn nguồn rỗng hay không. `SPEC.md:167–178`, `subscription-period.service.ts:361–370`, `subscription-period-lines.service.ts:79–87`, `subscription-line.policy.ts:28–35`.

> **Câu sửa:** “Sau khi đọc lại chuỗi dưới khóa, nếu kỳ kế của dòng được chọn đã bắt đầu (`s <= hôm nay`), từ chối dòng nguồn bằng `WORKSPACE.EMERGENCY_LINE_NOT_SERVING` trước khi kết thúc hoặc chèn khoảng. Assert riêng `s = hôm nay` và `s < hôm nay` với `closed_on` bị chặn tại ngày mở sổ.”

**Required · §5.3 — Công thức cắt `N` và thứ tự kiểm quyền chờ còn hai cách hiểu.** Với `granted_on = 08/01`, `s = 10/01`, công thức cho `N.valid_until = 10/01`, còn câu ngay sau ghi cắt ở 08/01. Nếu theo câu sau, quyền mất hai ngày 08–09/01. Với `N` chờ và dòng đích mua một seat, `N` vừa đủ ở kiểm licensing nhưng `N` cộng khoảng khẩn cấp vượt sức chứa. Code trả `SEATS_HAVE_OPEN_TASKS` trước khi gọi Catalog. Câu “sức chứa rồi tác vụ mở” có thể khiến coder kỳ vọng `EXCESS_NOT_REVOKED` ở ca này. `SPEC.md:229–235,253–256`, `assignment-carry.repo.ts:29–44`, `renewal-outcome.service.ts:308–329`.

> **Câu sửa:** “Với `N` được carry, dùng đúng `carryStartOf` cho `valid_from` của bản đích, mốc cắt `valid_until` ở bản nguồn và mốc so `expectedEndDate`. Với `N` chờ còn trong tập carry, thứ tự là kiểm sức chứa của quyền tại Licensing, kiểm tác vụ mở, rồi mới kiểm sức chứa có khoảng khẩn cấp tại Catalog. Phân biệt trong VD ca thiếu vì riêng quyền và ca chỉ thiếu khi cộng khoảng.”

## Khả năng dựng VD và làm đỏ MUT

| VD / MUT | Kết quả kiểm tĩnh |
|---|---|
| VD-34(a–e, g, h, i, k), 34b, 34c / MUT-44 | Dựng được. 34c cần gate ngay sau probe và trước câu khóa kỳ. Với 34(i), dựng `L'` và sổ nhất quán từ `s+1`, đồng thời giữ đủ số seat fallback tại `s` để mutant có thể chèn sai. MUT-44 làm đỏ riêng (g), (i), (k) qua số đoạn hoặc mốc kết thúc. `SPEC.md:369–371,437`, `subscription-line.policy.ts:28–35` |
| VD-34d / MUT-43 | Dựng được sau khi ghim kỳ đích `ACTIVE` và còn ở tương lai, Request đủ điều kiện carry, ngày hết dự kiến qua mốc gia hạn và điều kiện mua bù. Với `S'.id < S.id`, mutant làm đỏ nếu C giữ `S`, P giữ `S'` rồi chờ `S`, sau đó C đi tới FK của carry hoặc khóa `S'` để mua. Hai lượt tuần tự có thể để mutant xanh. `SPEC.md:372,436`, `assignment.policy.ts:123–129`, `assignment.service.ts:389–409,436–466` |
| VD-34e / MUT-46 | Fixture hiện tại chưa bảo đảm duyệt hai quyền. Hai người khác nhau chỉ đưa một quyền vào vòng của hồ sơ. Dùng hai hàng của cùng một chuỗi carry cũng có thể làm dừng tại `ASSIGNMENT_NOT_AVAILABLE`, vì bản nguồn đã có `valid_until = s`. MUT-46 chỉ được chứng minh với lịch buộc C và V giữ hai kỳ theo thứ tự ngược. `SPEC.md:373,439`, `revocation-read.repo.ts:53–60`, `revocation.policy.ts:41–48,65–71`, `offboarding-revocation.service.ts:148–149` |
| VD-35 / MUT-45 | Dựng được theo fixture hồi tố. Đỉnh lần lượt là 2 và 3. Oracle spy phải assert `E1` có trong tập khóa đầu tiên. Đổi L2 sang mốc hôm nay sẽ loại E1 và làm đỏ oracle đó. `SPEC.md:128–131,311,374,438` |
| VD-36, 36b, 36c | Dựng được. 36b(a) có hai quyền P2 tại hai thời điểm, đỉnh 1. 36b(b) có đỉnh 2 từ 08/01. 36c tách đúng quyền thường khỏi quyền đổi tại chỗ. `SPEC.md:375–377` |
| VD-36d / MUT-47 | (a) và (b) dựng được bằng fixture đã cấp. MUT-47 đưa `N` của (a) vào carry và đụng CHECK đích `expected_end_date >= valid_from`, nên làm đỏ ca yêu cầu ghi thành công. (c–e) cần fixture đang chờ riêng để kiểm đúng thứ tự lỗi và biên `valid_from = s`. `SPEC.md:378,440`, `20261020190100_licensing_assignments/migration.sql:49–51`, `renewal-outcome.service.ts:308–315` |
| VD-39 | Dựng được workspace đủ năm cờ. Chỉ một workspace và `pageSize = 1` vẫn có thể xanh nếu implementation phân trang trước khi lọc. `SPEC.md:116,379`, `workspace.policy.ts:78–86`, `workspace.service.ts:71–88` |

**Required · §9–10, VD-34d/34e — Ghim lịch có tranh khóa và dữ liệu sau commit.**

> **Câu sửa:** “VD-34d dùng Request có quyền carry qua mốc gia hạn và có thể mua bù ở `S'`. Assert cả nguồn, bản carry, số bản mua và kết quả PATCH sau commit. Với MUT-43, dừng sau khóa kỳ đầu tiên và xác nhận bằng connection quan sát rằng writer đang chờ `S` trong khi giữ `S'`. VD-34e dùng một người đã có hồ sơ bị chặn và hai quyền PERSONAL có thể thu hồi, đều `valid_until = NULL`, ở hai kỳ và khác ứng dụng. Dùng người khác để cấp. Kiểm đủ hai tác vụ thu hồi và một bản carry sau commit. Với MUT-46, ép V giữ `S'` theo UUID trong khi C mutant giữ `S` theo ngày, rồi cho cả hai tiến tới kỳ còn lại.”

**Required · §9, VD-36d(c–e) — Fixture quyền chờ phải có tác vụ thật và số seat cụ thể.** Kế thừa VD-36 giữ lại dấu vết hoàn tất, gồm `L.valid_until = 08/01`. Chỉ đặt `granted_on = NULL` không tạo `hasOpenTask`, và một `N` duy nhất vẫn vừa dòng đích mua một seat. `SPEC.md:375,378`, `subscription-renewal-seat.repo.ts:48–54`, `in-place-switch-completion.service.ts:182–203`.

> **Câu sửa:** “VD-36d(c–e) dựng riêng `L` còn mở và `N` có `granted_on = NULL`, `valid_until = NULL`, `expected_end_date = NULL` cùng tác vụ `GRANT` đang mở. Thêm `E3` giữ `P2` qua 06/01. Cho `L2'` mua 1 ở (c), mua 2 ở (d), và mua 1 ở (e) với `N.valid_from = 06/01`. Assert mã lỗi ở (c)(d). Ở (e), assert chỉ E3 được carry ở P2 và không sinh bản carry của N.”

**Required · §9, VD-39 — Thêm đối chứng phân trang.** Workspace duy nhất không phân biệt được thứ tự lọc và cắt trang. `SPEC.md:379`, `workspace.service.ts:77–88`.

> **Câu sửa:** “VD-39 dựng trong cùng phạm vi lọc một workspace không có hai cờ mới xếp trước workspace đủ năm cờ, và một workspace chỉ có một trong hai cờ mới. Với `page = 1`, `pageSize = 1`, assert ID và tổng riêng cho từng bộ lọc. Kiểm đủ năm cờ trên list và detail của workspace đích.”

**Required · §8 — Oracle ngày hết còn thiếu kiểm theo Request.** Tổng `16 : 0` có thể đúng dù ngày của một trong R58/R59 sai mà vẫn nằm cùng phía của mốc sàn. `SPEC.md:299–305`, `seed-rerun.integration-spec.ts:111–116,368–372`.

> **Câu sửa:** “Ngoài oracle tổng `endDatesBeforeTheFloor`, assert riêng theo khóa fixture rằng R58 và R59 đều có `expectedEndDate = 31/12/Y`.”

**Chưa kiểm:** PostgreSQL 17, lịch barrier thực, HTTP, seed/rerun, chạy mutant và CI. Kết luận dựa trên diff tài liệu và mã tĩnh tại hai ref cục bộ. Các điểm đã đạt từ lượt trước nằm ngoài lượt soát này.

CHƯA SẴN SÀNG
