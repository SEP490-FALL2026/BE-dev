# HANDOFF 7 — chat điều phối 16/12/2026 → chat điều phối sau

> **Đọc theo thứ tự:**
>
> 1. File này.
> 2. `../2026-12-13/DECISIONS.md`, mục "16/12" (D16-A → D16-W).
> 3. Gói Đợt 3: `../../packages/d3-luat-request-2026-12-16/` (`SPEC.md` 1.0, `PLAN.md` 1.0, `PROMPT-BAO.md`, `PROMPT-NEON.md`, `R12-INVENTORY.md`, `SCOPE.md`, `egm/00-TONG-HOP.md`).
> 4. Gói 1c: `../../packages/d1c-tai-lieu-ngan-sach-2026-12-14/`.
> 5. Memory `MEMORY.md`.
>
> Handoff trước: `../2026-12-15/HANDOFF-CHAT-6.md`.

## 1. Luật làm việc (bổ sung trong chat này, đã ghi memory)

- **Codex trong review:** `gpt-6.2-sol`, mức suy nghĩ `high`. Ghi rõ cả hai trong lệnh gọi, vì cấu hình mặc định là `medium`. Chỉ dùng `gpt-6.3-astra` cho review nặng, và hỏi Owner trước.
- **Hồ sơ review:** từ Đợt 3, tổng hợp EGM và báo cáo review code được chép vào `packages/<gói>/{egm,review}/` cùng PR tài liệu. Báo cáo của reviewer phải lưu **nguyên văn** ra tệp ngay khi nhận.
- **Handoff:** luôn đưa vào `docs/reviews/coordinator/<ngày>/`. `D:/FPT/FALL2026/.dev/docs` chỉ là chỗ làm việc.
- **EGM** giữ như HANDOFF-CHAT-6 §1: 7 vòng; 3 vòng mạnh chạy Codex, 4 vòng chạy Sonnet. Phần sửa lớn sau EGM cần 1 reviewer readiness đọc riêng trên Codex.

## 2. Trạng thái (16/12/2026, cuối chat)

| Hạng mục            | Trạng thái                                                                                                                                                                                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin/dev`        | `c7c48d0b6`. Gồm Đợt 2 (#240 fix #236, #241 nhánh B, #242) và 1c N1 (#244, #245).                                                                                                                                                                                                           |
| `origin/main`       | `7198f8f7c` (#243 `dev → main`, Owner merge). Chưa có 1c N1. **Chưa kiểm VPS** sau deploy và reset.                                                                                                                                                                                         |
| Đợt 1c              | N1 đã merge. Owner đã giao **Neon N2** và **Bảo P1** chạy song song (16/12). Kế tiếp: review và merge N2 trước, Bảo rebase rồi review và merge, rồi Neon pha 2 (AI-module; BE nếu làn Bảo merge trước 22/12 23:59). Báo FE đổi hợp đồng gửi phiên bản / `ASK` (D15-26) trước khi deploy 1c. |
| Đợt 3               | SPEC/PLAN 1.0 đã chốt: EGM 7 vòng trên bản 0.2, rồi 3 lượt readiness trên Codex. Prompt sẵn: Bảo (A-cat ⟹ B), Neon (A-req ⟹ C). **Chỉ giao sau khi 1c merge hết**, kể cả `…5700` của pha 2, hoặc khi điều phối ghi rõ bỏ phần BE pha 2.                                                     |
| Review code hôm nay | Fix #236: `packages/d2-thu-hoi-2026-12-13/review/REVIEW-FIX-236-2026-12-16.md`. Nhánh B: `REVIEW-B-FINAL-2026-12-16.md`. N1: `packages/d1c-…/review/REVIEW-N1-2026-12-16.md`.                                                                                                               |

## 3. Việc của chat sau (theo thứ tự)

1. **Kiểm VPS sau deploy** Đợt 1 + 1b + 2 (Owner đã merge `main`), chỉ đọc. Danh sách kiểm theo HANDOFF-CHAT-5 §3.3. Thêm: hồ sơ nghỉ việc `HANDING_OVER` đã qua ngày cuối có bị job hằng giờ tự chuyển sang nghỉ việc không (ENG4 từ hôm sau seed). Sau đó viết tài liệu API cho FE.
2. **Gói 1c:**
   - Review đầy đủ N2 (Neon), merge.
   - Bảo rebase P1 lên N2, review đầy đủ, merge.
   - Pha 2 của Neon: chạy eval trên app dev nếu Owner cho phép.
   - Có migration thì mở PR `merged-migrations.txt`.
3. **Đợt 3:** khi 1c đủ điều kiện (prompt §"Điều kiện bắt đầu"), báo Owner giao `PROMPT-BAO.md` và `PROMPT-NEON.md`.
   - Thứ tự merge: A-cat ⟹ A-req ⟹ B ⟹ C. Lệch thứ tự thì đổi tên migration trước khi merge.
   - Trước ngày deploy Đợt 3: soạn runbook DB trắng (SPEC §11.3.5, §12.2; `docs/guides/containers.md:406-413`).
4. **Docs Đ8:**
   - Ghi các quyết định D12 → D16 vào `Docs/Decisions/project-decisions.md`.
   - BRD, US, MF-1 case B, SBF-15, `QĐ-22`, `QĐ-50a`, `QĐ-121b` (thu gọn), D14-37 (sửa) theo SPEC Đợt 3 §9.
5. **Backlog:**
   - Ghi vào `BACKLOG.md`: biên cờ `overdue` của dòng quyền (đột biến B6 của nhánh B sống), trường `RevocationTaskFacts.dueOn` thừa, các mục còn lại của HANDOFF-CHAT-6 §2.
   - Cập nhật trạng thái `TONG-HOP-VIEC.md` (Đ1, Đ2 xong; Đ3 có gói).

## 4. Đã trả lời Owner (để không hỏi lại)

- Sau Đợt 3 vẫn còn góp ý review 3 ở Đ4 (FB-08, 09, 14, 17, 18), Đ7 (FB-28, 29, 30), Đ8 (FB-01, 02, 03, 25, 26, 27). Còn Đ5, Đ6, Đ9 và rà soát nghiệp vụ, rồi Prompt 4+6.
- Gói Đợt 3 đã gồm mọi mục Owner hỏi: rà soát, điều chuyển kho, đề xuất phần mềm mới, API năm tài chính, `image4.png` (BL-#96), `shared-pool-budget-gaps`, `image3.png`, `gói.md`.

## 5. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 16/12. Trả lời tiếng Việt, Skill Preflight trước khi hành động, tuân `D:/FPT/FALL2026/AGENTS.md` + `CLAUDE.md`
> (EGM 7 vòng; Codex review dùng `gpt-6.2-sol` high; review code chuẩn đầy đủ §4). Đọc trước: BE `docs/reviews/coordinator/2026-12-16/HANDOFF-CHAT-7.md` và các file nó liệt kê, rồi memory
> `MEMORY.md`. Kiểm bằng git/gh: PR mở, `origin/dev`, `origin/main`, các nhánh `feat/d1c-*`, `git worktree list`, `D:/FPT/FALL2026/NOTE MD/logs.txt`. Vai trò: SPEC/PLAN/PROMPT, tài liệu,
> review code chuẩn đầy đủ, merge khi review đạt (squash, rồi PR `merged-migrations.txt` khi có migration); không code; không tự quyết — verify rồi hỏi Owner; hỏi trước khi push tài
> liệu; làm tài liệu trong worktree tạm rồi xóa. Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §3 của handoff theo thứ tự.
