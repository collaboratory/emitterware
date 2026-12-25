import { compareContexts } from "#lib/demo/contexts.js";
import source from "#lib/demo/app.js?raw";
import { highlight } from "#lib/docs/highlight.js";
import { mutants } from "../../../scripts/mutants.js";

const models = import.meta.glob("../../../packages/*/verify/*.tla.ts");

const setup = `const http = new HTTPServer({ app });
new WebsocketServer({ app, server: http.server });
await http.listen(3000);`;

const install = `git clone https://github.com/collaboratory/emitterware
cd emitterware
pnpm install
node example/server.js`;

export async function load() {
  return {
    handler: highlight(source.slice(source.indexOf("app.on")).trim(), "javascript"),
    setup: highlight(setup, "javascript"),
    install: highlight(install, "shellscript"),
    context: await compareContexts(),
    models: Object.keys(models).length,
    defects: mutants.length,
    shipped: mutants.filter(({ defect }) => defect.startsWith("shipped")).length,
  };
}
