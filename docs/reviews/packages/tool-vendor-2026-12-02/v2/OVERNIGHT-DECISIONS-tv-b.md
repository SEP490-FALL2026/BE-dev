# TV-B decisions

- D-1 / B5: Ruling: purge intake_rejections.rejected_at — actual schema and writer use this receipt instant; received_at does not exist — if specification intended another instant, retention boundary requires clarification. No migration.
- D-2: Ruling: independent subagents own disjoint B1/B3, B5, B6 files; root owns shared integration and all publication — user explicitly requests parallel work, lanes remain sequential.
- D-3: Ruling: use another usable IT Admin in vendor-account-review-identity.integration-spec.ts — the subject was also the old reviewer, now correctly refused by B1; preserve subject and all identity-join assertions — if wrong, the original test intent would need clarification.
