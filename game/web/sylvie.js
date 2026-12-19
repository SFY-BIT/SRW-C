import { registerUnitHooks } from "./unit-hooks.js";
import { applyCombatPacing } from "./combat-pacing.js";
import { wideGuardFaces } from "./shield.js";
// Old Harbour escort division. The shield faces the committed attack bearing.
// Alpha baseline (2026-12-05): Full Sail lasts 12 s and vents for 18 s (was 20 s).
export const PHANTOM_TICKS=12*60;
export const HEAT_TICKS=18*60;
const SAIL_WEAPON_RELOAD_TICKS=120;
// Final startup and recovery at 60 Hz. Contact and shield travel keep their active beats.
export const sylvieTiming={
  butterflyBuster:[11,24], charge_shot:[13,21], phantomBash:[8,23], mirageBird:[8,28],
  melee:[14,17], melee_2:[11,18], melee_3:[14,23], phantomLight:[4,16],
  sailWhip:[8,19], harmonica:[12,24], harmonicaRush:[12,24],
};
export const harmonicaLanes=[-3,-2,-1,0,1,2,3];
export const harmonicaPort=lane=>[lane*.21,1.19,.86];
// The crossguard and the supporting palm share the sword's vertical cutting plane.
export function sacredBladeBearing(move,frame,out){
  const drop=Math.min(1,Math.max(0,(frame-move.startup_ticks*.63)/(move.startup_ticks*.37+move.active_ticks*.48)));
  const pitch=(-.26+1.03*drop*drop*(3-2*drop))*Math.PI;
  return out.set(.035,Math.cos(pitch),Math.sin(pitch)).normalize();
}
export { wideGuardFaces as aegisFaces } from "./shield.js";
export function bypassAegis(move) {
  return !!(move?.piercesGuard || move?.blast_ticks || move?.shockwave_at==="impact");
}
const green=[.18,.95,.64,1];
function technique(move_id,frames,damage,down_value,fields) {
  const [startup_ticks,active_ticks,recovery_ticks]=frames;
  return {move_id,animation_name:move_id,startup_ticks,active_ticks,recovery_ticks,damage,down_value,visual_color:green,...fields};
}
function flameSword(id,frames,damage,down) {
  return technique(id,frames,damage,down,{melee_lunge_max_range_m:10,melee_lunge_speed:31,melee_lunge_stop_distance_m:1.42,
    melee_hitbox_forward_m:1.72,melee_hitbox_radius_m:1.22,hitstun_ticks_override:40,
    cancel_window_start:frames[0]+2,cancel_window_end:frames[0]+frames[1]+15});
}

export function sailWeapons(defaults,kit) {
  const {sub_shot:shield,special_shot:bird}=kit;
  const cannon={projectile_visual_style:"butterfly_pulse",projectile_speed_mps:48,projectile_range_m:48,
    red_lock_range_m:39,projectile_radius_m:.32,homing_turn_rate_rad_per_sec:0,homing_pitch_rate_rad_per_sec:0};
  return {
    whip:{...defaults,...technique("sub_shot",[8,13,19],108,100,{variant:"sailWhip",name:"翠焰横鞭",input:"side",
      whipReach:10,whipSweepDeg:200,whiffDashAfter:27,is_ashidome:true,knockback_speed_mps:38,
      ammo_max:shield.ammo_max,ammo_recover_ticks:SAIL_WEAPON_RELOAD_TICKS,cooldown_ticks:SAIL_WEAPON_RELOAD_TICKS,
      note:"与盾冲共用一发。由输入侧起鞭，以 10 米长鞭横扫 200°，扫中一击击倒，并将目标向外打飞。"})},
    fan:{...defaults,...technique("special_shot",[12,4,24],66,50,{variant:"harmonica",name:"七联口琴炮",is_ashidome:true,
      stagger_value:50,stun_kind:"spin",...cannon,
      ammo_max:bird.ammo_max,ammo_recover_ticks:SAIL_WEAPON_RELOAD_TICKS,cooldown_ticks:SAIL_WEAPON_RELOAD_TICKS,
      note:"七个射口同时扇射，覆盖前方横移路线。弹道在开火时固定，连中两束触发硬直并旋转击倒。"})},
    rush:{...defaults,...technique("special_melee",[12,30,24],48,34,{...cannon,variant:"harmonicaRush",name:"口琴炮冲锋散射",
      stagger_value:34,directional_dash:true,dash_direction_mode:"forward",dash_distance_m:14,is_ashidome:true,
      travel:{approach:true,limit:14,exit:-2,start:.82,end:.36},burst_count:3,burst_interval_ticks:10,
      cooldown_ticks:7*60,ammo_max:0,ammo_recover_ticks:0,
      note:"向前冲锋最多 14 米，沿起手瞄准的方向连续打出三轮七联扇射。累计命中三束触发硬直，中断冲锋也会停射。"})},
  };
}
export function fullSailKit(kit,{whip,fan,rush}) {
  const main=kit.main_shot, shield=kit.sub_shot, brace=shield.guardWindup;
  // Keep Full Sail independent of the shorter base dash and slower rifle.
  const active=brace+33;
  const lead=main.startup_ticks-8;
  return {...kit,main_shot:{...main,startup_ticks:8,recovery_ticks:main.recovery_ticks-5,
    cancel_window_start:main.cancel_window_start-lead,cancel_window_end:main.cancel_window_end-lead-5,
    cooldown_ticks:9,projectile_speed_mps:38,damage:42,stagger_value:50,damage_correction_per_hit_pct:15,down_value:main.down_value/2,pairedBuster:true},
    sub_shot:{...shield,rush_distance_m:17,rush_speed_mps:17*60/(active-brace),active_ticks:active,
      cancel_window_end:shield.cancel_window_end+active-shield.active_ticks,branch:whip,hudName:"盾冲 / 横鞭"},
    special_shot:fan,special_melee:rush};
}

function preparePacing(def,kit,ultimate,defaults,rig) {
  const sail=sailWeapons(defaults,kit);
  applyCombatPacing({...kit,...sail},ultimate,sylvieTiming,rig);
  def.phantomKit=fullSailKit(kit,sail);
}

const fan={lanes:harmonicaLanes,port:harmonicaPort};
registerUnitHooks("sylvie",{preparePacing,moveVariants:{
  phantomLight:{phantomDuration:PHANTOM_TICKS},
  harmonica:{fan}, harmonicaRush:{fan},
  phantomBash:{ward:{faces:wideGuardFaces,bypassedBy:bypassAegis,ignoreContact:true}},
}});
