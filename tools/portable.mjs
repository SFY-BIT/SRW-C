// Run after npm run build. Use a new folder so saved matches never enter a release.
import { mkdir, cp, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const license = process.argv[2];
if (!license || process.platform !== "win32" || process.arch !== "x64")
  throw Error("Usage on Windows x64: node tools/portable.mjs <Node.js LICENSE>");
const root = fileURLToPath(new URL("../",import.meta.url));
const dest = join(root,"release","SRW-C-win64");
const runtime = join(dest,"runtime");
await mkdir(join(root,"release"),{recursive:true});
await mkdir(dest);
const copy = (src,to) => cp(src,to,{recursive:true});
await copy(process.execPath,join(runtime,"node.exe"));
await copy(resolve(license),join(runtime,"NODE-LICENSE.txt"));
for (const file of ["game/dist","node_modules/ws","node_modules/three","package.json"])
  await copy(join(root,file),join(runtime,file));
const tracked = execFileSync("git",["ls-files","-z","game/web","game/scripts"],{cwd:root,encoding:"utf8"});
for (const file of tracked.split("\0").filter(Boolean))
  await copy(join(root,file),join(runtime,file));
for (const file of ["LICENSE","NOTICE.md"])
  await copy(join(root,file),join(dest,file));
for (const [folder,name,path,host] of [
  ["01-游戏本体","Play","", "127.0.0.1"],
  ["02-动作制作","Studio","actions.html","127.0.0.1"],
  ["03-局域网联机","LAN","","0.0.0.0"],
]) {
  const dir=join(dest,folder);
  await mkdir(dir);
  const bat = [
    "@echo off", 'cd /d "%~dp0..\\runtime"',
    "set HOST="+host, "set PORT=4186", "set MATCH_DATA_DIR=.\\game\\.match-data",
    'node.exe open.mjs '+name+' '+path, "if errorlevel 1 pause", ""
  ];
  await writeFile(join(dir,name+".bat"),bat.join("\r\n"));
}
await copy(join(root,"tools/open.mjs"),join(runtime,"open.mjs"));
await copy(join(root,"docs/FIGHTER_ACTIONS.md"),join(dest,"02-动作制作","制作指南.md"));
await copy(join(root,"tools/便携说明.txt"),join(dest,"使用说明.txt"));
console.log(dest);
