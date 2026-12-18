# HANDOFF — chat điều phối 06/12/2026 (lượt 9) → chat điều phối sau

> Đọc theo thứ tự: file này ⟹ `../2026-12-06/HANDOFF-CHAT.md` (lượt 8, cách làm §1 vẫn đúng) ⟹ `../2026-12-06/REVIEW-R1-INVOICE.md`
> ⟹ `../../backlog/BACKLOG.md` (sổ nợ duy nhất, tới **#99**) ⟹ memory `MEMORY.md`.
> Worktree điều phối `D:/FPT/FALL2026/Code/coord-1204`, nhánh **`docs/coordinator-2026-12-06-r10`** (chưa push, xem §5). **Demo hội đồng 07/12/2026 (thứ Hai) 10:15.**

## 1. Cách làm (Owner, hiện hành — bổ sung so với lượt 8)

- Như lượt 8 §1 (điều phối review/verify/SPEC/prompt/tài liệu; code giao Neon/Codex; agent chỉ Sonnet tới 10/12, brief ghi "không tạo agent con").
- **Trước demo Owner cho điều phối sửa seed trực tiếp** khi gấp (PR #188, #190, #192 do điều phối code). Việc khác vẫn qua Neon/Codex.
- Owner tự merge PR vào `dev`, release `dev` → `main` (PR release), deploy, `seed.sh` trên VPS. Điều phối mở PR, không merge, không push `dev`/`main`.
- VPS: chỉ đọc DB (`docker exec -i -e PGOPTIONS='-c default_transaction_read_only=on' slm-postgres psql …` qua SSH, khóa trong `NOTE MD/servers`;
  **không bao giờ in IP/tên khóa**). Không đăng nhập thay Owner/FE.
- Docs repo: điều phối commit `main`, Owner push. Tài liệu API: `Docs/Figma UI-UX/API-Integration/` (generator `tools/build-api-docs.mjs`, `--check`).
- Câu trả lời cho hội đồng/slide: viết lời thường, không thuật ngữ hệ thống (Owner nhắc 06/12).

## 2. Trạng thái (06/12 ~22:30)

| Việc             | Trạng thái                                                                                                                                                                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| BE `origin/main` | `41e7196fe` (merge #193) = #181 R1, #182 invoice-style, #185 R1b, #188/#190/#192 seed. Kiểm CD deploy xanh của `41e7196fe`                                                                                                                                         |
| CI               | #192: CI `47665489296` xanh. `main` trước #192 đỏ đúng 1 test `seed-rerun` (đếm cố định) — #192 sửa. Nightly đã xanh 6/6 sau R1b                                                                                                                                   |
| VPS              | Owner **seed lần cuối 23:30 ngày 06/12** (D0 = 06/12). Trước đó đã seed nhiều lần cho FE test                                                                                                                                                                      |
| Docs             | Tài liệu API mô tả `main` `090732a33` + R1b/#188/#190/#192 (không đổi contract). `demo/*` đo trên VPS 06/12; có `demo/mf3-guide.md`, `demo/mf5-guide.md`, `demo/requests-by-account.md`. Kiểm `git status` Docs: Owner push các commit `7dffc76c`, `5f4505ce` chưa |
| Worktree         | `D:/FPT/FALL2026/Code/seed-monitor` (nhánh `fix/seed-demo-proof`, đã merge) — gỡ sau demo: `cmd /c rmdir …\seed-monitor\node_modules` (junction) rồi `git worktree remove`                                                                                         |

## 3. Việc của chat sau (thứ tự)

1. **Sau seed 23:30 (Owner báo):** VPS chỉ đọc — `seed-reports/*-apply.txt` cuối `exit 0`; kiểm:
   - khuyến nghị: `G4:OPEN` = 4 tầng `MONITOR` (ENGH·Jira 35, ENGH·M365 46, FIN1·M365 40, CEO·M365 44 ngày), `G3 AWAITING_DECISION` ENG5·Jira + DES1·ChatGPT, `G2 OPEN` ENG6 ×2;
   - placement: ENG1, ENG2, DES1, ITO1, ITO2 bắt đầu D0 − 1; điều chuyển ITO1/ITO2 `EFFECTIVE`, ENG3/DES4 `PENDING` 13/12;
   - Owner đã đổi email NV-FIN1 sang hộp thư thật (không đặt `SEED_DEMO_FINANCE_EMAIL` lúc seed — nợ #97), tạo lại tài khoản FE, đặt
     `GHOST_SEAT_REVOCATION_GRACE_DAYS` = 0 (Super Admin, tham số vận hành nhóm Usage), `SEED_ALLOW_RESET=false`.
     Rồi cập nhật số đo trong `demo/README.md` (mục Số đo), `demo/requests-by-account.md`, `demo/scenarios.md` (bảng theo ghế MF-5) ⟹ commit Docs, Owner push.
     Truy vấn mẫu: scratchpad cũ đã mất — viết lại theo bảng `ghost_seat_recommendations`, `ghost_seat_seat_states`, `employee_placements`,
     `department_transfers`, `offboarding_cases`, `access_requests` + `access_request_beneficiaries`, `license_assignments`, `provisioning_tasks`.
2. **Sáng 07/12 ~08:00:** kiểm lại DB sau job qua đêm (hồ sơ ENG7/DES5 `CLOSED`, R52 hủy ở mốc chặn, nhắc quá hạn) và báo Owner trạng thái thật để khớp lời kể.
   Nếu Owner lỡ seed lại sáng 07/12: MF-3 vẫn chạy (ENG1/ENG2/DES1 ghi hiệu lực ngay được nhờ #192), MF-5 vẫn đủ; làm lại các bước tay ở mục 1.
3. **Trong buổi demo:** FE nhắn lỗi ⟹ tra DB/log (chỉ đọc), trả lời ngắn; không sửa code trừ khi Owner bảo.
4. **Sau demo:** push nhánh docs `docs/coordinator-2026-12-06-r10` (#96–#99, handoff này) + PR vào `dev` (hỏi Owner trước); dọn worktree `seed-monitor`,
   nhánh đã merge (`fix/seed-monitor-case`, `fix/seed-monitor-eng`, `fix/seed-demo-proof`, `fix/pre-demo-r1b`), `NOTE MD/logs.txt` (log seed của Owner — hỏi);
   nợ sau demo: #94 (Docs nghiệp vụ, thêm logic R1/R1b/seed), #95–#99, #84, #92, #93, #76; Prompt 4+6.

## 4. Quyết định / phát hiện lượt này (06/12)

- R1 (#181) đạt; Important: tự đóng phiếu SaaS chưa giao IT vi phạm CHECK ⟹ R1b (#185) migration `20261230000100_saas_issue_unassigned_close` (Owner chọn nới CHECK).
- Nightly xanh: 2 mutant lệch code sửa + test mốc trong `quality`; `integration` nightly chia 3 shard (#185).
- Seed: email thật Finance đặt **sau** seed (nợ #97); MF-5 có 4 ca gửi sớm — **chỉ IT phụ trách/làm thay phòng của người giữ ghế được gửi sớm**
  (`escalation-facts.service.ts` `departmentAccessOf`): ca ENG do ITA1 ⟹ ENGH tự quyết; ca FIN do ITA2 ⟹ FINH. Trưởng phòng tự quyết ghế mình được (lý do bắt buộc).
- Seed xếp phòng mọi người từ D0 ⟹ điều chuyển hiệu lực D0 bị chặn trừ người `placedDaysAgo: 1` (ITO1, ITO2, ENG1, ENG2, DES1) — nợ #98 sửa gốc.
- Ân hạn thu hồi ghost seat mặc định 7 ngày lịch (tham số 0–30); G2 không ân hạn. Tác vụ hoàn trả không có hạn là đúng (`QĐ-121e`, sau demo);
  G2 mở từ bảng không mang hạn hồ sơ ⟹ nợ #99. Hóa đơn K2 theo `requestId` không bị chặn khi không có lần mua ⟹ nợ #96 (Owner: sửa sau demo).
- Limitations/Exclusions cho slide: bản viết lời thường đã đưa Owner trong chat (LI-1…LI-10, EX-1…EX-8; LI-4/LI-6 rút gọn).

## 5. Chưa push / chưa commit

- Nhánh `docs/coordinator-2026-12-06-r10` (từ `origin/dev`): nợ #96, #97, #98, #99 + file này — **chưa push**, hỏi Owner.

## 6. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 06/12 lượt 9. Trả lời tiếng Việt, Skill Preflight trước khi hành động (bảng skill ở
> `D:/FPT/FALL2026/CLAUDE.md`). Đọc trước: BE `docs/reviews/coordinator/2026-12-06b/HANDOFF-CHAT.md` (worktree `D:/FPT/FALL2026/Code/coord-1204`, nhánh
> `docs/coordinator-2026-12-06-r10`), rồi các file nó liệt kê ở dòng đầu, rồi memory `MEMORY.md`. Kiểm bằng git/gh: `origin/main` (`41e7196fe`) + CD deploy,
> Docs `git status`. Vai trò: review/verify/audit + tài liệu; VPS chỉ đọc DB; không đăng nhập thay Owner; hỏi trước khi push/merge. Demo hội đồng 07/12 10:15.
> Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §3 theo thứ tự (bắt đầu từ mục 1 khi tôi báo đã seed xong lúc 23:30).
