<script>
  import { resolve } from "$app/paths";

  let { data } = $props();
  let status = $state("");

  /** Handles the Copy buttons, which are part of the rendered Markdown. */
  function copyButtons(node) {
    const copy = async ({ target }) => {
      const button = target.closest("[data-copy]");
      if (!button) return;
      const code = button.closest(".code").querySelector("pre").textContent;
      try {
        await navigator.clipboard.writeText(code);
        button.textContent = status = "Copied";
      } catch {
        button.textContent = status = "Couldn't copy";
      }
      setTimeout(() => {
        button.textContent = "Copy";
        status = "";
      }, 2000);
    };
    node.addEventListener("click", copy);
    return () => node.removeEventListener("click", copy);
  }
</script>

<svelte:head>
  <title>{data.title} · Emitterware</title>
  <meta name="description" content={data.description} />
</svelte:head>

<div class="page">
  <main id="main">
    <h1>{data.title}</h1>
    <div class="prose" {@attach copyButtons}>{@html data.html}</div>
    <p class="visually-hidden" role="status">{status}</p>
    <footer>
      <nav aria-label="Next and previous">
        {#if data.previous}
          <a href={resolve("/docs/[slug]", { slug: data.previous.slug })}>
            <span>Previous</span>{data.previous.title}
          </a>
        {/if}
        {#if data.next}
          <a class="next" href={resolve("/docs/[slug]", { slug: data.next.slug })}>
            <span>Next</span>{data.next.title}
          </a>
        {/if}
      </nav>
      <a class="source" href={data.sourceURL}>See this page's source on GitHub</a>
    </footer>
  </main>
  {#if data.headings.length > 1}
    <aside>
      <nav aria-label="On this page">
        <h2>On this page</h2>
        <ul>
          {#each data.headings as { id, depth, html } (id)}
            <li class={{ nested: depth > 2 }}><a href="#{id}">{@html html}</a></li>
          {/each}
        </ul>
      </nav>
    </aside>
  {/if}
</div>

<style>
  .page {
    display: grid;
    grid-template-columns: minmax(0, 46rem) 12rem;
    justify-content: space-between;
    gap: 3rem;
  }

  main {
    padding: 2.5rem 0 5rem;
  }

  h1 {
    margin-bottom: 1.25rem;
    font-size: clamp(2rem, 5vw, 2.625rem);
  }

  aside nav {
    position: sticky;
    top: var(--header);
    max-height: calc(100dvh - var(--header));
    padding: 2.875rem 0;
    overflow-y: auto;
    font-size: 0.875rem;
    line-height: 1.4;
  }

  aside h2 {
    margin-bottom: 0.5rem;
    font-size: 0.875rem;
    letter-spacing: 0;
  }

  aside ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  aside a {
    display: block;
    padding: 0.25rem 0;
    color: var(--muted);
    text-decoration: none;
  }

  aside a:hover {
    color: var(--ink);
  }

  .nested {
    padding-left: 0.875rem;
  }

  footer {
    margin-top: 4rem;
    padding-top: 1.5rem;
    border-top: 1px solid var(--line);
  }

  footer nav {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 1.25rem;
  }

  footer nav a {
    font-weight: 600;
    text-decoration: none;
  }

  footer nav a:hover {
    text-decoration: underline;
  }

  footer span {
    display: block;
    color: var(--muted);
    font-size: 0.875rem;
    font-weight: 400;
  }

  .next {
    margin-left: auto;
    text-align: right;
  }

  .source {
    display: inline-block;
    margin-top: 2rem;
    color: var(--muted);
    font-size: 0.9375rem;
  }

  @media (max-width: 72rem) {
    .page {
      grid-template-columns: minmax(0, 46rem);
    }

    aside {
      display: none;
    }
  }

  /* The rendered Markdown, which Svelte can't add its class names to. */
  .prose :global {
    & > * + * {
      margin-top: 1.125rem;
    }

    h2 {
      margin-top: 2.75rem;
      font-size: 1.5rem;
    }

    h3 {
      margin-top: 2rem;
      font-size: 1.1875rem;
    }

    h2 code,
    h3 code {
      font-size: 0.9em;
    }

    .anchor {
      text-decoration: none;
    }

    .anchor:hover {
      text-decoration: underline;
      text-decoration-thickness: 2px;
      text-decoration-color: var(--line);
    }

    ul,
    ol {
      padding-left: 1.25rem;
    }

    li + li {
      margin-top: 0.375rem;
    }

    li::marker {
      color: var(--muted);
    }

    :not(pre) > code {
      padding: 0.125em 0.3em;
      border-radius: 4px;
      background: var(--surface);
      overflow-wrap: break-word;
    }

    .scroll {
      overflow-x: auto;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.9375rem;
      line-height: 1.5;
    }

    th,
    td {
      padding: 0.5625rem 1.25rem 0.5625rem 0;
      border-bottom: 1px solid var(--line);
      text-align: left;
      vertical-align: top;
    }

    th {
      font-weight: 600;
    }

    td:first-child {
      min-width: 8rem;
    }

    .code {
      position: relative;
      border-radius: var(--radius);
      background: var(--surface);
    }

    .code pre {
      margin: 0;
      padding: 1rem 1.125rem;
      overflow-x: auto;
      border-radius: inherit;
      font-size: 0.84375rem;
      line-height: 1.65;
      tab-size: 2;
    }

    .code pre code {
      font-size: inherit;
    }

    .code-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.25rem;
      padding: 0 0.5rem 0.5rem;
      font-size: 0.875rem;
    }

    .code-actions a,
    .code-actions button {
      padding: 0.375rem 0.625rem;
      border: 0;
      border-radius: 5px;
      background: none;
      color: var(--muted);
      line-height: 1.25rem;
      text-decoration: none;
    }

    .code-actions a {
      color: var(--ink);
      font-weight: 600;
    }

    .code-actions a:hover,
    .code-actions button:hover {
      background: color-mix(in srgb, var(--ink) 8%, transparent);
      color: var(--ink);
    }

    .code + .output {
      margin-top: 0.5rem;
    }

    .output {
      padding: 0.75rem 1.125rem;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      font: 0.84375rem/1.65 var(--mono);
      font-variant-ligatures: none;
      overflow-wrap: anywhere;
    }

    .output-log {
      color: var(--muted);
    }

    .output-request {
      display: flex;
      flex-wrap: wrap;
      column-gap: 1.5rem;
    }

    .output-request span:first-child {
      color: var(--transport);
      font-weight: 600;
    }
  }
</style>
