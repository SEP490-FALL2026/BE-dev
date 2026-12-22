# PROMPT nối tiếp chat Neon 2 — thêm test bịt lỗ hổng mutation gói tool-vendor (05/12/2026)

Dán vào **cùng chat Neon 2**. Giữ nguyên LUẬT CỨNG 1–11 của `PROMPT-NEON-TV-ALL.md`, log tiếp
`D:/FPT/FALL2026/NOTE MD/logs-tv-all.txt`, làm trên `feat/tv-all`. Làm **ngay khi xong việc đang dở** (trong lúc chờ PR
gói hóa đơn #170 vào `dev` là lúc hợp nhất); không chen giữa một lần merge đang giải xung đột.

## Việc

Đọc `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/tool-vendor-2026-12-02/v2/MUTATION-REVIEW.md` (79 đột biến trên
`89e08a025`, 23 sống). Code sản phẩm **đúng** — chỉ **thêm unit test** (spec cạnh file) để nếu ai sửa sai thì CI đỏ.
**Không sửa code sản phẩm**; test mới đỏ trên code hiện tại ⟹ dừng, ghi `WAITING mutation <Mx>` + output, báo điều phối.

| Mã  | Mức                  | Ca cần ghim (tên test chứa mã)                                                                                                                                                                                                                                                                       |
| --- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M04 | Important — quyền    | `vendor-source-responsibility.service`: IT phụ trách một thuê bao đang cấp ghế của **ứng dụng khác** ⟹ `allowed: false` cho ứng dụng đang xét (mock trả cả thuê bao đúng và sai ứng dụng)                                                                                                            |
| M43 | Important — nghỉ dài | `decision-leave.service` `canPause`: khuyến nghị **G1** và **G2** của người đang nghỉ dài ⟹ **không** tạm dừng; G3/G4 ⟹ tạm dừng (bản ghi mẫu phải có đúng nhóm, không dùng G4 cho mọi ca)                                                                                                           |
| M61 | Important — thu hồi  | `usage-rules-seat.service` `closeLeftOut`: khuyến nghị `RECLAIM_DECIDED` ⟹ **không** đóng; `PAUSED` có `pausedForLeave` ⟹ không đóng; trạng thái chưa quyết (trong `UNDECIDED_STATES`) ⟹ đóng. Kỳ vọng lấy theo code hiện tại — nếu code hiện tại cho kết quả khác bảng này ⟹ dừng, báo (không đoán) |
| M27 | Minor                | giới hạn 20 `activeWindows`: 21 cửa sổ ⟹ chỉ trả 20 (hoặc đúng hành vi code)                                                                                                                                                                                                                         |
| M12 | Minor                | khóa `evidenceDirection` chỉ áp nguồn cửa sổ: nguồn không phải cửa sổ ⟹ không bị khóa                                                                                                                                                                                                                |
| M28 | Minor                | chi tiết nhân viên nhánh `NO_DATA` ⟹ `lastActiveWindow` = `null`                                                                                                                                                                                                                                     |
| M72 | Minor                | `lastAuthOnlyDate` chỉ tính nguồn `MEMBER_LIST`                                                                                                                                                                                                                                                      |

Đầu vào/kỳ vọng chi tiết theo báo cáo. Bỏ qua các mục "chỉ integration bắt", "tương đương" và "không chắc".

Kiểm: mỗi test mới phải **đỏ** khi áp tạm đúng đột biến báo cáo ghi (sửa tay, chạy spec, `git checkout -- <file>`), xanh
trên code thật. Ghi `MUTATION-VERIFY <n>/<n> KILLED` + từng mã vào log.

Quick check ⟹ commit `test(tool-vendor): pin rules found by mutation review` ⟹ đi tiếp kế hoạch cũ (bước 4–6, CI-3). Không
cần CI riêng cho commit này — CI-3 cuối gói sẽ chạy.
