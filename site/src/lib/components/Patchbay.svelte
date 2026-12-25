<script>
  import { onMount } from "svelte";

  /** `handler` is the highlighted source of lib/demo/app.js, which is what runs. */
  let { handler } = $props();

  const PULSE = 12; // As a part of the cable, whose length counts as 100.
  let figure;
  let target;
  let app = null;
  let active = $state(null);
  let isReady = $state(false);
  let size = $state({ width: 0, height: 0 });

  const sources = $state([
    { transport: "http", name: "HTTP", request: "GET /books", reply: "", path: "" },
    { transport: "websocket", name: "WebSocket", request: '{"id":1,"path":"books"}', reply: "", path: "" },
  ]);
  const cards = {};
  const pulses = {};

  /** Draws each cable from its card to the handler: across, or down the side if stacked. */
  function draw() {
    const frame = figure.getBoundingClientRect();
    const end = target.getBoundingClientRect();
    size = { width: frame.width, height: frame.height };
    sources.forEach((source, index) => {
      const start = cards[source.transport].getBoundingClientRect();
      const y1 = start.top - frame.top + start.height / 2;
      const y2 = end.top - frame.top + end.height / 2 + (index ? 14 : -14);
      if (end.top >= start.bottom) {
        const x = start.left - frame.left;
        const lane = index ? 16 : 4;
        const r = 10;
        source.path = `M${x} ${y1}H${lane + r}Q${lane} ${y1} ${lane} ${y1 + r}V${y2 - r}Q${lane} ${y2} ${lane + r} ${y2}H${x}`;
        return;
      }
      const x1 = start.right - frame.left;
      const x2 = end.left - frame.left;
      const reach = (x2 - x1) * 0.55;
      source.path = `M${x1} ${y1}C${x1 + reach} ${y1} ${x2 - reach} ${y2} ${x2} ${y2}`;
    });
  }

  async function pulse(transport, isReply) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const offsets = [{ strokeDashoffset: PULSE }, { strokeDashoffset: -100 }];
    const frames = isReply ? offsets.toReversed() : offsets;
    // The cables are gone if someone leaves the page during the demo.
    await pulses[transport]?.animate(frames, { duration: 480, easing: "ease-in-out" }).finished;
  }

  async function send(source) {
    if (active) return;
    active = source.transport;
    source.reply = "";
    await pulse(source.transport, false);
    const reply = await app[source.transport]();
    await pulse(source.transport, true);
    source.reply = reply;
    active = null;
  }

  onMount(() => {
    const observer = new ResizeObserver(draw);
    observer.observe(figure);
    import("../demo/serve.js").then(async ({ start }) => {
      app = await start();
      isReady = true;
      for (const source of sources) await send(source);
    });
    return () => observer.disconnect();
  });
</script>

<figure bind:this={figure}>
  <svg viewBox="0 0 {size.width} {size.height}" aria-hidden="true">
    {#each sources as { transport, path } (transport)}
      <g data-transport={transport}>
        <path class="cable" d={path} />
        <path
          class="pulse"
          d={path}
          pathLength="100"
          stroke-dasharray="{PULSE} 200"
          stroke-dashoffset={PULSE}
          bind:this={pulses[transport]}
        />
      </g>
    {/each}
  </svg>

  <div class="sources">
    {#each sources as source (source.transport)}
      <section data-transport={source.transport} bind:this={cards[source.transport]}>
        <div class="request">
          <h2>{source.name}</h2>
          <code>{source.request}</code>
          <button
            type="button"
            class="button small"
            aria-label="Send with {source.name}"
            disabled={!isReady}
            onclick={() => send(source)}>Send</button
          >
        </div>
        <output aria-label="{source.name} reply">
          {#if source.reply}<code>{source.reply}</code>{:else}<span>{active === source.transport ? "Waiting for the reply" : "No reply yet"}</span>{/if}
        </output>
      </section>
    {/each}
  </div>

  <section class="handler" bind:this={target} data-transport={active}>
    <h2>Your handler</h2>
    {@html handler}
  </section>
</figure>

<style>
  figure {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 27rem) minmax(4rem, 1fr) minmax(0, 27rem);
    align-items: center;
    margin: 0;
  }

  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    fill: none;
    stroke-linecap: round;
    pointer-events: none;
  }

  .cable {
    stroke: var(--transport);
    stroke-width: 4;
  }

  .pulse {
    stroke: var(--ink);
    stroke-width: 6;
  }

  .sources {
    display: grid;
    gap: 1.5rem;
  }

  section {
    position: relative;
    min-width: 0;
    border: 1.5px solid var(--transport, var(--ink));
    border-radius: 10px;
    background: var(--background);
    transition: border-color 0.2s;
  }

  h2 {
    font-size: 1rem;
    letter-spacing: 0;
  }

  .request {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 0.125rem 1rem;
    padding: 0.875rem 0.875rem 0.875rem 1.125rem;
  }

  .request h2 {
    color: var(--transport);
  }

  .request code {
    grid-row: 2;
    overflow-wrap: anywhere;
  }

  .request button {
    grid-column: 2;
    grid-row: 1 / 3;
  }

  .request button:disabled {
    color: var(--muted);
    cursor: default;
  }

  output {
    display: block;
    min-height: 4.375rem;
    padding: 0.6875rem 1.125rem;
    border-radius: 0 0 9px 9px;
    background: var(--transport-tint);
    font-size: 0.9375rem;
    line-height: 1.5rem;
    overflow-wrap: anywhere;
  }

  output span {
    color: var(--muted);
  }

  .handler {
    grid-column: 3;
    padding: 1.125rem 1.25rem 1.25rem;
  }

  .handler :global(pre) {
    margin: 0.75rem 0 0;
    background: none !important;
    font-size: 0.875rem;
    line-height: 1.7;
    overflow-x: auto;
  }

  .handler :global(pre code) {
    font-size: inherit;
  }

  @media (max-width: 60rem) {
    figure {
      grid-template-columns: minmax(0, 1fr);
      gap: 1.5rem;
      padding-left: 2.25rem;
    }

    .handler {
      grid-column: 1;
    }
  }

  @media (max-width: 30rem) {
    code,
    .handler :global(pre) {
      font-size: 0.8125rem;
    }
  }
</style>
