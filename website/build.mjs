// Builds the website into website/dist. It needs only Node: node website/build.mjs
// The documentation and the quick start come from the Markdown files, so there is one place to change them.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { esc, highlight, inline, markdown } from "./markdown.mjs";

const here = new URL(".", import.meta.url).pathname, root = here + "../", dist = here + "dist/";
const read = (p) => readFileSync(root + p, "utf8");
const repo = "https://github.com/bipinrajbhar/bloodgql";
const readme = read("README.md"), samples = JSON.parse(read("website/samples.json"));

const block = (lang, start) => {
  const found = [...readme.matchAll(/```(\w*)\n([\s\S]*?)```/g)].filter((m) => m[1] === lang && m[2].startsWith(start));
  if (found.length !== 1) throw new Error(`README.md needs exactly one ${lang} example that starts with "${start}"`);
  return found[0][2].trimEnd();
};
const code = (text, lang) => `<div class="code"><pre tabindex="0"><code>${highlight(text, lang)}</code></pre><button type="button" class="copy">Copy</button></div>`;

// A drop between braces: Blood, and a selection of fields.
const mark = `<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><path fill="currentColor" d="M50 24C50 24 34 46 34 58A16 16 0 0 0 66 58C66 46 50 24 50 24Z"/><path stroke="currentColor" stroke-width="10" d="M30 9C14 9 21 28 21 36C21 45 17 49 7 50C17 51 21 55 21 64C21 72 14 91 30 91M70 9C86 9 79 28 79 36C79 45 83 49 93 50C83 51 79 55 79 64C79 72 86 91 70 91"/></svg>`;

const nav = [["guide.html", "Guide"], ["reference.html", "Reference"], ["changelog.html", "Changelog"], [repo, "GitHub"]];
function page({ file, title, description, hero = "", body }) {
  writeFileSync(dist + file, `<!doctype html>
<html lang="en" class="js-off">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta name="theme-color" content="#16030a">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="preload" href="fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="style.css">
</head>
<body>
<div class="band${hero ? " alive" : ""}">${hero ? '<canvas class="vein" aria-hidden="true"></canvas>' : ""}
<header class="wrap top"><a class="logo" href="./" aria-label="bloodgql, home">${mark}<span>bloodgql</span></a>
${nav.map(([u, t]) => `<a href="${u}"${u === file ? ' aria-current="page"' : ""}>${t}</a>`).join("\n")}
<button type="button" id="sound" aria-pressed="true" aria-label="Sound"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path fill="currentColor" d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path class="on" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/><path class="off" d="M16 9.5l5 5M21 9.5l-5 5"/></svg></button>
</header>
${hero}
</div>
${body}
<footer><div class="wrap"><span>A community project. It isn't made by or affiliated with Blood or Anomaly.</span><nav aria-label="More"><a href="${repo}/blob/main/LICENSE">MIT licence</a><a href="https://blood-lang.org">Blood</a></nav></div></footer>
<script type="module" src="app.js"></script>
</body>
</html>
`);
}

// The fields that the API's Country type has, on 25 December 2026.
const API_FIELDS = ["awsRegion", "continent", "currencies", "currency", "emoji", "emojiU", "native", "phone", "phones", "states", "subdivisions", "languages", "capital", "code", "name"];
// The order form starts with the first two fields. app.js shows the others.
const shown = Object.fromEntries(Object.entries(samples.structs).map(([k, v]) => [k, highlight(v, "blood")]));
const form = `<div class="form">
<div class="order"><header><h2 id="order">Your query</h2><code>country.graphql</code></header>
<div class="tests" id="picker" role="group" aria-labelledby="order">${samples.fields.map((f, i) => `<button type="button" class="field" data-name="${f}" aria-pressed="${i < 2}">${f}</button>`).join("")}</div>
<p class="note" id="say" aria-live="polite">Tick a field to draw it into your type.</p></div>
<div class="tear"></div>
<div class="result"><header><h2>Your Blood type</h2><code>country.graphql.blood</code></header>
<pre tabindex="0"><code id="struct">${shown[3].split("\n").map((l) => `<span>${l}\n</span>`).join("")}</code></pre></div>
<script type="application/json" id="names">${JSON.stringify(API_FIELDS)}</script>
<script type="application/json" id="structs">${JSON.stringify(shown).replace(/</g, "\\u003c")}</script>
</div>`;

const says = (text) => `<pre><code>${esc(text).replace(/^error:/gm, "<b>error:</b>")}</code></pre>`;
const titles = { field: "A misspelt field", argument: "A misspelt argument", type: "The wrong type" };
const mistakes = samples.mistakes.map((m) => {
  const at = new RegExp(m.wrong.replace(/[$!]/g, "\\$&") + "(?!\\w)");
  const line = m.query.split("\n").find((l) => at.test(l)).trim().replace(/ \{$/, "");
  const text = line.replace(at, () => "\u0001" + m.wrong + "\u0002");
  return `<div class="row"><div><h3>${titles[m.tab]}</h3><pre><code>${esc(text).replace("\u0001", "<mark>").replace("\u0002", "</mark>")}</code></pre><button type="button" class="again">Run it again</button></div>${says(m.output.replace(/\n\nNo files were changed\.$/, ""))}</div>`;
}).join("");

const messages = Object.fromEntries(read("website/describe.txt").trim().split("\n").map((l) => [l.split(" | ")[0], l.split(" | ").slice(1).join(" | ")]));
const kinds = [
  ["ok", "It works", ".Ok(data)", "You get your type, with the fields you asked for."],
  ["network", "Network", ".Err(.Network { detail })", "No whole answer came back: no connection, a timeout, or an answer that broke off."],
  ["status", "Status", ".Err(.Status { status, body })", "The server refused, for example because it doesn't accept your token."],
  ["json", "Invalid JSON", ".Err(.InvalidJson { detail })", "The answer isn't JSON, or it doesn't fit the schema."],
  ["graphql", "GraphQL", ".Err(.Graphql { errors, data, .. })", "The server reported errors. If it also sent some of the data, you still get it."],
];
const vitals = `<div class="monitor"><div class="tabs" role="tablist" aria-label="Answers" id="kinds">${kinds.map(([k, n], i) => `<button type="button" role="tab" id="k${i}" data-kind="${k}" aria-controls="v${i}" aria-selected="${!i}">${n}</button>`).join("")}</div>
<canvas id="screen" aria-hidden="true"></canvas>
${kinds.map(([k, , arm, why], i) => `<div class="vital" role="tabpanel" id="v${i}" aria-labelledby="k${i}"><div><pre><code>${highlight(arm, "blood")}</code></pre><p>${why}</p></div>${k === "ok" ? "" : `<div><span class="said">What <code>describe()</code> says</span><pre><code>${esc(messages[k])}</code></pre></div>`}</div>`).join("\n")}</div>`;

const app = [["package.blood", block("blood", "Package"), "blood"], ["schema.graphql", block("graphql", "type Query"), "graphql"], ["queries/country.graphql", block("graphql", "query Country"), "graphql"], ["main.blood", block("blood", "namespace app"), "blood"]];
const files4 = `<div class="tabs" role="tablist" aria-label="Files" id="files">${app.map(([n], i) => `<button type="button" role="tab" id="t${i}" aria-controls="f${i}" aria-selected="${!i}">${n}</button>`).join("")}</div>
${app.map(([n, c, l], i) => `<div role="tabpanel" id="f${i}" aria-labelledby="t${i}"><span class="file">${n}</span>${code(c, l)}</div>`).join("\n")}`;

const limits = read("docs/reference.md").split("## What isn't supported yet")[1].match(/^- .*(?:\n {2}.*)*/gm).map((l) => l.slice(2).replace(/\n\s*/g, " "));

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
for (const f of ["fonts", "style.css", "app.js", "sound.js", "stream.js", "vein.js", "flight.js", "monitor.js"]) cpSync(here + f, dist + f, { recursive: true });
writeFileSync(dist + "favicon.svg", mark.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg" color="#a8142e"'));
writeFileSync(dist + ".nojekyll", "");

page({
  file: "index.html", title: "bloodgql: a typed GraphQL client generator for Blood",
  description: "Write GraphQL queries. Get checked Blood types and one function for each query.",
  hero: `<main class="wrap hero"><div><h1>Draw only what you need.</h1>
<p>bloodgql turns your GraphQL queries into typed code for the Blood language. Each type has the fields you asked for, and nothing else.</p>
<div class="go"><a class="main" href="#start">Start in three steps</a><a href="guide.html">Read the guide</a></div></div>
${form}</main>`,
  body: `<div class="warn"><p class="wrap"><b>Not for production.</b> Blood is pre-alpha, and its cryptography and TLS are unaudited.</p></div>
<div class="wrap">
<section id="mistakes"><h2>Mistakes come back before your app runs</h2><p>Every query is checked against the API's schema. If something is wrong, you see where, and your files stay as they were.</p><div class="report">${mistakes}</div></section>
<section id="errors"><h2>When a request dies, you know the cause</h2><p>There are four kinds of error, so your app can answer each in its own way. <a href="guide.html#handle-errors">Handle errors</a></p>${vitals}</section>
<section id="start"><h2>Start in three steps</h2><p>This makes a small app that asks a public API about a country. It needs no token.</p>
<ol class="steps">
<li><div><h3>Build the tool</h3><p>You need <a href="https://blood-lang.org">Blood</a> 0.0.23 and Git. Then put <code>build/bloodgql</code> on your <code>PATH</code>.</p>${code(block("sh", "git clone"), "sh")}</div></li>
<li><div><h3>Add four files to a new folder</h3>${files4}</div></li>
<li><div><h3>Generate the code and run the app</h3>${code(block("sh", "bloodgql generate"), "sh")}<p>It prints <code>India: New Delhi</code>.</p></div></li>
</ol></section>
<section id="limits"><h2>What it can't do yet</h2><p>bloodgql never writes code that it isn't sure of. These give a clear error instead. <a href="reference.html#what-isnt-supported-yet">See the whole list</a></p><ul class="limits">${limits.slice(0, 4).map((l) => `<li>${inline(l, (u) => u)}</li>`).join("")}</ul></section>
</div>`,
});

const files = { "docs/guide.md": "guide.html", "docs/reference.md": "reference.html", "CHANGELOG.md": "changelog.html" };
for (const [source, file] of Object.entries(files)) {
  const at = new URL("https://x/" + source);
  const { html, heads } = markdown(read(source).replace(/^(# .*\n[\s\S]*?)\n(- \[[^\]]+\]\(#[^)]+\)\n)+/, "$1\n"), (u) => {
    if (/^(https?:|#)/.test(u)) return u;
    const to = new URL(u, at), p = to.pathname.slice(1);
    if (p === "README.md") return "./#start";
    return files[p] ? files[p] + to.hash : `${repo}/blob/main/${p}${to.hash}`;
  });
  const title = html.match(/<h1>(.*?)<\/h1>/)[1];
  page({ file, title: `${title} · bloodgql`, description: `${title} for bloodgql, a typed GraphQL client generator for Blood.`,
    body: `<div class="wrap doc"><aside><nav aria-label="On this page">${heads.filter((h) => h.n === 2).map((h) => `<a href="#${h.id}">${esc(h.text)}</a>`).join("")}</nav></aside><main>${html}</main></div>` });
}
console.log("built website/dist");
