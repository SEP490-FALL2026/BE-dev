# Nhắn chat J (ngân sách gọn) — CI `feat/budget-lite` đỏ 7/8

Run `47118103083` trên `8a768eaf1`: đỏ đúng 1 job `integration (2)`, file `test/integration/installation/seed-rerun.integration-spec.ts`, cả hai ca:

```
-   "peopleOverTheWeeklyCap": 0,
+   "peopleOverTheWeeklyCap": 1,
```

**Không phải nợ ngày** (`EXCLUDED/INACTIVE` của nhánh chưa có #145) — truy vấn này đếm mọi Request không nháp của từng người, không theo ngày. Nguyên nhân gần như chắc:
3 Request mới của bước `budgetLiteCapSteps` (`src/cli/seed/steps/budget-lite-cap.steps.ts`: RC1 `NV-DES1`, RC2 + RC3 `NV-DES3` phiếu T04) đẩy một người
(ước `NV-DES3`: 7 ⟹ 9) vượt `WEEKLY_CAP_OF_THE_DATASET = 8` (`seed-rerun.integration-spec.ts:114`). Seed demo khi đó có người vượt giới hạn tuần.

Sửa (không đổi nghiệp vụ, không nới test):

1. Chạy lại đúng truy vấn `peopleOverTheWeeklyCap` (không `HAVING`) trên DB seed local hoặc đếm trong fixture để biết ai vượt và đếm bao nhiêu.
2. Đổi **người gửi** của RC1/RC2/RC3 sang người phòng DES còn dư chỗ (sau khi thêm vẫn ≤ 8, tính cả dòng Request nhóm). Giữ nguyên gói, mục đích, phiếu T04, đích
   `BLOCKED`/`AWAITING_SPEND_DECISION` — luật trần 20 % chỉ phụ thuộc phòng, không phụ thuộc người. Nếu cả phòng DES không còn ai dư chỗ: ghi D-n, chọn đặt
   `limitExemption` cho Request đó **chỉ khi** fixture đã có mẫu dùng trường này; nếu không, dừng và báo.
3. Không đổi `EXPECTED_COUNTS` để cho qua. Cập nhật spec `budget-lite-cap.steps.spec.ts` + README fixture nếu có tên người.
4. Quick check + `gh workflow run ci.yml --ref feat/budget-lite` ⟹ 8/8. Báo vào `NOTE MD/logs-budget-lane-1.txt` (mục J): SHA, run id, ai vượt và đã đổi sang ai.
