import { registerUnitHooks } from "./unit-hooks.js";
// The chronometer follows the actor's action clock, including hitstop.
export const SYNC_TICKS = 360;
// Aligned with Official 08275d5: neutral guard recovers in 2.5 seconds.
export const INTERVAL_RECOVERY = 150;

const blue = [.12,.65,1,1], red = [1,.09,.19,1], violet = [.74,.28,1,1];
function action(id, frames, damage, down, properties) {
  const [startup_ticks,active_ticks,recovery_ticks] = frames;
  return {move_id:id,animation_name:id,startup_ticks,active_ticks,recovery_ticks,
    damage,down_value:down,visual_color:blue,...properties};
}
function fist(id,frames,damage,down) {
  return action(id,frames,damage,down,{melee_lunge_max_range_m:8.5,melee_lunge_speed:30,
    melee_lunge_stop_distance_m:1.05,melee_hitbox_forward_m:1.38,melee_hitbox_radius_m:1.08,
    hitstun_ticks_override:34,cancel_window_start:frames[0]+2,cancel_window_end:frames[0]+frames[1]+13});
}

export function intervalReady(b) {
  return !b.intervalCooldown && !b.land && b.mobility!=="shieldRecovery" &&
    !b.move && !b.stun && !b.frozen && !b.down && !b.broken && !b.dead && b.hp>0;
}

export function intervalBlocks(world,a,b,move,delivery) {
  // A single lingering hitbox may touch on several frames. A blocked swing
  // cannot earn a combo confirmation or slip through the next frame.
  const contact=delivery==="contact" && a.move && !move.remoteContact && move.variant!=="twinRush";
  const previous=contact ? a.intervalContacts?.get(b.slot) : undefined;
  if (previous!==undefined && (!move.melee_rehit_interval_ticks ||
      a.frame-previous<move.melee_rehit_interval_ticks)) return true;
  if (!intervalReady(b) || !["shot","beam","contact"].includes(delivery)) return false;
  if(contact)(a.intervalContacts??=new Map()).set(b.slot,a.frame);
  b.intervalCooldown=INTERVAL_RECOVERY;
  world.emit("intervalGuard",b,{attacker:a,move,pos:b.pos.clone(),color:blue});
  return true;
}

registerUnitHooks("meridian",{blockHit:intervalBlocks});
