<script>
  import { formatRequest } from "#lib/repl/requests.js";

  let { entries, onLine } = $props();

  /** Follows new output, unless the reader has scrolled up. */
  function follow(node) {
    let isAtEnd = true;
    const onScroll = () => {
      isAtEnd = node.scrollHeight - node.scrollTop - node.clientHeight < 40;
    };
    node.addEventListener("scroll", onScroll);
    const observer = new MutationObserver(() => {
      if (isAtEnd) node.scrollTop = node.scrollHeight;
    });
    observer.observe(node, { childList: true, subtree: true, characterData: true });
    return () => {
      node.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex (it scrolls, so the keyboard has to reach it) -->
<div class="output" role="log" aria-label="Output" tabindex="0" {@attach follow}>
  {#each entries as entry, index (index)}
    {#if entry.type === "request"}
      <div class="request" data-transport={entry.transport}>
        <div class="line">
          <strong>{formatRequest(entry)}</strong>
          {#if entry.response?.ms !== undefined}
            <span class="time">{entry.response.ms.toFixed(1)} ms</span>
          {/if}
        </div>
        {#if !entry.response}
          <span class="quiet">Waiting for an answer</span>
        {:else if entry.response.failure}
          <span class="failure">{entry.response.failure}</span>
        {:else}
          <pre><b>{entry.response.status}</b> {entry.response.text}</pre>
        {/if}
      </div>
    {:else if entry.type === "listening"}
      <p class="quiet">Listening on localhost:{entry.port}</p>
    {:else if entry.type === "message"}
      <div class="request" data-transport="websocket">
        <strong>Message from the server</strong>
        <pre>{entry.text}</pre>
      </div>
    {:else if entry.type === "error"}
      <pre class="failure">{entry.text}{#if entry.line}{" "}<button type="button" onclick={() => onLine(entry.line)}
            >line {entry.line}</button
          >{/if}</pre>
    {:else}
      <pre class={{ failure: entry.level === "error" }}>{entry.text}</pre>
    {/if}
  {:else}
    <p class="quiet">Run the code to see what it logs, and how it answers requests.</p>
  {/each}
</div>

<style>
  .output {
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
    padding: 1rem 1.25rem 1.5rem;
    overflow-y: auto;
    font: 0.84375rem/1.6 var(--mono);
    font-variant-ligatures: none;
  }

  .output:focus-visible {
    outline-offset: -2px;
  }

  pre,
  p {
    margin: 0;
    font: inherit;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .request {
    padding: 0.5rem 0.875rem;
    border-left: 4px solid var(--transport);
    background: var(--transport-tint);
  }

  .line {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
  }

  strong {
    color: var(--transport);
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .time {
    flex: none;
  }

  .time,
  .quiet {
    color: var(--muted);
  }

  .failure {
    color: var(--failure);
  }

  button {
    padding: 0;
    border: 0;
    background: none;
    text-decoration: underline;
  }
</style>
