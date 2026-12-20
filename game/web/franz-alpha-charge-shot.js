import { defineShot } from "./exvs-unit-schema.js";

const sniperAmber = [1.0, 0.62, 0.18, 1.0];

/**
 * Franz-Alpha charged primary weapon: Railgun quick snipe (`charge_shot`).
 */
export function franzAlphaChargeShot() {
  return defineShot("charge_shot", {
    variant: "alphaQuickSnipe",
    name: "磁轨·速狙",
    is_ashidome: true,
    charge_ticks: 90,
    startup_ticks: 14,
    active_ticks: 2,
    recovery_ticks: 21,
    muzzle_port: { side: -0.14, height: 1.46, reach: 1.52 },
    projectile_speed_mps: 82,
    projectile_range_m: 76,
    projectile_radius_m: 0.42,
    projectile_visual_style: "rail_slug_amber",
    visual_color: sniperAmber,
    damage: 94,
    down_value: 100,
    damage_correction_per_hit_pct: 10,
    hitstun_ticks_override: 32,
    red_lock_range_m: 38,
    homing_turn_rate_rad_per_sec: 1.45,
    homing_pitch_rate_rad_per_sec: 1.05,
    homing_end_ticks: 28,
    homing_max_angle_rad: 0.38,
    note: "长按主射 1.5 秒蓄满后松开，足止并从独立枪口射出高诱导高速磁轨速狙，命中即强制倒地。",
  });
}
