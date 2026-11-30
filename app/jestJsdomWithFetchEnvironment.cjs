const { TestEnvironment } = require('jest-environment-jsdom');

/**
 * jsdom plus Node's native fetch classes, which jsdom does not provide. For specs whose code builds
 * a `Request`, such as react-router navigation. The abort classes come along because a native
 * `Request` only accepts a native `AbortSignal`.
 */
class JsdomWithFetchEnvironment extends TestEnvironment {
  constructor(config, context) {
    super(config, context);
    Object.assign(this.global, {
      fetch,
      Request,
      Response,
      Headers,
      AbortController,
      AbortSignal,
    });
  }
}

module.exports = JsdomWithFetchEnvironment;
