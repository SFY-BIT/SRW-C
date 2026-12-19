// Simulation ticks at 60 Hz. One paid horizontal maneuver can carry one primary.
const coastTicks = 8;
const afterShotTicks = 6;

export function trackLevelFlight(a) {
  const mode = a.mobility;
  const travel = mode === "bd" || mode === "step";
  const horizontal = travel || mode === "stepBrake" || mode === "coast" || mode === "free";
  const jumping = mode === "free" && !a.move && (a.vel.y > 0 || (a.held.jump && !a.jumpControlsBD));
  // Resolve jump/guard before a simultaneous primary can consume the previous maneuver.
  if (a.ground || a.hot || !horizontal || jumping) {
    a.levelFlight = null;
    return;
  }
  if (!travel && mode !== "stepBrake") return;
  if (travel && a.motionFrame === 0) {
    a.levelFlight = {until: a.time, shot: null};
    // A ground BD still has its short takeoff arc. Air maneuvers level off in place.
    if (a.airDash || a.mobility === "step") a.vel.y = 0;
  }
  if (a.levelFlight) a.levelFlight.until = Math.max(a.levelFlight.until, a.time + coastTicks);
}

export function carryLevelShot(a, eligible) {
  const flight = a.levelFlight;
  if (!flight) return;
  if (eligible && !flight.shot && a.time <= flight.until) {
    flight.shot = a.move;
    // Budget the normal windup and at most five extra pivot ticks. A blocked
    // returning part must not keep a pilot suspended indefinitely.
    flight.until = a.time + a.move.startup_ticks - 1 + 5 + afterShotTicks;
    a.vel.y = 0;
  } else a.levelFlight = null;
}

export function releaseLevelShot(a, move) {
  if (a.levelFlight?.shot === move) a.levelFlight.until = a.time + afterShotTicks;
}

export function applyLevelFlight(a, wasHurt, terrain) {
  const flight = a.levelFlight;
  if (!flight) return;
  if (!a.ground && !a.hot && !wasHurt && a.time <= flight.until) {
    // A paid opening remains level. Sustaining direction alone cannot hold
    // altitude forever. Do not disturb the low ground-dash takeoff arc.
    if (a.mobility==="bd" && a.motionFrame>12 && a.airDash && !flight.shot) {
      // Double-jump BD starts a few centimetres off the floor. Skim while
      // thrust is paid, without lifting the fighter up steps or through walls.
      const height=a.pos.y-(terrain?.height?.(a.pos,a.pos) ?? 0);
      a.vel.y=-Math.min(1.35,(a.motionFrame-12)*.09,Math.max(0,height-.12)*12);
    } else a.vel.y = Math.max(0, a.vel.y);
  }
  else a.levelFlight = null;
}
