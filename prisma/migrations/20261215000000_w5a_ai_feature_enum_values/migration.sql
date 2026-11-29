-- Enum additions are irreversible; rollback uses roll-forward or a deployment backup.
ALTER TYPE "AiFeature" ADD VALUE IF NOT EXISTS 'ACCESS_REQUEST_ANALYSIS';
ALTER TYPE "AiFeature" ADD VALUE IF NOT EXISTS 'PURCHASE_INVOICE_READING';
