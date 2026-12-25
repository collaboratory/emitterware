/** Fan-out events: every handler receives every emission. */
export class Emitter {
  constructor() {
    this.store = Object.create(null);
  }

  on(event, cb) {
    return this.event(event).push(cb);
  }

  /** Removes one registration of `cb`, or every handler of `event` when `cb` is omitted. */
  off(event, cb = false) {
    const stack = this.event(event);
    const removed =
      cb === false ? stack.splice(0) : stack.splice(stack.indexOf(cb) >>> 0, 1);
    if (!stack.length) delete this.store[event];
    return removed;
  }

  emit(event, data, isAsync = false) {
    // Copied, so a handler that calls off() can't make its neighbour miss this emission.
    const result = [...(this.store[event] || [])].map((cb) => cb(data));
    return isAsync ? Promise.all(result) : result;
  }

  event(named) {
    return (this.store[named] ||= []);
  }

  size() {
    return Object.values(this.store).reduce((total, stack) => total + stack.length, 0);
  }
}
export default Emitter;
