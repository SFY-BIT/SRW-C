// Standardized EXVS unit & move authoring schema (60 Hz simulation).
// New custom characters should use defineUnit() + defineShot() + defineMelee()
// instead of editing hardcoded per-fighter tables inside engine modules.

export const EXVS_SCHEMA_VERSION = 1;

export const DEFAULT_HANDLING = Object.freeze({
  opening: 0.08,
  coast: 4,
  step: 1.03,
  carry: 1.02,
  airTurn: 0.086,
  airThrust: 1.04,
  airFuelCycle: 4,
  ignition: 0,
  landing: 0,
});

export const DEFAULT_PHYSICS = Object.freeze({
  gravityAir: 23,
  gravityLand: 29,
  gravityShield: 12,
  climbAccel: 0.54,
  climbMaxSpeed: 8.0,
  bdCruiseScale: 3.60,
  bdInitialFactor: 1.12,
  bdTurnRate: 0.125,
  inertiaCarry: 1.02,
  meleeTurnRateRad: 0.34,
});

export function physicsOf(fighterOrDef) {
  const def = fighterOrDef?.def ?? fighterOrDef;
  return def?.physics ? { ...DEFAULT_PHYSICS, ...def.physics } : DEFAULT_PHYSICS;
}

// Official EXVS Awakening (Burst) defaults by type:
// assault (F: Fighting), blast (S: Shooting), extend (E: Escape/Extend).
export const DEFAULT_BURST_PROFILES = Object.freeze({
  assault: Object.freeze({
    meleeDamageMult: 1.22,
    rangedDamageMult: 1.02,
    damageTakenMult: 1.0,
    downValueMult: 0.9,
    meleeDownValueMult: 0.7,
    speedMult: 1.18,
    redLockMeleeMult: 1.22,
    redLockRangedMult: 1.08,
    reloadSpeedMult: 1.15,
    chargeSpeedMult: 1.15,
    actionRateMult: 1.15,
  }),
  blast: Object.freeze({
    meleeDamageMult: 1.0,
    rangedDamageMult: 1.16,
    damageTakenMult: 1.0,
    downValueMult: 0.9,
    speedMult: 1.10,
    redLockMeleeMult: 1.05,
    redLockRangedMult: 1.20,
    reloadSpeedMult: 2.0,
    chargeSpeedMult: 2.0,
    actionRateMult: 1.15,
  }),
  extend: Object.freeze({
    meleeDamageMult: 1.05,
    rangedDamageMult: 1.05,
    damageTakenMult: 0.72,
    downValueMult: 0.9,
    speedMult: 1.07,
    redLockMeleeMult: 1.10,
    redLockRangedMult: 1.10,
    reloadSpeedMult: 1.20,
    chargeSpeedMult: 1.25,
    actionRateMult: 1.08,
  }),
});

export function burstProfile(fighterOrDef, awakenType) {
  const def = fighterOrDef?.def ?? fighterOrDef;
  const type = awakenType ?? def?.awaken_type ?? "assault";
  const base = DEFAULT_BURST_PROFILES[type] ?? DEFAULT_BURST_PROFILES.assault;
  const custom = def?.burstProfiles?.[type];
  return custom ? { ...base, ...custom } : base;
}

const COST_PRESETS = {
  1500: { hp_max: 480, boost_max: 210, move_speed_ground: 5.1, move_speed_air: 5.5, awaken_duration_ticks: 600 },
  2000: { hp_max: 520, boost_max: 225, move_speed_ground: 5.3, move_speed_air: 5.8, awaken_duration_ticks: 600 },
  2500: { hp_max: 600, boost_max: 250, move_speed_ground: 5.5, move_speed_air: 6.1, awaken_duration_ticks: 600 },
  3000: { hp_max: 680, boost_max: 280, move_speed_ground: 5.7, move_speed_air: 6.4, awaken_duration_ticks: 600 },
};

/**
 * Define a standard EXVS mobile suit / fighter specification.
 */
export function defineUnit(spec) {
  const cost = spec.cost ?? 2500;
  const preset = COST_PRESETS[cost] ?? COST_PRESETS[2500];
  return {
    schemaVersion: EXVS_SCHEMA_VERSION,
    cost,
    hp_max: preset.hp_max,
    boost_max: preset.boost_max,
    move_speed_ground: preset.move_speed_ground,
    move_speed_air: preset.move_speed_air,
    awaken_type: "assault",
    awaken_max: 100,
    awaken_duration_ticks: preset.awaken_duration_ticks,
    red_lock_range_m: 36,
    red_lock_melee_range_m: 36,
    visual_color: [0.35, 0.78, 1, 1],
    npr_rim_color: [0.35, 0.78, 1, 1],
    npr_shadow_tint: [0.22, 0.28, 0.36, 1],
    mecha: {},
    ...spec,
    handling: { ...DEFAULT_HANDLING, ...(spec.handling ?? {}) },
    physics: { ...DEFAULT_PHYSICS, ...(spec.physics ?? {}) },
    moves: { ...(spec.moves ?? {}) },
  };
}

// Roster strength reference (2026-12-05). franz_alpha is an ordinary general-purpose unit (an F91-like
// reference) that served as the yardstick for the 12-05 roster correction: over-tuned characters were
// brought down toward it, never the other way round. For NEW characters these rows are a reference
// range, not a cap: balanceEnvelopeIssues() only lists values above it so the author can check them
// against the over-tuned examples in docs/UNIT_ISSUES_MEMO.md chapter 二 and keep them on purpose.
// Plain fields are reference upper values (more is stronger); a "<field>_min" entry is a lower bound.
// 2026-12-06: the sub_shot / special_shot rows were synced to the reference unit's own heavy rail
// rounds (130 / 140 damage, 0.70 m, 210F / 180F reload), which the 12-05 buff had left outside.
export const BALANCE_BASELINE = Object.freeze({
  main_shot: Object.freeze({ damage: 75, projectile_radius_m: 0.38, homing_turn_rate_rad_per_sec: 1.25,
    homing_end_ticks: 28, homing_max_angle_rad: 0.34, ammo_max: 7, ammo_recover_ticks_min: 150, hitstun_ticks_override: 52 }),
  sub_shot: Object.freeze({ damage: 130, projectile_radius_m: 0.70, homing_turn_rate_rad_per_sec: 1.10,
    ammo_max: 2, ammo_recover_ticks_min: 210, red_lock_range_m: 44 }),
  special_shot: Object.freeze({ damage: 140, projectile_radius_m: 0.70, homing_turn_rate_rad_per_sec: 1.0,
    ammo_max: 2, ammo_recover_ticks_min: 180, red_lock_range_m: 44 }),
  charge_shot: Object.freeze({ damage: 136, beam_radius_m: 1.0, shockwave_radius_m: 5.5, shockwave_damage: 34, red_lock_range_m: 44 }),
  special_melee: Object.freeze({ damage: 75, ammo_max: 1, ammo_recover_ticks_min: 180 }),
  // Status any move may hand out or gain: per-hit freeze, self lock-break, cloak, blast size, stun.
  status: Object.freeze({ freeze_duration_ticks: 150, lock_break_duration_ticks: 60, cloak_ticks: 180,
    shockwave_radius_m: 7, applies_stun_ticks: 76 }),
});

// Advisory check of a declared unit (def.moves, before combat pacing) against BALANCE_BASELINE.
// Returns human-readable violations; validateUnitSchema() stays structural, so this never blocks.
export function balanceEnvelopeIssues(def) {
  const issues = [];
  const moves = Object.values(def?.moves ?? {}).filter(Boolean);
  // A derived round (cancel_derive) must not slip past the envelope: it is checked against
  // its route slot and against the source move's slot, merged over the route's base move.
  const derived = moves.flatMap(source => Object.entries(source.cancel_derive ?? {})
    .map(([route, patch]) => ({route, source: source.move_id, move: {...moves.find(m => m.move_id === route), ...patch}})));
  for (const [slot, limit] of Object.entries(BALANCE_BASELINE)) {
    const targets = slot === "status" ? moves
      : [...moves.filter(m => m.move_id === slot && !m.deriveOnly),
        ...derived.filter(d => d.route === slot || d.source === slot).map(d => d.move)];
    for (const [field, bound] of Object.entries(limit)) {
      const lower = field.endsWith("_min"), name = lower ? field.slice(0, -4) : field;
      for (const m of targets) {
        // A round that never spends (no_ammo_cost) has no magazine or cooldown to bound.
        if (m.no_ammo_cost && /^(ammo_|cooldown_)/.test(name)) continue;
        const value = m[name];
        if (typeof value !== "number" || !Number.isFinite(value)) continue;
        if (lower ? value < bound : value > bound)
          issues.push(`moves.${slot}.${name}=${value} ${lower ? "<" : ">"} baseline ${bound}`);
      }
    }
  }
  return issues;
}

/**
 * Define a ranged or beam/funnel move with exact 60Hz EXVS timings preserved
 * (`authoredTiming: true` skips legacy heuristic retiming).
 * Unset homing and ammo fields default to the Alpha baseline for the slot.
 */
export function defineShot(moveId, opts = {}) {
  const startup = opts.startup_ticks ?? (moveId === "main_shot" ? 7 : 12);
  const active = opts.active_ticks ?? 4;
  const recovery = opts.recovery_ticks ?? 18;
  const primary = moveId === "main_shot";
  return {
    move_id: moveId,
    animation_name: moveId,
    authoredTiming: opts.authoredTiming ?? true,
    startup_ticks: startup,
    active_ticks: active,
    recovery_ticks: recovery,
    cancel_window_start: opts.cancel_window_start ?? (startup + active),
    cancel_window_end: opts.cancel_window_end ?? (startup + active + recovery),
    cancel_routes: opts.cancel_routes ?? [],
    switchTargetOnCancel: Boolean(opts.switchTargetOnCancel),
    breaksRedLockInheritance: Boolean(opts.breaksRedLockInheritance),
    is_ashidome: Boolean(opts.is_ashidome),
    projectile_speed_mps: opts.projectile_speed_mps ?? 36,
    projectile_initial_speed_mps: opts.projectile_initial_speed_mps,
    projectile_accel_start_ticks: opts.projectile_accel_start_ticks ?? 0,
    projectile_accel_mps2: opts.projectile_accel_mps2 ?? 0,
    projectile_max_speed_mps: opts.projectile_max_speed_mps,
    projectile_range_m: opts.projectile_range_m ?? 60,
    projectile_radius_m: opts.projectile_radius_m ?? 0.35,
    red_lock_range_m: opts.red_lock_range_m ?? 36,
    homing_turn_rate_rad_per_sec: opts.homing_turn_rate_rad_per_sec ?? (primary ? 1.25 : 1.0),
    homing_pitch_rate_rad_per_sec: opts.homing_pitch_rate_rad_per_sec ?? 0.85,
    homing_start_ticks: opts.homing_start_ticks ?? 0,
    homing_end_ticks: opts.homing_end_ticks ?? (primary ? 28 : 26),
    homing_max_angle_rad: opts.homing_max_angle_rad ?? (primary ? 0.34 : 0.32),
    stun_kind: opts.stun_kind,
    refreshes_stun: opts.refreshes_stun,
    stagger_value: opts.stagger_value,
    cancel_damage_mult: opts.cancel_damage_mult,
    cancel_damage_from: opts.cancel_damage_from,
    chip_hitstop_ticks: opts.chip_hitstop_ticks,
    hitstop_ticks_override: opts.hitstop_ticks_override,
    damage: opts.damage ?? 75,
    down_value: opts.down_value ?? 34,
    damage_correction_per_hit_pct: opts.damage_correction_per_hit_pct ?? 20,
    hitstun_ticks_override: opts.hitstun_ticks_override ?? (opts.stun_kind === "heavy" ? 68 : 52),
    ammo_max: opts.ammo_max ?? (moveId === "charge_shot" ? 0 : 6),
    ammo_recover_ticks: opts.ammo_recover_ticks ?? (moveId === "charge_shot" ? 0 : 180),
    cooldown_ticks: opts.cooldown_ticks ?? 10,
    burst_count: opts.burst_count ?? 1,
    burst_interval_ticks: opts.burst_interval_ticks ?? 0,
    burst_spread_angle_deg: opts.burst_spread_angle_deg ?? 0,
    visual_size_scale: opts.visual_size_scale ?? 1,
    visual_color: opts.visual_color ?? [0.35, 0.82, 1, 1],
    burst_alt_visual_color: opts.burst_alt_visual_color ?? [0, 0, 0, 0],
    // Emitter ports in fighter space: {side, height, reach} in metres. One
    // entry serves every round; a list gives one port per round or per beam
    // and wraps for longer bursts. Both beat the animated hand sockets.
    muzzle_port: opts.muzzle_port,
    muzzle_ports: opts.muzzle_ports,
    // Per-ray overrides for beam moves: yaw per ray, radius per ray, dye per
    // ray, and [wide, thin] cross-section multipliers per ray.
    beam_spread_offsets_deg: opts.beam_spread_offsets_deg,
    beam_radii_m: opts.beam_radii_m,
    beam_colors: opts.beam_colors,
    beam_cross_section: opts.beam_cross_section,
    // Sideways launch in degrees (signed like muzzle_port.side) before guidance
    // bends the round back onto the target. A list follows muzzle_ports.
    launch_side_deg: opts.launch_side_deg,
    ...opts,
  };
}

/**
 * Define a melee branch (`neutral`, `front`, `left`, `right`, `back`, `bd`, or `finish`).
 */
export function defineMeleeBranch(direction, opts = {}) {
  const startup = opts.startup_ticks ?? (direction === "back" ? 8 : 9);
  const active = opts.active_ticks ?? 10;
  const recovery = opts.recovery_ticks ?? 18;
  return {
    move_id: opts.move_id ?? "melee",
    meleeBranch: direction,
    authoredTiming: opts.authoredTiming ?? true,
    startup_ticks: startup,
    active_ticks: active,
    recovery_ticks: recovery,
    cancel_window_start: opts.cancel_window_start ?? (startup + Math.min(4, active)),
    cancel_window_end: opts.cancel_window_end ?? (startup + active + 10),
    melee_lunge_speed: opts.melee_lunge_speed ?? 32,
    melee_lunge_max_range_m: opts.melee_lunge_max_range_m ?? 18,
    melee_lunge_stop_distance_m: opts.melee_lunge_stop_distance_m ?? 1.25,
    melee_turn_rate_rad: opts.melee_turn_rate_rad,
    stun_kind: opts.stun_kind,
    refreshes_stun: opts.refreshes_stun,
    stagger_value: opts.stagger_value,
    cancel_damage_mult: opts.cancel_damage_mult,
    cancel_damage_from: opts.cancel_damage_from,
    chip_hitstop_ticks: opts.chip_hitstop_ticks,
    travel: opts.travel ?? (direction === "back"
      ? { distance: -2.8, start: 0.4, end: 0.2 }
      : { limit: 7.5, exit: -1.3, arc: 0, start: 1.05, end: 0.28 }),
    melee_hitbox_forward_m: opts.melee_hitbox_forward_m ?? 1.4,
    melee_hitbox_radius_m: opts.melee_hitbox_radius_m ?? 1.2,
    red_lock_range_m: opts.red_lock_range_m ?? 36, // EXVS：格斗红锁与射击红锁同源，红锁内必前进
    ammo_max: opts.ammo_max ?? 0,
    ammo_recover_ticks: opts.ammo_recover_ticks ?? 0,
    cooldown_ticks: opts.cooldown_ticks ?? 0,
    damage: opts.damage ?? 65,
    down_value: opts.down_value ?? 20,
    damage_correction_per_hit_pct: opts.damage_correction_per_hit_pct ?? 15,
    lifesteal_pct: opts.lifesteal_pct ?? 0,
    hitstun_ticks_override: opts.hitstun_ticks_override ?? 32,
    hitstop_ticks_override: opts.hitstop_ticks_override ?? 4,
    melee_followup: opts.melee_followup ?? "hit",
    visual_size_scale: opts.visual_size_scale ?? 1,
    visual_color: opts.visual_color ?? [0.35, 0.82, 1, 1],
    burst_alt_visual_color: opts.burst_alt_visual_color ?? [0, 0, 0, 0],
    ...opts,
  };
}

/**
 * Define a primary `melee` slot with optional directional branches
 * (`front`, `left`, `right`, `back`, `bd`) and chained follow-up stages.
 */
export function defineMelee(opts = {}) {
  const base = defineMeleeBranch("neutral", {
    meleeBranch: undefined,
    startup_ticks: opts.startup_ticks ?? 9,
    active_ticks: opts.active_ticks ?? 6,
    recovery_ticks: opts.recovery_ticks ?? 16,
    ...opts,
  });
  if (opts.branches) base.branches = opts.branches;
  return base;
}

/**
 * Define a utility, counter, shield, cloak, or buff move (`damage: 0` skills
 * never trigger melee lunge chasing).
 */
export function defineUtilityMove(moveId = "special_melee", opts = {}) {
  const startup = opts.startup_ticks ?? 6;
  const active = opts.active_ticks ?? 12;
  const recovery = opts.recovery_ticks ?? 18;
  return {
    move_id: moveId,
    animation_name: moveId,
    authoredTiming: opts.authoredTiming ?? true,
    startup_ticks: startup,
    active_ticks: active,
    recovery_ticks: recovery,
    cancel_window_start: opts.cancel_window_start ?? (startup + active),
    cancel_window_end: opts.cancel_window_end ?? (startup + active + recovery),
    damage: opts.damage ?? 0,
    down_value: opts.down_value ?? 0,
    ammo_max: opts.ammo_max ?? 1,
    ammo_recover_ticks: opts.ammo_recover_ticks ?? 240,
    cooldown_ticks: opts.cooldown_ticks ?? 30,
    visual_size_scale: opts.visual_size_scale ?? 1,
    visual_color: opts.visual_color ?? [0.35, 0.82, 1, 1],
    burst_alt_visual_color: opts.burst_alt_visual_color ?? [0, 0, 0, 0],
    ...opts,
  };
}

/**
 * Validate a unit definition and report structural errors early when registering custom fighters.
 */
export function validateUnitSchema(def) {
  const errors = [];
  if (!def || typeof def !== "object") return ["Unit definition must be an object"];
  if (!def.character_id) errors.push("Missing unit.character_id");
  if (!Number.isFinite(def.hp_max) || def.hp_max <= 0) errors.push("hp_max must be > 0");
  if (!Number.isFinite(def.boost_max) || def.boost_max <= 0) errors.push("boost_max must be > 0");
  if (!def.moves?.main_shot) errors.push("Missing moves.main_shot");
  if (!def.moves?.melee) errors.push("Missing moves.melee");
  for (const [slot, move] of Object.entries(def.moves ?? {})) {
    if (!move || typeof move !== "object") {
      errors.push(`moves.${slot} must be an object`);
      continue;
    }
    if (!Number.isFinite(move.startup_ticks) || move.startup_ticks < 1)
      errors.push(`moves.${slot}.startup_ticks must be >= 1`);
    if (!Number.isFinite(move.active_ticks) || move.active_ticks < 1)
      errors.push(`moves.${slot}.active_ticks must be >= 1`);
  }
  return errors;
}

/**
 * Normalize a custom unit definition before combat preparation so it carries
 * safe defaults without requiring hardcoded entries in engine tables.
 */
export function normalizeCustomUnit(def) {
  if (!def || !def.schemaVersion) return def;
  const moves = { ...(def.moves ?? {}) };
  if (moves.melee && !moves.melee_2) {
    moves.melee_2 = { ...moves.melee, move_id: "melee_2", animation_name: "melee_2", meleeBranch: undefined };
  }
  if (moves.melee_2 && !moves.melee_3) {
    moves.melee_3 = { ...moves.melee_2, move_id: "melee_3", animation_name: "melee_3", damage: Math.round((moves.melee_2.damage || 70) * 1.3), down_value: 100 };
  }
  return {
    ...def,
    handling: { ...DEFAULT_HANDLING, ...(def.handling ?? {}) },
    physics: { ...DEFAULT_PHYSICS, ...(def.physics ?? {}) },
    moves,
  };
}
