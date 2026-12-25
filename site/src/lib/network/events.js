/** The part of Node's EventEmitter that the servers use. */
export class Events {
  #handlers = [];

  on(name, handler) {
    this.#handlers.push({ name, handler });
    return this;
  }

  once(name, handler) {
    const once = (...args) => {
      this.off(name, once);
      handler(...args);
    };
    once.handler = handler;
    return this.on(name, once);
  }

  off(name, handler) {
    const index = this.#handlers.findIndex(
      (entry) =>
        entry.name === name && (entry.handler === handler || entry.handler.handler === handler)
    );
    if (index !== -1) this.#handlers.splice(index, 1);
    return this;
  }

  emit(name, ...args) {
    const handlers = this.#handlers.filter((entry) => entry.name === name);
    for (const { handler } of handlers) handler(...args);
    return handlers.length > 0;
  }
}
