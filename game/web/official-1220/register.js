import {registerUnitHooks} from "../unit-hooks.js";
import {spend} from "../locomotion.js";
import {launchFrog,conductFrog} from "./milk-frogs.js";

// Only these built-in definitions were compiled with upstream prepare().
// EX content cannot opt into this path by supplying a flag in JSON.
registerUnitHooks("gi_lumine",{preparedKit:true});
registerUnitHooks("doubao",{
  preparedKit:true,
  launchFunnel(w,s) {
    if (!s.m.frogMode) return false;
    launchFrog(s,w);
    w.weapons.push(s);
    return true;
  },
  conductFunnel:conductFrog
});

registerUnitHooks("yukishiro_18",{
  preparedKit:true,
  moveVariants:{
    iceRoll:{
      advanceTravel(w,a,b,m) {
        const phase=(a.frame-m.startup_ticks+.5)/m.active_ticks;
        a.vel.copy(a.launchDir).multiplyScalar(m.dash_distance_m*60/m.active_ticks);
        a.vel.y=120*m.travel.rise/m.active_ticks*Math.max(0,1-phase);
      },
      onEnd(w,a) {
        if(a.ground || a.hot || a.forcedFall) return;
        a.glideTicks=1;
        a.iceRelease=-18;
        a.iceEdge=Math.sign(a.launchDir.x*a.face.z-a.launchDir.z*a.face.x)||1;
        a.impulse.copy(a.launchDir).setY(0).normalize();
        a.steerRate=0;
        w.emit("frostGlide",a);
      }
    }
  },
  afterMovement(w,a,held) {
    if(!a.glideTicks)return;
    if(held.jump || a.axis.lengthSq()>.04 || a.move?.variant==="icePlume")a.iceRelease=0;
    else a.iceRelease++;
    if(a.ground || a.hot || a.stun || a.down || a.forcedFall || a.iceRelease>=6 ||
       a.mobility==="bd" || a.mobility==="step") {
      a.glideTicks=0;
      return;
    }
    a.glideTicks++;
    glideVelocity(a,a.def.move_speed_air*2.65);
    spend(w,a,a.def.boost_max/160);
  }
});

// Adapted from AuroraCircuit 08275d5 web/frostwing.js.
export function glideVelocity(a,pace) {
  const axis=a.axis,carve=a.impulse;
  if (axis.lengthSq()>.04) {
    const across=axis.x*carve.z-axis.z*carve.x;
    const along=axis.x*carve.x+axis.z*carve.z;
    if (Math.abs(across)>.003) a.iceEdge=Math.sign(across);
    const angle=along<0 && Math.abs(across)<.003 ? a.iceEdge*Math.PI : Math.atan2(across,along);
    a.steerRate+=(Math.max(-.061,Math.min(.061,angle*.26))-a.steerRate)*.29;
  } else a.steerRate*=.8;
  const heading=Math.atan2(carve.x,carve.z)+a.steerRate;
  carve.set(Math.sin(heading),0,Math.cos(heading));
  const speed=pace*(1-.085*Math.abs(a.steerRate)/.061)*Math.min(1,.4+(a.glideTicks+6)*.085);
  a.vel.copy(carve).multiplyScalar(speed);
}
