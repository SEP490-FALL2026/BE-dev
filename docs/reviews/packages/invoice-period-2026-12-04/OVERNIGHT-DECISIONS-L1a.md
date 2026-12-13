# OVERNIGHT DECISIONS — Lane L1a (`feat/invoice-period-task`)

1. **Ruling: Migration created directly from SPEC S1.2 SQL and applied via `pnpm db:migrate:deploy` + verified zero drift with `prisma migrate diff --exit-code`.**
   - *Why:* `pnpm db:migrate:dev --create-only` failed with Prisma P3006 on the ephemeral shadow DB because pre-existing migration `20261029100800_change_announcements_zone_and_yearly_counters` queries `_prisma_migrations` (which does not exist in a shadow DB). Writing `prisma/migrations/20261227000200_invoice_tasks/migration.sql` from SPEC S1.2, deploying to local loopback DB via `pnpm db:migrate:deploy`, and verifying zero drift via `pnpm exec prisma migrate diff --from-config-datasource --to-schema prisma --exit-code` + `pnpm prisma:validate` + `migration-order.gate-spec.ts` achieves the exact same verified result without touching any existing migration.
   - *Cost if wrong / how to revert:* Zero schema risk because `prisma migrate diff --exit-code` returned 0 ("No difference detected"). If the coordinator changes the migration timestamp before merge, rename the directory before merging.

2. **Ruling: Renamed `invoice-period-source.port.ts` to `invoice-period-source.types.ts`.**
   - *Why:* `test/gates/module-layout.gate-spec.ts` enforces a closed suffix vocabulary (`FILE_SUFFIXES`) that allows `.types.ts` and rejects `.port.ts`.
   - *Cost if wrong / how to revert:* L1b imports from `./invoice-period-source.types`; trivial import path update if the gate vocabulary were ever expanded.

3. **Ruling: Deferred `notification-target.policy.ts` (`TARGET_BY_CODE` + `ROUTE_READERS` for `invoiceTaskGet`) from L1a T1a.4 to L1b T1b.2.**
   - *Why:* `notification-target.policy.spec.ts` validates every route in `TARGET_BY_CODE` against `openapi.json`. Since L1a merges before L1b and `invoiceTaskGet` is created in L1b T1b.2, keeping `invoiceTaskGet` in L1a would break unit tests and block L1a's merge.
   - *Cost if wrong / how to revert:* Notifications opened between L1a merge and L1b merge have `target: null` until L1b lands (same day); adding the 4 lines in L1b T1b.2 restores full target resolution immediately.

4. **Ruling: Moved AccessRequest/InvoiceTask Prisma reads from `InvoiceTaskRecipientService` to `InvoiceTaskRepo` and exposed `organizationToday`/`superAdminId` on `InvoiceTaskRecipientService`.**
   - *Why:* `architecture-boundaries.gate-spec.ts` confines `PrismaService` to `.repo.ts` files, and ESLint enforces `max-params: 8` on constructors.
   - *Cost if wrong / how to revert:* Purely internal encapsulation inside `invoice-task/`; no contract or behavioral change.

5. **Ruling: Computed K4 lot due dates using `nthWorkingDayFrom(..., 5, nonWorkingDates)` (`invoiceTaskDueDate` in `invoice-task.policy.ts`) instead of importing `invoiceDueDate` from `purchase-invoice/`.**
   - *Why:* `purchase-invoice/` is an L3 capability (has a controller); `capability-graph.gate-spec.ts` forbids other capabilities from importing L3.
   - *Cost if wrong / how to revert:* Uses the exact same `nthWorkingDayFrom` core function and `INVOICE_TASK_DUE_WORKING_DAYS = 5` constant.
