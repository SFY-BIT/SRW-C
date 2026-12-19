import { defineShot } from "./exvs-unit-schema.js";

const railViolet = [0.58, 0.68, 1.0, 1.0];

function railDashBranch(input, mode, dist, name, note) {
  return {
    move_id: "special_shot",
    input,
    name,
    variant: `alphaRail_${input}`,
    is_ashidome: false,
    startupLockBreak: true,
    directional_dash: true,
    dash_direction_mode: mode,
    dash_distance_m: dist,
    fireDuringDash: true,
    dashFireDelay: 2,
    travel: { start: 1.45, end: 0.25 },
    startup_ticks: 6,
    active_ticks: 14,
    recovery_ticks: 18,
    // 分支会继承父招式的连发字段；喷射突进只打一发（第二发会把累计 Down 值推过 100，违背「击飞不倒地」）。
    burst_count: 1,
    burst_interval_ticks: 0,
    damage: 58,
    down_value: 55,
    launch_speed: 6.2,
    knockback_speed_mps: 12,
    shot_push_mps: 8.0,
    hitstun_ticks_override: 46,
    stun_kind: "heavy",
    projectile_visual_style: "rail_slug",
    projectile_initial_speed_mps: 48,
    projectile_accel_start_ticks: 2,
    projectile_accel_mps2: 40,
    projectile_max_speed_mps: 64,
    projectile_speed_mps: 56,
    projectile_range_m: 62,
    projectile_radius_m: 0.36,
    red_lock_range_m: 38,
    homing_turn_rate_rad_per_sec: 1.05,
    homing_pitch_rate_rad_per_sec: 0.75,
    homing_end_ticks: 24,
    homing_max_angle_rad: 0.32,
    visual_color: railViolet,
    cancel_window_start: 10,
    cancel_window_end: 34,
    cancel_routes: ["main_shot", "special_shot", "special_melee"],
    note,
  };
}

/**
 * Franz-Alpha special shot: Neutral 2-round burst & directional tracking-cut dash shots (`special_shot`).
 */
export function franzAlphaSpecialShot() {
  return defineShot("special_shot", {
    name: "磁轨步枪·强袭穿甲弹",
    is_ashidome: true,
    startup_ticks: 13,
    active_ticks: 4,
    recovery_ticks: 22,
    cooldown_ticks: 6,
    ammo_max: 2,
    ammo_recover_ticks: 195,
    damage: 94,
    down_value: 100,
    knockback_speed_mps: 22,
    hitstun_ticks_override: 32,
    // 特射穿甲弹
    projectile_visual_style: "rail_slug",
    projectile_speed_mps: 60,
    projectile_range_m: 64,
    projectile_radius_m: 0.46,
    // 足止 2 连发，首发命中即倒地，第二发用于补漏。
    burst_count: 2,
    burst_interval_ticks: 4,
    red_lock_range_m: 38,
    homing_turn_rate_rad_per_sec: 1.0,
    homing_pitch_rate_rad_per_sec: 0.70,
    homing_end_ticks: 26,
    homing_max_angle_rad: 0.32,
    visual_color: railViolet,
    cancel_window_start: 15,
    cancel_window_end: 34,
    cancel_routes: ["main_shot", "special_shot"],
    branches: [
      railDashBranch("front", "forward", 7.5, "前喷射·磁轨突进射", "起手切诱导并向前喷射突进，途中射出一发击飞不倒地的磁轨弹（可接主射、特射或特格取消）。"),
      railDashBranch("side", "lateral", 6.5, "横喷射·磁轨滑射", "起手切诱导并向输入侧喷射滑移，途中射出一发击飞不倒地的磁轨弹（可接主射、特射或特格取消）。"),
      railDashBranch("back", "back", 6.0, "后喷射·磁轨脱离射", "起手切诱导并向后喷射撤步，途中射出一发击飞不倒地的磁轨弹（可接主射、特射或特格取消）。"),
    ],
    note: "N为原地足止2连发强制Down磁轨炮（每发94伤，首发命中即倒地，可取消接主射或特射）；输入前后左右时起手切诱导并朝对应方向喷射突进射击（一发击飞不Down，可取消接主射、特射或特格）。",
  });
}
