# Review cuối nhánh B Đợt 2 — `feat/d2b-thu-hoi` (Bảo) — 16/12/2026

Người review: chat điều phối (Opus). Chuẩn: AGENTS.md §4 (đầy đủ). Căn cứ: SPEC 0.10 (+ SPEC-0.5 §3.x cho phần B), PROMPT-B, HANDOFF-CHAT-5 §3.2,
`DAN-THEM-BAO-BUOC-2.md` (D15-21). Review logic trước đó: `14764eb8c` (chat 15/12).

SHA review: `ff11bcf8d` (code `4c389a5ca`). Merge-base `9eb3017de`; `dev` `c4536d642` chỉ thêm tài liệu; `git merge-tree` sạch với `dev` và với `dev` + fix #236
(tệp chung duy nhất `openapi.json`, khác vùng).

## Đã đọc / kiểm

- **Toàn bộ diff `src/` + `prisma/`** (licensing, personnel, identity-access, notifications, audit, devices/optimization spec) và diff các test cũ bị sửa.
- **Migration:** `…5300` (`ADD VALUE 'MARKED_LEFT_BY_SYSTEM'`, tệp riêng — đúng vì giá trị enum không dùng được trong cùng giao dịch) trước `…5400`
  (`lock_timeout 5s`; CHECK `changed_by_one` = bản `20261113001500` + `MARKED_LEFT_BY_SYSTEM`; CHECK `left_consistent` = bản gốc `20261024180000` chỉ nới
  `left_by_app_user_id` từ "bằng nhau" thành "left_on NULL ⟹ left_by NULL"). SQL **trùng byte** với `…6200`/`…6300` (`git diff` rỗng); `git grep 006200|006300`
  ngoài `docs/reviews/packages` = 0; gate `migration-order` xanh (CI quality). Đứng sau `…5200` đã merge.
- **Khớp SPEC-0.5 §3.6 / D13-54/57/64:** actor `SYSTEM`, `actorColumns` null cả hai, `systemChanged`, `markLeft(appUserId null)`, `leaveInTx` ghi `MARKED_LEFT_BY_SYSTEM`
  - `by: 'SYSTEM'`, giữ nhắc khóa tài khoản, bỏ thông báo "mời Super Admin ghi" (`markLeft: false`, xóa `superAdminToMarkLeft` + test), job trong `DepartureClosureSweeper`
    chạy trước settlement/closing, khóa nhân viên ⟹ hồ sơ (đúng thứ tự khóa), kiểm lại sau khóa (`closedAt`, `lastWorkingDay >= today`, `markLeftRefusal`).
- **Hạn 3 nguồn:** `RETURN`, `MANAGER_NOT_NEEDED`, `TIME_LIMITED_EXPIRY` = `nthWorkingDayFrom(hôm nay, REVOCATION_DUE_WORKING_DAYS)`, không trước `notBefore`; tham số đọc
  một lần mỗi giao dịch (cache `WeakMap<tx>`), lịch nghỉ 120 ngày.
- **Nhắc quá hạn chung:** lọc `task.due_on < hôm nay`, loại tác vụ còn lý do `DEPARTURE`/`ABRUPT_DEPARTURE`; mã `GHOST_SEAT_REVOCATION_OVERDUE` khi có lý do ghost seat
  quá hạn, ngược lại `REVOCATION_TASK_OVERDUE`; audit `PROVISIONING_TASK.REVOCATION_OVERDUE` (SYSTEM) khi có thông báo mới; mã mới có văn bản vi/en, route, params, catalog audit.
- **Quyền của người:** `revocation { source, dueOn, overdue }` lấy lý do đứng có hạn sớm nhất (SQL raw tham số hóa `Prisma.join`, `NULLS LAST`), chỉ tác vụ mở.
- **Ứng viên kế nhiệm:** `GET /departments/{id}/successor-candidates` chỉ `SUPER_ADMIN`; đọc không khóa (`readEmployeeAccount`), ghi vẫn khóa `SHARE`; dùng chung
  `successorCandidate` + `successorCandidateRefusal` với luồng ghi.
- **Sau rebase (HANDOFF-CHAT-5 §3.2):** `offboarding.dto.ts` giữ mô tả của A + `leftBySystem`/enum của B; `next-year-reminder` không bị đụng; `seed-calendar` tắt 17 job nền
  khi chụp số seed (D-6) — kỳ vọng seed-rerun không đổi.
- **Production wiring:** provider `RevocationOpeningQuery`, `DepartureLeftSweepRepo/Service`, `SuccessorCandidatesController/Service` khai trong module; job gọi trong
  sweeper hằng giờ; route có trong `openapi.json` (507 operations), `docs/generated/routes.md`.
- **Test cũ bị sửa:** đều theo SPEC (nguồn nay có hạn ⟹ đổi fixture sang `ABRUPT_DEPARTURE`; bỏ thông báo SA theo D13-64; chuỗi đóng hồ sơ nay do job ghi nghỉ việc). Không thấy nới kỳ vọng `VD-n`.

## Đột biến tự chạy

| #   | Đột biến                                                | Nơi                                | Kết quả                                                                                     |
| --- | ------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------- |
| B2  | Bỏ "không trước `notBefore`"                            | máy                                | Chết                                                                                        |
| B3  | Job ghi nghỉ việc ngay ngày cuối                        | máy                                | Chết                                                                                        |
| B7  | Ứng viên gồm cả người rời                               | máy                                | Chết                                                                                        |
| B9  | Đếm hạn từ ngày sau ngày mở                             | máy                                | Chết (2 ca)                                                                                 |
| B1  | Bỏ hạn `TIME_LIMITED_EXPIRY`                            | máy sống ⟹ **CI** `mut/d2b-rv-B1`  | xem dưới                                                                                    |
| B10 | Job ghi `MARKED_LEFT` thay `…_BY_SYSTEM` (= 0.5 MUT-16) | máy sống ⟹ **CI** `mut/d2b-rv-B10` | xem dưới                                                                                    |
| B5  | Luôn dùng mã ghost seat                                 | máy sống                           | integration `ghost-seat-revocation-overdue` khẳng định `REVOCATION_TASK_OVERDUE` (đọc test) |
| B8  | Không ghi audit nhắc quá hạn                            | máy sống                           | integration khẳng định `actor_kind SYSTEM` (đọc test)                                       |
| B4  | Bỏ kiểm `closedAt` sau khóa                             | máy sống                           | gần tương đương: repo đã lọc `closedAt null`, hồ sơ `HANDING_OVER` không đóng được; = D-7   |
| B6  | `overdue` khi `dueOn <= today`                          | máy sống                           | **Sống cả integration** (ca chỉ có hạn đã qua 3 ngày) — xem phát hiện                       |

## CI

CI [49567702882](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49567702882) 8/8 + nightly [49575653766](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49575653766)
6/6 tại `4c389a5ca`; `ff11bcf8d` chỉ thêm 1 dòng `PROGRESS-B.md`. MUT của Bảo: MUT-7, MUT-10 đỏ trên CI; MUT-11 sống (D-7, chấp nhận vì CHECK hủy ở DB).

## Phát hiện

- **Optional (backlog):** biên `overdue` của dòng quyền (hạn = hôm nay ⟹ `false`) chưa có test — đột biến B6 sống. Trường chỉ hiển thị; thêm 1 ca integration ở đợt sau.
- **Nit:** `eventKey` vẫn tiền tố `GHOST_SEAT_REVOCATION_OVERDUE:` cho cả mã chung (chỉ là khóa chống trùng, không lộ ra ngoài).
- **Nit:** route ứng viên gọi `successorCandidate` từng thành viên (≈ 3 câu/người) — chấp nhận với cỡ phòng hiện tại (D-1, LD-81).
- **FYI deploy:** job hằng giờ sẽ tự chuyển mọi hồ sơ `HANDING_OVER` có ngày cuối đã qua sang _đã nghỉ việc_ (tài khoản `TERMINATED`). Sau reset VPS cần kiểm dữ liệu
  demo `NV-ENG6` (nghỉ đột ngột "chưa xử lý") và `NV-ITA3` (D0+3) có đổi trạng thái ngoài ý muốn không.

## Kết luận

**Đạt — merge squash** (sau khi 2 MUT CI đỏ đúng ca), rồi PR `scripts/verify/merged-migrations.txt` thêm `20261231005300_…`, `20261231005400_…`.
