import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
const base = "http://127.0.0.1:4186/";
const {officialCatalog} = JSON.parse(await readFile("game/dist/official-rules.json","utf8"));
async function ready() {
  const response = await fetch(base+"api/official-packages",{signal:AbortSignal.timeout(1500)})
    .catch(()=>null);
  if (!response) return false;
  if ((await response.json()).revision !== officialCatalog.revision)
    throw Error("Port 4186 is occupied by a different version.");
  return true;
}
if (await ready()) {
  if (process.argv[2]==="LAN") throw Error("Close the previous server before starting LAN mode.");
} else {
  const server = spawn(process.execPath,["game/scripts/serve.mjs","--release"],{stdio:"inherit"});
  server.on("exit",code=>process.exitCode=code??1);
  for(let i=0;!(await ready());i++) {
    if (server.exitCode!==null || i>80) throw Error("SRW-C failed to start.");
    await wait(150);
  }
}
const url=base+(process.argv[2]==="Studio"?"actions.html":"");
console.log(url);
spawn("cmd.exe",["/d","/c","start","",url],{stdio:"ignore"});
