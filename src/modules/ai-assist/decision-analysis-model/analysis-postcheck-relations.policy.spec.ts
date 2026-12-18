import type { AnalysisContextV2, AnalysisParsedV2 } from '../ai-service/ai-contract-v2.types';
import { findingsOf } from '../decision-analysis/rules/analysis-findings.policy';
import { postCheck } from './analysis-postcheck.policy';

const wire: AnalysisContextV2 = {
  requests: [
    {
      ref: 'R001',
      softwareName: 'Writer',
      planName: 'Standard',
      termLabel: null,
      reason: 'I use Writer for monthly reporting',
      replyNote: null,
    },
  ],
  facts: [{ id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Writer' }],
  relationTasks: [{ key: 'R001_F01', requestRef: 'R001', factId: 'F01' }],
  pairTasks: [],
  questionSlots: [{ slot: 'Q01', findingCode: 'DUP_HELD', requestRef: 'R001' }],
};
const fixture: AnalysisParsedV2 = {
  readings: { R001: { purpose: 'STATES_TASK', quote: 'monthly reporting' } },
  relations: { R001_F01: { relation: 'SILENT', quote: null } },
  pairs: {},
  questions: { Q01: 'How would you use the second tool?' },
};

describe('analysis postcheck relations', () => {
  describe('a department-equivalent fact that carries only the application name', () => {
    const deptContext = (
      software: string,
      plan: string,
      reason: string,
      label = 'ChatGPT',
      code: AnalysisContextV2['facts'][number]['code'] = 'DEPT_HAS_EQUIVALENT',
    ): AnalysisContextV2 => ({
      ...wire,
      requests: [{ ...wire.requests[0], softwareName: software, planName: plan, reason }],
      facts: [{ ...wire.facts[0], code, label }],
    });
    const relationOf = (context: AnalysisContextV2, relation: string, quote: string | null) =>
      postCheck(context, { ...fixture, relations: { R001_F01: { relation, quote } } })?.relations.R001_F01;
    const silent = { relation: 'SILENT', quote: null };

    it.each([
      ['X04', 'Plus', 'Em dùng ChatGPT Plus để soạn tài liệu.', 'ChatGPT Plus'],
      ['X04 short quote', 'Plus', 'Em dùng ChatGPT Plus để soạn tài liệu.', 'ChatGPT'],
      ['N03', 'Team', 'Em dùng ChatGPT để soạn tài liệu API cho khách.', 'ChatGPT'],
      ['X13', 'Team', 'Em dùng ChatGPT Team để soạn tài liệu.', 'ChatGPT Team'],
      [
        'N05',
        'Plus',
        'Em chưa dùng công cụ AI nào cho lập trình, cần ChatGPT Plus để viết code giao diện React.',
        'ChatGPT Plus',
      ],
    ] as const)(
      'downgrades a model CONSISTENT that only repeats the requested application: %s',
      (_probe, plan, reason, quote) => {
        expect(relationOf(deptContext('ChatGPT', plan, reason), 'CONSISTENT', quote)).toEqual(silent);
      },
    );

    it('keeps a model SILENT silent', () => {
      const context = deptContext('ChatGPT', 'Plus', 'Em dùng ChatGPT Plus để soạn tài liệu.');
      expect(relationOf(context, 'SILENT', null)).toEqual(silent);
    });

    it('keeps CONSISTENT when the reason names a different application of the same group (N02)', () => {
      const reason = 'Em đã có Google Workspace để làm việc nhóm.';
      const context = deptContext('Microsoft 365', 'Business Standard', reason, 'Google Workspace');
      expect(relationOf(context, 'CONSISTENT', 'Em đã có Google Workspace')).toEqual({
        relation: 'CONSISTENT',
        quote: 'Em đã có Google Workspace',
      });
    });

    it('keeps a same-application CONTRADICTS that quotes the application', () => {
      const reason = 'Em chưa dùng ChatGPT bao giờ, cần ChatGPT Plus để soạn tài liệu.';
      expect(relationOf(deptContext('ChatGPT', 'Plus', reason), 'CONTRADICTS', 'chưa dùng ChatGPT')).toEqual({
        relation: 'CONTRADICTS',
        quote: 'chưa dùng ChatGPT',
      });
    });

    it('downgrades the X03 reason that names the held plan, because the label does not carry the plan', () => {
      const context = deptContext('ChatGPT', 'Plus', 'Em đang dùng ChatGPT Team nhưng cần Plus.');
      expect(relationOf(context, 'CONSISTENT', 'ChatGPT Team')).toEqual(silent);
    });

    it('recognizes the requested application behind an alias list in the fact label', () => {
      const label = 'Microsoft 365 (aliases: M365, Office 365, O365, MS365, Office365)';
      const context = deptContext('Microsoft 365', 'Business Standard', 'Em dùng Microsoft 365 để làm báo cáo.', label);
      expect(relationOf(context, 'CONSISTENT', 'Microsoft 365')).toEqual(silent);
    });

    it('compares the fact with the Request it belongs to, not with the first Request of a ticket', () => {
      const context: AnalysisContextV2 = {
        ...wire,
        requests: [
          { ...wire.requests[0], softwareName: 'Writer', reason: 'Em dùng ChatGPT để soạn tài liệu.' },
          {
            ...wire.requests[0],
            ref: 'R002',
            softwareName: 'ChatGPT',
            planName: 'Plus',
            reason: 'Em dùng ChatGPT Plus.',
          },
        ],
        facts: [
          { id: 'F01', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R001', label: 'ChatGPT' },
          { id: 'F02', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R002', label: 'ChatGPT' },
        ],
        relationTasks: [
          { key: 'R001_F01', requestRef: 'R001', factId: 'F01' },
          { key: 'R002_F02', requestRef: 'R002', factId: 'F02' },
        ],
      };
      const relations = {
        R001_F01: { relation: 'CONSISTENT', quote: 'Em dùng ChatGPT' },
        R002_F02: { relation: 'CONSISTENT', quote: 'ChatGPT Plus' },
      };
      const readings = { ...fixture.readings, R002: { purpose: 'NO_TASK', quote: null } };
      expect(postCheck(context, { ...fixture, readings, relations })?.relations).toEqual({
        R001_F01: { relation: 'CONSISTENT', quote: 'Em dùng ChatGPT' },
        R002_F02: silent,
      });
    });

    it('still anchors the held plan when the fact label carries it (EQUIVALENT_ASSESSED)', () => {
      const context = deptContext(
        'ChatGPT',
        'Plus',
        'Em đang dùng ChatGPT Team nhưng cần Plus.',
        'ChatGPT (plan: Team)',
        'EQUIVALENT_ASSESSED',
      );
      expect(relationOf(context, 'CONSISTENT', 'ChatGPT Team')).toEqual({
        relation: 'CONSISTENT',
        quote: 'ChatGPT Team',
      });
    });
  });

  describe('plan-prefix anchors in model CONSISTENT and CONTRADICTS readings', () => {
    const check = (
      softwareName: string,
      planName: string,
      label: string,
      reason: string,
      relation: 'CONSISTENT' | 'CONTRADICTS',
      quote: string,
    ) => {
      const context: AnalysisContextV2 = {
        ...wire,
        requests: [{ ...wire.requests[0], softwareName, planName, reason }],
        facts: [{ ...wire.facts[0], label }],
      };
      return postCheck(context, {
        ...fixture,
        relations: { R001_F01: { relation, quote } },
      })?.relations.R001_F01;
    };

    it('drops CONSISTENT for X08 "gọi Teams" so DUP_HELD stays ASK_MORE', () => {
      const reason = 'Em có gọi Teams với khách hàng nhưng cần Figma để dựng wireframe cho cổng nội bộ.';
      const reading = check('Figma', 'Professional', 'Canva (plan: Teams)', reason, 'CONSISTENT', reason);
      expect(reading).toEqual({ relation: 'SILENT', quote: null });

      const findings = findingsOf(
        {
          requestId: 'r-x08',
          stepId: 's-x08',
          role: 'NEED',
          ticketId: null,
          employeeId: 'ito1',
          subjectKind: 'REQUEST',
          planId: 'figma',
          planName: 'Professional',
          softwareName: 'Figma',
          businessReason: reason,
          replyNote: null,
          quantity: 1,
          facts: [
            {
              code: 'SAME_GROUP_HELD',
              source: 'system',
              label: 'Teams',
              toolName: 'Canva',
              observedAt: '2026-12-03T00:00:00Z',
            },
          ],
          policyChecks: [],
        },
        { facts: [{ factCode: 'SAME_GROUP_HELD', relation: reading!.relation }] },
      );
      expect(findings.find((item) => item.code === 'DUP_HELD')?.level).toBe('ASK_MORE');
    });

    it('drops CONSISTENT for X02 "bạn team lead"', () => {
      const reason = 'Em có bạn team lead đã dùng Jira nên cần để phối hợp xử lý sự cố.';
      expect(check('Jira', 'Standard', 'GitHub (plan: Team)', reason, 'CONSISTENT', reason)).toEqual({
        relation: 'SILENT',
        quote: null,
      });
    });

    it('keeps CONSISTENT for accented "gói Teams" (NFC and NFD)', () => {
      const nfc = 'Em đang có gói Teams nhưng cần Figma để vẽ wireframe.';
      const nfd = nfc.normalize('NFD');
      expect(check('Figma', 'Professional', 'Canva (plan: Teams)', nfc, 'CONSISTENT', 'gói Teams')).toEqual({
        relation: 'CONSISTENT',
        quote: 'gói Teams',
      });
      expect(
        check('Figma', 'Professional', 'Canva (plan: Teams)', nfd, 'CONSISTENT', 'gói Teams'.normalize('NFD')),
      ).toEqual({
        relation: 'CONSISTENT',
        quote: 'gói Teams'.normalize('NFD'),
      });
    });

    it('keeps CONSISTENT for accented "bản Team"', () => {
      const reason = 'Em đang có bản Team của GitHub nhưng cần Jira để quản lý backlog.';
      expect(check('Jira', 'Standard', 'GitHub (plan: Team)', reason, 'CONSISTENT', 'bản Team')).toEqual({
        relation: 'CONSISTENT',
        quote: 'bản Team',
      });
    });

    it('drops CONSISTENT for unaccented "goi Teams"', () => {
      const reason = 'Em dang co goi Teams nhung can Figma de ve wireframe.';
      expect(check('Figma', 'Professional', 'Canva (plan: Teams)', reason, 'CONSISTENT', 'goi Teams')).toEqual({
        relation: 'SILENT',
        quote: null,
      });
    });

    it('drops CONTRADICTS when the quote only matches unaccented "gọi Teams"', () => {
      const reason = 'Em có gọi Teams với khách hàng nhưng không dùng công cụ thiết kế nào.';
      expect(check('Figma', 'Professional', 'Canva (plan: Teams)', reason, 'CONTRADICTS', 'Em có gọi Teams')).toEqual({
        relation: 'SILENT',
        quote: null,
      });
    });

    it('keeps CONSISTENT for non-prefix anchor "Canva Teams"', () => {
      const reason = 'Em đang dùng Canva Teams nhưng cần Figma để dựng prototype.';
      expect(check('Figma', 'Professional', 'Canva (plan: Teams)', reason, 'CONSISTENT', 'Canva Teams')).toEqual({
        relation: 'CONSISTENT',
        quote: 'Canva Teams',
      });
    });
  });

  describe('SPEC 0.4 §5.1 VD-20..VD-30', () => {
    it('VD-20 keeps CONSISTENT from replyNote when negation is after clause boundary "nhưng"', () => {
      const context: AnalysisContextV2 = {
        ...wire,
        requests: [
          {
            ...wire.requests[0],
            softwareName: 'Canvas',
            planName: 'Pro',
            reason: 'Cần làm báo cáo quý',
            replyNote: 'Tôi đã dùng Figma của phòng nhưng thiếu quyền xuất file',
          },
        ],
        facts: [{ id: 'F01', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R001', label: 'Phòng có Figma' }],
      };
      const result = postCheck(context, {
        ...fixture,
        readings: { R001: { purpose: 'STATES_TASK', quote: 'Cần làm báo cáo quý' } },
        relations: { R001_F01: { relation: 'CONSISTENT', quote: 'Tôi đã dùng Figma của phòng' } },
      });
      expect(result?.relations.R001_F01).toEqual({
        relation: 'CONSISTENT',
        quote: 'Tôi đã dùng Figma của phòng',
      });
    });

    it('VD-21 downgrades quote copying fact.label to SILENT', () => {
      const context: AnalysisContextV2 = {
        ...wire,
        requests: [
          {
            ...wire.requests[0],
            softwareName: 'Canvas',
            planName: 'Pro',
            reason: 'Đang giữ TrackBox Demo. Cần thêm Canvas để thiết kế',
            replyNote: null,
          },
        ],
        facts: [{ id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Đang giữ TrackBox Demo.' }],
      };
      const result = postCheck(context, {
        ...fixture,
        readings: { R001: { purpose: 'STATES_TASK', quote: 'Cần thêm Canvas để thiết kế' } },
        relations: { R001_F01: { relation: 'CONSISTENT', quote: 'Đang giữ TrackBox Demo.' } },
      });
      expect(result?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
    });

    it('VD-22 downgrades non-verbatim CONTRADICTS quote to SILENT without dropping the relation key', () => {
      const result = postCheck(wire, {
        ...fixture,
        relations: { R001_F01: { relation: 'CONTRADICTS', quote: 'This quote is fabricated' } },
      });
      expect(result?.relations).toHaveProperty('R001_F01');
      expect(result?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
    });

    it('VD-24 downgrades CONSISTENT when clause contains negation marker "chưa"', () => {
      const context: AnalysisContextV2 = {
        ...wire,
        requests: [
          {
            ...wire.requests[0],
            softwareName: 'Canvas',
            planName: 'Pro',
            reason: 'Em chưa được cấp Figma',
            replyNote: null,
          },
        ],
        facts: [{ id: 'F01', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R001', label: 'Phòng có Figma' }],
      };
      const result = postCheck(context, {
        ...fixture,
        readings: { R001: { purpose: 'NO_TASK', quote: null } },
        relations: { R001_F01: { relation: 'CONSISTENT', quote: 'Em chưa được cấp Figma' } },
      });
      expect(result?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
    });

    it('VD-25 keeps CONTRADICTS when clause contains negation marker "chưa"', () => {
      const context: AnalysisContextV2 = {
        ...wire,
        requests: [
          {
            ...wire.requests[0],
            softwareName: 'Canvas',
            planName: 'Pro',
            reason: 'Em chưa được cấp Sketch nên cần công cụ thiết kế',
            replyNote: null,
          },
        ],
        facts: [{ id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Sketch' }],
      };
      const result = postCheck(context, {
        ...fixture,
        readings: { R001: { purpose: 'STATES_TASK', quote: 'cần công cụ thiết kế' } },
        relations: { R001_F01: { relation: 'CONTRADICTS', quote: 'Em chưa được cấp Sketch' } },
      });
      expect(result?.relations.R001_F01).toEqual({
        relation: 'CONTRADICTS',
        quote: 'Em chưa được cấp Sketch',
      });
    });

    it('VD-29 handles null or empty replyNote cleanly using only reason', () => {
      for (const replyNote of [null, '']) {
        const context: AnalysisContextV2 = {
          ...wire,
          requests: [
            {
              ...wire.requests[0],
              softwareName: 'Canvas',
              planName: 'Pro',
              reason: 'Em đang dùng Figma cho dự án',
              replyNote,
            },
          ],
          facts: [{ id: 'F01', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R001', label: 'Phòng có Figma' }],
        };
        const result = postCheck(context, {
          ...fixture,
          readings: { R001: { purpose: 'STATES_TASK', quote: 'Em đang dùng Figma cho dự án' } },
          relations: { R001_F01: { relation: 'CONSISTENT', quote: 'Em đang dùng Figma cho dự án' } },
        });
        expect(result?.relations.R001_F01).toEqual({
          relation: 'CONSISTENT',
          quote: 'Em đang dùng Figma cho dự án',
        });
      }
    });

    it('VD-30 promotes SILENT to CONSISTENT with full verbatim clause and keeps negated reason SILENT', () => {
      const base: AnalysisContextV2 = {
        ...wire,
        facts: [{ id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Figma' }],
      };
      const ok = postCheck(
        {
          ...base,
          requests: [
            {
              ...wire.requests[0],
              softwareName: 'Canvas',
              planName: 'Pro',
              reason: 'Em đang dùng Figma cho việc khác',
            },
          ],
        },
        { ...fixture, readings: { R001: { purpose: 'STATES_TASK', quote: 'Em đang dùng Figma cho việc khác' } } },
      );
      expect(ok?.relations.R001_F01).toEqual({
        relation: 'CONSISTENT',
        quote: 'Em đang dùng Figma cho việc khác',
      });

      const negated = postCheck(
        {
          ...base,
          requests: [
            {
              ...wire.requests[0],
              softwareName: 'Canvas',
              planName: 'Pro',
              reason: 'Em không dùng Figma',
            },
          ],
        },
        { ...fixture, readings: { R001: { purpose: 'NO_TASK', quote: null } } },
      );
      expect(negated?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
    });
  });
});
