// Legacy move data uses 100 for the EXVS 5.00 limit (20 points per unit).
// One hundredth of an EXVS down unit is 0.2 legacy points.
export const DOWN_LIMIT = 100;
export const displayDownValue = (value = 0) => Number((value / 20).toFixed(2));
export function accumulateDownValue(current, value, multiplier = 1) {
  if (value >= DOWN_LIMIT) return current + value;
  const points = Math.ceil(value * 5 * multiplier - 1e-9);
  return (Math.round(current * 5) + points) / 5;
}
export function directShotDamageScale(from, to) {
  if (!from) return 1;
  const routes = to.cancel_damage_from;
  const authored = routes?.[from.variant] ?? routes?.[from.move_id] ?? to.cancel_damage_mult;
  return authored ?? (to.move_id==="main_shot" || to.move_id==="charge_shot" ? 1 : .8);
}
const main = "main_shot", cs = "charge_shot", sub = "sub_shot";
const special = "special_shot", art = "special_melee";

const rules = {
  yura: {
    [main]: {cancel_routes:[sub,special,art]},
    [cs]: {cancel_routes:[art,sub]},
    moonVault: {cancel_routes:[art,main,sub]},
  },
  caster_a: {
    [main]: {pacedStartup:9, down_value:14, cancel_routes:[sub,special]},
    [cs]: {pacedStartup:16, down_value:52, damage:90, burst_spread_angle_deg:7.5, cancel_routes:[sub,special]},
    [sub]: {name:"冰晶浮游炮·八翼连射", pacedStartup:9, damage:28, down_value:9, cancel_damage_mult:1, cancel_routes:[special,art,cs],
      red_lock_range_m:46, funnel_count:8, funnel_shot_damage:28, funnel_volley_count:2, funnel_volley_interval_ticks:29,
      wingArray:{deploy:8, pairGap:8, fold:10, round:{projectile_visual_style:"crystal_lance",
        projectile_speed_mps:52, projectile_radius_m:.38, projectile_range_m:64, homing_turn_rate_rad_per_sec:1.05}},
      note:"八枚冰晶从身后展翼，四对炮口由内向外接力射击，再扫一轮，共 16 发。红锁 46 米，炮口会预判横移。Step 可切断余下整阵的诱导。"},
    flankBeams: {pacedStartup:20, down_value:14, stagger_value:100, cancel_damage_from:{[main]:.8},
      cancel_window_start:42, cancel_window_end:66, cancel_routes:[special]},
    crystalLances: {damage:36, down_value:20, cancel_window_start:24, cancel_window_end:54, cancel_routes:[sub,special]},
    frostOrbit: {damage:22, down_value:8, stagger_value:100, cancel_window_start:18, cancel_window_end:40, cancel_routes:[special,art,cs]},
    [special]: {pacedStartup:26, down_value:12, beam_holds_altitude:true, cancel_routes:[sub],
      spiralVolley:{interval:5, arms:3, radius:2.65, spin:.12, speed:36, damage:14, down:5},
      note:"悬停照射一秒，三色星弹绕冰束螺旋前进。中心持续命中，外围星弹各自有判定，可以从弹隙穿过。"},
    [art]: {pacedStartup:6, down_value:4, cancel_routes:[main,cs]},
    auroraLance: {pacedStartup:7, down_value:34, cancel_routes:[sub,special,main]},
  },
  dual_k: {
    [main]: {down_value:40, hitstun_ticks_override:30, cancel_window_start:10, cancel_routes:[sub,special,art]},
    [cs]: {pacedStartup:12, down_value:65, launch_speed:4.4, hitstun_ticks_override:36, cancel_routes:[special,art],
      note:"斩波浮空后，可接特格闪入追斩，或接特射放出月牙。"},
    orbitBlades: {damage:58, down_value:20, cancel_window_start:16, cancel_window_end:37,
      cancel_routes:[special,art,main]},
    [sub]: {down_value:25, cancel_routes:[special,art,cs]},
    [special]: {cancel_routes:[art], damage:84, down_value:25, damage_correction_per_hit_pct:8,
      shot_push_mps:1.8, visual_color:[.30,.22,.49,1], visual_size_scale:1, projectile_radius_m:1.25,
      spiritSword:{damage:48, down_value:12, damage_correction_per_hit_pct:6, finishDamage:100, passes:3,
        projectile_speed_mps:55, projectile_radius_m:.42, shot_push_mps:0, hitstun_ticks_override:31,
        visual_size_scale:1, visual_color:[.24,.69,1,1], burst_alt_visual_color:[0,0,0,0], arc_visual:false, arc_overlay_texture:"",
        homing_turn_rate_rad_per_sec:0, homing_pitch_rate_rad_per_sec:0},
      note:"右手蓝剑绕至侧翼，最多从三个方位折返穿刺，每次突刺前定向。左手黑剑先挥月牙，蓝剑刺中时自动举黑剑跃斩，将对手击飞并强制击倒。"},
    crossCrescent: {cancel_routes:[art]},
  },
  polearm_z: {
    [main]: {down_value:40, cooldown_ticks:28, hitstun_ticks_override:34, cancel_window_start:12, cancel_routes:[sub,special,art],
      note:"金枪闪命中后可取消接截云龙钻。"},
    [cs]: {down_value:80, cancel_routes:[special]},
    pressure: {down_value:0, cancel_routes:[]},
    guardSnipe: {down_value:100},
    dragonSweep: {down_value:28, cancel_routes:[]},
    dragonVaultSlam: {shockwave_stun_kind:"bounce", cancel_routes:[], confirmedCancelRoutes:["melee",sub]},
    [special]: {down_value:35, cancel_damage_from:{[cs]:.8}},
    [art]: {cancel_window_start:22, cancel_window_end:50, cancel_routes:["melee",sub],
      melee_followup:"hit", skillCancel:sub},
  },
  mecha_s_human: {
    [main]: {down_value:20, cancel_routes:[sub,special,art]},
    [cs]: {down_value:50, cancel_routes:[special]},
    roseSnipe: {cancel_routes:[main,special,sub]},
    roseForm: {cancel_routes:[main,cs,special,art]},
  },
  mecha_s_mecha: {
    [main]: {down_value:7, cancel_routes:[sub,special,art]},
    [cs]: {down_value:25, burst_spread_angle_deg:9, cancel_routes:[special,art]},
    microMissileArc: {cancel_routes:[special,art]},
    [special]: {down_value:5, pacedBeamInterval:3, cancel_routes:[art]},
    roseForm: {cancel_routes:[main,cs,special,art]},
    wingWeave: {cancel_window_start:22, cancel_window_end:50, cancel_routes:[main,cs,art]},
  },
  knight_x: {
    [main]: {down_value:40, hitstun_ticks_override:34, cancel_window_start:12, cancel_routes:[sub,special,art]},
    [cs]: {down_value:80, cancel_routes:[special]},
    [sub]: {cancel_routes:[main,art,cs]},
    crimsonDive: {cancel_routes:[], confirmedCancelRoutes:["melee",special]},
    runicSwordSalvo: {cancel_routes:[art]},
    crimsonStep: {cancel_window_start:15, cancel_window_end:31, cancel_routes:["melee",art,main]},
    [art]: {cancel_window_start:20, cancel_window_end:46, cancel_routes:[special,"melee"],
      melee_followup:"hit", skillCancel:special, note:"侧翼斩命中可预输入特射或格斗。"},
    [special]: {down_value:100, beam_damage_per_tick:86, beam_length_m:42},
  },
  pyro_f: {
    [main]: {down_value:20, cancel_routes:[sub,special,art]},
    [cs]: {down_value:35, cancel_window_start:26, cancel_routes:[special,art]},
    [sub]: {cancel_routes:[main,art,cs], frostDecoy:{armTicks:14, lifetime:120, radius:2.2,
      damage:45, down_value:20, applies_freeze:true, freeze_duration_ticks:140,
      freeze_speed_mult:.7, hitstun_ticks_override:26}},
    frostSlideCut: {cancel_routes:["melee",art], bufferCancelRoutes:true},
    frostFanVault: {cancel_routes:[special,cs]},
    twinKunai: {cancel_window_start:20, cancel_window_end:46, cancel_routes:[sub,art]},
    [art]: {cancel_window_start:22, cancel_window_end:50, cancel_routes:[special,sub], bufferCancelRoutes:true},
  },
  chloe: {
    [main]: {down_value:20, cancel_routes:[sub,special,art]},
    [cs]: {cancel_routes:[sub,art]},
    [sub]: {cancel_window_start:13,cancel_window_end:28,cancel_routes:[main,special,art,"melee"]},
    veilSidestep: {cancel_window_start:20,cancel_window_end:33,cancel_routes:[main,special,art,"melee"]},
    melee: {skillCancel:sub, note:"命中可预输入副射隐身，或按格斗继续连斩。"},
    melee_2: {skillCancel:sub, note:"反手斩命中可接副射隐身，或接第三刀。"},
    horizon: {cancel_window_start:62,cancel_window_end:83,cancel_routes:[sub]},
    [special]: {down_value:11, cancel_routes:[sub]},
  },
  eleanor: {
    [main]: {down_value:12, cancel_routes:[sub,special,art]},
    [cs]: {down_value:30, cancel_routes:[art]},
    [sub]: {cancel_window_start:20, cancel_window_end:62, cancel_routes:[main], wardRiposteRoutes:["melee",art,main]},
    astralSweep: {down_value:9},
    starLungeRiposte: {down_value:20},
    [special]: {down_value:8, cancel_routes:[main,art]},
    [art]: {down_value:34, applies_stun_ticks:48},
  },
  melody: {
    [main]: {down_value:40, cancel_routes:[sub,special,art]},
    [cs]: {down_value:52, cancel_routes:[sub,art]},
    [sub]: {down_value:50, cancel_routes:[special,art]},
    [special]: {down_value:8},
    [art]: {cancel_routes:[sub,special,cs]},
    vaultRoll: {damage:46, homing_turn_rate_rad_per_sec:0.90},
    wingCrossBlitz: {cancel_routes:[], confirmedCancelRoutes:["melee",sub,special]},
    melee: {cancel_routes:[art], skillCancel:art},
  },
  rin: {
    [main]: {down_value:40, cancel_routes:[sub,special]},
    [sub]: {cancel_routes:[cs,special,art]},
    [special]: {cancel_routes:[art,"melee",sub,main,cs]},
    vaultCut: {confirmedCancelRoutes:[special,sub]},
  },
  suzune: {
    [main]: {down_value:34, cancel_routes:[sub,special,art]},
    [cs]: {down_value:50, cancel_routes:[special]},
    [sub]: {cancel_window_start:13,cancel_window_end:37,cancel_routes:[main,special,art]},
    melee: {skillCancel:art},
    melee_2: {skillCancel:art},
    powerSlideStrum: {cancel_routes:["melee",sub]},
    glissandoSpin: {cancel_window_start:32,cancel_window_end:48,cancel_routes:[main,sub]},
    [special]: {down_value:16, cancel_routes:[main]},
    [art]: {cancel_window_start:14, cancel_window_end:40, cancel_routes:[main,sub,"melee"]},
  },
};

// Some awakening stages reuse the CS slot but are still distinct source skills.
export function canChargeCancel(move) {
  return !!move && !move.supportShot && (move.move_id !== cs || !!move.ultimateName);
}

export function prepareRanged(move, rig) {
  const kit = rules[rig];
  Object.assign(move, kit?.[move.variant] ?? kit?.[move.move_id]);
  if (move.move_id === main) move.cancel_routes ??= [sub,special];
  if (move.cancel_routes?.length && !move.cancel_window_end) {
    move.cancel_window_start = move.startup_ticks + move.active_ticks;
    move.cancel_window_end = move.cancel_window_start + move.recovery_ticks;
  }
}

// The standard ten-frame rifle cooldown used to block the entire next cast.
// Fold it into a minimum muzzle-to-muzzle interval instead. Custom locks and
// primaries with a different delivery keep their authored cooldowns.
export function preparePrimaryShotCadence(kit) {
  const primary = kit[main];
  for (const move of [primary, primary?.branch, ...(primary?.extraBranches ?? [])]) {
    if (move?.move_id !== main || move.paceClass !== "rifle" || move.is_ashidome ||
        move.no_ammo_cost || move.cooldown_ticks !== 10 || move.repeat_fire_ticks != null) continue;
    move.repeat_fire_ticks = Math.max(16, move.startup_ticks + 6);
    move.cooldown_ticks = 0;
  }
}

export function shotIntervalPending(move, resource) {
  return !move.ultimateName && !move.no_ammo_cost && resource?.repeatTicks > 0;
}

// A cancel route may hand over a modified version of its target (cancel_derive).
// The derived move is the prepared target with the authored patch on top. The
// patch is final: it is applied after pacing and is never retimed itself.
export function prepareCancelDerive(kit) {
  for (const source of Object.values(kit)) {
    if (!source?.cancel_derive) continue;
    source.derived = {};
    for (const [route, patch] of Object.entries(source.cancel_derive)) {
      const target = kit[route];
      if (target) source.derived[route] = {...target, ...patch, ...(target.deriveOnly && {deriveOnly:false}), move_id: route};
    }
  }
}

// Burst eligibility is decided on the resolved directional variant as well as
// the input slot. A defensive stance in a shooting slot is not a gun.
export function burstLink(type,from,to,confirmed) {
  if (!from || !to || to.deriveOnly || from.ultimateName || to.ultimateName) return false;
  if (from.supportShot || to.supportShot) return false;
  const guns=["rifle","burst","vulcan","shortBeam","limbRelay","charged","gerobi","deploy","powerShot"];
  const blades=["melee","branch","finisher"];
  const firing=guns.includes(from.paceClass);
  if(type==="blast") {
    // Timing categories include non-firing buffs and close attacks too.
    const gun = m => guns.includes(m.paceClass) && m.variant!=="tacticalChant" &&
      (m.move_id.endsWith("_shot") || ["roseSnipe","starCrown","astralSweep","glissandoSpin"].includes(m.variant));
    return gun(from) && gun(to);
  }
  const meleeInput=to.move_id==="melee" || (confirmed && ["melee_2","melee_3"].includes(to.move_id));
  return type==="assault" && meleeInput && blades.includes(to.paceClass) &&
    (firing || (confirmed && from.paceClass!=="finisher" && (blades.includes(from.paceClass) || from.paceClass==="technique")));
}

// At 60 Hz, these are release-to-release budgets. Neutral attacks always use
// their full authored wind-up; a paid route may raise the next weapon sooner.
export function shotLinkPace(from,to,burstType) {
  if (!from || !to || from.ultimateName || to.ultimateName) return;
  const rapid=burstType==="blast" && burstLink("blast",from,to);
  const mainRoute=from.move_id==="main_shot" && ["sub_shot","special_shot"].includes(to.move_id);
  if (!rapid && !mainRoute) return;
  const blast=burstType==="blast";
  const minimum=blast ? 8 : 9, maximum=blast ? 14 : 16;
  const window=rapid ? 8 : Math.min(4, from.cancel_window_start-from.startup_ticks);
  const commit=Math.max(window,minimum-to.startup_ticks);
  const windup = to.fullWindupOnCancel ? to.startup_ticks : Math.min(to.startup_ticks,Math.max(1,maximum-commit));
  return {commit,windup};
}
