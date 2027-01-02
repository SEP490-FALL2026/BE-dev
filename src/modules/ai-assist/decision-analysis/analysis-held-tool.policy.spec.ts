import type { AnalysisFact, AnalysisFacts } from './analysis-facts.types';
import { heldToolReadingOf } from './analysis-held-tool.policy';

const heldFact = (toolName: string, label = toolName): AnalysisFact => ({
  code: 'SAME_GROUP_HELD',
  source: 'system',
  label,
  toolName,
  groupName: 'Thiết kế & sáng tạo',
  observedAt: '2026-12-31T00:00:00Z',
});

const sourceOf = (businessReason: string, toolName = 'Canva'): AnalysisFacts => ({
  requestId: 'req-s5',
  stepId: 'step-s5',
  role: 'NEED',
  ticketId: null,
  employeeId: 'emp-s5',
  subjectKind: 'REQUEST',
  planId: 'plan-figma',
  planName: 'Pro',
  softwareName: 'Figma',
  businessReason,
  replyNote: null,
  quantity: 1,
  facts: [heldFact(toolName)],
  policyChecks: [],
});

describe('analysis-held-tool SPEC S5 (VD-S5a, VD-S5b, VD-S5d, VD-S5f)', () => {
  it.each([
    'Em không có công cụ nào của hãng khác ngoài Canva.',
    'I do not have any tools from other vendors except Canva.',
  ])('VD-S5a ignores self-detection when owner excludes held tool: %s', (reason) => {
    expect(heldToolReadingOf(sourceOf(reason, 'Canva'))).toBeNull();
  });

  it('VD-S5b ignores self-detection when Adobe vendor excludes held Photoshop', () => {
    const reason = 'Em không có phần mềm nào của Adobe ngoài Photoshop.';
    expect(heldToolReadingOf(sourceOf(reason, 'Photoshop'))).toBeNull();
  });

  it.each([
    'Em không có công cụ nào của Canva.',
    'Em không có công cụ nào.',
    'Em không có công cụ nào của Canva ở trụ sở.',
  ])('VD-S5d keeps self-detection CONTRADICTS when there is no exclusion: %s', (reason) => {
    expect(heldToolReadingOf(sourceOf(reason, 'Canva'))).toMatchObject({
      factCode: 'SAME_GROUP_HELD',
      relation: 'CONTRADICTS',
    });
  });

  it('VD-S5f keeps self-detection null on direct short denial without generic tool noun', () => {
    expect(heldToolReadingOf(sourceOf('Em không có Canva', 'Canva'))).toBeNull();
  });

  it.each([
    'Em không có công cụ nào của Canva ngoài giờ làm',
    'Em không có công cụ nào của phòng đối ngoại Canva.',
    'Em không có phần mềm nào của phòng dự trù Canva.',
  ])('VD-S5k keeps self-detection CONTRADICTS when after-exception has no held tool or wrong marks: %s', (reason) => {
    expect(heldToolReadingOf(sourceOf(reason, 'Canva'))).toMatchObject({
      factCode: 'SAME_GROUP_HELD',
      relation: 'CONTRADICTS',
    });
  });

  it('VD-S5k still ignores self-detection when exception explicitly names held tool after brand', () => {
    const reason = 'Em không có công cụ nào của Canva ngoài Canva Free.';
    expect(heldToolReadingOf(sourceOf(reason, 'Canva'))).toBeNull();
  });

  it('VD-S5v keeps self-detection CONTRADICTS when accented text has ngoại giao instead of ngoài', () => {
    const reason = 'Em không có công cụ nào, ngoại giao là việc chính của em';
    expect(heldToolReadingOf(sourceOf(reason, 'Canva'))).toMatchObject({
      factCode: 'SAME_GROUP_HELD',
      relation: 'CONTRADICTS',
    });
  });
});
