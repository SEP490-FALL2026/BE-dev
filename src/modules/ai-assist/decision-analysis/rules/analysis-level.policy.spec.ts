import { levelOf } from './analysis-level.policy';
import type { AnalysisLevel } from '../decision-analysis.types';

describe('levelOf', () => {
  it('returns the highest severity for every ordered sequence of up to six findings', () => {
    const levels: AnalysisLevel[] = ['NO_ISSUE_FOUND', 'CONSIDER', 'ASK_MORE'];
    let sequences: AnalysisLevel[][] = [[]];
    for (let length = 0; length <= 6; length += 1) {
      for (const sequence of sequences) {
        const expected = sequence.includes('ASK_MORE')
          ? 'ASK_MORE'
          : sequence.includes('CONSIDER')
            ? 'CONSIDER'
            : 'NO_ISSUE_FOUND';
        expect(levelOf(sequence.map((level) => ({ level })))).toBe(expected);
      }
      sequences = sequences.flatMap((sequence) => levels.map((level) => [...sequence, level]));
    }
  });
});
