import Emitterware, { attachEmitter, detachEmitter } from "../src/emitterware";

describe("Emitterware", function () {
  it("should construct without error", () => {
    const instance = new Emitterware();
    expect(instance).toBeTruthy();
  });

  it("should allow addition of event handlers", () => {
    const instance = new Emitterware();
    instance.on("test", () => {});
    expect(instance.size()).toBe(1);
  });

  it("should allow removal of event handlers", () => {
    const method = () => {};
    const instance = new Emitterware();
    instance.on("test", method);
    expect(instance.size()).toBe(1);
    instance.off("test", method);
    expect(instance.size()).toBe(0);
  });

  it("should allow async emitting of events", async () => {
    const obj = { num: 0 };
    const instance = new Emitterware();

    instance.on("test", async (ctx, next) => {
      await new Promise((resolve, reject) => {
        setTimeout(() => {
          resolve(true);
        }, 10);
      });
      ctx.num++;
      await next();
    });

    await Promise.all([
      instance.emit("test", obj),
      instance.emit("test", obj),
      instance.emit("test", obj),
      instance.emit("test", obj),
      instance.emit("test", obj),
      instance.emit("test", obj),
      instance.emit("test", obj),
      instance.emit("test", obj),
    ]);

    expect(obj.num).toBe(8);
  });

  it("should allow promising the first named event emission", async () => {
    const instance = new Emitterware();
    const promise = instance.promise("test", false, 1);
    instance.emit("test", { foo: false, bar: true });
    instance.emit("test", { foo: true, bar: false });
    const promised = await Promise.resolve(promise);
    expect(promised).toMatchObject({ foo: false, bar: true });
  });

  it("should remove handler after resolving promised event emission", async () => {
    const instance = new Emitterware();
    const promise = instance.promise("test", false, 1);
    expect(instance.size()).toBe(1);
    instance.emit("test", { foo: false, bar: true });
    await Promise.resolve(promise);
    expect(instance.size()).toBe(0);
  });

  it("should allow promising filtered event emission", async () => {
    const instance = new Emitterware();
    const promise = instance.promise("test", (ctx) => ctx.foo === true, 1);
    instance.emit("test", { foo: false, bar: true });
    instance.emit("test", { foo: true, bar: false });
    const promised = await Promise.resolve(promise);
    expect(promised).toMatchObject({ foo: true, bar: false });
  });

  it("should reject promised event emission after a specified timeout", async () => {
    expect.assertions(1);
    try {
      const instance = new Emitterware();
      await instance.promise("test", (ctx) => ctx.foo === true, 1);
    } catch (e) {
      expect(e.message).toMatch("Timed out waiting for event to emit");
    }
  });
});

describe("Emitterware - routing", () => {
  const record = (name) => (ctx, next) => {
    ctx.ran.push(name);
    return next();
  };
  const run = async (app, eventName) => {
    const ctx = { ran: [] };
    await app.emit(eventName, ctx);
    return ctx.ran;
  };

  it("should run handlers in the order they were added, wildcards included", async () => {
    const app = new Emitterware();
    app.on("*", record("session"));
    app.on("books", record("auth"));
    app.on("books", record("books"));
    app.on("*", record("fallback"));
    expect(await run(app, "books")).toEqual(["session", "auth", "books", "fallback"]);
  });

  it("should run lower priorities first", async () => {
    const app = new Emitterware();
    app.on("books", record("books"));
    app.on("*", record("first"), -1);
    app.on("books", record("last"), 1);
    app.on("books", record("more books"));
    expect(await run(app, "books")).toEqual(["first", "books", "more books", "last"]);
  });

  it("should apply a wildcard change to events that already have handlers", async () => {
    const app = new Emitterware();
    const wildcard = record("wildcard");
    app.on("ping", record("ping"));
    app.on("*", wildcard);
    expect(await run(app, "ping")).toEqual(["ping", "wildcard"]);
    app.off("*", wildcard);
    expect(await run(app, "ping")).toEqual(["ping"]);
  });

  it("should match a trailing wildcard by prefix", async () => {
    const app = new Emitterware();
    app.on("/protected/*", record("auth"));
    app.on("/protected/profile", record("profile"));
    app.on("/public", record("public"));
    expect(await run(app, "/protected/profile")).toEqual(["auth", "profile"]);
    expect(await run(app, "/protected/unknown")).toEqual(["auth"]);
    expect(await run(app, "/public")).toEqual(["public"]);
  });

  it("should treat a leading slash as optional", async () => {
    const app = new Emitterware();
    const books = record("books");
    app.on("books", books);
    expect(await run(app, "/books")).toEqual(["books"]);
    app.off("/books", books);
    expect(app.size()).toBe(0);
  });

  it.each(["constructor", "toString", "__proto__", "hasOwnProperty"])(
    "should not find a handler for the event %s in Object.prototype",
    async (eventName) => {
      const app = new Emitterware();
      expect(app.emitter(eventName)).toBe(false);
      expect(await app.emit(eventName, { secret: true })).toBe(undefined);
      app.on(eventName, () => "handled");
      expect(await app.emit(eventName, {})).toBe("handled");
    }
  );

  it("should accept several handlers, and remove all of an event's handlers", () => {
    const app = new Emitterware();
    app.on("test", [() => {}, () => {}]);
    app.on("other", () => {});
    expect(app.size()).toBe(3);
    app.off("test");
    expect(app.size()).toBe(1);
  });

  it("should reject a handler that isn't a function", () => {
    expect(() => new Emitterware().on("test", "nope")).toThrow(TypeError);
  });

  it("should tell a handler which event it is running for", async () => {
    const app = new Emitterware();
    app.on("*", (ctx, next, eventName) => eventName);
    expect(await app.emit("books", {})).toBe("books");
  });
});

describe("Emitterware - promise", () => {
  it("should not keep an event from its handlers", async () => {
    const app = new Emitterware();
    app.on("test", () => "handled");
    const promise = app.promise("test", (ctx) => ctx.wanted, 50);
    expect(await app.emit("test", { wanted: false })).toBe("handled");
    expect(await app.emit("test", { wanted: true })).toBe("handled");
    expect(await promise).toEqual({ wanted: true });
  });

  it("should reject when its filter throws, and leave the emission alone", async () => {
    const app = new Emitterware();
    app.on("test", () => "handled");
    const promise = app.promise("test", () => {
      throw new Error("bad filter");
    });
    const rejection = expect(promise).rejects.toThrow("bad filter");
    expect(await app.emit("test", {})).toBe("handled");
    await rejection;
    expect(app.size()).toBe(1);
  });

  it("should remove its handler after a timeout", async () => {
    const app = new Emitterware();
    await expect(app.promise("test", false, 1)).rejects.toThrow("Timed out");
    expect(app.size()).toBe(0);
  });

  it.each([false, Infinity])("should wait forever with a timeout of %s", async (timeout) => {
    const app = new Emitterware();
    const promise = app.promise("test", false, timeout);
    await new Promise((resolve) => setTimeout(resolve, 5));
    app.emit("test", "late");
    expect(await promise).toBe("late");
  });
});

describe("attachEmitter", () => {
  it("should forward events under their own names until detached", async () => {
    const from = new Emitterware();
    const to = new Emitterware();
    to.on("books", () => "from the other emitter");
    from.on("fallback", () => "fallback");

    attachEmitter(from, to);
    expect(await from.emit("books", {})).toBe("from the other emitter");
    detachEmitter(from, to);
    expect(await from.emit("books", {})).toBe(undefined);
    expect(from.size()).toBe(1);
  });

  it("should carry on with the source's handlers when the target has none", async () => {
    const from = new Emitterware();
    attachEmitter(from, new Emitterware());
    from.on("books", () => "source");
    expect(await from.emit("books", {})).toBe("source");
  });
});
