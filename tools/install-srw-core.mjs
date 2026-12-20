import {posix} from "node:path";

// Keep upstream mode controllers and the SRW simulation in separate modules.
// No per-seat engine switch. The same kernel owns every combat tick.
export function installCore({edits,web,json,edit}){
  const raw={};
  for(const pkg of json("assets/packages/catalog.json").packages){
    const root="assets/packages/"+pkg+"/";
    for(const id of json(root+"package.json").fighters??[]){
      const dir=root+"fighters/"+id+"/";
      raw[id]=json(dir+json(dir+"fighter.json").combat);
    }
  }
  if(Object.keys(raw).length!==22)throw Error("Expected 22 SRW definitions");
  const defaults=json("assets/game-data.json").defaults;
  edits.set("web/srw/roster.js",'import {prepare} from "./combat.js";\nexport const units=prepare('+JSON.stringify({defaults,roster:raw,stages:{}})+').roster;');
  function graft(source,first,last,body){
    const i=source.indexOf(first),j=source.indexOf(last,i+first.length);
    if(i<0||j<0)throw Error("Missing seam "+first+" / "+last);
    return source.slice(0,i)+body+source.slice(j);
  }
  function include(file){
    const output="web/srw/"+file;
    if(edits.has(output))return;
    let src=web(file.slice(0,-3));
    if(file==="combat.js"){
      src=graft(src,"const arenas = ","import { keepInsideArena","const arenas = {};\n");
      src=src.replace("function ammoKit(","export function ammoKit(").replace("function canAwaken(","export function canAwaken(");
      src=graft(src,"  constructor(data, ids, stage, terrain, bursts","  get remainingFrames()", "");
      src=graft(src,"    this.frame++;\n    for (const a of this.f)\n      if (!a.opponent.hp", "    for (const a of this.f) {\n      // All slots",`    this.frame++;
    this.beforeFrame(inputs);
`);
      src=src.replace("    const knockedOut = this.f.filter",`    this.finishFrame();
  }
  finishFrame(){
    const knockedOut = this.f.filter`);
      src=src.replace("this.terrain.slide?.(old, a.pos);",`this.terrain.slide?.(old, a.pos, !wasHurt);
    if(a.vel.y>0 && this.terrain.groundHeight)
      a.pos.y=Math.max(a.pos.y,this.terrain.groundHeight(a.pos.x,a.pos.z));`);
      src=src.replace("if (--a.dead === 0) {","if (--a.dead === 0) {\n        this.beforeRespawn(a);");
      src=src.replace("a.spawnGuard = 120;", "a.spawnGuard = this.relay ? 48 : 120;");
      src=src.replace("Math.max(1, victim.def.hp_max)", "Math.max(1, victim.def.baseHull ?? victim.def.hp_max)");
      src=src.replace("    advanceWeapons(this);","    advanceWeapons(this);\n    this.resolvingContacts=false;");
    }
    if(file==="locomotion.js"){
      // Notify the upstream camera and mode navigation without retiming movement.
      src=src.replace('spend(w, a, costs.jump,true);','spend(w, a, costs.jump,true);\n    w.emit("jump",a);')
        .replace('w.emit("inertiaJump", a);','w.emit(stepJump?"stepJump":"inertiaJump", a);');
    }
    if(file==="chloe-weapons.js"){
      src=src.replace("const origin=chest(a), {dir:aim,locked}", "const echo=w.weaponOrigin?.(a),origin=echo ? echo.clone().add(up) : chest(a), {dir:aim,locked}")
        .replace("clippedPoint(w,origin,socket(a,i))","clippedPoint(w,origin,socket(a,i).sub(a.pos).add(echo??a.pos))");
    }
    if(file==="weapons.js"){
      src=src.replace("const eye = (a) => a.pos.clone()", "const eye = (a,origin=a.pos) => origin.clone()")
        .replace('...(m.variant==="roseSnipe" && {dir:dir.clone()})','dir:dir.clone(),aimedAt:locked?b:null')
        .replaceAll("start = eye(a),","start = eye(a,w.weaponOrigin?.(a)),")
        .replaceAll("start=eye(a),","start=eye(a,w.weaponOrigin?.(a)),")
        .replace("function aim(a, b, m, pos, funnel = null) {",`function aim(a, b, m, pos, funnel = null) {
  if(!funnel && (!a.lock || m.manualSight)){
    const ray=a.survivalWorld?.freeShotRay(a,m,pos);
    if(ray)return {locked:false,dir:ray.dir};
  }`);
    }
    edits.set(output,src);
    for(const [,dep] of src.matchAll(/(?:from\s*|import\s*)["'](\.{1,2}\/[^"']+\.js)["']/g)){
      const child=posix.join(posix.dirname(file),dep);
      if(child.startsWith("../"))throw Error(child);
      include(child);
    }
  }
  include("combat.js");
  include("ai.js");
  edit("survival/items",patch=>patch("source=roster[fighter].moves[key];",`kit=roster[fighter].moves,
    // Lily's SRW sub slot toggles armour. The port pickups borrow the sniper instead.
    source=fighter==="mecha_s" && kit[key]?.variant==="roseForm"
      ? {...kit.special_melee,move_id:key} : kit[key];`));
  edit("ai",(patch,after,header)=>{
    header('import {Cpu as CoreCpu} from "./srw/ai.js";');
    patch('let input=this.combatInput(w,a);',`this.srwBrain??=new CoreCpu(this.level,this.random);
    let input=this.srwBrain.sample(w,a);`);
  });
  edit("combat",(patch,after,header)=>{
    header(`import * as Core from "./srw/combat.js";
import {units as srwUnits} from "./srw/roster.js";
import {unitHooks as srwUnit} from "./srw/unit-hooks.js";
import {resetMovement as srwReset} from "./srw/locomotion.js";`);
    // The official shell supplies UI, mode and replay fields only.
    patch("export class Fighter {","class DisplayState {");
    patch("export class Match {",`export class Fighter extends Core.Fighter {
  constructor(def,spawn,slot){
    super(def,spawn,slot);
    const fields=new DisplayState(def,spawn,slot);
    for(const k of Object.keys(fields))if(!(k in this))this[k]=fields[k];
  }
  startMove(...args){
    this.castSerial=(this.castSerial??0)+1;
    return super.startMove(...args);
  }
  get chargePerTick(){return 1;}
  get meleeChargeMove(){return this.form && this.def.mechaMeleeChargeMove || this.def.meleeChargeMove;}
  resetSortieSkills(){
    DisplayState.prototype.resetSortieSkills.call(this);
    this.ammo=Core.ammoKit(this);
    srwUnit(this.def).resetUnit?.(this,true);
    this.meleeMotion=null;
    this.meleeChasing=false;
  }
}
export class Match extends Core.Match {`);
    after("constructor(data, ids, stage, terrain, soloSpawns = null, lineups = null) {","\n    super();");
    after("this.otherBodies=this.f.map(source=>this.f.filter(body=>body!==source));",`
    this.shotTargetsBySlot=this.otherBodies;
    if(soloSpawns && this.freeShotRay)for(const a of this.f)
      Object.defineProperty(a,"survivalWorld",{value:this});
    this.ruleset="SRW-C";
    for(const pilot of this.relay?.flatMap(team=>team.pilots) ?? this.f){
      const choice=data.srwBursts?.[pilot.slot];
      if(["assault","blast","extend"].includes(choice))pilot.def={...pilot.def,awaken_type:choice};
    }`);
    patch("return { ...data, stages: data.stages ?? arenas };",`for(const id of Object.keys(data.roster)){
    if(!Object.hasOwn(srwUnits,id))continue;
    const def=data.roster[id];
    data.roster[id]={...def,...srwUnits[id],choreography:def.choreography};
    preparedDefinitions.add(data.roster[id]);
  }
  return { ...data, stages: data.stages ?? arenas };`);
    after("if (preparedDefinitions.has(source)) continue;",`
    if(["franz_alpha","aa_zeus","dingirsu"].includes(id))continue;`);
  });
  let src=edits.get("web/combat.js");
  src=graft(src,"export function lockRange(","export const CHARGE_TICKS","export const lockRange=Core.lockRange;\n");
  src=graft(src,"export function redReticle(","const hurt =","export const redReticle=Core.redReticle;\n");
  src=graft(src,"export function canAwaken(","const inWindow =","export const canAwaken=Core.canAwaken;\n");
  src=graft(src,"export function meleeLockRange(","const closeEntry",`export function meleeLockRange(a){return Core.lockRange(a.kit.melee,a);}
`);
  src=graft(src,"export function inMeleeReach(","function approachPace(",`export function inMeleeReach(a,b){return Core.canAimAt(a,b,a.kit.melee);}
`);
  src=graft(src,"  interrupt(victim, damage,", "  advanceRelay(inputs) {",`  readInput(a,c,buffered){
    // Device packets can carry both press-to-fire and a later lift. A held
    // uncharged trigger already fired on press. Keep releases for CS and regrips.
    if(c.pressToFire && c.releaseShot && a.mainPressedHold && a.charge<Core.CHARGE_TICKS &&
       !c.press?.includes("main_shot") && !(c.primaryTaps>1))c={...c,releaseShot:false};
    return super.readInput(a,c,buffered);
  }
  beforeFrame(inputs){
    if(this.relay)this.advanceRelay(inputs);
    this.reacquireTargets();
    if(this.arenaOpening && this.f.some(a=>a.dead===1))planArenaReturns(this);
    for(const a of this.f){
      (a.tickVelocity??=v()).copy(a.vel);
      a.tickGrounded=a.ground;
      (a.tickOrigin??=v()).copy(a.pos);
    }
  }
  beforeRespawn(a){
    if(this.relay)enterRelayPilot(this,a,true);
  }
`);
  src=src.slice(0,src.indexOf("  observeEmptyAmmo("))+"}\n";
  src=src.replaceAll("resetMovement(a);","srwReset(a);")
    .replace("  emit(type, a, extra = {}) {",`  emit(type, a, extra = {}) {
    if(type==="hit" && extra.kind==="chip")extra={...extra,kind:"graze"};`);
  src=graft(src,"export function canAimAt(","function reaimBurst(",`export const canAimAt=Core.canAimAt;
export function canGuideCast(a,b,m){
  return Core.canAimAt(a,b,m) && (a.move!==m || (a.castRed && !a.castImmune &&
    (Core.sameTrackEpoch(a.castEpoch,b) || m.homing_break_immune)));
}
`);
  src=graft(src,"  get cost() {","export const RESPAWN_TICKS","}\n");
  src=src.replace("  finishFrame() {","  finishFrame() {\n    if(!this.relay)return super.finishFrame();")
    .replace('if(type==="hit" && extra.kind==="chip")',`if(type==="step")extra={...extra,stepKind:extra.rainbow?"rainbow":"normal"};
    if(type==="hit" && extra.kind==="chip")`);
  edits.set("web/combat.js",src);
  const main=edits.get("web/main.js")
    .replace("function difficulty() {","const srwBursts=[];\nfunction difficulty() {")
    .replace("  details.append(change);",`  details.append(change);
  srwBursts.length=ids.length;
  ids.forEach((id,slot)=>{
    const select=document.createElement("select");
    select.setAttribute("aria-label","P"+(slot+1)+" 觉醒");
    for(const [key,label] of [["","默认"],["assault","F 格斗"],["blast","S 射击"],["extend","E 脱离"]])
      select.add(new Option("P"+(slot+1)+" · "+label,key));
    select.value=srwBursts[slot]??"";
    select.onchange=()=>{srwBursts[slot]=select.value};
    details.append(" ",select);
  });`)
    .replace("new Match(matchData, ids, matchData.stages[stage], view,null,lineups)","new Match({...matchData,srwBursts:net?[]:srwBursts.slice()}, ids, matchData.stages[stage], view,null,lineups)");
  edits.set("web/main.js",main);
}
