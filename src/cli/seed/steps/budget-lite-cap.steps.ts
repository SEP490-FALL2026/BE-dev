import type { DemoStep } from '../demo-run.types';
import type { DemoRequestScenario } from '../fixture/demo-fixture.types';
import { requestSteps } from './request.steps';

/**
 * The two Requests of the demo blocked by the cap of the reserve (budget-lite H2, SPEC §9): DES is tight, so once the Requests of the fixture
 * have filled its base, a request over a fifth of its reserve is blocked on its first check although the reserve could hold it. One is sent
 * alone; the other is the second item of a ticket whose first item uses the reserve within the cap and is confirmed. The spec checks both on
 * every day of the year.
 */
export const BUDGET_LITE_CAP_REQUESTS: readonly DemoRequestScenario[] = [
  {
    key: 'RC1',
    requester: 'NV-DES1',
    plan: 'jira-standard',
    termMonths: null,
    target: 'BLOCKED',
    reason: 'Theo dõi tiến độ các bản thiết kế đang chờ khách hàng duyệt cùng nhóm kỹ thuật.',
    summary: 'Kiểm ngân sách BLOCKED vì phần lấy từ dự phòng vượt 20 % dự phòng (gửi một mình).',
  },
  {
    key: 'RC2',
    requester: 'NV-DES2',
    plan: 'github-team',
    termMonths: null,
    target: 'AWAITING_SPEND_DECISION',
    confirmReserve: true,
    ticket: 'T04',
    reason: 'Lưu mẫu giao diện dùng chung cho hai dự án thiết kế đang chạy song song.',
    summary: 'Phiếu T04 mục 1: dùng dự phòng trong trần, trưởng phòng xác nhận, chờ Người duyệt chi.',
  },
  {
    key: 'RC3',
    requester: 'NV-DES2',
    plan: 'jira-standard',
    termMonths: null,
    target: 'BLOCKED',
    ticket: 'T04',
    reason: 'Ghi nhận yêu cầu chỉnh sửa bản thiết kế và theo dõi người phụ trách từng việc.',
    summary: 'Phiếu T04 mục 2: cộng mục 1 đã qua, phần lấy từ dự phòng vượt trần nên bị chặn.',
  },
];

/**
 * The steps of the two Requests. The driver reads the items of a ticket from the fixture, so it is given the fixture with these Requests in it.
 * Not registered here: the join step of budget-lite registers them after the Requests of the fixture.
 */
export function budgetLiteCapSteps(): DemoStep[] {
  return requestSteps(BUDGET_LITE_CAP_REQUESTS).map((step) => ({
    ...step,
    needs: [
      ...step.needs,
      'requests.R20',
      ...(step.key === 'requests.RC1' ? ['requests.R43'] : []),
      ...(step.key === 'requests.RC3' ? ['requests.RC2'] : []),
    ],
    run: (ctx) =>
      step.run({
        ...ctx,
        fixture: { ...ctx.fixture, requests: [...ctx.fixture.requests, ...BUDGET_LITE_CAP_REQUESTS] },
      }),
  }));
}
