# Review làn SEED đợt 8 — Opus r1 (01/12/2026)

Phạm vi: `git diff 07cd642b6 9981de668` trên `feat/w8-seed` (136 tệp). Chỉ đọc, không chạy test (chỉ đọc log CI có sẵn).
Skill đã đọc: `agent-skills:code-review-and-quality` (khung review 5 trục, nhãn mức độ), `superpowers:verification-before-completion`
(chỉ khẳng định điều có bằng chứng; flow chưa chạy được ghi là "dự đoán tĩnh").

Bằng chứng đã kiểm: CI run `46587493911` (head `a6843ed4e`, khác HEAD chỉ một tệp `PROGRESS`): `seed.integration`, `seed-rerun`
(215 s), `seed-calendar`, `seed-bootstrap` **PASS**; `integration-inband` (gồm `_serial/seed-check-runtime`) success; job `quality` đỏ do
`purchase-invoice-confirmation.service.spec.ts` (lệch tháng, không thuộc làn seed). Flows **không** được CI nào chạy trên nhánh này
(nightly checkout `ref: dev`, D-32 đúng).

## Kết luận

**Gộp được vào `int/redesign-w8`** (không có Critical: không SQL ghi bảng nghiệp vụ, không đổi `src/modules` ngoài chuỗi literal được
ERRATA 10 cho phép, seed thật và 4 spec tích hợp seed xanh trên CI). **Chưa sẵn sàng cho PR `int → dev`** cho tới khi xử lý 7 mục
Important dưới đây — nặng nhất là I-1 (danh sách flow hỏng trên v5 dài hơn nhiều so với D-32) và I-2 (đề xuất `RETURNED` của DES nằm
trong kỳ đã khóa, demo "sửa gửi lại" chết).

## 1. Tuân thủ luật (API/service, vai, phạm vi phòng, ngày, ID)

- `grep $executeRaw|$queryRaw|INSERT|UPDATE|prisma.<model>.<write>` trong `src/cli/seed/**` (không tính spec): **rỗng**. Ghi trực tiếp
  duy nhất là `DemoAccountsApi.lockBudgetCycle` (đã có, được ghi ở `seed.md`, audit `DEMO_DATASET.BUDGET_CYCLE_LOCKED`), nay được gọi
  thêm ở `steps/budget.steps.ts` (`headlessResult`) cho ITO — cùng ngoại lệ, chấp nhận.
- `src/modules/**`: chỉ `demo-accounts.api.spec.ts` đổi literal `shared-demo-v4`→`v5` (ERRATA 10). Không nhánh test-only.
- Phạm vi IT (QĐ-118d/e/g): mọi thao tác IT lấy `departmentOf(request.department.code).itAdmin` (`request-actions.ts:334-335`,
  `cancelForDeparture`, `openAbruptRevocations`); v5 không dùng `grantedBy` và `departmentSubstitutes: []`. Guard API thật chặn sai vai;
  lượt seed thật exit 0 là bằng chứng. Một vai mỗi tài khoản: NV-CEO `EMPLOYEE` → `SPENDING_APPROVER` qua bước vai (như v4, spec kiểm).
- Ngày tuyệt đối trong code thêm mới: chỉ ở spec/README. ID giả: chỉ trong spec.

## 2. Bảng finding

| # | Mức | Nhãn | Vị trí | Trigger / mô tả | Sửa tối thiểu |
| --- | --- | --- | --- | --- | --- |
| I-1 | Important | hiện tại (dự đoán tĩnh) | `test/flows/*` (mục 4) | D-32 chỉ nêu 3 flow; thực tế ≥ 8 tệp sẽ đỏ khi chạy trên v5: người v4 (`NV-NEW1`, `NV-ITOH`, `NV-DEP`, `NV-INT1`), gói v4 (`Mailchimp Standard`), SQL theo `p.name = 'Jira Standard'` (tên gói v5 là `Standard`), Request trùng gói đang mở (ENG1·Figma R06, ENG2·ChatGPT Plus R25), Figma năm 18 ghế của v4. PLAN S5: "flow không dựng được ⟹ báo" — báo cáo thiếu. | Sửa theo danh sách mục 4 hoặc ghi đủ vào D-32 để Owner quyết |
| I-2 | Important | hiện tại | `fixture/shared-demo-v5/finance.ts:57-63`; `steps/budget.steps.ts:249-265` | DES `PROPOSAL_RETURNED` ở năm Y+1; seed khóa kỳ Y+1 (deadline = D0−1, `seed-calendar.integration-spec.ts:147-151`) để gửi phiên bản FIN/ITO. `POST /budget-proposals/:id/resubmission` → `ProposalSender.send` → `requireOpenCycle` → 409 `BUDGET_CYCLE.LOCKED` (`proposal-sender.service.ts:52-56,71`). Ca demo "DESH sửa gửi lại" (SEED-TABLE §3.9) không làm được. | Đặt đề xuất `RETURNED` vào kỳ Y+2 (đang mở), hoặc ghi rõ ở README là chỉ xem |
| I-3 | Important | hiện tại | `steps/collector.steps.ts:92-107`; `seed-rerun.integration-spec.ts` | PLAN §2 mục 9 + S5: lượt 2 exit 2 **kể cả qua nửa đêm**, có ca đồng hồ giả. Không có ca nào được thêm. Và hành vi thật trái luật: ngày D0+1 `hasToday` sai ⟹ máy SV-LT-001/002 enroll lại và gửi usage ⟹ exit 0 (seed.md "Chạy ngày kế tiếp" vẫn mô tả việc ghi thêm). | Owner chọn: (a) collector `present` khi đã có usage bất kỳ ngày nào ≥ D0; hoặc (b) sửa PLAN §2.9. Rồi thêm ca qua nửa đêm vào `seed-rerun`/`seed-calendar` |
| I-4 | Important | hiện tại | `seed-rerun.integration-spec.ts:23-58` | ERRATA 11: S5 kiểm mọi dòng §6 do S0–S3 sinh. Thiếu: thiết bị **theo trạng thái** (chỉ tổng 9), `POL-MF1` có `1.2-08`/`1.7-08`, Request có `replyNote` ≥ 1, ≤ 8 Request/người/tuần, ngày kết thúc nhỏ nhất ≥ floor với hai D0. Không nới (tốt) nhưng chưa đủ. | Thêm 5 truy vấn vào `datasetCounts` |
| I-5 | Important | hiện tại | `fixture/shared-demo-v5/catalog.ts:77-91`; `steps/catalog.steps.ts:295-306`; `shared-demo-v5-catalog.spec.ts:62-65` | SEED-TABLE §0: mọi thuê bao kết thúc ≥ `max(30/12/2026, D0+45)`. Thuê bao tháng có `endDate = 31/12/Y` khi `D0+renewalInDays` chưa qua năm: seed 01/12 ⟹ kết thúc 31/12 < D0+45 (15/01/2027). Spec mang tên "end date at or after the fixed floor" chỉ kiểm `termMonths ≥ 1` (rỗng); spec "kept seats" khai bảng `kept` rồi không dùng. `renewalInDays: 20` (Zoom 5) cùng `noticePeriodDays: 30` cũng làm điểm điều chỉnh đã qua — trái Q-S6 A ("cửa sổ đang mở không seed") và §3.13 "cửa sổ chưa mở" (kế thừa v4). | Kéo `endDate`/`renewalInDays` ≥ D0+45 hoặc ghi Owner chấp nhận; sửa hai spec cho kiểm thật |
| I-6 | Important | hiện tại | `seed-steps.ts:60-74`; README v5 mục "Không dựng được" | Dòng SEED-TABLE bị bỏ **im lặng** (không phải "không dựng được", không có D-n): đèn kỳ chốt ENG/DES/FIN/ITO (§3.9, `demo.budget-reviews`), phiên bản `CHANGES_REQUESTED` lịch sử (§3.9; stage `VERSION_RETURNED` có sẵn trong engine), điều chỉnh SBF-11 `DRAFT`/`SENT` (§3.9, `demo.budget-adjustments`), ứng dụng đã ngừng (§3.12, `catalog.retirement` generic, chỉ cần `retiredApplications`). Hóa đơn/hợp đồng/thẻ AI chờ S4 thì đã ghi. `seed.md` xóa câu về đèn thay vì ghi là thiếu. | Thêm D-n + dòng README; ưu tiên làm `catalog.retirement`, `VERSION_RETURNED` (rẻ) |
| I-7 | Important | hiện tại | `docs/.../OVERNIGHT-DECISIONS-w8-seed.md` D-32; logsSeed mục 6 | Báo cáo nói "flows đã hỏng/skip trên dev trước nhánh này" cho cả 3 tệp; với `mf1-request-contract` lý do ghi sai ("Cổng Nhân sự không có trong v5" — gói `Truy cập Cổng Nhân sự` **có**, `catalog.ts:64-73`); lỗi thật là `NV-ITOH` và `Mailchimp`. | Sửa D-32 theo mục 4 |
| M-1 | Minor | lý thuyết | `scripts/dev/seed-local.mjs:65-69,197-207` | `--reset` bỏ bước gõ tên DB; chốt "installation phải ghi `LOCAL_TEST`" chỉ áp khi `check` exit 2. Khi `check` exit 1 (schema hỏng) mà mật khẩu đúng, `--reset` xóa luôn — đúng ca chú thích dòng 190 lo (loopback là tunnel tới DB chung). Trước đây người phải gõ tên. | Với `autoReset`, từ chối khi `checked.code === 1` (bắt `--confirm-reset` gõ tay) |
| M-2 | Minor | hiện tại | `seed-local.mjs` | Q-S4 phương án A ghi "in tên DB 3 giây trước khi xóa": có in (dòng 187-189) nhưng không chờ. Test S6a không có ca `NODE_ENV≠development` riêng cho `--reset` (dựa ca chung). | Thêm delay 3 s (tiêm được) + một ca test |
| M-3 | Minor | lý thuyết | `steps/request.steps.ts:181` | `hasLaterPhase` trả `present` mọi khi không còn bước, kể cả lượt 1 chưa tới đích của pha 1 (ví dụ R41 bị kẹt trước `AWAITING_SPEND_DECISION`) ⟹ che `conflict`. | Chỉ `present` khi trạng thái hiện tại nằm sau đích pha 1 |
| M-4 | Minor | hiện tại | `seed-steps.ts:60-74`; `steps/demo.steps.ts:334-367` | v4 đã xóa nhưng các bước chỉ chạy được với dữ liệu v4 (Postman/R33, DEMO-8/11/14…) vẫn nằm trong `src` và bị lọc bằng `V4_ONLY_STEPS` — code chết mang tên dữ liệu không còn. | S4 lấy lại hoặc ghi Prompt 4+6 xóa |
| M-5 | Minor | hiện tại | README v5 dòng "NV-FIN2 nghỉ `+14` ngày"; "R46, R47 (gói `DEVICE_KEY`…)"; `seed.md` "Chạy ngày kế tiếp" | Lệch code: FIN2 = 10 **ngày làm việc** (`usage.ts:76`, SEED-TABLE "D0+10"); R46/R47 không dựng được vì luật rút, không phải `DEVICE_KEY`; DEMO-14/LT003/"tháng 10" là của v4. Tên NV-DES4 trong fixture "Nguyễn Anh Khôi" ≠ SEED-TABLE "Đặng Quốc Huy" (theo D-1, ghi rõ). | Sửa chữ |
| M-6 | Minor | hiện tại | `test/flows/mf3-transfer.flow-spec.ts:43`, `mf5-ghost-seat.flow-spec.ts:135`, `mf2-*.flow-spec.ts` đầu tệp | Đổi tên cơ học làm chú thích sai sự thật ("NV-ENG4 to IT", "NV-ENG4 is not a person of the dataset", "1Password, Postman", "NV-OFF1", "NV-DES11"). | Sửa chú thích khi viết lại flow |

Không có finding Critical.

## 3. Phán quyết từng tuyên bố "không dựng được qua API"

| D-n | Tuyên bố | Lần nguồn | Phán quyết |
| --- | --- | --- | --- |
| D-14 | `BASELINE_NO_HEAD` chỉ job hạn nộp ghi | `grep BASELINE_NO_HEAD src/modules`: chỉ enum/DTO/đọc; `cycle-deadline.service.ts:136-172` chỉ gửi thông báo; `version-baseline-creation.service.ts:67` ghi `BASELINE_NO_PROPOSAL` | **Đúng là không dựng được, lý do sai**: **không nơi nào** ghi giá trị này (kể cả job) ⟹ ứng viên trạng thái ma cho Prompt 4+6. Dùng `BASELINE_NO_PROPOSAL` là đường hợp lệ duy nhất. |
| D-18 | Số audit ghi đè 3 không đạt (thành 5) | `checklist.policy.ts:124` (APPROVE + câu "Không" ⟹ `HAS_NO`); `policy-cross-check.policy.ts:34-48` (FAIL + YES chưa xác nhận ⟹ chặn); `heldPlansOf` chỉ đọc assignment `PERSONAL` đang hiệu lực (`assignment.repo.ts:493-521`) | **Đúng một phần**: luật "duyệt người giữ cùng nhóm ⟹ luôn một audit mỗi bước" đúng. Nhưng "3 không đạt" **sai**: hai audit của R35 (do R30 GitHub) tránh được bằng thứ tự pha — duyệt đủ hai bước của R30 và R35 **trước** khi cấp ghế nào (engine đã có `phase`). Lane chưa thử. Lý thuyết, Minor. |
| D-20 | `AWAITING_IT_CLOSE` của Request đơn không dựng được | `withdrawal.policy.ts:53-81,98-108` (người gửi chỉ rút trước quyết định đầu; `EXECUTING` ⟹ `WITHDRAWAL_AFTER_DECISION`; trưởng phòng chỉ ở `NOT_SUBMITTED/BLOCKED/RESERVE_CONFIRMATION`); `withdrawal-writer.service.ts:33-60` chỉ tới được khi task `FAILED` | **Đúng** (hiện tại). Đường dòng nhóm có (task `FAILED` mở do IT `reportFailure`, `provisioning.service.ts:208-221`) nhưng ERRATA 13 không tính là R46/R47; lane không thử — tùy chọn. |
| D-21 | `RETRY_SCHEDULED` chỉ do connector | `failure.policy.ts:53-55`, `provisioning-failure.service.ts:56` (`NOT_CONNECTOR`); `LicensingApi.recordProvisioningFailure` **không có caller HTTP** | **Đúng**. Gợi ý: R30 dùng task `FAILED` mở (IT `reportFailure`) để hàng lỗi của ITA1 có dữ liệu, thay vì hai `IN_PROGRESS`. |
| D-24 | Nguồn usage Slack/Zoom bị `COMMUNICATION_APP` | `vendor-source.policy.ts:122-131`; cờ suy từ `functionalGroup.systemKey === 'COMMUNICATION'` (`application.repo.ts:31,289,349`); không API bật thu thập | **Đúng**. Đường duy nhất là đổi nhóm của Slack/Zoom — làm hỏng ca đối chiếu X2, nên đổi sang FIN1·Jira / CEO·Figma là hợp lý. |
| D-27 | R36 (Office như Request) không dựng được | `request-facts.service.ts:188`, `catalog-link.service.ts:135`, `request-draft.service.ts:68` (`ACCESS_REQUEST.PLAN_BOUND_TO_DEVICE`), `provisioning-grant-writer.service.ts:115-116` | **Đúng** (theo thiết kế: khóa máy đi qua kích hoạt thiết bị). SEED-TABLE §3.1 R36 sai từ đầu. |
| D-29 | Gia hạn chỉ `OUTCOME_RECORDED`; `PROPOSED`/`DECIDED` là cũ | `subscription-renewals.controller.ts:192-238` (một lần ghi, `OUTCOME_RECORDED`), `:240` (outcome của `DECIDED` = legacy); `subscription-renewal.repo.ts:184` không còn caller tạo `PROPOSED` | **Đúng** phần trạng thái. Chỉ 1 bản ghi (thay 3) là lựa chọn dữ liệu (EXCESS/PERIOD_REFUSED theo lane), chưa kiểm hết. |
| D-25 | (ngược) `CANCELLED` dựng được qua IT Admin ngay | `POST /access-requests/:id/cancellation` bởi IT phụ trách phòng | **Đúng**, SEED-TABLE §5 sai; tốt. |

## 4. Flow trên v5 — dự đoán tĩnh (chưa chạy) và sửa tối thiểu

| Tệp | Hỏng ở | Sửa tối thiểu (không nới assertion) |
| --- | --- | --- |
| `mf1-request-contract` | `:206` `approveNeed('NV-ITOH')` (ITO cố ý không trưởng phòng); `:278` `planId('Mailchimp Standard')`; `:297` `submitRequest('NV-ENG1', figma)` ⟹ `OPEN_REQUEST_EXISTS` (R06 Figma đang `PENDING`) | `:204-206`: trong flow Super Admin tạo một trưởng phòng ITO (như `mf1-group-request` tạo người) rồi duyệt; `:278` dùng `Canva Teams` (ENGH không giữ/không mở, nhóm Thiết kế không lệch); `:297` dùng `NV-ENG2` hoặc gói ENG1 chưa xin |
| `mf4-budget` | `:176` ENG2·ChatGPT Plus trùng R25 đang mở; `:194-200` cần BM-10 `CC-ITO` `SUBMITTED` ở Y+2 (v4 có `afterNext`, v5 không); `:240,:331-333` `NV-DEP` (Ban giám đốc v4) | `:176` dùng `NV-ENG3`; `:194` hoặc thêm vào fixture một BM-10 Y+2 của phòng có trưởng (ENG/FIN), hoặc flow tự gửi BM-10 bằng `NV-FINH` rồi lấy id; `NV-DEP` → `NV-FINH`/`NV-ENGH` (phòng chưa gửi ở năm đó) |
| `mf5-ghost-seat` | `:28` `p.name = 'Jira Standard'` không khớp (gói v5 tên `Standard`) ⟹ `facts.one` ném; `:137-139` `NV-INT1` không có; `:96` ENG2 đã giữ Jira (R35) trái giả định "người chưa giữ" | `:26-29` join `applications` và so tên ứng dụng + tên gói (cùng cách `subscriptionOf` ở `flow-calls.ts:136-137`); ca 1 dùng `NV-ENG3`·`GitHub Team` (hoặc ENG1·Jira); ca 2 `NV-ENG3` + `NV-ENG1` (hạn 180 ngày) |
| `mf5-rightsizing`, `mf5-rightsizing-edges`, `mf5-rightsizing-no-head` | Giả định Figma **năm**, 18 mua/14 đang dùng, điểm điều chỉnh mở 10 ngày, `openRequests: 0`, NV-DES1 có G4 Figma 79 ngày (`mf5-rightsizing.flow-spec.ts:24-27,65-71,103-107`). v5: Figma tháng, 8 ghế, R06 Figma mở, DES1·Figma mới cấp hôm nay. | Không sửa nhỏ được bằng đổi tên: hoặc thêm vào v5 một thuê bao năm có ca SBF-20 (gần với SEED-TABLE §3.13 "Adobe kỳ 12 tháng"), hoặc flow tự dựng thuê bao/ghế (như `holdSeat`). Cần Owner quyết. |
| `f0-auth-roles` | `:108` `NV-NEW1` (người không tài khoản của v4) | Dùng lời mời sẵn có của `NV-DES4` (bỏ `POST /app-users`, kiểm đăng nhập bị từ chối) hoặc tạo nhân viên trong flow |
| `mf2-offboarding` | lý thuyết: ENG1 có hoàn trả Slack chờ thu hồi (`service.ts:47-54`); nếu hoàn trả đã mở task `REVOKE`, `:212-223` (mọi `REVOKE` của ENG1 là `DEPARTURE/QUEUED`, `created === heldRights`) sai | Dùng `NV-ENG3` làm người nghỉ (chỉ giữ M365, không hoàn trả mở) |
| `mf2-abrupt-departure`, `mf3-transfer` | toàn bộ `it.skip` ⟹ `beforeAll` không chạy; `NV-MKT2`, `NV-SALH`, `NV-CTR1`, phòng `SAL` | Viết lại ở vòng MF-2/MF-3 (đúng D-32) |
| `mf1-group-request`, `purchase-invoice`, `mf5-rightsizing-edges:204` | lane đã sửa/kiểm một phần; không thấy tham chiếu v4 | — |

Rủi ro chung (lý thuyết): giới hạn 10 Request/người/tuần — seed để ENG1 8, ENG3 8; một tệp flow gửi > 2 Request cho cùng người sẽ gặp
`OPEN_LIMIT_REACHED` (ví dụ `mf1-request-contract` dùng đúng 2 lượt của ENG3).

## 5. Kiểm từng yêu cầu

1. **Luật**: đạt (mục 1). 2. **Số đếm**: khớp §6 trừ các lệch đã ghi D-n (COMPLETED 8, không `AWAITING_IT_CLOSE`, overrides 5, gia hạn 1,
G4 thay người) + lệch im lặng I-6. 3. **S5**: `grep -rn "shared-demo-v4\|SHARED_DEMO_V4" src test` (đã chạy) — chỉ còn một câu trong
`fixture/shared-demo-v5/README.md:3` ("Thay hoàn toàn `shared-demo-v4`"), chấp nhận; `seed-rerun` mở rộng đúng `it` cũ, không nới, nhưng thiếu dòng (I-4) và ca nửa đêm (I-3);
flows xem mục 4. 4. **`seed:reset`**: đủ chốt `NODE_ENV`, loopback, cổng API, `ENVIRONMENT=LOCAL_TEST`, installation `LOCAL_TEST`
(khi exit 2), tên DB lấy từ `.env.seed.local`, loại trừ `--confirm-reset`/`--continue`, mật khẩu chỉ qua stdin, biến đồng ý Prisma bị
xóa khỏi env con; lỗ M-1, M-2. 5. **Chạy lại**: cùng ngày dựa trên thẻ `[W8-…]`/mã nghiệp vụ, pha 2 nhận `present` đúng; qua nửa đêm
hỏng ở collector (I-3). 6. **Demo**: email giữ nguyên (spec mapping kiểm), `POL-MF1` có `1.2-08`/`1.7-08` (`ai-analysis.steps.ts:52-72`);
vỡ demo: I-2, I-5; ENG1/DES1 chờ xác nhận chính sách là cố ý (không chặn API).

Full test chỉ chạy trên CI GitHub; review này không chạy test.
