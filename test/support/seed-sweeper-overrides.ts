import { CycleDeadlineSweeper } from '../../src/modules/budgets/cycle/cycle-deadline.job';
import { BudgetReviewSweeper } from '../../src/modules/budgets/review/budget-review.job';
import { SeatMonthSweeper } from '../../src/modules/budgets/seat-month/seat-month.job';
import { DeviceReturnOverdueSweeper } from '../../src/modules/devices/return-task/device-return-task.job';
import { ItCoverageSweeper } from '../../src/modules/identity-access/it-coverage/it-coverage.job';
import { ProfilePurgeSweeper } from '../../src/modules/identity-access/profile/profile-purge.job';
import { ExpiryRenewalWindowSweeper } from '../../src/modules/licensing/expiry/expiry-renewal-window.job';
import { GhostSeatRevocationOverdueJob } from '../../src/modules/licensing/provisioning/revocation-due/ghost-seat-revocation-overdue.job';
import { UsageRulesSweeper } from '../../src/modules/optimization/usage-rules/usage-rules.job';
import { DepartureClosureSweeper } from '../../src/modules/personnel/departure-closure/departure-closure.job';
import { BlockMomentSweeper } from '../../src/modules/personnel/departure-deadline/block-moment.job';
import { RevocationOverdueSweeper } from '../../src/modules/personnel/departure-deadline/revocation-overdue.job';
import { TransferEffectSweeper } from '../../src/modules/personnel/transfer-effect/transfer-effect.job';
import { InvoiceTaskJob } from '../../src/modules/requests/invoice-task/invoice-task.job';
import { PurchaseInvoiceConfirmOverdueJob } from '../../src/modules/requests/purchase-invoice/confirm-due/purchase-invoice-confirm-overdue.job';
import { EmployeeImportRetentionSweeper } from '../../src/modules/data-import/employee-import/retention/employee-import-retention.job';
import { CollectorRetentionSweeper } from '../../src/modules/usage/collector-retention/collector-retention.job';
import { VendorAccountEvidenceSweeper } from '../../src/modules/usage/vendor-account-review/vendor-account-evidence-retention.job';
import { VendorUsageRetentionSweeper } from '../../src/modules/usage/vendor-usage-retention/vendor-usage-retention.job';
import { SWEEPER_OVERRIDES } from './flows/flow-template';

/** Keep scheduled business passes out of the seed snapshots, including jobs added after the flow template. */
export const seedSweeperOverrides = [
  ...SWEEPER_OVERRIDES,
  ...[
    CycleDeadlineSweeper,
    BudgetReviewSweeper,
    SeatMonthSweeper,
    DeviceReturnOverdueSweeper,
    ItCoverageSweeper,
    ProfilePurgeSweeper,
    ExpiryRenewalWindowSweeper,
    GhostSeatRevocationOverdueJob,
    UsageRulesSweeper,
    DepartureClosureSweeper,
    BlockMomentSweeper,
    RevocationOverdueSweeper,
    TransferEffectSweeper,
    InvoiceTaskJob,
    PurchaseInvoiceConfirmOverdueJob,
    CollectorRetentionSweeper,
    VendorAccountEvidenceSweeper,
    VendorUsageRetentionSweeper,
    EmployeeImportRetentionSweeper,
  ].map((token) => ({ token, useValue: {} })),
];
