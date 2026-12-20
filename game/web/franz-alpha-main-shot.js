import { defineShot } from "./exvs-unit-schema.js";

const cyanBeam = [0.22, 0.85, 1.0, 1.0];

/**
 * Franz-Alpha primary weapon: Gunblade beam rifle (`main_shot`).
 */
export function franzAlphaMainShot() {
  return defineShot("main_shot", {
    name: "复合枪刃·光束步枪",
    startup_ticks: 11,
    active_ticks: 4,
    recovery_ticks: 18,
    cooldown_ticks: 10,
    damage: 70,
    damage_correction_per_hit_pct: 30,
    down_value: 34,
    hitstun_ticks_override: 52,
    ammo_max: 6,
    ammo_recover_ticks: 180,
    walk_fire: true,
    projectile_speed_mps: 38,
    projectile_range_m: 58,
    projectile_radius_m: 0.38,
    projectile_visual_style: "gunblade_bolt",
    red_lock_range_m: 38,
    homing_turn_rate_rad_per_sec: 1.25,
    homing_pitch_rate_rad_per_sec: 0.85,
    homing_end_ticks: 28,
    homing_max_angle_rad: 0.34,
    visual_color: cyanBeam,
    cancel_window_start: 13,
    cancel_window_end: 30,
    cancel_routes: ["sub_shot", "special_shot", "special_melee"],
    note: "复合枪刃发射标准光束步枪，边走边射。可取消接入磁轨步枪、四向特射或后撤连射。",
  });
}
