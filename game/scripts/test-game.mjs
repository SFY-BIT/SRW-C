// Single data source for tests and offline tools: the official packages, exactly the path the
// browser runs (web/main.js, prepare with the package roster). Sync on purpose so test files keep
// their plain `const data = loadGame();` top level.
import {readFileSync} from "node:fs";
import {prepare} from "../web/combat.js";
import {stagesIn} from "../web/stage-packages.js";
import {checkFighter} from "../web/fighter-packages.js";
import {validateActions} from "../web/fighter-actions.js";

const REPO = new URL("../", import.meta.url);
export const readTestJson = p => JSON.parse(readFileSync(new URL("../" + p, import.meta.url), "utf8"));

function loadOfficialPackagesSync() {
  const official = [];
  for (const directory of readTestJson("assets/packages/catalog.json").packages) {
    const root = "assets/packages/" + directory + "/";
    const manifest = readTestJson(root + "package.json");
    if (manifest.id !== directory) throw Error("官方包目录与 ID 不一致 · " + directory);
    const entries = (manifest.fighters ?? []).map(id => {
      const folder = root + "fighters/" + id + "/";
      const fighter = readTestJson(folder + "fighter.json");
      checkFighter(fighter,id);
      const definition = readTestJson(folder + fighter.combat);
      if(fighter.choreography) definition.choreography=validateActions(readTestJson(folder+fighter.choreography),id);
      if (definition.character_id !== id) throw Error("战斗定义代号不一致 · " + id);
      return {id, folder, definition, assets: fighter.assets ?? {}, icons: fighter.icons ?? {}, altIcons: fighter.altIcons ?? {}};
    });
    const stageEntries = (manifest.stages ?? []).map(id => {
      const folder = root + "stages/" + id + "/";
      return {...readTestJson(folder + "stage.json"), folder};
    });
    official.push({...manifest, fighters: manifest.fighters ?? [], stages: manifest.stages ?? [],
      official: true, enabled: true, entries, stageEntries});
  }
  return official;
}

// Prepared game data: {defaults, stages, roster, ...} — identical to what the browser builds.
export function loadGame() {
  const official = loadOfficialPackagesSync();
  const defaults = readTestJson("assets/game-data.json").defaults;
  return prepare({defaults, stages: stagesIn(official),
    roster: Object.fromEntries(official.flatMap(p => p.entries.map(e => [e.id, e.definition])))});
}
