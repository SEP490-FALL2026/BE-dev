# PROMPT làn Bảo — Đợt 3b P1 — sửa sau review (SPEC 0.9 §16, PLAN "Sửa 1.1") — 19/12/2026

**Thứ tự ưu tiên:** SPEC 0.9 (§16 thắng mọi mục trên) > PLAN ("Sửa 1.1" > "Sửa 1.0" > "Sửa 0.9") > prompt này > `PROMPT-BAO.md` > skill > tài liệu repo. Đọc trên nhánh tài liệu `docs/coordinator-2026-12-19` (điều phối gửi SHA khi giao).

## Đọc trước

- `SPEC.md` §16 (toàn bộ; **§16.9 thắng §16.1–§16.8**), §3.1, §4; `PLAN.md` "Sửa 1.1"; báo cáo review `review/REVIEW-D3B-P1-2026-12-19.md` và `review/REVIEW-D3B-P1-ADVERSARIAL-OPUS-2026-12-19.md` (cùng gói).
- Code mẫu: `licensing/provisioning/tasks/provisioning-holder.service.ts` (`requireCanBegin`, `personal`), `licensing/provisioning/tasks/provisioning-grant.policy.ts` (`beneficiaryGrantRefusal`), `licensing/public/account-identifier.policy.ts` (`isCompanyAccount`), `licensing/provisioning/provisioning.policy.ts` (`chooseAccount` — chỉ để tham khảo cách trim).

## Điều kiện bắt đầu

- `git fetch origin`; `origin/feat/d3b-role-right` = `2b78c3d63ac29789dcd46f02dcf422b973f553b1` (lệch ⟹ dừng, ghi `logs.txt`). Làm tiếp trên chính nhánh này, không rebase.

## Việc

1. **Bước 3b** (SPEC §16.1): `RoleRightQueryService.beneficiaryOf(tx, employeeId)`; `RoleRightGrantService` kiểm `LEFT` / `ACCESS_BLOCKED` (qua `beneficiaryGrantRefusal` đã chuyển sang `assignment.policy.ts` + `IdentityAccessApi.findDepartureBlock` so `blockedFrom <= hôm nay` — **SPEC §16.9 thắng**) / `NOT_STARTED` / `CONTRACT_ENDED` sau kiểm vai, trước kiểm ngày. Không thêm dependency thứ 9 cho `RoleRightGrantService`.
2. **Bước 4b** (§16.2): trim + `isCompanyAccount` ⟹ `ROLE_RIGHT.PERSONAL_ACCOUNT`; insert ghi chuỗi đã trim.
3. **`APPLICATION_RETIRED`** (§16.3) cho K2 và K4; cập nhật kiểu lỗi, `role-right.http-errors.ts` (ví dụ OpenAPI cho hai mã mới), `openapi.json` (`pnpm openapi:export`), operation vẫn 511.
4. **Test** (§16.5, §16.7): VD-26 (a–d), VD-27 (a, b), VD-28 (a, b), VD-9b trong `role-right.integration-spec.ts`; assertion `after` audit ở VD-1; ca CHECK `kind = 'SERVICE'` trong `role-right-migration.integration-spec.ts`; hai ca HTTP. Tên test bắt đầu bằng mã VD.
5. **MUT-12, MUT-13, MUT-14** (§16.6) chạy máy trên Postgres 17 cô lập: mỗi đột biến một lần, ghi assertion đỏ (tệp:dòng, Expected/Received), hoàn tác ngay, `git status` sạch.
6. Kiểm máy: `be-quick-check`, `pnpm test:gates`, `pnpm arch:check`, `pnpm test:integration -- test/integration/licensing/role-right` (đủ 3 spec, kể cả VD cũ). Push ⟹ `gh workflow run ci.yml --ref feat/d3b-role-right` ⟹ xanh ⟹ `gh workflow run nightly.yml --ref feat/d3b-role-right -f ref=<SHA 40>` (nightly có bước mutation do repo định nghĩa — chạy bình thường, đó là kiểm thử của repo, không phải thao tác bạn tự làm). Một run mỗi lần (`gh run watch <ID> --exit-status -i 30`).
7. `PROGRESS-D3B.md`: thêm mục "Sửa 0.9" (commit, lệnh, kết quả, bảng MUT-12–14, link CI + nightly, bảng GAP). Một dòng `D:/FPT/FALL2026/NOTE MD/logs.txt`: `<dd/mm hh:mm> feat/d3b-role-right fix <SHA7> CI <xanh|đỏ> <số GAP>`. Dừng chờ review. Không làm T3–T6.

Push chỉ `feat/d3b-role-right`. Không mở PR, không merge, không deploy. CI đỏ: sửa tối đa 3 vòng, vẫn đỏ ⟹ dừng, báo.

## Luật cứng

1. Làm đúng SPEC 0.9. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D3B.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
   - (a) SPEC **chưa nói** ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa** (hai câu / hai bước cho kết quả khác nhau ở cùng một ca), theo mức rủi ro (D16-AF):
     - **Vùng thường** (chữ, hiển thị, validation, đọc / lọc dữ liệu): tự phân tích code + nghiệp vụ, chọn cách hiểu hợp lý nhất, làm tiếp; ghi GAP gồm cả hai cách hiểu, cách đã chọn và lý do. Điều phối duyệt khi review.
     - **Vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB / thứ tự khóa, migration, hợp đồng API / mã lỗi): ghi GAP nêu cả hai cách hiểu, **dừng task đó**, báo điều phối; làm task khác không phụ thuộc trong lúc chờ.
   - (c) Viết test có **kỳ vọng không nằm trong bảng VD/MUT** (ca lai, ca biên tự nghĩ ra) ⟹ ghi GAP kèm tên test và kỳ vọng để điều phối duyệt; không tự coi đó là luật.
   - (d) SPEC lệch code thật (tên hàm, tệp, dòng không đúng) ⟹ ghi GAP; lệch làm đổi hành vi ⟹ dừng task, báo.
   - GAP chặn task thì dừng và báo.
2. Mỗi `VD-n` có ít nhất 1 test; tên test bắt đầu bằng mã VD. Không sửa kỳ vọng VD.
3. Test cũ chỉ đổi kỳ vọng khi SPEC đổi đúng hành vi đó; ghi lý do trong thân commit `SPEC <mục>: <cũ> ⟹ <mới>`.
4. Lựa chọn chưa có trong SPEC: vùng thường được tự chọn sau khi phân tích (ghi GAP, lý do); vùng nhạy cảm không tự quyết — đi qua GAP và dừng task đó (D16-AF).

Thêm: commit không attribution AI; mỗi việc 1–3 một commit; sửa ngoài allowlist PLAN "Sửa 1.1" ⟹ GAP, dừng (bài học `revocation-sla` lượt trước).
