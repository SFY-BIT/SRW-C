import { defineShot } from "./exvs-unit-schema.js";

const railViolet = [0.58, 0.68, 1.0, 1.0];

/**
 * Franz-Alpha sub weapon: Heavy railgun sliding-stop shot (`sub_shot`).
 */
export function franzAlphaSubShot() {
  return defineShot("sub_shot", {
    name: "重型磁轨步枪",
    ammo_max: 2,
    ammo_recover_ticks: 255,
    cooldown_ticks: 26,
    is_ashidome: true,
    ashidomeSlide: 0.935,
    noStepCancel: true,
    startup_ticks: 12,
    active_ticks: 4,
    recovery_ticks: 20,
    damage: 94,
    down_value: 100,
    launch_speed: 4.8,
    knockback_speed_mps: 20,
    hitstun_ticks_override: 32,
    stun_kind: "heavy",
    shot_push_mps: 8.5,
    projectile_visual_style: "rail_slug",
    projectile_initial_speed_mps: 44,
    projectile_accel_start_ticks: 2,
    projectile_accel_mps2: 45,
    projectile_max_speed_mps: 64,
    projectile_speed_mps: 56,
    projectile_range_m: 64,
    projectile_radius_m: 0.46,
    red_lock_range_m: 38,
    homing_turn_rate_rad_per_sec: 1.10,
    homing_pitch_rate_rad_per_sec: 0.80,
    homing_end_ticks: 28,
    homing_max_angle_rad: 0.32,
    visual_color: railViolet,
    note: "足止高惯性停止的重型磁轨步枪直瞄狙击，命中一发强制倒地。可由主射取消接续；除 BD 与 S 觉外不可取消。",
  });
}
