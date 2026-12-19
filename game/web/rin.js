import { registerUnitHooks } from "./unit-hooks.js";
const releaseTicks = 6;
// Hip-local hand targets for the grip and scabbard mouth during an iai draw.
export const rinSayaGrip = [.136, .219, .202];
export const rinSayaMouth = [.165, .124, .157];
const remainingFrames = (m, frame) => m.startup_ticks+m.active_ticks+m.recovery_ticks-frame;
const smooth = t => { t = Math.max(0,Math.min(1,t)); return t*t*(3-2*t); };
const drawTicks = m => m.variant === "vaultCut" ? m.startup_ticks + m.travel.riseTicks*.6 : m.startup_ticks;

// Reach for the hilt on startup and let go after the blade is seated.
export function gripAmount(a) {
  const m = a.move;
  if (!m || m.directional_dash) return 0;
  return smooth(Math.min(a.frame / (drawTicks(m)*.25), remainingFrames(m,a.frame) / releaseTicks));
}

export function sayaSeatFrame(m) {
  if (!m || (m.move_id!=="melee_3" && m.variant!=="vaultCut")) return Infinity;
  return m.startup_ticks+m.active_ticks+m.recovery_ticks-releaseTicks;
}

// The flick ends before the eight-frame slide into the scabbard.
export function chiburiAmount(a) {
  const m=a.move;
  if (!Number.isFinite(sayaSeatFrame(m))) return 0;
  const recovery=a.frame-m.startup_ticks-m.active_ticks;
  const span=Math.max(1,m.recovery_ticks-14);
  return Math.sin(Math.PI*smooth(recovery/span));
}

export function drawAmount(a) {
  const m = a.move;
  if (!m || m.directional_dash) return 0;
  const prev = a.canceledMove;
  const carried = (m.move_id.startsWith("melee") || m.variant === "flameRush") && prev && !prev.directional_dash
    ? (remainingFrames(prev,a.canceledFrame)-releaseTicks)/8 : 0;
  const windup = Math.max(carried,(a.frame/drawTicks(m)-.25)/.52);
  return smooth(Math.min(windup,(remainingFrames(m,a.frame)-releaseTicks)/8));
}

registerUnitHooks("rin",{sayaSeatFrame});
