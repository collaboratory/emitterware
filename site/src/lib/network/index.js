import { Buffer } from "buffer/";

// The HTTP server reads bodies into Node's Buffer.
globalThis.Buffer ??= Buffer;

export { fetch } from "./fetch.js";
export { WebSocket } from "./websocket.js";
export { findPort, ports } from "./ports.js";
