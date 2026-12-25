/** The code that is running, in a worker that can be stopped at any point. */
export class Session {
  /** What happened, in order. A response is part of the entry of its request. */
  entries = $state([]);
  ports = $state([]);
  isRunning = $state(false);
  #worker = null;
  #onError;

  constructor({ onError }) {
    this.#onError = onError;
  }

  run(code, requests) {
    this.stop();
    this.entries = [];
    this.isRunning = true;
    this.#worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
    this.#worker.onmessage = ({ data }) => this.#record(data);
    this.#worker.onerror = () => {
      this.#record({ type: "error", text: "The REPL couldn't start. Reload the page to try again." });
      this.stop();
    };
    this.#worker.postMessage({ type: "run", code, requests });
  }

  send(request) {
    this.#worker?.postMessage({ type: "send", request: { ...request } });
  }

  stop() {
    this.#worker?.terminate();
    this.#worker = null;
    this.isRunning = false;
    this.ports = [];
    for (const entry of this.entries) {
      if (entry.type === "request" && !entry.response) entry.response = { failure: "Stopped" };
    }
  }

  #record(event) {
    if (event.type === "response") {
      this.entries.find(({ type, id }) => type === "request" && id === event.id).response = event;
      return;
    }
    if (event.type === "listening") this.ports.push(event.port);
    if (event.type === "error") this.#onError(event);
    this.entries.push(event);
  }
}
