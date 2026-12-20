import { MIN_COMBO_RATE } from "./damage-balance.js";
export const BURST_STOP_TICKS = 48;
export const ESCAPE_RADIUS = 6, ESCAPE_GUARD_TICKS = 60;
// Legacy export kept for callers; non-relay KO uses official 30 / 9 point awards.
export const KO_AWAKENING_BONUS = Object.freeze({ 3000: 1800, 2500: 2000, 2000: 1800, 1500: 1200 });

// EXVS2 2020-08: seconds on the stock 600-tick authoring scale, boost restored as a share of capacity.
const burstProfiles = {
  assault: {halfSeconds:7, fullSeconds:17.5, halfBoost:.5, fullBoost:.8, escapeBoost:.7, escapeRetained:.7},
  blast:   {halfSeconds:7, fullSeconds:17.5, halfBoost:.3, fullBoost:.6, escapeBoost:.5, escapeRetained:.7},
  extend:  {halfSeconds:6.5, fullSeconds:16.5, halfBoost:.4, fullBoost:.7, escapeBoost:.5, escapeRetained:.4},
};

export function activateBurstResources(a, escape = false) {
  const profile = burstProfiles[a.def.awaken_type] ?? burstProfiles.assault;
  const charge = a.aw > 0 ? Math.min(1, Math.max(.5, a.aw / a.def.awaken_max)) : 1;
  a.burstFull = charge === 1;
  const seconds = a.burstFull ? profile.fullSeconds : profile.halfSeconds * 2 * charge;
  const retained = escape ? profile.escapeRetained : 1;
  const boost = escape ? profile.escapeBoost : a.burstFull ? profile.fullBoost : profile.halfBoost;
  a.burstMeter = charge * retained;
  a.burstDuration = Math.max(1, Math.round(seconds * 60 * (a.def.awaken_duration_ticks / 600) * retained));
  a.awake = a.burstDuration;
  a.aw = 0;
  a.boost = Math.min(a.def.boost_max, a.boost + Math.round(a.def.boost_max * boost));
}

export function burstGaugeFraction(a) {
  return a.awake ? (a.burstMeter ?? 1) * a.awake / (a.burstDuration || a.def.awaken_duration_ticks) : a.aw / a.def.awaken_max;
}

// Keep sub-percent gains from small beam ticks, using hundredths of a meter point.
export function gainAwakening(world, fighter, hundredths) {
  const max = fighter.def.awaken_max;
  if (fighter.awake || fighter.aw >= max || hundredths <= 0) return;
  fighter.aw = Math.min(max, (Math.round(fighter.aw * 100) + hundredths) / 100);
  if (fighter.aw === max) world.emit("awakenReady", fighter);
}

// Stages retain the weapon and choreography of their source move. Their resource
// is the single finisher use shared by all stages and both of Lily's forms.
import {shadowSword} from "./amiya.js";
const finishers = {
  ak_amiya:shadowSword,
  meridian:{name:"子午归零",range:52,note:"双手在胸前扣合两极，将一条六米宽的紫白断面推过战场。掩体可截断射线。",
    stages:[["charge_shot",{portraitCard:true,startup_ticks:33,active_ticks:24,recovery_ticks:38,
      beam_length_m:61,beam_radius_m:3,beam_tick_interval:4,beam_damage_per_tick:54,damage_correction_per_hit_pct:12,
      damage:320,down_value:18,red_lock_range_m:52}]]},
  sylvie:{name:"开海一剑",range:14,note:"收帆俯冲贯盾，交错旋斩命中后张帆举剑，一击劈落。",
    stages:[["special_shot",{portraitCard:true,startup_ticks:23,damage:70,down_value:10,piercesGuard:true,confirmNext:true,hitstun_ticks_override:58}],
      ["left",{damage:76,down_value:12,confirmNext:true,followHeight:true,hitstun_ticks_override:55}],
      ["finish",{damage:108,down_value:100,followHeight:true}]]},
  noel:{name:"白虹交错",range:14,note:"高速交错斩命中后换边，以并翼贯穿炮收尾。",
    stages:[["left",{startup_ticks:23,portraitCard:true,damage:70,down_value:12,confirmNext:true,hitstun_ticks_override:55}],
      ["right",{damage:78,down_value:15,confirmNext:true,followHeight:true,hitstun_ticks_override:55}],
      ["sub_shot",{damage:70,down_value:55,projectile_radius_m:.63,projectile_speed_mps:89,red_lock_range_m:45,startup_ticks:9}]]},
  yura: {
    name:"弦月回廊",range:18,note:"月盾冲开正面，命中后换边两次，最后一剪击倒。",
    stages:[
      ["sub_shot",{damage:76,down_value:14,rush_distance_m:21,rush_speed_mps:74,hitstun_ticks_override:55,confirmNext:true}],
      ["melee_2",{damage:86,down_value:20,confirmNext:true,followHeight:true}],
      ["melee_3",{damage:105,down_value:100,followHeight:true}],
    ],
  },
  dual_k: {
    name:"星轨折光", range:10, note:"起手向左横移，从斜角穿过对手。首斩命中硬直后折返穿身，再次命中时回身放出月牙斩波击倒。",
    stages:[
      ["left", {damage:82, down_value:16, hitstun_ticks_override:48, confirmNext:true,
        startup_ticks:10, active_ticks:12, followHeight:true, melee_hitbox_radius_m:1.38,
        chainHands:[["draw","cross","open"],["across","cover","high"]]}],
      ["finish", {damage:90, down_value:18, hitstun_ticks_override:43, confirmNext:true,
        startup_ticks:9, active_ticks:10, followHeight:true, melee_hitbox_radius_m:1.30,
        travel:{exit:7}, chainHands:[["open","cover","draw"],["high","sweep","across"]]}],
      ["special_shot", {startup_ticks:11, projectile_radius_m:1, damage:125, down_value:100,
        spiritSword:null, visual_color:[.85,.95,1,1], visual_size_scale:2.8}],
    ],
  },
  polearm_z: {
    name:"地龙贯阵", range:21, note:"压低枪尖，以霸体直冲。枪尖命中后在敌人脚下引爆八米震波，一并击倒附近敌人。",
    stages:[["special_melee", {startup_ticks:16, active_ticks:24, recovery_ticks:36,
      super_armor_start_tick:6, super_armor_end_tick:39, rush_speed_mps:54, rush_distance_m:21,
      stop_on_contact:true, damage:158, down_value:24, shockwave_at:"impact", impactFx:"dragonFinisher",
      shockwave_radius_m:8, shockwave_damage:127, shockwave_down_value:100}]],
  },
  knight_x: {
    name:"绯翼断潮", range:20, note:"双手高举圣剑，金色光刃从头顶劈落。剑长 28 米，剑面两侧各覆盖 2.8 米，击倒沿线敌人，可被 Step 躲避。掩体能截住剑锋。",
    stages:[["special_shot",{variant:"horizonVertical",radiantBlade:true,portraitCard:true,
      startup_ticks:30,active_ticks:22,recovery_ticks:26,is_beam:false,beam_count:0,portraitEndTick:20,
      sword_length_m:28,bladeRadius:2.8,bladeThickness:1.15,red_lock_range_m:28,max_distance_m:28,
      damage:175,down_value:100,lifesteal_pct:.12,shockwave_at:"",shockwave_radius_m:0,
      hitstop_ticks_override:8,visual_color:[1,.78,.22,1]}]],
  },
  rin: {
    name:"雷火一闪", range:19, note:"挥出宽幅雷斩封住落点，随即沿同一路线冲锋，用火刃击倒被麻痹的对手。",
    stages:[
      ["sub_shot", {damage:75, down_value:16, applies_stun_ticks:70}],
      ["charge_shot", {startup_ticks:12, damage:179, rush_distance_m:21, rush_speed_mps:56}],
    ],
  },
  caster_a: {
    name:"六棱极光阵", range:35, note:"六枚冰晶游击炮齐射，六道棱镜瞄线随后向落点收束，杖端放出宽幅极光冰束。",
    stages:[
      ["sub_shot", {wingArray:null, red_lock_range_m:32, funnel_count:6, funnel_volley_count:2, funnel_volley_interval_ticks:18,
        funnel_shot_damage:22, damage_correction_per_hit_pct:7, down_value:4}],
      ["special_shot", {startup_ticks:16, active_ticks:40, beam_damage_per_tick:34, damage_correction_per_hit_pct:7, down_value:13,
        beam_length_m:45, beam_radius_m:1.1, prism_sight_count:6, spiralVolley:null}],
    ],
  },
  pyro_f: {
    name:"雪葬破晶", range:36, note:"三枚霜弹扇形封路，再以高速重冰枪追击。霜弹先命中时，冰枪对冻结目标造成额外伤害。",
    stages:[
      ["charge_shot", {startup_ticks:15, active_ticks:8, burst_count:3, burst_interval_ticks:2,
        burst_spread_angle_deg:7, damage:40, down_value:12}],
      ["special_shot", {variant:undefined,red_lock_range_m:0,max_distance_m:18,startup_ticks:17, damage:150, damage_mult_vs_frozen:1.5,
        down_value:100, projectile_speed_mps:49}],
    ],
  },
  mecha_s_human: {
    name:"蔷薇三重奏", range:40, note:"连续射出三枚热压火箭，在瞄准点附近形成重叠爆风，可封住地面和侧移路线。",
    stages:[["special_shot", {startup_ticks:24, active_ticks:18, burst_count:3, burst_interval_ticks:6,
      burst_spread_angle_deg:8, damage:85, down_value:36, shockwave_damage:78,
      shockwave_down_value:34, shockwave_radius_m:8, blast_growth_ticks:15,
      super_armor_start_tick:0, super_armor_end_tick:0}]],
  },
  mecha_s_mecha: {
    name:"铁天使全弹齐射", range:30, note:"双肩光炮合拢夹击，再展开弹仓，用九枚导弹追击脱离光束的目标。",
    stages:[
      ["special_shot", {startup_ticks:20, active_ticks:16, beam_tick_interval:4,
        beam_damage_per_tick:37, damage_correction_per_hit_pct:8, down_value:7}],
      ["charge_shot", {startup_ticks:9, active_ticks:28, damage:48, down_value:18}],
    ],
  },
  chloe: {
    name:"地平线回斩", range:26, note:"右臂归位后可用。展开二十六米长刃横扫，短暂停顿后沿反方向扫回。绿锁不索敌，可用 Step 或起跳躲避。",
    stages:[
      ["sideSpecialMelee", {startup_ticks:25, active_ticks:21, aim_commit_tick:14, sword_length_m:26, red_lock_range_m:26, horizonArcDeg:110, damage:92, down_value:22,
        hitstun_ticks_override:52}],
      ["sideSpecialMelee", {startup_ticks:13, active_ticks:20, aim_commit_tick:6, sword_length_m:26, red_lock_range_m:26, horizonArcDeg:110, damage:132, down_value:100, reverseSweep:true}],
    ],
  },
  eleanor: {
    name:"日蚀星冠", range:30, note:"在瞄准点生成黑日，把周围敌人拉向中心，再用中心星矢与两圈星弹封锁外围。",
    stages:[
      ["special_shot", {field_range_m:34, field_radius_m:7, field_windup:10, field_ticks:100,
        damage:32, down_value:10, collapseDamage:0}],
      ["special_melee", {startup_ticks:16, damage:86, down_value:32, applies_stun_ticks:0}],
    ],
  },
  melody: {
    name:"终曲·全频齐奏", range:39, note:"双肩轨道炮抢先打出硬直，随后五道光束同时向瞄准点汇聚，持续追照。",
    stages:[
      ["sub_shot", {damage:56, down_value:8}],
      ["special_shot", {startup_ticks:15, active_ticks:31, beam_damage_per_tick:32, damage_correction_per_hit_pct:7, down_value:7}],
    ],
  },
  suzune: {
    name:"安可·满场共鸣", range:13, note:"强奏使十三米内的敌人麻痹，接着在瞄准点架起电网。持续四拍的电流使敌人走神、泄气。",
    stages:[
      ["special_melee", {dome_radius_m:13, active_ticks:24, damage:109, down_value:16}],
      ["special_shot", {startup_ticks:9, field_radius_m:8, field_windup:8, beat_interval:21,
        damage:62, down_value:21, distracted_ticks:150, dispirited_ticks:150}],
    ],
  },
  franz_alpha: {
    name:"苍穹斩轨·暴风终结", range:16, note:"复合枪刃带霸体突进二连斩击，命中后以全纵向追踪的磁轨暴风照射轰穿目标并引爆暴风。",
    stages:[
      ["front", {startup_ticks:14, active_ticks:12, super_armor_start_tick:4, super_armor_end_tick:25,
        damage:72, down_value:16, hitstun_ticks_override:54, confirmNext:true, followHeight:true,
        travel:{limit:15, exit:-1.1, arc:0, start:1.15, end:.25}}],
      ["melee_2", {startup_ticks:8, active_ticks:8, damage:78, down_value:18,
        hitstun_ticks_override:54, confirmNext:true, followHeight:true}],
      ["special_shot", {variant:"alphaStormDerive", startup_ticks:13, active_ticks:24, recovery_ticks:24,
        burst_count:1, burst_interval_ticks:0, is_beam:true, is_ashidome:true, fullPitchAim:true,
        beam_count:1, beam_tracks_target:true, beam_track_ticks:6, aim_commit_tick:9,
        beam_track_yaw_deg_per_sec:12, beam_track_pitch_deg_per_sec:36, beam_blocked_by_terrain:true,
        beam_length_m:64, beam_extend_mps:260, beam_radius_m:1.05, beam_tick_interval:4,
        beam_damage_per_tick:36, damage:140, down_value:18, damage_correction_per_hit_pct:10,
        shockwave_at:"impact", impactFx:"stormBlast", shockwave_radius_m:3.5, shockwave_damage:36,
        shockwave_down_value:25, visual_color:[.35,.92,1,1], red_lock_range_m:44}],
    ],
  },
  aa_zeus: {
    name:"天霆裁决·全炮门照射", range:48, note:"以霸体推出双掌天霆光球封锁走位，随即双腕与胸口五门炮口同时展开霸体全炮门雷照，将沿线目标一举击溃。",
    stages:[
      ["charge_shot", {startup_ticks:14, active_ticks:6, recovery_ticks:12,
        super_armor_start_tick:4, super_armor_end_tick:20,
        damage:52, down_value:16, damage_correction_per_hit_pct:12,
        hitstun_ticks_override:52, red_lock_range_m:48}],
      ["special_shot", {startup_ticks:18, active_ticks:44, recovery_ticks:26, aim_commit_tick:14,
        super_armor_start_tick:0, super_armor_end_tick:62,
        beam_length_m:62, beam_damage_per_tick:38, down_value:10,
        damage_correction_per_hit_pct:8, red_lock_range_m:50}],
    ],
  },
  dingirsu: {
    name:"宵星神罚·终焉乐章", range:24, note:"从地面刺出一纵列破阵星矛捕获并挑飞目标，随后全身附带霸体化作星陨高速突刺一击终结。",
    stages:[
      ["special_shot", {startup_ticks:14, active_ticks:22, damage:95, down_value:24,
        spear_count:8, spear_spacing_m:3.2}],
      ["special_melee", {variant:"dingirsuLanceCharge", startup_ticks:12, active_ticks:20, recovery_ticks:28,
        frontShieldGuard:false, shield_radius_m:0, super_armor_start_tick:4, super_armor_end_tick:32,
        rush_distance_m:22, rush_speed_mps:60, stop_on_contact:true,
        damage:168, down_value:100, shockwave_at:"impact",
        shockwave_radius_m:7, shockwave_damage:90, shockwave_down_value:100}],
    ],
  },
};

export function makeAwakeningSkill(kit, rig) {
  const spec = finishers[rig] ?? (kit.melee ? {
    name: kit.ultimate?.name || "爆发觉醒技",
    range: kit.melee.red_lock_range_m || 20,
    note: kit.ultimate?.note || "突进并发动高威力终结斩击。",
    stages: [["melee", {
      startup_ticks: 16,
      active_ticks: 14,
      recovery_ticks: 24,
      damage: 220,
      down_value: 100,
      melee_lunge_speed: 44,
      melee_lunge_max_range_m: 20,
      ...(kit.ultimate || {}),
    }]],
  } : null);
  if (!spec) return null;
  let nextStage = null;
  for (const [key, overrides] of [...spec.stages].reverse()) {
    const base = key==="sideSpecialMelee" ? kit.special_melee.branch : kit[key] || kit.melee.branches[key];
    nextStage = {
      ...base, ...overrides, ultimateName:spec.name, note:spec.note, aiRange:spec.range, nextStage,
      stagger_value:overrides.stagger_value, chip_hitstop_ticks:overrides.chip_hitstop_ticks,
      ammo_max:0, cooldown_ticks:0, damage_correction_per_hit_pct:overrides.damage_correction_per_hit_pct ?? 15, damage_correction_floor_pct:MIN_COMBO_RATE,
      cancel_window_start:0, cancel_window_end:0, cancel_routes:[], melee_followup:null,
      branch:null, branches:null, followup:null, onHitRush:null, nextMelee:null, chainStep:0, chainLength:0,
    };
    delete nextStage.extraBranches;
    if (base.meleeBranch) nextStage.travel = {...base.travel, limit:13, ...overrides.travel};
  }
  return nextStage;
}
