export class SpreadsheetUnreadableError extends Error {
  constructor(readonly reason: 'INVALID_XLSX' | 'UNCOMPRESSED_SIZE_EXCEEDED') {
    super(reason);
    this.name = 'SpreadsheetUnreadableError';
  }
}
