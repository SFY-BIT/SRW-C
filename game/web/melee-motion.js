import { clamp } from "./combat.js";

const TICKS_PER_SECOND = 60;
const APPROACH_ACCELERATION = 480;
const APPROACH_BRAKING = 225;
const SWING_ACCELERATION = 360;

export function startMeleeMotion(move, keepAuthoredMotion, entryDrift) {
  const branch = move.meleeBranch;
  if (keepAuthoredMotion || !move.move_id.startsWith("melee") || !move.damage || move.ultimateName ||
      branch === "back" || branch === "finish" || move.move_id === "melee_3" ||
      move.counter_stun_ticks || move.shield_radius_m || move.cloak_ticks || move.triggers_mecha_form_toggle ||
      move.travel?.approach || move.teleport_strike || move.directional_dash || move.whipSweepDeg ||
      move.rush_distance_m || move.swordBeat || move.remoteContact || move.sonicCone) return null;

  const speed = move.melee_lunge_speed || 32;
  const side = branch === "left" ? 1 : branch === "right" ? -1 : 0;
  const directRush = branch === "front" || branch === "bd";
  return {
    speed, side, ticks: 0,
    wrapAngle: !side ? 0 : clamp(.49 + Math.abs(move.startupStrafe || 0) * .19, .49, .95),
    minimumWindup: side ? Math.max(13, move.startup_ticks + 4)
      : directRush ? Math.max(10, move.startup_ticks + 2) : Math.max(11, move.startup_ticks + 3),
    remaining: move.melee_lunge_max_range_m ?? 18,
    pace: branch === "bd" ? Math.min(entryDrift.length(), speed * .7) : 0,
    swingLimit: Infinity,
  };
}

export function advanceMeleeApproach(velocity, toward, motion, gap, strikeGap) {
  const room = Math.max(0, gap - strikeGap);
  const phase = clamp((motion.ticks - 1) / 10, 0, 1);
  const angle = motion.side * motion.wrapAngle * (1 - phase ** 1.6) * clamp(room / 4, 0, 1);
  // The sidestep and forward progress share a speed budget. The heading
  // straightens as the fighter closes in, then the approach brakes at reach.
  motion.pace = Math.min(motion.speed, motion.pace + APPROACH_ACCELERATION / TICKS_PER_SECOND,
    Math.sqrt(2 * APPROACH_BRAKING * room), room * TICKS_PER_SECOND,
    motion.remaining * TICKS_PER_SECOND);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  velocity.x = (toward.x * cos + toward.z * sin) * motion.pace;
  velocity.z = (toward.z * cos - toward.x * sin) * motion.pace;
}

export function limitMeleeSwing(velocity, motion) {
  const intended = Math.hypot(velocity.x, velocity.z);
  motion.pace = Math.min(intended, motion.pace + SWING_ACCELERATION / TICKS_PER_SECOND,
    motion.speed, motion.swingLimit * TICKS_PER_SECOND);
  if (intended <= motion.pace) return;
  velocity.x *= motion.pace / intended;
  velocity.z *= motion.pace / intended;
}
