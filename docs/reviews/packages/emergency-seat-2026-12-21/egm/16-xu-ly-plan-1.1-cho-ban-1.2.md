# Xử lý EGM của PLAN 1.1 — hướng sửa cho bản 1.2 (chat 24, 22/12/2026)

Nguồn: `14` (3 vai chính, astra), `15` (4 vai nhẹ, sol). **PLAN chưa sửa**; bảng này là việc của chat 25. "Đã kiểm" = điều phối đã đọc mã trên `657c21167` và thấy đúng.

## Critical

| # | Phát hiện | Kiểm | Sửa trong PLAN 1.2 |
| --- | --- | --- | --- |
| C1 | H2: catalog không đọc được quyền (`license_assignments` thuộc licensing) để kiểm sức chứa trước INSERT (`14`, `15`) | Đã kiểm (`architecture-boundaries.gate-spec.ts:112,765`) | E1 thêm hàm SQL thứ ba dùng chung phép tính với S3, nhận dòng + khoảng, chưa tính ứng viên. Repo khẩn cấp gọi hàm này cùng `tx`, dưới khóa dòng. `CatalogApi.emergencySeatFitsFrom` chuyển tiếp vào cùng chỗ; writer gọi trong nhóm, không qua `CatalogApi`. Ghi rõ đây là cách làm khác câu chữ SPEC §3.1, hành vi giữ nguyên |
| C2 | Khôi phục deploy bỏ sót `EMERGENCY_ACCOUNT_HOLDER` trong `offboarding_cases.role_flags` khi bảng khoảng rỗng | Đã kiểm | E1 thêm dạng dữ liệu thứ hai cho giá trị enum này: so dưới dạng text, có kiểm cột. Thêm ca VD-22b: có hồ sơ mang cờ, không có khoảng ⟹ image cũ bị từ chối. Cần thêm vào SPEC §8 |
| C3 | Thêm `NextPeriodInput.carrySeats` làm vỡ bảy nơi gọi và lọt vào kiểu đầu vào route | Đã kiểm (danh sách tệp ở `14`) | Thêm `carrySeats` vào `Omit` của `RecordOutcomeNextPeriodInput`; thêm bảy tệp vào E4, gồm `subscription-period.service.spec.ts` |
| C4 | Vòng capability `budget` ↔ `shared-pool-line` nếu `budget.dto.ts` import DTO mới | Đã kiểm (`license-lot-cost.service.ts:5`) | **Bỏ tệp `shared-pool-line.dto.ts`.** Thêm một dòng `emergencySeat: moneyView` cạnh `roleRight` ở `budget.dto.ts:413` (gate đếm 439/500 dòng) |
| C5 | Seed: ITO có trưởng làm mất hai ca `WAITING_FOR_HEAD` (`NV-ITA2` giữ M365 và Figma) | Đã kiểm | **Chờ Owner**, xem mục "Câu hỏi" |
| C6 | Nightly: `mf5-rightsizing-no-head` đòi ITO không trưởng; `mf4-budget` bổ nhiệm trưởng ITO | Đã kiểm | MF-5: đầu flow gọi `POST departments/{ITO}/head-vacancies` (đã có) rồi giữ nguyên kỳ vọng. MF-4: đổi phòng được bổ nhiệm trưởng từ ITO sang HCN. Thêm hai tệp flow vào E7 |
| C7 | VD-2 ngân sách của seed đòi mọi phòng `annual > 0`, HCN không có seat nền | Đã kiểm (`seed-rerun:583`) | Phụ thuộc câu hỏi C5; chọn khuyến nghị thì tự hết |

## Required

| # | Phát hiện | Kiểm | Sửa trong PLAN 1.2 |
| --- | --- | --- | --- |
| R1 | T6 cần đếm **khoảng mở**, hai hàm hiện có đều đếm cả đoạn hữu hạn (`14`, `15`) | Đã kiểm | E4 thêm `CatalogApi.emergencySeatsOpen(subscriptionIds, tx?)`, chỉ `valid_until IS NULL`; tạo cả nhóm chỉ có khoảng |
| R2 | T2 sót cặp chỉ có khoảng ở nhánh "hôm nay" của `occupancyWithPlansOfMany` | Đã kiểm | Tập cặp = hợp quyền và khoảng; đỉnh thuê bao tính tổng mọi gói cùng ngày rồi lấy lớn nhất; test thuê bao không có quyền nào |
| R3 | `employee.repo.ts` 500/500 dòng; thiếu `employee-record.service.ts` | Đã kiểm | Thêm vào §1.1; tách bớt giữ nguyên hành vi trước khi thêm câu khóa; thêm tệp chuyển tiếp |
| R4 | Cờ workspace nằm ở `workspace.policy.ts` | Đã kiểm | Thêm policy và spec vào E3 |
| R5 | E6 phải chuyển cả cụm hàm thuần, không chỉ hai hàm | Đã kiểm | Từ `lineEndExclusiveOf` tới hết `evaluatePeriodCosts`, gồm kiểu |
| R6 | E6 thiếu ba spec: `shared-pool-line-alert`, `budget-table-view`, `budget-view` | Đã kiểm | Thêm; `role-right-cost.integration-spec.ts` cũng đọc `roleRightMinor`, chạy lại |
| R7 | E7 thiếu `test/support/seed-demo-v5-states.ts` (R58, R59) | Đã kiểm | Thêm; chạy lại `seed`, `seed-calendar` |
| R8 | VD-4b: DB chặn tạo dòng không phải K2 | Đã kiểm (`subscription_lines_guard`) | Dựng bằng SQL có tắt guard dòng trong bước dựng, bật lại rồi mới thử; VD-4(d) dùng repo giả |
| R9 | VD-2(a) chưa giao; VD-8 thuộc `plan-declaration.http-spec.ts`; VD-14 phần body 409 thuộc `subscription-renewals.http-spec.ts` (709 dòng); VD-10, 15b, 33(b) phải có unit | Đã kiểm phần đặt chỗ | Giao lại theo `14` và `15`; unit writer và renewal đặt trong `emergency-seat/` |
| R10 | Đổi `autoRenew` có hai chiều khác nhau | Đã kiểm | Tách hai ca trong §5: `true → false` đi nhánh hết hạn; `false → true` thử lại khi thiếu người |
| R11 | Job tự gia hạn dùng `adjustment` đọc trước khi khóa | Đã kiểm (`RenewalPeriodFacts.adjustment` có trên kỳ đã khóa) | Sau khóa dùng `locked.adjustment` cho mọi bước; chưa đến hạn hoặc `null` ⟹ trả `false` |
| R12 | `CarrySeat` khai ở đâu, bước nào dựng | Đọc mã khớp | Khai ở `subscription-period.types.ts`; dựng ở E4 bước 2 từ tập sau `seatsToCarry` và `carriedPast`; bước 3 truyền vào catalog |
| R13 | `lockForwardPeriods` | Đã kiểm (`lockPeriodsAndLines(tx, ids, [])` khóa đúng tầng 6) | Tái dùng câu này; chỉ gọi khi cấp K2 có `subscriptionId` |
| R14 | E5 thiếu facts và repo khẩn cấp | Đúng theo PLAN | Thêm |
| R15 | Ca "hai IT Admin" ở §5 sai: người không phụ trách bị từ chối trước | Đã kiểm (`workspace.service.ts:187`) | Đổi thành một IT Admin gửi hai lần cùng `expectedUpdatedAt` |
| N1 | Trần 400 dòng cho unit spec và `test/support` | Đã kiểm. Sát trần: `renewal-record` 391, `shared-pool-line.policy` 390, `shared-pool-line-facts` 388, `…-facts-ledger` 380, `provisioning-grant-take-seat` 394 | Thêm vào §1; ca mới ở spec riêng |
| N2 | Dẫn chiếu `§3.1`… không ghi là của SPEC | Đúng | Ghi "SPEC §…" |

## Câu hỏi cho Owner (chưa hỏi)

**C5 + C7.** Khuyến nghị, theo tinh thần `D22-22` (phòng nhỏ không trưởng nhận ca chờ trưởng, giữ đủ ca demo) và `D21-11`:

- Seat nền M365 của `NV-ITA2` chuyển cho `NV-HCN1` (chưa từng dùng ⟹ G3), Figma chuyển cho `NV-HCN2` (nghỉ 93 ngày ⟹ G4); đổi hai dòng usage tương ứng. Số khuyến nghị theo trạng thái giữ nguyên.
- `NV-HCN1`, `NV-HCN2` phải vào làm đủ lâu trước mốc usage (đề xuất ≥ 200 ngày).
- HCN có seat nền nên năm Y+1 dùng `fromBaselineSeats`, hai VD "all departments" ⟹ 5 đúng như SPEC §8. Base năm Y phải lớn hơn chi phí hai seat (313.000 + 500.000 mỗi tháng, tối đa 9.756.000 một năm): đề xuất 12.000.000 thay 3.000.000.
- Kéo theo sửa SPEC §8, `README.md`, `DEMO-DATA-MAP.md`. **Các con số chưa chạy thử.**

Phương án khác: bỏ hai ca `WAITING_FOR_HEAD` khỏi demo; hoặc không thêm trưởng phòng IT (trái `D21-11`).
