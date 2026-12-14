import { readdir, readFile, writeFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
async function files(path) {
  const entries = await readdir(new URL(path, root), { recursive: true, withFileTypes: true });
  return entries.filter((entry) => entry.isFile()).map((entry) =>
    new URL(`${entry.parentPath}/${entry.name}`, root).pathname.slice(root.pathname.length),
  ).sort();
}

const api = [];
for (const file of (await files("apps/api/src")).filter((name) => name.endsWith(".ts"))) {
  const code = await read(file);
  const prefixes = new Map(Array.from(code.matchAll(/^const (\w+) = "(\/[^"]*)";/gm), ([, id, value]) => [id, value]));
  const routes = /\b(\w+)\.(get|post|patch|put|delete|all|use)(?:<[^>\n]+>)?\(\s*(?:(\w+)(?:\s*\+\s*"([^"]+)")?(?=,)|"(\/[^"\n]*)")/g;
  for (const [, router, method, relative, suffix, direct] of code.matchAll(routes)) {
    const prefix = relative && prefixes.get(relative);
    if (!direct && !prefix) continue;
    const path = direct || prefix + (suffix ?? "");
    api.push({ file, router, method: method.toUpperCase(), path });
  }
}
const schema = await read("packages/database/prisma/schema.prisma");
const web = (await files("apps/web/app")).filter((name) => name.endsWith("/page.tsx") && !name.startsWith("apps/web/app/ayuda/"));
const workspace = await read("apps/web/app/page.tsx");
const modules = Array.from(workspace.matchAll(/\{ id: "([^"]+)", title: "([^"]+)", group: "([^"]+)"/g), ([, id, title, group]) => ({ id, title, group }));
const inventory = {
  modules, web, api,
  mobile: (await files("apps/mobile/app")).filter((name) => name.endsWith(".tsx")),
  components: (await files("apps/web/components")).filter((name) => name.endsWith(".tsx")),
  models: Array.from(schema.matchAll(/^model (\w+)/gm), ([, name]) => name),
  enums: Array.from(schema.matchAll(/^enum (\w+)/gm), ([, name]) => name),
  migrations: (await files("packages/database/prisma/migrations")).filter((name) => name.endsWith("/migration.sql")),
};
await writeFile(new URL("docs/ayuda/inventario.json", root), JSON.stringify(inventory, null, 2) + "\n");
console.log(Object.fromEntries(Object.entries(inventory).map(([key, value]) => [key, value.length])));
