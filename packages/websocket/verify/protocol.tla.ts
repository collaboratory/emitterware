/**
 * Checks the message protocol between the shipped client and the server's `receive`, over
 * sockets that deliver each frame at any time and may close at any time. Each request with
 * an id is answered once, a notification only if its handler returns something, and no
 * response or invalid frame is ever answered in turn, so the exchange always ends.
 */
import { Provider } from "@emitterware/core";
import { receive } from "../src/messages.js";

type Frame = "request" | "unhandled" | "failing" | "notification" | "silent" | "garbage";

const OPEN = 1;
const CLOSED = 3;

let toServer: string[] = [];
let toClient: string[] = [];
let sent: Frame[] = [];
let answers: { id: number | null; status: number }[] = [];
let serverFrames = 0;
let isOpen = true;
let isPushed = false;

const serverSock = {
  readyState: OPEN,
  send: (data: string) => {
    serverFrames += 1;
    toClient = [...toClient, data];
  },
};
const clientSock = {
  readyState: OPEN,
  send: (data: string) => {
    toServer = [...toServer, data];
  },
};

const server = new Provider({ id: "server", onError: () => undefined } as any);
server.on("event", () => "handled", 0);
server.on("silent", () => undefined, 0);
server.on(
  "failing",
  () => {
    throw new Error("failed");
  },
  0
);
const client = new Provider({ id: "client", onError: () => undefined } as any);
client.on("version", () => 2, 0);

const FRAMES: Record<Frame, (id: number) => string> = {
  request: (id) => JSON.stringify({ id, path: "event" }),
  unhandled: (id) => JSON.stringify({ id, path: "missing" }),
  failing: (id) => JSON.stringify({ id, path: "failing" }),
  notification: () => JSON.stringify({ path: "event" }),
  silent: () => JSON.stringify({ path: "silent" }),
  garbage: () => "not json",
};

export const clientSends = (frame: Frame) => {
  if (!isOpen || sent.length === 2) return;
  clientSock.send(FRAMES[frame](sent.length));
  sent = [...sent, frame];
};

/** The server may make a request of its own, which the client answers. */
export const serverPushes = () => {
  if (!isOpen || isPushed) return;
  isPushed = true;
  toClient = [...toClient, JSON.stringify({ id: "push", path: "version" })];
};

/** @fair */
export const serverReceives = async () => {
  if (toServer.length === 0) return;
  const [data, ...rest] = toServer;
  toServer = rest;
  await receive(server, serverSock, data, {
    headers: {},
    onResponse: ({ id }: any) => {
      answers = [...answers, { id, status: -1 }];
    },
  });
};

/** @fair */
export const clientReceives = async () => {
  if (toClient.length === 0) return;
  const [data, ...rest] = toClient;
  toClient = rest;
  await receive(client, clientSock, data, {
    headers: {},
    onResponse: ({ id, response }: any) => {
      answers = [...answers, { id: id ?? null, status: response.status }];
    },
  });
};

/** What is in flight is lost, as it is when a connection drops. */
export const disconnect = () => {
  if (!isOpen) return;
  isOpen = false;
  serverSock.readyState = CLOSED;
  clientSock.readyState = CLOSED;
  toServer = [];
  toClient = [];
};

const STATUS: Record<Frame, number | null> = {
  request: 200,
  unhandled: 404,
  failing: 500,
  notification: 200,
  silent: null,
  garbage: 400,
};
const hasId = (frame: Frame) =>
  frame === "request" || frame === "unhandled" || frame === "failing";

const isQuiet = () => toServer.length === 0 && toClient.length === 0;
const answersTo = (id: number) => answers.filter((answer) => answer.id === id);

export const answersEachRequestOnce = (): boolean =>
  sent.every((frame, id) => {
    const found = answersTo(id);
    if (!hasId(frame)) return found.length === 0;
    if (found.length > 1 || found.some(({ status }) => status !== STATUS[frame])) return false;
    return found.length === 1 || !isOpen || !isQuiet();
  });

/** One frame at most for each frame received, or two peers could keep each other busy. */
export const answersNoMoreThanItIsAsked = (): boolean =>
  serverFrames <= sent.filter((frame) => STATUS[frame] !== null).length;

/** @eventuallyAlways */
export const fallsQuiet = () => isQuiet();
