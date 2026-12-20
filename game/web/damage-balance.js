// Percentages subtract from the victim's remaining rate after each accepted hit.
// Each entry is a real contact or projectile, including each round in a burst.
export const MIN_COMBO_RATE=10;
export const COMBO_RESET_TICKS=120;

// EXVS2 arcade measurements, from half hull down to the final 5%.
// Each entry is [damage dealt, damage taken] in percent, including the endpoint.
const normalHull=[100,100];
const highCostHull=[[101,100],[101,100],[102,100],[103,100],[104,98],
  [105,98],[106,96],[108,96],[110,93],[112,90]];
const lowCostHull=[[102,95],[103,95],[104,90],[105,90],[106,90],
  [110,90],[112,85],[115,85],[117,85],[120,85]];
function hullRates(fighter) {
  const max=fighter.def.hp_max;
  if (fighter.hp<=0 || fighter.hp*2>max) return normalHull;
  const bands=fighter.def.cost<=2000 ? lowCostHull : highCostHull;
  return bands[10-Math.ceil(20*fighter.hp/max)];
}
export function hullDamageScale(attacker,defender) {
  return hullRates(attacker)[0]*hullRates(defender)[1]/10000;
}

// Infinite Boost archetypes, expressed as multipliers in percent. S has
// no defensive bonus. E takes 15 percentage points less damage than F.
function burstProfile(fMelee,sShot,fTaken) {
  return {
    assault:{melee:fMelee, shot:100, taken:fTaken},
    blast:{melee:100, shot:sShot, taken:100},
    extend:{melee:100, shot:100, taken:fTaken-15},
  };
}
const balanced=burstProfile(108,106,90), ranged=burstProfile(104,108,80);
const brawler=burstProfile(116,102,90), pirate=burstProfile(112,104,90);
const burstByRig={
  doubao:ranged,
  mecha_s:balanced, polearm_z:brawler, knight_x:pirate, sylvie:brawler,
  suzune:ranged, pyro_f:burstProfile(116,102,85),
  rin:pirate, melody:burstProfile(108,108,100), dual_k:burstProfile(112,102,100),
  noel:balanced, chloe:balanced, eleanor:ranged, caster_a:ranged,
  meridian:brawler, ak_amiya:ranged, gi_lumine:balanced, yura:pirate,
  yukishiro_18:pirate,
  // SRW-C units aligned to official 08275d5 burst archetypes.
  franz_alpha:balanced, aa_zeus:balanced, dingirsu:pirate,
};
export function burstDamageRates(def) {
  const profile=burstByRig[def.behaviorId ?? def.character_id] ?? balanced;
  return profile[def.awaken_type] ?? profile.assault;
}

// Per-rig damage tables aligned to AuroraCircuit 08275d5 (2026.12.20.6).
const shot=(damage,loss,extra={})=>({damage,damage_correction_per_hit_pct:loss,...extra});
const balance={
  caster_a:{main_shot:shot(27,10),sub_shot:shot(25,10,{funnel_shot_damage:25}),
    special_shot:{beam_damage_per_tick:30},crystalLances:shot(46,12),auroraLance:shot(120,25),
    flankBeams:{beam_damage_per_tick:23,damage_correction_per_hit_pct:8}},
  dual_k:{main_shot:shot(70,30),melee:shot(34,9),melee_2:shot(38,8),melee_3:shot(98,15),
    sub_shot:shot(51,16),orbitBlades:shot(48,12),charge_shot:shot(80,20)},
  polearm_z:{main_shot:shot(75,30),charge_shot:shot(108,25,{shockwave_damage:44}),
    sub_shot:{counter_riposte_damage:70,damage_correction_per_hit_pct:20}},
  mecha_s_human:{main_shot:shot(36,16),charge_shot:shot(71,20,{shockwave_damage:40}),
    melee:shot(58,20),melee_2:shot(65,15),melee_3:shot(88,15)},
  mecha_s_mecha:{main_shot:shot(14,7),charge_shot:shot(44,12),
    special_shot:{beam_damage_per_tick:14,damage_correction_per_hit_pct:3}},
  knight_x:{main_shot:shot(75,30),charge_shot:shot(108,25,{shockwave_damage:44}),
    special_shot:{beam_damage_per_tick:145,damage_correction_per_hit_pct:30}},
  pyro_f:{main_shot:shot(39,15),frostTempest:shot(24,14),twinKunai:shot(78,35)},
  chloe:{relay:shot(55,20),bindArray:shot(120,22),satellites:shot(19,10),
    horizonVertical:shot(130,10),horizon:shot(120,10)},
  eleanor:{giltRay:shot(38,13,{beam_damage_per_tick:38}),starCrown:shot(36,12),starBall:shot(32,12),
    blackSun:shot(18,10,{collapseDamage:65}),astralSweep:shot(59,14)},
  melody:{main_shot:shot(70,30),prismChord:shot(45,10),twinRail:shot(60,15),
    fullSpectrum:{beam_damage_per_tick:23,damage_correction_per_hit_pct:6}},
  rin:{main_shot:shot(70,30),rinDrive:shot(65,35)},
  suzune:{main_shot:shot(70,30),minorChord:shot(46,10),resonanceDome:shot(0,10),
    melee:shot(56,20),melee_2:shot(64,15),melee_3:shot(80,15)},
  yura:{main_shot:shot(65,30)},
  noel:{main_shot:shot(75,30),mepe:shot(70,12,{cloneDamage:40}),
    melee:shot(65,20,{down_value:34}),melee_2:shot(70,15,{down_value:6,launch_speed:5.6}),
    melee_3:shot(80,12,{down_value:20,launch_speed:4.8})},
  sylvie:{butterflyBuster:shot(70,30)},
  meridian:{meridianPoint:shot(70,30)},
  ak_amiya:{artsNeedle:shot(75,30)},
  gi_lumine:{main_shot:shot(70,30)},
  // SRW-C units preserve their authored neutral melee strings cleanly.
  franz_alpha:{melee:shot(54,20),melee_2:shot(66,15),melee_3:shot(80,15)},
  aa_zeus:{melee:shot(62,20),melee_2:shot(66,15),melee_3:shot(95,15)},
  dingirsu:{melee:shot(62,20),melee_2:shot(68,15),melee_3:shot(95,15)},
};
export function balanceWeapon(m,rig) {
  if (m.move_id==="melee" || m.move_id==="melee_2" || m.move_id==="melee_3")
    m.damage_correction_per_hit_pct=m.move_id==="melee"?20:15;
  Object.assign(m,balance[rig]?.[m.variant||m.move_id]);
  m.damage_correction_floor_pct=MIN_COMBO_RATE;
}

// The single retreating hit trades pursuit for a knockdown. For routes with
// follow-ups, budget each beat separately so a five-hit string can still grow.
const routeStrength={
  polearm_z:{front:1.10,right:1.02}, knight_x:{front:1.06,left:1.02},
  dual_k:{left:1.02}, rin:{front:1.10}, yura:{front:1.10,left:1.02},
};
const routeBeats={2:[66,106],3:[55,53,82],4:[54,43,44,84],5:[54,36,38,40,87]};

export function balanceMeleeRoute(opener,rig) {
  const n=opener.chainLength;
  const strength=opener.boostMelee ? 1 : (routeStrength[rig]?.[opener.meleeBranch] ?? 1);
  for(let m=opener,i=0;m;m=m.nextMelee,i++){
    if(n===1) m.damage=Math.min(145,Math.max(110,m.damage+55));
    else m.damage=Math.round(Math.max(m.damage,routeBeats[n][i])*strength);
    m.damage_correction_per_hit_pct=i===0 ? (n>=4?16:20) : n===5?9:12;
  }
}

// Only the portion above 350 is quartered, including on the crossing hit.
export function comboDamage(power,rate,prior,finalScale=1) {
  const scaled=power*rate/100*finalScale;
  const room=Math.max(0,350-prior);
  const corrected=Math.min(room,scaled)+Math.max(0,scaled-room)/4;
  return Math.max(0,Math.ceil(corrected-1e-9));
}
