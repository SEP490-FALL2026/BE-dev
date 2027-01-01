import { DemoApiError } from '../demo-api-client';
import { as } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import type { DemoFixture } from '../fixture/demo-fixture.types';

const POLICY = '/policies/POL-MF1';
const CROSS_CHECK_TEXT = 'Người thụ hưởng chưa giữ quyền phần mềm cùng nhóm chức năng với gói đang xin';
const CHECKLIST_STEPS = ['1.2', '1.7'];
const SWITCHES = [
  'AI_ENABLED',
  'AI_APPROVER_ASSIST_ENABLED',
  'AI_INVOICE_READING_ENABLED',
  'AI_FINANCE_RECONCILIATION_ENABLED',
];
type Content = {
  sections: { heading: string; body: string }[];
  steps: { code: string; title: string; checklist: { code: string; text: string; check: 'SYSTEM' | 'PERSON' }[] }[];
};
type Policy = { applicableRoles: string[]; content: Content };

function checklistWithCrossCheck({ steps, sections }: Content): Content {
  return {
    sections,
    steps: steps.map((step) => {
      const code = step.code + '-08';
      if (!CHECKLIST_STEPS.includes(step.code) || step.checklist.some((item) => item.code === code)) return step;
      return { ...step, checklist: [...step.checklist, { code, text: CROSS_CHECK_TEXT, check: 'PERSON' }] };
    }),
  };
}

async function draftOf(ctx: DemoRunContext): Promise<{ content: Content } | null> {
  try {
    return await ctx.api.call(ctx.superAdminEmail, 'GET', POLICY + '/draft');
  } catch (error) {
    if (error instanceof DemoApiError && error.status === 404) return null;
    throw error;
  }
}

async function policyStep(ctx: DemoRunContext): Promise<StepOutcome> {
  const email = ctx.superAdminEmail;
  const current = await ctx.api.call<Policy>(email, 'GET', POLICY);
  if (CHECKLIST_STEPS.some((code) => !current.content.steps.some((step) => step.code === code))) {
    return { status: 'conflict', detail: 'POL-MF1 thiếu bước 1.2 hoặc 1.7.' };
  }
  const content = checklistWithCrossCheck(current.content);
  const updated = JSON.stringify(content);
  if (updated === JSON.stringify(current.content)) return { status: 'present' };
  const draft = await draftOf(ctx);
  if (draft && JSON.stringify(draft.content) !== updated) {
    return { status: 'conflict', detail: 'POL-MF1 có bản nháp khác đang soạn.' };
  }
  if (ctx.mode === 'plan') return { status: 'planned', detail: 'Xuất bản POL-MF1 có hai câu đối chiếu.' };
  if (!draft) await ctx.api.call(email, 'PUT', POLICY + '/draft', { content });
  await ctx.api.call(email, 'POST', POLICY + '/draft/publish', {
    changeNote: 'QĐ-115af, W5a. Thêm đối chiếu phần mềm cùng nhóm vào bước 1.2 và 1.7.',
    applicableRoles: current.applicableRoles,
    requiresReacknowledgement: false,
  });
  return { status: 'done', detail: 'POL-MF1 có 1.2-08 và 1.7-08.' };
}

async function parametersOf(ctx: DemoRunContext) {
  const { items } = await ctx.api.call<{ items: { key: string; value: unknown }[] }>(
    ctx.superAdminEmail,
    'GET',
    '/operating-parameters',
  );
  return new Map(items.map(({ key, value }) => [key, value]));
}

async function switchesStep(ctx: DemoRunContext): Promise<StepOutcome> {
  const values = await parametersOf(ctx);
  if (values.get('AI_PROVIDER_MODE') !== 'SIMULATED') {
    return { status: 'conflict', detail: 'Seed phân tích cần AI_PROVIDER_MODE=SIMULATED.' };
  }
  const missing = SWITCHES.filter((key) => values.get(key) !== 'ON');
  if (missing.length === 0) return { status: 'present' };
  if (ctx.mode === 'plan') return { status: 'planned', detail: missing.join(', ') };
  for (const key of missing)
    await ctx.api.call(ctx.superAdminEmail, 'PUT', '/operating-parameters/' + key, {
      value: 'ON',
      reason: 'Seed AI switches in simulated mode',
    });
  return { status: 'done', detail: missing.join(', ') };
}

type AnalysisLine = { requestId: string; employeeId: string | null; level: string; provisional: boolean };
async function analysisLines(ctx: DemoRunContext, code: string) {
  const email = await as(ctx, code);
  const items: AnalysisLine[] = [];
  for (let page = 1; ; page += 1) {
    const result = await ctx.api.call<{ items: AnalysisLine[]; pagination: { totalPages: number } }>(
      email,
      'GET',
      '/decision-analyses?page=' + page + '&pageSize=20',
    );
    items.push(...result.items);
    if (page >= result.pagination.totalPages) return items;
  }
}

const ANALYSIS_WAIT_MS = 180_000;
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** The lines of the demo Requests the heads and the spending approver see, by the level of their card. */
async function levelsOfDemo(ctx: DemoRunContext, subjects: ReadonlySet<string>) {
  const lines = new Map<string, { level: string; provisional: boolean }>();
  for (const code of ctx.fixture.aiSummaries) {
    for (const item of await analysisLines(ctx, code)) {
      if (!subjects.has(item.requestId)) continue;
      const key = [item.requestId, item.employeeId].join(':');
      const before = lines.get(key);
      lines.set(key, {
        level: before?.level === 'ASK_MORE' ? 'ASK_MORE' : item.level,
        provisional: (before?.provisional ?? false) || item.provisional,
      });
    }
  }

  return lines;
}

/**
 * The cards of the analysis are made by the worker of the analyses once a Request waits at a step, so the step waits until none of the demo ones is
 * provisional (the model has answered), then reports how many are `ASK_MORE`. A card still provisional after the wait is a conflict: the worker is not running.
 */
async function reportStep(ctx: DemoRunContext): Promise<StepOutcome> {
  if (ctx.mode === 'plan') return { status: 'planned', detail: 'Đếm mức trên hàng chờ demo sau khi gửi Request.' };
  if ((await parametersOf(ctx)).get('AI_PROVIDER_MODE') !== 'SIMULATED') {
    return { status: 'conflict', detail: 'Seed phân tích cần AI_PROVIDER_MODE=SIMULATED.' };
  }
  const subjects = new Set(ctx.ids.requests.values());
  const deadline = performance.now() + ANALYSIS_WAIT_MS;
  let lines = await levelsOfDemo(ctx, subjects);
  while ([...lines.values()].some((line) => line.provisional) && performance.now() < deadline) {
    await sleep(3000);
    lines = await levelsOfDemo(ctx, subjects);
  }
  const pending = [...lines.values()].filter((line) => line.provisional).length;
  if (pending > 0)
    return {
      status: 'conflict',
      detail: pending + ' thẻ phân tích còn tạm thời sau ' + ANALYSIS_WAIT_MS / 1000 + ' s',
    };
  const tally = new Map<string, number>();
  for (const { level } of lines.values()) tally.set(level, (tally.get(level) ?? 0) + 1);
  const count = tally.get('ASK_MORE') ?? 0;
  const share = lines.size ? Math.round((count * 1000) / lines.size) / 10 : 0;
  const levels = [...tally.entries()].map(([level, n]) => level + ' ' + n).join(', ');

  return { status: 'present', detail: 'ASK_MORE ' + count + '/' + lines.size + ' (' + share + '%); ' + levels };
}

export function aiAnalysisSteps(fixture: DemoFixture): DemoStep[] {
  return [
    { key: 'ai.policy', title: 'Bổ sung hai câu đối chiếu ở POL-MF1', needs: ['org.accounts'], run: policyStep },
    {
      key: 'ai.switches',
      title: 'Bật hỗ trợ phân tích và đọc hóa đơn giả lập',
      needs: ['ai.policy'],
      run: switchesStep,
    },
    {
      key: 'ai.analysis-levels',
      title: 'Thẻ phân tích của hồ sơ demo: chờ mô hình trả lời, đếm theo mức',
      needs: ['ai.switches', ...fixture.requests.map(({ key }) => 'requests.' + key)],
      run: reportStep,
    },
  ];
}
