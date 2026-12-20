// Fixed 60 Hz. Direction taps are screen-relative at input, impulses are world-space.
import { Vector3 } from "three";
import { contactMove } from "./move-style.js";
import { boostTapWindow } from "./combo-chords.js";
import { SHIELD_TAP_WINDOW, SHIELD_MIN, SHIELD_MAX, SHIELD_BLOCK, SHIELD_RECOVERY, startShield } from "./shield.js";
import { burstProfile, physicsOf } from "./exvs-unit-schema.js";

const STEP_TAP_WINDOW = 12,
  STEP_TRAVEL = 8,
  STEP_BRAKE = 4,
  STEP_JUMP_FRAME = 3,
  STEP_ATTACK_FRAME = 3,
  STEP_RAINBOW_ATTACK_FRAME = 2,
  STEP_RECHAIN_FRAME = 6,
  BD_MIN = 5,
  COAST = 6;
const costs = { jump: 8, inertiaJump: 9 };
const dashCostByTier = { 2000: 26, 2500: 25, 3000: 24 };
const BD_ATTACK_DELAY = 3;
const BD_REPEAT_DELAY = 2;
const BD_STEP_DELAY = 11;
// Passive glide never extends the powered action or its cancel windows.
const TAP_GLIDE = 12, RUN_GLIDE = 14, STEP_GLIDE = 5;
const STEP_ATTACK_BRAKE = 1;
export const stepToAttackTicks = STEP_ATTACK_FRAME + 2;

/** True only when cancelling a melee / melee-category move, which produces Rainbow Step (虹ステ). */
export function isRainbowStepMove(m) {
  if (!m) return false;
  if (m.move_id === "melee" || m.move_id === "melee_2" || m.move_id === "melee_3") return true;
  if (m.variant === "horizon" || m.variant === "horizonVertical") return true;
  return contactMove(m) && m.damage > 0 && !m.cloak_ticks && !m.triggers_mecha_form_toggle &&
    !m.shield_radius_m && !m.places_trap && !m.is_beam && !m.funnel_count;
}

// Opening response only affects the first three powered ticks. Coast is the
// number of ticks before neutral braking begins; sustained thrust is separate.
const handling = {
  polearm_z: { opening: .16, coast: 5, step: 1.11, link: -1, carry: 1.10, airTurn: .083, airThrust: 1.105, airFuelCycle: 3 },
  knight_x: { coast: 0, step: 1.05, link: -1, carry: .91, airTurn: .092, airFuelCycle: 4 },
  pyro_f: { opening: .05, coast: 0, link: -1, carry: .90, airTurn: .085, airThrust: 1.10 },
  caster_a: { opening: .085, step: 1.045, carry: 1.035, link: -1, airTurn: .085, airThrust: 1.09 },
  eleanor: { opening: .075, step: 1.035, carry: 1.025, link: -1, airTurn: .083 },
  ak_amiya: { opening: .105, step: 1.055, carry: 1.04, link: -1, airTurn: .084 },
  dual_k: { opening: .045, coast: 2, airTurn: .087 },
  mecha_s: { opening: .025, coast: 3, step: .97, carry: .975, airTurn: .084 },
  rin: { coast: 3, link: -1, airTurn: .089, airThrust: 1.035 },
  chloe: { link: -1, airTurn: .081 },
  suzune: { opening: .08, step: 1.04, carry: 1.025, link: -1, airTurn: .084 },
  sylvie: { opening: .035, coast: 3, step: 1.015, airTurn: .090 },
  yura: { opening: .05, coast: 3, step: 1.025, airTurn: .089 },
  noel: { opening: .04, coast: 3, carry: 1.01, airTurn: .092 },
  meridian: { airTurn: .086 },
  melody: { airTurn: .085 },
};
const standardHandling = {};
const ironAngel = { ...handling.mecha_s, airTurn: .081, airThrust: 1.08, airFuelCycle: 3, ignition: 3, landing: 2 };
function chassis(a) {
  return a.def.behaviorId ?? a.def.character_id;
}
function handlingOf(a) {
  if (a.def.handling) return a.def.handling;
  const id = chassis(a);
  if (id === "mecha_s" && a.form) return ironAngel;
  return handling[id] ?? standardHandling;
}

// A fighter's unmodified air speed sets its handling, including during awakening.
function airHandling(a) {
  return Math.max(-2, Math.min(2, Math.round((a.def.move_speed_air - 5.5) * 1.5)));
}
// Discount whole units on the action that uses them. The red landing still
// charges the full recovery even when the last unit was spent in a burst.
// In official EXVS, awakening discounts boost ignition/step/sustained fuel burn
// while keeping normal landing recovery duration intact.
const burstEconomy = {
  blast:  {ignition:.92, step:.92, freeBurnEvery:10, landing:0},
  assault:{ignition:.88, step:.86, freeBurnEvery:8,  landing:0},
  extend: {ignition:.90, step:.88, freeBurnEvery:9,  landing:0},
};
function economy(a) {
  return a.awake ? burstEconomy[a.def.awaken_type] : undefined;
}
export function landingRecovery(a) {
  const spent = 1 - a.boost / a.def.boost_max;
  const adj = -airHandling(a) + (handlingOf(a).landing ?? 0);
  if (a.hot) return Math.max(20, 29 + adj);
  if (spent <= 0.005) return Math.max(3, 3 + Math.min(2, Math.max(0, adj)));
  const base = spent <= 0.5
    ? 12 + Math.round(spent * 8)
    : 16 + Math.round(((spent - 0.5) / 0.5) ** 1.35 * 9);
  return Math.max(10, base + adj - (economy(a)?.landing ?? 0));
}
function retreatFraction(a, direction) {
  const dx = a.pos.x - a.opponent.pos.x, dz = a.pos.z - a.opponent.pos.z;
  const {x = 0, z = 0} = direction;
  const length = Math.hypot(dx, dz) * Math.hypot(x, z);
  return length ? Math.max(0, (dx * x + dz * z) / length) : 0;
}
export function boostDashCost(a, direction) {
  return Math.min(a.def.boost_max, Math.round(baseDashCost(a) * (economy(a)?.ignition ?? 1) * (1 + .10 * retreatFraction(a, direction))));
}
function baseDashCost(a) {
  return (dashCostByTier[a.def.cost] ?? 34) + (a.ground ? 0 : handlingOf(a).ignition ?? 0);
}
export function stepCost(a) {
  return Math.min(a.def.boost_max, Math.round((baseDashCost(a) + 4) * (economy(a)?.step ?? 1)));
}
// Distance between two contacts of the same foot. Take shorter steps when
// slowing down, and lengthen the stride when an awakening increases speed.
export function jogStride(baseSpeed, speed, id) {
  const period = Math.max(.65, Math.min(.70, .70 - (baseSpeed - 4.5) / 30));
  const pace = speed / baseSpeed;
  const strideScale = id === "noel" ? .70 : id === "ak_amiya" ? .80 : 1;
  return baseSpeed * period * strideScale * (pace < 1 ? .46 + .54 * pace : 1 + .86 * (pace - 1));
}
export function movingState(a, mode = "free") {
  // A sustained run carries farther than a tap. Keep a brief window for a
  // deliberate inertia jump, then let releasing the stick actually brake.
  if (mode==="coast") a.coastUntil=a.time+(a.mobility==="bd" && a.motionFrame>=10 ? RUN_GLIDE : TAP_GLIDE);
  else if (mode==="free" && a.mobility==="stepBrake" && !a.ground) a.coastUntil=a.time+STEP_GLIDE;
  else if (mode!=="free" || a.mobility!=="coast") a.coastUntil=0;
  if (mode !== "free") a.inertiaLanding = mode === "inertiaJump" || mode === "coast" || mode === "bd";
  if (mode !== "bd") a.airDash = false;
  if (mode !== "step" && mode !== "stepBrake") a.rainbowStep = false;
  a.mobility = mode;
  a.motionFrame = 0;
  if (mode === "coast") a.coastBrakeScale = 1;
}
export function resetMovement(a) {
  movingState(a);
  a.rainbowStep = false;
  a.inertiaLanding = false;
  a.bdAttackReadyAt = 0;
  a.bdStepReadyAt = 0;
  a.impulse.set(0, 0, 0);
  a.steerRate = a.thrust = a.bank = 0;
  a.lastJump = -Infinity;
  a.jumpControlsBD = false;
  a.jumpTapSpend = a.dashPrepaid = 0;
  a.lastStick = null;
  a.riseJump = a.riseBoost = false;
  a.launchRecoverable = false;
  a.queuedAxes.delete("boost");
  a.stepDirection.set(0, 0, 0);
  a.queue.delete("jump");
  a.queue.delete("boost");
  a.queue.delete("step");
  a.queue.delete("shield");
}
export function spend(w, a, n, jumpInput=false) {
  const wasHot = a.hot;
  if (jumpInput && a.chordPrefix?.mask===4) a.chordPrefix.jumpSpent+=Math.min(a.boost,n);
  a.boost = Math.max(0, a.boost - n);
  if (a.boost === 0) a.hot = true;
  if (!wasHot && a.hot) w.emit("overheat", a);
}
export function directionGesture(last,tap,now) {
  if (!last) return;
  const gap=now-last.frame;
  if ((tap.id==="up" || tap.id==="pad2") && (last.id==="down" || last.id==="pad6") &&
      gap<=SHIELD_TAP_WINDOW) return "shield";
  // A second edge without a sampled neutral is a release/repress within one tick.
  if (last.id===tap.id && now-(last.neutralAt ?? now)<=STEP_TAP_WINDOW) return "step";
}
// The upstream sampler sends explicit releases, including between two ticks.
// A release starts the double-tap window but never replaces the direction.
export function consumeNeutral(last,tap,now) {
  if(tap.id!=="neutral")return false;
  if(last && (!tap.from || tap.from===last.id))last.neutralAt??=now;
  return true;
}
export function markStickNeutral(last,input,now) {
  if (last && last.neutralAt==null && !input.x && !input.z) last.neutralAt=now;
}
// Count physical edges, including quick down/up pairs between two simulation ticks.
export function collectMovement(a, c, edges, now) {
  const previousBoost = a.queue.get("boost");
  const previousStep = a.queue.get("step");
  if (!c.held?.jump) a.jumpControlsBD = false;
  if (a.land) a.jumpTapSpend = a.dashPrepaid = 0;
  // A chord spent this jump press, so it never reaches the edges. BD is still two
  // jump presses: keep it as the anchor for the tap that ignites the dash.
  if (c.chordJump) a.lastJump = now;
  for (const tap of c.directionTaps || []) {
    if(consumeNeutral(a.lastStick,tap,now))continue;
    const action = directionGesture(a.lastStick,tap,now);
    if (action === "step") a.stepDirection.set(tap.x,0,tap.z).normalize();
    if (action) a.queue.set(action,now);
    a.lastStick = action ? null : {id:tap.id,frame:now};
  }
  markStickNeutral(a.lastStick,c,now);
  for (const key of edges) {
    if (key === "jump") {
      const doubleTap = now - a.lastJump <= boostTapWindow;
      // The second C belongs to BD until release, even if ignition was denied.
      a.jumpControlsBD = !!c.held?.jump && doubleTap;
      if (doubleTap) {
        a.dashPrepaid = a.jumpTapSpend;
        a.queue.delete("jump");
        a.queue.set("boost", now);
        // Keep now as the tap anchor until startMovement actually ignites BD,
        // so an expired buffer during landing/hitstun does not drop the next tap to a jump.
        a.lastJump = now;
      } else {
        a.jumpTapSpend = 0;
        a.lastJump = now;
        a.queue.set("jump", now);
      }
    } else if (key === "boost" || key === "step" || key === "shield") {
      if (key === "boost") a.dashPrepaid = 0;
      if (key === "step")
        a.stepDirection.copy(a.axis.lengthSq() ? a.axis : a.face);
      a.queue.set(key, now);
    }
  }
  if (a.queue.get("step") === now && previousStep !== now) a.stepSwitchedTarget = false;
  if (a.queue.get("boost") === now && previousBoost !== now) {
    a.queuedAxes.delete("boost");
    if ((a.mobility === "shield" || a.mobility === "shieldRecovery" || a.down) && a.axis.lengthSq())
      a.queuedAxes.set("boost",a.axis.clone());
  }
}
// Transform an input already projected by the old camera into the new lock basis.
export function rotateLockDirection(dir,target,view) {
  if (!view || Math.hypot(view.x,view.z)<.001 || Math.hypot(target.x,target.z)<.0001) return dir;
  const yaw=Math.atan2(target.x,target.z)-Math.atan2(view.x,view.z);
  const x=dir.x,z=dir.z,cos=Math.cos(yaw),sin=Math.sin(yaw);
  dir.x=x*cos+z*sin;
  dir.z=z*cos-x*sin;
  return dir;
}
// Only a new maneuver follows the new reticle. Travel already under way
// remains in world space. Store the new bearing through a legal input buffer.
export function switchMovementBearing(a, view, frame) {
  const boost = a.queue.get("boost") === frame, step = a.queue.get("step") === frame;
  if (!boost && !step) return;
  const target = a.opponent.pos.clone().sub(a.pos).setY(0);
  if (target.lengthSq()<1e-8) return;
  if (boost && !a.axis.lengthSq() && Math.hypot(a.vel.x,a.vel.z)<=.8)
    a.queuedAxes.set("boost",target.clone().normalize());
  if (!view || Math.hypot(view.x,view.z)<.001) return;
  if (step) { rotateLockDirection(a.stepDirection,target,view); a.stepSwitchedTarget=true; }
  if (boost && a.axis.lengthSq()) a.queuedAxes.set("boost",rotateLockDirection(a.axis.clone(),target,view));
}
export function airRecover(w,a,input) {
  const dir = new Vector3(input.x || 0,0,input.z || 0).clampLength(0,1);
  a.stun = 0;
  a.tumbling = false;
  a.launchRecoverable = false;
  a.trackEpoch++;
  // EXVS Ukemi restores boost up to 50% when not overheated.
  if (!a.hot && a.boost < a.def.boost_max * 0.5) a.boost = a.def.boost_max * 0.5;
  a.vel.x = a.vel.x*.5 + dir.x*a.def.move_speed_air;
  a.vel.z = a.vel.z*.5 + dir.z*a.def.move_speed_air;
  a.vel.y = Math.max(2.4,Math.min(4,a.vel.y));
  movingState(a,"ukemi");
  w.emit("ukemi",a);
}
export function mayAttack(a) {
  // An inertia jump can change the mobility state before BD startup ends.
  if (a.time < a.bdAttackReadyAt) return false;
  switch (a.mobility) {
    case "ukemi":
    case "shield":
    case "shieldRecovery":
      return false;
    case "step":
      return a.motionFrame >= (a.rainbowStep ? STEP_RAINBOW_ATTACK_FRAME : STEP_ATTACK_FRAME);
    case "stepBrake":
      return true;
    case "bd":
      return a.motionFrame >= BD_ATTACK_DELAY - 1;
    default:
      return true;
  }
}
export function plantsFeet(m) {
  return (
    contactMove(m) ||
    m.is_ashidome ||
    m.directional_dash ||
    m.counter_stun_ticks ||
    m.triggers_mecha_form_toggle
  );
}
export function afterAttackInput(a) {
  // walk_fire：移动射击武器（BR 类），转向射击不打断地面移动（EXVS 移動撃ち）。
  if ((plantsFeet(a.move) || a.turnShotTicks) && !a.move.walk_fire) {
    const carrying = a.mobility === "bd" || a.mobility === "coast" || a.mobility === "step" || a.mobility === "inertiaJump";
    a.inertiaLanding = false;
    movingState(a);
    if (contactMove(a.move) && carrying && !a.turnShotTicks) {
      a.vel.x *= .55;
      a.vel.z *= .55;
    } else if (contactMove(a.move) || a.move.directional_dash || a.turnShotTicks) a.vel.x = a.vel.z = 0;
  } else if ((a.mobility === "bd" || a.mobility === "step" || a.mobility === "stepBrake") && a.move.variant !== "emotionFlare") movingState(a, "coast");
}
function speedScale(a) {
  const awaken = a.awake ? burstProfile(a).speedMult : 1;
  return (a.phantomTicks || a.mepeTicks ? 1.22 : 1) * (a.frozen ? a.slow : 1) * awaken;
}
export function moveSpeed(a) {
  return (a.ground ? a.def.move_speed_ground : a.def.move_speed_air) * speedScale(a);
}
function dashScale(a) {
  return speedScale(a) * (a.airDash ? handlingOf(a).airThrust ?? 1 : 1);
}
export function frostSprinting(a) {
  return (a.def.behaviorId ?? a.def.character_id)==="pyro_f" && a.ground && a.mobility==="bd" && !a.stun && !a.down && !a.dead;
}
// All fighters resolve movement edges before either fighter dispatches an attack.
export function startMovement(w, a) {
  if (a.dead || !a.hp || a.down || a.stun || a.stop || a.land || a.move?.supportShot) return;
  if (a.mobility === "ukemi") return;
  if (a.mobility === "shieldRecovery") {
    if (a.motionFrame >= SHIELD_RECOVERY) movingState(a);
    else if (!(a.queue.has("boost") || a.queue.has("step"))) return;
  }
  const mode = a.mobility;
  const captured = a.queue.has("boost") && a.queuedAxes.get("boost");
  const dir = captured || (a.axis.lengthSq() ? a.axis : a.face);
  // A second direct trigger during the opening surge cannot buy that same
  // surge again. A deliberate change of bearing still uses the repeat gate.
  if (mode==="bd" && !a.move && a.motionFrame<BD_MIN && a.queue.has("boost") &&
      (!captured && !a.axis.lengthSq() ||
       a.impulse.dot(dir) >= .92 * a.impulse.length() * dir.length())) {
    a.queue.delete("boost");
    a.queuedAxes.delete("boost");
    a.dashPrepaid=0;
  }
  // An ordinary Step + BD on one tick follows the same two paid actions as
  // adjacent ticks. Preserve the BD if Step is illegal or both cannot be paid.
  const dashCost = a.queue.has("boost") ? Math.max(1, boostDashCost(a, dir) - a.dashPrepaid) : 0;
  const stepDash = dashCost && a.queue.has("step") && a.queue.get("step")===a.queue.get("boost") &&
    !a.move && (mode==="free" || mode==="coast" || mode==="inertiaJump" || mode==="freefall") &&
    a.time>=a.bdStepReadyAt && a.boost>=stepCost(a)+dashCost;
  if (!stepDash && !a.hot && dashCost && a.boost >= dashCost &&
      (mode !== "shield" || w.frame - a.shieldHitFrame >= SHIELD_BLOCK)) {
    // Step can be cancelled on the next tick. Repeating BD needs its own startup.
    if (mode === "bd" && a.motionFrame < BD_REPEAT_DELAY) return;
    if (a.move?.whiffDashAfter && !a.struckAt.size && a.frame<a.move.whiffDashAfter) return;
    if (a.move?.dashCancelAfter && a.frame < a.move.dashCancelAfter) return;
    // Allow immediate BD-cancel shooting (ズンダ / BDC) once the main shot has fired;
    // only gate accidental cancel on an unspent non-BR startup frame if needed.
    if (captured) a.axis.copy(captured);
    a.queuedAxes.delete("boost");
    a.queue.delete("boost");
    a.dashPrepaid = 0;
    a.queue.delete("jump");
    a.queue.delete("step");
    a.queue.delete("shield");
    // An earlier or simultaneous CS release must not restart the cast after this cancel.
    a.queue.delete("charge_shot");
    a.lastJump = -Infinity;
    if (a.move) {
      if (a.chordPrefix?.mask===4 && !a.held.boost) a.chordPrefix.dashParent=a.move;
      w.emit("cancelSnap", a, { cancelledMove: a.move });
    }
    a.move = null;
    const ice=(a.def.behaviorId ?? a.def.character_id)==="pyro_f" && a.ground;
    a.airDash = !a.ground;
    const cruiseStat = Math.max(a.def.move_speed_ground, a.def.move_speed_air * 1.04);
    const cruiseScale = physicsOf(a).bdCruiseScale ?? 3.60;
    a.impulse
      .copy(dir)
      .normalize()
      .multiplyScalar(cruiseStat * (ice ? 4.00 : chassis(a) === "knight_x" ? 4.05 : cruiseScale));
    a.steerRate = 0;
    // A ground dash skims above the floor long enough for a mobile BR cancel.
    if (a.ground) a.vel.y = ice ? 0 : 6;
    else if (a.vel.y < 0) {
      // Ease out of a descent, with enough clearance to finish a low BD into BR.
      const height = a.pos.y - (w.terrain.height?.(a.pos, a.pos) ?? 0);
      const clearance = Math.max(0, Math.min(1, height - .6));
      a.vel.y = Math.max(-6, .8 * a.vel.y) * clearance;
    } else a.vel.y = Math.min(a.vel.y, 5);
    a.ground = ice;
    if (ice) a.trackEpoch++;
    movingState(a, "bd");
    a.bdAttackReadyAt = a.time + BD_ATTACK_DELAY;
    a.bdStepReadyAt = a.time + Math.max(1, BD_STEP_DELAY + Math.min(0, handlingOf(a).link ?? 0));
    spend(w, a, dashCost,!a.held.boost);
    w.emit("dash", a, {frostSprint:ice});
    return;
  }
  const stepExit = a.queue.has("step") && !a.hot && a.boost >= stepCost(a);
  if (mode === "shield" && !(stepExit && a.motionFrame >= SHIELD_MIN &&
      w.frame-a.shieldHitFrame >= SHIELD_BLOCK)) {
    if (w.frame - a.shieldHitFrame < SHIELD_BLOCK || a.motionFrame < SHIELD_MIN) return;
    if (a.held.up && !a.held.down && !a.hot && a.boost > 0 && a.motionFrame < SHIELD_MAX) spend(w,a,1);
    else movingState(a, "shieldRecovery");
    return;
  }
  if (mode === "shieldRecovery" && !stepExit) return;
  const m = a.move;
  const recoverableWeapon = m && a.moveSpent && !m.nextStage && !m.ultimateName &&
    a.frame >= m.startup_ticks + m.active_ticks &&
    a.frame >= m.startup_ticks + m.active_ticks + m.recovery_ticks - 4;
  if (a.queue.has("shield") && (!m || recoverableWeapon) && !a.spawnGuard && !a.cloak &&
      (mode === "free" || mode === "coast" || mode === "freefall" || mode === "inertiaJump" ||
       (mode === "bd" && a.motionFrame >= BD_MIN) || (mode === "stepBrake" && a.motionFrame >= STEP_ATTACK_BRAKE))) {
    if (m) { w.emit("cancelSnap",a,{cancelledMove:m}); a.move=null; }
    a.inertiaLanding = false;
    startShield(a);
    return;
  }
  if (a.hot) return;
  const stepCancelableMove = !a.move || (!a.move.noStepCancel && (contactMove(a.move) ||
    a.move.move_id?.startsWith("melee") || a.move.move_id === "special_melee" ||
    a.move.directional_dash ||
    (a.moveSpent && !a.move.supportShot && !a.move.ultimateName &&
      (a.frame >= a.move.startup_ticks + 1 || a.frame >= (a.move.cancel_window_start || a.move.startup_ticks + a.move.active_ticks)))));
  const canStepFromStep = mode !== "step" || !!a.move || a.motionFrame >= STEP_RECHAIN_FRAME;
  if (
    a.queue.has("step") &&
    stepCancelableMove &&
    canStepFromStep &&
    a.time >= a.bdStepReadyAt &&
    a.boost >= stepCost(a)
  ) {
    const cancelledMove = a.move;
    const rainbow = isRainbowStepMove(cancelledMove);
    a.lockStepPivot = a.stepSwitchedTarget && a.face.dot(a.stepDirection)<-.65;
    a.queue.delete("step");
    a.queue.delete("jump");
    if (stepDash) a.queuedAxes.set("boost",dir.clone());
    else a.queue.delete("boost");
    a.impulse
      .copy(a.stepDirection.lengthSq() ? a.stepDirection : dir)
      .normalize()
      .multiplyScalar(moveSpeed(a) * (rainbow ? 5.50 : 5.10) * (handlingOf(a).step ?? 1));
    if (cancelledMove) w.emit("cancelSnap", a, { cancelledMove, rainbow });
    a.move = null;
    a.trackEpoch++;
    movingState(a, "step");
    a.rainbowStep = rainbow;
    spend(w, a, stepCost(a));
    w.emit("step", a, { rainbow, cancelledMove });
    return;
  }
  const mobileVolley = a.move?.variant === "emotionFlare" && (mode === "bd" || mode === "coast");
  const mobileCancelJump = a.move && !plantsFeet(a.move) && !a.turnShotTicks && a.moveSpent &&
    a.frame >= Math.min(a.move.cancel_window_start || Infinity, a.move.startup_ticks + a.move.active_ticks);
  if (!a.queue.has("jump") || (a.move && !mobileVolley && !mobileCancelJump)) return;
  const stepJump = (mode === "step" && a.motionFrame >= STEP_JUMP_FRAME) || mode === "stepBrake";
  const carryJump = a.inertiaLanding && !a.ground &&
    (a.vel.x * a.vel.x + a.vel.z * a.vel.z) > (moveSpeed(a) * 1.4) ** 2;
  if ((mode === "bd" || mode === "coast" || stepJump || carryJump) && a.boost >= costs.inertiaJump) {
    if (a.move && mobileCancelJump) {
      w.emit("cancelSnap", a, { cancelledMove: a.move });
      a.move = null;
    }
    a.queue.delete("jump");
    a.impulse.set(a.vel.x, 0, a.vel.z);
    // Keep the jump's ballistic carry through the coast cancel window or Step (Fuwaste).
    if (mode === "coast") a.impulse.divideScalar(a.coastBrakeScale);
    // A Step hop carries the remaining slide, not a second dash. Never
    // reconstruct cancelled velocity after a wall or the end of braking.
    else if (stepJump) a.impulse.clampLength(0, moveSpeed(a) * 2.5);
    a.impulse.multiplyScalar(handlingOf(a).carry ?? physicsOf(a).inertiaCarry ?? 1);
    a.vel.y = (stepJump ? 8.2 : 8.8) + airHandling(a) * .2;
    a.ground = false;
    movingState(a, "inertiaJump");
    spend(w, a, costs.inertiaJump,true);
    w.emit("inertiaJump", a);
  } else if (
    a.boost >= costs.jump &&
    mode === "free" && a.ground
  ) {
    if (a.move && mobileCancelJump) {
      w.emit("cancelSnap", a, { cancelledMove: a.move });
      a.move = null;
    }
    movingState(a);
    a.queue.delete("jump");
    a.inertiaLanding = false;
    a.vel.y = 8.0;
    a.ground = false;
    const spendJump = Math.min(a.boost, costs.jump);
    a.jumpTapSpend += spendJump;
    spend(w, a, costs.jump,true);
  } else if (
    a.boost >= costs.jump &&
    mode === "freefall" && !a.ground
  ) {
    if (a.move && mobileCancelJump) {
      w.emit("cancelSnap", a, { cancelledMove: a.move });
      a.move = null;
    }
    movingState(a);
    a.inertiaLanding = true;
    a.queue.delete("jump");
    a.vel.y = Math.max(a.vel.y, 0) + 6.4;
    a.jumpTapSpend += Math.min(a.boost, costs.jump);
    spend(w, a, costs.jump, true);
  }
}
export function signedHeading(from, to) {
  return Math.atan2(
    from.z * to.x - from.x * to.z,
    from.x * to.x + from.z * to.z,
  );
}
export function turnToward(face, direction, limit, gain = 1) {
  if (direction.x * direction.x + direction.z * direction.z < 1e-10) return 0;
  const gap = signedHeading(face, direction);
  const turn = Math.max(-limit, Math.min(limit, gap * gain));
  const yaw = Math.atan2(face.x, face.z) + turn;
  face.set(Math.sin(yaw), 0, Math.cos(yaw));
  return Math.abs(gap - turn);
}
function approach(current, target, by) {
  return current + Math.max(-by, Math.min(by, target - current));
}
const steer = new Vector3();
function poweredClimb(w, a, cap = physicsOf(a).climbMaxSpeed ?? 8.0) {
  // Ballistic lift is already paid for. Charge the motor when it adds lift.
  if (a.vel.y >= cap) return;
  const fuel = Math.min(2, a.boost);
  a.vel.y = Math.min(cap, a.vel.y + (physicsOf(a).climbAccel ?? 0.54) * fuel);
  // A physical first tap can already have fired the airborne motor. Its
  // first tick counts towards a subsequent double-tap ignition exactly once.
  if (a.lastJump >= w.frame - 3 && a.mobility === "free") a.jumpTapSpend += Math.min(a.boost, fuel);
  spend(w, a, fuel, true);
}
export function advanceMovement(w, a, held) {
  const m = a.move,
    speed = moveSpeed(a),
    phys = physicsOf(a);
  if (a.mobility === "shield" || a.mobility === "shieldRecovery") {
    a.motionFrame++;
    if (a.mobility === "shield") {
      a.vel.x *= a.ground ? .65 : .88;
      a.vel.z *= a.ground ? .65 : .88;
      if (!a.ground) a.vel.y -= (phys.gravityShield ?? 12) / 60;
    } else if (!a.ground) a.vel.y -= (phys.gravityAir ?? 23) / 60;
    return true;
  }
  if (!a.ground && a.mobility !== "bd") {
    // A mobile BR can use the low dash's remaining lift during shooting coast.
    const skimShot = a.mobility === "coast" && m?.move_id === "main_shot" && !plantsFeet(m) &&
      a.pos.y - (w.terrain.height?.(a.pos, a.pos) ?? 0) < 1;
    const gravity = skimShot ? 6 : a.mobility === "freefall" ? (phys.gravityLand ?? 29) : (phys.gravityAir ?? 23);
    a.vel.y -= gravity / 60;
  }
  if (m && a.turnShotTicks && a.frame < m.startup_ticks && !a.ground) a.vel.y = 0;
  if (a.down || a.stun || a.land) {
    movingState(a);
    // Most reactions clear horizontal speed on hit. A launching impact
    // keeps its impulse through hitstop and scrubs speed as the body lands.
    // Keep a fraction of actual touchdown velocity for three recovery ticks.
    // A hit, overheat or the fourth tick plants the feet immediately.
    if (a.down || a.stun || a.hot || a.landingLength - a.land > 3) a.inertiaLanding = false;
    const drag = a.down ? (a.ground ? .66 : .96) : a.stun ? .81 : a.inertiaLanding ? .65 : 0;
    a.vel.x *= drag;
    a.vel.z *= drag;
    return false;
  }
  if (a.hot && a.mobility === "free") {
    // Empty boost disables propulsion. Airborne momentum still decays under drag.
    a.vel.x *= a.ground ? 0 : 0.974;
    a.vel.z *= a.ground ? 0 : 0.974;
    return false;
  }
  a.motionFrame++;
  switch (a.mobility) {
    case "ukemi":
      a.vel.x *= .96;
      a.vel.z *= .96;
      if (a.motionFrame >= 4) movingState(a);
      return true;
    case "step": {
      const pace = 1 - .08 * Math.max(0, a.motionFrame - 5);
      a.vel.x = a.impulse.x * pace;
      a.vel.z = a.impulse.z * pace;
      if (!a.ground) a.vel.y = Math.min(a.vel.y + 0.24, 0);
      if (a.motionFrame >= STEP_TRAVEL) movingState(a, "stepBrake");
      return true;
    }
    case "stepBrake": {
      if (!a.ground) {
        // Keep enough velocity for a late Step jump. Neutral drag takes
        // over after recovery, with no velocity reconstructed through walls.
        a.vel.x += (a.axis.x*speed-a.vel.x)*.10;
        a.vel.z += (a.axis.z*speed-a.vel.z)*.10;
        a.inertiaLanding=true;
        if (a.motionFrame >= STEP_BRAKE) movingState(a);
        return true;
      }
      // A held direction carries into normal movement as the foot plants.
      const stride = !a.hot ? speed : 0;
      a.vel.x += (a.axis.x * stride - a.vel.x) * .28;
      a.vel.z += (a.axis.z * stride - a.vel.z) * .28;
      if (a.motionFrame >= STEP_BRAKE) movingState(a);
      return true;
    }
    case "bd": {
      // The nozzle turns first; velocity catches up to the thrust heading.
      const error = a.axis.lengthSq() ? signedHeading(a.impulse, a.axis) : 0;
      const profile = handlingOf(a);
      const turnLimit = a.airDash ? (profile.airTurn ?? .095) * 1.45 : (phys.bdTurnRate ?? .125);
      const targetRate = Math.max(-turnLimit, Math.min(turnLimit, error * .65));
      a.steerRate += (targetRate - a.steerRate) * (a.airDash ? .52 : .45);
      const yaw = Math.atan2(a.impulse.x, a.impulse.z) + a.steerRate;
      const cruise = a.impulse.length();
      a.impulse.set(Math.sin(yaw) * cruise, 0, Math.cos(yaw) * cruise);
      // Explosive EXVS-style opening thrust burst before settling into cruise.
      const baseResponse = chassis(a) === "knight_x" ? .78 : a.motionFrame <= 2 ? .75 : a.motionFrame <= 4 ? .60 : .46;
      const response = Math.min(1, baseResponse + (a.motionFrame <= 3 ? handlingOf(a).opening ?? 0 : 0));
      const openingFactor = phys.bdInitialFactor ?? 1.12;
      const burstSurge = a.motionFrame <= 3 ? openingFactor : a.motionFrame <= 6 ? 1 + (openingFactor - 1) * 0.4 : 1;
      // Keep the unmodified thrust vector so speed modes can start or expire mid-dash.
      const pace = (1 - .08 * retreatFraction(a, a.impulse)) * dashScale(a) * burstSurge;
      a.vel.x += (a.impulse.x * pace - a.vel.x) * response;
      a.vel.z += (a.impulse.z * pace - a.vel.z) * response;
      a.vel.y *= 0.82;
      if (a.motionFrame >= BD_MIN) {
        const cycle = a.airDash ? profile.airFuelCycle ?? 4 : 5;
        if (!a.hot && (held.jump || held.boost || a.axis.lengthSq()>.01)) {
          const chargedTick = a.motionFrame - Math.floor(a.motionFrame / cycle);
          const discount = economy(a)?.freeBurnEvery;
          if (a.motionFrame % cycle && (!discount || chargedTick % discount)) spend(w,a,1,!held.boost);
        } else movingState(a, "coast");
      }
      return true;
    }
    case "freefall":
      a.vel.x *= .993;
      a.vel.z *= .993;
      return true;
    case "coast": {
      if (!a.ground) {
        // Airborne BD release glides under aerodynamic drag instead of snapping to zero.
        const airDrag = m ? .988 : a.axis.lengthSq() ? .986 : .978;
        if (!a.hot && !m && a.axis.lengthSq()) {
          steer.copy(a.axis).normalize().multiplyScalar(Math.max(speed, Math.hypot(a.vel.x, a.vel.z)));
          a.vel.x += (steer.x - a.vel.x) * .045 * a.axis.length();
          a.vel.z += (steer.z - a.vel.z) * .045 * a.axis.length();
        }
        a.vel.x *= airDrag;
        a.vel.z *= airDrag;
        a.coastBrakeScale *= airDrag;
        if (a.motionFrame >= COAST) {
          a.inertiaLanding = true;
          movingState(a);
        }
        return true;
      }
      // On ground, moving shots carry through windup then brake cleanly toward walking speed.
      const remaining = COAST - a.motionFrame;
      const projected = (a.vel.x * a.axis.x + a.vel.z * a.axis.z) * speed;
      const speedSq = a.vel.x * a.vel.x + a.vel.z * a.vel.z;
      const walkShare = speedSq && !a.hot ? Math.max(0, Math.min(1, projected / speedSq)) : 0;
      const brake = m || a.motionFrame <= (handlingOf(a).coast ?? 4) ? 1 : (remaining + walkShare) / (remaining + 1);
      a.coastBrakeScale *= brake;
      const drag = (.984 - .022 * Math.sin(Math.PI * a.motionFrame / COAST)) * brake;
      a.vel.x *= drag;
      a.vel.z *= drag;
      if (a.motionFrame >= COAST) movingState(a);
      return true;
    }
    case "inertiaJump":
      a.impulse.multiplyScalar(0.992);
      if (!a.hot && a.axis.lengthSq()) {
        // Steer the inherited dash momentum; an aligned stick extends the arc.
        steer.copy(a.axis).normalize().multiplyScalar(Math.max(speed, a.impulse.length()) + .6 * speed);
        a.impulse.lerp(steer, .05 * a.axis.length());
      }
      a.vel.x = a.impulse.x;
      a.vel.z = a.impulse.z;
      if (!a.hot && !m && held.jump && !a.jumpControlsBD && a.motionFrame > 5) poweredClimb(w,a,6.8);
      if (a.ground && a.motionFrame >= 45) movingState(a);
      return true;
  }
  const hard = m && (plantsFeet(m) || a.turnShotTicks);
  const recovery = m && a.frame >= m.startup_ticks + m.active_ticks;
  const mobilePrimary = a.ground && m?.move_id==="main_shot" && !hard && !m.supportShot;
  const pace = m?.walk_fire ? 1 : hard ? 0 : mobilePrimary ? (recovery ? .76 : .86) :
    m ? (recovery ? 0.22 : 0.58) : 1;
  // Ground traction brakes an action. In air unpowered movement preserves flight
  // glide momentum under light aerodynamic decay instead of snapping back to walk speed.
  if (hard) {
    const smoothMeleeSlide = contactMove(m) && !m.directional_dash && !m.rush_distance_m &&
      !a.struckAt.size && (a.frame <= 1 || a.frame >= m.startup_ticks + m.active_ticks);
    if (smoothMeleeSlide) {
      // Preserve entry/whiff slide smoothly instead of snapping horizontal speed to 0.
      const slide = a.ground ? 0.80 : 0.88;
      a.vel.x *= slide;
      a.vel.z *= slide;
      if (!a.ground) a.inertiaLanding = true;
    } else if (contactMove(m) || m.directional_dash || a.turnShotTicks) {
      a.vel.x = a.vel.z = 0;
    } else {
      const slide = m.ashidomeSlide ?? (a.ground ? .68 : .76);
      a.vel.x *= slide;
      a.vel.z *= slide;
    }
  } else if (!a.ground && (!m || (!plantsFeet(m) && !a.turnShotTicks)) && a.inertiaLanding) {
    const stick = a.axis.length();
    const airSpeed = Math.hypot(a.vel.x, a.vel.z);
    if (!stick && !m && a.coastUntil && a.time>a.coastUntil) {
      // Shed a fixed amount of speed per tick, easing the final few ticks.
      // Use actual velocity so a wall or a hit cannot reintroduce momentum.
      const drag=1-Math.min(.32,.25*speed/Math.max(.001,airSpeed));
      a.vel.x *= drag;
      a.vel.z *= drag;
    } else if (airSpeed > speed * 1.05) {
      const airDrag = stick ? .990 : m || a.time<=a.coastUntil ? .982 : .85;
      a.vel.x *= airDrag;
      a.vel.z *= airDrag;
      if (stick) {
        steer.copy(a.axis).normalize().multiplyScalar(airSpeed * airDrag);
        a.vel.x += (steer.x - a.vel.x) * .055 * stick;
        a.vel.z += (steer.z - a.vel.z) * .055 * stick;
      }
    } else {
      const drag = 1 - (m ? .022 : .15) * (1 - stick);
      a.vel.x = approach(a.vel.x * drag, a.axis.x * speed * pace, .32 * stick);
      a.vel.z = approach(a.vel.z * drag, a.axis.z * speed * pace, .32 * stick);
    }
  } else {
    const stick = a.axis.length();
    const drag = a.ground ? 1 : 1 - .026 * (1 - stick);
    const acceleration = a.ground ? .83 : .3 * stick;
    a.vel.x = approach(a.vel.x * drag, a.axis.x * speed * pace, acceleration);
    a.vel.z = approach(a.vel.z * drag, a.axis.z * speed * pace, acceleration);
  }
  if (held.jump && !a.jumpControlsBD && !m && !a.ground) {
    if (a.mobility === "freefall") movingState(a);
    poweredClimb(w, a, phys.climbMaxSpeed ?? 8.0);
    return true;
  }
  return false;
}
