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

export class EvidenceFileInvalidError extends Error {
  readonly code = 'EVIDENCE_FILE_INVALID';

  constructor(readonly problem: string) {
    super(`The evidence file is not valid (${problem}).`);
  }
}
