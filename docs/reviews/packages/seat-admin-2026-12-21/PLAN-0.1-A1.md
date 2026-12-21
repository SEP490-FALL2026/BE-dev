# PLAN 0.1 — Seat của admin workspace (NHÁP)

Một làn, nhánh `feat/workspace-admin-seat`. Bắt đầu sau khi làn T Đợt 4 merge (cùng sinh lại `openapi.json`) và Owner chốt D-1, D-2.

| Task | Việc                                                  | Tệp chính                                                                                                                                        | VD            |
| ---- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------- |
| T1   | Migration, Prisma, DTO, repo, service, audit, openapi | `prisma/`, `catalog/workspace/`                                                                                                                  | VD-1 → VD-3   |
| T2   | `holdersOfSubscriptions`, hai cờ, bộ lọc              | `catalog/public/catalog.extension-points.ts`, `catalog/workspace/`, `licensing/assignment/occupancy/`, `licensing/assignment/assignment.repo.ts` | VD-4 → VD-9   |
| T3   | Miễn trừ ở `SBF-08`                                   | `catalog/public/`, `catalog/workspace/`, `usage/vendor-import/confirmation/`                                                                     | VD-10 → VD-16 |
| T4   | Test tiền, README hai module, mô tả API cho FE        | `test/integration/`, README                                                                                                                      | VD-17         |

Rủi ro: `assignment.repo.ts` và `assignment/` cũng do `fix/d3b-role-right-end` và làn S Đợt 4 sửa ⟹ kiểm nhánh nào đã merge trước khi giao SHA. Chạy MUT-1 → MUT-6 trước khi báo xong. Docs phải sửa: `QĐ-77d`, `QĐ-121b`, BRD `FR-1.12`, US-04-14, US-07-14 AC-3, US-13-08, SBF-08, SBF-20, Use Case liên quan.
