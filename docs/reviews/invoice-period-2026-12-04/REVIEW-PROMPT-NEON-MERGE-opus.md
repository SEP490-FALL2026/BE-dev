# Review prompt NEON-MERGE (Opus, 05/12/2026)

> **Skill đã đọc/dùng:** `agent-skills:code-review-and-quality` (quy trình review, nhãn mức C/I/M; áp cho prompt thay cho diff),
> `superpowers:verification-before-completion` (mọi khẳng định dưới đây có lệnh `git`/`git show` đã chạy hoặc `file:dòng` đã đọc).
> Mapping: không có skill riêng cho "review prompt coder"; dùng `code-review-and-quality` làm skill quy trình, rà theo `feedback_review_standard`.
>
> **Phạm vi:** `PROMPT-NEON-MERGE.md` bản 1 (00:27 05/12), đối chiếu R1 §4, R2 §3, PLAN 1.3a (LUẬT CỨNG, checkpoint), DECISIONS 04/12b (mục cuối),
> code thật `origin/feat/invoice-period-*` (sha ở §0 prompt), `origin/dev` `a5f4da87f`. Không chạy test/build. Đã **viết lại** prompt (bản 2) theo
> các phát hiện dưới và theo luồng mới điều phối chuyển từ Owner (05/12: một nhánh tích hợp, Owner merge một lần).

## Kết luận

**Giao được sau khi sửa — đã sửa trực tiếp trong prompt (bản 2).** Bản 1 có 2 Critical (lệnh worktree chắc chắn lỗi; hướng P-14 dẫn tới thêm query/hàm thừa và
chạm vùng cấm), 5 Important, 6 Minor. Bản 2 phủ đủ R1 §4 + R2 §3 và theo luồng tích hợp mới.

## Phát hiện

| # | Mức | Chỗ (bản 1) | Phát hiện | Bằng chứng | Đã sửa (bản 2) |
| --- | --- | --- | --- | --- | --- |
| C-1 | **Critical** | §2 dòng worktree | Cả 7 nhánh `feat/invoice-period-*` **đang checkout** ở worktree cũ `D:/FPT/FALL2026/Code/invoice-l{1a,1b,2,3,4,5a,5b}` ⟹ `git worktree add <path> feat/invoice-period-<x>` báo "already checked out"; biến thể `-b feat/invoice-period-<x>` báo "branch already exists". Câu lệnh cũng rối (hai cách lồng nhau). Thêm: 4 worktree cũ thuộc user `CodexSandboxOffline` (git báo *dubious ownership*), l1a/l1b còn sửa dở (chỉ dòng trống cuối file) | `git worktree list`; `git branch -vv`; `git -C invoice-l* status` | Một worktree mới `D:/FPT/FALL2026/Code/invoice-all` từ `origin/dev` bằng `worktree add --no-track -b feat/invoice-period-all`; lane đọc qua `origin/…` bằng nhánh tạm `tmp/<x>`; cấm dùng/sửa worktree cũ |
| C-2 | **Critical** | §3 bước 3.2 (P-14) | "Đọc qua facade… nếu chưa có ⟹ thêm hàm đọc vào `catalog/public`" dẫn coder tạo query/hàm mới, trong khi dữ kiện **đã được đọc sẵn**: `CatalogPricingApi.getPurchaseFacts` và `SubscriptionPeriodService.purchaseFacts` đều gọi `successorPoolFactsOf` (`renewedFromId`) rồi truyền `successor` vào `toSubscriptionPurchaseFacts`, chỉ chưa xuất ra (`endExclusive = successor?.startDate ?? endDate + 1`). Thêm file ở `catalog/public/` còn phạm trần 25 file (đang 25/25). Nếu coder thêm trường **bắt buộc** vào `SubscriptionPurchaseFacts` thì phải sửa fixture ở `licensing/subscription-renewal/*` (vùng cấm PLAN Global Constraints) | `catalog-pricing.api.ts:28-35`, `subscription-period.service.ts:180-187`, `subscription-purchase-facts.mapper.ts:11`, `subscription-period.repo.ts:33-55` (nhánh L5A); `git grep SubscriptionPurchaseFacts` ra `licensing/subscription-renewal/kpi/*`, `savings/*` | Ghi rõ: trường **tùy chọn** `hasSuccessor?: boolean` gán ở mapper (`successor !== undefined`) + spec mapper mới; `subscriptionMonthOutsideTerm` thêm `hasSuccessor`, dòng `endExclusive` chỉ áp khi `!autoRenew \|\| hasSuccessor`; `outsideTermOf` truyền; không sửa lưới L2; 3 ca test + spec link; D-n trỏ DECISIONS |
| I-1 | Important | toàn prompt | Luồng merge từng lane (`READY <lane>`, chờ `gh pr list --state merged`, PR từng lane, `push --force-with-lease`) — Owner đã đổi sang **một nhánh tích hợp, merge một lần** | tin nhắn điều phối 05/12 | Viết lại §0, §3, §4, §6: rebase lane lên đầu nhánh tích hợp ⟹ `merge --ff-only` ⟹ sửa review commit riêng; log `LANE <x> IN`, `CI MID`, `PACKAGE READY`; không force-push nhánh lane hay nhánh tích hợp; LUẬT CỨNG 6 được thay rõ |
| I-2 | Important | §2 LUẬT CỨNG / quick check | Quick check 7 bước **không** chạy `arch:docs:check` và `test:scripts` — chính hai bước làm CI L1a đỏ (`module-graph.md`, rồi capability 52 ⟹ 53, R2 F-3). Với CI chỉ 2 lần, thiếu hai bước này dễ đỏ ở mốc giữa | `package.json` `check` vs `be-quick-check/SKILL.md`; R2 F-3 | Thêm `pnpm arch:docs:check` + `pnpm test:scripts` sau mỗi lane (nhanh, không phải full suite). **Điều phối xác nhận** việc thêm này với luật "chỉ quick check" của Owner |
| I-3 | Important | §3 L1b F-3 | "= 54" cứng: nếu `origin/dev` có capability mới (tool-vendor đang chạy song song) thì số sai; F-3 bước L1a cũng không nói gì khi L1a vào riêng trên nhánh tích hợp (sẽ 53, và `invoice-task` có còn cô lập hay không tùy import của T1a.7) | `capability-graph.test.mjs:428-439` (dev) | Sửa theo **kết quả thật** của `pnpm test:scripts` ở cả L1a (dự kiến 53) và L1b (dự kiến 54, `['status']`) |
| I-4 | Important | §3 L1b F-2 | Không nhắc property injection bắt buộc; coder có thể chuyển sang constructor injection và vượt `max-params: 8` | R2 F-2; `eslint.config.mjs:57` | Ghi nguyên mẫu `@Inject(InvoiceTaskReconcileService) private readonly invoiceTasks!: …` |
| I-5 | Important | §2/§3 | Không cảnh báo trần 25 file: `requests/purchase-invoice/` (gốc) và `catalog/public/` đều **25/25** trên L2/L5A/L1b ⟹ M-L2-3 ("gộp một hàm thuần") hay test mới nếu đặt file mới ở đó sẽ đỏ `module-layout` | `git ls-tree` đếm 25; `module-layout.gate-spec.ts:26,116-126` | Thêm luật trần + chỉ chỗ đặt cho M-L2-3 (file sẵn có, gợi ý `catalog/public/subscription-line-price.policy.ts`), T1a.7 ở `period-coverage/` (3 file), F-7 ở `src/core/` (gate không áp) |
| M-1 | Minor | §2 | Sau L3/L1a có model Prisma mới; không nhắc `prisma:generate` ⟹ typecheck đỏ ở worktree mới | PLAN LUẬT CỨNG 11 | Thêm `pnpm prisma:validate && pnpm prisma:generate` (không migrate) |
| M-2 | Minor | §4 bảng xung đột | `git checkout origin/dev -- openapi.json` sai khi đích là nhánh tích hợp (lấy bản dev sẽ mất phần lane trước) | — | Dùng `git checkout --ours` (trong rebase = phía nhánh tích hợp) rồi regenerate sau rebase |
| M-3 | Minor | §3 L4 F-6, L1b F-5 | "3 test (R2 bảng F-6)" và "`ROUTE_READERS`" không ghi nội dung ⟹ coder ngữ cảnh mới phải mở R2 | R2 F-5, F-6 | Ghi đủ điều kiện guard, 3 ca test, danh sách vai trò |
| M-4 | Minor | §2 | `gh workflow run` không trả run id; thiếu cách lấy đúng run của commit cuối | — | `gh run list … --json databaseId,headSha` so `headSha`, `gh run watch`, đọc 5 job tên thật (`quality`, `http-contract`, `integration`, `integration-inband`, `e2e-smoke`) |
| M-5 | Minor | — | Không chốt khi `origin/dev` đi tiếp trong lúc làm gói (tool-vendor) | — | Bước "Kết thúc": `git merge --no-edit origin/dev` (không rebase lại gói, không force), xung đột ngoài bảng ⟹ dừng |
| M-6 | Minor | §0 | Không kiểm nhánh lane có commit mới sau review | — | So sha ở bảng §0; khác ⟹ `WAITING … branch moved` |

## Kiểm theo yêu cầu

1. **Độ phủ R1 §4 / R2 §3:** bản 1 đã có F-1…F-7, F-9, F-10, F-12, F-14, M-L2-1…5, M-L5A-2, T1a.7, T1b.6, T5B.3. F-11 nằm trong M-L2-2 (cùng lệnh truyền `tx`). Còn ngoài prompt đúng chủ ý: F-8, F-13 (sau demo/tùy chọn), M-L3-1 (sau demo), M-L3-2 (điều phối — đã có trong DECISIONS). **Điều phối nên thêm F-8, F-13, M-L3-1, M-L2-5 (nếu không làm) và câu hỏi "chặn K1 12 ⟹ 1 khi gói đang có quyền" vào bảng "Nợ sau demo"** — hiện bảng chưa có.
2. **Git:** `f5186e5f2` **không** phải commit cuối của L1a (cuối là `d5ba9cbbc`); nó là **commit chung cuối** của L1a và L1b (`git merge-base` = `f5186e5f2`), L1b có 5 commit riêng sau nó. Vì vậy `rebase --onto <đích> f5186e5f2` là **đúng** (chỉ chép 5 commit L1b). Các commit L1b riêng **không** sửa file `invoice-task/*` chung, migration hay prisma (`git diff --stat f5186e5f2 origin/feat/invoice-period-task-read`), nên xung đột "lấy bản L1a" sẽ ít; đã ghi "giữ mọi file mới của L1b" để coder không bỏ nhầm `invoice-task-reconcile.service.ts` (nằm trong `invoice-task/`). Không lane nào có merge commit (rebase an toàn). `workflow_dispatch` trên nhánh tích hợp **không** deploy (job `deploy` chỉ chạy `main` + `push`).
3. **P-14:** dữ kiện có sẵn (C-2). Hướng bản 2 không chạm vùng cấm (trường tùy chọn), không đổi kỳ vọng test cũ (ca `autoRenew: true` duy nhất trong `labels.policy.spec.ts:184` có `endExclusive: null`). FYI: lưới L2 vẫn chạy tiếp sau `endDate` khi `autoRenew`, và dừng khi các dòng đóng `RENEWED` (F-4 `endsOn`) — nên với kỳ kế đã tạo, cờ và lưới vẫn khớp.
4. **Tự đủ / quyền:** bản 2 tự đủ cho ngữ cảnh mới (lệnh, đường dẫn, mã sửa, test, log, dừng). Không có việc vượt quyền: không push `dev`/`main`, không PR, không merge, không force-push, không chạm VPS/`seed:reset`; AC-7.1 sau deploy do điều phối.

## Chưa xác minh

- Không chạy lệnh nào trong prompt (worktree, rebase, test). Xung đột thực tế từng lane chỉ suy từ `git diff --name-only`.
- `import type` từ `purchase-invoice/period-coverage` sang `invoice-task` có được `capability-graph` tính là cạnh hay không — prompt để coder sửa theo kết quả thật.
- Hàm thuần M-L2-3 đặt ở `catalog/public/subscription-line-price.policy.ts` chỉ là gợi ý; chưa kiểm quy tắc depcruise cho `catalog/subscription/period` import `catalog/public` của chính module.
