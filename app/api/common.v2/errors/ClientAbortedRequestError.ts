export class ClientAbortedRequestError extends Error {
  constructor(message?: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ClientAbortedRequestError';
  }
}
