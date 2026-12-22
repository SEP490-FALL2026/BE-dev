import { VERSION_FORM_LINES_MAX, type VersionFormProblem } from './version-form.types';

export class BudgetVersionFormTooManyLinesError extends Error {
  constructor() {
    super(`BM-12 can include up to ${VERSION_FORM_LINES_MAX} budget lines.`);
    this.name = 'BudgetVersionFormTooManyLinesError';
  }
}

export class BudgetVersionFormAttachmentInvalidError extends Error {
  constructor() {
    super('The form must be an .xlsx file attached to this version or to its budget cycle.');
    this.name = 'BudgetVersionFormAttachmentInvalidError';
  }
}

export class BudgetVersionFormInvalidError extends Error {
  constructor(readonly details: { problems: VersionFormProblem[]; truncated: boolean }) {
    super('The BM-12 workbook does not match the budget version.');
    this.name = 'BudgetVersionFormInvalidError';
  }
}
