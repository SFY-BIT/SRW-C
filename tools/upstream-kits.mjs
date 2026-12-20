// Run only against a trusted AuroraCircuit checkout. This imports its simulation.
import {build} from "esbuild";
import {readFile,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";

const [src,mode]=process.argv.slice(2);
if(!src || (mode && mode!=="--write"))throw Error("Usage: node tools/upstream-kits.mjs <AuroraCircuit directory> [--write]");
const source=resolve(src);
const result=await build({
  stdin:{contents:'export {prepare} from "./web/combat.js"; export {loadOfficialPackages} from "./web/fighter-packages.js";',
    resolveDir:source},
  nodePaths:[fileURLToPath(new URL("../node_modules",import.meta.url))],
  bundle:true,platform:"node",format:"esm",write:false
});
const api=await import("data:text/javascript;base64,"+Buffer.from(result.outputFiles[0].contents).toString("base64"));
const read=async path=>JSON.parse(await readFile(resolve(source,path),"utf8"));
const packages=await api.loadOfficialPackages(read);
const raw=Object.fromEntries(packages.flatMap(p=>p.entries.map(e=>[e.id,e.definition])));
const {defaults}=await read("assets/game-data.json");
const {roster}=api.prepare({defaults,roster:raw},{legacyRoster:false});
const base=new URL("../game/assets/packages/official_1220/",import.meta.url);
const manifest=JSON.parse(await readFile(new URL("package.json",base),"utf8"));
const pending=[];
for(const id of manifest.fighters){
  const def=roster[id];
  assert.equal(def?.character_id,id);
  assert.ok(def.moves.main_shot && def.ultimate?.ultimateName,id);
  const file=new URL("fighters/"+id+"/moves.json",base);
  const text=JSON.stringify(def,null,2);
  if(mode!=="--write")assert.ok(JSON.stringify(JSON.parse(await readFile(file,"utf8")))===JSON.stringify(JSON.parse(text)),id+" differs");
  pending.push([file,text]);
  console.log(id,def.cost,def.hp_max,def.ultimate.ultimateName);
}
if(mode==="--write")for(const [file,text] of pending)await writeFile(file,text+"\n");
