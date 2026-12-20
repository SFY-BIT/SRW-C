import {MathUtils,Vector3} from "three";
import {hoverStep} from "../hover-flight.js";

// Runners hand the whole body to the swept projectile at the starting
// gun. The holding pose and the charge must never coexist on that tick.
export const frogRunner=m=>m.frogMode==="echo" || m.frogMode==="switch" || m.frogMode==="duet";

// Slots and ages live on individual drones. A dash cancel, hit or second
// summon cannot move the old choir's beat or borrow its original red lock.
export function frogStation(s) {
  const {m,slot:i}=s, hand=i%2 ? 1 : -1, row=i>>1;
  switch(m.frogMode) {
    case "choir": return [[-1,1,0][i%3]*1.87,.76+1.3*Math.floor(i/3),3.25];
    case "stack": return [hand*(.86+1.7*row),1.96,1.87];
    case "switch": return [(i-1)*1.22,-.29+.54*i,.93];
    case "echo": return [(i-1)*1.23,-.38,1.15];
    default: return [0,0,0];
  }
}
export function launchFrog(s,w) {
  const [x,y,z]=frogStation(s), forward=s.a.face;
  if(s.m.frogMode==="switch")s.flank=s.a.travelSide;
  s.offset=new Vector3(x*forward.z+z*forward.x,y,z*forward.z-x*forward.x);
  s.due=s.m.funnel_deploy_ticks+s.slot*s.m.frogGap;
  if(!s.a.lock && w.freeShotRay){
    const ray=w.freeShotRay(s.a,s.m,s.origin);
    if(ray)s.lastAim.copy(s.origin).addScaledVector(ray.dir,s.m.projectile_range_m);
  }
}

// The two pairs fan out before turning in. Stop short of the mark so the
// belly rush remains visible and blockable even at point blank.
function flankStation(s,u,next){
  const {slot,origin,lastAim}=s,side=slot%2?1:-1,outer=slot>>1;
  const forward=lastAim.clone().sub(origin).setY(0);
  const distance=forward.length();
  if(distance<.001)forward.copy(s.dir).setY(0);
  forward.normalize();
  const advance=Math.min(10+outer*2,distance*.67,Math.max(0,distance-5.6-outer*1.9));
  const width=side*Math.min(4.6+outer*1.6,(distance-advance)*.82) * (1-(1-u)**3);
  next.addScaledVector(forward,advance*u);
  next.x+=forward.z*width;
  next.z-=forward.x*width;
  next.y+=u*(MathUtils.clamp((lastAim.y-origin.y)*.55,-6,6)-.42+.73*outer);
}

// Wind up at shoulder height, plant both feet, then grow from the soles up.
// The pair shares one bearing and one contact per pilot, even on the seam.
function muster(s,w,t,bolt){
  const {a,b,m,origin,pos,slot,dir,lastAim}=s;
  const hand=slot?1:-1,remaining=s.due-t;
  const plant=MathUtils.smoothstep(t,0,23);
  const swell=MathUtils.smoothstep(remaining,7,29);
  const radius=m.projectile_radius_m;
  s.size=MathUtils.lerp(radius,.34,swell);
  const axis=lastAim.clone().sub(origin).setY(0);
  if(axis.lengthSq()>.00001)dir.copy(axis.normalize());
  const side=hand*MathUtils.lerp(.92,radius*.85,plant);
  const next=origin.clone().addScaledVector(dir,.38+.67*plant);
  next.x+=side*dir.z;
  next.z-=side*dir.x;
  const ground=w.terrain.height?.(next,origin) ?? w.terrain.floorBase ?? 0;
  next.y=MathUtils.lerp(origin.y+.66,ground+s.size+.04,plant)+.37*Math.sin(Math.PI*plant);
  hoverStep(w.terrain,pos,next,.25);
  if(remaining>0)return true;
  const runner=bolt(w,a,b,m,0,slot,s);
  runner.victims=s.victims;
  runner.locked=false;
  return false;
}

// Match the local terrain slope without pitching up to follow an airborne
// mark. Query support from the feet so the top of a wall isn't a new floor.
export function groundRun(terrain,s){
  const {pos,dir,radius}=s,step=s.speed/60;
  dir.setY(0).normalize();
  if(!terrain.height)return step;
  const feet=pos.clone();
  feet.y-=radius+.04;
  const next=feet.clone().addScaledVector(dir,step);
  const rise=terrain.height(next,feet)-feet.y;
  dir.y=MathUtils.clamp(rise/step,-1,1);
  const length=step*dir.length();
  dir.normalize();
  return length;
}

export function conductFrog(s,w,t,bolt) {
  const {a,b,m,slot,offset,pos,origin}=s;
  if(m.frogMode==="stampede")return muster(s,w,t,bolt);
  if (!a.hp || !b.hp || b.dead) return false;
  const u=Math.min(1,(t+1)/m.funnel_deploy_ticks);
  const next=origin.clone();
  if(m.frogMode==="duet")flankStation(s,u,next);
  else next.addScaledVector(offset,u*(2-u));
  const array=m.frogMode==="choir"||m.frogMode==="stack";
  const bounce=Math.sin(Math.PI*u)*(array?.56:.69);
  next.y+=bounce+u*.069*Math.sin(t*.25+(array?0:slot));
  hoverStep(w.terrain,pos,next,.52);
  s.dir.subVectors(s.lastAim,pos);
  if (s.dir.lengthSq()<1e-6) s.dir.copy(a.face);
  else s.dir.normalize();
  if (t===s.due && s.fired<m.funnel_volley_count) {
    // Side input sends the pack around the opposite flank. Shorten the
    // bend at point blank. A broken lock cannot recover during the run.
    let angle=0;
    if((m.frogMode==="echo"||m.frogMode==="switch")&&s.locked){
      const spread=s.flank ? -s.flank*(16+slot*4) : (slot-1)*12;
      angle=spread*Math.min(1,pos.distanceTo(s.lastAim)/10);
    }
    const shot=bolt(w,a,b,m,angle,slot+s.fired*m.funnel_count,s);
    if(m.frogMode==="duet")shot.lifetime-=Math.floor(origin.distanceTo(pos)*60/shot.speed);
    if(frogRunner(m))return false;
    s.sangAt=t;s.fired++;s.due+=m.funnel_volley_interval_ticks;
  }
  return s.fired<m.funnel_volley_count || t-s.sangAt<11;
}
