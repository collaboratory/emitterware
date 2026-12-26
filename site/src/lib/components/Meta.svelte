<script>
  import { asset } from "$app/paths";
  import { page } from "$app/state";
  import card from "#lib/social-card.js";

  /** What search results, and previews of links to this page, say about it. */
  let { title, description } = $props();

  // Without the "#", which in the REPL can hold a whole program.
  const url = $derived(page.url.origin + page.url.pathname);
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={url} />
  <meta property="og:site_name" content="Emitterware" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content={url} />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:image" content={page.url.origin + asset(card.file)} />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:width" content={card.width} />
  <meta property="og:image:height" content={card.height} />
  <meta property="og:image:alt" content={card.alt} />
  <!-- X reads the tags above too, but shows a small square image without this one. -->
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>
