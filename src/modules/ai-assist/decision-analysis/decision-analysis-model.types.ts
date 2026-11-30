import type { AnalysisFacts } from './analysis-facts.types';
import type { AnalysisReadings } from './decision-analysis.types';

export interface AnalysisModelView {
  analysisId: string | null;
  invocationId: string | null;
  modelStatus: 'OFF' | 'PENDING' | 'DONE' | 'FAILED';
  simulated: boolean;
  readings: ReadonlyMap<string, AnalysisReadings>;
  questions: { requestId: string; findingCode: string; text: string }[];
  pairs: { requestIdA: string; requestIdB: string; relation: string; quoteA: string | null; quoteB: string | null }[];
}

export abstract class DecisionAnalysisModelPort {
  abstract resolve(
    kind: 'REQUEST' | 'TICKET' | 'GROUP',
    id: string,
    facts: readonly AnalysisFacts[],
  ): Promise<AnalysisModelView>;
  abstract resolveRequests(facts: readonly AnalysisFacts[]): Promise<ReadonlyMap<string, AnalysisModelView>>;
}
