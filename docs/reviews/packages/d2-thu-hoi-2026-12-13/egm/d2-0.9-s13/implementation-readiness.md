# EGM implementation-readiness — Đợt 2 SPEC 0.9 §13 (Sonnet; điều phối chép lại)

1 Critical, 15 Required, 2 Optional. Tóm tắt (chi tiết đã đưa vào SPEC 0.10 §14):

- F1 (Critical) "đang cấp" phải chỉ xét tác vụ **GRANT** (EXTEND không ghi `granted_on`; ghế baseline luôn `granted_on` null; hủy EXTEND không hủy assignment ⟹ Jira A-10 vẫn thu).
- F2 khóa hàng loạt tác vụ theo id chưa có hàm (`lockGrantsOfRequests`); `DepartureCancellationService` không phải mẫu 3 pha.
- F3 pha 3 xen tầng 6/8 với tầng 9 ⟹ tách 3a (hủy tác vụ theo `compareSeatLockOrder`) / 3b (đóng Request theo id); A-38 thêm ca 2 Request / 2 thuê bao.
- F4 hàm đọc trả `GrantTaskRef` (taskId, kind, status, assignmentId, subscriptionId); preview loại assignment sắp hủy.
- F5 đưa trạng thái vào `rightsToTakeBack` / `closureDue` (`grantingRights`), `reopen` cùng luật; "bỏ requestsToCheckIds…" = không thêm; `completedGrantOfRequest` giữ.
- F6 race `COMPLETED` + `grantedOn` null ⟹ coi đang cấp lượt này.
- F7 `PersonalSeat.grantedOn` trùng nghĩa `HeldSoftware.grantedOn` (= effectiveFrom) — ghi rõ nguồn `granted_on`; sửa qua `RevocationReadRepo` + `RevocationViewService`.
- F8–F10 danh sách tệp / VD / MUT theo task (T-A3, T-A6, T-A7), MUT-A11b ⟹ MUT-A13, MUT-A6 bảng §8.
- F11 mâu thuẫn sót: `offboarding.{dto,controller}` (A T-A1, bỏ khỏi B), mốc CI rủi ro, B-37 §7.2, §3.3.3/§3.3.4 `effectiveFrom`, §5 tên hàm + hàng `revocation-view`, T-A5 tệp escalation, PROMPT-B ngoặc.
- F12 anchor `…5010` literal + kiểm nhánh `CLOSED_FAILED` còn đúng 1 lần; A-37 hàng đủ cột.
- F13 seed: `placedDaysAgo: 1`; `seats.ts` vào T-A9 + spec held 6 free 2; GitHub roster `row(code, null)`; ITO2 0 quyền ⟹ route 409 — bước seed idempotent chỉ cho người có quyền.
- F14 fixture `QUEUED`: `report-failure` rồi `retry` (MANUAL không hand-off); EXTEND `QUEUED` = sau khi gia hạn sang `AWAITING_EXECUTION`; `TransferHarness`, `Barrier`; A-39 gọi thẳng `sweep()`.
- F15 câu thứ tự khóa sai bảng chuẩn; thêm ngoại lệ E5 cho thu máy sau cam kết.
- F16 các điểm `actor.` cần `SystemActor` (`cancelForWithdrawal`, `decide`, `cancelTask`, `closedBy`).
- F17/F18 chữ thông báo có `{employeeId:person}` theo `audience`; spec chữ ngoài danh sách; `nthWorkingDayFrom(…, nonWorking)`; grep T-A4 loại escalation, T-A10 loại theo đường dẫn; A-37 → A-39 viết test không chạy máy; PROMPT-A mốc CI.
