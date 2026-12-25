// Records what bloodgql really prints, for the examples on the home page. Run it after the output changes:
//   blood build cli -o build/bloodgql && node website/samples.mjs
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const tool = join(root, "build/bloodgql");
const guide = readFileSync(join(root, "docs/guide.md"), "utf8");
const schema = guide.match(/```graphql\n(type Query[\s\S]*?)```/)[1];
export const FIELDS = ["name", "capital", "code", "languages"];

const dir = mkdtempSync(join(tmpdir(), "bloodgql-"));
mkdirSync(join(dir, "queries"));
writeFileSync(join(dir, "schema.graphql"), schema);
writeFileSync(join(dir, "package.blood"), 'Package {\n    name: "app"\n}\n');
const put = (query) => writeFileSync(join(dir, "queries/country.graphql"), query);
const body = (fields) => fields.map((f) => "    " + (f === "languages" ? "languages { name }" : f)).join("\n");
const query = (fields) => `query Country($code: ID!) {\n  country(code: $code) {\n${body(fields)}\n  }\n}\n`;

try {
  const structs = {};
  for (let bits = 1; bits < 1 << FIELDS.length; bits++) {
    const picked = FIELDS.filter((_, i) => bits & (1 << i));
    put(query(picked));
    execFileSync(tool, ["generate"], { cwd: dir });
    const code = readFileSync(join(dir, "gen/country.graphql.blood"), "utf8");
    // Every struct after `Data`, which are the ones that the selection makes.
    structs[bits] = [...code.matchAll(/^pub struct (\w+) \{[\s\S]*?^\}/gm)].filter((m) => !["Variables", "Data"].includes(m[1])).map((m) => m[0]).join("\n\n");
  }
  const right = query(["name", "capital"]);
  const mistakes = [
    ["field", right.replace("capital", "captial"), "captial"],
    ["argument", right.replace("(code: $code)", "(cod: $code)"), "cod"],
    ["type", right.replace("$code: ID!", "$code: Int!"), "Int!"],
  ].map(([tab, text, wrong]) => {
    put(text);
    const run = spawnSync(tool, ["generate"], { cwd: dir, encoding: "utf8" });
    if (run.status !== 1) throw new Error(tab + " should fail");
    return { tab, query: text, wrong, output: (run.stdout + run.stderr).trim() };
  });
  writeFileSync(join(root, "website/samples.json"), JSON.stringify({ fields: FIELDS, structs, mistakes }, null, 1) + "\n");
} finally { rmSync(dir, { recursive: true, force: true }); }
