<script>
  import { formatRequest, parseRequest } from "#lib/repl/requests.js";

  let { saved, isRunning, onSend } = $props();
  let request = $state({ transport: "http", method: "GET", path: "/books", body: "" });

  const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

  // Starts from the first request of whichever example is open.
  $effect(() => {
    if (saved.length) request = parseRequest(saved[0]);
  });

  // `fetch` refuses a GET request that has a body.
  const hasBody = $derived(request.transport === "websocket" || request.method !== "GET");

  function submit(event) {
    event.preventDefault();
    onSend(formatRequest({ ...request, body: hasBody ? request.body.trim() : "" }));
  }

  function sendSaved(text) {
    request = parseRequest(text);
    onSend(text);
  }
</script>

<form onsubmit={submit} aria-label="Send a request">
  {#if saved.length}
    <div class="saved">
      {#each saved as text (text)}
        <button
          type="button"
          data-transport={parseRequest(text).transport}
          disabled={!isRunning}
          title="Send {text}"
          onclick={() => sendSaved(text)}>{text}</button
        >
      {/each}
    </div>
  {/if}

  <div class="fields" data-transport={request.transport}>
    <select class="transport" aria-label="Transport" bind:value={request.transport}>
      <option value="http">HTTP</option>
      <option value="websocket">WebSocket</option>
    </select>
    {#if request.transport === "http"}
      <select aria-label="Method" bind:value={request.method}>
        {#each METHODS as method (method)}<option>{method}</option>{/each}
      </select>
    {/if}
    <input
      class="path"
      aria-label="Path"
      bind:value={request.path}
      required
      pattern={request.transport === "http" ? "/\\S*" : "\\S+"}
      title={request.transport === "http" ? "Start with a slash, and leave out spaces" : "Leave out spaces"}
      autocapitalize="off"
      autocomplete="off"
      spellcheck="false"
    />
    <input
      class="body"
      aria-label="Body, as JSON"
      placeholder="Body, as JSON"
      bind:value={request.body}
      disabled={!hasBody}
      autocapitalize="off"
      autocomplete="off"
      spellcheck="false"
    />
    <button class="button small" disabled={!isRunning}>Send</button>
  </div>
</form>

<style>
  form {
    display: grid;
    gap: 0.75rem;
    padding: 0.875rem 1.25rem 1.125rem;
    border-top: 1px solid var(--line);
  }

  .saved {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
  }

  .saved button {
    max-width: 100%;
    padding: 0.3125rem 0.625rem;
    border: 1px solid var(--transport);
    border-radius: 5px;
    background: none;
    color: var(--transport);
    font: 0.8125rem/1.4 var(--mono);
    font-variant-ligatures: none;
    text-overflow: ellipsis;
    white-space: nowrap;
    overflow: hidden;
  }

  .saved button:hover:enabled {
    background: var(--transport-tint);
  }

  .fields {
    display: grid;
    grid-template-columns: auto auto minmax(0, 1fr) auto;
    gap: 0.5rem;
  }

  select,
  input {
    min-width: 0;
    height: 2.25rem;
    padding: 0 0.625rem;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--background);
    font-size: 0.9375rem;
  }

  input {
    font: 0.84375rem var(--mono);
    font-variant-ligatures: none;
  }

  input::placeholder {
    color: var(--muted);
    opacity: 1;
  }

  input:disabled {
    background: var(--surface);
  }

  .transport {
    border-color: var(--transport);
    color: var(--transport);
    font-weight: 600;
  }

  .path {
    grid-column: 3 / -1;
  }

  [data-transport="websocket"] .path {
    grid-column: 2 / -1;
  }

  .body {
    grid-column: 1 / 4;
  }

  button:disabled {
    color: var(--muted);
    cursor: default;
    opacity: 0.6;
  }

  .button.small {
    min-height: 2.25rem;
  }

  /* Below 16px, iOS zooms the page when a field gets the focus. */
  @media (max-width: 40rem) {
    select,
    input {
      height: 2.75rem;
      padding: 0 0.5rem;
      font-size: 1rem;
    }

    .button.small {
      min-height: 2.75rem;
    }

    .fields .path {
      grid-column: 1 / -1;
      grid-row: 2;
    }

    .saved button {
      padding-block: 0.5rem;
    }
  }
</style>
