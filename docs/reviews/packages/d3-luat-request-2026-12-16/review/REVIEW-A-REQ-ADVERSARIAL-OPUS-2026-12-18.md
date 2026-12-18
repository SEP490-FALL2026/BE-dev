# Phản biện đối kháng làn A-req — subagent Opus (chỉ đọc qua git, `b4907a88a`, base `d8fe98702`) — nguyên văn

## Adversarial review: `origin/feat/d3-a-req` @ `b4907a88a` (base `d8fe98702`)

I found no Critical issues. I ran nothing: no tests, no mutations, no CI check. Every finding below comes from reading the code at the ref.

## Critical

None.

## Required

**R-1. OpenAPI marks the acceptance body as `required: true`, and its schema accepts any object.**

- **Where:** `department-software-proposals.controller.ts` (accept, `@Body() body?: DepartmentSoftwareAcceptanceBodyDto`) and `department-software.dto.ts:130-132` (`z.union([newApplicationAcceptanceBodySchema, z.record(z.string(), z.unknown())]).optional()`).
- **What the spec says:** `openapi.json` at `b4907a88a` gives `POST /department-software-proposals/{id}/acceptance` a `requestBody` with `"required": true`. Its schema is `anyOf[<strict NEW_APPLICATION body>, {type: object, additionalProperties: {}}]`. Before this change the route had no body.
- **Failing scenario 1:** a generated FE or Mobile client for CATALOG acceptance now has to send a body. That contradicts SPEC §11.2.3: CATALOG keeps its old behaviour and any body is ignored. The runtime still accepts no body, so the published contract and the real behaviour disagree.
- **Failing scenario 2:** the second `anyOf` branch matches everything, so the contract never says that NEW_APPLICATION needs `{applicationId, planId, review}`. A client that validates against OpenAPI will pass a broken body and get a 422 only from the service.
- **Side effect:** `z.record` rejects arrays, so a CATALOG acceptance sent with body `[]` gets 422. That also breaks "CATALOG ignores any body".
- **Fix direction:** make the requestBody optional, describe the NEW_APPLICATION body explicitly (or document the open schema), and accept any JSON for CATALOG.

**R-2. R12 left case-B internal-software registration and quote-price adoption alive in `catalog`, with no callers.**

- **Where:**
  - `src/modules/catalog/public/catalog.api.ts:186-193` `adoptPlanQuotePrice`, which wraps `plan/plan-facts.service.ts:43` `adoptQuotePrice`
  - `catalog.api.ts:343-349` `registerInternalSoftware`, which wraps `internal-software-registration/internal-software-registration.service.ts`
  - `catalog/README.md:18-35`, which still describes "cửa case B của requests" and `adoptPlanQuotePrice` for case B
- **Evidence:** `git grep` at `b4907a88a` finds no caller in `src/` or `test/` outside these definitions.
- **Why it matters:** SPEC R12.1 says "Phần đăng ký phần mềm nội bộ của luồng cũ bị gỡ". Under AGENTS 6b (production wiring), code nothing calls counts as a defect. `adoptQuotePrice` also writes plan reference prices (money), so leaving it reachable through the public API is a risk for future misuse.
- **Note:** `R12-INVENTORY.md` only lists `requests/` files, so this may be an inventory gap rather than coder negligence. Either remove the code or record a GAP/decision.

## Nit

**N-1. A long Hangul name passes Zod but overflows `normalized_software_name VARCHAR(200)`, giving a 500.**

- **Where:** `department-software-proposal.service.ts:162` computes `searchKey(input.softwareName)`. `core/search-key.ts` uses `normalize('NFD')`, which splits each Hangul syllable into 2–3 conjoining jamo (category `Lo`, not stripped by `\p{M}`).
- **Failing input:** `softwareName` of about 70 or more Hangul syllables. It passes `boundedText(200)`, the normalized form exceeds 200 characters, PostgreSQL raises 22001, and the client gets a 500.
- This is the same class as the already-accepted "combining marks only gives 500". Report it only if you want both fixed by one rule, for example cap the normalized length or validate it in Zod.

**N-2. `expectedHost` in APPLICATION_MISMATCH is the raw hostname, not the catalog's host form.**

- **Where:** `department-software-proposal.service.ts:274`, `new URL(intake.homepageUrl).hostname`.
- **Example:** for `https://www.miro.com/x` it returns `www.miro.com`. The duplicate rule compares hosts after `cleanApplicationDomains`, which strips `www.`, and the catalog stores domains in that form. An IT admin who copies `expectedHost` as the app's domain still matches, but the hint differs from what the catalog stores. It is cosmetic.

**N-3. The acceptance audit event for NEW_APPLICATION records neither `kind` nor the IT review.**

- **Where:** `recordDecision` (`department-software-proposal.service.ts:362-387`).
- It records only `state`, `departmentId`, `applicationId`/`planId` and `bySubstitute`. The security opinion for SENSITIVE data and the control level go only into the proposal row, not into the Audit Trail. The SPEC only says "audit", so this is not a contract breach, but it is a forensic gap on the one decision tied to sensitivity.

**N-4. Seed `ensureAcceptedApplication` falls back to `plans[0]` when no plan has the fixture's name.**

- **Where:** `src/cli/seed/steps/software-list.steps.ts`, `plans.find(...)?.id ?? plans[0]?.id`.
- **Failing scenario:** a rerun after someone renamed or added plans for "HR Portal" may pick a non-K5 plan. Acceptance then fails with 422 KIND_MISMATCH instead of a clear seed error.
- Also, `findMatchingProposal` for NEW_APPLICATION matches a row in any state. If an earlier demo run left a REJECTED "Miro" proposal, the rerun reports `conflict` instead of opening a new PENDING one. That is acceptable but worth knowing.

**N-5. `referenceUrl: ""` (an empty field from a form) is rejected with 422.**

- **Where:** `department-software.dto.ts:108`, `httpsUrlSchema.nullish()` with `min(1)`.
- `integrationNote` and `expectedPlanNote` accept `""` and store `null`, but `referenceUrl` does not. The SPEC only says "tùy chọn", so this is an inconsistency, not a breach.

## Checked with no issue found

- **Submit:** order is head check, then catalog match (409 ALREADY_IN_CATALOG `{applicationId}`), then the unique index (409 open-proposal code). Body without `kind` is CATALOG; an explicit `kind: 'CATALOG'` works.
- **Accept, order:** proposal found, IT in charge, SoD, then the stored `kind` is read before the body is parsed. Then 422 VALIDATION_ERROR, SECURITY_OPINION_REQUIRED, NOT_IN_CATALOG (`assertInCatalog` plus plan of app), APPLICATION_MISMATCH (null or other id), KIND_MISMATCH, then the conditional update, `ensureEntry`, audit and notify. This matches §3 R2.5 with §11.2.1 overriding it.
- **Accept, other paths:** CATALOG acceptance ignores the body at service level. Reject works for both kinds.
- **Races:** two IT accepts, or accept against reject, are settled by `updateMany where state='PENDING'` and the loser gets 409; `ensureEntry` runs after, in the same transaction. Two duplicate submits are settled by the partial unique index plus `ON CONFLICT DO NOTHING`, giving 409.
- **Zod against DB CHECKs:** trims, `min(1)`, max lengths, enums, expectedUsers 1–10000, https URL and `dataLocation` all satisfy the CHECKs. `securityOpinion` goes through `nonEmptyOrNull`, which satisfies the SENSITIVE CHECK.
- **Null `application_id` readers:** the only DB readers of `department_software_proposals` are in `department-software.repo.ts`. The mapper, `namesOf`, notice params and both notification texts (`[{applicationId:name}][{softwareName}]`) handle null. The `PARAM_KEYS_BY_CODE` allowlist was extended.
- **M3:** the defaults, CHECK set and index split look right. Existing rows satisfy the new CHECKs (kind defaults to CATALOG, every intake column is NULL).
- **M4:** lock, then precheck of all 7 counts, then RAISE before any DDL. I compared the recreated CHECKs, indexes and trigger with their latest definitions (`20261231001500`, `20261217000000`, `20261210000000`, `20261110010000`, `20261023210100`, `20261024120100`, `20261109141000`); they match except for the intended `plan_check`. No enum column has a DEFAULT. No live function or trigger references a retired literal; only one-off `DO` blocks and historical `UPDATE`s in old migrations do.
- **Case-A money paths unchanged in behaviour:** `repricing`, `budget-check` (`priceExpired` was only ever true for NEW_SOFTWARE), `spend-routing`, `commitment-release`, `commitment-request-facts`, `year-start-commitments.repo`, `need-decision-effects`, `withdrawal.policy` (the `hasAssessmentStep` branch was always false for case A), `beneficiary-gone-scope`, `carried-over-rows`, `spend-approval` sources and mapper, `requests-decision-facts`, and status facts (`equivalentPlanId` and `homepageUrl` only ever came from case-B tables).
- **Leftover references:** none in `src` except `REQUEST_IT_REJECTED`, which the service-account boundary rule still uses legitimately.

## What I read

- **Full files at `b4907a88a`:** `department-software-proposal.service.ts`, `department-software.dto.ts`, M3 and M4 SQL, `catalog.api.ts` (lookup section), `application-facts.service.ts`, `catalog-duplicate.policy.ts`, `application.repo.duplicateCandidates`, `search-key.ts`, `zod-validation.pipe.ts`.
- **Diffs:** repo, view, policy, types, mapper, controller, errors, http-errors, notice, `inbox.policy`, `notification-texts-licensing`, the mf1-it texts and labels, `licensing.prisma`, `requests.prisma` enums, relation removals in `catalog`/`finance`/`organization.prisma`, seed `software-list.steps.ts` and fixture, and the money and policy files listed above.
- **Also:** the earlier migrations defining the recreated objects, `openapi.json` (proposal routes and body schemas), and SPEC §2 R2/R12, §3 R2/R12, §11.2, §11.3, §12.2.

## What I did NOT read

- Any test files (`test/**`, `*.spec.ts`), including `department-software-new-application.integration-spec.ts` and `new-software-drop-migration.integration-spec.ts`.
- `department-software-access.service.ts` and `department-software-changes.service.ts` (only signatures through their call sites).
- The full `openapi.json` diff beyond the proposal routes.
- Most deleted files in `requests/assessment*`, `proposal-review`, `catalog-link` (deletions taken as-is).
- Seed `request-actions.ts`, `request.steps.ts`, `scenario-path.ts`; `my-requests`/`access-request-query` service internals; `request-resubmission.service.ts`; `step-target.service.ts`.
- I did not verify that CI actually applies M4 cleanly. Structural mistakes (a missed dependent CHECK, or a trigger using `UPDATE OF` on a retyped column) would only show at migration run time; I relied on reading, not execution.
