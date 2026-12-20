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
edit("locomotion",(patch,after,header)=>{
 header('import * as srw from "./sfy-motion.js";\n// Official glide, guards and scripted motion retain ownership of their states.\nconst useSRW=a=>a.srwMotion && !a.def?.glideKit && !a.forcedFall && !a.move?.supportShot && !a.queue?.has("shield") && ["free","bd","coast","step","stepBrake","inertiaJump","freefall"].includes(a.mobility);');
 for(const [fn,args,call] of [
 ["startMovement","w, a, pendingShieldWeapon = false","w,a"],
 ["advanceMovement","w, a, held","w,a,held"],
 ["mayAttack","a","a"],["afterAttackInput","a","a"],
 ["landingRecovery","a,boost=a.boost","a"],
 ["stepCost","a,kind=stepKindFor(a)","a"],["boostDashCost","a, direction","a,direction ?? a.face"]]){
  after("export function "+fn+"("+args+") {","\n  if(useSRW(a)"+(fn==="landingRecovery"?" && boost===a.boost":"")+") return srw."+fn+"("+call+");");
 }
});
for(const f of ["unit-hooks","exvs-unit-schema","locomotion","dingirsu"]){
 let src=web(f).replaceAll('"./unit-hooks.js"','"./sfy-hooks.js"').replaceAll('"./exvs-unit-schema.js"','"./sfy-schema.js"');
 if(f==="dingirsu")src=src.replaceAll("w.shotTargets(a)",'w.weaponBodies(a,m,"wave")');
 edits.set("web/sfy-"+({"unit-hooks":"hooks","exvs-unit-schema":"schema",locomotion:"motion",dingirsu:"dingirsu"})[f]+".js",src);
}
edits.set("web/sfy-derive.js",web("ranged-rules").match(/export function prepareCancelDerive[^]*?\n\}/)[0]);
edit("combat",(patch,after,header)=>{
 header('import "./sfy-dingirsu.js";\nimport {unitHooks as srwUnit,moveHooks as srwMove} from "./sfy-hooks.js";\nimport {prepareCancelDerive as srwDerive} from "./sfy-derive.js";\nconst srwRoster=new Set(["franz_alpha","aa_zeus","dingirsu"]);');
 after("this.otherBodies=this.f.map(source=>this.f.filter(body=>body!==source));",`
    // Select a single ruleset for all seats, including reserve pilots.
    // Solo spawn maps rely on upstream jump heights for traversal.
    const srwMotion=!soloSpawns && (data.srwMotion ?? (lineups?.flat() ?? ids).some(id=>srwRoster.has(id)));
    for(const pilot of this.relay?.flatMap(team=>team.pilots) ?? this.f) pilot.srwMotion=srwMotion;`);
 after("if (preparedDefinitions.has(source)) continue;",`
    // These three definitions include prepared branches, cadence and finishers.
    if(srwRoster.has(id)){
      const def=data.roster[id]=structuredClone(source);
      if(!def.ultimate?.ultimateName)throw Error("Missing SFY finisher "+id);
      srwDerive(def.moves);
      preparedDefinitions.add(def);
      continue;
    }`);
 after("resetSortieSkills() {","\n    srwUnit(this.def).resetUnit?.(this);");
 after("available(k, m = this.kit[k], weaponCancel = false) {","\n    if(srwUnit(this.def).canUseMove?.(this,m)===false)return false;");
 after("payMoveCost(m) {","\n    srwUnit(this.def).spendUnitMove?.(this,m);");
 after("startMove(move, axis, opponent, alreadySpent = false, link = null, windup = move.startup_ticks, parent = this.move) {","\n    move=srwUnit(this.def).transformMove?.(this,move) ?? move;\n    srwMove(move).beforeStart?.(this,move);");
 patch("const move = followup || selected ||","const move = followup || (weaponCancel && this.move?.derived?.[k]) || selected ||");
 after("    a.time++;","\n    srwUnit(a.def).tickUnit?.(this,a);");
 patch('        if(m.variant==="iceRoll" && !a.ground','        srwMove(m).onEnd?.(this,a,m);\n        if(m.variant==="iceRoll" && !a.ground');
 after("a.land = plantCut ? 0 : landingRecovery(a);","\n        srwMove(m).onLand?.(this,a,m);");
});
edit("relay",patch=>patch('"intervalCooldown","ultimateUsed"','"dingirsuEnhanceCooldown","dingirsuEnhanceCooldownMax","dingirsuEnhanceTicks","dingirsuGroundTech","dingirsuSpearCastHeight","dingirsuSpearWasAir","intervalCooldown","ultimateUsed"'));
edit("weapons",(patch,after,header)=>{
 header('import {moveHooks as srwMove,weaponHooks as srwWeapon} from "./sfy-hooks.js";');
 after("export function dispatch(w, a, b, m) {",`
  const release=srwMove(m).release;
  if(release){
    a.shotDamageScale=shotPower(a,m);
    return release(w,a,b,m,{aim:aim.bind(null,w),muzzle});
  }
  if(m.variant==="alphaRetreatVolley" || m.variant==="zeusRushVolley"){
    const count=m.burst_count ?? 1;
    for(let i=0;i<count;i++)queueVolley(w,a,b,m,(m.dashFireDelay ?? Math.floor(m.active_ticks/2))+i*(m.burst_interval_ticks ?? 0),
      {index:i,yaw:(i-(count-1)/2)*(m.burst_spread_angle_deg ?? 0)});
    return;
  }`);
 after("function update(w, s, path) {",`
  const advance=srwWeapon(s).advance;
  if(advance)return advance(w,s,s.age++,{splashVisible,damageCover});`);
});
edit("choreography",(_,after)=>{
 const rows=ids.map(id=>web("choreography").split("\n").find(line=>line.trim().startsWith(id+":")&&line.includes("width:")));
 after("const carriage = {","\n"+rows.map(line=>line.replace("{","{glideKnee:-.15,glideHeel:.12,")).join("\n"));
 after("const standing = {","\n"+ids.map(id=>'  '+id+': ["low brace","freeArm loose"],').join("\n"));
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
edit("main",(_,after)=>after('    survivalEntry(false),',`
    btn("SRW-C · 三机演示",()=>{
      title("modes","SRW-C","底层移植演示",soloModes);
      list([["franz_alpha","doubao"],["aa_zeus","gi_lumine"],["dingirsu","yukishiro_18"]].map(pair=>
        btn(pair.map(id=>fighterName(id)).join("  vs  "),()=>{solo=true;lineups=null;ids=pair;difficulty();},"SRW-C / 1v1")));
    },"混合 BD · Step · 武装派生"),`));
const folder="assets/packages/sfy/";
edits.set(folder+"package.json",JSON.stringify({format:1,id:"sfy",name:"SRW-C · SFY",version:"1.0.0",fighters:ids,stages:[]},null,2));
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
 if(name.startsWith("web/") && !hashes[name] && !name.startsWith("web/sfy-")) throw Error(name);
}
fs.mkdirSync(out);
for(const item of fs.readdirSync(root)){
 if(item.startsWith(".env.") && item!==".env.example")continue;
 if([".git","node_modules","dist",".match-data","release",".env"].includes(item))continue;
 copyTree(resolve(root,item),resolve(out,item));
}
for(const id of ids)copyTree(resolve(game,"assets/packages",id,"fighters",id),resolve(out,folder,"fighters",id));
for(const [name,data] of edits){
 const p=resolve(out,name);
 fs.mkdirSync(dirname(p),{recursive:true});
 fs.writeFileSync(p,data.trimEnd()+"\n");
}
console.log("SRW-C x AuroraCircuit",out);
