import { registerUnitHooks } from "./unit-hooks.js";
// Bit order is also the order of the six detachable skinned meshes.
export const jetNames = ["RightJetArm", "LeftJetArm", "RightJetLeg", "LeftJetLeg", "RightJetThigh", "LeftJetThigh"];
export const chloeSwordLength = 2.62;
export function cleaverGlow(actor) {
  const m=actor.move;
  if (!m?.cleaverGlow || m.ultimateName || actor.cloak || actor.dead || actor.down) return 0;
  const charge=Math.min(1,actor.frame/m.startup_ticks);
  const recovery=Math.max(0,actor.frame-m.startup_ticks-m.active_ticks+1);
  return (.45+.55*charge)*Math.max(0,1-recovery/8);
}
export function horizonYaw(t, arc = Math.PI) {
  return arc * (Math.max(0, Math.min(1, t)) - 0.5);
}
// In the vertical plane the second basis vector points down.
export function cleaverAngle(m, t) {
  const arc = m.horizonArcDeg ? (m.horizonArcDeg * Math.PI) / 180 : Math.PI;
  return m.variant === "horizonVertical" ? -Math.PI / 2 + (Math.PI / 2 + 0.24) * Math.max(0, Math.min(1, t)) : horizonYaw(t, arc);
}
// Fighter-space bearing of the hilt through preparation, release and recovery.
export function cleaverBearing(m,frame,out) {
  const yaw=cleaverAngle(m,(frame-m.startup_ticks)/Math.max(1,m.active_ticks-1));
  if(m.variant==="horizonVertical") return out.set(0,-Math.sin(yaw),Math.cos(yaw));
  return out.set((m.reverseSweep ? -1 : 1)*Math.sin(yaw),
    .42*Math.max(0,1-frame/m.startup_ticks),Math.cos(yaw)).normalize();
}
export const wholeLeg = shin => (1<<shin) | (1<<(shin+2));
const diagonalPairs = [1 | wholeLeg(3), 2 | wholeLeg(2)];
export function relayPair(actor,away=actor.partsAway) {
  const first = actor.nextDiagonal || 0;
  return [diagonalPairs[first], diagonalPairs[1-first]].find(mask => !(away & mask)) || 0;
}
export function needsDockedParts(m, a) {
  if (a.partsAway & m.requiredParts) return true;
  if (m.variant === "relay") return !relayPair(a);
  if (m.variant === "satellites" || m.variant === "bindArray") return !!a.partsAway;
  return !!(m.swordGrip && (a.partsAway & 1));
}

registerUnitHooks("chloe",{relayPair,needsDockedParts});
