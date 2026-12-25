<script>
  import { afterNavigate } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { groups, pages } from "#lib/docs/pages.js";

  let { children } = $props();
  let isOpen = $state(false);
  const current = $derived(pages.find(({ slug }) => slug === page.params.slug));
  afterNavigate(() => (isOpen = false));
</script>

<div class="docs">
  <nav aria-label="Docs">
    <button type="button" aria-expanded={isOpen} onclick={() => (isOpen = !isOpen)}>
      {current?.title ?? "Contents"}
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.75" />
      </svg>
    </button>
    <div class={["groups", { open: isOpen }]}>
      {#each groups as { title, pages } (title)}
        <section>
          <h2>{title}</h2>
          <ul>
            {#each pages as { slug, title } (slug)}
              <li>
                <a
                  href={resolve("/docs/[slug]", { slug })}
                  aria-current={slug === page.params.slug ? "page" : undefined}>{title}</a
                >
              </li>
            {/each}
          </ul>
        </section>
      {/each}
    </div>
  </nav>
  {@render children()}
</div>

<style>
  .docs {
    display: grid;
    grid-template-columns: 13.5rem minmax(0, 1fr);
    gap: clamp(2rem, 4vw, 4rem);
    max-width: var(--page);
    margin: 0 auto;
    padding: 0 var(--gutter);
  }

  nav button {
    display: none;
  }

  .groups {
    position: sticky;
    top: var(--header);
    display: grid;
    align-content: start;
    gap: 1.75rem;
    max-height: calc(100dvh - var(--header));
    padding: 2.5rem 0;
    overflow-y: auto;
  }

  h2 {
    margin-bottom: 0.375rem;
    font-size: 0.9375rem;
    letter-spacing: 0;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  a {
    display: block;
    padding: 0.3125rem 0;
    color: var(--muted);
    font-size: 0.9375rem;
    line-height: 1.4;
    text-decoration: none;
  }

  a:hover {
    color: var(--ink);
  }

  a[aria-current] {
    color: var(--ink);
    font-weight: 600;
  }

  @media (max-width: 52rem) {
    .docs {
      display: block;
    }

    nav {
      position: sticky;
      top: var(--header);
      z-index: 5;
      margin: 0 calc(-1 * var(--gutter));
      border-bottom: 1px solid var(--line);
      background: var(--background);
    }

    nav button {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      min-height: 2.875rem;
      padding: 0 var(--gutter);
      border: 0;
      background: none;
      font-weight: 550;
    }

    button[aria-expanded="true"] svg {
      transform: rotate(180deg);
    }

    .groups {
      position: static;
      display: none;
      max-height: calc(100dvh - var(--header) - 3rem);
      padding: 0.5rem var(--gutter) 1.5rem;
    }

    .groups.open {
      display: grid;
    }

    a {
      padding: 0.5rem 0;
    }
  }
</style>
