import { Vector3 } from "three";
import {
  defineMelee,
  defineMeleeBranch,
  defineShot,
  defineUnit,
  validateUnitSchema,
} from "./exvs-unit-schema.js";
import { diskTouches } from "./projectile-contact.js";
import { registerUnitHooks } from "./unit-hooks.js";

// 丁吉尔苏（Dingirsu, the Orcust of the Evening Star）作者源与机制钩子。
// 参考来源：EXVS 2500 Cost 锡蒙力（Kimaris）与骑士高达（Knight Gundam）。

export const DINGIRSU_ENHANCE_INIT_COOLDOWN = 720; // 开局冷却 12 秒
export const DINGIRSU_ENHANCE_DURATION = 720;      // 强化持续 12 秒
export const DINGIRSU_ENHANCE_RELOAD = 1200;       // 结束后再充能 20 秒
export const DINGIRSU_ENHANCE_SPEAR_AMMO = 3;      // 强化状态下特射备弹 3 发
export const DINGIRSU_GROUND_TECH_HEIGHT_M = 4.5;  // 特射接地判定的最大离地高度

const goldWave = [1.0, 0.82, 0.28, 1.0];
const cyanBeam = [0.22, 0.88, 1.0, 1.0];
const orcustViolet = [0.66, 0.44, 1.0, 1.0];

// 后格斗：挑到空中后插在骑枪上上下突刺，维持一段时间后强制 down（3 段演武）。
function backGrapple(chainStep = 1, chainLength = 3) {
  const slam = defineMeleeBranch("finish", {
    move_id: "melee_3",
    variant: "dingirsuGrappleSlam",
    name: "宵星坠落·强制击倒",
    meleePose: "melee_3",
    startup_ticks: 7,
    active_ticks: 8,
    recovery_ticks: 24,
    melee_lunge_speed: 33,
    melee_lunge_max_range_m: 16,
    melee_hitbox_forward_m: 1.55,
    melee_hitbox_radius_m: 1.25,
    travel: { limit: 6.0, exit: -1.1, arc: 0, start: 1.0, end: 0.2 },
    followHeight: true,
    launch_speed: 6.5,
    damage: 65,
    down_value: 100,
    damage_correction_per_hit_pct: 12,
    hitstop_ticks_override: 9,
    hitstun_ticks_override: 28,
    cancel_window_start: 0,
    cancel_window_end: 0,
  });

  const lift = defineMeleeBranch("front", {
    move_id: "melee_2",
    variant: "dingirsuGrappleLift",
    name: "宵星上挑·穿刺滞留",
    meleePose: "melee_2",
    startup_ticks: 6,
    active_ticks: 21,
    recovery_ticks: 18,
    melee_lunge_speed: 32,
    melee_lunge_max_range_m: 16,
    melee_hitbox_forward_m: 1.72,
    melee_hitbox_radius_m: 1.42,
    melee_rehit_interval_ticks: 4,
    travel: { limit: 4.5, exit: 0, arc: 0, start: 0.95, end: 0.25 },
    followHeight: true,
    launch_speed: 3.4,
    damage: 16,
    down_value: 4,
    damage_correction_per_hit_pct: 6,
    hitstop_ticks_override: 1,
    hitstun_ticks_override: 40,
    cancel_window_start: 16,
    cancel_window_end: 36,
    chainStep: chainStep + 1,
    chainLength: Math.max(chainLength, chainStep + 2),
    nextMelee: { ...slam, chainStep: chainStep + 2, chainLength: Math.max(chainLength, chainStep + 2) },
  });

  return defineMeleeBranch("back", {
    move_id: "melee",
    variant: "dingirsuGrappleHold",
    name: "宵星抓取",
    meleePose: "melee_3",
    startup_ticks: 8,
    active_ticks: 10,
    recovery_ticks: 20,
    melee_lunge_speed: 32,
    melee_lunge_max_range_m: 16,
    melee_hitbox_forward_m: 1.60,
    melee_hitbox_radius_m: 1.28,
    hopHeight: 1.4,
    travel: { limit: 6.5, exit: -0.6, arc: 0, start: 1.05, end: 0.25 },
    followHeight: true,
    launch_speed: 8.6,
    damage: 32,
    down_value: 16,
    damage_correction_per_hit_pct: 12,
    hitstop_ticks_override: 6,
    hitstun_ticks_override: 44,
    cancel_window_start: 9,
    cancel_window_end: 28,
    chainStep,
    chainLength: Math.max(chainLength, chainStep + 2),
    nextMelee: lift,
  });
}

function lanceFinish(chainStep = 3, chainLength = 3) {
  return defineMeleeBranch("finish", {
    move_id: "melee_3",
    chainStep,
    chainLength,
    name: "宵星突贯·终结刺",
    meleePose: "melee_3",
    startup_ticks: 9,
    active_ticks: 8,
    recovery_ticks: 22,
    melee_lunge_speed: 34,
    melee_lunge_max_range_m: 18,
    melee_hitbox_forward_m: 1.65,
    melee_hitbox_radius_m: 1.22,
    travel: { limit: 7.4, exit: -1.1, arc: 0, start: 1.08, end: 0.25 },
    followHeight: true,
    launch_speed: 5.4,
    damage: 92,
    down_value: 100,
    damage_correction_per_hit_pct: 12,
    hitstop_ticks_override: 9,
    hitstun_ticks_override: 26,
    cancel_window_start: 0,
    cancel_window_end: 0,
  });
}

function sideLanceChain(side) {
  const dir = side > 0 ? "left" : "right";
  const second = defineMeleeBranch(side > 0 ? "right" : "left", {
    move_id: "melee_2",
    name: "回马横扫",
    meleePose: "melee_2",
    startup_ticks: 7,
    active_ticks: 10,
    recovery_ticks: 18,
    melee_lunge_speed: 33,
    melee_lunge_max_range_m: 18,
    melee_hitbox_forward_m: 1.55,
    melee_hitbox_radius_m: 1.2,
    travel: { limit: 6.8, exit: -1.2, side: -side * 0.95, arc: -side * 0.45, start: 0.95, end: 0.22 },
    followHeight: true,
    damage: 60,
    down_value: 18,
    damage_correction_per_hit_pct: 12,
    hitstop_ticks_override: 5,
    hitstun_ticks_override: 28,
    cancel_window_start: 14,
    cancel_window_end: 28,
    chainStep: 2,
    chainLength: 3,
    nextMelee: lanceFinish(3, 3),
    nextMeleeBranches: { back: backGrapple(3, 5) },
  });

  return defineMeleeBranch(dir, {
    name: side > 0 ? "左绕枪扫" : "右绕枪扫",
    meleePose: side > 0 ? "melee" : "melee_2",
    startup_ticks: 8,
    active_ticks: 12,
    recovery_ticks: 19,
    melee_lunge_speed: 33.5,
    melee_lunge_max_range_m: 18,
    melee_hitbox_forward_m: 1.55,
    melee_hitbox_radius_m: 1.2,
    startupStrafe: side * 1.8,
    travel: { limit: 12.0, exit: 2.0, arc: side * 1.15, start: 1.15, end: 0.35 },
    damage: 58,
    down_value: 18,
    damage_correction_per_hit_pct: 20,
    hitstop_ticks_override: 5,
    hitstun_ticks_override: 29,
    cancel_window_start: 16,
    cancel_window_end: 31,
    chainStep: 1,
    chainLength: 3,
    nextMelee: second,
    nextMeleeBranches: { back: backGrapple(2, 4) },
  });
}

// 特格第二段：更高速度、不带盾的冲锋突刺，一发强制倒地（常态 125 / 强化 150）。
function lanceChargeDerive() {
  return {
    variant: "dingirsuLanceCharge",
    name: "破阵冲锋",
    no_ammo_cost: false,
    ammo_max: 3,
    ammo_recover_ticks: 240,
    cooldown_ticks: 18,
    frontShieldGuard: false,
    shield_radius_m: 0,
    startup_ticks: 6,
    active_ticks: 18,
    recovery_ticks: 24,
    rush_distance_m: 16,
    rush_speed_mps: 56,
    stop_on_contact: true,
    melee_hitbox_forward_m: 1.75,
    melee_hitbox_radius_m: 1.28,
    damage: 125,
    down_value: 100,
    launch_speed: 5.5,
    knockback_speed_mps: 18,
    damage_correction_per_hit_pct: 12,
    hitstop_ticks_override: 10,
    hitstun_ticks_override: 32,
    melee_followup: "",
    cancel_window_start: 0,
    cancel_window_end: 0,
    cancel_routes: [],
    visual_color: orcustViolet,
    note: "特格第一段中消耗 1 发弹药派生：不带盾的高速长枪冲锋突刺，命中高伤并一发强制倒地（强化形态伤害提高）。",
  };
}

// 后＋特射：开局冷却、持续强化（背部金光与音符），仅可 BD 取消。
function enhanceBranch() {
  return {
    move_id: "special_shot",
    input: "back",
    name: "奏鸣解放",
    variant: "dingirsuEnhance",
    no_ammo_cost: true,
    ammo_max: 0,
    ammo_recover_ticks: 0,
    cooldown_ticks: 0,
    rapidLanding: false,
    rapidLandingKeepMove: false,
    is_ashidome: true,
    noStepCancel: true,
    startup_ticks: 14,
    active_ticks: 6,
    recovery_ticks: 18,
    damage: 0,
    down_value: 0,
    enhanceDurationTicks: DINGIRSU_ENHANCE_DURATION,
    enhancedSpecialAmmo: DINGIRSU_ENHANCE_SPEAR_AMMO,
    cancel_window_start: 0,
    cancel_window_end: 0,
    cancel_routes: [],
    visual_color: goldWave,
    note: "后＋特射：开局冷却 12 秒。进入强化形态，背部展开黑金螺旋格栅。主射弹体扩大、特格二段伤害提高、特射备弹增至 3 发。可由主射取消进入，仅可 BD 取消。",
  };
}

export function dingirsuDefinition() {
  const def = defineUnit({
    character_id: "dingirsu",
    aiProfile: {
      gun: ["*", "mid", 0.96],
      blade: ["*", "melee", 1.08],
      special: ["if", ["and", ["<", "distance", 34], [">", "distance", 6]], 1.16, 0.45],
      dash: ["if", ["<", "distance", 22], 1.18, 0.3],
    },
    display_name: "Dingirsu · 丁吉尔苏",
    isMecha: true,
    noChargeShot: true,
    cost: 2500,
    hp_max: 660,
    boost_max: 242,
    move_speed_ground: 5.5,
    move_speed_air: 6.1,
    awaken_type: "assault",
    awaken_max: 100,
    awaken_duration_ticks: 600,
    red_lock_range_m: 38,
    red_lock_melee_range_m: 36,
    visual_color: goldWave,
    npr_rim_color: [0.98, 0.84, 0.38, 1.0],
    npr_shadow_tint: [0.22, 0.20, 0.30, 1.0],
    physics: {
      bdCruiseScale: 3.60,
      climbMaxSpeed: 8.1,
      meleeTurnRateRad: 0.36,
    },
    moves: {
      main_shot: defineShot("main_shot", {
        name: "宵星震波",
        variant: "dingirsuCone",
        is_ashidome: true,
        walk_fire: false,
        startup_ticks: 14,
        active_ticks: 5,
        recovery_ticks: 20,
        cooldown_ticks: 12,
        ammo_max: 6,
        ammo_recover_ticks: 150,
        damage: 66,
        damage_correction_per_hit_pct: 30,
        down_value: 34,
        hitstun_ticks_override: 52,
        projectile_speed_mps: 46,
        projectile_range_m: 32,
        projectile_radius_m: 0.27,
        cone_start_radius_m: 0.27,
        front_radius_m: 1.35,
        red_lock_range_m: 34,
        homing_turn_rate_rad_per_sec: 0,
        homing_pitch_rate_rad_per_sec: 0,
        homing_end_ticks: 0,
        homing_max_angle_rad: 0,
        muzzle_port: { side: -0.26, height: 1.08, reach: 1.15 },
        projectile_visual_style: "dingirsu_cone",
        visual_color: goldWave,
        cancel_window_start: 18,
        cancel_window_end: 36,
        cancel_routes: ["sub_shot", "special_shot"],
        note: "足止向前发射骑枪状的锥形冲击波。强化状态下弹体扩大，可取消接副射或特射（含后特射）。",
      }),

      // 无 CS：第二栏（原 CS 槽）专用于展示后＋特射「奏鸣解放」的冷却与强化剩余时间。
      charge_shot: {
        move_id: "charge_shot",
        animation_name: "special_shot",
        authoredTiming: true,
        hudOnly: true,
        no_ammo_cost: true,
        ammo_max: 0,
        ammo_recover_ticks: 0,
        cooldown_ticks: 0,
        startup_ticks: 14,
        active_ticks: 6,
        recovery_ticks: 18,
        damage: 0,
        down_value: 0,
        variant: "dingirsuEnhance",
        name: "奏鸣解放",
        enhanceDurationTicks: DINGIRSU_ENHANCE_DURATION,
        enhanceInitCooldownTicks: DINGIRSU_ENHANCE_INIT_COOLDOWN,
        enhanceReloadTicks: DINGIRSU_ENHANCE_RELOAD,
        visual_size_scale: 1,
        visual_color: goldWave,
        burst_alt_visual_color: [0, 0, 0, 0],
        cancel_window_start: 0,
        cancel_window_end: 0,
        cancel_routes: [],
        note: "后＋特射：开局冷却 12 秒。进入强化形态，背部展开黑金螺旋格栅。主射弹体扩大、特格二段伤害提高、特射备弹增至 3 发。可由主射取消进入，仅可 BD 取消。",
      },

      sub_shot: defineShot("sub_shot", {
        name: "灵视射线",
        variant: "dingirsuFaceBeam",
        is_ashidome: true,
        startup_ticks: 11,
        active_ticks: 4,
        recovery_ticks: 20,
        cooldown_ticks: 18,
        ammo_max: 2,
        ammo_recover_ticks: 210,
        damage: 105,
        down_value: 50,
        stun_kind: "heavy",
        hitstun_ticks_override: 66,
        projectile_speed_mps: 72,
        projectile_range_m: 60,
        projectile_radius_m: 0.42,
        red_lock_range_m: 40,
        homing_turn_rate_rad_per_sec: 0.65,
        homing_pitch_rate_rad_per_sec: 0.45,
        homing_end_ticks: 20,
        homing_max_angle_rad: 0.24,
        muzzle_port: { side: 0, height: 1.72, reach: 0.14 },
        projectile_visual_style: "dingirsu_face_beam",
        visual_color: cyanBeam,
        cancel_window_start: 13,
        cancel_window_end: 32,
        cancel_routes: ["special_shot", "special_melee"],
        note: "从面甲发射纤细的高速青蓝射束（強よろけ）。可由主射取消进入，也可取消接特射或特格。",
      }),

      special_shot: defineShot("special_shot", {
        name: "冥府裂矛",
        variant: "dingirsuGroundSpear",
        is_ashidome: true,
        noStepCancel: true,
        rapidLanding: true,
        rapidLandingKeepMove: true,
        fastFallSpeed: -54,
        groundTechMaxHeightM: DINGIRSU_GROUND_TECH_HEIGHT_M,
        startup_ticks: 14,
        active_ticks: 22,
        recovery_ticks: 20,
        cooldown_ticks: 16,
        ammo_max: 1,
        ammo_recover_ticks: 240,
        damage: 86,
        down_value: 34,
        launch_speed: 5.2,
        hitstun_ticks_override: 44,
        spear_count: 7,
        spear_spacing_m: 3.4,
        spear_interval_ticks: 3,
        spear_radius_m: 1.15,
        spear_height_m: 3.4,
        projectile_speed_mps: 0,
        projectile_range_m: 26,
        projectile_radius_m: 1.15,
        red_lock_range_m: 36,
        homing_turn_rate_rad_per_sec: 0,
        homing_pitch_rate_rad_per_sec: 0,
        homing_end_ticks: 0,
        homing_max_angle_rad: 0,
        muzzle_port: { side: -0.22, height: 0.25, reach: 0.85 },
        visual_color: orcustViolet,
        cancel_window_start: 0,
        cancel_window_end: 0,
        cancel_routes: [],
        branches: [enhanceBranch()],
        note: "将长矛插入地面，向前伸出一纵列长矛。可取消主射，仅可被 BD 取消；空中使用会迅速回到地面，低空（<=4.5m）具备接地判定回复 Boost，高空回地面但不接地。",
      }),

      special_melee: {
        move_id: "special_melee",
        animation_name: "special_melee",
        authoredTiming: true,
        variant: "dingirsuShieldRush",
        name: "圣盾突进",
        startup_ticks: 9,
        active_ticks: 21,
        recovery_ticks: 18,
        cooldown_ticks: 0,
        ammo_max: 3,
        ammo_recover_ticks: 240,
        is_ashidome: true,
        frontShieldGuard: true,
        shield_radius_m: 1.35,
        rush_distance_m: 14,
        rush_speed_mps: 40,
        stop_on_contact: true,
        melee_hitbox_forward_m: 1.65,
        melee_hitbox_radius_m: 1.25,
        red_lock_range_m: 34,
        damage: 65,
        down_value: 24,
        launch_speed: 2.8,
        damage_correction_per_hit_pct: 15,
        lifesteal_pct: 0,
        hitstop_ticks_override: 7,
        hitstun_ticks_override: 38,
        melee_followup: "hit",
        bufferCancelRoutes: true,
        cancel_window_start: 10,
        cancel_window_end: 34,
        cancel_routes: ["special_melee"],
        confirmedCancelRoutes: ["special_melee", "melee"],
        cancel_derive: {
          special_melee: lanceChargeDerive(),
        },
        visual_size_scale: 1,
        visual_color: goldWave,
        burst_alt_visual_color: [0, 0, 0, 0],
        note: "3 发弹舱。第一段举盾前冲突刺（正面防盾），命中后可接格斗；突刺中再按特格消耗 1 弹派生第二段无盾高速高伤突刺（一发倒地）。",
      },

      melee: defineMelee({
        name: "宵星连刺",
        startup_ticks: 9,
        active_ticks: 6,
        recovery_ticks: 16,
        melee_lunge_speed: 33,
        melee_lunge_max_range_m: 18,
        melee_lunge_stop_distance_m: 1.25,
        melee_hitbox_forward_m: 1.6,
        melee_hitbox_radius_m: 1.2,
        damage: 62,
        down_value: 18,
        damage_correction_per_hit_pct: 20,
        hitstop_ticks_override: 5,
        hitstun_ticks_override: 30,
        cancel_window_start: 11,
        cancel_window_end: 26,
        nextMeleeBranches: { back: backGrapple(2, 4) },
        branches: {
          front: defineMeleeBranch("front", {
            name: "骑枪直贯",
            meleePose: "melee_2",
            startup_ticks: 8,
            active_ticks: 10,
            recovery_ticks: 18,
            melee_lunge_speed: 34,
            melee_lunge_max_range_m: 18,
            melee_hitbox_forward_m: 1.65,
            melee_hitbox_radius_m: 1.2,
            travel: { limit: 12.0, exit: -1.1, arc: 0, start: 1.15, end: 0.25 },
            launch_speed: 3.6,
            damage: 68,
            down_value: 22,
            damage_correction_per_hit_pct: 20,
            hitstop_ticks_override: 6,
            hitstun_ticks_override: 38,
            cancel_window_start: 14,
            cancel_window_end: 30,
            chainStep: 1,
            chainLength: 2,
            nextMelee: lanceFinish(2, 2),
            nextMeleeBranches: { back: backGrapple(2, 4) },
          }),
          left: sideLanceChain(1),
          right: sideLanceChain(-1),
          back: backGrapple(1, 3),
          bd: defineMeleeBranch("bd", {
            name: "神枪疾驰突刺",
            meleePose: "melee_2",
            startup_ticks: 8,
            active_ticks: 12,
            recovery_ticks: 19,
            melee_lunge_speed: 37,
            melee_lunge_max_range_m: 22,
            melee_hitbox_forward_m: 1.7,
            melee_hitbox_radius_m: 1.25,
            travel: { limit: 14.5, exit: -1.1, arc: 0, start: 1.2, end: 0.3 },
            launch_speed: 3.8,
            damage: 70,
            down_value: 22,
            damage_correction_per_hit_pct: 18,
            hitstop_ticks_override: 6,
            hitstun_ticks_override: 34,
            cancel_window_start: 14,
            cancel_window_end: 30,
            chainStep: 1,
            chainLength: 2,
            nextMelee: lanceFinish(2, 2),
            nextMeleeBranches: { back: backGrapple(2, 4) },
          }),
        },
      }),

      melee_2: defineMeleeBranch("neutral", {
        move_id: "melee_2",
        meleeBranch: undefined,
        name: "骑枪乱舞",
        meleePose: "melee_2",
        startup_ticks: 7,
        active_ticks: 6,
        recovery_ticks: 17,
        melee_lunge_speed: 33,
        melee_lunge_max_range_m: 18,
        melee_hitbox_forward_m: 1.6,
        melee_hitbox_radius_m: 1.2,
        damage: 68,
        down_value: 22,
        damage_correction_per_hit_pct: 15,
        hitstop_ticks_override: 6,
        hitstun_ticks_override: 32,
        cancel_window_start: 9,
        cancel_window_end: 24,
        nextMeleeBranches: { back: backGrapple(3, 5) },
      }),

      melee_3: defineMeleeBranch("neutral", {
        move_id: "melee_3",
        meleeBranch: undefined,
        name: "宵星破阵刺",
        meleePose: "melee_3",
        startup_ticks: 9,
        active_ticks: 7,
        recovery_ticks: 22,
        melee_lunge_speed: 34,
        melee_lunge_max_range_m: 18,
        melee_hitbox_forward_m: 1.65,
        melee_hitbox_radius_m: 1.25,
        launch_speed: 4.8,
        damage: 95,
        down_value: 100,
        damage_correction_per_hit_pct: 15,
        hitstop_ticks_override: 9,
        hitstun_ticks_override: 28,
        cancel_window_start: 0,
        cancel_window_end: 0,
      }),
    },
  });

  const errors = validateUnitSchema(def);
  if (errors.length) {
    throw new Error(`Invalid Dingirsu unit schema: ${errors.join("; ")}`);
  }
  return def;
}

function reloadEnhancedSpecialShot(a) {
  const spec = a.kit.special_shot;
  const r = a.ammo?.special_shot;
  if (!spec || !r || r.n < spec.ammo_max || r.n >= DINGIRSU_ENHANCE_SPEAR_AMMO) return;
  const ticks = spec.ammo_recover_ticks || 240;
  r.reload += a.awake ? 1.15 : 1;
  if (r.reload >= ticks) {
    r.n++;
    r.reload = 0;
  }
}

registerUnitHooks("dingirsu", {
  resetUnit(a) {
    a.dingirsuEnhanceCooldown = DINGIRSU_ENHANCE_INIT_COOLDOWN;
    a.dingirsuEnhanceCooldownMax = DINGIRSU_ENHANCE_INIT_COOLDOWN;
    a.dingirsuEnhanceTicks = 0;
    a.dingirsuGroundTech = false;
    a.dingirsuSpearCastHeight = 0;
    a.dingirsuSpearWasAir = false;
  },
  canUseMove(a, m) {
    if (m?.variant === "dingirsuEnhance") {
      return a.dingirsuEnhanceCooldown <= 0 && a.dingirsuEnhanceTicks <= 0;
    }
  },
  spendUnitMove(a, m) {
    if (m?.variant === "dingirsuEnhance") {
      a.dingirsuEnhanceTicks = m.enhanceDurationTicks ?? DINGIRSU_ENHANCE_DURATION;
      if (a.ammo?.special_shot) {
        a.ammo.special_shot.n = m.enhancedSpecialAmmo ?? DINGIRSU_ENHANCE_SPEAR_AMMO;
        a.ammo.special_shot.reload = 0;
        a.ammo.special_shot.cd = 0;
      }
    }
  },
  tickUnit(w, a) {
    if (a.dingirsuEnhanceTicks > 0) {
      a.dingirsuEnhanceTicks--;
      reloadEnhancedSpecialShot(a);
      if (a.dingirsuEnhanceTicks === 0) {
        a.dingirsuEnhanceCooldown = DINGIRSU_ENHANCE_RELOAD;
        a.dingirsuEnhanceCooldownMax = DINGIRSU_ENHANCE_RELOAD;
        if (a.ammo?.special_shot) {
          a.ammo.special_shot.n = Math.min(a.ammo.special_shot.n, a.kit.special_shot.ammo_max);
          if (a.ammo.special_shot.n >= a.kit.special_shot.ammo_max) a.ammo.special_shot.reload = 0;
        }
      }
    } else if (a.dingirsuEnhanceCooldown > 0) {
      a.dingirsuEnhanceCooldown--;
    }

    if (a.move?.variant === "dingirsuGroundSpear") {
      const floor = w.terrain.height?.(a.pos, a.pos) || 0;
      if (a.dingirsuSpearCastHeight === null) {
        a.dingirsuSpearCastHeight = Math.max(0, (a.dingirsuSpearStartY ?? a.pos.y) - floor);
      }
      if (!a.ground && a.frame >= a.move.startup_ticks - 1) {
        a.pos.y = floor;
        a.vel.y = 0;
      }
    }
  },
  transformMove(a, move) {
    if (a.dingirsuEnhanceTicks <= 0) return move;
    if (move.variant === "dingirsuCone") {
      return {
        ...move,
        cone_start_radius_m: 0.34,
        front_radius_m: 1.90,
      };
    }
    if (move.variant === "dingirsuLanceCharge") {
      return {
        ...move,
        damage: 150,
      };
    }
    return move;
  },
  moveVariants: {
    dingirsuCone: {
      release(w, a, b, m, svc) {
        const port = m.muzzle_port ?? { side: -0.26, height: 1.08, reach: 1.15 };
        const pos = svc.muzzle(w, a, port.side, port.height, port.reach);
        const { dir } = svc.aim(a, b, m, pos);
        const startRadius = m.cone_start_radius_m ?? m.projectile_radius_m;
        w.weapons.push({
          type: "dingirsuCone",
          a,
          b,
          m,
          pos: pos.clone(),
          origin: pos,
          dir,
          limit: m.projectile_range_m ?? 32,
          speed: m.projectile_speed_mps ?? 46,
          distance: 0,
          startRadius,
          radius: startRadius,
          maxRadius: m.front_radius_m,
          age: 0,
          victims: new Set(),
          damageScale: a.shotDamageScale,
        });
        w.emit("fire", a, { move: m, pos: pos.clone(), color: m.visual_color });
      },
    },
    dingirsuGroundSpear: {
      beforeStart(a) {
        a.dingirsuSpearStartY = a.pos.y;
        a.dingirsuSpearCastHeight = null;
        a.dingirsuSpearWasAir = !a.ground;
        a.dingirsuGroundTech = false;
      },
      onLand(w, a, m) {
        const floor = w.terrain.height?.(a.pos, a.pos) || 0;
        if (a.dingirsuSpearCastHeight === null) {
          a.dingirsuSpearCastHeight = Math.max(0, (a.dingirsuSpearStartY ?? a.pos.y) - floor);
        }
        if (a.dingirsuSpearCastHeight <= (m.groundTechMaxHeightM ?? DINGIRSU_GROUND_TECH_HEIGHT_M)) {
          a.boost = a.def.boost_max;
          a.hot = false;
          a.land = 0;
          a.dingirsuGroundTech = true;
          w.emit("boostRecover", a);
        } else {
          a.dingirsuGroundTech = false;
        }
      },
      onEnd(w, a) {
        if (a.dingirsuSpearWasAir && !a.dingirsuGroundTech && a.ground && !a.land) {
          a.land = 16;
          a.landingLength = 16;
        }
      },
      release(w, a, b, m, svc) {
        const floor = w.terrain.height?.(a.pos, a.pos) || 0;
        const origin = new Vector3(a.pos.x, floor, a.pos.z);
        const { dir } = svc.aim(a, b, m, origin);
        dir.y = 0;
        if (dir.lengthSq() < 1e-6) dir.copy(a.face).setY(0);
        dir.normalize();
        w.weapons.push({
          type: "dingirsuSpearLine",
          a,
          b,
          m,
          origin,
          pos: origin.clone(),
          dir,
          age: 0,
          count: m.spear_count ?? 7,
          spacing: m.spear_spacing_m ?? 3.4,
          interval: m.spear_interval_ticks ?? 3,
          radius: m.spear_radius_m ?? 1.15,
          height: m.spear_height_m ?? 3.4,
          blockedAt: Infinity,
          victims: new Set(),
          damageScale: a.shotDamageScale,
        });
        w.emit("fire", a, { move: m, pos: origin.clone(), color: m.visual_color });
      },
    },
    dingirsuEnhance: {
      release(w, a, _b, m) {
        w.emit("active", a, { move: m, color: m.visual_color });
      },
    },
  },
  weaponTypes: {
    dingirsuCone: {
      advance(w, s, _t, svc) {
        const { a, m } = s;
        const previous = s.distance;
        const contact = {};
        const step = Math.min(s.limit - previous, s.speed / 60);
        const travel = w.terrain.clip?.(s.pos, s.dir, step, contact) ?? step;
        s.distance = previous + travel;
        s.pos.copy(s.origin).addScaledVector(s.dir, s.distance);
        s.radius = s.startRadius + (s.maxRadius - s.startRadius) * Math.sqrt(s.distance / s.limit);
        for (const enemy of w.shotTargets(a)) {
          if (s.victims.has(enemy) || enemy.dead || !enemy.hp) continue;
          if (!diskTouches(s.pos, s.dir, s.radius, s.distance - previous, 0.1 * s.radius, enemy) ||
              !svc.splashVisible(w, s.origin, enemy)) continue;
          s.victims.add(enemy);
          w.hit(a, enemy, m, "wave", s.dir, s.damageScale);
        }
        svc.damageCover(w, a, contact.box, m.damage * s.damageScale);
        return !contact.box && travel === step && s.distance < s.limit - 1e-8;
      },
    },
    dingirsuSpearLine: {
      advance(w, s, t, svc) {
        const { a, m } = s;
        if (t % s.interval === 0) {
          const idx = Math.floor(t / s.interval);
          if (idx < s.count) {
            const dist = 3.2 + idx * s.spacing;
            if (dist < s.blockedAt) {
              const rayOrigin = s.origin.clone().add(new Vector3(0, 0.9, 0));
              const contact = {};
              const reach = w.terrain.clip?.(rayOrigin, s.dir, dist, contact) ?? dist;
              if (contact.box || reach < dist - 0.15) {
                s.blockedAt = reach;
                svc.damageCover(w, a, contact.box, m.damage * s.damageScale);
              } else {
                const spot = s.origin.clone().addScaledVector(s.dir, dist);
                const floor = w.terrain.height?.(spot, spot) || s.origin.y;
                spot.y = floor;
                s.pos.copy(spot);
                w.emit("wave", a, { pos: spot.clone(), radius: s.radius, color: m.visual_color, move: m });
                for (const enemy of w.shotTargets(a)) {
                  if (s.victims.has(enemy) || enemy.dead || !enemy.hp) continue;
                  const dx = enemy.pos.x - spot.x;
                  const dz = enemy.pos.z - spot.z;
                  if (dx * dx + dz * dz > (s.radius + 0.42) ** 2) continue;
                  if (enemy.pos.y > floor + s.height || enemy.pos.y + 1.8 < floor) continue;
                  if (!svc.splashVisible(w, spot.clone().add(new Vector3(0, 0.6, 0)), enemy)) continue;
                  s.victims.add(enemy);
                  w.hit(a, enemy, m, "wave", s.dir, s.damageScale);
                }
              }
            }
          }
        }
        return t + 1 < (s.count - 1) * s.interval + 6;
      },
    },
  },
});
