import test from "node:test";
import assert from "node:assert/strict";
import {PerspectiveCamera} from "three";
import {Match} from "../web/combat.js";
import {Controls,defaults} from "../web/input.js";
import {loadGame} from "../scripts/test-game.mjs";

const data=loadGame(), camera=new PerspectiveCamera();
function trial(id="franz_alpha",type="assault") {
  const world=new Match(data,[id,"rin"],{radius:150,P1Spawn:[0,0,0],EnemySpawn:[0,0,-30]},undefined,[type,"extend"]);
  const a=world.f[0], input=new Controls({binds:defaults,comboChords:true});
  const events=[];
  function tick(...keys) {
    for(const key of keys) key.startsWith("-") ? input.up(key.slice(1)) : input.down(key);
    const c=input.get(0,1,camera);
    input.endFrame();
    world.tick([c,{}]);
    for(const e of world.events) if(e.a===a) events.push([world.frame,e.type]);
  }
  function advance(n){for(let i=0;i<n;i++)tick()}
  const frames=type=>events.filter(e=>e[1]===type).map(e=>e[0]);
  return {a,input,tick,advance,frames};
}
test("only a successful forward ignition promotes the same-tick melee branch",()=>{
  for(const id of ["meridian","ak_amiya","franz_alpha","aa_zeus","dingirsu"]){
    for(const delay of [0,1]){
      const {tick,a}=trial(id);
      tick("KeyW","Comma",...(delay?[]:["KeyI"]));
      tick(...(delay?["KeyI"]:[]));
      tick();
      assert.equal(a.move?.meleeBranch,"bd",id);
    }
    const {tick,a,frames}=trial(id);
    a.boost=1;
    tick("KeyW","Comma","KeyI");
    assert.deepEqual(frames("dash"),[]);
    assert.equal(a.move?.meleeBranch,"front",id);
  }
});
test("same-direction opening taps pay once, reversal and a later dash still work",()=>{
  for(const id of Object.keys(data.roster)){
    const {tick,frames}=trial(id);
    tick("KeyD","Comma");tick("-Comma");tick("Comma");tick("-Comma");tick("Comma");
    assert.deepEqual(frames("dash"),[1],id);
  }
  for(const reverse of [false,true]){
    const {tick,frames,advance}=trial();
    tick("KeyD","Comma");tick("-Comma");
    if(!reverse)advance(5);
    tick(...(reverse?["-KeyD","KeyA"]:[]),"Comma");
    assert.deepEqual(frames("dash"),[1,reverse?3:8]);
  }
});
test("handing a held boost between touch and keyboard creates no ignition",()=>{
  for(const touchFirst of [true,false]){
    const {input,frames,tick,advance}=trial();
    if(touchFirst)input.touchDown("boost");else input.down("Comma");
    tick("KeyD");advance(7);
    if(touchFirst){input.down("Comma");input.touchUp("boost")}
    else {input.touchDown("boost");input.up("Comma")}
    tick();
    assert.deepEqual(frames("dash"),[1]);
    input.up("Comma");input.touchUp("boost");tick();tick("Comma");
    assert.deepEqual(frames("dash"),[1,11]);
  }
});
test("catch-up ticks keep two jump edges apart and clearing drops pending events",()=>{
  const {input,tick,frames}=trial();
  for(const [time,fn] of [[5,"down"],[26,"up"],[58,"down"],[75,"up"]])
    input.queueLocal(time,()=>input[fn]("Space"));
  for(let i=1;i<=6;i++){input.applyLocal(100,(6-i)/60);tick()}
  assert.deepEqual(frames("dash"),[4]);
  input.queueLocal(120,()=>input.down("Comma"));input.clear();input.applyLocal(130,0);
  assert.equal(input.keys.has("Comma"),false);
});
test("Step hop has less reach than BD jump and never restores a stopped slide",()=>{
  function reach(step,stop=false){
    const {a,tick,advance,frames}=trial();
    if(step){tick("KeyD");tick("-KeyD");tick();tick("KeyD");tick("-KeyD");tick()}
    else {tick("KeyD","Comma");tick("-KeyD","-Comma");advance(4)}
    if(stop)a.vel.set(0,0,0);
    const x=a.pos.x;
    tick("Space");tick("-Space");advance(70);
    assert.deepEqual(frames("inertiaJump"),[7]);
    return a.pos.x-x;
  }
  assert.ok(reach(true)<reach(false)*.75);
  assert.equal(reach(true,true),0);
});
test("moving primary keeps traction without changing full-speed and planted weapons",()=>{
  for(const id of Object.keys(data.roster)){
    const {a,tick,advance}=trial(id);
    tick("KeyD");advance(23);
    const x=a.pos.x;
    tick("KeyJ");tick("-KeyJ");advance(22);
    const ratio=(a.pos.x-x)/(a.def.move_speed_ground*24/60);
    if(["dingirsu","yukishiro_18"].includes(id))assert.equal(ratio,0,id);
    else if(["franz_alpha","aa_zeus"].includes(id))assert.ok(ratio>.99,id);
    else assert.ok(ratio>.78&&ratio<.9,id);
  }
});
test("real touchdown stores one skill without extending ordinary BR or firing early",()=>{
  for(const [key,expected] of [["KeyO","sub_shot"],["KeyK","special_shot"],["KeyU","special_melee"],["KeyI","melee"],["KeyJ",undefined]]){
    const {a,tick,advance}=trial();
    tick("KeyD","Comma");tick("-KeyD","-Comma");advance(22);
    assert.equal(a.land,12);
    tick(key);tick("-"+key);advance(9);
    assert.equal(a.land,1);assert.ok(!a.move);
    tick();assert.equal(a.move?.move_id,expected);
  }
  const {a,tick,advance}=trial();
  tick("KeyD","Comma");tick("-KeyD","-Comma");advance(22);
  tick("KeyO");tick("-KeyO","KeyK");tick("-KeyK");advance(9);
  assert.equal(a.move?.move_id,"special_shot");
  assert.ok(!a.queue.has("sub_shot"));
});
test("S opening sample preserves distinct taps and respects stock",()=>{
  for(const stock of [1,2,3]){
    const {a,tick,advance,frames}=trial("franz_alpha","blast");
    a.awake=240;a.ammo.main_shot.n=stock;
    tick("KeyJ","-KeyJ","KeyJ","-KeyJ","KeyJ");tick("-KeyJ");advance(55);
    assert.deepEqual(frames("fire"),[11,27,43].slice(0,stock));
  }
});
