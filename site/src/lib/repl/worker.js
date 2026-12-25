import { createRuntime } from "./runtime.js";

const runtime = createRuntime((event) => postMessage(event));

addEventListener("message", ({ data }) => {
  if (data.type === "run") runtime.run(data.code, data.requests);
  else runtime.send(data.request);
});
addEventListener("unhandledrejection", (event) => {
  event.preventDefault();
  runtime.fail(event.reason);
});
addEventListener("error", (event) => {
  event.preventDefault();
  runtime.fail(event.error);
});
