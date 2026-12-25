export function callable(from, shouldThrow = false, source = "callable") {
  if (typeof from === "function") return from;
  if (shouldThrow) {
    throw new TypeError(`${source} requires a function, received ${typeof from}`);
  }
  return () => from;
}
export default callable;

/** Calls `cb` with `thing`, or with each of its members when it is an array. */
export function forAll(thing, cb) {
  const callback = callable(cb, true, "forAll");
  return Array.isArray(thing) ? thing.map((member) => callback(member)) : callback(thing);
}
