# PROGRESS — Đợt 6 rút gọn (`feat/redesign-w6l`)

> Nhánh: `feat/redesign-w6l` · Worktree: `D:/FPT/FALL2026/Code/w6l` · SPEC: bản **2.2** · PLAN: bản **2.2** · Số operation cuối: **482** (`479 → 480 → 481 → 482`).

**Skill-first:** `superpowers:executing-plans`, `superpowers:test-driven-development`, `.claude/skills/be-quick-check/SKILL.md`, `superpowers:verification-before-completion`, `ponytail` (mức `full`), `superpowers:dispatching-parallel-agents`, `superpowers:systematic-debugging`, `agent-skills:api-and-interface-design`, `.claude/skills/create-migration/SKILL.md`, `automation`.

## Cổng 0 & CI nền

| Mục | Giá trị |
| --- | --- |
| `origin/dev` khi tách | `f7995cba8` (chứa `SPEC.md` bản 2.2) |
| Migration cuối `dev` | `20261211000100_provisioning_evidence_documents` (< `20261213…`) |
| **CI nền (`dev`)** | Run **`46116992628`** (637 đỏ / 108 file — dùng làm mốc phân loại từng test + thông điệp; không chạy lại nền) |
| Số operation nền | `479` |

## Bảng gói

| Gói | W6-xx | Trạng thái | SHA | Ca SPEC | Lệnh kiểm + số thật | Ghi chú |
| --- | --- | --- | --- | --- | --- | --- |
| G0 | Khung đợt | xong-unit | `f47d0592` | PLAN §7 G0 | `typecheck`, `eslint`, `prettier`, `arch:check`, `rules:check`, `test:gates` 17/17 (349/349), `openapi:export` 0 drift; `covLines` 399→397, `exLines` 398→398, `479/479` ops | `D-1`; HTTP spec chờ CI |
| C-PAR | W6-10 | xong-unit | `21d83e5a` | §7.2 (A–G), §10.3 | `prisma:validate/generate`, `typecheck`, `eslint`, `prettier`, `arch:check`, `rules:check`, `test:gates` 17/17 (349/349), unit `7/7` (`60/60`) | M `20261213000000`; LUẬT 4(a) `itemProperties`; http/integration chờ CI |
| C-AUD | W6-11 | xong-unit | `2f88a6ea` (filter) + `cc2e4b63` (catalog) | §7.1 (A–M) | Filter `6/6` (`49/49`); Catalog `7/7` (`58/58`); D-3 impacted `76/76` (`1000/1000`); `typecheck`, `eslint`, `arch:check`, `rules:check`, `arch:routes && arch:docs:check` (`480` ops), `test:gates` `18/18` (`361/361`) | `D-2`, `D-3`; 378 actions, 5 dynamic families, 5 non-writers; HTTP/integration chờ CI |
| C-POL | W6-12 | xong-unit | `74c7432e` | §7.3 (A–H) | `typecheck`, `eslint`, `arch:check`, `arch:capabilities --module policies`, `rules:check`, `arch:routes && arch:docs:check` (`481` ops), `unit` `12/12` (`107/107`), `test:gates` `18/18` (`361/361`) | `BODYLESS_RESPONSES` + `409`; `policies-document.http-spec.ts` & `policy-document-published-only.integration-spec.ts` chờ CI |
| C-KPI2 | W6-13 | xong-unit | (vừa commit C-KPI2) | §7.4 (A–H, C2–C7, D2, D3) | `typecheck`, `eslint`, `prettier`, `arch:check`, `arch:capabilities --module requests`, `rules:check`, `arch:graph && arch:routes && arch:docs:check` (`482` ops), `unit` `3/3` (`26/26`), `test:gates` `18/18` (`361/361`) | Khóa `(requestId, stepCreatedAt)`, `medianOfSeconds`, loại `SERVICE_ACCOUNT`, 1 tx + audit page 500; http/int chờ CI |
| C-K3 | W6-15 | chưa | — | §7.5 (A–H) | — | — |
| Kiểm gộp | — | chưa | — | PLAN §7 | — | trước M-MSG |
| M-MSG | W6-16 | chưa | — | §7.6 (A–G) | — | sau Kiểm gộp |

## Đột biến (chạy tay, `git restore`, chạy lại xanh)

| Gói | Mục | Đột biến | Kết quả đỏ đúng ca | Sau `git restore` |
| --- | --- | --- | --- | --- |
| C-PAR | W6-10 | Bỏ `reason` khỏi `after` audit (`parameter-change.service.ts`) | ĐỎ 2/10 (Ca A, Ca E) | Khôi phục `after.reason`, 10/10 PASS |
| C-AUD | W6-11 (filter) | Bỏ `\.` khỏi `actionPrefix` regex (`audit-event.dto.ts`) | ĐỎ 1/8 (`actionPrefix without trailing dot`) | Khôi phục `\.`, 8/8 PASS (`6/6` suites `49/49`) |
| C-AUD | W6-11 (gate) | Sửa `'NON_WORKING_DATE.ADDED'` → `'NON_WORKING_DATE.MUTATED'` (`non-working-dates.service.ts:65`) | ĐỎ 2/12: Rule 1 (`MUTATED`) và Rule 2 (`ADDED`) | `git restore`, 12/12 PASS (`18/18` gates `361/361`) |
| C-POL | W6-12 | Sửa tạm `HTML_ESCAPES['<']` thành `'<'` (`policy-document.policy.ts`) | ĐỎ 1/9 (Ca E `escapes HTML special characters`) | Khôi phục `'&lt;'`, 9/9 PASS (`12/12` suites `107/107`) |
| C-KPI2 | W6-13 | Bỏ trừ `requestExcluded` (`request-timing-summary.policy.ts:174-176`) | ĐỎ C7 (`11400`→`15000`) & Service test (`3600`→`7200`) | Khôi phục `- requestExcluded`, `3/3` suites `26/26` PASS |

## CI GitHub

| Lần | Cổng / lúc | Nhánh | Run id · link | Kết quả | So với nền `46116992628` |
| --- | --- | --- | --- | --- | --- |
| 0 | Nền `dev` | `dev` | `46116992628` | 637 đỏ / 108 file | Mốc gốc |
