import test from "node:test";
import assert from "node:assert/strict";
import {PerspectiveCamera} from "three";
import {Controls,defaults} from "../web/input.js";
import {Match} from "../web/combat.js";
import {loadGame} from "../scripts/test-game.mjs";
import {scoreFor,sequenceAt} from "../web/skill-choreography.js";
import {actionPhase} from "../web/move-style.js";
import {impactAccent} from "../web/hit-impact.js";

const data=loadGame(), stage={radius:150,P1Spawn:[0,0,0],EnemySpawn:[0,0,-90]};
function trial(id="franz_alpha",type="blast") {
  const w=new Match(data,[id,id],stage,undefined,[type,"extend"]);
  const [a]=w.f;
  const controls=new Controls({binds:defaults,comboChords:true}),camera=new PerspectiveCamera();
  const releases=[],fires=[];
  a.awake=240;
  function tick(...keys) {
    for(const key of keys) key.startsWith("-") ? controls.up(key.slice(1)) : controls.down(key);
    const c=controls.get(0,1,camera);
    controls.endFrame();
    w.tick([c,{}]);
    for(const e of w.events) if(e.a===a) {
      if(e.type==="moveRelease") releases.push(e.move.move_id);
      if(e.type==="fire") fires.push(w.frame);
    }
  }
  return {w,a,tick,releases,fires};
}
test("burst selection is per seat even with four copies of one fighter",()=>{
  const id="franz_alpha",types=["blast","extend","assault","unknown"];
  const w=new Match(data,Array(4).fill(id),stage,undefined,types);
  assert.deepEqual(w.f.map(a=>a.def.awaken_type),["blast","extend","assault","assault"]);
  assert.equal(data.roster[id].awaken_type,"assault");
  for(const a of w.f) assert.equal(a.kit.main_shot,data.roster[id].moves.main_shot);
});
for(const id of Object.keys(data.roster)) test(id+" S accepts early primary taps while respecting available emitters",()=>{
  const {tick,a,releases,fires}=trial(id);
  let recovered=0,prev=a.ammo.main_shot.n;
  for(let i=0;i<65;i++) {
    if([0,6,12].includes(i))tick("KeyJ");
    else tick("-KeyJ");
    const cur=a.ammo.main_shot.n;
    if(cur>prev) recovered+=cur-prev;
    prev=cur;
  }
  // White Breath shares a two-round magazine with the flight form.
  const count=["chloe","yukishiro_18"].includes(id) ? 2 : 3;
  assert.deepEqual(releases,Array(count).fill("main_shot"));
  assert.equal(a.ammo.main_shot.n,a.kit.main_shot.ammo_max-count+recovered);
  if(id==="franz_alpha")assert.deepEqual(fires,[11,27,43]);
});
test("S swaps slots on a single early edge without BD, even sub into sub",()=>{
  for(const [first,next,to] of [["KeyO","KeyJ","main_shot"],["KeyO","KeyO","sub_shot"],["KeyO","KeyK","special_shot"],["KeyK","KeyO","sub_shot"]]){
    const {tick,releases}=trial("melody");
    tick(first);tick("-"+first);tick(next);tick("-"+next);
    for(let i=0;i<50;i++)tick();
    assert.deepEqual(releases,[first==="KeyO"?"sub_shot":"special_shot",to]);
  }
});
test("S keeps charge on hold, never creates rounds, and drops pending shots at burst end",()=>{
  const hold=trial();
  hold.tick("KeyJ");
  for(let i=0;i<46;i++)hold.tick();
  hold.tick("-KeyJ");
  for(let i=0;i<22;i++)hold.tick();
  assert.deepEqual(hold.releases,["main_shot","charge_shot"]);
  for(const mode of ["empty","expires","assault","extend"]){
    const {a,tick,releases}=trial("franz_alpha",["assault","extend"].includes(mode)?mode:"blast");
    if(mode==="empty")a.ammo.main_shot.n=1;
    if(mode==="expires")a.awake=12;
    for(let i=0;i<60;i++) i===0||i===6 ? tick("KeyJ") : tick("-KeyJ");
    assert.deepEqual(releases,["main_shot"],mode);
  }
});
test("single rifle impulse follows release, settles and respects impact suppression",()=>{
  const {a}=trial(),m=a.kit.main_shot;
  const pose=(age,move)=>sequenceAt(scoreFor("franz_alpha",move,a),move,m.startup_ticks+age,
    actionPhase(m,m.startup_ticks+age),0,"franz_alpha",1,a).ribPitch;
  const delta=age=>pose(age,m)-pose(age,{...m,paceClass:"other"});
  assert.equal(delta(0),0);
  assert.ok(delta(2)<-.04);
  assert.equal(delta(9),0);
  const e={delivery:"shot",kind:"light",move:m};
  assert.equal(impactAccent(e,10),.48);
  assert.equal(impactAccent(e,2),0);
  assert.equal(impactAccent({...e,kind:"armor"},10),.21);
});

test("Alpha live model muzzle, delayed rounds and cover stay separate from simulation",async()=>{
  const {View}=await import("../web/view.js");
  const {loadRig}=await import("../scripts/character-rsi-rig.mjs");
  const {buildGear,placeGear}=await import("../web/held-gear.js");
  const {poseFighter}=await import("../web/choreography.js");
  const {v}=await import("../web/combat.js");
  const cur=await loadRig("franz_alpha","assets/packages/franz_alpha/fighters/franz_alpha/models/standard/franz_alpha.glb");
  cur.gear=buildGear(cur.root,cur.root,"franz_alpha");
  cur.weaponMuzzles=["MuzzleGunblade","MuzzleRailgun"].map(n=>cur.root.getObjectByName(n));
  for(const [key,count] of [["main_shot",1],["sub_shot",1],["special_shot",2],["special_melee",4]]){
    const w=new Match(data,["franz_alpha","sylvie"],{...stage,EnemySpawn:[0,0,20]});
    const [a]=w.f;
    let rounds=0;
    for(let i=0;i<40;i++){
      w.tick([i===0?{press:[key]}:{},{}]);
      const e=w.events.find(e=>e.type==="fire");
      if(!e)continue;
      rounds++;
      cur.root.position.copy(a.pos);
      cur.root.rotation.y=Math.atan2(a.face.x,a.face.z);
      poseFighter(cur,a);
      placeGear(cur,a);
      cur.root.updateMatrixWorld(true);
      const s=w.weapons.find(s=>s.type==="bolt"&&s.age<=1&&s.index===e.index);
      const pos=s.pos.clone(),port=cur.weaponMuzzles[key==="main_shot"?0:1].getWorldPosition(v());
      if(key==="special_shot") assert.ok(port.y>1,"railgun should not fire toward the ground");
      for(const blocked of [true,false]){
        const view=Object.create(View.prototype);
        view.models=[cur];
        const flash={launch:e,mesh:{position:e.pos.clone()}};
        view.fx=[flash];
        view.seatVisualRound(s,blocked?{clip:()=>0}:w.terrain,w.f);
        const expected=blocked?e.pos:port;
        assert.ok(flash.mesh.position.distanceTo(expected)<1e-6);
        assert.ok(view.inFlight(s,0).pos.distanceTo(expected)<1e-6);
        if(!s.age)assert.ok(view.inFlight(s,.75).pos.distanceTo(expected)<1e-6);
        assert.deepEqual(s.pos,pos);
      }
    }
    assert.equal(rounds,count);
  }
});
