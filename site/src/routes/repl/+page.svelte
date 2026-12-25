<script>
  import { onMount, tick } from "svelte";
  import { afterNavigate, goto } from "$app/navigation";
  import Composer from "#lib/components/Composer.svelte";
  import Output from "#lib/components/Output.svelte";
  import { examples, findExample } from "#lib/repl/examples.js";
  import { parseRequest } from "#lib/repl/requests.js";
  import { Session } from "#lib/repl/session.svelte.js";
  import { decodeProgram, encodeProgram } from "#lib/repl/share.js";

  const [first] = examples;

  let element;
  let editor = null;
  let isEditorReady = $state(false);
  let code = $state(first.code);
  let requests = $state(first.requests);
  let exampleId = $state(first.id);
  let notice = $state("");
  let shareLabel = $state("Copy link");
  let hash = null;

  const session = new Session({
    onError: ({ line, text }) => line && editor?.showError(line, text),
  });

  function open(program, id = "") {
    session.stop();
    session.entries = [];
    ({ code, requests } = program);
    exampleId = id;
    editor?.setCode(code);
  }

  function run() {
    notice = "";
    session.run(code, requests.map(parseRequest));
  }

  /** Keeps the address in step with the code, without adding to the history. */
  async function setHash(next) {
    hash = `#${next}`;
    await goto(hash, { shallow: true, replace: true, reset: false });
  }

  function chooseExample(id) {
    open(findExample(id), id);
    setHash(`example=${id}`);
    run();
  }

  async function openFromAddress({ to, shallow }) {
    if (shallow || to.url.hash === hash) return;
    hash = to.url.hash;
    notice = "";
    const [kind, value] = hash.slice(1).split("=");
    if (kind === "code") {
      try {
        open(await decodeProgram(value));
        notice = "Code from a link doesn't start by itself. Read it, then press Run.";
      } catch {
        notice = "That link is damaged or incomplete, so its code can't be opened.";
      }
      return;
    }
    const example = (kind === "example" && findExample(value)) || first;
    open(example, example.id);
    run();
  }

  async function share() {
    const isUnchanged = findExample(exampleId)?.code === code;
    await setHash(
      isUnchanged ? `example=${exampleId}` : `code=${await encodeProgram({ code, requests: $state.snapshot(requests) })}`
    );
    await tick();
    try {
      await navigator.clipboard.writeText(location.href);
      shareLabel = "Link copied";
    } catch {
      shareLabel = "Copy the address instead";
    }
    setTimeout(() => (shareLabel = "Copy link"), 2500);
  }

  afterNavigate(openFromAddress);

  onMount(() => {
    let isGone = false;
    import("#lib/repl/monaco.js")
      .then(async ({ createEditor }) => {
        const created = await createEditor(element, {
          code,
          onRun: run,
          onChange: (next) => (code = next),
        });
        if (isGone) return created.dispose();
        editor = created;
        editor.setCode(code); // It may have changed while the editor was loading.
        isEditorReady = true;
      })
      .catch(() => (notice = "The editor couldn't load. Reload the page to try again."));
    return () => {
      isGone = true;
      session.stop();
      editor?.dispose();
    };
  });
</script>

<svelte:head>
  <title>REPL · Emitterware</title>
  <meta
    name="description"
    content="Write an Emitterware server in the browser, and send it HTTP requests and WebSocket messages."
  />
</svelte:head>

<main id="main">
  <h1 class="visually-hidden">REPL</h1>
  <div class="toolbar">
    <select
      aria-label="Example"
      bind:value={() => exampleId, chooseExample}
    >
      {#if !exampleId}<option value="">Code from a link</option>{/if}
      {#each examples as { id, title } (id)}<option value={id}>{title}</option>{/each}
    </select>
    <button type="button" class="button small primary" onclick={run} title="Ctrl+Enter or ⌘+Enter">
      Run
    </button>
    <button type="button" class="button small" onclick={() => session.stop()} disabled={!session.isRunning}>
      Stop
    </button>
    <button type="button" class="button small" onclick={share}>{shareLabel}</button>
    <p>This runs the real server code. Only the network is simulated, inside your browser.</p>
  </div>

  {#if notice}<p class="notice" role="status">{notice}</p>{/if}

  <div class="panes">
    <div class="editor" bind:this={element}>
      {#if !isEditorReady}<pre>{code}</pre>{/if}
    </div>
    <div class="results">
      <Output entries={session.entries} onLine={(line) => editor?.goToLine(line)} />
      <Composer
        saved={requests}
        isRunning={session.isRunning}
        onSend={(text) => session.send(parseRequest(text))}
      />
    </div>
  </div>
</main>

<style>
  main {
    display: flex;
    flex-direction: column;
    height: calc(100dvh - var(--header));
    min-height: 34rem;
  }

  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    padding: 0.625rem var(--gutter);
    border-bottom: 1px solid var(--line);
  }

  .toolbar p {
    margin-left: auto;
    color: var(--muted);
    font-size: 0.875rem;
  }

  select {
    height: 2.25rem;
    padding: 0 0.625rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--background);
    font-size: 0.9375rem;
    font-weight: 550;
  }

  button:disabled {
    color: var(--muted);
    cursor: default;
    opacity: 0.6;
  }

  .notice {
    padding: 0.625rem var(--gutter);
    border-bottom: 1px solid var(--line);
    background: var(--surface);
    font-size: 0.9375rem;
  }

  .panes {
    display: grid;
    flex: 1;
    grid-template-columns: minmax(0, 11fr) minmax(0, 9fr);
    min-height: 0;
  }

  .editor {
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }

  .editor pre {
    margin: 0;
    padding: 1rem 1.25rem 1rem 3.75rem;
    font-size: 0.875rem;
    line-height: 23px;
  }

  .results {
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    min-width: 0;
    min-height: 0;
    border-left: 1px solid var(--line);
  }

  @media (max-width: 60rem) {
    main {
      height: auto;
    }

    .toolbar p {
      width: 100%;
      margin: 0.25rem 0 0;
    }

    .panes {
      grid-template-columns: minmax(0, 1fr);
    }

    .editor {
      height: 24rem;
      border-bottom: 1px solid var(--line);
    }

    .results {
      border-left: 0;
    }

    .results > :global(.output) {
      min-height: 14rem;
      max-height: 28rem;
    }
  }
</style>
