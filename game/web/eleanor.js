import { registerUnitHooks } from "./unit-hooks.js";
import { wardCenter, wardRadius } from "./projectile-wards.js";
import { projectileClearance } from "./projectile-contact.js";
import { castField } from "./area-field.js";
import { Vector3 } from "three";

const up=new Vector3(0,1,0);
const eye=a=>a.pos.clone().add(up);

export function wardRiposteReady(a) {
  const age=a.time-a.wardLocalAt;
  return a.move?.variant==="courtWard" && a.moveSpent && age>=0 && age<14;
}

export function startBarrage(w,a,b,m,muzzle,aim) {
  const pos=muzzle(w,a);
  const {dir}=aim(a,b,m,pos);
  if (m.variant==="astralSweep") {
    const right=new Vector3(dir.z,0,-dir.x).normalize();
    a.travelSide=a.castAxis.dot(right)<0 ? -1 : 1;
    a.launchDir.copy(right).multiplyScalar(a.travelSide);
  }
  w.weapons.push({type:"starScore",a,b,m,pos,dir,age:0});
}
const crownRings=[
  {count:8,spread:.080,radius:.64,speed:31,phase:Math.PI/8,twist:.48},
  {count:12,spread:.153,radius:1.22,speed:26,phase:0,twist:-.38},
];
// Lay the two rings in the plane perpendicular to the cast, including for aerial casts.
// Lift each ring just enough to keep its bottom lane playable against a grounded target.
export function castStarCrown(w,a,b,m,origin,aim,fireBolt) {
  const {dir,locked}=aim(a,b,m,origin);
  if (m.ultimateName) m={...m,eclipseCast:a.eclipseCast};
  const right=new Vector3(dir.z,0,-dir.x).normalize();
  const vertical=dir.clone().cross(right);
  const depth=locked ? Math.max(12,origin.distanceTo(eye(b))) : 36;
  const focus=origin.clone().addScaledVector(dir,depth);
  const floor=w.terrain.height?.(focus,focus)??w.terrain.floorBase??0;
  fireBolt(w,a,b,m,0,0,{fixedDirection:true,dir,pos:origin});
  for(const {count,spread,radius,speed,phase,twist} of crownRings) {
    const wave={...m,projectile_speed_mps:speed};
    const width=depth*spread, height=width*.80;
    const lift=Math.max(0,floor+.65+height*vertical.y-focus.y);
    for(let i=0;i<count;i++) {
      const angle=phase+2*Math.PI*i/count;
      const portAngle=angle+twist;
      const offset=right.clone().multiplyScalar(radius*Math.cos(portAngle))
        .addScaledVector(vertical,radius*.62*Math.sin(portAngle));
      offset.y+=.32;
      const distance=offset.length();
      offset.divideScalar(distance);
      const clear=w.terrain.clip?.(origin,offset,distance)??distance;
      const pos=origin.clone().addScaledVector(offset,Math.max(0,clear-.015));
      const target=focus.clone().addScaledVector(right,width*Math.cos(angle))
        .addScaledVector(vertical,height*Math.sin(angle));
      target.y+=lift;
      const heading=target.sub(pos).normalize();
      fireBolt(w,a,b,wave,0,i+1,{fixedDirection:true,dir:heading,pos,quiet:true});
    }
  }
}
export function advanceBarrage(w,s,fireBolt,muzzle) {
  const {a,b,m}=s;
  if(a.move!==m || a.dead || !a.hp) return false;
  const frame=a.frame-m.startup_ticks;
  if (m.variant==="astralSweep") {
    const index=Math.floor(frame/2);
    if (frame<0 || frame>=m.active_ticks) return false;
    if (s.played!==index) {
      s.played=index;
      fireBolt(w,a,b,m,(index-4)*4*a.travelSide,index,
        {fixedDirection:true,dir:s.dir,pos:muzzle(w,a),quiet:index!==0});
    }
    return index<8;
  }
  const wave=Math.floor(frame/12);
  if(wave<0 || wave>2) return false;
  if(s.played===wave) return true;
  s.played=wave;
  const pos=muzzle(w,a);
  const move={...m,projectile_speed_mps:[19,23,27][wave],visual_color:wave===1?m.burst_alt_visual_color:m.visual_color};
  for(let j=-6;j<=6;j++) {
    const dir=s.dir.clone().applyAxisAngle(up,(j+(wave===1?.5:0))*.106);
    dir.y+=.065*Math.sin(j*.87+wave*2);
    dir.normalize();
    fireBolt(w,a,b,move,0,j+6,{fixedDirection:true,dir,pos,quiet:j!==0});
  }
  return wave<2;
}

function mirrorImpact(w,a,source) {
  const firstMirror=a.wardPulseAt===-Infinity;
  a.wardLocalAt=a.time;
  if (source && !a.wardReturned) {
    a.wardReturned=true;
    const pos=wardCenter(a), dir=eye(source).sub(pos);
    if (dir.lengthSq()<.0001) dir.copy(a.face);
    const m={...a.move, variant:"mirrorReturn", damage:105, down_value:35,
      startup_ticks:16,aim_commit_tick:1,homing_turn_rate_rad_per_sec:0,homing_pitch_rate_rad_per_sec:0,
      projectile_range_m:60, hitstun_ticks_override:18};
    dir.normalize();
    const radius=.40,length=projectileClearance(w.terrain,pos,dir,m.projectile_range_m,radius);
    w.weapons.push({type:"mirrorReturn",a,b:source,m,pos,dir,radius,length,age:0});
  }
  return firstMirror;
}

function mirrorRipple(a,point) {
  a.wardPulseAt=a.time;
  const offset=point ? point.clone().sub(wardCenter(a)) : new Vector3();
  a.wardRipple=[(offset.x*a.face.z-offset.z*a.face.x)/wardRadius,offset.y/wardRadius];
}

function releaseWard(w,a,b,m) {
  w.weapons.push({type:"ward",a,b,m,pos:wardCenter(a),dir:a.face.clone(),age:0});
  w.emit("active",a,{move:m,color:m.visual_color});
}

function advanceMirror(w,s,_tick,{fireSniperRay}) {
  const {a,m,pos}=s;
  if (!a.hp || a.dead) return false;
  if (s.age<m.startup_ticks) {
    s.length=projectileClearance(w.terrain,pos,s.dir,m.projectile_range_m,s.radius);
    return true;
  }
  fireSniperRay(w,s);
  return false;
}

function eclipseHit(a,b,m,beat) {
  if (m.eclipseCast && m.eclipseCast===a.eclipseCast && a.move?.ultimateName && beat>=a.eclipseCast.beat)
    Object.assign(a.eclipseCast,{beat,at:a.time,targetSlot:b.slot});
}

const barrage={release:(w,a,b,m,{muzzle,aim})=>startBarrage(w,a,b,m,muzzle,aim)};
registerUnitHooks("eleanor",{moveVariants:{
  starBall:barrage, astralSweep:barrage,
  blackSun:{
    beforeStart(a,m){if (m.ultimateName) a.eclipseCast={beat:0};},
    release:(w,a,b,m,{aim})=>castField(w,a,b,m,aim,"gravityWell",m.ultimateName ? {eclipseCast:a.eclipseCast} : null),
    recordHit:(a,b,m)=>eclipseHit(a,b,m,1),
  },
  starCrown:{
    release:(w,a,b,m,{muzzle,aim,bolt})=>castStarCrown(w,a,b,m,muzzle(w,a),aim,bolt),
    recordHit:(a,b,m)=>eclipseHit(a,b,m,2),
  },
  courtWard:{
    beforeStart(a){a.wardLocalAt=a.wardPulseAt=-Infinity;a.wardReturned=false;},
    wardRiposteReady, release:releaseWard,
    ward:{reflectBolts:true,impact:mirrorImpact,ripple:mirrorRipple},
  },
},weaponTypes:{
  starScore:{advance:(w,s,_tick,{bolt,muzzle})=>advanceBarrage(w,s,bolt,muzzle)},
  mirrorReturn:{advance:advanceMirror},
}});
