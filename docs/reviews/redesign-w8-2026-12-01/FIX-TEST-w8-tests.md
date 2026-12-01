# W8 TEST — test còn đỏ / ngoài quyền sửa

Skill đã đọc: Skill Preflight ở `PROGRESS-w8-tests.md` (debugging, TDD, executing-plans,
be-quick-check, verification-before-completion, incremental-implementation, git/worktrees,
dispatching-parallel-agents, Ponytail full).

## CI các mốc đã hoàn tất — trước rollback/repair1

| Mốc / run       | Hết đỏ nền | Còn đỏ nền | Tên mới | Trạng thái |
| --------------- | ---------- | ---------- | ------- | ---------- |
| T2 /46500977383 | 153        | 484        | 20      | failure    |
| T4 /46502873751 | 234        | 403        | 20      | failure    |
| T6 /46504878614 | 272        | 365        | 18      | failure    |

HTTP contract/integration-inband/e2e-smoke xanh ở cả3. Quality vẫn4 unit clock đỏ,
994 suites/10919 tests PASS. T6 mới18=14 lỗi T2 cast enum sai+4 unit ngoàiTEST.
T2 đã dừng, lưu patch và hoàn tác4 file trong cd1b9137; không đổi source/gate/assertion.
Các số trên không phải số đo sau rollback hoặc các repair f09b1ed0/afe61c5e/14adb604.
Chi tiết mọi tên/nhóm lỗi đầu/diff thông điệp ở `NOTE MD/CodexCron/w8-ci-ID/`.

T0 regression6, T1 regression7, T3 regression3 đã PASS trên PostgreSQL CI. Bốn ca
integration mới ở T0 đều đã PASS trong CI T6 (spend reply, lock race, invoice pool,
unit cost);4 tên mới còn ngoài scope sau khi loại lỗi T2 là unit clock, chưa chấp nhận đỏ.

9 case500 mua ghế có FK `seat_changes_request_id_fkey`: fake grant request chỉ ở Map,
không có row access_requests. Root fixture đã chứng minh, chưa có patch bảo toàn
custom term/IDs/outcomes bằng real flow; xem `pkg/t3.md`, không gọi đây là source bug.

## Quality T0 — CI 46490975786, job 142103350192

Job quality: **1 failed / 994 passed suites; 4 failed / 10919 passed tests**.
Lỗi trong `src/modules/requests/purchase-invoice/confirmation/purchase-invoice-confirmation.service.spec.ts`:

1. `PurchaseInvoiceConfirmationService (W3-05) › merges PRICE_QUANTITY_EXCEPTION mismatches and EXPECTED_AMOUNT into a single discrepancy case without duplicates`
2. `PurchaseInvoiceConfirmationService (W3-05) › opens EXPECTED_AMOUNT case when quantity/price match but net exceeds K2 threshold`
3. `PurchaseInvoiceConfirmationService (W3-05) › records poolFigures with inReview=false and opens no case when within threshold (including non-deductible tax)`
4. `PurchaseInvoiceConfirmationService (W3-05) › records expectedMinor=null, variance=actual, inReview=false and opens no case when expectation is missing`

Thông điệp: exact `poolFigures.varianceMonth` expected `2026-11-01`, received `2026-12-01`.
Vị trí assertion: spec:159,187,225,254. Service lấy `new Date()` tại :57;
`evaluatePoolExpectation` tính `firstOfMonth(businessDateAt(now, timeZone))` tại :94–102.
Spec không cố định đồng hồ cho các ca này, kỳ vọng tháng 11 cố định.

`git diff 07cd642b6..HEAD -- src/...` rỗng; T0 không đổi source/spec đó hoặc mock của nó.
Đây là nợ clock fixture ngoài quyền sửa TEST (`src/**` bị cấm, kể cả spec cạnh source),
**chưa phải bằng chứng sai nghiệp vụ service**. Hướng sửa cho làn sở hữu: cố định Date
ở tháng 11 phù hợp fixture, giữ nguyên exact assertion; không đổi expected thành tháng chạy.
Chưa sửa, chưa có Owner ký chấp nhận đỏ. Không tuyên bố `quality` xanh.

Log job thô lưu ngoài repo tại `NOTE MD/CodexCron/w8-t0-quality-job.log`;
gh run view chặn đọc log khi run chưa kết thúc, đã lấy job log hoàn tất qua GitHub API.
Không chạy unit này local vì Owner chỉ cho chạy spec của file đã sửa.

Full test chỉ chạy trên CI GitHub. Tập integration còn lại sẽ bổ sung sau khi ba shard hoàn tất.

## T0 — so toàn run đã hoàn tất

`46490975786`: 81 tên nền hết đỏ, 556 tên nền còn đỏ, 8 tên mới toàn run.
Trong đó integration có 560 tên đỏ = 556 nền + 4 tên mới sau đây; 4 unit mới đã liệt kê trên.
Không coi các mục này là đã được Owner chấp nhận hoặc đã sửa xanh.

| File / test mới                                                                                                                                                                              | Lỗi đầu                              | Phân tích / xử lý                                                                                                                                                           |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `requests/spend-batch-reply-note.integration-spec.ts` — `§7.10 E: does not insert reply when item is STOPPED by budget, then succeeds with one reply when budget fits`                       | `DepartmentItAdminLimitReachedError` | T0 làm seed chiếm 1 phòng. Fixture tạo phòng qua service gán IT rồi gán lại SQL. Đã bỏ đối số IT dư, giữ SQL fixture; chờ CI xác minh.                                      |
| `licensing/grant-block-lock-order.integration-spec.ts` — `never deadlocks (0 x 40P01) across 20 concurrent personal grant and block-announcement runs for the same employee`                 | timeout 30000 ms                     | Không có bằng chứng deadlock từ thông điệp này. Giữ 20 vòng và timeout; T3 rà setup nặng và hai run để phân loại, không nới kiểm tra.                                       |
| `requests/purchase-invoice-pool-variance.integration-spec.ts` — `computes POOL_TOP_UP expected figures for REQUEST invoices and leaves K1/K4 poolFigures as null`                            | expected 201, got 409                | Chưa có error.code; fixture đặt end_date 30/11 nhưng chạy 01/12 là nghi vấn, chưa chốt nguyên nhân. T5 phải đọc thêm/thu code, không đổi expectation.                       |
| `organization/unit-only-cost-attribution.integration-spec.ts` — `refuses to retire a department while it owns an open service account, naming it, and retires it once the account has ended` | totalMembers expected 0, actual 1    | Test giả 01/12, placement tạo theo ngày thật 01/12 rồi valid_to=valid_from+1 thành 02/12, nên vẫn có thành viên. T6 phải sửa ngày fixture về trước ngày giả, giữ assertion. |

Chi tiết 556 tên và nhóm theo thông điệp đầu: `NOTE MD/CodexCron/w8-ci-46490975786/remaining.txt`
và `remaining-groups.json`. 65 tên có 4 dòng lỗi khác nền, lưu `message-changes.json`.
Phân loại mọi dòng sẽ cập nhật theo T1–T6; chưa gọi bất kỳ test chưa rà là lỗi source.

## Owner duyệt 02/12 — D-8, D-14, D-20

Nguồn: coordinator 02/12, QĐ-118d/e/f/g. Chỉ sửa kỳ vọng quyền đã được duyệt;
assertion dữ liệu, audit, validation, concurrency còn nguyên. Một dòng cho mỗi ca bàn giao đổi.

| File / ca | Thay đổi | Căn cứ |
| --- | --- | --- |
| it-handover-http / refuses another IT Admin… | IT403 AUTHORIZATION.FORBIDDEN; SA thực thi, giữ counts/state | QĐ-118f, service:55 |
| it-handover-http / writes the Audit Trail… | actor SA, giữ toàn bộ audit và notice assertion | QĐ-118f |
| it-handover-http / lets another IT Admin…blocked | actor SA200, giữ holders0 | QĐ-118f |
| it-handover-http / refuses the one who is not an IT Admin… | actor SA để tới validation; giữ422/409 và code | QĐ-118f |
| it-handover-http / X-IT-R3 | actor SA; target bị block vẫn422 | QĐ-118f |
| it-handover-http / is the IT Admin’s alone… | IT403 AUTHORIZATION.FORBIDDEN, SA200; missing source do SA404 | QĐ-118f |
| it-handover-http / departure that was cancelled | actor SA; giữ409 SOURCE_CANCELLED | QĐ-118f |
| it-handover-http / tells every IT Admin…block moment | actor SA; pending recipients chính xác SA; giữ idempotency/payload/no notice after done | QĐ-118f, notifier:367 |
| it-handover-http / keeps the item when the transfer is recorded… | IT403 AUTHORIZATION.FORBIDDEN; SA200, giữ item/state/audit | QĐ-118f |
| it-handover-http / lets any IT Admin…effective day | SA200 và recipients SA, giữ counts/payload | QĐ-118f |
| it-handover-http / transfer that was cancelled | actor SA; giữ409 SOURCE_CANCELLED | QĐ-118f |
| provisioning-grant-http / P-DES positive fixture | primary a1 chính là actor IT1; request department khớp P-DES; không đổi assertion | QĐ-118d/g, Owner D-14 |
| provisioning-grant-http / AC-2 two IT Admins | IT thứ hai có phòng và beneficiary riêng, cùng pool; giữ201/409/capacity/taskcount | QĐ-118d/g |
| provisioning-grant-http / P-NOIT US-01-11 AC-4 | giữ thiếu IT; thay general queue201 cũ bằng403 NOT_IN_CHARGE và zero writes | QĐ-118d/g, Owner cho ca khác khớp QĐ-118* |
| purchase-invoice-confirmation.service.spec / 11 unit cases | fake clock15/11/2026, restore sau ca; giữ varianceMonth/assertion | Owner D-8; unit11/11PASS |

T7 xóa đúng16 ca đã duyệt; không gọi xóa test là sửa fixture hoặc hết đỏ tự nhiên.
Đếm trước/sau và các ca giữ ở `pkg/t7.md`, tên đầy đủ ngoài repo ở `w8-t7-counts.json`.

D-23: HTTP role guard returns AUTHORIZATION.FORBIDDEN before the service FORBIDDEN reason; the three denial assertions use the wire code (controller:24,70,95).

| File / ca | Thay đổi | Căn cứ |
| --- | --- | --- |
| provisioning-grant-http / does not queue the grant of the own request… | QĐ-118h cho201 với gate GRANTABLE, kiểm claimedBy, thêm đúng1task/assignment, audit selfExecuted và notice SA; bỏ kỳ vọng403 theo QĐ-77m đã thay | QĐ-118h, Owner02/12 D-14 cho các ca QĐ-118*, D-24 |

| File / ca | Thay đổi | Căn cứ |
| --- | --- | --- |
| provisioning-decision-http / QĐ-77m an IT Admin does not decide for themselves while another can… | primary IT1 còn dùng được, a1 được SA chỉ định đúng phòng; self close/retry200 trên hai task, audit selfExecuted và notice SA; bỏ403 cũ | QĐ-118h thay QĐ-77m; Owner D-14; D-26 |
| provisioning-decision-http / QĐ-77m when no other IT Admin can act… | a1 có appointment trước khi primary locked; giữ ba status và audit, thêm1notice SA mỗi task; title không còn nói điều kiện chỉ khi không có IT khác | QĐ-118e/h; D-26 |

| File / ca | Thay đổi | Căn cứ |
| --- | --- | --- |
| provisioning-queue-http / an IT Admin not in charge takes the task… | primary thật thực thi, thêm IT ngoài scope403 NOT_IN_CHARGE; giữ evidence/audit/default/actor | QĐ-118d, D-27 |
| provisioning-queue-http / queue by default…general one | tách MINE/ALL đọc với quyền làm; P-NOIT có task dựng qua appointment rồi gỡ, awaiting=true/actors=[]; GENERAL422 | QĐ-118d/e bỏ hàng chung nhưng giữ đọc, D-27 |
| provisioning-queue-http / primary has left…general queue | không tự cho IT khác làm; claim/grant403 trước appointment, sau chỉ định mới200/201; default/audit lịch sử giữ | QĐ-118d/e, D-27 |
| provisioning-queue-http / QĐ-77m an IT Admin cannot work their own task… | primary tự thực thi đủ gate, ngoài scope claim/complete/fail403; audit selfExecuted và đúng1notice SA, bỏ khóa toàn bộ IT để lách premise cũ | QĐ-118h, D-27 |

| File / ca | Thay đổi | Căn cứ |
| --- | --- | --- |
| application-responsibility-http / lets the responsible IT Admin hand… | SA thực thi và audit role SA; IT former owner403; giữ before/after/target | QĐ-118f/l, D-28 |
| application-responsibility-http / refuses another IT Admin…not working target | negative IT403 giữ; SA gọi validation422 thay actor IT cũ | QĐ-118f/l, D-28 |
| application-responsibility-http / responsible account locked…any IT takes | IT403 giữ, SA chỉ định target200; needsResponsible/read assertions giữ | QĐ-118f/l, D-28 |
| application-responsibility-http / departed responsible…another takes | SA thay người phụ trách; leaver vẫn422, trạng thái/read giữ | QĐ-118f/l, D-28 |
| application-responsibility-http / hands to one already responsible… | SA gọi no-op; changed=false và zero audit giữ | QĐ-118f/l, D-28 |
| application-responsibility-http / two IT Admins take at once… | giữ lock/waiters; cả hai403 mã policy, responsible null/zero audit vì IT không có quyền tự nhận | QĐ-118f/l, D-28 |
| ghost-seat-g2-reclaim / an IT Admin not in charge reclaims… | ngoài phạm vi403 NOT_IN_CHARGE/zero task/OPEN; primary mới reclaim200; giữ reason/task shape, byInCharge=true đúng actor | QĐ-118d/g, D-29 |

| File / ca | Thay đổi | Căn cứ |
| --- | --- | --- |
| grant-self-claim / still refuses IT who is person the seat is for… | Request thật được head khác APPROVE giữ nguyên; own là primary đúng phòng trong ca và restore finally;201/1task/audit selfExecuted/1notice SA | QĐ-118h, OwnerD-14, D-31 |
| provisioning-revocation-open / refused while another usable IT can… | own thật là primary, tự mở200 qua facade/created=true, thêm1task, auditself và notice SA; manager dùng seat riêng | QĐ-118h, D-31 |
| provisioning-revocation-open / may ask when no other IT can… | K1 self vẫncreated/auditself, thêm notice SA; không khóa mọi account và SA để dựng tiền đề cũ | QĐ-118h, D-31 |

Review cleanup không đổi kỳ vọng: tám appointment có end finally, hai ca grant IT2 có
appointment cục bộ thay beforeAll. G2 task đọc bằng worldIT giữ nguyên mọi payload assertion.

## Vòng R2 (02/12, 149 tên còn đỏ) — kỳ vọng đổi theo luật hiện hành

Mỗi dòng là một ca B (nguồn và QĐ khớp, kỳ vọng cũ là luật cũ). Ca A (fixture) chỉ gán IT phụ trách/người chỉ định hoặc dựng lại dữ liệu theo W3, không đổi assertion; chúng nằm ở commit của từng nhóm.

| File / ca | Thay đổi | Căn cứ |
| --- | --- | --- |
| provisioning-grant-http / AC-1 | bỏ `inGeneralQueue: false` khỏi `toMatchObject` (trường đã bỏ khỏi wire) | QĐ-118d |
| licensing-provisioning-task-read-contracts / summary keys | `SUMMARY_KEYS`: bỏ `inGeneralQueue`, thêm `awaitingItAdmin`, `actingItAdmins` | QĐ-118d, QĐ-118e, QĐ-118g |
| provisioning-revocation-open / opens the task in the queue of the IT Admin in charge | `inGeneralQueue:false` -> `awaitingItAdmin:false` + `actingItAdmins` chứa IT phụ trách | QĐ-118d |
| provisioning-revocation-read-contracts / AC-19 listTerminatingAccess | `subscriptionId: null` cho quyền K1 | QĐ-115m |
| provisioning-revocation-complete / K1 (4 ca) | đọc quyền K1 theo `planId`; `freeSeats` K1 = null; `listTerminatingAccess.subscriptionId = null` | QĐ-115m |
| provisioning-revocation-complete / người bị thu hồi là IT Admin | `ANOTHER_IT_ADMIN_NEEDED` -> 403 `PROVISIONING.NOT_IN_CHARGE`; thêm nửa IT phụ trách tự thực thi (200) | QĐ-118d, QĐ-118h (thay QĐ-77m) |
| provisioning-department-and-role / SoD-5 (2 ca) | không phụ trách -> 403 `NOT_IN_CHARGE`; phụ trách -> tự thực thi, audit `selfExecuted`, đúng 1 notice gửi Super Admin; bỏ spy `countUsableItAdminsExcept` | QĐ-118d, QĐ-118h |
| license-assignment-revocation / K1 + stock summary | K1 đọc theo `planId`; stock-summary không có dòng K1 (`items=[]`) | QĐ-115m |
| stock-summary (5 ca) | tổng 4 plan (không K1), trang `[2,2]`, `mine` 3 và 4, logo gắn plan K2; xóa ca HOLDERS | QĐ-115m |
| k4-key-pool-grant / key promised | lượt cấp thứ hai không `purchase` -> 404 `SUBSCRIPTION.NOT_FOUND`; mua khóa không tăng `purchased_quantity` của thuê bao K4 | doc API provisioning-grant.md:398-399, P20 |
| department-software-proposals-http / proposing | người nhận = Super Admin khi phòng không có IT phụ trách | QĐ-118g |
| devices-stop-request / any IT Admin completes | IT phụ trách hoàn tất; IT khác 403 `DEVICE_STOP_REQUEST.NOT_IN_CHARGE` | QĐ-118d |
| devices-stop-request / FX-T9c (2 ca) | không IT phụ trách -> chỉ Super Admin được báo; IT tự xin máy mình -> Super Admin | QĐ-118g |
| vendor-account-review-notices (3 ca) | người nhận = Super Admin khi IT phụ trách ứng dụng không dùng được hoặc không có ứng dụng | QĐ-118g, QĐ-118f |
| saas-issue-department / not in charge | đọc `scope=all` còn; `moveIssue` bởi IT không phụ trách 403 `SAAS_ISSUE.NOT_IN_CHARGE`, IT phụ trách 200 | QĐ-118d, QĐ-118g |
| saas-issue-handling / IT Admin not in charge | viết lại: IT khác 403 `SAAS_ISSUE.NOT_IN_CHARGE`, IT phụ trách xử lý, bản ghi `onBehalfOf: null` | QĐ-118d, QĐ-118g (Owner 02/12 tối) |
| assessment-queue / department nobody is in charge of | viết lại: phòng không IT phụ trách không vào hàng của IT nào (`itemOf` undefined) | QĐ-118d (Owner 02/12 tối) |
| assessment-queue / stale row | IT làm thay tạm do SA chỉ định hoàn tất giữa lúc đọc và thao tác | QĐ-118e |
| access-request-new-software / filled by an IT Admin | IT ngoài phạm vi 403 `ACCESS_REQUEST.ASSESSMENT_NOT_IN_CHARGE`; sau khi SA chỉ định làm thay tạm thì lưu/hoàn tất, `actingForAssignee: true` | QĐ-118d, QĐ-118e |
| departure-vendor-admins / [49][50] | `VENDOR_ADMINS_BELOW_MINIMUM` không còn phát lúc chặn; thay bằng `WORKSPACE_ADMIN_NOT_WORKING` gửi IT phụ trách workspace (một lần mỗi workspace), `workingAdminCount` 0 hoặc 1 | QĐ-110k, QĐ-117e, QĐ-118f |
| department-contract-http / wire (2 ca) | thêm `itCoverage`, `itSubstitute` vào wire phòng | QĐ-118e |
| seat-baseline-contracts / findSeatTarget (2 ca) | thêm sáu khóa của target (`keyBinding`, `monthlyUnitPriceMinor`, ...) vào `toEqual` | QĐ-115d/e/g/q |
| seat-baseline-contracts / no quantity | dùng thuê bao nháp của plan K2 (K1 không có thuê bao) | QĐ-115m |
| shared-pool-subscription-http / perpetual | `COMMITMENT_TERM_NOT_ALLOWED` -> `PERPETUAL_IS_LICENSE_LOT` | QĐ-115n |
| shared-pool-subscription-http / K1 | khai K1 -> 422 `K1_HAS_NO_SUBSCRIPTION` | QĐ-115m |
| shared-pool-subscription-http / cycle | QUARTERLY/OTHER -> 422 `VALIDATION_ERROR` | QĐ-115o |
| shared-pool-subscription-http / person who answers | PATCH `responsibleItAdminEmployeeId` -> 422; gán bằng route SA `responsible-it-admin` | QĐ-118f |
| seat-guards-http / [85][86] | viết lại qua sổ cái: `seat-corrections` bị 409 `SEAT_LEDGER.BELOW_OCCUPANCY`; cách đếm (hỏng/đã hết/thuê bao khác/bắt đầu sau) giữ nguyên | QĐ-115f; spec ledger chưa phủ cách đếm |
| seat-guards-http / [90] | bỏ `responsibleItAdminEmployeeId` khỏi body PATCH | QĐ-118f |
| devices-lifecycle / H17 | đổi người giữ chỉ cần IT phụ trách phòng người đang giữ; IT chỉ phụ trách phòng người nhận bị 403; làm thay tạm phòng người giữ | QĐ-118i |
| provisioning-pool-purchase / K1 (2 ca) | mua seat K1 không tăng quantity (so với giá trị trước) | QĐ-115m |

### Số `it(` trước/sau (ca xóa hoặc viết lại, Owner duyệt 02/12 tối)

| File | Trước | Sau | Ghi chú |
| --- | --- | --- | --- |
| seat-guards-http | 12 | 9 | xóa [84][87][88]; [85][86] viết lại qua sổ cái |
| shared-pool-subscription-http | 15 | 11 | xóa [120][123][124][125]; [117][121] viết lại |
| subscription-vendor-admins-http | 13 | 10 | xóa [21][22][25] |
| subscription-owner-and-milestone-http | 10 | 9 | xóa [139] |
| department-software-list-http | 14 | 13 | xóa [66]; [67] viết lại (cùng một IT phụ trách gửi hai request) |
| stock-summary | 13 | 12 | xóa [26] |
| saas-issue-handling | 13 | 13 | [113] viết lại |
| assessment-queue | 17 | 17 | [127] viết lại |

Đếm bằng `grep -cE "^\s*it(\.each)?\(|^\s*it\.each"` trên `46a8fe8a4` và trên HEAD của nhánh. Tổng xóa 13 ca (đúng danh sách Owner), viết lại 5 ca [85][86][67][113][127].

Ghi chú di chuyển: `access-request-new-software` 43 -> 42 `it(` và thêm `access-request-assessor-in-charge.integration-spec.ts` (1 `it`): ca "IT làm thay tạm điền đánh giá" chuyển sang file riêng vì file cũ chạm trần 800 dòng của gate `test-size`; nội dung ca viết lại theo QĐ-118d/e (ở bảng trên).

## Vòng R3 (02/12, Sonnet) — review Opus r2 (`pkg/review-opus-r2.md`)

Mỗi dòng là một thay đổi kỳ vọng hoặc ca; ca A (fixture) không đổi assertion. Căn cứ chi tiết ở `OVERNIGHT-DECISIONS-w8-tests.md` D-39..D-41.

| File / ca | Thay đổi | Căn cứ |
| --- | --- | --- |
| provisioning-pool-purchase / G9-04 và X-IT.7 (S-4) | K1: đọc thẳng `subscriptions.purchased_quantity` (kỳ vọng 5 trước và sau) và số dòng `seat_changes` không đổi; `quantityOf` (seat-usage) luôn null với K1 nên assertion cũ vô nghĩa | QĐ-115m, review I-1 |
| assignment-tx.spec (unit) / R3-I-2 | F-6 thành `it.each` hai dòng, thêm dòng: kỳ sau không có dòng của plan hỏi mà khóa trả dòng plan khác ⟹ `NEXT_PERIOD_SEATS`, không mua seat, không carry; thấy đỏ trước khi sửa `assignment.service.ts` | QĐ-115c, QĐ-116ag, review I-2 |
| pool-grant-avoided-cost / "R-E06 K2 ... 14/07" | thay bằng `pool-grant-avoided-cost-real` "K2 from the stock of the pool": Request thật qua gate thật, số = cam kết của năm cấp ÷ 1 người, `months` null, `unit_minor = amount_minor`; công thức cũ (6 tháng × 1500) là luật cũ | QĐ-116as, QĐ-120e(2), D-38 |
| pool-grant-avoided-cost / "R-E06: nothing is recorded for a grant with a purchase ..." | thay bằng `pool-grant-avoided-cost-real` "the grant taken from the stock records once ..." (R1 từ kho đúng 1 hàng kể cả hoàn tất lần hai; R2 có `purchase` không ghi) trên Request thật, nên `seat_changes.request_id` đúng nghĩa | QĐ-116as, D-38 |
| k4-key-pool-grant / "BR-MF1-09c" | thay bằng hai ca ở `pool-grant-avoided-cost-real` (K4): lô cũ giá 5 000 000, một khóa, từ kho ⟹ một hàng 5000000; khóa mua cho chính Request ⟹ không ghi | QĐ-116as, QĐ-120e(2), D-38 |
| pool-grant-avoided-cost-real / K2 vắt năm | ca mới: Request duyệt trong `h.year`, cấp ngày 12/01 năm sau ⟹ không có cam kết của năm cấp ⟹ không ghi | QĐ-116as ("phần năm nay"), D-39 |
| provisioning-revocation-complete / K1 (5 assert) | thêm số quyền K1 còn hiệu lực theo `planId` (`activeOnly`): 1 khi còn giữ chỗ (khóa tài khoản, chưa hoàn tất, còn tới hết kỳ trả), 0 khi đã cắt sớm hoặc hết hạn hôm nay (HOLDING: `valid_until > today`) | QĐ-115m, review M-2 |
| commitment-release-by-day / M-10 và "15/06, 15/07 và 15/08" | bước cấp bọc `onBusinessDay` (20/03 và 15/06 của `h.year`) để cấp không trước ngày duyệt; công thức kỳ vọng giữ nguyên | review M-4 |
| k4-key-pool-grant / "a key promised to an open grant" | thêm assert dương: task ghi `purchase_kind = KEY_PURCHASE` và `purchased_at`, kho vẫn một khóa (khóa mua đến bằng import) | review M-5 |

### Số `it(` trước/sau (R3)

| File | Trước | Sau | Ghi chú |
| --- | --- | --- | --- |
| pool-grant-avoided-cost | 5 | 3 | xóa hai ca K2 (đã thay ở spec `-real`); giữ K1, S1-04, P0-05 trên gate giả |
| k4-key-pool-grant | 9 | 8 | xóa BR-MF1-09c (đã thay ở spec `-real`) |
| pool-grant-avoided-cost-real (mới) | 0 | 5 | K2 từ kho, K2 vắt năm, K2 mua thêm + hoàn tất hai lần, K4 từ kho, K4 khóa mua |
| assignment-tx.spec (unit; `it.each` thay `it`, vì gate module-layout giới hạn 400 dòng và 25 file một thư mục) | 6 | 6 (7 ca) | thêm ca R3-I-2 vào F-6 |
| provisioning-pool-purchase, provisioning-revocation-complete, commitment-release-by-day | 14, 18, 15 | 14, 18, 15 | chỉ thêm assert |

Đếm bằng `grep -cE "^\s*it(\.each)?\("` trên `0602e887a` và trên HEAD của nhánh.
