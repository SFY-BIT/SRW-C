import { MathUtils } from "three";
import { COMBO_RESET_TICKS } from "./damage-balance.js";
import { SHIELD_BLOCK } from "./shield.js";

export const STAGGER_LIMIT = 100;

export const tumbleTypes = {
  down:{recoverAt:18},
  spin:{recoverAt:10},
  untechable:{recoverAt:0},
  sand:{recoverAt:0,liftScale:.65,pushScale:.45},
  bounce:{recoverAt:0},
};

export function triggersHitReaction(target, source, move, armored, frame) {
  const value = move.stagger_value ?? STAGGER_LIMIT;
  if (armored || value <= 0 || move.stun_kind === "none") return false;
  if (move.hitstun_ticks_override === 0 && !move.applies_stun_ticks && !move.launch_speed && !tumbleTypes[move.stun_kind]) return false;
  if (value >= STAGGER_LIMIT) return true;
  if (target.stun || target.down || (target.mobility === "shield" && frame - target.shieldHitFrame < SHIELD_BLOCK))
    return false;
  // A new cast or a projectile clone from the same weapon can complete the
  // string; unrelated weapons and the other attacker cannot.
  const key = `${source.slot}:${move.move_id}:${move.variant ?? ""}`;
  const previous = target.stagger.get(key);
  const total = value + (previous?.expires > target.time ? previous.total : 0);
  if (total >= STAGGER_LIMIT) return true;
  target.stagger.set(key, {total, expires:target.time + COMBO_RESET_TICKS});
  return false;
}

export function canAirRecover(a) {
  return a.hp>0 && !a.dead && !a.down && !a.stop && !a.ground &&
    a.launchRecoverable && a.stun>0 && a.stun<=(tumbleTypes[a.stunKind]?.recoverAt ?? 18);
}

export function getUpProgress(down, wakeKind = "quick") {
  const span = wakeKind === "auto" ? 41 : 31;
  return down ? MathUtils.smoothstep(span - down, 0, span) : 0;
}
export function knockdownTilt(down, rise = getUpProgress(down)) {
  return down ? MathUtils.smoothstep(115 - down, 0, 16) * (1 - rise) : 0;
}
// Weapon mounts add one metre to a stored aim base. Lower that base as the
// grounded torso settles, using the same fall/rise clock as the rendered rig.
export function torsoDrop(target) {
  return target?.ground ? .80 * knockdownTilt(target.down, getUpProgress(target.down, target.wakeKind)) : 0;
}

// Freeze on the uncorrected attack weight, so combo scaling does not turn a
// finishing blow into a light tap. Only contact also freezes the attacker.
export function impactClass(m,delivery) {
  if (delivery==="contact") {
    if (m.move_id==="melee_3" || (m.chainLength && m.chainStep===m.chainLength) || m.ultimateName) return "finisher";
    return m.damage>=100 || m.move_id==="special_melee" ? "heavyMelee" : "lightMelee";
  }
  if (delivery==="beam" || m.is_beam) return "beam";
  return m.move_id==="charge_shot" || m.damage>=100 || delivery==="wave" ? "heavyShot" : "rifle";
}
// Use the authored stroke for presentation even when combo scaling lowers damage.
export function contactStroke(m={}) {
  if (m.diveHeight || m.lilyBeat==="hammer" || m.variant==="dragonVaultSlam") return "slam";
  if (m.butterflyThrust || m.spearStroke==="piston" || m.foilStroke==="triple" || m.swordStroke==="thrust") return "thrust";
  return impactClass(m,"contact")==="lightMelee" ? "light" : "heavy";
}
// A branch carries its actual input stage even when two stages share melee_2.
export function bladeBeat(m) {
  return m?.chainStep ? m.chainStep-1 : m?.move_id==="melee_2" ? 1 : m?.move_id==="melee_3" ? 2 : 0;
}
// An authored down can be teched in the air; a forced down uses the same
// reaction label but has its own untouchable state in Match.
export function deriveStunKind(m = {}, delivery = "shot", downed = false) {
  if (downed) return "down";
  if (m.stun_kind) return m.stun_kind;
  if (m.applies_stun_ticks > 0) return "stun";
  if (m.launch_speed > 0) return "launch";
  const weight = impactClass(m, delivery);
  if (weight === "heavyShot" || weight === "heavyMelee" || weight === "finisher" || delivery === "contact") return "heavy";
  return "light";
}
// hitstop, hitstun, horizontal launch (m/s), vertical launch (m/s)
export const impacts={
  rifle:[3,50,9,3.7], heavyShot:[6,68,20,6.4], beam:[2,18,15,4.8],
  lightMelee:[5,32,11,4.4], heavyMelee:[9,44,21,6.8], finisher:[13,50,28,8.2],
};
