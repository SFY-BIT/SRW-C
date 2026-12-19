// Simulation ticks at 60 Hz. Volley spacing, travel and the time until the
// next legal input are separate clocks.
import { burstDelay, contactMove } from "./move-style.js";

export const SORTIE_READY_TICKS = 36;

const seen = new WeakSet();
const sniperLead = {roseSnipe:12, guardSnipe:8, vsbrPair:8, zoomLauncher:9, twinRail:8};
const utility = new Set(["courtWard","crescentGuard","pressure","veil","roseForm"]);
const clamp = (v,min,max) => Math.max(min,Math.min(v,max));
// Frames gained on a neutral opener. Forward and side entries gain at most
// two; a retreating counter or a confirmed combo stage keeps its own timing.
const meleeOpenerLead = {rin:3, dual_k:2, yura:2, knight_x:2, polearm_z:2, sylvie:1};

function category(m) {
  if (m.ultimateName) return "ultimate";
  if (m.move_id==="main_shot") {
    if (m.variant==="relay") return "limbRelay";
    if (m.is_beam) return "shortBeam";
    if (m.projectile_visual_style==="vulcan_round") return "vulcan";
    return m.burst_count>1 ? "burst" : "rifle";
  }
  if (m.meleeBranch) return m.nextMelee ? "branch" : "finisher";
  if (m.move_id==="melee_3") return "finisher";
  if (m.move_id==="melee" || m.move_id==="melee_2") return "melee";
  if (m.is_beam) return "gerobi";
  if (m.counter_stun_ticks || m.funnel_orbit_guard || m.cloak_ticks || m.triggers_mecha_form_toggle ||
      utility.has(m.variant)) return "defense";
  if (m.directional_dash || contactMove(m)) return "technique";
  if (m.funnel_count || m.places_trap) return "deploy";
  return m.move_id==="charge_shot" ? "charged" : "powerShot";
}

// Movement, hitboxes and weapon animation events are authored together for
// these techniques. Keep their tested travel and follow-through clocks.
const techniqueFrames={
  meridianPoint:[9,19],
  vaultCut:[6,24], flameRush:[17,23], reverseIai:[9,23], meteorKick:[12,20],
  frostSlideCut:[6,26], frostFanVault:[5,24], dragonVaultSlam:[8,37],
  wingCrossBlitz:[10,28], powerSlideStrum:[9,28], starLungeRiposte:[10,28],
  crimsonDive:[12,34], crimsonStep:[5,20], runicSwordSalvo:[8,35],
  orbitBlades:[16,26], twinKunai:[17,32], dragonSweep:[27,44],
  horizon:[24,41], horizonVertical:[22,39], crystalLances:[16,37], frostOrbit:[7,27],
  roseWhipVortex:[9,25], astralSweep:[10,34], mepe:[10,24],
};

// Retiming the distance as well as its contact beat keeps the hitbox on the
// moving fighter. Confirmed combo stages have their own victim choreography.
function paceTravel(m) {
  if (m.teleport_strike && !m.travel?.approach) {
    // The attack lands at arrival. Count the approach as part of its startup.
    const travel=m.ultimateName ? null : m.travel;
    m.blinkTravelTicks=travel?.blinkTravelTicks ?? 28;
    const windup=travel?.windupTicks ?? Math.max(10,m.startup_ticks-5);
    m.startup_ticks=windup+m.blinkTravelTicks;
    return;
  }
  if (m.variant==="moonPass") return;
  const regular=m.move_id.startsWith("melee") && !m.ultimateName;
  if (m.ultimateName && m.meleeBranch && m.travel?.exit>0) {
    // Cut past the shoulder. Passing through the lock point would reverse its
    // bearing even at walking speed when the two centres coincide.
    m.travel={...m.travel,exitOffset:Math.sign(m.travel.arc || 1)*.65};
  }
  const previous=m.active_ticks;
  const range=m.dash_distance_m && m.directional_dash ? m.dash_distance_m :
    m.travel?.limit || (regular && Math.abs(m.travel?.distance || 0)) || (m.rush_speed_mps && Math.min(m.rush_distance_m,m.rush_speed_mps*previous/60));
  if (!(range>0)) return;
  const ticks=Math.max(previous,Math.ceil(range/(m.variant==="meteorKick" ? .80 : regular ? .55 : .53)));
  if (ticks===previous) return;
  if (m.impactTick) m.impactTick=Math.round(m.impactTick*ticks/previous);
  if (m.travel?.riseTicks) m.travel={...m.travel,riseTicks:Math.round(m.travel.riseTicks*ticks/previous)};
  if (m.rush_speed_mps) m.rush_speed_mps*=previous/ticks;
  m.active_ticks=ticks;
}

function paceWeapons(m,type) {
  if (m.ultimateName || m.move_id==="main_shot" || m.move_id.startsWith("melee")) return;
  const escape=m.directional_dash && !m.dash_multi_hit && !m.whipSweepDeg;
  // A planted counter, timed impact or deployed volume already has a separate
  // first-hit clock. Keep its tell paired with the actual attack beat.
  const immediateRush=m.stop_on_contact || m.dash_multi_hit;
  if (immediateRush && !escape && !m.shield_radius_m && !m.teleport_strike &&
      !(m.impactTick>0) && m.variant!=="vaultCut") {
    const quickEntry=m.move_id==="special_melee" && !m.super_armor_end_tick && !m.invincible_end_tick;
    m.startup_ticks=quickEntry ? Math.min(10,m.startup_ticks) : Math.max(17,m.startup_ticks);
  }
  if (m.variant==="pressure") m.startup_ticks=Math.max(17,m.startup_ticks);
  if ((type==="powerShot" || (type==="charged" && !m.pacedStartup)) && m.damage>0 && !m.funnel_count &&
      !m.directional_dash && !m.field_radius_m && !m.dome_radius_m && m.variant!=="pickDuet")
    m.startup_ticks=Math.max(10,m.startup_ticks);
  if (m.burst_count>1 && m.burst_interval_ticks>0 && m.burst_interval_ticks<4) {
    m.burst_interval_ticks++;
    m.active_ticks=Math.max(m.active_ticks,burstDelay(m,m.burst_count-1)+1);
  }
  if (m.is_beam && m.beam_tick_interval<4) m.beam_tick_interval=4;
  // Two-stock offensive guns can still fire their second round on demand.
  // Space out back-to-back shots and the return of sustained magazine pressure.
  if (type==="powerShot" && m.ammo_max===2) {
    m.cooldown_ticks+=4;
    m.ammo_recover_ticks=Math.ceil(m.ammo_recover_ticks*106/100);
  }
}

function retime(m,ultimateOpener,timing,openerLead) {
  const s=m.startup_ticks, a=m.active_ticks, r=m.recovery_ticks;
  const type=m.paceClass=category(m);
  if (m.authoredTiming) return;
  const hasHitstun = m.hitstun_ticks_override !== 0;
  // Bind durations are measured from each successful application.
  switch(type) {
    case "rifle":
      // Standard EXVS BR rhythm (15-16F startup, >=2.5s reload, ~50-56F BR stagger).
      if (hasHitstun && m.variant !== "artsNeedle")
        m.hitstun_ticks_override=clamp(m.hitstun_ticks_override || 52, 48, 56);
      m.startup_ticks=clamp(s,15,16); m.active_ticks=4; m.recovery_ticks=18;
      // The physical spear must finish extending through the projectile's flight.
      if(m.projectile_visual_style==="dragon_lance_bolt"){m.active_ticks=12;m.recovery_ticks=14;}
      if(m.ammo_recover_ticks>0 && m.ammo_max>1) m.ammo_recover_ticks=Math.max(m.ammo_recover_ticks,150);
      m.cooldown_ticks=10; break;
    case "burst":
      if (hasHitstun) m.hitstun_ticks_override=clamp(m.hitstun_ticks_override || 44, 40, 50);
      m.startup_ticks=11; m.active_ticks=Math.max(5,burstDelay(m,m.burst_count-1)+2);
      m.recovery_ticks=18;
      if(m.ammo_recover_ticks>0 && m.ammo_max>1) m.ammo_recover_ticks=Math.max(m.ammo_recover_ticks,140);
      m.cooldown_ticks=10; break;
    case "vulcan":
      if (hasHitstun) m.hitstun_ticks_override=Math.min(m.hitstun_ticks_override || 24, 26);
      m.startup_ticks=9; m.active_ticks=burstDelay(m,m.burst_count-1)+1;
      m.recovery_ticks=15; m.cooldown_ticks=10; break;
    case "limbRelay":
      if (hasHitstun) m.hitstun_ticks_override=clamp(m.hitstun_ticks_override || 46, 40, 52);
      m.startup_ticks=10; m.active_ticks=5; m.recovery_ticks=20;
      if(m.ammo_recover_ticks>0 && m.ammo_max>1) m.ammo_recover_ticks=Math.max(m.ammo_recover_ticks,140);
      m.cooldown_ticks=10; break;
    case "shortBeam":
      m.startup_ticks=clamp(s,15,16); m.active_ticks=a; m.recovery_ticks=13; m.cooldown_ticks=11; break;
    case "melee":
      m.startup_ticks=m.move_id==="melee" ? clamp(s,8,12)-Math.min(2,openerLead) : clamp(s,8,13);
      m.recovery_ticks=clamp(r,12,20); break;
    case "finisher":
      m.startup_ticks=clamp(s,9,16); m.recovery_ticks=clamp(r,14,22); break;
    case "branch":
      m.startup_ticks=clamp(s,7,12); m.recovery_ticks=clamp(r,12,18); break;
    case "charged":
      // Charge time has already elapsed at release. Keep standard ~11-18F EXVS CS windup.
      m.startup_ticks=s<=16 ? Math.max(11,s) : Math.min(18,12+Math.round((s-16)/3));
      m.recovery_ticks=Math.max(17,Math.min(r,23));
      if(hasHitstun && !m.is_beam && !m.applies_stun_ticks && (m.stun_kind==="heavy" || m.damage>=95) && (m.down_value ?? 0)<100)
        m.hitstun_ticks_override=clamp(m.hitstun_ticks_override || 68, 64, 76);
      break;
    case "gerobi":
      m.startup_ticks=clamp(s,16,24); m.recovery_ticks=clamp(r,16,22); break;
    case "powerShot":
      m.startup_ticks=clamp(s,10,16);
      m.recovery_ticks=clamp(r,16,22);
      if(hasHitstun && !m.is_beam && !m.applies_stun_ticks && (m.stun_kind==="heavy" || m.damage>=95) && (m.down_value ?? 0)<100)
        m.hitstun_ticks_override=clamp(m.hitstun_ticks_override || 68, 64, 76);
      break;
    case "deploy":
      m.startup_ticks=Math.max(7,s); m.recovery_ticks=Math.max(14,Math.min(r,20)); break;
    case "defense":
      m.startup_ticks=Math.min(m.followup ? 9 : 7,s); m.recovery_ticks=Math.min(r,18); break;
    case "technique":
      m.startup_ticks=Math.max(6,m.directional_dash ? s : s); m.recovery_ticks=clamp(r,14,22); break;
    // Cinematic stages keep their choreographed action clock.
  }
  if (!m.ultimateName && techniqueFrames[m.variant])
    [m.startup_ticks,m.recovery_ticks]=techniqueFrames[m.variant];
  if (!m.ultimateName && m.pacedStartup) m.startup_ticks=m.pacedStartup;
  // Give a fresh approach a readable wind-up while keeping EXVS melee snappy.
  if (!m.ultimateName && m.chainStep===1) {
    const retreat=m.meleeBranch==="back";
    m.startup_ticks=Math.max(retreat ? 8 : 9,Math.min(m.startup_ticks,13)) - (retreat ? 0 : Math.min(2,openerLead));
  }
  paceWeapons(m,type);
  paceTravel(m);
  const override=!m.ultimateName && !m.meleeBranch && timing?.[m.variant || m.move_id];
  if (override) [m.startup_ticks,m.recovery_ticks]=override;
  if (m.shield_radius_m && !m.wardPulse && ["crescentGuard","phantomBash","saberSpin"].includes(m.variant)) {
    // Raise the shield on its original beat. Brace before starting the
    // damaging run, so an opponent in contact has time to step aside.
    m.guardWindup=Math.max(0,17-m.startup_ticks);
    m.active_ticks+=m.guardWindup;
  }
  if (ultimateOpener && m.ultimateName && !m.guardWindup && m.variant!=="resonanceDome")
    m.startup_ticks=Math.max(18,m.startup_ticks);
  if(m.is_beam && Math.abs(m.beam_sweep_deg)>90) {
    // The wide fan must still be crossing centre when the front reaches midrange.
    const extra=Math.max(0,30-m.active_ticks);
    m.active_ticks+=extra;
    m.recovery_ticks-=Math.min(extra,m.recovery_ticks-1);
  }
  const startup=m.startup_ticks, active=m.active_ticks, recovery=m.recovery_ticks;
  const total=startup+active+recovery;
  function frame(t) {
    if(t<=s) return Math.round(t*startup/Math.max(1,s));
    if(t<=s+a) return startup+Math.round((t-s)*active/Math.max(1,a));
    return startup+active+Math.round((t-s-a)*recovery/Math.max(1,r));
  }
  if(m.cancel_window_end>0) {
    // A BR or burst finishes its payload before the weapon-to-weapon link.
    // A sustained beam, travel skill or guard may be cut after commitment.
    const settle=m.move_id==="main_shot" && type!=="shortBeam" ? 2 :
      m.move_id==="melee" || m.move_id==="melee_2" ? Math.min(5,Math.max(3,active)) : 3;
    const first=startup+Math.max(settle,m.impactTick||0);
    m.cancel_window_start=clamp(m.move_id==="main_shot" ? first : Math.max(first,frame(m.cancel_window_start)),startup+1,total-1);
    m.cancel_window_end=clamp(frame(m.cancel_window_end),m.cancel_window_start+1,total);
  }
  for(const key of ["super_armor_start_tick","super_armor_end_tick","invincible_start_tick","invincible_end_tick"])
    if(m[key]>0 && type!=="defense" && !(m.directional_dash && !m.dash_multi_hit)) m[key]=frame(m[key]);
  const horizonCut=m.variant==="horizon" || m.variant==="horizonVertical";
  if (horizonCut && !m.ultimateName) {
    m.super_armor_start_tick=0;
    m.super_armor_end_tick=startup+active-1;
  }
  if(m.weapon_frame_events?.length)
    m.weapon_frame_events=m.weapon_frame_events.map(e=>({...e,tick:frame(e.tick)}));
  const offensiveContact = (contactMove(m) && m.damage > 0 && !m.counter_stun_ticks &&
      !m.shield_radius_m && !m.cloak_ticks && !m.triggers_mecha_form_toggle && m.variant !== "meteorKick") ||
    horizonCut || ["flameRush","vaultCut"].includes(m.variant);
  if(offensiveContact) {
    m.lungeDelayTicks=0;
    m.melee_lunge_speed=Math.min(m.meleeBranch==="bd" ? 37 : 35, Math.max(29, m.melee_lunge_speed||31));
    m.melee_lunge_max_range_m=m.meleeBranch
      ? Math.min(m.melee_lunge_max_range_m || 16, Math.max(16, (m.travel?.limit || 9) + 6))
      : Math.max(m.melee_lunge_max_range_m || 20, m.red_lock_range_m || 20);
    if(m.rush_distance_m && m.rush_speed_mps) m.rush_speed_mps=Math.min(37, Math.max(m.rush_speed_mps, 31));
  }
}

// Final 60 Hz clocks for weapon slots that differ from their class.
// Preserve each rifle's independent repeat interval and charge branches.
const weaponClocks = {
  eleanor: {main_shot:{startup_ticks:11,cancel_window_start:16,cancel_window_end:46}},
  melody: {main_shot:{startup_ticks:12,cancel_window_start:16,cancel_window_end:33,repeat_fire_ticks:21,cooldown_ticks:0}},
  noel: {main_shot:{startup_ticks:13,cancel_window_start:19,cancel_window_end:34,repeat_fire_ticks:21,cooldown_ticks:0}},
  ak_amiya: {main_shot:{recovery_ticks:18,cancel_window_end:28},special_shot:{startup_ticks:16}},
  dingirsu: {main_shot:{startup_ticks:14,cancel_window_start:18,cancel_window_end:36}},
};

export function applyCombatPacing(kit,ultimate,timing,rig) {
  const openerLead=meleeOpenerLead[rig] ?? 0;
  function visit(m,ultimateOpener=false) {
    if(!m || seen.has(m)) return;
    seen.add(m);retime(m,ultimateOpener,timing,openerLead);
    if(Object.hasOwn(sniperLead,m.variant)) {
      m.sniperSight=true;
      m.startup_ticks=Math.max(16,m.startup_ticks);
      m.aim_commit_tick=m.startup_ticks-sniperLead[m.variant];
      m.homing_turn_rate_rad_per_sec=m.homing_pitch_rate_rad_per_sec=0;
      if(m.cancel_window_end>0) {
        m.cancel_window_start=Math.max(m.cancel_window_start,m.startup_ticks+1);
        m.cancel_window_end=Math.max(m.cancel_window_end,m.cancel_window_start+1);
      }
    }
    if(m.is_beam) {
      m.beam_extend_mps ??= m.variant==="fullSpectrum" ? 144 : m.beam_radius_m>=2 ? 120 : 138;
      if(m.beam_tracks_target && m.variant!=="fullSpectrum") m.beam_track_ticks ??= 4;
      if(m.beam_tracks_target || m.beam_converge) m.aim_commit_tick ??= Math.max(0,m.startup_ticks-4);
    }
    if(m.variant==="bindArray" || m.variant==="satellites") m.beam_extend_mps ??= 168;
    for(const next of [m.branch,...(m.extraBranches??[]),...Object.values(m.branches??{}),
      ...Object.values(m.nextMeleeBranches??{}),m.followup,m.nextMelee,m.onHitRush,m.nextStage]) visit(next);
    if(m.nextMelee) supportLinks(m,[m.nextMelee]);
  }
  function supportLinks(m,next) {
    if (m.hitstun_ticks_override === 0) return;
    const windup=Math.max(0,...next.filter(Boolean).map(n=>{
      // After release a travelling blade still needs to reach the hurtbox.
      const approach=n.travel?.limit>0 ? Math.ceil(n.active_ticks*.60) : 0;
      // Allow the close-range pivot and landing settle on a confirmed pass.
      const settle=approach ? 9 : 2;
      return n.startup_ticks+Math.max(n.impactTick||0,approach)+settle;
    }));
    m.hitstun_ticks_override=Math.max(m.hitstun_ticks_override||0,
      m.cancel_window_start-m.startup_ticks+windup);
  }
  for(const m of Object.values(kit)) visit(m);
  visit(ultimate,true);
  for(const [slot,clock] of Object.entries(weaponClocks[rig] || {}))
    if(kit[slot]) Object.assign(kit[slot],clock);
  const main=kit.main_shot;
  // Amiya’s support buff and ordinary shot each use their own route
  // commitment. The longer one must not close the other input window.
  if (main?.cancel_window_end && main.variant!=="artsNeedle") {
    const followups=[kit.sub_shot,kit.special_shot].filter(m=>m && main.cancel_routes?.includes(m.move_id));
    for (const follow of followups)
      main.cancel_window_start=Math.max(main.cancel_window_start,main.startup_ticks+Math.max(4,12-follow.startup_ticks));
  }
  for(const [m,next] of [[kit.melee,kit.melee_2],[kit.melee_2,kit.melee_3]])
    if(m && next) supportLinks(m,[next,...Object.values(kit.melee.branches??{})]);
}

// Durations use the fighter's 60 Hz action clock. Hits refresh each mood independently.
export const distractedRange = .70;
export const dispiritedDamage = .75;
