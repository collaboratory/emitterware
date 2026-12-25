<script>
  import { page } from "$app/state";
  import { docs } from "#lib/links.js";
</script>

<svelte:head><title>{page.status} · Emitterware</title></svelte:head>

<main id="main">
  <h1>{page.status === 404 ? "There is no page here" : "Something went wrong"}</h1>
  <p>
    {page.status === 404
      ? "The address may be mistyped, or the page may have moved."
      : page.error?.message}
  </p>
  <a class="button primary" href={docs("get-started")}>Go to the docs</a>
</main>

<style>
  main {
    display: grid;
    justify-items: start;
    gap: 1rem;
    padding: 5rem var(--gutter);
  }

  h1 {
    font-size: 2.25rem;
  }

  .button {
    margin-top: 0.75rem;
  }
</style>
