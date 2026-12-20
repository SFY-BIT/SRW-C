// Apply the Dingirsu presentation port to an already merged tree.
// Usage: node tools/apply-dingirsu-presentation.mjs <merged-tree>
import { dingirsuPresentation } from "./dingirsu-presentation.mjs";
import fs from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const [target] = process.argv.slice(2);
if (!target) throw Error("node tools/apply-dingirsu-presentation.mjs <merged-tree>");
const root = resolve(target);
const game = fileURLToPath(new URL("../game/", import.meta.url));
const read = p => fs.readFileSync(resolve(root, p), "utf8").replaceAll("\r", "");
const web = f => fs.readFileSync(resolve(game, "web", f + ".js"), "utf8").replaceAll("\r", "");
for (const [name, data] of dingirsuPresentation({ read, web })) {
  const p = resolve(root, name);
  fs.mkdirSync(dirname(p), { recursive: true });
  fs.writeFileSync(p, data.trimEnd() + "\n");
  console.log("patched", name);
}
