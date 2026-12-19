// Game-space muzzle centres when the hip carriages are fully extended.
export const vsbrPorts = [[-.62,.96,.88],[.62,.96,.88]];
// Alpha baseline (2026-12-05): the untargetable boost lasts five seconds (was six).
export const MEPE_TICKS = 300;
// Recharge starts when the boost ends; ten seconds keeps the untargetable uptime near one third.
export const MEPE_RELOAD = 600;

function move(id,frames,damage,down,props) {
  return {move_id:id,animation_name:id,startup_ticks:frames[0],active_ticks:frames[1],
    recovery_ticks:frames[2],damage,down_value:down,visual_color:[.48,.94,1,1],...props};
}
function saber(id,frames,damage,down) {
  return move(id,frames,damage,down,{melee_lunge_max_range_m:10,melee_lunge_speed:27,
    melee_lunge_stop_distance_m:1.46,melee_hitbox_forward_m:1.85,melee_hitbox_radius_m:1.28,
    hitstun_ticks_override:34,cancel_window_start:frames[0]+2,cancel_window_end:frames[0]+frames[1]+14});
}
