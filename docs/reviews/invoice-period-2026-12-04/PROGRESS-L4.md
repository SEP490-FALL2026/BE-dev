# L4 progress — K1 limits and policy PDF

SPEC 1.3 / PLAN 1.3 (including 1.3a history), read from absolute coordinator paths. Worktree invoice-l4; branch feat/invoice-period-k1-pdf; base origin/dev a5f4da87fef2481dbb5794edc1a2ff4a932832eb. L3 final SHA b488dc76a, CI47338198367 SUCCESS before starting L4.

## Skill preflight

All mandatory skill files read fully: executing-plans (execution), superpowers:test-driven-development (RED/GREEN), incremental-implementation (task slices), be-quick-check (seven local checks), verification-before-completion (evidence). create-migration was read for L3; L4 has no migration. Additional ponytail full, worktrees/git-workflow, dispatching-parallel-agents, systematic-debugging, code-review/requesting-review. No summary-only fallback. No new dependency or MCP needed; existing CLI, GitHub and installed PDF libraries suffice.

## Ownership and status

- T4.1 delegated: core term limit, K1 descriptions and affected limit tests only.
- T4.2 delegated: catalog plan validation, error/OpenAPI examples and historical annual fixture only.
- T4.3 delegated: policy reading, PDF renderer/font and Nest asset only.
- Root: integration review, affected policy HTTP fixture, generated artifacts, Git publication and aggregate checks. No concurrent shared DB/Git operations.
- Frozen install sandbox failed network EACCES; elevated same frozen install passed without lockfile/dependency changes. Copied .env unopened; git check-ignore returned .env. Prisma generation in progress.
- No L4 completion claim. Final rebase remains gated on coordinator reporting L1b merged. No local pnpm check/full/HTTP/integration/e2e; full tests only on CI.

## Decisions

- D-1 Ruling: independent T4.1/T4.2/T4.3 use bounded parallel agents — user explicitly requests parallel work — serialize aggregate checks and publication.
- D-2 Ruling: use policy-document-pdf.mapper.ts plus adjacent spec instead of the planned suffix-free filename — mandatory module vocabulary — same renderPolicyPdf contract, no gate exception.
- D-3 Ruling: plan capability already has25 direct files. Cover changed errors/http-errors in existing adjacent plan.policy/service specs rather than adding empty matching-basename wrappers — meaningful code/status assertions and directory gate both remain — review coverage per changed TS before completion.
- D-4 Ruling: add the mandated new plan error to plans.controller.ts examples/description (same capability) and update old unsupported-PDF HTTP expectation to docx — necessary callers/fixtures for SPEC behavior — no change to guards, roles, existing codes or assertions outside that behavior.
- Pure type/comment-only files have no changed runtime behavior; retain existing consumer coverage instead of inventing source-text/type-only tests. Runtime DTO/error/controller text changes receive adjacent contract/metadata/error coverage. Report the exact coverage and any remaining gap.
- D-5: necessary affected K1 callers include spend-submission.policy.ts (comment and old refusal unit), assessment.http-errors.ts (stale term12/max9 example becomes term13/max12), and request-intake/access-request-term.http-errors.spec.ts. Keep old refusal assertions with invalid13 fixtures and accept12 at the boundary. The three named integration specs remain CI-only.
- D-6: application-intake.controller.ts also declares the first plan through PlanService; append the same new error example and applicationCreate422 manifest code, preserving rollback and existing error examples. Metadata is covered in existing adjacent application-intake.policy.spec.ts.

## Initial required K1 text inventory

Command: git grep -n -E "1 to 9|1–9|from 1 to 9|1-9 (tháng|months)" -- src test

26 initial matches, before implementation:

```text
src/app/messages/requests-need.messages.ts:193,195
src/cli/seed/fixture/demo-fixture.types.ts:407
src/core/term-limit.spec.ts:103
src/core/term-limit.ts:55
src/modules/policies/initial/pol-mf1.types.ts:24,71
src/modules/requests/README.md:182,223
src/modules/requests/access-request/access-request.dto.ts:23,29
src/modules/requests/access-request/access-request.errors.ts:111
src/modules/requests/access-request/request-facts.service.spec.ts:250
src/modules/requests/assessment/assessment-term-fit.service.ts:20
src/modules/requests/assessment/assessment.errors.ts:63
src/modules/requests/draft/request-drafts.controller.ts:189
src/modules/requests/proposal-review/proposals.controller.ts:216
src/modules/requests/renewal-request/renewal-request.dto.ts:18
src/modules/requests/renewal-request/renewal-requests.controller.ts:54
src/modules/requests/request-submission/access-requests.controller.ts:94
src/modules/requests/spend-submission/spend-submission.controller.ts:295
src/modules/requests/spend/spend-submission.policy.spec.ts:40
src/modules/requests/spend/spend-submission.policy.ts:39
test/flows/mf4-budget.flow-spec.ts:211
test/integration/operating-parameters/operating-parameters-http.integration-spec.ts:363
test/integration/requests/request-amount-term.integration-spec.ts:196
```

Exclusions: policy initial content is explicitly forbidden (Super Admin publishes later); operating-parameters1–90 is a false positive and forbidden. Historic annual helpers stay unchanged. Requests README changes limited to the two matching lines; preserve later L1a capability row on rebase.

## Verification

Pending task RED/GREEN, seven final quick checks, one build/font asset check and final-SHA CI. Historical annual helpers and policy initial content remain untouched.

### T4.2 verified task slice

- RED initial service/DTO6 failed24 passed; after adding intake caller metadata, RED7 failed13 passed on the relevant subset. Implementation then GREEN4 suites77 tests; root independently reran the exact four specs on current source, exit0,77/77.
- Command: pnpm.cmd jest src/modules/catalog/plan/plan.policy.spec.ts src/modules/catalog/plan/plan.service.spec.ts src/modules/catalog/plan/plan.dto.spec.ts src/modules/catalog/application-intake/application-intake.policy.spec.ts --runInBand.
- New guard judges merged declare/update state before writes, after existing shape/reference/device validations. K1+12 rejected with422 PLAN.K1_ANNUAL_NOT_OFFERED; K2+12 accepted; legacy K1 annual reads/use unchanged. Updating a legacy K1+12 name while keeping12 rejects per SPEC; explicitly changing its reference to1/null works.
- Historical harness uses SQL for the same Annual/annual K1 PER_SEAT FULL plan,500000VND and12 months, same organization/application; all18 integration consumers retain the same harness API. No catalog.builder change and no local DB/integration run.
- Preserved checks: name/note normalization; organization requirement; application FOR SHARE and not-found/retired; price kind then currency/amount; shape/pricing/admin/reference/device; plan row lock; workspace-profile type-change refusal; changes/no-op; uniqueness/check mappings; transaction boundaries and audit. Existing tests unchanged, only added coverage. Plan direct files25; specs397/285/72/19 lines. Scoped formatting and diff check pass.

### T4.1 task evidence and affected old tests

- Observed RED7 files8 failed202 passed for the limit; additional contract/metadata RED7 files9 failed23 passed. After implementation and the old intern10-month refusal moving to13, selected14 exact unit specs243/243 passed. All touched unit specs<=400; max request-facts399. Initial term-limit.spec506 lines split to380 plus adjacent annual127;9 historical annual matrix rows and7 rolling-helper assertions retained,8 expect occurrences unchanged. Monthly old12-refusal becomes13, new12-accept added. Production annual helpers unchanged.
- D-7: named integration expectations update within the lane: access-request-new-software's old more-than9 refusal now injects stored13 by SQL, asserts422 ASSESSMENT.TERM_NOT_FIT_KIND/max12 and unchanged state/term/draft; its missing-month refusal stays and accepted boundary9 becomes12. proposal-case-b's old more-than9 linking refusal injects stored13 and preserves422/code/state/no-audit. request-amount-term's K1 range test changes refusal10 to13 and accepted9 to12, preserving missing/null refusals. No integration run locally.
- D-8: independent cross-review found two additional affected old refusal inputs: request-single-characterization's `returns the seven single-request term refusal codes and never writes a request for them` changes monthly K1 term10 to13, preserving all7codes/count assertions; licensing/renewal-term-end's `refuses the months a plan bought by the month does not take and a right with no end for it; 9 months go` changes only refusal10 to13, preserving valid9/pricing/no-end/no-write checks. These are test files, not forbidden subscription-renewal production source. Reviewer findings fixed; systematic integration search found remaining10-month tax preview success cases unrelated. CI must verify.

### T4.3 task evidence

- Behavioral RED: PDF DTO rejected and controller returned markdown MIME,2 failed18 passed. New renderer/font tests initially failed missing module (not counted as behavioral RED). Final exact5 suites23/23 passed: policy-document-pdf.mapper.spec.ts, infrastructure/pdf/pdf-font.spec.ts, policy-reading.dto.spec.ts, policy-reading.controller.spec.ts and existing policy-document.policy.spec.ts. Root HTTP fixture adds PDF200/load, no audit in3formats, unpublished409 in3formats and docx422 code; HTTP remains CI-only.
- Font and OFL byte-identical to seed SHA256 F5F552C8C5EDB61FE6EFB824BAF4D4DE47B1A8689AB4925FF43F7BD6A4EBECE5 and BF51547E7634B219E85D0391A5836850696497E0CEF079857978F286B5D9377F. Existing Noto/PDF dependencies reused.
- Temporary two-page fixture rendered with installed fitz at1.4x; agent and root viewed both PNGs: Vietnamese/long word wraps/checklist readable, no clipping/overlap/tofu, centered1/2 and2/2 footers. pypdf extracted roles, URL underscores and Vietnamese correctly. Fixture outside repo, not a delivered artifact. This does not establish deployed POL-MF1 download AC-5.1.
- Independent read-only review of T4.1/T4.3 found no concrete PDF source defect; its2 stale integration refusal findings fixed above. One requested pnpm build is running to verify dist font asset; aggregate checks/CI pending.
- The one requested pnpm.cmd build completed exit0; emitted9CLI aliases and dist/infrastructure/pdf/fonts/NotoSans-Regular.ttf exists (825628 bytes). No generated/dist file manually edited. Font/OFL source and seed copies match. Full final quick-check sequence now running with process heap6144; no step counted before its result.

### D-7/D-8 exact old test names and preservation

Changed only the SPEC boundary in existing unit tests:

- core `K1 asks for 1 to 9 months and never takes a right with no end`; B-R1 `judges the months as ever when the contract has not ended, and for staff and a contract that is not known` (intern10→13); annual matrix `K1 monthly stays capped at 9 months (12 refused)` becomes13-refusal plus12-acceptance.
- request-facts `QĐ-111i: the months follow the kind of the plan: K1 asks for 1 to 9, K4 asks none`; `refuses what the kind of the plan does not take: K1 over 9 months, K2 over 12, a right with no end for K1 or for a person with a term`.
- spend-policy `QĐ-111i: follows the kind of the plan: a plan bought once asks no months, and K1 takes 1 to 9`.
- access-request.policy termDetailsOf K1 max9→12; request-ticket-precheck `preserves term details for TERM_CONTRACT_ENDED, K1_ANNUAL_CONTRACT_TOO_SHORT, and TERM_MONTHS_OUT_OF_RANGE`; intake-term-http-errors `says the most months and the kind for a plan of kind K1`.

Annual test relocation preserves permanent12, exact contract end04/11/2027, one-day-short03/11, contract31/03, ended contract, annual6/9/null fixed-term refusals and transfer replacement20/03 ending04/11. Seven helper assertions retained: paidThrough before/on/after boundary, nextBilling mid/on boundary, remainingBilling mid/on boundary. Annual describe static expect8→8; registered cases12→13 solely new monthly12 case. Production isK1Annual/checkK1AnnualTerm and annual helpers byte-identical.

Integration whole-file expect counts unchanged: access-request-new-software181, proposal-case-b129, request-amount-term101, request-single-characterization49, renewal-term-end76. These preservation counts are static evidence; CI execution remains required.

### Aggregate checkpoint

- Three task commits:9196b0526 T4.1;15f6bef1d T4.2;056a266d9 T4.3. No push/CI yet. Aggregate typecheck passed; full lint reported7 unbound-method errors in new Swagger metadata specs. Fixed using the existing Object.getOwnPropertyDescriptor(...).value-as-object pattern; assertions and production behavior unchanged. Rerun the seven specs and final checks; preserve failed logs, no suppression.
- Upstream copied OFL has one trailing space at line21. Preserve byte-identical license rather than rewriting it; git diff --check passes excluding this unchanged third-party text, and SHA256 equality verifies the source. No lint/gate exceptions introduced.
- OpenAPI and architecture documents generated only by existing repository generators; review intended diff and idempotence before completion. Final CI results will be appended to the external chat log to avoid creating a documentation commit after the verified SHA.
- Metadata repair verified7 suites35/35. OpenAPI generated diff75 added41 removed lines, exactly12 affected operations: applicationCreate, planCreate, planUpdate, accessRequestDraftSubmit, accessRequestSubmit, accessRequestPropose, accessRequestAssessmentComplete, accessRequestCatalogLink, accessRequestSupplementAdd, accessRequestRenewalSubmit, groupRequestSubmit, policyDocumentGet. Nine schema descriptions affected: CreateApplicationBodyDto, DeclarePlanBodyDto, UpdatePlanBodyDto, AugmentedZodDto, SubmitBodyDto, PreviewBodyDto, TicketSubmitBodyDto, ProposalBodyDto, GroupBodyDto. Only new plan code, current K1 range/details, PDF format/media and obsolete success-code removal. Generated OpenAPI contains no `1 to 9`. Architecture generators produce no semantic diff; only checkout EOL normalization, no graph/route change.
- Final typecheck and lint passed. arch:check then caught one composition-root private-module import in the new localization spec. Route it through a two-line test/support/request-term-error-harness.ts, matching the existing purchase-invoice-policy-harness pattern; same real domain error and assertions, no production public API or gate change. Must rerun the failed architecture step and remaining checks; dispatch CI again after committing this correction. Initial CI47347709195 remains evidence for0083350aa only, not the corrected SHA.
- D-9 CI47348862179 integration3 RED: k1-without-subscription.integration-spec's existing `grants K1 monthly (1m) and K1 annual (12m) ... zero subscription/seat_changes writes` still declared its annual fixture through PlanService using a variable commitment, correctly rejected by PlanK1AnnualNotOfferedError. Preserve monthly declaration through service; insert only the historical annual fixture by the same SQL shape as the existing annual budget and ticket fixtures (same name/application/org,450000VND,12months). All grant/assignment/subscription/seat-change assertions unchanged. No production provisioning source changed; no local integration run. CI must verify corrected fixture. Broader search found no other variable annual declaration; remaining annual flow fixture is K2.
- D-10 CI47353067418 quality RED: unchanged long PDF wrapping test exceeded the default5000ms under the full suite (1failed/1117passed suites,1failed/12356passed tests). Inspected installed pdf-lib implementation: each widthOfTextAtSize shapes the whole candidate string again. Memoize exact text widths inside each wrap call with fixed font/size, retaining identical metric values, all layout branches, unchanged long fixture, assertions and timeout. Five unchanged PDF suites23/23 GREEN in3.558s after the optimization. No threshold, timeout, input-size or assertion reduction; fresh final checks and final-SHA CI required.
