import { CODE_LABELS, SHARED_LABELS } from './notification-text/notification-labels.types';
import { BUDGET_TEXTS } from './notification-text/notification-texts-budget.types';
import { LICENSING_TEXTS } from './notification-text/notification-texts-licensing.types';
import { MF1_IT_TEXTS } from './notification-text/notification-texts-mf1-it.types';
import { MF1_SLA_TEXTS } from './notification-text/notification-texts-mf1-sla.types';
import { MF1_TEXTS } from './notification-text/notification-texts-mf1.types';
import { OPS_TEXTS } from './notification-text/notification-texts-ops.types';
import { ORG_TEXTS } from './notification-text/notification-texts-org.types';
import { SUBSCRIPTION_TEXTS } from './notification-text/notification-texts-subscription.types';

function vietnameseStrings(value: unknown, path: string, isVietnamese = false): [string, string][] {
  if (typeof value === 'string' && isVietnamese) return [[path, value]];
  if (value === null || typeof value !== 'object') return [];

  return Object.entries(value).flatMap(([key, child]) =>
    vietnameseStrings(child, `${path}.${key}`, isVietnamese || key === 'vi'),
  );
}

it('VD-20c pins the only Vietnamese catalog strings allowed to use legacy words', () => {
  const catalogs = {
    SHARED_LABELS,
    CODE_LABELS,
    BUDGET_TEXTS,
    LICENSING_TEXTS,
    MF1_IT_TEXTS,
    MF1_SLA_TEXTS,
    MF1_TEXTS,
    OPS_TEXTS,
    ORG_TEXTS,
    SUBSCRIPTION_TEXTS,
  };
  const legacyWords = /(?<![\p{L}\p{M}\p{N}_])(?:chỗ|ghế)(?![\p{L}\p{M}\p{N}_])|bị từ chối truy cập từ/iu;
  const matches = Object.entries(catalogs).flatMap(([name, catalog]) =>
    vietnameseStrings(catalog, name).filter(([, text]) => legacyWords.test(text)),
  );

  expect(Object.fromEntries(matches)).toEqual({
    'MF1_TEXTS.COMMITMENT_RELEASED_BY_WITHDRAWAL.vi.title': 'Ngân sách giữ chỗ đã được hoàn trả',
    'MF1_TEXTS.COMMITMENT_RELEASED_BY_WITHDRAWAL.vi.message':
      'Yêu cầu {requestId:name} đã bị rút nên khoản ngân sách giữ chỗ cho yêu cầu này đã được trả về ngân sách.',
  });
});
