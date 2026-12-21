# PROMPT Bảo — thêm test vùng thu hồi quyền theo vai (Đợt 3b, sau review `fix/d3b-role-right-end`) — 21/12/2026

Review: `review/REVIEW-D3B-ROLE-RIGHT-END-2026-12-21.md`. Mã §17 của bạn đúng; điều phối chạy đột biến thấy **4 đột biến sống** trên đường thu hồi (code đúng, chưa có test bắt). Lượt này **chỉ thêm test** (+ 1 câu README). Không sửa mã sản phẩm.

**Nhánh:** pull `origin/dev` mới nhất, tạo `test/d3b-role-right-tests` (ghi SHA nền vào PROGRESS). Nếu Owner báo `fix/d3b-role-right-end` **chưa** merge thì làm tiếp trên chính nhánh đó.

**Ưu tiên:** SPEC 3b 1.1 §18 (= bảng dưới) > prompt này > skill.

## Được sửa

- `test/integration/licensing/role-right-end-again.integration-spec.ts` (tệp chạm 800 dòng ⟹ tạo `role-right-end-scope.integration-spec.ts` cho VD-30 → VD-34).
- `src/modules/licensing/README.md`: chỉ câu `noReopenAfterFailure` ở mục Public API (dòng ~19) — thêm: "trừ khi truyền `reopenFailedClosedUntil` và lần đóng lỗi mới nhất có `closed_at` ≤ mốc đó (SPEC 3b §17)".
- Cần tệp khác ⟹ GAP, dừng.

## Ví dụ nghiệp vụ (integration, Postgres 17 cô lập; dựng bằng HTTP như VD-29 — đổi vai `PUT /api/v1/app-users/{id}/role`, đóng lỗi `h.claim` → `h.fail` → `h.closeFailed`; chỉ VD-32, VD-33 được chèn lý do bằng SQL như VD-25)

| VD    | Cho                                                                                                                                                                                                                    | Khi                                                                                                                                                     | Thì                                                                                                                                                                       |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VD-30 | A từng giữ `SPENDING_APPROVER`, có 1 quyền theo vai K2 và 1 ghế `PERSONAL` thường (không `role_right`); B **chưa từng** giữ vai, có 1 ghế `PERSONAL` thường; A đã thôi vai                                             | `openRoleRights(null, 200)` rồi `sweep`                                                                                                                 | Ứng viên chỉ có hàng quyền theo vai của A; sau `sweep`: đúng 1 tác vụ `REVOKE` nguồn `ROLE_ENDED` trên hàng đó; ghế thường của A và của B **không** có tác vụ / lý do nào |
| VD-31 | A thôi vai ⟹ `sweep` mở T1; IT đóng lỗi T1; **sau đó** A đổi từ `EMPLOYEE` sang một vai khác `SPENDING_APPROVER` mà fixture cho phép (vd. `IT_ADMIN`)                                                                  | Trước `sweep` assert: `max(revoked_at)` của vai `SPENDING_APPROVER` < `closed_at` của T1, và `max(revoked_at)` mọi vai của A ≥ `closed_at`; rồi `sweep` | Không tác vụ / lý do mới (mốc chỉ tính vai `SPENDING_APPROVER`)                                                                                                           |
| VD-32 | Hàng X (quyền theo vai của A, A đã thôi vai, `revoked_at` < `closed_at`): một tác vụ `DEPARTURE` của X đã `CLOSED_FAILED` mang lý do `ROLE_ENDED` còn đứng nhưng `reference_id` là **id khác** X; không có tác vụ sống | `sweep`                                                                                                                                                 | Mở **mới** một tác vụ `REVOKE` nguồn `ROLE_ENDED`, lý do `reference_id` = X (lần đóng lỗi kia không phải của `(ROLE_ENDED, X)`)                                           |
| VD-33 | Như VD-32 nhưng lý do `ROLE_ENDED` trỏ đúng X và **đã rút** (`withdrawn_at` có giá trị)                                                                                                                                | `sweep`                                                                                                                                                 | Như VD-32: mở mới một tác vụ `ROLE_ENDED` cho X. Nếu ràng buộc DB không cho dựng dữ liệu này ⟹ ghi GAP, bỏ VD-33 và MUT-24                                                |
| VD-34 | A thôi vai ⟹ T1; IT đóng lỗi T1; A được cấp lại vai rồi thôi vai lần 2 (`revoked_at` ≥ `closed_at`); A **được cấp lại vai lần nữa** trước `sweep`                                                                      | `sweep`                                                                                                                                                 | Không tác vụ mới (người đang giữ vai thì không thu hồi, dù mốc thời gian cho phép mở)                                                                                     |

## Đột biến (trên mã sản phẩm thật, chạy máy, hoàn tác ngay)

| MUT    | Đột biến                                                                                          | Test phải đỏ            |
| ------ | ------------------------------------------------------------------------------------------------- | ----------------------- |
| MUT-21 | `AssignmentRepo.openRoleRights` bỏ `seat.role_right AND`                                          | VD-30                   |
| MUT-22 | `RoleGrantRepo.lastSpendingApproverEndedAt` bỏ `role: 'SPENDING_APPROVER'`                        | VD-31                   |
| MUT-23 | `RevocationReadRepo.findClosedFailedRevocationFor` bỏ `referenceId` trong `reasons.some`          | VD-32                   |
| MUT-24 | Như trên nhưng bỏ `withdrawnAt: null`                                                             | VD-33                   |
| MUT-25 | `RoleRightEndService` bỏ dòng `if (await this.identity.lockSpendingApproverAmong(...)) return 0;` | VD-34 (và VD-20 sẵn có) |

## Kiểm

`be-quick-check`, `pnpm test:gates`, mọi spec integration `role-right*` trên Postgres 17 cô lập; push; CI rồi nightly trên SHA cuối. Ghi `PROGRESS-D3B-P2-BAO.md` mục "Thêm test sau review 21/12" **kèm bảng GAP** (không có thì ghi "Không có") và một dòng log. Không mở PR, không merge. Dừng chờ review.

## Luật cứng

1. Làm đúng SPEC 1.1 §18. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D3B-P2-BAO.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
