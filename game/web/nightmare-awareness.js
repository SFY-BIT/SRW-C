// Pilot observations in metres and 60 Hz ticks. Never inspect queued opponent inputs.
import {beamStep} from "./beam-flight.js";
import {visibleFrom} from "./weapons.js";
import {canAimAt} from "./combat.js";
import {contactMove} from "./move-style.js";
import {landingRecovery} from "./locomotion.js";

export const chest=a=>a.pos.clone().setY(a.pos.y+1);
export const exposed=a=>a.hp>0 && !a.dead && !a.down && !a.wake && !a.spawnGuard && !a.cloak && !a.escapeGuard;
const clip=(w,p,d,n)=>w.terrain.clip?.(p,d,n)??n;

export function firingLane(w,a,b,ticks) {
  const p=chest(a),q=chest(b);
  if(!visibleFrom(w,p,q))return false;
  const future=(v,point)=>{
    const dt=Math.min(24,ticks)/60;
    point.addScaledVector(v.vel,dt);
    if(!v.ground)point.y=Math.max(1+(w.terrain.height?.(point,v.pos)??0),point.y-9*dt*dt);
    return point;
  };
  return visibleFrom(w,future(a,p),future(b,q));
}
export function finisherLane(w,a,b) {
  if(!firingLane(w,a,b,a.ultimate.startup_ticks))return false;
  const p=chest(a),q=chest(b),d=q.clone().sub(p).setY(0).normalize();
  const side=d.clone().set(-d.z,0,d.x);
  // A long, non-cancellable cut-in needs clearance at both ends of the lane.
  for(const sign of [-1,1]){
    if(!visibleFrom(w,p.clone().addScaledVector(side,.7*sign),q.clone().addScaledVector(side,.7*sign)))return false;
  }
  return true;
}
export function landingForecast(w,b) {
  if (!exposed(b)) return;
  if (b.land) return {ticks:0,recovery:b.land};
  if(b.ground || b.vel.y>=-.6)return;
  const height=Math.max(0,b.pos.y-(w.terrain.height?.(b.pos,b.pos)??0));
  const gravity=b.mobility==="freefall"?28.5:18;
  const ticks=60*(b.vel.y+Math.sqrt(b.vel.y*b.vel.y+2*gravity*height))/gravity;
  return {ticks,recovery:landingRecovery(b)};
}

export function arrivalTicks(gun,gap,lead=0) {
  return lead+gun.startup_ticks+(gun.is_beam?gap/beamStep(gun):60*gap/(gun.projectile_initial_speed_mps||gun.projectile_speed_mps||50));
}

export function landingWindow(w,a,b,gap) {
  const forecast=landingForecast(w,b);
  if (!forecast) return false;
  const {ticks,recovery}=forecast;
  if (!ticks) return true;
  const eta=arrivalTicks(a.kit.main_shot,gap);
  return ticks<eta+5 && ticks+Math.max(recovery+5,24)>=eta;
}

// Only delay recognition of the cast. A projectile in flight is observable
// independently, even after its owner cancels or changes targets.
const recognitionTicks=6;
export function observedMove(enemy) {
  return enemy.cloak || enemy.frame<recognitionTicks ? null : enemy.move;
}

export function incoming(w,a,enemy) {
  const center=chest(a);
  let best;
  function danger(pos,dir,eta,guard=true,beam=false,jump=false,live=false,shot=null,lateral=false) {
    if(eta<=22 && (!best || eta<best.eta) && visibleFrom(w,pos,center))
      best={dir,eta,guard,beam,jump,live,shot,lateral};
  }
  for(const s of w.weapons){
    if(s.a!==enemy || !s.pos || s.hit || s.victims?.has(a))continue;
    const delta=center.clone().sub(s.pos),dist=delta.length();
    const binding=s.type==="limb" && s.bindMove && (s.phase==="bind" || s.phase==="sight");
    const beam=s.type==="beam" || s.type==="beamTail" || binding;
    if(s.type==="bolt" || beam){
      const along=delta.dot(s.dir);
      if(along<0)continue;
      const length=binding ? s.beamLength ?? 0 : s.length;
      const range=binding ? s.m.bind_range_m : s.remaining ?? s.m?.beam_length_m ?? length;
      if(beam && (along>range || (s.frontBlocked && along>length)))continue;
      const windup=binding && s.phase==="sight" ? Math.max(0,s.fireAt-s.age) : 0;
      const eta=beam ? windup+Math.max(0,along-length)/beamStep(s.m ?? {}) : 60*along/(s.speed||50);
      if(eta>22)continue;
      const margin=(s.radius||.45)+1.05;
      // Test both the present lane and the seat's short-term drift.
      const offset=delta.addScaledVector(s.dir,-along);
      if(offset.length()<margin || offset.addScaledVector(a.vel,Math.min(eta,12)/60).length()<margin)
        danger(s.pos,s.dir,eta,true,beam,false,true,s.m);
    }else if(s.type==="repulseFront"){
      const along=delta.dot(s.dir);
      if(along>=0 && along+s.distance<=s.limit+1 && delta.addScaledVector(s.dir,-along).length()<4.5)
        danger(s.pos,s.dir,60*along/s.speed,false,false,false,true,s.m,true);
    }else if(s.type==="horizon" && dist<=s.m.sword_length_m+1 &&
        (s.m.variant==="horizonVertical" || Math.abs(delta.y)<2)){
      danger(s.pos,delta.normalize(),6,true,true,s.m.variant==="horizon");
    }else if(["blast","resonanceDome","gravityWell","trap","frostDecoy","frostTempest","cafeStage"].includes(s.type)){
      const radius=s.m.shockwave_radius_m||s.m.field_radius_m||s.m.dome_radius_m||s.radius||3;
      if(dist<radius+1.5)danger(s.pos,delta.normalize(),3,false);
    }else if(["funnel","limb","hoverSword"].includes(s.type) && s.b===a && s.locked!==false &&
        !["return","docked"].includes(s.phase) && dist<8){
      danger(s.pos,delta.normalize(),12,true,false,false,true);
    }
  }
  const m=observedMove(enemy);
  if(!m || enemy.frame>=m.startup_ticks+m.active_ticks)return best;
  if(m.variant==="horizon" && enemy.pos.distanceTo(a.pos)<=m.sword_length_m &&
      Math.abs(enemy.pos.y-a.pos.y)<2.4 && enemy.face.dot(a.pos.clone().sub(enemy.pos).normalize())>.1){
    const from=chest(enemy);
    danger(from,center.clone().sub(from).normalize(),Math.max(3,m.startup_ticks-enemy.frame),true,true,true);
  }
  if(enemy.castOpponent!==a)return best;
  const from=chest(enemy),dir=center.clone().sub(from),dist=dir.length(),windup=Math.max(0,m.startup_ticks-enemy.frame);
  if(m.whipSweepDeg){
    if(dist<=m.whipReach+.45 && Math.abs(dir.y)<=1.22)
      danger(from,dir.normalize(),Math.max(1,windup),true);
    return best;
  }
  // A field and a pressure wave bypass frontal guard. Move across their line.
  if(m.variant==="meridianWell" || m.variant==="meridianRecoil"){
    if(!enemy.moveSpent && dist<=m.red_lock_range_m)
      danger(from,dir.normalize(),windup+(m.variant==="meridianRecoil"?dist*60/81:8),false,false,false,false,null,true);
    return best;
  }
  const rush=m.rush_distance_m || (contactMove(m)?Math.min(m.max_distance_m||6,7):0);
  if(m.teleport_strike && !enemy.moveSpent && enemy.castEpoch===a.trackEpoch &&
      canAimAt(enemy,a,m) && (m.travel?.directionalBlink || Math.abs(a.pos.y-enemy.pos.y)<=3.3) && windup<=12 && visibleFrom(w,from,center) && (!best || windup<best.eta))
    return {dir:dir.normalize(),eta:windup,guard:true,warp:true};
  if(m.is_beam){
    if(!enemy.moveSpent && dist<=m.beam_length_m)danger(from,dir.normalize(),windup+dist/beamStep(m),true,true);
  }
  else if(rush && dist<=rush+2)danger(from,dir.normalize(),windup+Math.max(0,dist-3)*60/(m.rush_speed_mps||40));
  else if(m.damage && dist<=19 && !contactMove(m) && !enemy.moveSpent)
    danger(from,dir.normalize(),Math.min(21,windup+dist*60/(m.projectile_speed_mps||60)-7));
  return best;
}

export function evasiveDirection(w,a,threat,side){
  const p=chest(a),d=threat.guard || threat.lateral?threat.dir.clone().set(threat.dir.z,0,-threat.dir.x):threat.dir.clone().setY(0);
  d.normalize();
  if(threat.guard || threat.lateral)d.multiplyScalar(side);
  const back=d.clone().negate();
  if(clip(w,p,d,4)<2 && clip(w,p,back,4)>2)return back;
  return d;
}
export function crossPosition(a,b,mate,radius) {
  const forward=mate.pos.clone().sub(b.pos).setY(0).normalize();
  const normal=forward.clone().set(-forward.z,0,forward.x);
  const sign=Math.sign(a.pos.clone().sub(b.pos).dot(normal)) || (a.slot<2?1:-1);
  return b.pos.clone().addScaledVector(forward,radius*.37).addScaledVector(normal,sign*radius*.93);
}

// A corner is a poor exit if it opens directly into the other gun's lane.
export function flankExposure(w,a,target,position){
  let risk=0;
  for(const shot of w.weapons){
    if(shot.a.team===a.team || shot.a===target || !shot.dir || !shot.pos ||
        (shot.type!=="bolt" && shot.type!=="beam" && shot.type!=="beamTail"))continue;
    const offset=position.clone().sub(shot.pos),along=offset.dot(shot.dir);
    if(along<0 || along>(shot.length??24))continue;
    if(offset.addScaledVector(shot.dir,-along).length()<(shot.radius||.5)+1.2 &&
        visibleFrom(w,shot.pos,position))risk+=22;
  }
  return risk;
}

// Do not spend a lock change on a nearly defeated target while friendly
// ordnance can already finish it within the camera's short-return interval.
export function alliedLethalVolley(w,pilot,target){
  if(target.hp>240)return false;
  let damage=0;
  for(const shot of w.weapons){
    if(shot.a?.team!==pilot.team || shot.b!==target || shot.hit || !shot.pos)continue;
    const distance=shot.pos.distanceTo(target.pos);
    if(shot.type==="bolt" && distance<(shot.speed||50)*.40+1)
      damage+=((shot.m.damage||0)+(shot.m.shockwave_damage||0))*(shot.damageScale??1);
    if(shot.type==="trap" && distance<(shot.m.trap_radius_m||3)+1)damage+=shot.m.trap_damage||0;
  }
  return damage>=target.hp;
}
