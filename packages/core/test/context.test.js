import { vi } from "vitest";
import { createContext, toResponse } from "../src/context.js";

describe("toResponse", () => {
  it.each([
    ["a full response", { status: 201, headers: { a: "b" }, body: "x" }, { status: 201, headers: { a: "b" }, body: "x" }],
    ["a status alone", { status: 204 }, { status: 204, headers: {}, body: null }],
    ["data", { books: [] }, { status: 200, headers: {}, body: { books: [] } }],
    ["data with a status of its own", { status: "shipped" }, { status: 200, headers: {}, body: { status: "shipped" } }],
    ["data with some response keys", { status: 1, order: 2 }, { status: 200, headers: {}, body: { status: 1, order: 2 } }],
    ["an empty object", {}, { status: 200, headers: {}, body: {} }],
    ["a string", "hello", { status: 200, headers: {}, body: "hello" }],
    ["zero", 0, { status: 200, headers: {}, body: 0 }],
  ])("should accept %s", (_, result, response) => {
    expect(toResponse(result)).toEqual(response);
  });
});

describe("createContext", () => {
  it("should send only the first response", async () => {
    const send = vi.fn();
    const { respond } = createContext({}, { send });
    expect(await Promise.all([respond("first"), respond("second")])).toEqual([true, false]);
    expect(send.mock.calls).toEqual([[{ status: 200, headers: {}, body: "first" }]]);
  });

  it("should allow another response when sending fails", async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error("unencodable"));
    const ctx = createContext({}, { send });
    await expect(ctx.respond("first")).rejects.toThrow("unencodable");
    expect(ctx.responded).toBe(false);
    expect(await ctx.respond("second")).toBe(true);
  });
});
