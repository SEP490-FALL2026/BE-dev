import { VERSION_FORM_LINES_MAX } from './version-form.types';

export class BudgetVersionFormTooManyLinesError extends Error {
  constructor() {
    super(`BM-12 can include up to ${VERSION_FORM_LINES_MAX} budget lines.`);
    this.name = 'BudgetVersionFormTooManyLinesError';
  }
}
