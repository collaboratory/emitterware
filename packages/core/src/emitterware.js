import { callable, forAll } from "./callable.js";
import Middleware from "./middleware.js";

/** A leading slash is optional, so "/books" over HTTP and "books" over a socket are one event. */
const normalize = (name) =>
  typeof name === "string" && name.startsWith("/") ? name.slice(1) : name;

/** Whether the pattern given to `on` covers an event. A trailing "*" covers every ending. */
export function matches(pattern, eventName) {
  const expected = normalize(pattern);
  const actual = normalize(eventName);
  if (expected === actual || expected === "*") return true;
  return (
    typeof expected === "string" &&
    typeof actual === "string" &&
    expected.endsWith("*") &&
    actual.startsWith(expected.slice(0, -1))
  );
}

/** Middleware events: handlers run in turn, and each decides whether the next one runs. */
export class Emitterware {
  constructor() {
    // The one list of handlers, in the order they run. Chains are read from it on
    // every emit, because a cached chain goes stale when a wildcard is added or removed.
    this.handlers = [];
  }

  /** Lower priorities run first. Handlers of equal priority run in the order they were added. */
  on(eventName, cb, priority = 0) {
    forAll(cb, (fn) => {
      const handler = { eventName, cb: callable(fn, true, "Emitterware.on"), priority };
      const at = this.handlers.findIndex((other) => other.priority > priority);
      this.handlers.splice(at === -1 ? this.handlers.length : at, 0, handler);
    });
  }

  /** Removes `cb` from `eventName`, or every handler of `eventName` when `cb` is omitted. */
  off(eventName, cb) {
    const removed = [cb].flat();
    this.handlers = this.handlers.filter(
      (handler) =>
        normalize(handler.eventName) !== normalize(eventName) ||
        (cb !== undefined && !removed.includes(handler.cb))
    );
  }

  /** Always returns a promise. It resolves to undefined when no handler returns a value. */
  emit(eventName, ctx, next) {
    return Middleware.compose(this.chain(eventName))(ctx, next, eventName);
  }

  chain(eventName) {
    return this.handlers
      .filter((handler) => matches(handler.eventName, eventName))
      .map((handler) => handler.cb);
  }

  /**
   * Resolves with the context of the next matching emission. It only observes: the
   * emission still reaches its handlers. A `timeout` of false or Infinity waits forever.
   */
  promise(eventName, filter = false, timeout = 10000) {
    return new Promise((resolve, reject) => {
      let timer;
      const settle = (how, value) => {
        clearTimeout(timer);
        this.off(eventName, observe);
        how(value);
      };
      const observe = (ctx, next) => {
        try {
          if (!filter || filter(ctx)) settle(resolve, ctx);
        } catch (err) {
          settle(reject, err);
        }
        return next();
      };
      if (Number.isFinite(timeout)) {
        timer = setTimeout(
          () => settle(reject, new Error("Timed out waiting for event to emit")),
          timeout
        );
      }
      this.on(eventName, observe, -Infinity);
    });
  }

  /** The composed handlers of an event, or false when it has none. */
  emitter(eventName) {
    const chain = this.chain(eventName);
    return chain.length ? Middleware.compose(chain) : false;
  }

  size() {
    return this.handlers.length;
  }
}
export default Emitterware;

const forwarders = new WeakMap();

function forwarderTo(to) {
  if (!forwarders.has(to)) {
    forwarders.set(to, (ctx, next, eventName) => to.emit(eventName, ctx, next));
  }
  return forwarders.get(to);
}

/** Forwards the events of one Emitterware to another, under the same names. */
export function attachEmitter(from, to, eventName = "*") {
  from.on(eventName, forwarderTo(to));
}

export function detachEmitter(from, to, eventName = "*") {
  from.off(eventName, forwarderTo(to));
}
