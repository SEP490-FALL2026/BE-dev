# PROMPT cho Neon — `ci-do-1.0`: sửa 2 bài integration đỏ trên `dev` + danh sách migration A2, rồi làm pha B (13/12/2026)

> Điều phối viết 13/12/2026 tối. Đối chiếu `origin/dev` `e6f13e9cb` (đã có A1 #202, A2 #205). Quyết định: D13-79 (`coordinator/2026-12-13/DECISIONS.md`).
> Phiên có **hai phần nối tiếp**: Phần 1 nhánh `fix/ci-do-seed-fx`; Phần 2 pha B theo `PROMPT-NEON-PHA-B.md` trên nhánh xếp chồng lên Phần 1.

## 0. Bối cảnh (điều phối đã kiểm, Neon kiểm lại trước khi sửa)

CI `dev` đỏ ở `integration (2)` từ run của commit docs `751414312` (12/12) — commit chỉ có tài liệu ⟹ **đỏ do ngày chạy**, không do A1/A2
(run A2 `5c90c6333`: 230/232 suite xanh). Job `Deploy to VPS` (`.github/workflows/ci.yml:360`) cần `integration` xanh ⟹ chưa sửa thì `dev` → `main` **không deploy**.

| #   | Test                                                                                                       | Lỗi trên CI                                                                                      | Giả thuyết của điều phối (chưa chứng minh)                                                                                                                                                                                                                                                                                                                                      |
| --- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T1  | `test/integration/finance/exchange-rate-sync.integration-spec.ts:95` "backfills >=2 missing working days…" | Quá 30 000 ms                                                                                    | Test 2 giả đồng hồ ở `2026-12-09T10:30:00Z`, còn test 1 cùng tệp đã ghi audit `EXCHANGE_RATE.FETCHED` theo giờ thật. `lastOutboundCallAt` (`exchange-rate-sync.service.ts:296`) lấy mốc audit mới nhất ⟹ từ khi giờ thật qua 09/12, mốc này **sau** "now" giả ⟹ `waitMs` (dòng 171) ≈ nhiều ngày ⟹ `sleep` không bao giờ hết. Bảng `audit_events` chỉ ghi thêm (không xóa được) |
| T2  | `test/integration/installation/seed-rerun.integration-spec.ts:468` (cả 2 bài A-04)                         | `invoiceTasks` mong `{'DONE:INVOICED': 1}` nhận `{}`; `purchaseInvoices.SUBMITTED` mong 9 nhận 8 | Bước seed `src/cli/seed/steps/demo-invoice-period.steps.ts` chọn kỳ P3/P2 theo `today` (`choosePeriods`, dòng 43–81) ⟹ một hóa đơn kỳ `W9-INV-<APP>-YYYYMM` `SUBMITTED` (kèm tác vụ `DONE INVOICED`) không được tạo khi chạy từ khoảng 09–12/12                                                                                                                                 |

## 1. Đọc trước

1. Mục §7 (lệnh kiểm) và §8 (mục bỏ, dừng phiên, CI đỏ) của `docs/reviews/packages/don-code-2026-12-12/SPEC.md` — **áp nguyên văn cho cả hai phần**, chỉ khác tên tệp tiến độ (mục 6).
2. Hai tệp test ở bảng §0, `src/modules/finance/exchange-rate/exchange-rate-sync.service.ts`, `src/cli/seed/steps/demo-invoice-period.steps.ts`,
   `src/cli/seed/fixture/shared-demo-v5/README.md` dòng 224 (3 hóa đơn kỳ: GitHub P3 `SUBMITTED`, GitHub P2 `RETURNED`, Jira P3 `SUBMITTED`).
3. Log CI đỏ: `gh run view 49098182107 --log-failed` (run của `5c90c6333`).

## 2. Skill

`superpowers:systematic-debugging` (T1, T2: chứng minh nguyên nhân trước khi sửa); `superpowers:test-driven-development` (T2: test đơn vị đỏ trước);
`superpowers:executing-plans`; `be-quick-check` (trong giới hạn SPEC §7); `superpowers:verification-before-completion`.

## 3. Phần 1 — nhánh `fix/ci-do-seed-fx`

`git fetch origin && git switch -c fix/ci-do-seed-fx origin/dev`; không dùng `coord-1204`. Tuần tự T0 → T3.

- **T0 — danh sách migration A2.** Thêm đúng 8 dòng, đúng thứ tự, vào cuối `scripts/verify/merged-migrations.txt`:
  `20261231001000_budgets_drop_proposal_lines`, `20261231001100_catalog_drop_business_owner`, `20261231001200_licensing_drop_handover_duties`,
  `20261231001300_personnel_drop_transfer_reviews`, `20261231001400_requests_drop_finance_review`, `20261231001500_requests_drop_retired_enum_values`,
  `20261231001600_personnel_drop_retired_role_flags`, `20261231001700_licensing_drop_re_execution`. Tên phải trùng tên thư mục trong `prisma/migrations/` (kiểm bằng `ls`).
- **T1 — `exchange-rate-sync`.** Chứng minh giả thuyết §0 (ví dụ: log `lastCall` và `this.now()` trong lần chạy CI của nhánh, hoặc đọc mã tạo `created_at` của audit).
  Đúng giả thuyết ⟹ sửa **chỉ trong tệp test**: dời **toàn bộ** lịch của bài test 2 (đồng hồ giả, ngày nghỉ, các ngày `recordRates`, ngày kỳ vọng, mốc retry)
  từ năm **2026** sang năm **2037** — cùng thứ trong tuần (04/12/2037 là thứ Sáu), nên mọi kỳ vọng giữ nguyên ý nghĩa: `recorded` = 3, thứ tự 3 ngày gọi,
  khoảng cách ≥ `MIN_CALL_SPACING_MS`, không gọi ngày nghỉ, retry 10 phút. Không đổi mã `src/`, không nới timeout, không xóa kỳ vọng.
  Giả thuyết sai, hoặc năm 2037 bị chặn ở chỗ khác (ví dụ ngày tỷ giá tương lai bị từ chối) ⟹ **mục bỏ** `D-1` (ghi nguyên nhân thật + chỗ chặn), giữ tệp như cũ.
- **T2 — `seed-rerun`.** Tìm nguyên nhân thật (systematic-debugging): chạy `choosePeriods` với `today` = 08/12/2026 và 13/12/2026 trong một **test đơn vị**
  ở `src/cli/seed/steps/demo-invoice-period.steps.spec.ts` (đã có) để thấy kỳ nào mất. Sửa ở **mã seed** để mọi ngày chạy đều cho đúng 3 hóa đơn kỳ của README dòng 224
  (luật seed: chạy lại luôn được, ngày tương đối). **Giữ nguyên `EXPECTED_COUNTS`** của `seed-rerun.integration-spec.ts`. Test đơn vị mới khóa ít nhất 3 ngày chạy:
  08/12/2026, 13/12/2026, 05/01/2027. Sửa xong mà cần đổi số đếm, đổi README, hay đổi hành vi nghiệp vụ hóa đơn kỳ ⟹ **mục bỏ** `D-n`, giữ mã cũ.
- **T3 — CI.** Push nhánh, `gh workflow run ci.yml --ref fix/ci-do-seed-fx` và
  `gh workflow run nightly.yml --ref fix/ci-do-seed-fx -f ref=$(git rev-parse HEAD)`. Đạt khi `integration (2)` xanh và không job nào khác đỏ.
  Đỏ ⟹ SPEC §8 (tối đa 3 vòng).

## 4. Phần 2 — pha B (chỉ sau khi T3 xong, kể cả khi Phần 1 có `D-n`)

Làm theo `docs/reviews/packages/don-code-2026-12-12/PROMPT-NEON-PHA-B.md`, **thay** đúng hai điểm (D13-79):

1. **Điều kiện bắt đầu** "A1 đã deploy VPS và A2 đã merge dev" được thay bằng: "A2 đã merge `dev` (`5c90c6333`) và Phần 1 đã có CI". A1 **chưa** deploy —
   đó là điều kiện để **merge** pha B (điều phối giữ), không phải để code.
2. **Nhánh:** `git switch -c chore/don-code-drop-columns fix/ci-do-seed-fx` (xếp chồng lên Phần 1, để CI pha B không đỏ vì 2 bài cũ). Migration pha B
   `20261231002000_drop_dead_columns` **không** thêm vào `merged-migrations.txt`.

Mọi thứ khác của `PROMPT-NEON-PHA-B.md` giữ nguyên (LUẬT CỨNG 1–6, báo cáo `PROGRESS-PHA-B.md`).

## 5. LUẬT CỨNG (cả hai phần)

1. Không đổi hành vi nghiệp vụ ngoài phạm vi; thấy gì SPEC chưa nói ⟹ mục bỏ `D-n`, giữ mã cũ, làm task sau.
2. **Không nới test để xanh:** không đổi kỳ vọng, `EXPECTED_COUNTS`, timeout, gate, manifest; không `skip`/`only`. Riêng T1 dời lịch theo đúng §3.
3. Lệnh máy theo SPEC §7; **không** chạy `test:integration`, `test:http`, `test:e2e`, Docker, seed trên máy — integration chạy trên CI.
4. Không `git stash` qua worktree; không commit mã đỏ lên nhánh dùng chung.
5. Push **chỉ** `fix/ci-do-seed-fx` và `chore/don-code-drop-columns`; không mở PR; không push/merge `dev`/`main`. Không secret. Commit không ghi attribution AI.
6. Tự đọc `git diff` trước khi ghi `xong`; không ghi `xong` khi còn phần chưa làm.

## 6. Báo cáo

- Phần 1: `docs/reviews/packages/ci-do-2026-12-13/PROGRESS.md` trên nhánh `fix/ci-do-seed-fx` — mỗi task một dòng (nguyên nhân thật T1/T2 kèm bằng chứng),
  bảng `| D-n | mục | tệp | việc thấy | đề xuất |`, link run CI + nightly của commit cuối.
- Phần 2: `PROGRESS-PHA-B.md` như prompt pha B.
- Mỗi phần một dòng `D:/FPT/FALL2026/NOTE MD/logs.txt`: `<dd/mm hh:mm> <nhánh> <SHA 7> <CI xanh|đỏ> <số D-n>`.
