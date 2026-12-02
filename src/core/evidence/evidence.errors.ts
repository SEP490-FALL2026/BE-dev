export class EvidenceFileRequiredError extends Error {
  readonly code = 'EVIDENCE_FILE_REQUIRED';

  constructor(
    readonly field: string,
    readonly purpose: string,
    readonly maxFiles: number,
  ) {
    super(`At least one evidence file is required (at most ${maxFiles}).`);
  }
}

export class EvidenceFileInvalidError<Problem extends string = string> extends Error {
  constructor(
    readonly problem: Problem,
    readonly code = 'EVIDENCE_FILE_INVALID',
  ) {
    super(`The evidence file is not valid (${problem}).`);
  }
}
