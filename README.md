# Emitterware

Write a handler once, and call it from any input source.

**[Read the docs, or try it in the browser](https://collaboratory.github.io/emitterware/)**

An HTTP request and a WebSocket message have the same parts: something that says what it is for, some metadata, a body, and an expected answer. Emitterware turns each into the same context, emits it as an event, and sends back what your handler returns.

```js
import { Emitterware } from "@emitterware/core";
import { HTTPServer } from "@emitterware/http/node";
import { WebsocketServer } from "@emitterware/websocket/node";

const app = new Emitterware();
app.on("books", () => ({ books: ["Emma"] }));

const http = new HTTPServer({ app });
new WebsocketServer({ app, server: http.server });
await http.listen(3000);
```

`GET /books` and the message `{"id": 1, "path": "books"}` now run the same handler.

## Install

```shell
npm install @emitterware/core@2 @emitterware/http@2 @emitterware/websocket@2 ws@8
```

That is for Node 22 or later. Bun and Cloudflare Workers have WebSockets of their own, so leave out `ws` there. There is a page for [Node](site/src/content/platforms/node.md), [Bun](site/src/content/platforms/bun.md) and [Cloudflare Workers](site/src/content/platforms/cloudflare-workers.md).

Everything here is about version 2, which starts at 2.1.0. Earlier versions work differently.

| Package | What it does |
| --- | --- |
| [`@emitterware/core`](packages/core) | Events with middleware, the context, and the base of every provider |
| [`@emitterware/http`](packages/http) | HTTP provider and client, and a server for Node |
| [`@emitterware/websocket`](packages/websocket) | WebSocket provider and client, and a server for Node, Bun and Workers |

[SPEC.md](SPEC.md) defines how they behave, and [ROADMAP.md](ROADMAP.md) says where they are going.

## Try it

The [example](example) is one app, served over HTTP and WebSocket. It needs a clone and pnpm.

```shell
pnpm install
node example/node.js
```

Or run `bun example/bun.js`, or `npx wrangler dev` in the `example` folder.

Then, in another terminal:

```shell
node example/client.js
```

## Develop

```shell
pnpm test               # tests
pnpm verify             # model checks the source with tla-ts
pnpm verify --mutants   # checks that the models catch known defects
pnpm site               # the website, with the docs and the REPL
```

`pnpm test` runs one suite, the [contract](test/platforms/contract.js), against a real server on Node, on Bun and in Cloudflare's [workerd](https://github.com/cloudflare/workerd). pnpm installs all three.

[tla-ts](https://github.com/aidenybai/tla-ts) runs the shipped source through every order of events within a model's bounds. Use Node 26 for it, because it takes much longer to start on older versions.

[`site`](site) is a static site. It renders the Markdown files in this repository, and its REPL runs the shipped source in the browser. Examples marked `js repl` run in the tests, and have to print the `output` block below them. Those marked `js node`, `js bun` or `js worker` run on that platform.

```shell
pnpm --filter @emitterware/site build   # writes site/build, which any static host can serve
pnpm --filter @emitterware/site smoke   # opens the result in Chrome
```

Set `BASE_PATH` for both if the site is served from a folder, such as `/emitterware`. CI does so, and deploys each push to `main` to GitHub Pages once every check has passed.

## Release

1. Set the same version in every `packages/*/package.json`, and give it a section in [CHANGELOG.md](CHANGELOG.md).
2. Merge that into `main`.
3. Publish a GitHub release whose tag is the version, such as `v2.1.0`. A pre-release goes to npm under the `next` tag.

[publish.yml](.github/workflows/publish.yml) then runs the tests and models, and publishes to npm. It uses [trusted publishing](https://docs.npmjs.com/trusted-publishers), so there is no token to look after. Each package's settings on npm have to name `collaboratory/emitterware` and `publish.yml`, and allow `npm publish`.

## License

[MIT](LICENSE)
