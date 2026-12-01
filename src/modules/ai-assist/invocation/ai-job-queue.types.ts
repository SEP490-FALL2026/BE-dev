export type AiJobTable = 'request_analyses' | 'purchase_invoice_readings';
export const CONFIGURATION_DEFERRAL = 'AI.PROVIDER_UNAVAILABLE';
export const CONFIGURATION_DEFERRAL_EXPIRED = 'AI.PROVIDER_CONFIGURATION_EXPIRED';

export const AI_JOB_TIMING = {
  retryDelaySeconds: 30,
  runningStuckSeconds: 150,
  pendingExpireMinutes: 15,
} as const;
