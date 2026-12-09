import { AsyncLocalStorage } from 'async_hooks';
import type { Request } from 'express';

/**
 * The request of the page being server-side rendered, kept for the async scope of its render so
 * the client can act as that page's user without the request being passed down to it.
 */
class PageRequestScope {
  private static readonly storage = new AsyncLocalStorage<Request>();

  static run<T>(pageRequest: Request, fn: () => T): T {
    return PageRequestScope.storage.run(pageRequest, fn);
  }

  static current(): Request {
    const pageRequest = PageRequestScope.storage.getStore();
    if (!pageRequest) {
      throw new Error('No page request in scope: call the client inside PageRequestScope.run');
    }
    return pageRequest;
  }
}

export { PageRequestScope };
