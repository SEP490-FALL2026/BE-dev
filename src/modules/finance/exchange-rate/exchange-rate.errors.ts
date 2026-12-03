export class BoundedFetchError extends Error {
  constructor(
    readonly code: 'INVALID_URL' | 'REDIRECT_REFUSED' | 'HTTP_STATUS' | 'CONTENT_TYPE' | 'SIZE_EXCEEDED' | 'NETWORK',
    message: string,
  ) {
    super(message);
    this.name = 'BoundedFetchError';
  }
}
