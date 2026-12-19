// Percentages subtract from the victim's remaining rate after each accepted hit.
// Each entry is a real contact or projectile, including each round in a burst.
export const MIN_COMBO_RATE=10;
export const COMBO_RESET_TICKS=120;

// Per-rig damage tables. 2026-12-05 Alpha-baseline pass: tagged entries were brought down to the
// franz_alpha envelope (see docs/UNIT_ISSUES_MEMO.md chapter 五).
const shot=(damage,loss,extra={})=>({damage,damage_correction_per_hit_pct:loss,...extra});
const balance={
  caster_a:{main_shot:shot(25,10),crystalLances:shot(46,12),auroraLance:shot(120,25),
    flankBeams:{beam_damage_per_tick:23,damage_correction_per_hit_pct:8}},
  dual_k:{main_shot:shot(70,30),melee:shot(34,9),melee_2:shot(38,8),melee_3:shot(76,15),
    sub_shot:shot(57,16),charge_shot:shot(110,20)},
  polearm_z:{main_shot:shot(75,30),charge_shot:shot(124,25,{shockwave_damage:46}),
    sub_shot:{counter_riposte_damage:70,damage_correction_per_hit_pct:20}},
  mecha_s_human:{main_shot:shot(45,12),charge_shot:shot(84,20,{shockwave_damage:45}),
    melee:shot(58,20),melee_2:shot(65,15),melee_3:shot(88,15)},
  mecha_s_mecha:{main_shot:shot(20,7),special_shot:{beam_damage_per_tick:48,damage_correction_per_hit_pct:8}},
  knight_x:{main_shot:shot(74,30),charge_shot:shot(130,25,{shockwave_damage:36}),
    special_shot:{beam_damage_per_tick:76,damage_correction_per_hit_pct:30}},
  pyro_f:{main_shot:shot(39,15),frostTempest:shot(24,12)},
  chloe:{relay:shot(70,20),bindArray:shot(120,22)},
  eleanor:{giltRay:shot(145,35),starBall:shot(44,12),astralSweep:shot(59,14)},
  melody:{main_shot:shot(75,30),fullSpectrum:{beam_damage_per_tick:28,damage_correction_per_hit_pct:6}},
  rin:{main_shot:shot(70,30)},
  suzune:{main_shot:shot(58,35),melee:shot(50,20),melee_2:shot(64,15),melee_3:shot(80,15)},
  yura:{main_shot:shot(70,30)},
  noel:{main_shot:shot(72,30),mepe:shot(70,11,{cloneDamage:40})},
  sylvie:{butterflyBuster:shot(77,30)},
  meridian:{meridianPoint:shot(70,30),melee:shot(48,20),melee_2:shot(54,15),melee_3:shot(76,15)},
  // AA-Zeus authors its own neutral string; keep the package values instead of the generic cap.
  aa_zeus:{melee:shot(62,20),melee_2:shot(66,15),melee_3:shot(95,15)},
  // Dingirsu authors its own EXVS damage curve cleanly in web/dingirsu.js.
  dingirsu:{melee:shot(62,20),melee_2:shot(68,15),melee_3:shot(95,15)},
};
export function balanceWeapon(m,rig) {
  if (m.move_id==="melee" || m.move_id==="melee_2" || m.move_id==="melee_3") {
    m.damage_correction_per_hit_pct=m.move_id==="melee"?20:15;
    if (rig !== "ak_amiya" && !balance[rig]?.[m.variant||m.move_id]) {
      const cap = m.move_id==="melee" ? 56 : m.move_id==="melee_2" ? 58 : 82;
      if (m.damage > cap) m.damage = cap;
    }
  }
  Object.assign(m,balance[rig]?.[m.variant||m.move_id]);
  m.damage_correction_floor_pct=MIN_COMBO_RATE;
}

// The single retreating hit trades pursuit for a knockdown. For routes with
// follow-ups, budget each beat separately so a five-hit string stays within EXVS damage curves.
const routeStrength={
  polearm_z:{front:1.08,right:1.08}, knight_x:{front:1.06,left:1.05},
  dual_k:{left:1.06}, rin:{front:1.06}, yura:{front:1.05,left:1.06},
};
const routeBeats={2:[60,96],3:[52,48,78],4:[50,40,42,80],5:[50,34,36,38,82]};

export function balanceMeleeRoute(opener,rig) {
  const n=opener.chainLength;
  const strength=routeStrength[rig]?.[opener.meleeBranch] ?? 1;
  for(let m=opener,i=0;m;m=m.nextMelee,i++){
    if(n===1) m.damage=Math.min(125,Math.max(92,m.damage+28));
    else m.damage=Math.round(routeBeats[n][i]*strength);
    m.damage_correction_per_hit_pct=i===0 ? (n>=4?16:20) : n===5?9:12;
  }
}

// Only the portion above 350 is quartered, including on the crossing hit.
export function comboDamage(power,rate,prior) {
  const scaled=power*rate/100;
  const room=Math.max(0,350-prior);
  return Math.max(0,Math.ceil(Math.min(room,scaled)+Math.max(0,scaled-room)/4-1e-9));
}
