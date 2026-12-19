import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {strToU8,zipSync} from "three/addons/libs/fflate.module.js";
import {loadGame} from "../scripts/test-game.mjs";
import {loadRig} from "../scripts/character-rsi-rig.mjs";
import {Match} from "../web/combat.js";
import {poseFighter} from "../web/choreography.js";
import {actionScore,validateActions} from "../web/fighter-actions.js";
import {exportActionsZip,unusedActions,signature} from "../../studio/action-authoring.js";
import {scoreFor,sequenceAt} from "../web/skill-choreography.js";
import {actionPhase} from "../web/move-style.js";
import {importArchive,createExDefinition} from "../web/ex-packages.js";
import {loadOfficialPackages,checkFighter} from "../web/fighter-packages.js";

const data=loadGame();
const read=path=>readFile(new URL("../"+path,import.meta.url));
const clip={move:"special_melee",right:["cover","high","lead"],left:["guard","cast","rest"],ground:"rise",air:"vault",side:-1,power:1,
  keys:[{at:0},{at:1,chestYaw:30},{at:2,chestYaw:-12},{at:3}]};
const book={version:1,fighter:"aqua",clips:[clip]};
test("official action files are reachable on real cast, distinct and baked into both loading paths",async()=>{
  const packages=await loadOfficialPackages(async path=>JSON.parse(await read(path)));
  const signatures=new Set();
  for(const id of ["franz_alpha","aa_zeus","dingirsu"]){
    const def=data.roster[id],entry=packages.flatMap(p=>p.entries).find(e=>e.id===id);
    assert.deepEqual(entry.definition.choreography,def.choreography);
    assert.deepEqual(unusedActions(def,def.choreography),[]);
    const w=new Match(data,[id,"dual_k"],{radius:80,P1Spawn:[0,0,0],EnemySpawn:[0,0,15]});
    w.tick([{press:["special_melee"]}]);
    const a=w.f[0],score=actionScore(a,a.move);
    assert.ok(score?.clip.label);signatures.add(signature(score.clip));
    const model=await loadRig(id,entry.folder+entry.assets.standard);
    a.frame=a.move.startup_ticks;
    poseFighter(model,a);
    const pos=model.body.quaternion.clone();
    const without=Object.create(a);without.def={...def,choreography:undefined};
    poseFighter(model,without);
    assert.ok(pos.angleTo(model.body.quaternion)>.025,id);
    a.stop=3;poseFighter(model,a);const q=model.body.quaternion.clone();
    poseFighter(model,a);assert.ok(model.poseHeld);assert.ok(q.angleTo(model.body.quaternion)<1e-6);
  }
  assert.equal(signatures.size,3);
});
test("identity, direction, form, ground and ultimate remain independent from template rig",()=>{
  const c={...clip,move:"melee"},air={...c,branch:"left",space:"air",form:"mecha"};
  const actor={def:{character_id:"aqua",choreography:validateActions({...book,clips:[c,air]},"aqua")},ground:false,form:1};
  const m={move_id:"melee",meleeBranch:"left"};
  assert.equal(scoreFor("pyro_f",m,actor).clip,air);
  actor.ground=true;assert.equal(actionScore(actor,m).clip,c);
  actor.form=0;actor.ground=false;assert.equal(actionScore(actor,m).clip,c);
  assert.equal(actionScore(actor,{...m,ultimateName:"Burst"}),undefined);
  actor.def.character_id="other";assert.equal(actionScore(actor,m),undefined);
  assert.equal(scoreFor("pyro_f",m,actor),scoreFor("pyro_f",m));
});
test("keyframes follow true startup, active and recovery spans without modifying the move",()=>{
  const m=Object.freeze({move_id:"special_melee",startup_ticks:18,active_ticks:10,recovery_ticks:16});
  const a={def:{character_id:"aqua",choreography:book}},score=actionScore(a,m);
  const run=(frame,s)=>sequenceAt(s,m,frame,actionPhase(m,frame),0,"test");
  for(const [frame,yaw] of [[0,0],[9,15],[18,30],[28,-12],[44,0]]){
    const diff=run(frame,score).chestYaw-run(frame,{...score,clip:null}).chestYaw;
    assert.ok(Math.abs(diff-yaw*Math.PI/180)<1e-6);
  }
});
test("malformed, cross-pilot or ambiguous animation data is rejected before use",()=>{
  assert.throws(()=>validateActions(book,"other"));
  assert.throws(()=>validateActions({...book,clips:[clip,clip]},"aqua"));
  assert.throws(()=>checkFighter({id:"aqua",combat:"moves.json",choreography:"../x.json",assets:{standard:"a.glb",card:"b.webp"}},"aqua"));
  for(const change of [{move:"other"},{right:["rest","guard","constructor"]},{keys:[{at:1},{at:.5}]},
    {keys:[{at:0},{at:1,bank:90}]},{power:Infinity},{damage:500},{side:0}])
    assert.throws(()=>validateActions({...book,clips:[{...clip,...change}]},"aqua"));
});
test("EX ZIP edits preserve a sibling, support re-import and never change gameplay fields",async()=>{
  const files={},fighters=["aqua","dawn"];
  const json=(name,obj)=>files["team/"+name]=strToU8(JSON.stringify(obj));
  json("package.json",{format:1,id:"team",name:"Team",version:"1",fighters});
  const glb=await read("assets/packages/base/fighters/pyro_f/models/standard/pyro_f.glb");
  const card=await read("assets/packages/base/fighters/pyro_f/art/card.webp");
  for(const id of fighters){
    const dir="fighters/"+id+"/";
    json(dir+"fighter.json",{id,name:id,combat:"moves.json",assets:{standard:"model.glb",card:"card.webp"}});
    json(dir+"moves.json",{style:"rifle"});
    files["team/"+dir+"model.glb"]=glb;
    files["team/"+dir+"card.webp"]=card;
  }
  const pack=await importArchive(new Blob([zipSync(files,{level:0})]));
  const updated=await importArchive(await exportActionsZip(pack,"aqua",book));
  const roster=data.roster;
  const {choreography,...changed}=createExDefinition(updated.entries[0],roster);
  assert.deepEqual(choreography,book);
  assert.deepEqual(changed,createExDefinition(pack.entries[0],roster));
  assert.deepEqual(updated.entries[1],pack.entries[1]);
  assert.equal(updated.entries[1].choreography,undefined);
});
