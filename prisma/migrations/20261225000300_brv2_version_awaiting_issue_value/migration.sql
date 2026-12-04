-- A version the spending approver approved waits for Finance to issue it before it becomes the current budget (budget-review-v2 R5).
-- Only `ADD VALUE`: a new value of an enum cannot be used in the transaction that adds it (see `20261028100000_final_vocabulary_values`);
-- the index that uses it is the next migration.
ALTER TYPE "BudgetVersionState" ADD VALUE IF NOT EXISTS 'APPROVED_AWAITING_ISSUE';
