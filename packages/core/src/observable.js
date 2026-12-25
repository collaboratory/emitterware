import Emitter from "./emitter.js";

const METHODS = ["on", "off", "emit"];

/** The data behind each proxy. Code such as `obs.list.shift()` reads proxies and writes them back. */
const sources = new WeakMap();
const unwrap = (value) => sources.get(value) ?? value;

/** Dates, Maps and class instances break behind a proxy, so only plain data is observed. */
function isObservable(value) {
  if (value === null || typeof value !== "object") return false;
  if (Array.isArray(value)) return true;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isFixed(data, key) {
  const property = Object.getOwnPropertyDescriptor(data, key);
  return property?.configurable === false && property.writable === false;
}

/**
 * Wraps plain data in a proxy that emits "change" with a patch for every write, at any
 * depth. Writing `obs.a.b = 1` emits `{ a: { b: 1 } }`, and a deleted key is undefined.
 * Nested objects emit too: `obs.a.on("change")` hears `{ b: 1 }`.
 */
export class Observable {
  constructor(source, { onChange = null, ...options } = {}) {
    const proxies = new WeakMap();
    const emitters = new WeakMap();
    // Where each nested object was last found, as `{ parent, key }`.
    const places = new WeakMap();

    const isAt = (data, { parent, key }) => unwrap(parent[key]) === data;

    /** Looks through all of the data, for an object that isn't where it was last found. */
    const search = (wanted) => {
      const seen = new Set([source]);
      const visit = (parent) => {
        for (const key of Object.keys(parent)) {
          const data = unwrap(parent[key]);
          if (!isObservable(data) || seen.has(data)) continue;
          seen.add(data);
          if (data === wanted || visit(data)) {
            places.set(data, { parent, key });
            return true;
          }
        }
        return false;
      };
      return visit(source);
    };

    /** The places from `data` up to the root, or none if it isn't in the data any more. */
    const pathFrom = (data) => {
      const path = [];
      for (let at = data; at !== source; at = places.get(at).parent) {
        const place = places.get(at);
        if (!place || !isAt(at, place) || path.includes(place)) {
          return search(data) ? pathFrom(data) : [];
        }
        path.push(place);
      }
      return path;
    };

    const notify = (data, patch) => {
      const path = pathFrom(data);
      const emit = (at) => {
        if (emitters.has(at)) emitters.get(at).emit("change", patch);
        if (at === source && onChange) onChange(source, patch);
      };
      emit(data);
      for (const { parent, key } of path) {
        patch = { [key]: patch };
        emit(parent);
      }
    };

    const emitterOf = (data) => {
      if (!emitters.has(data)) {
        const emitter = (data === source && options.emitter) || new Emitter();
        emitter.on("set", (props) => {
          Object.assign(data, props);
          notify(data, props);
        });
        emitters.set(data, emitter);
      }
      return emitters.get(data);
    };

    const proxyOf = (data) => {
      if (!proxies.has(data)) {
        const proxy = new Proxy(data, {
          get(_, key) {
            const value = unwrap(data[key]);
            if (isObservable(value) && !isFixed(data, key)) {
              if (value !== source && !places.has(value)) places.set(value, { parent: data, key });
              return proxyOf(value);
            }
            if (METHODS.includes(key)) return (...args) => emitterOf(data)[key](...args);
            if (key === "toJSON" && value === undefined) {
              return () => (Array.isArray(data) ? [...data] : { ...data });
            }
            return value;
          },
          set(_, key, value) {
            data[key] = unwrap(value);
            notify(data, { [key]: data[key] });
            return true;
          },
          deleteProperty(_, key) {
            if (!Object.hasOwn(data, key)) return true;
            const deleted = Reflect.deleteProperty(data, key);
            if (deleted) notify(data, { [key]: undefined });
            return deleted;
          },
          defineProperty(_, key, descriptor) {
            const defined = Reflect.defineProperty(data, key, descriptor);
            if (defined) notify(data, { [key]: data[key] });
            return defined;
          },
        });
        proxies.set(data, proxy);
        sources.set(proxy, data);
      }
      return proxies.get(data);
    };

    emitterOf(source);
    return proxyOf(source);
  }
}
export default Observable;
