# Readiness xác nhận, lát I bản 0.6 (Opus, 25/12/2026)

Mã đọc tĩnh trên worktree `be-docs-coordinator`; `src/`, `prisma/`, `test/` không khác `f40d30661`. Đường dẫn rút gọn tính từ `src/modules/`.

**Tổng: 0 Critical, 5 Required. Kết luận: CHƯA giao được**, nhưng cả năm điểm chỉ cần sửa chữ, không cần Owner chọn. R-2 và R-5 là lỗi hành vi. R-1, R-3, R-4 làm gate hoặc test không thể xanh.

---

## Phát hiện

### R-1 · Required · PLAN §0, §1, §3: ba chỗ đặt tệp làm `pnpm check` đỏ

**Kịch bản.** Coder đặt tệp đúng tên PLAN ghi thì gate kiến trúc đỏ ở ba chỗ:

1. **Vòng giữa hai capability.** `licensing/seat-purchase/seat-purchase-pending.repo.ts` được gọi qua `SharedPoolService` ⟹ `shared-pool` → `seat-purchase`, trong khi `seat-purchase` đã → `shared-pool`.
   - Bằng chứng: `licensing/seat-purchase/seat-purchase-route.service.ts:30`; `test/gates/capability-graph.gate-spec.ts`, ca _has no cycle between its capabilities_.
2. **Vòng giữa hai tệp.** `WorkspaceChoice` khai ở `shared-pool.policy.ts` mà `shared-pool.errors.ts` dùng lại; `policy` đã import `errors`. `import type` vẫn bị tính.
   - Bằng chứng: `licensing/shared-pool/shared-pool.policy.ts:2`; `.dependency-cruiser.cjs` luật `no-circular`, `tsPreCompilationDeps: true`.
3. **Sai tên cửa vào của nhóm.** `usage-rules/workspace/workspace-evidence.policy.ts` được gọi từ `usage-rules.service.ts` và `usage-rules-seat.service.ts`. Luật chỉ cho gọi tệp tên `*-workspace.(service|policy|types).ts`.
   - Bằng chứng: `.dependency-cruiser.cjs` luật `group-entry-from-capability`.

Ngoài ra, PLAN §3 không nói đặt _service dùng chung trong `usage`_ ở đâu. Đặt trong `vendor-import/workspace/` thì `usage-evidence` gọi vào sẽ vi phạm luật `group-is-private`.

**Chữ thay.**
- §0 và danh sách _Tệp_ của §1: đổi `licensing/seat-purchase/seat-purchase-pending.repo.ts` thành `licensing/shared-pool/shared-pool-pending.repo.ts`. Thêm: _`SharedPoolService` nhận thêm `WorkspaceApi` (tham số thứ 7) và repo này (thứ 8, đủ trần). Không đặt repo ở `seat-purchase/`: `seat-purchase` đã import `shared-pool`, gate `capability-graph` đỏ._
- §1, khối mã: _`WorkspaceChoice` khai ở `licensing/shared-pool/shared-pool.types.ts` (mới); `shared-pool.policy.ts` và `shared-pool.errors.ts` cùng import từ đó._
- §3: đổi đường dẫn thành `optimization/usage-rules/workspace/evidence-workspace.policy.ts`.
- §3, câu _Một service dùng chung trong `usage`_: thêm _đặt ở `usage/usage-evidence/serving-workspace.service.ts`; `vendor-import/workspace/import-workspace.service.ts` và `UsageEvidenceService` cùng gọi_.

### R-2 · Required · PLAN §1, gạch đầu dòng _Đếm tác vụ đang chờ_: thuê bao sang kỳ mới thì tác vụ đang mở không được đếm

**Kịch bản.**
- 15/12: ghi trước kỳ sau, bắt đầu 01/01.
- 28/12: cấp cho một người. Quyền của tác vụ nằm ở thuê bao **kỳ cũ**; phần mang sang kỳ mới là một quyền khác, không có tác vụ.
- 02/01: tác vụ vẫn mở, kỳ mới hết seat. IT mua thêm cho Request đó ở dòng của kỳ mới.

`subscriptionIds` lấy từ thuê bao còn cấp được nên chỉ có kỳ mới. Số chờ thành 0 ⟹ 409 `SEAT_PURCHASE.STOCK_AVAILABLE` dù chỗ trống bằng 0. Hôm nay đếm cả gói nên ra 201. Đây là lỗi mới do cách sửa Z-1, và gặp cả khi công ty chỉ có một workspace.

**Bằng chứng.**
- `licensing/assignment/assignment.service.ts:329`: `carryToNextPeriod` chạy ngay lúc cấp.
- `licensing/assignment/assignment-carry.repo.ts`, hàm `carry`: chèn quyền mới, quyền cũ giữ nguyên thuê bao.
- `catalog/subscription/subscription-granting.repo.ts`, `notTakenOverOn`: loại kỳ cũ khi kỳ sau đã chạy.
- `licensing/provisioning/provisioning-task.repo.ts:622`: hôm nay đếm theo gói.
- `catalog/subscription-line/purchase/seat-purchase.policy.ts:79-88`.

**Chữ thay (thay gạch đầu dòng đó):**
> - [ ] Đếm tác vụ đang chờ theo **workspace**, không theo `subscriptionIds`: đọc `subscription_id` của mọi tác vụ cấp đang mở của gói, đổi sang workspace bằng `WorkspaceApi.workspaceIdsOfSubscriptions` (khai ngay ở I1, I3 dùng lại); đếm tác vụ cùng workspace với thuê bao được mua, **hoặc chưa gắn thuê bao nào**. Tác vụ còn nằm ở kỳ trước của thuê bao vẫn được đếm. `W3-18` ở `seat-purchase-concurrency.integration-spec.ts` phải xanh mà không sửa kỳ vọng.

**Thêm VD (và vào danh sách VD của PLAN §1):**
> VD-I1g · Kỳ sau ghi trước; tác vụ cấp mở ở kỳ cũ; nay kỳ sau đã chạy và hết seat, tác vụ vẫn mở · `POST /subscription-lines/{dòng của kỳ sau}/purchases` cho Request của tác vụ đó · 201, dòng của kỳ sau tăng 1 seat · integration

### R-3 · Required · VD-I1e và PLAN §1 _dựng hai thuê bao **cùng** workspace_: API không dựng được

**Kịch bản.** DB chỉ cho một dòng còn sống cho mỗi (workspace, gói). VD-I1b đã ghi cách dựng bằng SQL, còn VD-I1e và ca `BR-MF1-09a (AC-2)` thì không. Khai thuê bao thứ hai cùng workspace qua `declareSubscription` sẽ bị từ chối. Coder dễ quay lại hai workspace rồi sửa kỳ vọng, và MUT-I1b vế hai (_bỏ luôn phép chặn mua_) mất test bắt.

**Bằng chứng.** `prisma/migrations/20261203000100_w3_subscription_lines_seat_ledger/migration.sql:175`; chú thích của `another` ở `test/integration/licensing/provisioning-pool-purchase.integration-spec.ts` (_a workspace holds one live subscription of a plan_).

**Chữ thay (cột _Cho_ của VD-I1e):**
> Một workspace có hai thuê bao Figma Full cùng phục vụ hôm nay, dựng bằng SQL như VD-I1b: dòng còn sống đã hết seat; dòng `closed_reason = 'RENEWED'`, `closed_on` = hôm nay + 10, còn 2 seat. Hai thuê bao **không** nối nhau bằng `renewed_from_id`

Cột _Khi_: _IT nêu thuê bao của dòng còn sống, kèm mua thêm_.
Thêm vào cột _Cho_ của VD-I1b cùng câu: _Hai thuê bao **không** nối nhau bằng `renewed_from_id`_ (nối và kỳ sau đã chạy thì kỳ cũ bị loại khỏi kho).
PLAN §1, câu _Test cũ đổi_: _⟹ dựng hai thuê bao cùng workspace theo cách của VD-I1e_.

### R-4 · Required · PLAN §1: sót một test cũ trái luật mới

**Kịch bản.** Ca `P0-05, QĐ-115c` khai hai thuê bao cùng gói ở **hai** workspace, cấp hai lần không nêu thuê bao và đòi lần lượt lấy dòng cũ rồi dòng mới. Sau I1, lần cấp đầu ra 422. PLAN chỉ nhắc tìm thêm ở test của `seat-purchase` nên không thấy ca này; coder bị cấm tự sửa kỳ vọng ⟹ kẹt.

**Bằng chứng.** `test/integration/licensing/pool-grant-avoided-cost.integration-spec.ts:70-96`.

**Chữ thay (thêm gạch đầu dòng ở PLAN §1, phần I1):**
> - [ ] Kỳ vọng cũ bị thay (`D25-37` điểm 7): `pool-grant-avoided-cost.integration-spec.ts` ca `P0-05, QĐ-115c`. Giữ hai workspace: cấp không nêu thuê bao ⟹ 422 `PROVISIONING.WORKSPACE_CHOICE_REQUIRED`, `details.workspaces` có đúng hai phần tử, `subscriptionId` là `older` rồi `newer`. Luật _dòng cũ nhất còn chỗ trước_ trong một workspace do VD-I1b và unit của `choosePoolLine` giữ.

### R-5 · Required · PLAN §3, câu cuối gạch đầu dòng `UsageRulesService.application`: V-3 mới đóng một nửa

**Kịch bản.** Ứng dụng có workspace A, B; mọi bản nhập có trước Đợt 6 nên không gắn workspace. IT nhập tệp mới cho A. Từ đó A còn cửa sổ, nên điều kiện _không workspace nào còn cửa sổ_ sai. B thì hết cửa sổ, `coverage = null`, mà `tell` bỏ qua nguồn không có `coverage`. Kết quả: seat ở B ngừng được rà soát và **không ai được nhắc**. Trái SPEC I3 khoản 7 (_tệp của A mới không làm mất lời nhắc rằng tệp của B đã cũ_; _chỉ còn bản nhập cũ không gắn workspace ⟹ vẫn nhắc_).

**Bằng chứng.** `optimization/usage-rules/usage-stale-notice.service.ts`, dòng `if (!source.coverage) continue`; PLAN §3 luật 2 và 3 của `sourcesForWorkspace`.

**Chữ thay (thay từ _Không workspace nào còn cửa sổ…_ tới hết gạch đầu dòng):**
> Riêng việc **nhắc**, xét từng workspace: nguồn không còn cửa sổ nào của workspace đó mà có cửa sổ không gắn workspace ⟹ dùng các cửa sổ không gắn đó để tính `coverage`, `ageDays`, `stale`, rồi nhắc như trên, có tên workspace. Việc kết luận từng seat vẫn theo `sourcesForWorkspace`.

SPEC khoản 7, câu cuối: _Workspace chỉ còn bản nhập cũ không gắn workspace ⟹ vẫn nhắc nhập lại cho workspace đó, kể cả khi workspace khác đã có tệp mới._

Cột _Thì_ của VD-I3d: _…bản đó quá 7 ngày thì IT phụ trách nhận `USAGE_SOURCE_STALE`, mỗi workspace một lời nhắc; ca hai: đã nhập tệp mới cho A ⟹ vẫn nhận lời nhắc cho B_.

---

## Phát hiện của báo cáo 13 và 15

| Điểm | Trạng thái |
| --- | --- |
| D-1 (mua theo workspace) | Đóng về luật, đủ ba đường: cấp kèm mua, mua riêng, đổi gói. Còn R-2, R-3 |
| D-2, D-3, V-1 (workspace hiệu lực, đang phục vụ) | Đóng. `listOpen` vẫn trả người giữ seat khi kỳ đã hết |
| D-4, D-5 (phạm vi và thứ tự kiểm của lệnh xóa) | Đóng. `getItAdminActingScope` có sẵn, đúng luật, không gồm hàng đợi chung |
| D-6, V-2 (lời nhắc nguồn cũ) | Đóng |
| V-3 | Đóng một nửa: R-5 |
| D-7, C-1, C-3 → C-7 | Đóng |
| C-2 | Đóng về số tệp, tên tệp mới sai luật: R-1 |
| I-1, I-3 → I-8 | Đóng |
| I-2 | Đóng cho VD-I1b, sót VD-I1e: R-3 |
| Z-1 | Đóng hai ca đã nêu, sinh ca mới: R-2 |
| Z-2 | Đóng về trần dòng, vị trí tệp sai: R-1 |
| H-1 → H-6, S-1 → S-4 | Đóng |

## VD có ra đúng cột _Thì_ không

- **Chưa:** VD-I1e (R-3). VD-I3d đúng như đang viết, nhưng thiếu ca hai (R-5).
- **Ra đúng khi đọc tĩnh:** VD-I1, I1b, I1c, I1d, I1f, I2, I3 → I3c, I3e → I3k, I4 → I4e, I6, I6b, I7, I7b, I7c.
- **VD-I1f:** ca hai phải dựng dữ liệu riêng. Chạy nối ca một với cùng Request thì `verifyPendingItems` trả lỗi _không còn chờ_ trước khi xét kho.

## Phần chưa kiểm

- Không chạy test, lint, `arch:check` hay gate; R-1 kết luận từ việc đọc luật và các import hiện có.
- Mã sau 5B, G, F, H chưa có. Chưa đối chiếu lại số tệp, số tham số và thứ tự khóa sau khi các lát đó vào `dev`.
- Chưa dựng thật dữ liệu SQL của VD-I1b, VD-I1e trên Postgres.
- R-4: chỉ rà các test licensing có dùng `secondWorkspaceFor`; chưa rà mọi test tự chèn workspace bằng SQL.
- I6 và I7 chỉ đọc lướt; không kiểm lại các điểm hai báo cáo trước đã xác nhận.
- Chưa đo chi phí đọc `servingWorkspaceIds` khi `evidenceFor` chạy lại cho từng seat trong lượt quét.
