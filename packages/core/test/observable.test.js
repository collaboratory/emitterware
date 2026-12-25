import { vi } from "vitest";
import Observable from "../src/observable";

describe("Observable - object proxy", () => {
  it("should emit when a property is added", () => {
    const onSet = vi.fn();
    const obs = new Observable({});
    obs.on("change", onSet);
    obs.foo = true;
    expect(onSet).toHaveBeenCalledTimes(1);
    expect(obs.foo).toEqual(true);
  });

  it("should emit when a property is deleted", () => {
    const onSet = vi.fn();
    const obs = new Observable({ foo: true });
    obs.on("change", onSet);
    delete obs.foo;
    expect(onSet).toHaveBeenCalledTimes(1);
    expect(obs.foo).toEqual(undefined);
  });

  it("should emit when a property is changed", () => {
    const onSet = vi.fn();
    const obs = new Observable({ foo: true });
    obs.on("change", onSet);
    obs.foo = false;
    expect(onSet).toHaveBeenCalledTimes(1);
    expect(obs.foo).toEqual(false);
  });

  it("should emit when a nested property is added", () => {
    const onSet = vi.fn();
    const obs = new Observable({ foo: {} });
    obs.on("change", onSet);
    obs.foo.bar = true;
    expect(onSet).toHaveBeenCalledTimes(1);
    expect(obs.foo.bar).toEqual(true);
  });

  it("should emit when a nested property is changed", () => {
    const onSet = vi.fn();
    const obs = new Observable({ foo: { bar: true } });
    obs.on("change", onSet);
    obs.foo.bar = false;
    expect(onSet).toHaveBeenCalledTimes(1);
    expect(obs.foo.bar).toEqual(false);
  });

  it("should emit when a nested property is deleted", () => {
    const onSet = vi.fn();
    const obs = new Observable({ foo: { bar: true } });
    obs.on("change", onSet);
    delete obs.foo.bar;
    expect(onSet).toHaveBeenCalledTimes(1);
    expect(obs.foo.bar).toEqual(undefined);
  });
});

describe("Observable - array proxy", () => {
  it("should emit when an item is added to the array", () => {
    const onSet = vi.fn();
    let obs = new Observable([]);
    obs.on("change", onSet);
    obs.push("foo");
    // calls set once for the key and once for the length
    expect(onSet).toHaveBeenCalledTimes(2);
    expect(obs).toEqual(["foo"]);
  });
});

describe("Observable - depth and identity", () => {
  it("should emit one patch for a write at any depth", () => {
    const onChange = vi.fn();
    const obs = new Observable({ a: { b: { c: { d: 0 } } } });
    obs.on("change", onChange);
    obs.a.b.c.d = 1;
    expect(onChange.mock.calls).toEqual([[{ a: { b: { c: { d: 1 } } } }]]);
  });

  it("should emit a patch for a deleted key", () => {
    const onChange = vi.fn();
    const obs = new Observable({ foo: { bar: 1, baz: 2 } });
    obs.on("change", onChange);
    delete obs.foo.bar;
    expect(onChange.mock.calls).toEqual([[{ foo: { bar: undefined } }]]);
  });

  it("should keep listeners on nested objects", () => {
    const onChange = vi.fn();
    const obs = new Observable({ foo: { bar: 1 } });
    expect(obs.foo).toBe(obs.foo);
    obs.foo.on("change", onChange);
    obs.foo.bar = 2;
    expect(onChange).toHaveBeenCalledWith({ bar: 2 });
  });

  it("should not emit for an object that has been replaced", () => {
    const onChange = vi.fn();
    const obs = new Observable({ foo: { bar: 1 } });
    const old = obs.foo;
    obs.foo = { bar: 2 };
    obs.on("change", onChange);
    old.bar = 3;
    expect(onChange).not.toHaveBeenCalled();
  });

  it("should emit an array member's current index after it moves", () => {
    const onChange = vi.fn();
    const obs = new Observable([{ n: 0 }, { n: 1 }]);
    const second = obs[1];
    obs.shift();
    obs.on("change", onChange);
    second.n = 5;
    expect(onChange.mock.calls).toEqual([[{ 0: { n: 5 } }]]);
  });

  it("should emit once for a member kept by filter()", () => {
    const onChange = vi.fn();
    const source = { list: [{ n: 0 }, { n: 1 }] };
    const obs = new Observable(source);
    obs.list = obs.list.filter(({ n }) => n === 1);
    obs.on("change", onChange);
    obs.list[0].n = 5;
    expect(onChange.mock.calls).toEqual([[{ list: { 0: { n: 5 } } }]]);
    expect(JSON.stringify(source)).toBe('{"list":[{"n":5}]}');
  });

  it("should follow a member held across a replaced list", () => {
    const onChange = vi.fn();
    const obs = new Observable({ list: [{ n: 0 }, { n: 1 }] });
    const held = obs.list[1];
    obs.list = obs.list.filter(({ n }) => n === 1);
    expect(obs.list[0]).toBe(held);
    obs.on("change", onChange);
    held.n = 5;
    expect(onChange.mock.calls).toEqual([[{ list: { 0: { n: 5 } } }]]);
  });

  it("should emit for data that contains itself", () => {
    const onChange = vi.fn();
    const a = { b: {} };
    a.b.a = a;
    const obs = new Observable({ a });
    obs.on("change", onChange);
    obs.a.b.a.b.n = 1;
    expect(onChange.mock.calls).toEqual([[{ a: { b: { n: 1 } } }]]);
  });

  it("should reach every listener", () => {
    const listeners = [vi.fn(), vi.fn()];
    const obs = new Observable({});
    listeners.forEach((listener) => obs.on("change", listener));
    obs.foo = 1;
    listeners.forEach((listener) => expect(listener).toHaveBeenCalledTimes(1));
  });
});

describe("Observable - values", () => {
  it("should read null, and leave dates and maps usable", () => {
    const obs = new Observable({ nothing: null, at: new Date(0), map: new Map([["a", 1]]) });
    expect(obs.nothing).toBe(null);
    expect(obs.at.getTime()).toBe(0);
    expect(obs.map.get("a")).toBe(1);
  });

  it("should read nested objects of a frozen object", () => {
    const obs = new Observable(Object.freeze({ foo: { bar: 1 } }));
    expect(obs.foo.bar).toBe(1);
  });

  it("should store the value of a defined property, not its descriptor", () => {
    const obs = new Observable({});
    Object.defineProperty(obs, "foo", { value: 1, enumerable: true, configurable: true });
    expect(obs.foo).toBe(1);
  });

  it("should serialize to the data it wraps", () => {
    expect(JSON.stringify(new Observable({ a: [1, { b: 2 }] }))).toBe('{"a":[1,{"b":2}]}');
    expect(JSON.stringify(new Observable([1, 2]))).toBe("[1,2]");
    expect(new Observable({ a: 1 }).toJSON()).toEqual({ a: 1 });
  });

  it("should emit one change for a batch, and call onChange for every change", () => {
    const listener = vi.fn();
    const onChange = vi.fn();
    const source = {};
    const obs = new Observable(source, { onChange });
    obs.on("change", listener);
    obs.emit("set", { a: 1, b: 2 });
    expect(listener.mock.calls).toEqual([[{ a: 1, b: 2 }]]);
    obs.a = 3;
    expect(onChange).toHaveBeenLastCalledWith(source, { a: 3 });
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
