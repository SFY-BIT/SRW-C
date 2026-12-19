import { wardCenter } from "./projectile-wards.js";
import { registerUnitHooks } from "./unit-hooks.js";
// The opener picks a new intercept at each bank. The last thrust and both returns commit.
const lilac=[.80,.56,1,1], ice=[.77,.92,1,1];
const flightLegs = [
  {start:0, end:7, reach:.055, side:3.3, lift:1.65},
  {start:7, end:18, reach:.40, side:-1.65, lift:1.05},
  {start:18, end:27, reach:.70, side:1.25, lift:1.85},
  {start:27, end:41, reach:1, side:0, lift:0},
];
const finalLeg = flightLegs.at(-1);
export const moonThrustTick = finalLeg.start;
export const isMoonPass = m => m?.variant==="moonPass" || m?.variant==="moonReturn" || m?.variant==="moonFinish";
function bankProgress(t, first) {
  return first ? t*(2-t) : t*t*(3-2*t);
}

function move(id, [startup,active,recovery], damage, down, props) {
  return {move_id:id,animation_name:id,startup_ticks:startup,active_ticks:active,recovery_ticks:recovery,
    damage,down_value:down,visual_color:lilac,...props};
}
function pass(id,frames,damage,down,limit,arc,props={}) {
  return move(id,frames,damage,down,{travel:{approach:true,limit,exit:2.4,arc,start:.85,end:.12},
    melee_hitbox_forward_m:.72,melee_hitbox_radius_m:1.06,hitstun_ticks_override:43,
    cancel_window_start:frames[0]+frames[1]-1,cancel_window_end:frames[0]+frames[1]+12,...props});
}

// Each endpoint is relative to the original approach line. Banking replots the
// next leg, never the one already in flight. Positions still go through the
// match's normal per-tick terrain sweep and arena boundary.
export function advanceMoonFlight(world, a, b, m, tracking) {
  let age = a.frame - m.startup_ticks;
  if (age === 0) {
    const origin = a.pos.clone();
    const mark = tracking ? b.pos.clone() : origin.clone().addScaledVector(a.launchDir,10);
    const gap = Math.hypot(mark.x-origin.x,mark.z-origin.z);
    const stick = a.castAxis.x*a.launchDir.z - a.castAxis.z*a.launchDir.x;
    a.travelSide = stick < -.2 ? -1 : 1;
    a.moonFlight = {origin, mark, guided:tracking, compact:tracking && gap<8,
      width:Math.min(1,Math.max(.56,gap/13)),
      velocity:a.vel.clone(), bank:a.vel.clone(), lastCorner:origin.clone()};
    if (a.moonFlight.compact) {
      age = flightLegs[2].start;
      a.frame += age;
    }
  }
  const flight = a.moonFlight;
  const leg = flightLegs.find(leg => age < leg.end) ?? finalLeg;
  if (age === leg.start) {
    const {origin, mark, velocity} = flight;
    const ticks = leg.end - age;
    const thrust = age === moonThrustTick;
    flight.guided &&= tracking;
    if (flight.guided) {
      mark.copy(b.pos);
      if (thrust) {
        const lead = ticks*.68/60;
        mark.addScaledVector(b.vel,lead);
        if (!b.ground) mark.y -= 9*lead*lead;
      }
    }
    const dx = mark.x-origin.x, dz = mark.z-origin.z, gap = Math.hypot(dx,dz);
    // The short route skips the wide zigzag, but its first bank still
    // leaves the firing line before it turns to strike.
    const compactBank = flight.compact && !thrust;
    const forward = Math.min(m.travel.limit, gap*(compactBank ? .12 : leg.reach));
    const lateral = (thrust ? .95 : (compactBank ? 3.9 : leg.side)*flight.width) * a.travelSide;
    const x = gap > .01 ? dx/gap : a.launchDir.x, z = gap > .01 ? dz/gap : a.launchDir.z;
    const level = Math.max(-10,Math.min(10,mark.y-origin.y));
    velocity.set(origin.x + x*forward + z*lateral, origin.y + level*leg.reach + leg.lift*flight.width,
      origin.z + z*forward - x*lateral).sub(a.pos);
    // Carry the same 3D line through the intercept, including steep dives from K.
    if (thrust && velocity.lengthSq() > .001)
      velocity.setLength(velocity.length()+Math.min(m.travel.exit,m.travel.limit-forward));
    velocity.multiplyScalar(60/ticks).clampLength(0,thrust ? 67 : 84);
    // Keep forward travel even. Ease only the lateral and vertical motion so
    // the pilot can leave the firing line immediately, then round each bank.
    if (!thrust) {
      const along = velocity.x*x + velocity.z*z;
      flight.bank.set(velocity.x-x*along,velocity.y,velocity.z-z*along);
      velocity.sub(flight.bank);
    }
    if (flight.lastCorner.distanceToSquared(a.pos) > .25) {
      world.emit("moonTurn",a,{move:m,end:flight.lastCorner.clone(),color:m.visual_color});
      flight.lastCorner.copy(a.pos);
    }
    if (thrust && Math.hypot(velocity.x,velocity.z) > .01)
      a.face.set(velocity.x,0,velocity.z).normalize();
  }
  a.vel.copy(flight.velocity);
  if (leg !== finalLeg) {
    const ticks = leg.end-leg.start, u = (age-leg.start)/ticks;
    const first = leg.start===0 || flight.compact;
    // Average slope over this tick integrates to exactly one full bank.
    const gain = ticks*(bankProgress(u+1/ticks,first)-bankProgress(u,first));
    a.vel.addScaledVector(flight.bank,gain).clampLength(0,84);
  }
  // Pull out of the dive on contact so the return starts at the victim's
  // falling height. A missed thrust keeps its full downward momentum.
  if (a.struckAt.has(b.slot) && b.stun && b.hp)
    a.vel.y = b.vel.y + Math.max(-12,Math.min(12,(b.pos.y-a.pos.y)*18));
}
export function prepareMoonPass(kit) {
  const opener=kit.special_melee;
  const sweep=(base,variant,damage,down,nextStage)=>({...base,variant,followHeight:true,
    travel:{...base.travel,exitOffset:Math.sign(base.travel.arc)*.8},
    damage,down_value:down,hitstun_ticks_override:45,nextStage,confirmNext:true,cancel_routes:[],
    cancel_window_start:0,cancel_window_end:0});
  const finish=sweep(kit.melee_3,"moonFinish",91,65,null);
  opener.confirmNext=true;
  opener.nextStage=sweep(kit.melee_2,"moonReturn",63,20,finish);
}

function moonWardRipple(a,point) {
  const delta=point?.clone().sub(wardCenter(a)), r=a.move.shield_radius_m;
  a.wardRipple=delta ? [(delta.x*a.face.z-delta.z*a.face.x)/r,delta.y/r] : [0,0];
}

registerUnitHooks("yura",{
  prepareKit:kit=>{if (kit.special_melee) prepareMoonPass(kit);},
  moveVariants:{moonPass:{advanceTravel:advanceMoonFlight,firstContactTick:moonThrustTick},
    crescentGuard:{beforeStart:a=>{a.wardLocalAt=-Infinity;},ward:{ignoreContact:true,ripple:moonWardRipple}}},
});
