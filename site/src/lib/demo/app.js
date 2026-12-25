import { Emitterware } from "@emitterware/core";

export const app = new Emitterware();

app.on("books", (ctx) => ({
  books: ["Emma", "Persuasion"],
  via: ctx.protocol,
}));
