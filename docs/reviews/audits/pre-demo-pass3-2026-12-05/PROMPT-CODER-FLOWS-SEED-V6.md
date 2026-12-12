# PROMPT coder (Neon hoặc Codex) — flow test 5 MF xanh lại trên seed v6 (06/12/2026, prompt 1.0)

Người làm: **một** chat coder (Owner dán). Hạn: `PACKAGE READY` trước 06/12 18:00. Log: `D:/FPT/FALL2026/NOTE MD/logs-flows-seed-v6.txt` (ghi sau mỗi file).

## 0. Skill Preflight (ghi đầu log)

`superpowers:systematic-debugging`, `superpowers:test-driven-development`, repo `be-quick-check`, `superpowers:verification-before-completion`. Đọc đủ `SKILL.md`.

## 1. Bối cảnh (điều phối đã kiểm)

- `dev` = `dcaa2693d` (seed v6 PR #179 + budget-pool PR #177). Nightly `workflow_dispatch` run `47582129787` trên đúng SHA: **flows đỏ 9/12 file, 48 test**:
  `mf1-group-request`, `mf1-request-contract`, `mf2-offboarding`, `mf4-budget`, `mf5-ghost-seat`, `mf5-rightsizing`, `mf5-rightsizing-edges`,
  `mf5-rightsizing-no-head`, `purchase-invoice`.
- Nguyên nhân chính (25 lỗi): flow tìm gói theo **tên cũ** — `'Figma Professional'`, `'Canva Teams'`, `'ChatGPT Team'` (`test/flows/*.flow-spec.ts`,
  `FlowCalls.planId`/`subscriptionOf` ném "The catalog has no requestable plan …"). Seed v6 đổi tên: `Professional (Full seat)` / `Professional (Dev seat)`,
  Canva `Business`, ChatGPT `Business`, Claude `Team (Standard)` / `Team (Premium)` (bảng giá `src/cli/seed/fixture/shared-demo-v5/README.md`).
- Nguyên nhân khác cần tự chẩn đoán từng file: `mf4-budget` giả định kỳ `năm + 2` đang mở (seed v6 có kỳ 2026, 2027 đã khóa + phiên bản Y+1 SENT/DRAFT/
  CHANGES_REQUESTED); `mf2-offboarding` (`Cannot read properties of undefined (reading 'accessBlocked')`), `mf5-*` (403/422/`items` undefined) — có thể do
  dữ liệu seed v6 khác (người, ghế, ngày, `owning_department`, kho sắp hết).
- Ngoài phạm vi (đỏ/cancel từ trước 03/12, ghi nợ, **không sửa**): job `integration` nightly bị hủy do quá `timeout-minutes: 50`; job `mutation` có đột biến
  `UNAPPLIED`/`SURVIVED` (`n1-disposal`, `authorization`, `invitation-invalidation`).

## 2. Hành vi đúng

Flow test kiểm **luật nghiệp vụ**, dữ liệu chỉ là điểm tựa. Sửa flow cho khớp dataset v6, **không** đổi kỳ vọng nghiệp vụ (mã lỗi, trạng thái, ai được làm gì,
số tiền tính theo luật). Chỗ một flow dựa vào dữ liệu v5 không còn (vd kỳ `năm+2`): flow **tự dựng** điểm tựa qua API (tạo/mở kỳ, chọn người/ghế đúng điều
kiện) như các flow đã làm, không thêm dữ liệu vào seed, không đọc/ghi SQL vào bảng nghiệp vụ ngoài cách các flow hiện có đã dùng.

## 3. Ví dụ nghiệp vụ (`VD-n`)

| # | Kiểm | Kết quả đúng |
| --- | --- | --- |
| VD-1 | `pnpm test:flows` toàn bộ trên DB test riêng | 12/12 file xanh (trừ file đang `skip` sẵn), 0 test đỏ |
| VD-2 | Mỗi `it` đã sửa | Kỳ vọng mã lỗi/trạng thái/vai **giữ nguyên chữ** như `origin/dev` (so `git diff` từng `expect`); chỉ đổi tên gói, người, kỳ, số tiền suy từ giá v6 |
| VD-3 | Tìm gói theo tên | Không còn chuỗi `'Figma Professional'`, `'Canva Teams'`, `'ChatGPT Team'` trong `test/flows/**`, `test/support/flows/**` |
| VD-4 | Nightly `workflow_dispatch` với **SHA đầy đủ** của commit cuối | job `flows` xanh |

## 4. LUẬT CỨNG

1. Chỉ sửa `test/flows/**`, `test/support/flows/**` (và helper test dùng chung nếu buộc phải). **Không** sửa `src/**`, seed, migration.
2. Không nới kỳ vọng nghiệp vụ, không `skip`/xóa `it`. `it` nào không thể giữ trên dataset v6 ⟹ ghi `D-n "cần Owner"`, giữ nguyên, báo.
3. Test lỗi assert **mã lỗi**, không chỉ status.
4. Kiểm local: DB test riêng theo `test/README.md` (container tên `flows-v6-db`, cổng trống bất kỳ); `be-quick-check`. CI: push nhánh `fix/flows-seed-v6` từ
   `origin/dev`, chạy `gh workflow run nightly.yml -f ref=<SHA đầy đủ>` và CI thường của nhánh.
5. Không mở PR, không push `dev`/`main`, không đụng VPS/`.env*`. Không tạo agent con/fork. Không thêm dependency.
6. Làm không người trông: cần chọn ⟹ phương án an toàn nhất, ghi `D-n` (quyết định, lý do, cách đảo) và làm tiếp.

## 5. Bàn giao

`PACKAGE READY — fix/flows-seed-v6 @ <SHA>`: bảng file ⟹ nguyên nhân ⟹ cách sửa; số test trước/sau; `git diff --stat`; nightly run id + kết luận job `flows`;
danh sách `D-n`. Điều phối review (đọc từng `expect` đã đổi) rồi mở PR.
