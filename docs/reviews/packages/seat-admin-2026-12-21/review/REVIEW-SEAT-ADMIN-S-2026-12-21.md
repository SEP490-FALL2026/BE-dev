# Review code — Seat admin phương án S (`fix/seat-admin-s`, SPEC 1.3) — 21/12/2026

| #   | Bước | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Skill đã đọc | [x] | `code-review-and-quality`, `verification-before-completion` (đọc trước review). Vùng đọc/lọc dữ liệu usage, không tiền/quyền/DB ghi ⟹ `security-and-hardening`, `doubt-driven-development` không bắt buộc; tự phản biện ở dòng 12 |
| 2 | Nhánh, base, SHA | [x] | `fix/seat-admin-s` từ `d5adfd647`; SHA cuối `1fc5120b2aeb611e243191277386e96a68824850`; mã cuối `91be18cfea70fc8287b93cf3ba7899e793c7bf83` (`1fc5120b2` chỉ thêm `PROGRESS-SEAT-ADMIN.md`, `git diff --stat 91be18cfe 1fc5120b2` = 1 tệp docs). 16 tệp, +581/−24 |
| 3 | Đọc toàn bộ diff `src/` + `prisma/` | [x] | `plan-usage.repo.ts` (+51, truy vấn admin đã khai của workspace đang phục vụ, hai nhánh dòng mở / thuê bao không dòng), `plan-facts.service.ts` (+8, `businessToday` + `workingAdminsAmong` cùng `tx`), `catalog.api.ts` (+5), `vendor-import-people.policy.ts` (+`declaredAdmin`), `vendor-import-people.service.ts` (+2, đọc một lần mỗi lần xác nhận). Không có `prisma/` |
| 4 | Test / seed / README | [x] | Kỳ vọng đổi: `seed-rerun` VD-9 `NO_ASSIGNMENT` `[ENG1, ITA2]` ⟹ `[ENG1, ENG3]` (SPEC §4.1–§4.2, đúng); `shared-demo-v5-chatgpt.spec` thêm `NV-ENG3` (SPEC §4.1). README catalog/usage/seed, `DEMO-DATA-MAP` cập nhật đúng |
| 5 | Đối chiếu SPEC, GAP | [x] | §2.1 điều kiện workspace phục vụ ⟹ `plan-usage.repo.ts:44–88`; §2.1 "còn làm việc" ⟹ `workingAdminsAmong`; §2.2–§2.3 (ACTIVITY vẫn mở) ⟹ VD-2; §2.5 không đổi alias/khẩn cấp. GAP-1 (tự viết điều kiện "đang phục vụ" vì `isLineServingOn` ở capability cao hơn, vùng thường) — **duyệt**. GAP-2 (chọn `NV-ENG3`) — **duyệt**. GAP-3 (khóa thêm `NV-ENG1 act/mem true` — trạng thái seed sẵn có) — **duyệt**, không phải luật mới. Không thấy ca hai nghĩa hay kỳ vọng ngoài bảng khác |
| 6 | Kiến trúc | [x] | `usage → CatalogApi` (cạnh có sẵn); truy vấn ở `plan/` không import `subscription-line/`; `pnpm arch:check` xanh trong CI `quality` |
| 7 | Migration | [-] | Không có migration |
| 8 | Production wiring | [x] | `VendorImportPeopleService.openMemberFindings` (đường xác nhận import thật) gọi `CatalogApi.getWorkingDeclaredAdminsOfApplication`; không route mới, `openapi.json` không đổi |
| 9 | Bảo mật / quyền | [x] | Không route mới; chỉ bớt mở evidence `MEMBER` cho admin còn làm việc; admin đã nghỉ / bị chặn / mất vai vẫn mở (VD-6) |
| 10 | ≥ 5 đột biến tự chạy | [x] | Postgres 17 cục bộ (container `slm-review-db`), `vendor-import-declared-admin.integration-spec.ts` gốc 7/7. M-A bỏ `status: 'ACTIVE'` ⟹ đỏ VD-5 (3 thay 2); M-B bỏ điều kiện `endDate` ⟹ đỏ VD-5; M-C bỏ điều kiện `startDate` ⟹ đỏ VD-5; M-D `lines: { none }` ⟹ `{ some }` ⟹ đỏ VD-5; M-E bỏ `closedAt: null` của thuê bao ⟹ **sống** (thiếu fixture thuê bao đã đóng nhưng `ACTIVE` — nợ test nhỏ vùng đọc, đưa backlog 145). Coder MUT-1..6 cũng đỏ đúng đích |
| 11 | CI + nightly đúng SHA | [x] | CI `50806648948` 8/8, nightly `50806654820` 6/6, `headSha` `91be18cfe` = mã cuối; commit sau chỉ docs |
| 12 | Phản biện | [x] | Tự phản biện (`D20-1`): chỗ dùng khác của `MEMBER` (chỉ `openMemberFindings`), lần nhập thứ hai (đọc lại mỗi lần), admin của ứng dụng khác cùng vendor (VD-4), thuê bao không dòng (VD-5). Không Opus. Không chạy chéo khác hãng: vùng không nhạy cảm, SPEC đã qua Codex `egm/04`–`egm/07` |
| 13 | Tra code | [x] | `git show`/`git diff origin/dev...origin/fix/seat-admin-s` |
| 14 | Báo cáo reviewer phụ | [-] | Không dùng reviewer phụ |
| 15 | Trung thực | [x] | Đã đọc toàn bộ diff, chạy integration + 5 đột biến cục bộ. Chưa chạy lại toàn bộ suite cục bộ (dựa CI đúng SHA) |
| 16 | Sau merge | [ ] ⟹ làm khi merge | Kiểm `dev` chứa đúng patch; không có migration |

**Kết luận:** Đạt, merge được. Nợ nhỏ: backlog 145 (fixture thuê bao đã đóng). Sau merge: Codex sửa Docs `QĐ-147a`, US-13-08 AC-6, SBF-08 theo `D21-11`, đóng backlog 129.
