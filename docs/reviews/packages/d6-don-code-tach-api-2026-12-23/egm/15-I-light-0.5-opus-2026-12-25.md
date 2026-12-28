# EGM vòng nhẹ, lát I bản 0.5 (Opus, 25/12/2026)

Đường dẫn mã tính từ `src/modules/`, đọc tĩnh trên worktree `be-docs-coordinator`. Điểm trùng giữa các vai chỉ nêu một lần.

**Tổng:** 0 Critical, 9 Required, 7 Nit. **Kết luận: CHƯA sẵn sàng**, nhưng chỉ cần sửa chữ. V-1 thêm một vế vào định nghĩa _đang phục vụ_, nên báo Owner biết.

---

## Vai 1. Nhìn tổng thể (zoom-out)

Phạm vi vừa đủ. Các phần mới (kho theo workspace, workspace hiệu lực, thu hẹp bằng chứng) đều sửa đúng gốc và dùng lại hàm sẵn có. Hai chỗ còn hở nằm ở phần `D25-40`.

### Z-1 · Required · PLAN §1, gạch đầu dòng `verifyStock` và `judgePurchase`
**Vấn đề.** PLAN chưa nói lấy `workspaceOf` và _danh sách thuê bao cùng workspace_ từ đâu. Cách tự nhiên nhất là lấy từ các thuê bao còn cấp được, và cách đó sai ở hai ca:
1. **Tác vụ chưa gắn thuê bao.** Quyền `K2` đang chờ có thể có `subscription_id` trống. Lọc theo danh sách thuê bao thì các tác vụ này không được đếm, số chờ thành 0 và lệnh mua bị 409 `SEAT_PURCHASE.STOCK_AVAILABLE`. Test `W3-18` dựng đúng dữ liệu này và đòi hai lệnh 201 ⟹ đỏ.
2. **Thuê bao đã quyết hủy.** `grantableOf` loại nó ra, nhưng `POST /subscription-lines/{id}/purchases` không chặn dòng của nó. Tra `workspaceOf` ra `undefined` ⟹ thành nhóm riêng, chỗ trống bằng 0 ⟹ cho mua dù thuê bao khác **cùng** workspace còn seat, trái SPEC I1.

**Bằng chứng.**
- `test/integration/licensing/seat-purchase-concurrency.integration-spec.ts`: hàm `seedPendingK2GrantItem` chèn quyền không có `subscription_id`; ca `20x barrier` đòi `[201, 201]`.
- `licensing/shared-pool/shared-pool.service.ts`, hàm `grantableOf` (loại `endingAmong`).
- `catalog/subscription-line/purchase/seat-purchase.policy.ts:46-58`: không xét hồ sơ hủy.
- `catalog/public/workspace.api.ts`: `workspaceOfSubscription` đã có sẵn.

**Chữ thay (PLAN §1, thay gạch đầu dòng `verifyStock`):**
> - [ ] Workspace của thuê bao được cấp luôn đọc bằng `WorkspaceApi.workspaceOfSubscription`, **không** tra trong danh sách thuê bao còn cấp được (thuê bao đã quyết hủy không có trong đó). `stockOfWorkspace` nhận `workspaceId: string | null` thay cho `subscriptionId`.
> - [ ] `SharedPoolService.workspaceStockOf(tx, { planId, subscriptionId, day }): Promise<{ stock: PoolStock; subscriptionIds: string[] }>`: kho của workspace đó và các thuê bao cùng workspace, luôn gồm chính `subscriptionId`. `verifyStock` nhận thêm `subscriptionId` (`context.period.id`, khi đổi gói là `newContext.period.id`) và gọi hàm này; dùng cho cả mua thẳng và `validateSwitchPurchase`.
> - [ ] Đếm tác vụ đang chờ: tác vụ có thuê bao trong `subscriptionIds` **hoặc chưa gắn thuê bao nào** (`subscription_id` trống, đếm như nay). `W3-18` ở `seat-purchase-concurrency.integration-spec.ts` phải xanh mà không sửa kỳ vọng.

### Z-2 · Required · PLAN §0 và danh sách _Tệp_ của §1
**Vấn đề.** Danh sách tệp của §1 thiếu ba tệp mà phần `D25-40` phải sửa:
- `tasks/provisioning-grant-writer.service.ts` (nơi gọi `judgePurchase`, dòng 258);
- `licensing/seat-purchase/seat-purchase-route.service.ts`;
- `licensing/provisioning/provisioning-task.repo.ts`.

Tệp thứ ba đang có khoảng **497/500** dòng mã (đếm bỏ dòng trống và chú thích). Thêm điều kiện vào `countPendingGrantTasksOfPlan` dễ vượt trần, mà thư mục của nó đã đủ 25 tệp. PLAN §0 lại chỉ cảnh báo `provisioning-grant-writer.service.ts`, tệp này mới khoảng 449 dòng mã.

**Bằng chứng.** `eslint.config.*:54` (`max-lines` 500, bỏ dòng trống và chú thích); `provisioning-task.repo.ts:621-626`.

**Chữ thay (PLAN §0, thay câu cuối):**
> `licensing/provisioning/provisioning-task.repo.ts` còn khoảng 3 dòng mã là chạm trần 500, thư mục đã đủ 25 tệp. Vì vậy chuyển `countPendingGrantTasksOfPlan` sang tệp mới `licensing/seat-purchase/seat-purchase-pending.repo.ts`, `SeatPurchaseRouteService` gọi qua `SharedPoolService` vì constructor của nó đã đủ 8. `provisioning-grant-writer.service.ts` còn khoảng 50 dòng.

**Thêm vào _Tệp_ của §1:** `tasks/provisioning-grant-writer.service.ts`, `licensing/seat-purchase/seat-purchase-route.service.ts` và hai spec của nó, `licensing/seat-purchase/seat-purchase-pending.repo.ts` (mới), `licensing/provisioning/provisioning-task.repo.ts`.

---

## Vai 2. Mâu thuẫn bị chấp nhận sớm (inventive-catalyst)

### V-1 · Required · SPEC I3 khoản 2, 8; PLAN §3 `servingOfApplication` và bảng `decideImportWorkspace`
**Mâu thuẫn.** Tự điền cho tiện, đổi lại có thể điền nhầm workspace. Bản 0.5 đã chặn ca _ghi trước kỳ sau_, còn sót ca _hết kỳ mà chưa ghi gia hạn_.

**Kịch bản.** Workspace A và B. Kỳ của B hết 09/12, chưa ai ghi kết quả. Hệ thống đóng dòng của B với lý do `ENDED`, còn quyền của người giữ seat ở B vẫn mở. Từ 10/12 chỉ còn A _đang phục vụ_:
- IT nhập tệp của B, không chọn ⟹ tự điền **A** ⟹ người ở A không có trong tệp ⟹ bị đề nghị thu hồi nhầm.
- IT chọn đúng B ⟹ 422 `WORKSPACE_MISMATCH`. SPEC khoản 2 chỉ cho mã này khi workspace **không thuộc ứng dụng**, còn PLAN trả nó cho mọi workspace ngoài danh sách đang phục vụ.

Hậu quả giống điểm D-3 của vòng chính, nhưng khoảng thời gian gặp hẹp hơn.

**Bằng chứng.**
- `catalog/line-serving/line-serving.policy.ts:21-27`: quá `endDate` hoặc quá `closedOn` là hết phục vụ.
- `licensing/subscription-renewal/lines/subscription-renewal-auto.service.ts:124-160`: `markExpired` chỉ đóng dòng, ghi nhật ký và báo; không đụng quyền.
- `rule-seats.repo.ts`, hàm `listOpen`: vẫn trả các quyền còn mở.
- `licensing/public/licensing-ghost-seat.api.ts:25`: `listSeatsForRules` lọc được theo ứng dụng, seat có `subscriptionId`.

**Chữ thay (SPEC I3 khoản 8):**
> 8. _Workspace đang phục vụ_ là workspace còn dòng gói `K2` của ứng dụng phục vụ hôm nay, **hoặc còn người đang giữ seat `K2` của ứng dụng** (kỳ đã hết mà chưa ghi gia hạn hay chưa thu xong). Ghi trước kỳ sau của một thuê bao **không** làm workspace đó biến khỏi danh sách.

**SPEC I3 khoản 2, câu cuối:**
> Workspace không nằm trong các workspace đang phục vụ ứng dụng (khoản 8) ⟹ 422 `USAGE_IMPORT.WORKSPACE_MISMATCH`.

**PLAN §3, thêm dưới `servingOfApplication`:**
> `servingOfApplication` chỉ trả vế _dòng phục vụ hôm nay_. Một service dùng chung trong `usage` ghép thêm vế _còn người giữ seat_: `LicensingGhostSeatApi.listSeatsForRules({ asOf: today, applicationIds: [applicationId] })`, lấy `subscriptionId` của seat `K2`, đổi sang workspace bằng `WorkspaceApi.workspaceIdsOfSubscriptions`, bỏ trùng. Dùng cho cả lúc nhập, lúc xác nhận và `servingWorkspaceIds`.

**Thêm VD:**
> VD-I3k · Workspace A, B; kỳ của B hết hôm qua, chưa ghi gia hạn, còn người giữ seat ở B · Nhập tệp, không chọn workspace; ca hai: chọn B · 422 `USAGE_IMPORT.WORKSPACE_REQUIRED`; ca hai nhận tệp · integration

**Giá phải trả:** thêm hai câu đọc cố định cho mỗi lần nhập và mỗi lần đọc bằng chứng.

### V-2 · Required · SPEC I3 khoản 7; PLAN §3 `UsageRulesService.application`
**Vấn đề.** Khoản 7 hứa vẫn nhắc rằng tệp của B đã cũ, nhưng câu báo và khóa chống báo trùng không biết workspace.
1. IT vừa nhập tệp của A hôm nay lại nhận _Nguồn "X" chỉ có dữ liệu đến 26/10_, không biết là của B.
2. A và B cùng dữ liệu tới 30/11 ⟹ chỉ một thông báo. IT nhập lại A; tuần sau B vẫn cũ nhưng trùng khóa ⟹ không ai nhắc B nữa.

**Bằng chứng.** `optimization/usage-rules/usage-stale-notice.service.ts:41-49` (`eventKey: USAGE_SOURCE_STALE:<nguồn>:<ngày>`); `notifications/inbox/notification-text/notification-texts-licensing.types.ts:152-175`; `notifications/inbox/inbox.policy.ts:264`.

**Chữ thay (PLAN §3, thay gạch đầu dòng `UsageRulesService.application`):**
> - [ ] `UsageRulesService.application`: ứng dụng có workspace ⟹ xét `verdictOfSources(sourcesForWorkspace(…))` cho từng workspace, gọi `stale.tell` cho từng cặp (nguồn cũ có `coverage`, workspace). Ứng dụng có **từ hai** workspace ⟹ `USAGE_SOURCE_STALE` thêm tham số tùy chọn `workspaceName`, câu báo nêu tên workspace, khóa thêm đuôi `:<workspaceId>`. Có một hoặc không có workspace ⟹ câu báo và khóa như nay.

**SPEC I3 khoản 7, thêm:** _Ứng dụng có từ hai workspace thì lời nhắc nêu tên workspace, mỗi workspace một lời nhắc._

### V-3 · Required · SPEC I3 khoản 5; PLAN §3, luật 2 và 3 của `sourcesForWorkspace`
**Vấn đề.** Ứng dụng có hai workspace, mọi bản nhập đều có trước Đợt 6 (`workspace_id` trống). Luật 2 bỏ hết cửa sổ, `coverage` thành `null`, mà chỉ nguồn có `coverage` mới được báo. Kết quả: ngừng xét seat không dùng của cả ứng dụng và **không ai được nhắc nhập lại**, trong khi hôm nay sau 7 ngày IT vẫn được nhắc.

**Bằng chứng.** `usage-stale-notice.service.ts:34` (`if (!source.coverage) continue`); `usage-rules.service.ts`, hàm `application`.

**Chữ thay (thêm vào cuối gạch đầu dòng ở V-2):**
> Không workspace nào còn cửa sổ (chỉ có bản nhập cũ không gắn workspace) ⟹ việc **nhắc** xét gộp cả nguồn như nay; việc kết luận từng seat vẫn theo `sourcesForWorkspace`.

**Thêm vào cột _Thì_ của VD-I3d:** _bản đó quá 7 ngày thì IT phụ trách vẫn nhận `USAGE_SOURCE_STALE`_.

---

## Vai 3. Đọc hiểu (comprehension)

**Tài liệu đề xuất gì.** Khi một gói nằm ở nhiều workspace, IT phải chọn workspace, và mua thêm chỉ xét chỗ trống trong workspace đó. Tệp nhập từ hãng gắn với một workspace, nên chỉ kết luận vắng mặt cho người ở đúng workspace ấy. Số liệu Tool có trần mỗi ngày, IT phụ trách xóa được số sai. KPI-1 tự tính từ sổ hóa đơn.

**Hệ thống hiện tại, theo tài liệu.** Kho seat, độ cũ và ngày bao phủ của nguồn đều tính gộp cả gói hoặc cả ứng dụng, không biết workspace.

### H-1 · Required · SPEC I1 `details.workspaces[]`; PLAN §1 `workspaceChoicesOf`
**Hai nghĩa.** SPEC nói _workspace_ và VD-I1 nói _hai workspace_, nhưng PLAN trả **mỗi dòng một phần tử**. Workspace A có hai dòng (như VD-I1b), B có một ⟹ ba phần tử, A hiện hai lần trên màn chọn, một dòng của A có thể đã hết seat. Tên JSON của _tên_ và _số seat trống_ chỉ có ở PLAN.

**Bằng chứng.** `licensing/shared-pool/shared-pool.policy.ts`, hàm `choosePoolLine`: đã có sẵn luật chọn một dòng trong một nhóm.

**Chữ thay (SPEC I1):**
> `details.workspaces[]`, **mỗi workspace một phần tử**: `workspaceId`, `name` (cả hai `null` với nhóm chưa gắn workspace), `subscriptionId` (thuê bao mà thứ tự chọn hiện nay sẽ lấy trong workspace đó), `freeSeats` (tổng chỗ trống của gói trong workspace).

**PLAN §1, chú thích của hàm:**
> `/** Mọi dòng thuộc một workspace ⟹ null; từ hai ⟹ mỗi workspace một phần tử: subscriptionId do choosePoolLine chọn trong nhóm, freeSeats cộng cả nhóm; xếp theo dòng tạo sớm nhất của nhóm. */`

**Thêm unit:** _A có hai dòng, B một dòng ⟹ hai phần tử._

### H-2 · Required · VD-I1d, _ca hai: mua riêng_
**Vấn đề.** Đường mua riêng chỉ nhận Request đang có **tác vụ cấp mở**. Ở ca này _Thiết kế_ hết seat nên không tạo được tác vụ mới ở đó. Cột _Cho_ không nói tác vụ nằm đâu; coder để nó ở _Sản phẩm_ thì ra 409, không phải 201.

**Bằng chứng.** `licensing/seat-purchase/seat-purchase-route.service.ts`, hàm `verifyPendingItems` và `verifyStock`; `seat-purchase.policy.ts:79-88` (`requested ≤ pending − free`); `provisioning-grant-writer.service.ts`, hàm `takeSeat` (409 `SEAT_CAPACITY`).

**Chữ thay (tách khỏi VD-I1d thành dòng riêng):**
> VD-I1f · _Thiết kế_ có 1 seat, đã do một tác vụ cấp đang mở giữ; _Sản phẩm_ còn 1 seat trống · `POST /subscription-lines/{dòng của Thiết kế}/purchases` cho đúng Request của tác vụ đó; ca hai: mua cho dòng của _Sản phẩm_ · 201, _Thiết kế_ thành 2 seat, _Sản phẩm_ giữ nguyên; ca hai 409 `SEAT_PURCHASE.STOCK_AVAILABLE` · integration

Bỏ vế _ca hai_ ở VD-I1d. MUT-I1b: _VD-I1d, I1f / VD-I1e_. Sửa cả danh sách VD ở PLAN §1.

### H-3 · Required · SPEC I4, gạch đầu dòng _Tool không gửi lại ngày đã có biên nhận_ (dẫm lên 5B)
**Vấn đề.** Câu này đúng với Tool 5A, sai sau 5B. Tool 5B gửi lại cả ngày **đã xong** trong 14 ngày khi vừa biết email của một tài khoản, hoặc khi số lượt chưa gắn tăng. Ngày vừa bị xóa có thể có số trở lại, trong khi mô tả API và thông báo lại nói _để trống_.

**Bằng chứng.** `../d5b-tai-khoan-ai-2026-12-25/SPEC-DOT-5.md:221`, VD-33f (dòng 347), VD-36 (dòng 353). Lát I bắt đầu sau 5B.

**Chữ thay (thay gạch đầu dòng cuối của I4):**
> - Sau khi xóa, ngày đó **thường để trống**: Tool không tự gửi lại ngày đã có biên nhận (SPEC-5A §3.4). Có ba ngoại lệ: hôm nay; máy ghi danh lại; Tool 5B gửi bổ sung tài khoản trong 14 ngày (`SPEC-DOT-5` §6). Khi đó máy chủ nhận như lần đầu và ngày có số trở lại; số vẫn sai thì IT xóa lần nữa. Mô tả API và thông báo cho người giữ máy nói _có thể có số trở lại nếu máy gửi lại_, không cam kết để trống. Trống ngày không gây thu hồi nhầm, vì số liệu theo máy không bao giờ kết luận _không dùng_.

Bỏ câu _Sau khi xóa, nếu máy có gửi lại ngày đó thì được nhận như lần đầu_ ở trên vì đã gộp; giữ câu _IT không sửa số, chỉ xóa_.

### H-4 · Nit · PLAN §1, gạch đầu dòng `judgePurchase`
_Số ghi ở `PURCHASE_REFUSED` không đổi nghĩa ngoài ca bị chặn_ tự mâu thuẫn: nhật ký này **chỉ** ghi khi bị chặn (`provisioning-grant.service.ts`, nhánh `PurchaseNotAllowedError`).

**Chữ thay:**
> `stock` trả về vẫn là của cả gói, nên `freeSeatsInPool` của 409 `SEAT_CAPACITY` không đổi. Khi chặn mua, `freeSeats` và `subscriptionIds` của 409 `PURCHASE_NOT_ALLOWED` và của nhật ký `PURCHASE_REFUSED` là số **của workspace**. Sửa mô tả hai mã `PURCHASE_NOT_ALLOWED`, `STOCK_AVAILABLE` trong OpenAPI: _còn chỗ trong cùng workspace_.

### H-5 · Nit · SPEC I2
- _Khi IT chọn thuê bao_ đọc được là không cảnh báo khi hệ thống tự chọn, còn PLAN gọi sau mọi lần cấp `K2`.
- `GH-1` chưa được giải thích.

**Chữ thay:**
> Khi cấp xong một seat `K2`, dù IT nêu thuê bao hay hệ thống tự chọn, nếu người thụ hưởng đang giữ seat … Luật chống trùng gói `GH-1` (`QĐ-103c`) đang chặn Request mới …

### H-6 · Nit · PLAN §3, luật 3 của `sourcesForWorkspace`
Workspace chưa từng có tệp, hoặc người giữ `K1`, sẽ hiện lý do _every report of the vendor is older than a week_ (`usage-gates.policy.ts`, hàm `evidenceGateOf`), trong khi thật ra không có báo cáo nào nói về họ. Không gây thu hồi nhầm, chỉ sai câu giải thích.

**Chữ thay (thêm vào luật 3):**
> Mọi nguồn `VENDOR` của seat đều có `coverage = null` ⟹ `evidenceGateOf` vẫn trả `STALE_SOURCE` nhưng `reason` là _no report covers the workspace of this seat_.

---

## Vai 4. Cấu trúc và văn phong (structural + style)

### S-1 · Required · PLAN §3, §4: danh sách VD, MUT thiếu phần mới
- §3 ghi _VD-I3 → I3f_ và _MUT-I3, I3b, I3c_: sót VD-I3g, I3h, I3i và MUT-I3d, đúng phần viết lại ở 0.5.
- §4 ghi _MUT-I4, I4b_: sót MUT-I4c, tức đột biến về **quyền xóa**.

Coder đánh dấu theo PLAN sẽ bỏ qua các mục này.

**Chữ thay:**
> §3: _VD-I3 → I3k; … MUT-I3, I3b, I3c, I3d._ (I3k là ca ở V-1.)
> §4: _VD-I4 → I4e. MUT-I4, I4b, I4c._

### S-2 · Nit · SPEC I4, gạch đầu dòng _Thứ tự phát hành_
Trỏ sai mục: §3.3 của SPEC-5A là _Ghi danh, đổi người giữ, gỡ_, còn biên nhận ở §3.4 (`SPEC-5A.md:141`, `:223`, `:228`). Câu _Mã này thêm vào phần T2 của Tool_ đã cũ, vì §3.4 đã có mã.

**Chữ thay:**
> **Thứ tự phát hành:** bản Tool biết mã `VALUE_OUT_OF_RANGE` phải phát hành trước, vì Tool cũ dừng cả lượt gửi khi gặp mã lạ. SPEC-5A §3.4 đã có mã này.

### S-3 · Nit · SPEC, bảng MUT: chưa có đột biến cho nợ #38 (quyền)
**Chữ thay (thêm dòng):**
> MUT-I7 · Bỏ kiểm chính mình khi gắn / khi gỡ · VD-I7 / VD-I7c

### S-4 · Nit · SPEC phần đầu, bảng và phần chung
- _Quyết định_ thiếu `D24-35`, `D24-41`, `D25-19`, trong khi thân bài có dùng.
- `K1`, `K2`, `K4` dùng xuyên suốt mà chưa giải thích.
- Bảng VD xếp I7b, I7c trước I7; bảng MUT xếp I4c, I4b trước I4.
- FE-HANDOFF chưa có dòng cho `POST /devices/{id}/usage-corrections`, `otherWorkspaces` và luật mua thêm mới.

**Chữ thay (SPEC, dòng _Quyết định_ và câu thêm ngay dưới):**
> **Quyết định:** `D24-5`, `D24-12`, `D24-14`, `D24-15`, `D24-20`, `D24-35`, `D24-41`, `D24-47`, `D25-19`, `D25-37` (7, 8), `D25-40`. Đã đóng: #23 (`D24-13`).
> Kiểu cấp: `K1` gói cá nhân, `K2` seat trong thuê bao chung, `K4` khóa bản quyền theo lô.

**FE-HANDOFF, thêm ba dòng:**
> | Mua thêm seat | Còn chỗ ở workspace **khác** không còn chặn mua; `freeSeats` của 409 `PURCHASE_NOT_ALLOWED` là số của workspace | Bỏ câu _gói còn chỗ_, đổi thành _workspace này còn chỗ_ | I |
> | Kết quả cấp seat | `otherWorkspaces: [{ id, name }]` | Hiện tên workspace trong cảnh báo | I |
> | Số liệu máy (IT) | `POST /devices/{id}/usage-corrections`: `from`, `to`, `tool`, `reason` | Thêm nút xóa số liệu sai, bắt buộc lý do | I |

---

## Lát I có dẫm lên 5B không

Có **một** chỗ: H-3. Các phần còn lại khớp:
- Bảng con `ai_usage_account_days` có `ON DELETE CASCADE`, đúng với cách xóa của I4.
- Khóa dòng ngày trước, dòng tài khoản sau, cùng thứ tự với SPEC-DOT-5 §4.
- `EmployeeEvidence.otherAccountDates` nằm trong `employees`, `sourcesForWorkspace` không đụng tới.
- I5 không còn việc ở lát I.

## Phần chưa kiểm

- Không chạy test, build, lint hay gate. Số dòng mã ở Z-2 đếm bằng cách bỏ dòng trống và chú thích, chưa đo bằng eslint.
- Mã sau 5B chưa có, chỉ đối chiếu SPEC và PLAN của 5B.
- Z-1: đường cấp hiện tại luôn gắn thuê bao cho `K2`. Chưa kiểm trên dữ liệu thật có tác vụ `K2` đang mở mà chưa gắn thuê bao hay không; mới thấy trong test.
- V-1: chưa truy hết các đường có thể tự kết thúc quyền sau khi kỳ hết hạn; chỉ xác nhận `markExpired` không đụng quyền.
- Chưa kiểm việc mua thêm khi workspace khác còn chỗ có làm lệch tiền đã giữ trong ngân sách của Request hay không.
- Chưa đọc BRD để tìm chỗ phải sửa theo `D25-40`. Tìm `BR-MF1-09a` trong các tệp chữ của `Docs` chỉ thấy ở `Figma UI-UX/API-Integration/catalog/errors.md`.
- Không mở tệp log của lượt Codex cho lát này.
