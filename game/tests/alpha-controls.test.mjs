import test from "node:test";
import assert from "node:assert/strict";
import {PerspectiveCamera} from "three";
import {Controls, defaults} from "../web/input.js";
import {Match} from "../web/combat.js";
import {loadGame} from "../scripts/test-game.mjs";

const data = loadGame();
function duel(comboChords=true) {
  const w = new Match(data,["franz_alpha","sylvie"],{
    radius:120,P1Spawn:[0,0,0],EnemySpawn:[0,0,-45]
  });
  const keys = new Controls({binds:defaults,comboChords});
  const camera = new PerspectiveCamera();
  const [a] = w.f;
  const fires = [];
  function tick(...changes) {
    for (const code of changes) {
      if (code.startsWith("-")) keys.up(code.slice(1));
      else keys.down(code);
    }
    const c = keys.get(0,1,camera);
    keys.endFrame();
    w.tick([c,{}]);
    for (const e of w.events) if (e.type==="fire" && e.a===a) fires.push(e.move.move_id);
    return c;
  }
  function wait(n) { for (let i=0;i<n;i++) tick(); }
  return {a,keys,tick,wait,fires};
}

for (const combo of [true,false]) {
  for (const duration of [89,90]) {
    test(`Alpha keyboard hold ${duration}F, chords=${combo}, normal release and immediate re-press`,()=>{
      for (const again of [false,true]) {
        const {a,tick,wait,fires} = duel(combo);
        tick("KeyJ");
        wait(duration-1);
        tick("-KeyJ",...again ? ["KeyJ"] : []);
        assert.ok(Math.abs(a.charge-(again ? a.chargePerTick : 0))<1e-9);
        wait(18);
        const expected = ["main_shot"];
        if (duration===90) expected.push("charge_shot");
        else if (again) expected.push("main_shot");
        assert.deepEqual(fires,expected);
      }
    });
  }
}

test("Alpha touch re-press starts a fresh hold and releases the completed CS",()=>{
  const {a,keys,tick,wait} = duel();
  keys.touchDown("main_shot",1);
  tick();
  wait(89);
  keys.touchUp("main_shot",1);
  keys.touchDown("main_shot",2);
  tick();
  assert.equal(a.move?.move_id,"charge_shot");
  assert.ok(Math.abs(a.charge-a.chargePerTick)<1e-9);
});

test("Alpha A+C upgrades through +2, then jump leaves charge intact",()=>{
  for (const delay of [0,1,2,3]) {
    const {a,tick,wait} = duel();
    if (delay) {
      tick("KeyJ");
      wait(delay-1);
    }
    tick(...delay ? ["Space"] : ["KeyJ","Space"]);
    assert.equal(a.move?.move_id,delay<=2 ? "special_shot" : "main_shot");
    assert.ok(Math.abs(a.charge-(delay<=2 ? 0 : 4*a.chargePerTick))<1e-9);
  }
});

test("A second trigger carrying the hold prevents an accidental CS release",()=>{
  const {a,keys,tick,wait} = duel();
  tick("KeyJ");
  keys.touchDown("main_shot",1);
  wait(89);
  assert.equal(tick("-KeyJ","KeyJ").releaseShot,false);
  assert.equal(a.charge,60);
  keys.touchUp("main_shot",1);
  tick("-KeyJ");
  assert.equal(a.move?.move_id,"charge_shot");
});

test("Alpha lateral rail breaks tracking immediately on K and at +2 on A+C",()=>{
  for (const shot of [["KeyK"],["KeyJ","Space"]]) {
    const {a,tick,wait} = duel();
    tick("KeyD",...shot,"-KeyD");
    if (shot.length===2) {
      assert.equal(a.trackEpoch,0);
      wait(1);
      assert.equal(a.trackEpoch,0);
      wait(1);
    }
    assert.equal(a.trackEpoch,1);
    assert.equal(a.move?.variant,"alphaRail_side");
  }
});

test("Alpha retreat volley accepts buffered main at +26 through +49",()=>{
  for (const delay of [25,26,34,49,50]) {
    const {a,tick,wait,fires} = duel();
    tick("KeyU");
    wait(delay-1);
    tick("KeyJ");
    wait(55-delay);
    assert.equal(fires.filter(id=>id==="special_melee").length,4);
    if (delay===25) assert.equal(a.move,null);
    else if (delay===50) assert.equal(a.move?.move_id,"main_shot");
    else assert.equal(a.move?.variant,"alphaStormDerive");
  }
});

test("Alpha BD and rifle together or one tick apart in BD-first order start rifle at +2",()=>{
  for (const delay of [0,1,2]) {
    const {a,tick,fires,wait} = duel();
    for (let i=0;i<=2;i++) {
      tick(...i===0 ? ["Comma"] : [],...i===delay ? ["KeyJ"] : []);
      assert.equal(a.move?.move_id,i===2 ? "main_shot" : undefined);
    }
    wait(12);
    assert.deepEqual(fires,["main_shot"]);
  }
});

test("Alpha rifle into BD at +10 cancels before fire, +11 preserves the round",()=>{
  for (const delay of [10,11]) {
    const {tick,wait,fires} = duel();
    tick("KeyJ");
    wait(delay-1);
    tick("Comma");
    wait(12);
    assert.deepEqual(fires,delay===10 ? [] : ["main_shot"]);
  }
});
