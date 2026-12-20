import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {loadGame} from "../scripts/test-game.mjs";
import {Match} from "../web/combat.js";
import {Cpu} from "../web/ai.js";
import {skillRows} from "../web/armament-hud.js";
import {battleSelectableTracks,battleSong,musicCatalog} from "../web/battle-music.js";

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
  for(const [id,frame,hp] of [["franz_alpha",11,70],["aa_zeus",11,75],["dingirsu",14,66]]){
    const {fire,damage}=trial(id,"main_shot");
    assert.deepEqual(fire,[frame]);
    assert.equal(damage,hp);
  }
  assert.equal(trial("franz_alpha","special_melee").fire.length,4);
  assert.equal(trial("aa_zeus","special_melee").fire.length,6);
  assert.equal(trial("dingirsu","special_shot").damage,86);
});
test("Official 08275d5 numeric alignment for 3 SRW-C units and combat rules",()=>{
  assert.equal(data.roster.franz_alpha.hp_max,640);
  assert.equal(data.roster.franz_alpha.boost_max,245);
  assert.equal(data.roster.franz_alpha.moves.charge_shot.charge_ticks,90);
  assert.equal(data.roster.franz_alpha.moves.melee_2.damage,66);
  assert.equal(data.roster.franz_alpha.ultimate.ultimateName,"苍穹斩轨·暴风终结");
  assert.ok(data.roster.franz_alpha.ultimate.nextStage?.nextStage);
  assert.equal(data.roster.aa_zeus.hp_max,700);
  assert.equal(data.roster.aa_zeus.boost_max,286);
  assert.equal(data.roster.aa_zeus.move_speed_air,6.35);
  assert.equal(data.roster.aa_zeus.red_lock_range_m,38);
  assert.equal(data.roster.aa_zeus.moves.main_shot.damage_correction_per_hit_pct,30);
  assert.equal(data.roster.aa_zeus.moves.charge_shot.charge_ticks,120);
  assert.equal(data.roster.aa_zeus.moves.special_melee.damage,62);
  assert.equal(data.roster.aa_zeus.moves.special_melee.cancel_derive.melee.damage,155);
  assert.equal(data.roster.aa_zeus.moves.special_melee.cancel_derive.main_shot.damage_correction_per_hit_pct,20);
  assert.equal(data.roster.aa_zeus.ultimate.ultimateName,"天霆裁决·全炮门照射");
  assert.ok(data.roster.aa_zeus.ultimate.nextStage);
  assert.equal(data.roster.dingirsu.hp_max,660);
  assert.equal(data.roster.dingirsu.boost_max,242);
  // Green-lock ranged shot deals 80% damage (70 * 0.8 = 56).
  const far=new Match(data,["franz_alpha","sylvie"],{radius:150,P1Spawn:[0,0,0],EnemySpawn:[0,0,-45]});
  const [a,b]=far.f, before=b.hp;
  for(let i=0;i<150;i++) far.tick([i===0?{press:["main_shot"]}:{},{}]);
  assert.equal(before-b.hp,56);
});
test("dual BGM library supports both official and SRW-C tracks with assets on disk",()=>{
  assert.equal(musicCatalog().length,20);
  const selectable=battleSelectableTracks();
  assert.equal(selectable.filter(s=>s.pack==="official").length,8);
  assert.equal(selectable.filter(s=>s.pack==="srw").length,8);
  assert.equal(battleSong("tidal_lock","auto","srw").track,"tidal_lock_vocal");
  assert.equal(battleSong("tidal_lock","auto","official").track,"official/tidal_lock");
  assert.equal(battleSong("tidal_lock","official/prism_relay","srw").track,"official/prism_relay");
  for(const s of selectable.filter(x=>x.pack==="official")){
    assert.ok(fs.existsSync(new URL("../assets/audio/"+s.track+".mp3",import.meta.url)),s.track);
  }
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
