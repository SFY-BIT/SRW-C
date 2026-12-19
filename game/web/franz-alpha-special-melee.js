import { defineShot } from "./exvs-unit-schema.js";

const shieldBlue = [0.30, 0.78, 1.0, 1.0];
const stormGold = [0.35, 0.92, 1.0, 1.0];

/**
 * Franz-Alpha special melee: Retreat 4-round volley (`special_melee`) and derived Storm Blast beam (`cancel_derive.main_shot`).
 */
export function franzAlphaSpecialMelee() {
  // 特格·后撤连射：后撤 12 m 的同时磁轨速射四发（同一枪口），起手切诱导。
  // 四发在招式第 12 / 19 / 26 / 33 帧出膛，射击派生窗口从第 34 帧起开放（第四发出膛之后才可取消）。
  return defineShot("special_melee", {
    move_id: "special_melee",
    name: "磁轨·后撤连射",
    variant: "alphaRetreatVolley",
    startup_ticks: 10,
    active_ticks: 28,
    recovery_ticks: 16,
    startupLockBreak: true,
    directional_dash: true,
    dash_direction_mode: "back",
    dash_distance_m: 12,
    fireDuringDash: true,
    dashFireDelay: 2,
    walk_fire: true,
    burst_count: 4,
    burst_interval_ticks: 7,
    // 四发共用一个枪口：右手磁轨低位架持（枪口前伸 1.10 m），不走默认的奇偶换边枪口。
    muzzle_port: { side: -0.34, height: 1.24, reach: 1.10 },
    projectile_speed_mps: 48,
    projectile_range_m: 70,
    projectile_radius_m: 0.42,
    projectile_visual_style: "rail_slug",
    damage: 21,
    down_value: 24,
    stagger_value: 50,
    // 四发全中合计 72 伤，后续伤害按 56% 结算。
    damage_correction_per_hit_pct: 11,
    hitstun_ticks_override: 20,
    red_lock_range_m: 38,
    homing_turn_rate_rad_per_sec: 0.80,
    homing_pitch_rate_rad_per_sec: 0.60,
    homing_end_ticks: 30,
    homing_max_angle_rad: 0.30,
    ammo_max: 1,
    ammo_recover_ticks: 420,
    cooldown_ticks: 0,
    cancel_window_start: 34,
    cancel_window_end: 50,
    cancel_routes: ["main_shot"],
    // 第四发离膛后，主射输入换成原蓄力照射，保留原照射的起手与枪口修正。
    cancel_derive: {
      main_shot: {
        name: "磁轨步枪·暴风射击",
        variant: "alphaStormDerive",
        no_ammo_cost: true,
        paceClass: "gerobi",
        walk_fire: false,
        ammo_max: 0,
        cancel_damage_mult: 1,
        is_beam: true,
        is_ashidome: true,
        fullPitchAim: true,
        noStepCancel: true,
        dashCancelAfter: 24,
        beam_count: 1,
        beam_tracks_target: true,
        beam_track_ticks: 4,
        aim_commit_tick: 7,
        beam_track_yaw_deg_per_sec: 3,
        beam_track_pitch_deg_per_sec: 36,
        beam_blocked_by_terrain: true,
        beam_length_m: 96,
        beam_extend_mps: 260,
        beam_radius_m: 0.85,
        beam_tick_interval: 4,
        beam_damage_per_tick: 34,
        shockwave_at: "impact",
        impactFx: "stormBlast",
        shockwave_radius_m: 2.0,
        shockwave_damage: 34,
        shockwave_down_value: 25,
        startup_ticks: 11,
        active_ticks: 24,
        recovery_ticks: 24,
        cancel_window_start: 35,
        cancel_window_end: 59,
        cancel_routes: [],
        damage: 136,
        // The derived beam has its own scaling even though it uses the main input.
        damage_correction_per_hit_pct: 20,
        down_value: 34,
        hitstun_ticks_override: 32,
        red_lock_range_m: 44,
        homing_end_ticks: 0,
        homing_max_angle_rad: 0,
        visual_color: stormGold,
        note: "特格第四发出膛后按主射派生。继承红锁，不消耗主射弹药。磁轨暴风照射具备全纵向枪口修正，在命中或触地时引发暴风爆炸。",
      },
    },
    visual_color: shieldBlue,
    note: "起手切诱导，后撤连射四发，每发基础伤害 21。第四发出膛后按主射可派生暴风照射，继承红锁，不消耗主射弹药。7 秒回弹。",
  });
}
