import { SUCCESS_MESSAGES_WAVE2 } from './openapi-example-messages-wave2';
import { SUCCESS_MESSAGES_WAVE3_TECH } from './openapi-example-messages-wave3-tech';
import { SUCCESS_MESSAGES_W4_C_SUBMIT } from './openapi-example-messages-w4-c-submit';
import { SUCCESS_MESSAGES_W4_C_WITHDRAW } from './openapi-example-messages-w4-c-withdraw';

/**
 * Part of SUCCESS_MESSAGES (requests): the success `message` each operation of the purchase invoices answers with (`PI-1`, `QĐ-111u`), and of the cases
 * of the invoices that differ from what was approved or bought (`RC-1`, `QĐ-111y`).
 */
export const SUCCESS_MESSAGES_PURCHASE_INVOICE: Readonly<Record<string, string>> = {
  ...SUCCESS_MESSAGES_WAVE2,
  ...SUCCESS_MESSAGES_WAVE3_TECH,
  ...SUCCESS_MESSAGES_W4_C_SUBMIT,
  ...SUCCESS_MESSAGES_W4_C_WITHDRAW,
  invoiceDiscrepancyClose: 'INVOICE_DISCREPANCY.CLOSED',
  invoiceDiscrepancyGet: 'INVOICE_DISCREPANCY.READ',
  invoiceDiscrepancyList: 'INVOICE_DISCREPANCY.LISTED',
  purchaseInvoiceConfirm: 'PURCHASE_INVOICE.CONFIRMED',
  purchaseInvoiceConfirmationChallengeCreate: 'PURCHASE_INVOICE.SIGNING_CODE_SENT',
  purchaseInvoiceGet: 'PURCHASE_INVOICE.READ',
  purchaseInvoiceReconciliationGet: 'PURCHASE_INVOICE.RECONCILIATION_FOUND',
  purchaseInvoiceList: 'PURCHASE_INVOICE.LISTED',
  purchaseInvoiceMissingPeriodList: 'PURCHASE_INVOICE.MISSING_PERIODS_LISTED',
  purchaseInvoicePreviewForLicenseLot: 'PURCHASE_INVOICE.PREVIEWED',
  purchaseInvoicePreviewForRequest: 'PURCHASE_INVOICE.PREVIEWED',
  purchaseInvoicePreviewForSeatPurchase: 'PURCHASE_INVOICE.PREVIEWED',
  purchaseInvoicePreviewForSubscription: 'PURCHASE_INVOICE.PREVIEWED',
  purchaseInvoiceResubmit: 'PURCHASE_INVOICE.RESUBMITTED',
  purchaseInvoiceReturn: 'PURCHASE_INVOICE.RETURNED',
  purchaseInvoiceTaxReclassify: 'PURCHASE_INVOICE.TAX_RECLASSIFIED',
  purchaseInvoiceSubmitForLicenseLot: 'PURCHASE_INVOICE.SUBMITTED',
  purchaseInvoiceSubmitForRequest: 'PURCHASE_INVOICE.SUBMITTED',
  purchaseInvoiceSubmitForSeatPurchase: 'PURCHASE_INVOICE.SUBMITTED',
  purchaseInvoiceSubmitForSubscription: 'PURCHASE_INVOICE.SUBMITTED',
};
