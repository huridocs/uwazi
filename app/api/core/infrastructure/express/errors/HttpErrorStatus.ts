/**
 * The HTTP status an endpoint decided for an error it threw. Endpoints assign it (`@MapErrors`,
 * `mapErrors()`, request validation); the error response reads it, and falls back to the error
 * class's default when the endpoint said nothing. Keeps HTTP out of the error classes.
 */
class HttpErrorStatus {
  private static readonly statuses = new WeakMap<object, number>();

  static assign(error: Error, status: number) {
    HttpErrorStatus.statuses.set(error, status);
  }

  static of(error: unknown): number | undefined {
    return typeof error === 'object' && error !== null
      ? HttpErrorStatus.statuses.get(error)
      : undefined;
  }
}

export { HttpErrorStatus };
