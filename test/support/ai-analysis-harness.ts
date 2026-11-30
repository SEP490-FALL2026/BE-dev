import request from 'supertest';
import type { ApiAccount } from './api-accounts';
import { GroupHarness } from './group-harness';

export type AnalysisSwitch =
  'AI_ENABLED' | 'AI_APPROVER_ASSIST_ENABLED' | 'AI_INVOICE_READING_ENABLED' | 'AI_FINANCE_RECONCILIATION_ENABLED';

export class AiAnalysisHarness extends GroupHarness {
  setAiSwitch(key: AnalysisSwitch, value: 'ON' | 'OFF') {
    return request(this.server())
      .put(`/api/v1/operating-parameters/${key}`)
      .set('Authorization', `Bearer ${this.admin}`)
      .send({ value, reason: 'test change' });
  }

  analysis(id: string, account: ApiAccount) {
    return request(this.server()).get(`/api/v1/access-requests/${id}/decision-analysis`).set(this.as(account));
  }

  analyses(account: ApiAccount, query: Record<string, string | number> = {}) {
    return request(this.server()).get('/api/v1/decision-analyses').query(query).set(this.as(account));
  }
}
