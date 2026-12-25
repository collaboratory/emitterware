<script>
  import Patchbay from "#lib/components/Patchbay.svelte";
  import { REPOSITORY, sourceURL } from "#lib/docs/repository.js";
  import { docs, repl } from "#lib/links.js";

  let { data } = $props();
</script>

<svelte:head>
  <title>Emitterware: one handler, any input source</title>
  <meta
    name="description"
    content="Emitterware gives HTTP requests and WebSocket messages the same context, runs your handler, and sends back what it returns."
  />
</svelte:head>

<main id="main">
  <section class="intro">
    <h1>One handler, any input source</h1>
    <p>
      An HTTP request and a WebSocket message ask for the same thing in different ways. Emitterware
      gives your handler one context for both, and sends back what it returns.
    </p>
    <div class="actions">
      <a class="button primary" href={docs("get-started")}>Get started</a>
      <a class="button" href={repl()}>Open the REPL</a>
    </div>
  </section>

  <section>
    <Patchbay handler={data.handler} />
    <p class="note">
      These buttons run the real server code. Only the network is simulated, inside your browser.
    </p>
  </section>

  <section class="split">
    <div>
      <h2>The same context every time</h2>
      <p>
        Your handler reads the same fields, whatever the request came through. When it matters,
        <code>ctx.protocol</code> says which, and <code>ctx.raw()</code> has the transport's own objects.
      </p>
      <p><a href={docs("specification") + "#context"}>See every field</a></p>
    </div>
    <div class="scroll">
      <table>
        <thead>
          <tr>
            <th><code>ctx</code></th>
            <th class="http">HTTP</th>
            <th class="websocket">WebSocket</th>
          </tr>
        </thead>
        <tbody>
          {#each data.context as { name, values } (name)}
            <tr>
              <th scope="row"><code>{name}</code></th>
              {#each values as value}<td><code>{value}</code></td>{/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <section class="split">
    <div>
      <h2>Two sources, one port</h2>
      <p>
        Each source takes the app that has your handlers. Add one or remove one, and the handlers
        stay as they are. A queue or a timer can be a source too, in about ten lines.
      </p>
      <p><a href={docs("input-sources")}>Add an input source</a></p>
    </div>
    <div class="sample">{@html data.setup}</div>
  </section>

  <section class="rules">
    <h2>What you can rely on</h2>
    <dl>
      <div>
        <dt>Handlers run in the order you add them</dt>
        <dd>Put guards first and fallbacks last. <a href={docs("handlers")}>Handlers and order</a></dd>
      </div>
      <div>
        <dt>Each request gets one answer</dt>
        <dd>Never two, and never none. If nothing handles it, that's a 404.</dd>
      </div>
      <div>
        <dt>Errors stay with you</dt>
        <dd>
          You get the error. The sender gets a plain 500. <a href={docs("errors")}>Answers and errors</a>
        </dd>
      </div>
      <div>
        <dt>Every platform answers alike</dt>
        <dd>
          Node, Bun and Cloudflare Workers pass the same tests. <a href={docs("platforms")}>Platforms</a>
        </dd>
      </div>
      <div>
        <dt>The rules are checked</dt>
        <dd>
          {data.models} models run the shipped source through every order of events within their bounds.
          They also have to catch {data.defects} known defects, {data.shipped} of which were real bugs here.
          <a href={docs("verification")}>How it is checked</a>
        </dd>
      </div>
    </dl>
  </section>

  <section class="split">
    <div>
      <h2>Install what you need</h2>
      <p>
        Take <code>core</code>, and a package for each source. It runs on Node 22 or later, Bun and
        Cloudflare Workers. Only Node needs <code>ws</code>. This site is about version 2, which starts
        at 2.1.0.
      </p>
      <p><a href={docs("platforms")}>Platforms</a></p>
    </div>
    <div class="sample">{@html data.install}</div>
  </section>
</main>

<footer>
  <a href={docs("roadmap")}>Roadmap</a>
  <a href={docs("changelog")}>Changelog</a>
  <a href={REPOSITORY}>GitHub</a>
  <a href={sourceURL("LICENSE")}>MIT license</a>
</footer>

<style>
  main {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: clamp(4rem, 9vw, 7rem);
    max-width: var(--page);
    margin: 0 auto;
    padding: clamp(3rem, 7vw, 5rem) var(--gutter) clamp(4rem, 9vw, 7rem);
  }

  .intro {
    max-width: 45rem;
  }

  h1 {
    font-size: clamp(2.5rem, 7vw, 4.25rem);
    line-height: 1.03;
    letter-spacing: -0.035em;
  }

  .intro p {
    max-width: 37rem;
    margin-top: 1.375rem;
    color: var(--muted);
    font-size: clamp(1.125rem, 2vw, 1.25rem);
    line-height: 1.5;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin-top: 1.875rem;
  }

  .intro + section {
    margin-top: clamp(-3rem, -3vw, -1rem);
  }

  .note {
    margin-top: 1.25rem;
    color: var(--muted);
    font-size: 0.9375rem;
  }

  h2 {
    font-size: clamp(1.5rem, 3vw, 1.875rem);
  }

  .split {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 1.75rem clamp(2rem, 6vw, 5rem);
    align-items: start;
  }

  .split p {
    margin-top: 0.875rem;
  }

  .split a,
  dd a {
    font-weight: 550;
  }

  .scroll {
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    line-height: 1.5;
  }

  th,
  td {
    padding: 0.625rem 1rem 0.625rem 0;
    border-bottom: 1px solid var(--line);
    font-weight: 400;
    text-align: left;
    vertical-align: top;
  }

  thead th {
    padding-top: 0;
    font-weight: 650;
  }

  .http {
    border-bottom: 2px solid var(--http);
    color: var(--http);
  }

  .websocket {
    border-bottom: 2px solid var(--websocket);
    color: var(--websocket);
  }

  tbody th {
    color: var(--muted);
  }

  .sample :global(pre) {
    margin: 0;
    padding: 1.125rem 1.25rem;
    border-radius: var(--radius);
    font-size: 0.875rem;
    line-height: 1.7;
    overflow-x: auto;
  }

  .sample :global(pre code) {
    font-size: inherit;
  }

  dl {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));
    gap: 0 clamp(2rem, 6vw, 5rem);
    margin: 1.5rem 0 0;
  }

  dl div {
    padding: 1.25rem 0;
    border-top: 1px solid var(--line);
  }

  dl div:last-child {
    grid-column: 1 / -1;
  }

  dt {
    font-weight: 650;
  }

  dd {
    max-width: 45rem;
    margin: 0.25rem 0 0;
    color: var(--muted);
  }

  dd a {
    color: var(--ink);
  }

  footer {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1.75rem;
    padding: 1.75rem max(var(--gutter), (100% - var(--page)) / 2 + var(--gutter)) 3rem;
    border-top: 1px solid var(--line);
    color: var(--muted);
  }

  @media (max-width: 52rem) {
    .split {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
