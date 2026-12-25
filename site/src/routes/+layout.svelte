<script>
  import "@fontsource-variable/schibsted-grotesk";
  import "@fontsource-variable/jetbrains-mono";
  import "../app.css";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import Logo from "#lib/components/Logo.svelte";
  import { REPOSITORY } from "#lib/docs/repository.js";

  let { children } = $props();
  const isIn = (route) => page.route.id?.startsWith(route);
</script>

<a class="skip" href="#main">Skip to content</a>

<header class={{ wide: isIn("/repl") }}>
  <a class="home" href={resolve("/")}><Logo /> Emitterware</a>
  <nav aria-label="Main">
    <a
      href={resolve("/docs/[slug]", { slug: "get-started" })}
      aria-current={isIn("/docs") ? "true" : undefined}>Docs</a
    >
    <a href={resolve("/repl")} aria-current={isIn("/repl") ? "page" : undefined}>REPL</a>
    <a href={REPOSITORY}>GitHub</a>
  </nav>
</header>

{@render children()}

<style>
  header {
    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: var(--header);
    padding: 0 max(var(--gutter), (100% - var(--page)) / 2 + var(--gutter));
    border-bottom: 1px solid var(--line);
    background: var(--background);
  }

  .wide {
    padding: 0 var(--gutter);
  }

  .home {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    font-weight: 700;
    letter-spacing: -0.01em;
    text-decoration: none;
  }

  nav {
    display: flex;
    gap: clamp(0.25rem, 2vw, 0.75rem);
    margin-right: -0.625rem;
  }

  nav a {
    padding: 0.5rem 0.625rem;
    border-radius: 6px;
    color: var(--muted);
    font-weight: 500;
    text-decoration: none;
  }

  nav a:hover,
  nav a[aria-current] {
    color: var(--ink);
  }

  nav a[aria-current] {
    box-shadow: inset 0 -2px 0 var(--ink);
    border-radius: 0;
  }

  .skip {
    position: absolute;
    left: var(--gutter);
    top: 0;
    z-index: 11;
    padding: 0.5rem 0.75rem;
    background: var(--ink);
    color: var(--background);
    transform: translateY(-110%);
  }

  .skip:focus {
    transform: none;
  }

  @media (max-width: 26rem) {
    .home {
      font-size: 1rem;
    }

    nav a {
      padding-inline: 0.4375rem;
      font-size: 0.9375rem;
    }

    nav {
      gap: 0;
      margin-right: -0.4375rem;
    }
  }
</style>
