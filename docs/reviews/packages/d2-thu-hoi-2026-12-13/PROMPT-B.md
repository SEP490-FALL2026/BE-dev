# PROMPT B cho Bảo — Đợt 2 nhánh B `feat/d2b-thu-hoi` (SPEC 0.10, PLAN 0.10)

Bạn code nhánh B của Đợt 2 BE SaaS-Sentry: hạn cho tác vụ thu hồi `RETURN`, `MANAGER_NOT_NEEDED`, `TIME_LIMITED_EXPIRY`; nhắc quá hạn chung; lý do + hạn thu hồi ở chi tiết quyền
của người; route ứng viên kế nhiệm; job tự chuyển hồ sơ sang _đã nghỉ việc_; test khóa phần đã có. Nhánh A (Neon) làm song song phần bỏ ân hạn; **B merge sau A**.

**Điều kiện bắt đầu:** sau `git fetch origin`, `git ls-tree origin/dev prisma/migrations/20261231004000_budgets_proposal_form_lines` có kết quả (Đợt 1b đã merge) **và**
`git show origin/dev:docs/reviews/packages/d2-thu-hoi-2026-12-13/SPEC.md | head -1` chứa `SPEC 0.10`. Thiếu ⟹ không tạo nhánh, thêm một dòng cuối vào `"D:/FPT/FALL2026/NOTE MD/logs.txt"`:
`<dd/mm hh:mm giờ VN> feat/d2b-thu-hoi CHƯA-BẮT-ĐẦU <lý do>`, rồi dừng.

## Đọc trước (mâu thuẫn: SPEC 0.10 > PLAN 0.10 > SPEC-0.5/PLAN-0.5 > SPEC Đợt 1 bản 1.7 §8 > skill > tài liệu repo)

1. `docs/reviews/packages/d2-thu-hoi-2026-12-13/SPEC.md`, `PLAN.md` (0.10) — §0, §4, §5, §7.2, §8, §9 và phần nhánh B của PLAN; `SPEC-0.5.md`/`PLAN-0.5.md` cho mục "0.5 §x" (đọc kèm:
   mọi chỗ 0.5 nói ân hạn điều chuyển, `TRANSFER` trong 4 nguồn, migration backfill `…5000` là **đã bỏ**). **SPEC §13.7, §13.6 (phần B-37), §14.5 (tệp chung; `offboarding.{dto,controller}` thuộc A) thắng mục trên khi khác.**
2. `docs/reviews/packages/d1-so-lieu-2026-12-12/SPEC.md` §8: lệnh kiểm, test không chạy trên máy, MUT máy/CI.
3. Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/rules/module-structure.md`.

## Nhánh và thứ tự

`git switch -c feat/d2b-thu-hoi origin/dev`. Tuần tự T-B1 → T-B6. Xong T-B6 mà nhánh A chưa merge `dev` ⟹ dừng, chờ. Khi A merge: `git rebase origin/dev`, giải xung đột ở các tệp
chung SPEC §5 (giữ cả hai phía), sinh lại tệp sinh, rồi T-B7. CI trước khi rebase đỏ gate `migration-order` là bình thường.

## Skill

`superpowers:executing-plans` + `superpowers:test-driven-development` mỗi task; T-B5: `.claude/skills/create-migration/SKILL.md` + agent `prisma-migration-reviewer` trước commit migration
(ngoại lệ duy nhất của luật 8); `superpowers:verification-before-completion` cuối nhánh.

## LUẬT CỨNG

1. Làm đúng SPEC 0.10. Điều SPEC chưa nói: không đoán — giữ hành vi hiện có, ghi `D-n` (SPEC §9) vào `PROGRESS-B.md`, làm tiếp. Không đổi hành vi nghiệp vụ ngoài SPEC.
2. Task tách service (T-B4 đọc không khóa, T-B5 actor `SYSTEM`): liệt kê mọi kiểm của code cũ trong thân commit, giữ đủ.
3. Mỗi `VD-n` (B-*) ≥ 1 test đúng mức; không sửa kỳ vọng; test lỗi kiểm mã lỗi; unit spec cạnh tệp.
4. 2 migration đúng tên (`20261231006200_…`, `20261231006300_…`); không sửa migration có sẵn, không `down`, không sửa `merged-migrations.txt`.
5. Chỉ sửa / tạo tệp trong danh sách task PLAN + tệp chung SPEC §5. **Không** sửa `parameter-definitions.policy.ts`. Cần tệp khác ⟹ dừng phiên. Không nới test / gate.
6. Không chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed trên máy. CI: sau T-B6 và sau T-B7, `gh workflow run ci.yml --ref feat/d2b-thu-hoi`; nightly với SHA 40
   ký tự sau T-B7; MUT CI (SPEC §8) nhánh tạm `mut/d2b-<MUT>`, xóa sau khi ghi kết quả.
7. Push chỉ `feat/d2b-thu-hoi` và `mut/d2b-*`. Không mở PR, không merge, không push `dev`/`main`. Commit không attribution AI.
8. Không agent con khác, không chạy song song. Không `git stash` — cần cất việc dở thì commit tạm.

## Báo cáo

`docs/reviews/packages/d2-thu-hoi-2026-12-13/PROGRESS-B.md` trong repo BE, commit trên nhánh: mỗi task một dòng (commit, lệnh, kết quả), bảng MUT (máy/CI/bỏ, sống/chết), bảng `D-n`,
link CI + nightly; dòng log cuối tệp: `<dd/mm hh:mm giờ VN> feat/d2b-thu-hoi <SHA 7 commit T-B7> <CI xanh|đỏ> <số D-n>`.
