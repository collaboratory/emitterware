/**
 * Defects that the models have to catch. `pnpm verify --mutants` puts each one into a copy
 * of the source and expects its model to fail. A model that passes anyway checks nothing.
 *
 * Those marked "shipped" were in the code before the models were written.
 */
export const mutants = [
  {
    model: "packages/core/verify/routing.tla.ts",
    file: "packages/core/src/emitterware.js",
    defect: "shipped: a handler runs before those added earlier",
    from: "other.priority > priority",
    to: "other.priority >= priority",
  },
  {
    model: "packages/core/verify/routing.tla.ts",
    file: "packages/core/src/emitterware.js",
    defect: "shipped: removing a wildcard leaves it in place",
    from: "(cb !== undefined && !removed.includes(handler.cb))",
    to: '(cb !== undefined && !removed.includes(handler.cb)) || handler.eventName === "*"',
  },
  {
    model: "packages/core/verify/routing.tla.ts",
    file: "packages/core/src/emitterware.js",
    defect: "shipped: a prefix pattern matches nothing",
    from: 'expected.endsWith("*") &&',
    to: "false &&",
  },
  {
    model: "packages/core/verify/compose.tla.ts",
    file: "packages/core/src/middleware.js",
    defect: "shipped: `await next()` loses the downstream value",
    from: "value === undefined ? downstream : value",
    to: "value",
  },
  {
    model: "packages/core/verify/compose.tla.ts",
    file: "packages/core/src/middleware.js",
    defect: "shipped: the last handler may call next() twice",
    from: "        last = i;\n        if (i === chain.length) return Promise.resolve();",
    to: "        if (i === chain.length) return Promise.resolve();\n        last = i;",
  },
  {
    model: "packages/core/verify/promise.tla.ts",
    file: "packages/core/src/emitterware.js",
    defect: "shipped: waiting for an event keeps it from its handlers",
    from: "        return next();\n      };\n      if (Number",
    to: "      };\n      if (Number",
  },
  {
    model: "packages/core/verify/promise.tla.ts",
    file: "packages/core/src/emitterware.js",
    defect: "a settled promise leaves its handler behind",
    from: "        this.off(eventName, observe);\n",
    to: "",
  },
  {
    model: "packages/core/verify/respond.tla.ts",
    file: "packages/core/src/context.js",
    defect: "a second response is sent while the first is on its way",
    from: "      responded = true;\n      try {\n        await send(toResponse(result));",
    to: "      try {\n        await send(toResponse(result));\n        responded = true;",
  },
  {
    model: "packages/core/verify/respond.tla.ts",
    file: "packages/core/src/context.js",
    defect: "a failed send can't be followed by an error response",
    from: "        responded = false;\n",
    to: "",
  },
  {
    model: "packages/core/verify/provider.tla.ts",
    file: "packages/core/src/provider.js",
    defect: "shipped: an error in a handler escapes",
    from: "      await this.fail(ctx, err);",
    to: "      throw err;",
  },
  {
    model: "packages/core/verify/provider.tla.ts",
    file: "packages/core/src/provider.js",
    defect: "a request that nothing handles is never answered",
    from: "else if (ctx.expectsResponse) await ctx.respond(NOT_FOUND);",
    to: "",
  },
  {
    model: "packages/core/verify/observable.tla.ts",
    file: "packages/core/src/observable.js",
    defect: "shipped: a write below the second level is silent",
    from: "for (const { parent, key } of path) {",
    to: "for (const { parent, key } of path.slice(0, 1)) {",
  },
  {
    model: "packages/core/verify/observable.tla.ts",
    file: "packages/core/src/observable.js",
    defect: "a member held across a replaced list goes silent",
    from: "return search(data) ? pathFrom(data) : [];",
    to: "return [];",
  },
  {
    model: "packages/core/verify/observable.tla.ts",
    file: "packages/core/src/observable.js",
    defect: "editing a list puts proxies into the data",
    from: "const unwrap = (value) => sources.get(value) ?? value;",
    to: "const unwrap = (value) => value;",
  },
  {
    model: "packages/core/verify/emitter.tla.ts",
    file: "packages/core/src/emitter.js",
    defect: "shipped: a handler that removes itself hides the next one",
    from: "[...(this.store[event] || [])].map",
    to: "(this.store[event] || []).map",
  },
  {
    model: "packages/websocket/verify/protocol.tla.ts",
    file: "packages/websocket/src/messages.js",
    defect: "a response is answered as if it were a request",
    from: '  if (path !== undefined) return { kind: "invalid" };',
    to: '  if (path !== undefined || id === undefined) return { kind: "invalid" };',
  },
  {
    model: "packages/websocket/verify/protocol.tla.ts",
    file: "packages/websocket/src/messages.js",
    defect: "a request whose id is 0 is taken for a notification",
    from: "expectsResponse: id !== undefined && id !== null,",
    to: "expectsResponse: Boolean(id),",
  },
];
