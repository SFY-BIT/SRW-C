import {installCore} from "./install-srw-core.mjs";
import {dingirsuPresentation} from "./dingirsu-presentation.mjs";
import fs from "node:fs";
import {resolve,dirname,relative,isAbsolute,sep} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {loadGame} from "../game/scripts/test-game.mjs";

// Apply only to a clean, disposable copy. Never modify an existing working tree.
const [source,dest]=process.argv.slice(2);
if(!dest) throw Error("node tools/merge-official.mjs <AuroraCircuit-root> <new-directory>");
const root=resolve(source), out=resolve(dest);
const game=fileURLToPath(new URL("../game/",import.meta.url));
const read=p=>fs.readFileSync(p,"utf8").replaceAll("\r","");
const web=f=>read(resolve(game,"web",f+".js"));
const edits=new Map();
const toolFile=name=>read(fileURLToPath(new URL(name,import.meta.url)));
const hashes=JSON.parse(toolFile("./official-08275d5.json"));
for(const [name,expected] of Object.entries(hashes)){
 const digest=createHash("sha256").update(read(resolve(root,name))).digest("hex");
 if(digest!==expected)throw Error("Expected AuroraCircuit 08275d5, file differs: "+name);
}
edits.set("verify-sfy.mjs",toolFile("./verify-sfy.mjs.template"));
edits.set("srw-reference.json",toolFile("./srw-reference.json"));
edits.set("SFY-NOTICE.md",toolFile("../NOTICE.md"));
edits.set("SFY-LICENSE",toolFile("../LICENSE"));
function edit(file,fn){
 const name="web/"+file+".js";
 let src=read(resolve(root,name));
 const patch=(needle,replacement)=>{
   if(!src.includes(needle))throw Error("Upstream changed: "+file+" / "+needle);
   src=src.replace(needle,()=>replacement);
 };
 const after=(needle,extra)=>patch(needle,needle+extra);
 fn(patch,after,header=>{src=header+"\n"+src});
 edits.set(name,src);
}
const ids=["franz_alpha","aa_zeus","dingirsu"];
const {roster}=loadGame();
const catalog=JSON.parse(read(resolve(root,"assets/packages/catalog.json")));
if(catalog.packages.includes("sfy")||fs.existsSync(out)||!relative(root,out).startsWith(".."+sep) && !isAbsolute(relative(root,out)))throw Error("Use an unmodified upstream source and a new sibling directory");
const rows=(f,id)=>web(f).split("\n").filter(s=>s.trimStart().startsWith(id+":"));
const metadata=Object.fromEntries(ids.map(id=>[id,{
 idle:"meridian", names:JSON.parse(rows("i18n",id)[0].split(":").slice(1).join(":").trim().replace(/,$/,"")),
 profile:{title:roster[id].display_name,role:({franz_alpha:"机动射击",aa_zeus:"重装突击",dingirsu:"盾枪压制"})[id]}
}]));
edit("fighter-metadata",(_,after)=>after("export const fighterMetadata = {","\n"+ids.map(id=>"  "+id+":{..."+JSON.stringify(metadata[id])+",palette:"+rows("fighter-colors",id)[0].trim().slice(id.length+1).replace(/,$/,"")+"},").join("\n")));
edit("armament-hud",(_,after)=>["moveNames","combo"].forEach((key,i)=>after("const "+key+" = {","\n"+ids.map(id=>rows("armament-hud",id)[i]).join("\n"))));
edit("relay",patch=>patch('"intervalCooldown","ultimateUsed"','"dingirsuEnhanceCooldown","dingirsuEnhanceCooldownMax","dingirsuEnhanceTicks","dingirsuGroundTech","dingirsuSpearCastHeight","dingirsuSpearWasAir","intervalCooldown","ultimateUsed"'));
edit("choreography",(patch,after)=>{
 const rows=ids.map(id=>web("choreography").split("\n").find(line=>line.trim().startsWith(id+":")&&line.includes("width:")));
 after("const carriage = {","\n"+rows.map(line=>line.replace("{","{glideKnee:-.15,glideHeel:.12,")).join("\n"));
 after("const standing = {","\n"+ids.map(id=>'  '+id+': ["low brace","freeArm loose"],').join("\n"));
 patch("  const lean =",`  const zeusSuper = m?.variant === "zeusRushVolley";
  if (zeusSuper && stroke) {
    stroke.hipYaw *= 1 - w;
    stroke.chestYaw *= 1 - w;
    stroke.bank *= 1 - w;
    stroke.airBank *= 1 - w;
    stroke.airTurn *= 1 - w;
    stroke.airKnee *= 1 - w;
    stroke.airTrail = Math.max(stroke.airTrail, 0.95 * w);
  }
  const lean =`);
 patch("  body.rotation.set(\n    lean,\n",`  body.rotation.set(\n    zeusSuper ? lean + (1.36 - lean) * w : lean,\n`);
 patch("      vec.lerp(goal, fly);",`      vec.lerp(goal, fly);
      if (zeusSuper) {
        goal.set(side * (part ? 0.04 : 0.09), part ? 0.06 : 0.04, 1)
          .normalize()
          .applyQuaternion(parentQ.copy(orientation).invert().multiply(root.quaternion));
        vec.lerp(goal, w);
      }`);
});
edit("skill-choreography",(_,after)=>{
 const book=web("skill-choreography").split("export const skillBook = {")[1];
 const phrases=ids.map(id=>book.match(new RegExp("^  "+id+": *\\{[^]*?^  \\},","m"))[0]);
 after("export const skillBook = {","\n"+phrases.join("\n"));
});
edit("move-style",(_,after)=>after("const combos = {",'\n  franz_alpha:["slash","reverse","overhead"], aa_zeus:["punch","jab","hammer"], dingirsu:["thrust","reverse","overhead"],'));
edit("view",patch=>{
 patch('loadFighterLods(raw, url.startsWith("ex/"))','loadFighterLods(raw, url.startsWith("ex/") || /[/](franz_alpha|aa_zeus|dingirsu)[.]glb$/.test(url))');
 patch('const contacts=!custom && !definition.behaviorId','const contacts=!custom && !definition.isMecha && !definition.behaviorId');
});
edit("held-gear",(patch,after)=>{
 const local=web("held-gear");
 if(local.includes("function bladeExtension(")){
   const extra=local.slice(local.indexOf("function bladeExtension("),local.indexOf("export function placeGear("));
   patch("export function placeGear(",extra+"export function placeGear(");
 }
 const section=(a,b)=>{const start=local.indexOf(a),end=local.indexOf(b,start+1);if(start<0||end<0)throw Error(a);return local.slice(start,end)};
 const build="export function buildGear(root, model, id) {";
 patch(build,section("const aimMat =",build)+build);
 patch('  if (id === "gi_lumine") {',section('  if (id === "franz_alpha") {','  if (id === "sylvie") {')+'  if (id === "gi_lumine") {');
 after("  for (const [index,gear] of cur.gear.entries()) {","\n"+section('    if (gear.kind === "franzAlpha") {','    const { group, hand, fore, links } = gear;'));
});
edit("main",(patch,after)=>{
 after('    survivalEntry(false),',`
    btn("SRW-C · 三机演示",()=>{
      title("modes","SRW-C","底层移植演示",soloModes);
      list([["franz_alpha","doubao"],["aa_zeus","gi_lumine"],["dingirsu","yukishiro_18"]].map(pair=>
        btn(pair.map(id=>fighterName(id)).join("  vs  "),()=>{solo=true;lineups=null;ids=pair;difficulty();},"SRW-C / 1v1")));
    },"混合 BD · Step · 武装派生"),`);
 patch(
   'return {battleBgm:cfg.battleBgm, onBattleBgmChange(track) { cfg.battleBgm = track; save(cfg); }};',
   'return {battleBgm:cfg.battleBgm, bgmPack:cfg.bgmPack, onBattleBgmChange(track) { cfg.battleBgm = track; save(cfg); }, onBgmPackChange(pack) { cfg.bgmPack = pack; save(cfg); }};'
 );
 patch(
   'songInfo(battleSong(s, cfg.battleBgm).track).title',
   'songInfo(battleSong(s, cfg.battleBgm, cfg.bgmPack).track).title'
 );
});
edit("input",(patch)=>{
 patch('  battleBgm: "auto",','  battleBgm: "auto",\n  bgmPack: "official",');
 patch('    if (typeof raw.battleBgm === "string") s.battleBgm = raw.battleBgm;','    if (typeof raw.battleBgm === "string") s.battleBgm = raw.battleBgm;\n    if (["official", "srw"].includes(raw.bgmPack)) s.bgmPack = raw.bgmPack;');
});
edit("audio",(patch)=>{
 patch('import {stageEntry} from "./stage-packages.js";','import {stageEntry, stageTrack} from "./stage-packages.js";');
 patch('const optionalTracks = new Set(["select", "victory", "defeat"]);','const optionalTracks = new Set(["select", "victory", "defeat"]);\nconst isOptionalTrack = key => optionalTracks.has(key) || key?.startsWith("official/") || key?.startsWith("srw/");');
 patch(
   'const {track, entry} = battleSong(stage, this.missingTracks.has(preferred) ? "auto" : preferred);',
   'const {track, entry} = battleSong(stage, this.missingTracks.has(preferred) ? "auto" : preferred, this.settings.bgmPack);'
 );
 patch('if (optionalTracks.has(key)) this.missingTracks.add(key);','if (isOptionalTrack(key)) this.missingTracks.add(key);');
 patch(
   'if (optionalTracks.has(key)) {\n        if (key === "victory" || key === "defeat") this.tacticalCue("result_fanfare", {volume:.52});\n        if (key === this.battleTrack && this.stage) {\n          const {track, entry} = battleSong(this.stage);\n          this.track = this.battleTrack = track;\n          this.offset = entry;',
   'if (isOptionalTrack(key)) {\n        if (key === "victory" || key === "defeat") this.tacticalCue("result_fanfare", {volume:.52});\n        if (key === this.battleTrack && this.stage) {\n          const fallback = stageTrack(this.stage) ?? "menu";\n          this.track = this.battleTrack = fallback;\n          this.offset = 0;'
 );
});
const srwStages=["tidal_lock","cloud_harvest","verdant_vault","dune_array","polar_dock","prism_relay","solar_kiln","lunar_velodrome"];
const srwTrackTitles={
  tidal_lock:"ACE ATTACKER 〜蒼穹のVer.W〜",
  cloud_harvest:"我ニ敵ナシ 〜龍虎王の雄叫び〜",
  verdant_vault:"Trombe! 〜黒き疾風〜",
  dune_array:"DARK PRISON 〜深淵のグランゾン〜",
  polar_dock:"悪を断つ剣 〜斬艦刀一閃〜",
  prism_relay:"GONG 〜銀河の果てへ〜",
  solar_kiln:"LIMIT OVER 〜限界を超えろ〜",
  lunar_velodrome:"熱風！疾風！サイバスター",
};
edits.set("web/battle-music.js",`import {stageTrack,stageEntry} from "./stage-packages.js";
import { vocalTracks } from "./vocal-tracks.js";
import { loopStarts } from "./music-loops.js";

export const DEFAULT_BGM_PACK = "official";
export const bgmPackOptions = [
  { id: "official", label: "官方 BGM" },
  { id: "srw", label: "SRW-C 曲库" },
];
const srwVocalTracks = ${JSON.stringify(Object.fromEntries(srwStages.map(s=>[s,{track:"srw/"+s,title:srwTrackTitles[s]}])),null,2)};

function systemSong(track, title, scene, cover) {
  return {track, title, scene, cover, loop:loopStarts[track],
    category:"system", pack:"system", battleSelectable:false};
}
function battleEntries(entries, pack) {
  return Object.entries(entries).map(([stage, song]) => ({
    ...song, stage, loop:0, category:"battle", pack, battleSelectable:true,
    cover:\`assets/arena-previews/\${stage}.webp\`,
  }));
}

const catalog = [
  systemSong("menu", "星航待命", "主菜单", "assets/skin/duel.webp"),
  systemSong("select", "整备航线", "角色与战场选择", "assets/skin/nebula.webp"),
  ...battleEntries(vocalTracks, "official"),
  ...battleEntries(srwVocalTracks, "srw"),
  systemSong("victory", "凯旋着陆", "胜利结算", "assets/skin/selene-home.webp"),
  systemSong("defeat", "余光未熄", "败北结算", "assets/skin/chloe-home.webp"),
];
const metadata = new Map(catalog.map(song => [song.track, song]));
export function musicCatalog() { return [...catalog]; }
export function battleSelectableTracks() { return catalog.filter(song => song.battleSelectable); }
export function songInfo(track) {
  if (track?.startsWith("stages/")) {
    const stage = stageEntry(track.slice(7));
    if (stage?.assets.music) return {title:stage.musicTitle ?? stage.name,track,loop:0};
  }
  return metadata.get(track);
}
export function normalizeBgmPack(pack) {
  return pack === "official" || pack === "srw" ? pack : DEFAULT_BGM_PACK;
}
export function battleSong(stage, preferredTrack = "auto", pack = DEFAULT_BGM_PACK) {
  const preferred = songInfo(preferredTrack);
  if (preferred?.battleSelectable) return {track: preferred.track, entry: 0};
  const chosenPack = normalizeBgmPack(pack);
  const stageDef = stageEntry(stage);
  if (stageDef?.assets.music && !Object.hasOwn(vocalTracks, stage))
    return {track: "stages/" + stage, entry: 0};
  const theme = stageDef?.theme ?? stage;
  const bank = chosenPack === "srw" ? srwVocalTracks : vocalTracks;
  const track = bank[theme]?.track ?? stageTrack(stage);
  return {track, entry:0};
}`);
edits.set("web/music-library.js",web("music-library"));
// Dingirsu's payload art, ground spears, rush FX and enhancement rig.
for(const [name,data] of dingirsuPresentation({read:name=>edits.get(name)??read(resolve(root,name)),web}))edits.set(name,data);
installCore({edits,web,edit,json:name=>JSON.parse(read(resolve(game,name)))});
const digestFile="scripts/official-source.mjs";
const kernelDirs=[...new Set([...edits.keys()].filter(p=>p.startsWith("web/srw/")).map(p=>p.slice(0,p.lastIndexOf("/")+1)))].sort();
const digestSource=read(resolve(root,digestFile));
if(!digestSource.includes('["web/","web/survival/"]'))throw Error("Missing upstream rule manifest");
edits.set(digestFile,digestSource.replace('["web/","web/survival/"]',JSON.stringify(["web/","web/survival/",...kernelDirs])));
const folder="assets/packages/sfy/";
edits.set(folder+"package.json",JSON.stringify({format:1,id:"sfy",name:"SRW-C · SFY",version:"2.0.0",fighters:ids,stages:[]},null,2));
catalog.packages.push("sfy");
edits.set("assets/packages/catalog.json",JSON.stringify(catalog,null,2));
for(const id of ids){
 const def=structuredClone(roster[id]);
 delete def.choreography;
 edits.set(folder+"fighters/"+id+"/moves.json",JSON.stringify(def,(k,v)=>k==="derived"?undefined:v,2));
}
function copyTree(from,to){
 const info=fs.lstatSync(from);
 if(info.isSymbolicLink()){
   const target=fs.readlinkSync(from);
   const path=relative(root,resolve(dirname(from),target));
   if(isAbsolute(target)||isAbsolute(path)||path===".."||path.startsWith(".."+sep))throw Error("External link: "+from);
   return fs.symlinkSync(target,to);
 }
 if(!info.isDirectory())return fs.copyFileSync(from,to);
 fs.mkdirSync(to,{recursive:true});
 for(const child of fs.readdirSync(from))copyTree(resolve(from,child),resolve(to,child));
}
for(const [name,data] of edits){
 if(name.startsWith("web/") && !hashes[name] && !name.startsWith("web/srw/")) throw Error(name);
}
fs.mkdirSync(out);
for(const item of fs.readdirSync(root)){
 if(item.startsWith(".env.") && item!==".env.example")continue;
 if([".git","node_modules","dist",".match-data","release",".env"].includes(item))continue;
 copyTree(resolve(root,item),resolve(out,item));
}
for(const id of ids)copyTree(resolve(game,"assets/packages",id,"fighters",id),resolve(out,folder,"fighters",id));
fs.mkdirSync(resolve(out,"assets/audio/srw"),{recursive:true});
for(const s of srwStages)fs.copyFileSync(resolve(game,"assets/packages/base/stages",s,"music.mp3"),resolve(out,"assets/audio/srw",s+".mp3"));
for(const [name,data] of edits){
 const p=resolve(out,name);
 fs.mkdirSync(dirname(p),{recursive:true});
 fs.writeFileSync(p,data.trimEnd()+"\n");
}
console.log("SRW-C x AuroraCircuit",out);
