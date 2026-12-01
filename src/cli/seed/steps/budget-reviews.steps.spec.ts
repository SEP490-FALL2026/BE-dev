import { quartersToSign, explanationMove } from './demo.steps';

describe('the finished months and quarterly explanations', () => {
  it('signs every older unsigned quarter while leaving the latest quarter open', () => {
    const periods = [
      { id: 'march', month: 3, kind: 'QUARTER', state: 'SIGNED' },
      { id: 'june', month: 6, kind: 'QUARTER', state: 'AWAITING_EXPLANATIONS' },
      { id: 'september', month: 9, kind: 'QUARTER', state: 'AWAITING_EXPLANATIONS' },
      { id: 'october', month: 10, kind: 'MONTH', state: 'CLOSED' },
    ];
    expect(quartersToSign(periods).map(({ id }) => id)).toEqual(['june']);
    expect(quartersToSign([])).toEqual([]);
    expect(quartersToSign([{ ...periods[0], state: 'AWAITING_EXPLANATIONS' }])).toEqual([]);
  });
  it('asks Finance then Design for two explanations and keeps another line pending', () => {
    const lines = ['CC-ENG', 'CC-DES', 'CC-FIN'].map((code) => ({
      costCenter: { id: code, code },
      explanationStatus: 'PENDING',
    }));
    const first = explanationMove(lines);
    expect(first.kind).toBe('explain');
    if (first.kind !== 'explain') throw new Error('Expected explanation');
    expect(first.line.costCenter?.code).toBe('CC-FIN');
    lines[2].explanationStatus = 'EXPLAINED';
    const second = explanationMove(lines);
    expect(second.kind).toBe('explain');
    if (second.kind !== 'explain') throw new Error('Expected explanation');
    expect(second.line.costCenter?.code).toBe('CC-DES');
    lines[1].explanationStatus = 'EXPLAINED';
    expect(explanationMove(lines).kind).toBe('present');
    expect(lines.filter(({ explanationStatus }) => explanationStatus === 'PENDING')).toHaveLength(1);
    expect(explanationMove(lines.slice(0, 1)).kind).toBe('limited');
  });
});
