const sources = import.meta.glob("../../../../packages/*/src/*.d.ts", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** The packages' own types, at the paths where TypeScript looks for them. */
export const files = Object.entries(sources).map(([path, content]) => {
  const [, name, file] = path.match(/packages\/(\w+)\/src\/(.+)$/);
  return { path: `file:///node_modules/@emitterware/${name}/${file}`, content };
});

// The packages' types refer to a few of Node's, which the editor doesn't have.
files.push({
  path: "file:///node.d.ts",
  content: `
    declare module "node:http" { export type Server = any }
    declare module "node:https" { export type ServerOptions = Record<string, any> }
    declare module "node:net" { export interface AddressInfo { port: number; address: string; family: string } }
    declare var process: { env: Record<string, string | undefined> };
  `,
});
