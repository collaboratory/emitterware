import { decodeProgram, encodeProgram } from "../src/lib/repl/share.js";

describe("share links", () => {
  it("give back the program", async () => {
    const program = { code: 'console.log("é 📚");\n', requests: ["GET /books", 'WS a {"b":1}'] };
    const text = await encodeProgram(program);
    expect(text).toMatch(/^[\w-]+$/);
    expect(await decodeProgram(text)).toEqual(program);
  });

  it("reject anything else", async () => {
    await expect(decodeProgram("%")).rejects.toThrow();
    await expect(decodeProgram("abcd")).rejects.toThrow();
    await expect(decodeProgram(await encodeProgram({ code: 1, requests: [] }))).rejects.toThrow();
  });
});
