import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = join(root, "dist");
const client = join(dist, "client");
const server = join(dist, "server");

await rm(dist, { recursive: true, force: true });
await mkdir(client, { recursive: true });
await mkdir(server, { recursive: true });
await mkdir(join(dist, ".openai"), { recursive: true });
await cp(join(root, "index.html"), join(client, "index.html"));
await cp(join(root, "styles.css"), join(client, "styles.css"));
await cp(join(root, "src"), join(client, "src"), { recursive: true });
await cp(join(root, ".openai", "hosting.json"), join(dist, ".openai", "hosting.json"));

const assets = {
  "/": await text("index.html"),
  "/index.html": await text("index.html"),
  "/styles.css": await text("styles.css"),
  "/src/app.js": await text("src/app.js"),
  "/src/core.js": await text("src/core.js"),
};

const serverSource = `const assets = ${JSON.stringify(assets)};

const contentTypes = {
  "/": "text/html; charset=utf-8",
  "/index.html": "text/html; charset=utf-8",
  "/styles.css": "text/css; charset=utf-8",
  "/src/app.js": "text/javascript; charset=utf-8",
  "/src/core.js": "text/javascript; charset=utf-8"
};

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const pathname = url.pathname === "/" ? "/" : url.pathname;
    const body = assets[pathname];

    if (body === undefined) {
      return new Response("Not found", { status: 404 });
    }

    return new Response(body, {
      headers: {
        "content-type": contentTypes[pathname] ?? "text/plain; charset=utf-8",
        "cache-control": "no-store"
      }
    });
  }
};
`;

await writeFile(join(server, "index.js"), serverSource);

console.log("Built Vinext-compatible static site into dist/");

async function text(relativePath) {
  return readFile(join(root, relativePath), "utf8");
}
