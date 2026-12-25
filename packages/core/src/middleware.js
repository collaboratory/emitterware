import { forAll } from "./callable.js";

export class Middleware {
  constructor() {
    this.stack = [];
  }

  use(cb) {
    return forAll(cb, (m) => this.stack.push(m));
  }

  remove(cb) {
    return forAll(cb, (m) => this.stack.splice(this.stack.indexOf(m) >>> 0, 1));
  }

  compose(stack = this.stack) {
    return Middleware.compose(stack);
  }

  /**
   * Chains `stack` into one function. It resolves to the value of the outermost
   * handler that returned one, so `await next()` keeps the downstream value.
   */
  static compose(stack = []) {
    if (!Array.isArray(stack)) throw new TypeError("Middleware stack must be an array!");
    for (const fn of stack) {
      if (typeof fn !== "function") {
        throw new TypeError("Middleware must be composed of functions!");
      }
    }

    return function run(context, next, ...rest) {
      // Copied, so editing the stack can't change a run that has started.
      const chain = next ? [...stack, next] : [...stack];
      let last = -1;

      function runAt(i) {
        if (i <= last) return Promise.reject(new Error("next() called multiple times"));
        last = i;
        if (i === chain.length) return Promise.resolve();

        let downstream;
        const advance = () => runAt(i + 1).then((value) => (downstream = value));
        try {
          return Promise.resolve(chain[i](context, advance, ...rest)).then((value) =>
            value === undefined ? downstream : value
          );
        } catch (err) {
          return Promise.reject(err);
        }
      }
      return runAt(0);
    };
  }
}
export default Middleware;
