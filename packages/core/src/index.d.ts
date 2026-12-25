/** Runs the next handler, and resolves with its result. Call it at most once. */
export type Next = () => Promise<any>;

/** Answers with what it returns. See `ResponseLike`. */
export type Handler<C = Context> = (ctx: C, next: Next, eventName: string) => any;

export type Handlers<C = Context> = Handler<C> | Handler<C>[];

export interface Response {
  status: number;
  headers: Record<string, string | string[]>;
  body: any;
}

/**
 * What a handler may return. An object made only of `status`, `headers` and `body` is a full
 * response, and anything else is the body of a 200.
 */
export type ResponseLike = Partial<Response> | unknown;

/** The same for every input source, so that a handler doesn't need to know its own. */
export interface Context {
  /** The id of the provider that received the request. */
  provider: string;
  protocol: "http" | "https" | "websocket" | (string & {});
  /** The request's id. Null for a WebSocket message without one. */
  id: string | number | null;
  /** The HTTP method, or null. */
  method: string | null;
  /** The event's name, as the transport gave it. */
  path: string;
  /** The query string's values. A repeated key is an array. */
  query: Record<string, string | string[]>;
  /** The headers of the request, or of the request that opened the socket. */
  headers: Record<string, any>;
  /** The decoded body, or `{}` without one. */
  body: any;
  /** Whether the sender waits for an answer. */
  expectsResponse: boolean;
  /** May be set by a handler, in place of returning a response. */
  response: ResponseLike;
  /** Whether an answer was sent, or is being sent. */
  readonly responded: boolean;
  /** Answers now. Resolves to false if there was an answer already. */
  respond(result?: ResponseLike): Promise<boolean>;
  /** What the platform passed with the request, such as the bindings on Workers. */
  env: any;
  /** The platform's own objects, such as `{ request }` or `{ sock }`. */
  raw(): any;
  /** Handlers may add to the context, for those that run after them. */
  [key: string]: any;
}

/** Events with middleware. Handlers run in turn, and each decides whether the next one runs. */
export class Emitterware {
  /**
   * Adds handlers for an event. `*` covers every event, and `admin/*` every event under
   * `admin/`. A leading slash is ignored.
   *
   * Lower priorities run first. Equal priorities run in the order they were added.
   */
  on(eventName: string, handlers: Handlers, priority?: number): void;
  /** Removes handlers, or all of the event's handlers if none are given. */
  off(eventName: string, handlers?: Handlers): void;
  /** Resolves to the value of the outermost handler that returned one. */
  emit(eventName: string, ctx?: any, next?: Next): Promise<any>;
  /**
   * Resolves with the context of the next matching emission, which still reaches its
   * handlers. Rejects after `timeout` milliseconds. False or Infinity waits forever.
   */
  promise<C = any>(
    eventName: string,
    filter?: false | ((ctx: C) => unknown),
    timeout?: number | false
  ): Promise<C>;
  /** The composed handlers of an event, or false when it has none. */
  emitter(eventName: string): false | ((ctx?: any, next?: Next) => Promise<any>);
  /** The number of handlers. */
  size(): number;
}
export default Emitterware;

/** Forwards the events of one Emitterware to another, under the same names. */
export function attachEmitter(from: Emitterware, to: Emitterware, eventName?: string): void;
export function detachEmitter(from: Emitterware, to: Emitterware, eventName?: string): void;

/** Whether a pattern given to `on` covers an event. */
export function matches(pattern: string, eventName: string): boolean;

/** A list of handlers that can be composed into one function. */
export class Middleware<C = any> {
  stack: Handler<C>[];
  use(handlers: Handlers<C>): number | number[];
  remove(handlers: Handlers<C>): unknown;
  compose(stack?: Handler<C>[]): (ctx?: C, next?: Next) => Promise<any>;
  static compose<C = any>(stack?: Handler<C>[]): (ctx?: C, next?: Next) => Promise<any>;
}

/** Fan-out events. Every handler receives every emission. */
export class Emitter {
  on(event: string, handler: (data: any) => any): number;
  /** Removes one registration of the handler, or every handler of the event without one. */
  off(event: string, handler?: (data: any) => any): unknown[];
  emit(event: string, data?: any): any[];
  emit(event: string, data: any, isAsync: true): Promise<any[]>;
  size(): number;
}

export interface ObservableMethods {
  /** Hears `change`, with a patch such as `{ a: { b: 1 } }`. */
  on(event: "change" | (string & {}), handler: (patch: any) => any): number;
  off(event: string, handler?: (patch: any) => any): unknown[];
  /** `emit("set", props)` assigns every property, and emits one change. */
  emit(event: string, data?: any): any[];
}

/** Wraps plain data in a proxy that emits a change for every write, at any depth. */
export const Observable: {
  new <T extends object>(
    source: T,
    options?: { onChange?: (source: T, patch: any) => void; emitter?: Emitter }
  ): T & ObservableMethods & { toJSON(): T };
};

export interface ProviderOptions {
  /** The Emitterware to emit requests on. A new one by default. */
  app?: Emitterware;
  /** Identifies this provider in `ctx.provider`. */
  id?: string;
  /** Hears each error from a handler. May return a response in place of the 500. */
  onError?: (error: any, ctx: Context) => ResponseLike | void;
}

/** The base of every input source. */
export class Provider {
  constructor(options?: ProviderOptions);
  app: Emitterware;
  id: string;
  /** Like `app.on`, for the events of this provider only. */
  on(eventName: string, handlers: Handlers, priority?: number): void;
  off(eventName: string, handlers?: Handlers): void;
  /** Emits a request as an event, and answers it once. Never rejects. */
  handle(ctx: Context): Promise<void>;
}

/** Runs a handler only for the provider with this id. */
export function ifProvider(handler: Handler, id: string): Handler;

export function createContext(
  request: Partial<Context>,
  transport: {
    /** Delivers a response. Throws or rejects if it could not. */
    send(response: Response): unknown;
    /** Whether a handler answered through the raw transport. */
    isAnswered?(): boolean;
  }
): Context;

/** Turns what a handler returned into a full response. */
export function toResponse(result: ResponseLike): Response;

export function Callable(from: any, shouldThrow?: boolean, source?: string): (...args: any[]) => any;
export function forAll<T, R>(thing: T | T[], cb: (member: T) => R): R | R[];
