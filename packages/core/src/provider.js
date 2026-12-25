import { callable, forAll } from "./callable.js";
import Emitterware from "./emitterware.js";

const NOT_FOUND = { status: 404, body: "Not found" };
const FAILED = { status: 500, body: "Internal server error" };

/** Returns nothing, as anything it returned would be the response. */
function logError(err) {
  console.error(err);
}

/** Runs `handler` only for the provider with this id, and skips it for any other. */
export function ifProvider(handler, id) {
  return function ifProviderMiddleware(ctx, next, eventName) {
    return ctx.provider === id ? handler(ctx, next, eventName) : next();
  };
}

/** What every input source shares: scoped handlers, and one answer for each request. */
export class Provider {
  constructor({ app, id, onError = logError } = {}) {
    this.app = app ?? new Emitterware();
    this.id = id;
    this.onError = onError;
    this.scoped = new WeakMap();
    this.wrappers = new WeakSet();
  }

  /** Like `app.on`, for the events of this provider only. */
  on(eventName, cb, priority) {
    this.app.on(eventName, forAll(cb, this.scope), priority);
  }

  /** Like `app.off`. Without `cb`, it leaves what others registered on the app alone. */
  off(eventName, cb) {
    const wrappers =
      cb === undefined
        ? this.app.handlers.map((handler) => handler.cb).filter((fn) => this.wrappers.has(fn))
        : forAll(cb, this.scope);
    this.app.off(eventName, wrappers);
  }

  /** Remembers each wrapper, so that `off` can find what `on` registered. */
  scope = (handler) => {
    if (!this.scoped.has(callable(handler, true, "Provider.on"))) {
      const wrapper = ifProvider(handler, this.id);
      this.scoped.set(handler, wrapper);
      this.wrappers.add(wrapper);
    }
    return this.scoped.get(handler);
  };

  /** Emits a request as an event and answers it once. It never rejects. */
  async handle(ctx) {
    try {
      const result = (await this.app.emit(ctx.path, ctx)) ?? ctx.response;
      if (result != null) await ctx.respond(result);
      else if (ctx.expectsResponse) await ctx.respond(NOT_FOUND);
    } catch (err) {
      await this.fail(ctx, err);
    }
  }

  async fail(ctx, err) {
    try {
      const result = await this.onError(err, ctx);
      if (ctx.expectsResponse) await ctx.respond(result ?? FAILED);
    } catch (failure) {
      console.error(failure);
      // The custom error response was unusable. If this fails too, the transport is gone.
      if (ctx.expectsResponse) await ctx.respond(FAILED).catch(() => {});
    }
  }
}
export default Provider;
