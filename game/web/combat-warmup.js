import {Color,Group,Vector3} from "three";
import {warmAwakeningMaterials} from "./portrait-surfaces.js";
import {weaponArt,placeWeapon} from "./weapon-art.js";
import {reflectDistrict} from "./arena-lighting.js";
import {detachedPart,chloeArmament,placeChloeArmament} from "./chloe-art.js";
import {buildPrismSight,starBead} from "./selene-fx.js";
import {vaultCrater} from "./rin-vfx.js";
import {warmWingEffects} from "./lily-wings-fx.js";
import {buildAtomicBlast} from "./atomic-blast-art.js";
import {Match} from "./combat.js";
import {dispatch,advanceWeapons} from "./weapons.js";
import {ArenaTerrain} from "./arena-terrain.js";

// The user can leave during the briefing. Poll the driver only while this
// generation owns the programs; a reset may already have deleted them.
export async function compileCombatScene(renderer,scene,camera,current,split=false) {
  // Distance and split-screen changes select shader defines at draw time.
  // Compile those variants against the live rig and district lights as well.
  scene.traverse(mesh=>{
    const defines=mesh.material?.defines;
    if (!defines?.FIGHTER_ATLAS) return;
    warmAwakeningMaterials(renderer,mesh,camera,scene,split);
    const original=defines.FIGHTER_DETAIL;
    try {
      for(const detail of [0,1]) {
        defines.FIGHTER_DETAIL=detail;
        renderer.compile(mesh,camera,scene);
      }
    } finally { defines.FIGHTER_DETAIL=original; }
  });
  renderer.compile(scene,camera);
  const ext=renderer.extensions.get("KHR_parallel_shader_compile");
  const gl=renderer.getContext(), pending=new Set(renderer.info.programs);
  while(current()) {
    if (gl.isContextLost()) throw Error("WebGL context lost during warm-up");
    for(const program of pending) {
      if(ext && !gl.getProgramParameter(program.program,ext.COMPLETION_STATUS_KHR)) continue;
      if(!gl.getProgramParameter(program.program,gl.LINK_STATUS)){
        const logs=(gl.getAttachedShaders(program.program)??[]).map(shader=>gl.getShaderInfoLog(shader)).filter(Boolean);
        throw Error(["Combat shader link failed",program.name,gl.getProgramInfoLog(program.program),...logs].filter(Boolean).join("\n"));
      }
      // r160 defers driver reflection until the first draw, even after linking.
      // Resolve both uniform and attribute locations while the briefing is up.
      program.getUniforms();
      pending.delete(program);
    }
    if(!pending.size) return true;
    await new Promise(resolve=>setTimeout(resolve,10));
  }
  return false;
}

const color = (m) => new Color().fromArray(m || [0.55, 0.9, 1]);

// Every payload the matchup can actually put in the air, built through the same
// dispatch the match uses. The authored specimens in combatWarmup only cover the
// shapes a move declares; this covers what a real cast produces, including delayed,
// nested and branch-only payloads.
function dispatchedSpecimens(group, view, data, ids, stage) {
  if (!data?.roster || !ids?.length || !stage) return;
  let world;
  try {
    world = new Match(data, ids, stage, new ArenaTerrain().setStage(stage, "warmup"));
  } catch (error) {
    console.warn("[warmup] dispatch specimens unavailable", error);
    return;
  }
  const seen = new Set();
  const add = (s) => {
    if (!s || seen.has(s)) return;
    seen.add(s);
    if (s.type === "pending" || s.type === "starScore") return;
    try {
      const model = view.models?.[s.a?.slot];
      const limb = s.type === "limb" || s.type === "horizon";
      const obj = limb ? chloeArmament(s, model) : weaponArt(s, view.floorBase);
      if (s.type === "bolt" && s.m.arc_overlay_texture && !s.m.arc_visual) {
        const seal = view.sprite("yin_yang", color(s.m.visual_color));
        seal.scale.setScalar(0.92);
        obj.add(seal);
      }
      if (limb) placeChloeArmament(obj, s, model);
      else placeWeapon(obj, s);
      group.add(obj);
    } catch (error) {
      console.warn("[warmup] skipped", s.type, s.m?.move_id, error);
    }
  };
  for (let slot = 0; slot < world.f.length; slot++) {
    const a = world.f[slot], b = a.opponent;
    const def = data.roster[ids[slot]] ?? a.def;
    const moves = new Set();
    const walk = (m) => {
      if (!m || moves.has(m)) return;
      moves.add(m);
      for (const next of [m.branch, m.followup, m.onHitRush, m.nextMelee, m.nextStage,
        ...Object.values(m.branches ?? {}), ...(m.extraBranches ?? []),
        ...Object.values(m.derived ?? {}), ...Object.values(m.nextMeleeBranches ?? {})]) walk(next);
    };
    for (const m of [...Object.values(def.moves ?? {}), ...Object.values(def.mecha ?? {}), a.ultimate]) walk(m);
    for (const m of moves) {
      if (m.hudOnly) continue;
      const collected = [];
      try {
        world.weapons.length = 0;
        const snap = () => { for (const s of world.weapons) if (!seen.has(s)) collected.push(s); };
        a.move = m; a.frame = m.startup_ticks ?? 0; a.moveSpent = true;
        a.form = m.requires_mecha_form ? 1 : 0;
        a.awake = m.ultimateName ? 120 : 0;
        a.boost = a.def.boost_max;
        a.castAxis.copy(a.face);
        dispatch(world, a, b, m);
        snap();
        for (let i = 0; i < 70; i++) { world.frame++; a.frame++; advanceWeapons(world); snap(); }
      } catch (error) {
        console.warn("[warmup] dispatch failed", m.move_id, m.variant, error);
      }
      for (const s of collected) add(s);
    }
    a.move = null;
  }
}

// Use the actual shader defines, vertex layouts and district reflection of
// this matchup. One specimen per distinct common payload, never an entire volley.
export function combatWarmup(view,{data,ids,stage}={}) {
  const definitions=(ids??[]).map(cid=>data?.roster?.[cid]).filter(Boolean);
  const group=new Group(), pos=new Vector3(), dir=new Vector3(0,0,1);
  group.visible=false;
  // Detached limbs use rigid PBR shaders. Holding a reference to each live
  // geometry variant keeps its program resident between launches and recalls.
  for(const model of view.models)
    for(const part of model.parts ?? []) group.add(detachedPart(part));
  for (const def of new Set(definitions)) {
    const seen=new Set();
    if(def.character_id==="mecha_s") group.add(warmWingEffects());
    const moves=[...Object.values(def.moves),...Object.values(def.mecha ?? {})];
    for(const m of [...moves,...moves.flatMap(m=>Object.values(m.derived ?? {}))]) {
      if(m.spiralVolley) group.add(starBead(0));
      if(m.prismVolley) group.add(buildPrismSight());
      if(m.blast_ticks) group.add(view.scene.userData.warmBlast?.() ?? buildAtomicBlast(view.floorBase));
      if(m.variant==="vaultCut") group.add(vaultCrater({pos,frame:0},0).mesh);
      if(m.variant==="bindArray") {
        group.add(weaponArt({type:"beamTail",volley:true}));
        continue;
      }
      const type=m.is_beam ? "beam" : "bolt";
      if (type==="bolt" && !(m.projectile_visual_style && m.move_id.endsWith("_shot"))) continue;
      const key=type+"/"+m.projectile_visual_style;
      if (seen.has(key)) continue;
      seen.add(key);
      group.add(weaponArt({type,m,a:{def},index:0,pos,dir,age:0,radius:.35}));
    }
  }
  dispatchedSpecimens(group,view,data,ids,stage);
  group.add(view.sprite("muzzle_05",0xffffff),view.sprite("scratch_01",0xffffff));
  // Global projectile inks survive between Views. Give the preview its own
  // material references so resetting an unfired matchup releases its programs.
  const owned=new Map();
  group.traverse(mesh=>{
    const source=mesh.material;
    if (!source?.userData.reusable) return;
    if (!owned.has(source)) {
      const material=source.clone();
      delete material.userData.reusable;
      // Material.copy drops the fields that select the compiled program and the
      // per-draw hooks, so carry them over from the shared original.
      if (source.defines) material.defines={...source.defines};
      if (source.defaultAttributeValues) material.defaultAttributeValues=source.defaultAttributeValues;
      material.onBeforeCompile=source.onBeforeCompile;
      material.customProgramCacheKey=source.customProgramCacheKey;
      material.onBeforeRender=source.onBeforeRender;
      owned.set(source,material);
    }
    mesh.material=owned.get(source);
  });
  reflectDistrict(group,view.scene.userData.districtReflection);
  return group;
}
