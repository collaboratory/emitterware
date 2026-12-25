import { HTTPClient } from "@emitterware/http/client";
import { WebsocketClient } from "@emitterware/websocket/client";

const host = `localhost:${process.env.PORT ?? 3000}`;
const headers = { authorization: "Bearer let-me-in" };

const http = new HTTPClient({ baseUrl: `http://${host}` });
const websocket = new WebsocketClient({ url: `ws://${host}` });
await websocket.app.promise("connect");

const show = (via, { status, body }) => console.log(via, status, body);

show("http     ", await http.fetch("/ping"));
show("websocket", await websocket.fetch("ping"));

show("http     ", await http.fetch("/admin/books", { method: "POST" }, { title: "Persuasion" }));
show("http     ", await http.fetch("/admin/books", { method: "POST", headers }, { title: "Persuasion" }));

show("http     ", await http.fetch("/books"));
show("websocket", await websocket.fetch("books"));

show("http     ", await http.fetch("/missing"));
show("websocket", await websocket.fetch("missing"));

websocket.close();
