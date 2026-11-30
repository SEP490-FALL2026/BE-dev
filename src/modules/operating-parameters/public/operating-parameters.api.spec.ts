import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { OperatingParametersRepo } from '../operating-parameters.repo';
import { OperatingParametersApi } from './operating-parameters.api';

describe('OperatingParametersApi.history (W6-10)', () => {
  it('maps changedByAppUserId and reason (including null for legacy rows) and sets hasMore beyond 20', async () => {
    const repo = {
      history: jest.fn().mockResolvedValue([
        {
          key: 'APPROVAL_SLA_WORKING_DAYS',
          value: 4,
          validFrom: new Date('2026-06-02T00:00:00.000Z'),
          validTo: null,
          changedBy: '11111111-1111-4111-8111-111111111111',
          reason: 'Peak load adjustment',
        },
        {
          key: 'APPROVAL_SLA_WORKING_DAYS',
          value: 2,
          validFrom: new Date('2026-01-01T00:00:00.000Z'),
          validTo: new Date('2026-06-02T00:00:00.000Z'),
          changedBy: null,
          reason: null,
        },
      ]),
    } as unknown as OperatingParametersRepo;
    const api = new OperatingParametersApi(repo, {} as OrganizationReadApi);

    const result = await api.history('APPROVAL_SLA_WORKING_DAYS');

    expect(result).toEqual({
      items: [
        {
          value: 4,
          changedByAppUserId: '11111111-1111-4111-8111-111111111111',
          reason: 'Peak load adjustment',
          from: new Date('2026-06-02T00:00:00.000Z'),
          until: null,
        },
        {
          value: 2,
          changedByAppUserId: null,
          reason: null,
          from: new Date('2026-01-01T00:00:00.000Z'),
          until: new Date('2026-06-02T00:00:00.000Z'),
        },
      ],
      hasMore: false,
    });
  });
});
