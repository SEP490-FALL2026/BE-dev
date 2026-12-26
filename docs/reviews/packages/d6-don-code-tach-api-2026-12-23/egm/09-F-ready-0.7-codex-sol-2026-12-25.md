**Chưa giao SPEC/PLAN D6-F 0.7 cho coder.** Tôi soát phần đổi từ 0.6 sang 0.7 và xác nhận `src/`, `prisma/`, `test/` khớp `origin/dev` tại `f40d30661`. Các mã dưới đây tiếp nối báo cáo readiness 0.6.

## Critical

**R-10 · Critical — Tiền cam kết và dòng tháng lệch khi `S < L`.**  
**Vị trí** `SPEC-D6-F.md:160–164`, `PLAN-D6-F.md:138–139`. Duyệt 15/11, `L=2`, giá 300.000 đ/tháng. Sau duyệt, hợp đồng bị rút đến 31/01. Quyền tạo trong tháng 12 ghi hạn 31/01, `validUntil` vẫn trống. Làm đúng PLAN, `keptAmountOf` giữ 600.000 đ nhưng `yearStartMonthsOf` chỉ tạo tháng 1. Writer dồn cả **600.000 đ vào tháng 1**. CHECK hiện hành chấp nhận dòng này. Đây là sai lệch mới từ phép lấy số nhỏ hơn ở 0.7.  
**Bằng chứng** `year-start-commitments.policy.ts:211–230,410–424`, `commitment-month.policy.ts:77–89`, `20261201000100_w3_commitment_months_pool_figures/migration.sql:46–53`.  
**Chữ thay**: “Với seat F14, dùng cùng tập tháng để tính tổng và ghi dòng tháng. Nếu `S < L` do hạn dự kiến, giữ đủ `L` dòng theo luật chỉ tăng, mỗi dòng đúng giá duyệt. Áp giới hạn đóng thực tế hoặc phần đã bàn giao cho Request tiếp tục lên cả hai phép tính. Thêm ca `L=2`, hạn dự kiến 31/01, kiểm tháng 1 và 2 mỗi tháng 300.000 đ.”

**R-11 · Critical — Đọc lại sau mốc quét có thể lấy tiền của người khác.**  
**Vị trí** `SPEC-D6-F.md:170–184`, `PLAN-D6-F.md:119–144`. Lúc quét, A giữ tháng 1, B giữ tháng 1–3. Sau mốc quét, hợp đồng A được gia hạn, A cấp 05/01 rồi thu hồi 15/01. Lookup theo hạn mới có thể trả `yearStartMonths=3` cho A. Cam kết chung có sẵn tháng 2 và 3 của B, nên đường thu hồi có thể trả thừa **600.000 đ**. Sai lệch ở đây là tiền của B bị trả, kể cả khi cam kết đã được giữ nguyên đúng mốc.  
**Bằng chứng** `employee.repo.ts:73–74`, `provisioning-grant-writer.service.ts:472–486`, `budgets.prisma:297–312`, `seat-release.policy.ts:180–206`.  
**Chữ thay**: “Sau khi tạo `YEAR_START`, giới hạn hoàn tiền, tháng ranh giới và chi tiết phần đã giữ lấy từ căn cứ bất biến tại mốc quét theo `(requestId, year, employeeId)`. Chỉ rõ nguồn đọc lại được căn cứ đó. Nếu thiết kế hiện tại chưa có nguồn này, đánh GAP trước khi giao F14. Kiểm ca A đổi hợp đồng sau lượt quét và số dư tháng 2–3 của B.”

**R-12 · Critical — `SeatCoverage` chưa có đủ dữ kiện để áp đúng người ở cả bốn đường.**  
**Vị trí** `PLAN-D6-F.md:131,143,162–172`. Thu hồi đã có `task.employeeId`. Cấp muộn có `assignmentId`, nhưng lời gọi từ `reportOfGroup` bỏ `employeeId` dù đang có sẵn. Điều chuyển và đổi gói nhận `RightChain` thiếu người hưởng. `coverageOf` hiện chỉ trả dữ kiện theo Request, còn `monthlyLateGrantBreakdown` chưa nhận `coverage`. Với hai người cùng Request, làm đúng chữ “bọc `coverageOf`” vẫn thiếu khóa để chọn đúng người.  
**Bằng chứng** `access-request-grant.listener.ts:140–153`, `licensing.types.ts:504–549`, `seat-release.service.ts:63–89,150–172,209–240`, `seat-release.repo.ts:68–88`, `seat-release.policy.ts:278–294`.  
**Chữ thay**: “Hàm bọc nhận Assignment của sự kiện và khóa người hưởng của dòng duyệt. Thu hồi truyền `task.employeeId`; cấp muộn truyền người hưởng từ luồng nhóm hoặc tra bằng `facts.assignmentId`, kể cả khi chạy bù; điều chuyển và đổi gói tra theo Assignment nguồn qua Licensing. Truyền `coverage` vào cả hai hàm tính theo tháng. Chỉ áp giới hạn khi `origin === 'YEAR_START'` và `yearStartMonths !== undefined`. Giá trị `0` trả 0. Cam kết `APPROVAL` dùng nguyên phép hoàn hiện hành.”

**R-13 · Critical — Cách xác định nhóm thiếu căn cứ loại cả nhóm hợp lệ.**  
**Vị trí** `SPEC-D6-F.md:155–156,177,236,244`, `PLAN-D6-F.md:128–130`. Trong VD-F14h, A có tiền năm duyệt nhưng không có dòng năm sau vì `L=0`. Luồng duyệt cũng chỉ ghi tiền cho người được duyệt, trong khi `beneficiaryEmployeeIds` vẫn gồm người được đề nghị ban đầu. Nếu coi thiếu một dòng trong hai năm, hoặc thiếu dòng của người bị từ chối, là thiếu căn cứ thì cả Request rơi về cách cũ. VD-F14h sẽ mất kết quả **A 1 tháng, B 2 tháng**.  
**Bằng chứng** `group-spend-hold.service.ts:39–55,118–141`, `access-request-record.mapper.ts:256–265`, `year-start-commitments.repo.ts:337–356`.  
**Chữ thay**: “Xét những dòng người hưởng đã được duyệt chi. Với mỗi người, lấy dòng `held=true` của năm duyệt và dòng `held=false` của năm sau. Thiếu dòng năm sau thì `L=0`. Thiếu căn cứ năm duyệt, tiền sai loại hoặc không chia hết cho giá tháng thì cả Request dùng đường cũ và phát một `warn`. VD-F14q dựng dữ kiện unit với hai người đã duyệt, một dòng VND không chia hết, rồi kiểm cả hai người dùng kết quả cũ.”

## Required

**R-14 · Required — VD-F14p bị chặn trước khi gọi hàm hoàn tiền.**  
**Vị trí** `SPEC-D6-F.md:184,243,266`, `PLAN-D6-F.md:144`. Request đã duyệt chi và có cam kết 01/01. Lệnh rút của người gửi bị `409 WITHDRAWAL_AFTER_DECISION`; trưởng phòng khác cũng không có giai đoạn cho phép rút ở trạng thái này. Ngoài ra, `withdrawAll` của **nhóm** gọi cùng `aftermath` với tiền chỉ định, và bộ cộng hiện bỏ `months`. Đường thực sự truyền `amounts === undefined` đã khóa cam kết và trả phần còn giữ, nên tự nó không trả trùng năm sau.  
**Bằng chứng** `withdrawal-before-first-decision.integration-spec.ts:72–85`, `withdrawal.policy.ts:23–43`, `group-withdrawal.service.ts:116–127`, `group-withdrawal.policy.ts:73–83`, `commitment-release.policy.ts:63–85`, `commitment.service.ts:76–101`.  
**Chữ thay**: “VD-F14p: giữ dữ kiện 1.800.000 đ, ngày 05/01 hệ thống hủy đúng một dòng chưa bắt đầu cấp qua `BeneficiaryGoneClosing.cancelLine`. Còn 900.000 đ, mỗi tháng 1–3 còn 300.000 đ. Kiểm riêng `GroupWithdrawalAftermath` ở mức service với đầu vào đã qua kiểm quyền. Gộp khoản chỉ định theo năm và tháng trước khi gửi Budgets. Với lệnh trả cả Request dùng `amounts === undefined`, gọi đúng một lần để trả số dư.”

**R-15 · Required — `lateGrantCarries` có thể hiện phần lượt quét chưa từng giữ.**  
**Vị trí** `SPEC-D6-F.md:189`, `PLAN-D6-F.md:124,131,146`. A cấp trễ tháng 12 rồi thu hồi trước 01/01. B cùng Request vẫn đứng ngày 01/01. Lookup gốc vẫn đọc được A và tính `extraMonths > 0`. Nếu ghép Cost Center theo Request như PLAN, dòng của A xuất hiện dưới Cost Center của cam kết chỉ giữ cho B. Thứ tự kiểm quyền và việc ưu tiên Cost Center đã ghi trên cam kết đã được sửa đúng.  
**Bằng chứng** `open-grant-task.repo.ts:218–235`, `year-start-commitments-batch.service.ts:263–303,326–338`, `carried-over.service.ts:27–36,66–71`.  
**Chữ thay**: “Trước khi có cam kết, chỉ xuất phần tăng của seat thực sự đóng góp tháng vào kết quả quét thử, cùng Cost Center của kết quả đó. Sau khi đã tạo `YEAR_START`, đọc phần tăng của các seat đã được giữ tại mốc quét và Cost Center trên cam kết. Kiểm A đã đóng trước 01/01, B vẫn được giữ, và kết quả sau khi cam kết tất toán.”

**R-16 · Required — Facade mới trong thư mục con `licensing/public/` vướng `arch:check`.**  
**Vị trí** `PLAN-D6-F.md:129–131`. `RequestsLateGrantReadModule` giải quyết chiều phụ thuộc Nest. Tuy nhiên, khi service trong `requests/late-grant/` import API tại `licensing/public/<thư-mục>/<api>.ts` như PLAN, đường dẫn đích vẫn khớp luật `group-is-private`.  
**Bằng chứng** `.dependency-cruiser.cjs:94–105`, `licensing-seat-month-facade.module.ts:10–25`, `licensing-seat-month.api.ts:20–31`.  
**Chữ thay**: “Mở phép đọc điều khoản gốc qua `LicensingSeatMonthApi` ở ngay `licensing/public/`, đăng ký repo đọc trong `LicensingSeatMonthFacadeModule` và import facade này từ `RequestsLateGrantReadModule`.”

**R-17 · Required — VD-F9e chưa buộc đột biến khóa từng loại đi ngược thứ tự.**  
**Vị trí** `SPEC-D6-F.md:222,258`, `PLAN-D6-F.md:161–162`. Fixture đặt R1 vào thu hồi, R2 vào đổi gói. PLAN cũng xử lý thu hồi trước đổi gói, nên đột biến bỏ khóa hợp vẫn có thể lấy R1 trước R2 nếu chỉ kiểm kết quả và `40P01`. Ngoài ra, đổi gói tại chỗ thật có Request của quyền nguồn và Request cấp thay. Các hàm hoàn hiện còn gọi khóa lại những hàng đã được giao dịch giữ.  
**Bằng chứng** `in-place-switch-year-start.listener.ts:30–57`, `licensing-open-grants.api.ts:109–125`, `seat-release.service.ts:279–303`, `commitment.repo.ts:147–169`.  
**Chữ thay**: “Dựng ba Request: R1 là quyền nguồn của đổi gói tại chỗ, R2 là quyền thu hồi độc lập, R3 là Request cấp quyền thay, với R1 < R2 < R3. Kết nối phụ giữ R1 rồi xin R2 tại điểm đồng bộ. Kiểm listener gọi `lockForYearStartCatchUp` đúng một lần với hợp R1, R2, R3 trước mọi bước hoàn; kiểm mỗi bút toán một lần. Đột biến khóa theo loại phải xin R2 trước R1.”

**R-18 · Required — Màn kiểm ngân sách vẫn lấy phần của chính Request từ phép tính mới.**  
**Vị trí** `SPEC-D6-F.md:187`, `PLAN-D6-F.md:148`. Với VD-F14 trong tháng 12 sau cấp, số lưu lúc duyệt là 300.000 đ và số quét thử là 600.000 đ. Route kiểm ngân sách vẫn đọc được sau duyệt. `ownShareOf` ưu tiên số quét thử cho Request đã duyệt, nên làm đúng PLAN sẽ trừ **600.000 đ** trong `remainingAfter` của màn mà SPEC mô tả theo số lúc duyệt.  
**Bằng chứng** `budget-check-view.service.ts:32–50,55–68`, `next-year-budget.service.ts:50–64,74–83,152–164`.  
**Chữ thay**: “Ở màn kiểm ngân sách, lấy phần của chính Request từ số lưu lúc duyệt. Giữ phép quét thử khi cộng các Request khác. Kiểm VD-F14 với `L=300.000` và số quét thử 600.000; VD-F14e có `L=0` vẫn trả `nextYearBudget=null`.”

## Xác nhận các ca còn lại

- **VD-F3d, F5c, F7:** Dựng được. F3d dùng unit qua `listPaymentSchedules` với lịch neo ngày **01**, dòng cũ mở và kỳ kế bắt đầu 01/12. Khoản cuối là **01/11**. F5c truyền cả hai kỳ, B có Unit hoạt động và hiệu lực từ 2027, kết quả chỉ có **2026**. F7 có thể cấp quyền theo vai K2 thật với hạn 31/12, dự báo **1.500.000 đ**. PLAN đã chỉ đúng `companySpending` để nối trường.
- **VD-F9, F9c:** Số đúng theo phép tính tĩnh. F9 còn **3.226 đ** cho ngày 01/01. F9c giữ 12 tháng, trả **3.226 đ** trước lúc cấp, còn **1.196.774 đ** từ nguồn `YEAR_START`.
- **VD-F14m, F14n, F14o:** Với giá duyệt 300.000 đ/tháng, F14m giữ **900.000 đ**. F14n dựng được bằng cách tạo quyền 01/12 và hoàn tất 05/01, giữ **300.000 đ**, trả **38.710 đ**, còn **261.290 đ**. F14o trả **164.516 đ** và tháng 2 của A còn **300.000 đ**, với điều kiện đường thu hồi lấy đúng phần đã giữ của B.
- **Đối chiếu báo cáo trước:** Phần sửa về dọn cam kết năm cũ và hai kỳ vọng test cũ đã vào PLAN. Phần nối F7, ngày duyệt F9c và dữ kiện F5c đã có. Các điểm về hoàn tiền theo người, tiền khớp dòng tháng, đường đọc chi tiết, facade và fixture khóa còn vướng các phát hiện trên.

**Phần chưa kiểm:** Kết quả chạy test, mutation, gate Nest/kiến trúc và lịch khóa thực tế trên hai kết nối PostgreSQL. Lượt này chỉ đọc và đối chiếu mã.

