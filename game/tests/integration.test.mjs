import test from "node:test";
import assert from "node:assert/strict";
import {loadGame} from "../scripts/test-game.mjs";
import {Match} from "../web/combat.js";
import {Cpu} from "../web/ai.js";
import {skillRows} from "../web/armament-hud.js";

const data=loadGame();
const stage={radius:120,P1Spawn:[0,0,0],EnemySpawn:[0,0,-10]};
const pairs=[["franz_alpha","doubao"],["aa_zeus","gi_lumine"],["dingirsu","yukishiro_18"]];
test("all demonstration pilots have a complete move guide and finisher",()=>{
  for(const id of pairs.flat()){
    const def=data.roster[id];
    assert.ok(def.ultimate.ultimateName);
    const rows=skillRows(id);
    assert.equal(rows.length,8);
    for(const [key,title] of rows) assert.ok(def.moves[key] && title,id+" "+key);
  }
});
function trial(id,key,frames=180) {
  const w=new Match(data,[id,"sylvie"],stage);
  const [a,b]=w.f, hp=b.hp, fire=[];
  let glide=false;
  for(let i=-120;i<frames;i++){
    w.tick([i===0?{press:[key],held:{[key]:true}}:{},{}]);
    if(a.glideTicks && a.kit===a.def.glideKit && a.pos.y>0)glide=true;
    for(const e of w.events)if(e.type==="fire" && e.a===a)fire.push(i+1);
    assert.ok(Number.isFinite(a.pos.length()+b.pos.length()+a.hp+b.hp),id);
  }
  return {fire,damage:hp-b.hp,glide,actor:a};
}
test("SRW-C reference shots remain unchanged at ten metres",()=>{
  for(const [id,frame,hp] of [["franz_alpha",11,65],["aa_zeus",11,75],["dingirsu",14,66]]){
    const {fire,damage}=trial(id,"main_shot");
    assert.deepEqual(fire,[frame]);
    assert.equal(damage,hp);
  }
  assert.equal(trial("franz_alpha","special_melee").fire.length,4);
  assert.equal(trial("aa_zeus","special_melee").fire.length,6);
  assert.equal(trial("dingirsu","special_shot").damage,86);
});
test("official formations, elemental projectiles and ice glide",()=>{
  for(const [key,n] of [["sub_shot",4],["special_shot",6],["special_melee",3]]){
    assert.equal(trial("doubao",key).fire.length,n);
  }
  assert.equal(trial("gi_lumine","special_shot").fire.length,3);
  assert.deepEqual(trial("gi_lumine","special_melee").fire,[21]);
  const {glide,actor}=trial("yukishiro_18","special_shot");
  assert.ok(glide);
  assert.equal(actor.kit,actor.def.moves);
});
for(const pair of pairs)test("Nightmare integration: "+pair.join(" / "),()=>{
  let seed=42;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const w=new Match(data,pair,data.stages.prism_relay);
  const cpu=pair.map(()=>new Cpu(4,random));
  for(let i=0;i<900;i++){
    w.tick(w.f.map((a,j)=>cpu[j].sample(w,a)));
    for(const a of w.f)assert.ok(Number.isFinite(a.hp+a.pos.length()+a.boost));
  }
  assert.ok(w.f.some(a=>a.stats.damage>0));
});
