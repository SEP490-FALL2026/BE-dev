# Vendor OpenAI ChatGPT Business — dữ liệu lấy được (khảo sát 02/12/2026, Playwright, chỉ đọc)

Workspace `MyTeamSaas` (gói **Business**, 5 Standard seat assigned / 0 available, 0 Premium). Email thật **không** chép vào đây.
File thật đã tải (giữ trên máy, không commit): `D:/FPT/FALL2026/.playwright-mcp/active-members.csv`,
`D:/FPT/FALL2026/.playwright-mcp/leaderboard-users-workspace-myteamsaas-2026-11-02-to-2026-12-01.csv`.

## Không có API

- **Credentials:** "Creating new access tokens is not enabled for this workspace" ⟹ gói Business **không** có Admin/Compliance API
  (`api.chatgpt.com/v1/compliance/...` chỉ Enterprise). Export "Workspace reports": "You no longer have access to this report".
- ⟹ Đường vào BE chỉ có: **IT Admin tải file xuất từ console lên** (+ Tool trên máy nhân viên).

## Các nguồn xuất được

| Trang                           | Nút                                                                                    | Định dạng | Cột                                                                                                                                       | Ghi chú                                                                                                         |
| ------------------------------- | -------------------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Identity & access › Members     | Export CSV (`active-members.csv`)                                                      | CSV       | `name,email,role,seat_type`                                                                                                               | role: `standard-user`/owner…; seat_type `default`; **không** có ngày hoạt động; có tab Pending invites/requests |
| Analytics › Leaderboards        | Export data › User leaderboard (`leaderboard-users_workspace-<ws>_<from>-to-<to>.csv`) | CSV/JSON  | `Rank,User ID,Name,Email,Credits,Estimated costs,Estimated cost currency,Tokens,Lines of code`                                            | theo **khoảng ngày** chọn (mặc định 30 ngày); có người đã rời vẫn còn dòng; `User ID` dạng `user-…` ổn định     |
| Analytics › Codex & Work / Chat | Export › Current view                                                                  | CSV/JSON  | 1 dòng / ngày cho từng biểu đồ (DAU, Credits, Tokens, Messages…)                                                                          | lọc được theo **User** và Product, hạt Day/Week ⟹ muốn theo người phải xuất từng người                          |
| Analytics › Usage › Seats       | (không có export)                                                                      | màn hình  | Name, email, Seat type, **Usage limits consumed** (Weekly %, 5-hour %), Recommendation (Keep Standard / Upgrade to Premium / Unavailable) | "Unavailable" = không có số liệu dùng trong kỳ; có người ở đây nhưng không còn trong Members                    |

## Ý nghĩa cho MF-5 (ghế không dùng)

- Không có cột "last active date" trực tiếp. Suy ra được: **có/không dùng trong khoảng ngày** (Tokens > 0 trong leaderboard của kỳ), hoặc
  ngày hoạt động cuối nếu xuất leaderboard **theo từng ngày** / chart DAU lọc theo user (tốn công).
- Khóa ghép người: **email** (khớp email công ty/tài khoản vendor đã ghi), phụ `User ID`.
- Đối chiếu ghế: Members CSV = ai đang giữ seat (5); so với quyền đã ghi trong BE ⟹ lệch (người ngoài danh mục / ghế không có quyền).
