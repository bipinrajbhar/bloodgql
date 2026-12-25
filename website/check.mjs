// Checks every link and id in website/dist. Run it after build.mjs.
import { existsSync, readdirSync, readFileSync } from "node:fs";
const dist = new URL("dist/", import.meta.url).pathname;
const pages = Object.fromEntries(readdirSync(dist).filter((f) => f.endsWith(".html")).map((f) => [f, readFileSync(dist + f, "utf8")]));
const ids = (f) => [...pages[f].matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
const bad = [], root = new URL("..", import.meta.url).pathname;
for (const [file, html] of Object.entries(pages)) {
  const own = ids(file);
  if (new Set(own).size !== own.length) bad.push(`${file}: an id is there twice`);
  for (const [, url] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const ours = url.match(/^https:\/\/github\.com\/bipinrajbhar\/bloodgql\/blob\/main\/([^#]+)/);
    if (ours) { if (!existsSync(root + ours[1])) bad.push(`${file}: ${url}`); continue; }
    if (/^https:/.test(url)) continue;
    const [path, hash] = url.split("#"), to = path === "" ? file : path === "./" ? "index.html" : path;
    if (!existsSync(dist + to) || (hash && !ids(to).includes(hash))) bad.push(`${file}: ${url}`);
  }
}
console.log(bad.length ? bad.join("\n") : `ok: ${Object.keys(pages).length} pages, every link works`);
process.exitCode = bad.length ? 1 : 0;
