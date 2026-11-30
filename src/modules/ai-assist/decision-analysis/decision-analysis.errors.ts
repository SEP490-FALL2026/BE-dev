const messages = {
  NOT_FOUND: 'The decision analysis subject does not exist.',
  NOT_STEP_HOLDER: 'The caller does not hold an open decision step for this subject.',
  UNEXPECTED_EMPLOYEE: 'An employee cannot be supplied for an individual request.',
  EMPLOYEE_REQUIRED: 'An employee is required for a group request.',
} as const;

export class DecisionAnalysisError extends Error {
  constructor(readonly reason: keyof typeof messages) {
    super(messages[reason]);
  }
}
