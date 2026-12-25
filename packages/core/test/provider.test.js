import { vi } from "vitest";
import { Emitterware, Provider, createContext } from "../src/index.js";

function setup(options = {}) {
  const send = vi.fn();
  const onError = vi.fn();
  const provider = new Provider({ id: "memory", onError, ...options });
  const request = (path, fields = {}) => {
    const ctx = createContext({ provider: "memory", path, ...fields }, { send });
    return provider.handle(ctx);
  };
  return { provider, request, send, onError };
}

const answered = (send) => send.mock.calls.map(([{ status, body }]) => [status, body]);

describe("Provider", () => {
  it("should answer with what a handler returns", async () => {
    const { provider, request, send } = setup();
    provider.on("books", () => ({ books: [] }));
    await request("books");
    expect(answered(send)).toEqual([[200, { books: [] }]]);
  });

  it("should answer with ctx.response when a handler sets it", async () => {
    const { provider, request, send } = setup();
    provider.on("books", (ctx) => {
      ctx.response = { status: 201, body: "made" };
    });
    await request("books");
    expect(answered(send)).toEqual([[201, "made"]]);
  });

  it("should answer once when a handler both responds and returns", async () => {
    const { provider, request, send } = setup();
    provider.on("books", async (ctx) => {
      await ctx.respond("sent");
      return "returned";
    });
    await request("books");
    expect(answered(send)).toEqual([[200, "sent"]]);
  });

  it("should answer 404 when nothing handles a request, and not answer a notification", async () => {
    const { request, send } = setup();
    await request("missing", { expectsResponse: false });
    expect(send).not.toHaveBeenCalled();
    await request("missing");
    expect(answered(send)).toEqual([[404, "Not found"]]);
  });

  it("should report an error, and answer without its details", async () => {
    const { provider, request, send, onError } = setup();
    provider.on("books", () => {
      throw new Error("password is hunter2");
    });
    await request("books");
    expect(onError.mock.calls[0][0].message).toBe("password is hunter2");
    expect(answered(send)).toEqual([[500, "Internal server error"]]);
  });

  it("should answer an error with what onError returns", async () => {
    const { provider, request, send } = setup({ onError: () => ({ status: 503, body: "Later" }) });
    provider.on("books", () => Promise.reject(new Error("down")));
    await request("books");
    expect(answered(send)).toEqual([[503, "Later"]]);
  });

  it("should not answer with what the console returns", async () => {
    const log = vi.spyOn(console, "error").mockReturnValue("password is hunter2");
    const { provider, request, send } = setup({ onError: undefined });
    provider.on("a", () => {
      throw new Error("password is hunter2");
    });
    await request("a");
    expect(log).toHaveBeenCalledTimes(1);
    expect(answered(send)).toEqual([[500, "Internal server error"]]);
    log.mockRestore();
  });

  it("should still answer 500 when onError fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { provider, request, send } = setup({
      onError: () => {
        throw new Error("the logger is down too");
      },
    });
    provider.on("books", () => Promise.reject(new Error("down")));
    await request("books");
    expect(answered(send)).toEqual([[500, "Internal server error"]]);
    log.mockRestore();
  });

  it("should run a scoped handler for its own requests only", async () => {
    const app = new Emitterware();
    const { provider, request, send } = setup({ app });
    const other = new Provider({ app, id: "other" });
    other.on("books", () => "other");
    provider.on("books", () => "memory");
    await request("books");
    expect(answered(send)).toEqual([[200, "memory"]]);
  });

  it("should remove scoped handlers", () => {
    const app = new Emitterware();
    const provider = new Provider({ app, id: "memory" });
    const handler = () => {};
    app.on("books", handler);
    provider.on("books", handler);
    provider.off("books", handler);
    expect(app.size()).toBe(1);
    provider.on("books", [() => {}, () => {}]);
    provider.off("books");
    expect(app.size()).toBe(1);
  });
});
