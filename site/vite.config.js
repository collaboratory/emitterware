import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    sveltekit({
      adapter: adapter({ fallback: "404.html" }),
      compilerOptions: {
        runes: ({ filename }) => !filename.split(/[/\\]/).includes("node_modules") || undefined,
      },
      // Set BASE_PATH to serve the site from a folder, such as "/emitterware". Paths are absolute,
      // so a page also works on a host that serves it without the slash at the end.
      // Previews of links need whole addresses, so set ORIGIN to where the site is published.
      paths: { base: process.env.BASE_PATH ?? "", origin: process.env.ORIGIN, relative: false },
      prerender: {
        // A link to the REPL holds a program after its "#", which isn't an element's id.
        handleMissingId({ path, id, message }) {
          if (!path.endsWith("/repl/") || !id.startsWith("code=")) throw new Error(message);
        },
      },
    }),
  ],
  worker: { format: "es" },
  // The docs and the packages are outside this folder.
  server: { fs: { allow: [".."] } },
  build: { chunkSizeWarningLimit: 5000 }, // Monaco, which only the REPL loads.
});
