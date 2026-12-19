import { Vector3 } from "three";
import { moveHooks } from "./unit-hooks.js";
import { keepInsideArena } from "./arena-collision.js";

import {wardEntry} from "./projectile-contact.js";
import { shieldFaces, shieldImpact } from "./shield.js";

const up=new Vector3(0,1,0);
const eye=a=>a.pos.clone().add(up);
export const wardRadius=1.55;
export const wardCenter=a=>eye(a).addScaledVector(a.face,.88);
function isFrontShieldRush(m) {
  return m?.variant === "saberSpin" || (m?.frontShieldGuard && m?.shield_radius_m > 0);
}
function wardOpen(a) {
  const m=a.move;
  if (a.mobility === "shield") return !!a.hp && !a.dead;
  return (moveHooks(m).ward || isFrontShieldRush(m)) && !a.dead && a.hp>0 && !a.stun && !a.down &&
    a.frame>=m.startup_ticks && a.frame<m.startup_ticks+m.active_ticks;
}
function wardFlash(w,a,point,source) {
  if (a.mobility === "shield") { shieldImpact(w,a,point); return; }
  const ward=moveHooks(a.move).ward;
  const firstMirror=ward?.impact?.(w,a,source) ?? false;
  if(w.frame-(a.wardFlashAt??-100)<5) return;
  a.wardFlashAt=w.frame;
  a.wardLocalAt=a.time;
  ward?.ripple?.(a,point);
  w.emit("wardImpact",a,{pos:point?.clone() ?? wardCenter(a),move:a.move,color:a.move.visual_color,firstMirror});
}
export function wardIntersection(a,from,dir,limit,radius=0) {
  const faces=moveHooks(a.move).ward?.faces;
  if(!wardOpen(a) || (faces && !faces(a,dir))) return null;
  if ((a.mobility === "shield" || isFrontShieldRush(a.move)) && !shieldFaces(a,dir)) return null;
  const shieldRadius = a.mobility === "shield" ? 1.1 : a.move.shield_radius_m ?? wardRadius;
  return discIntersection(a,from,dir,limit,radius+shieldRadius);
}
function discIntersection(a,from,dir,limit,radius) {
  const approach=dir.dot(a.face);
  if(approach>=-.001) return null;
  const center=wardCenter(a);
  const t=center.clone().sub(from).dot(a.face)/approach;
  if(t<0 || t>limit) return null;
  return from.clone().addScaledVector(dir,t).distanceToSquared(center)<=radius**2 ? t : null;
}
function impactWard(w,ward,point,source) {
  if (!ward.escort) return wardFlash(w,ward.defender,point,source);
  const move=ward.escort.move;
  w.emit("wardImpact",ward.defender,{pos:point.clone(),move,color:move.visual_color});
}
export function wardBeamDistance(w,s,length,radius) {
  const shield=firstWard(w,s,s.pos,length,radius);
  if(!shield) return null;
  impactWard(w,shield,s.pos.clone().addScaledVector(s.dir,shield.distance),s.a);
  return shield.distance;
}
const wardTouch=new Vector3();
function firstWard(w,s,start,length,radius,solid=false) {
  let nearest=null;
  for(const defender of w.enemies(s.a)) {
    if (defender.mepeTicks && defender.hp && !defender.dead && !s.m?.piercesGuard && !s.m?.blast_ticks && s.m?.shockwave_at!=="impact") {
      const escort=defender.rushClones?.find(c=>c.role==="spin" && c.move && c.frame>=c.move.startup_ticks);
      if (escort && shieldFaces(escort,s.dir)) {
        const r=escort.move.shield_radius_m;
        const distance=solid ? wardEntry(start,s.dir,s,wardCenter(escort),escort.face,r,length,wardTouch) : discIntersection(escort,start,s.dir,length,radius+r);
        if(distance!==null && distance<=length && (!nearest || distance<nearest.distance)) nearest={defender,distance,escort,point:solid && wardTouch.clone()};
      }
    }
    const ward=moveHooks(defender.move).ward;
    if (ward?.bypassedBy?.(s.m)) continue;
    if ((s.m?.piercesGuard && !defender.awake) || (isFrontShieldRush(defender.move) && (s.m?.blast_ticks || s.m?.shockwave_at==="impact"))) continue;
    if(!wardOpen(defender) || (ward?.faces && !ward.faces(defender,s.dir)) ||
       ((defender.mobility==="shield" || isFrontShieldRush(defender.move)) && !shieldFaces(defender,s.dir))) continue;
    const r=defender.mobility==="shield" ? 1.1 : defender.move.shield_radius_m ?? wardRadius;
    const distance=solid ? wardEntry(start,s.dir,s,wardCenter(defender),defender.face,r,length,wardTouch) : discIntersection(defender,start,s.dir,length,radius+r);
    if(distance!==null && distance<=length && (!nearest || distance<nearest.distance))
      nearest={defender,distance,point:solid && wardTouch.clone()};
  }
  return nearest;
}
export function wardBolt(w,s,start,length) {
  const ward=firstWard(w,s,start,length,s.radius,true);
  if(!ward) return false;
  const {defender,distance}=ward;
  s.pos.copy(start).addScaledVector(s.dir,distance);
  if (ward.escort || defender.mobility === "shield" || !moveHooks(defender.move).ward?.reflectBolts || isFrontShieldRush(defender.move)) {
    impactWard(w,ward,ward.point);
    s.absorbed=true;
    return true;
  }
  s.dir.reflect(defender.face).normalize();
  s.pos.addScaledVector(s.dir,.025);
  s.waveOrigin?.copy(s.pos);
  s.b=s.a; s.a=defender;
  s.targetEpoch=s.b.trackEpoch; s.locked=false; s.hit=false; s.returning=false;
  if(s.m.boomerang_return_ticks) s.m={...s.m,boomerang_return_ticks:0};
  wardFlash(w,defender,ward.point);
  return true;
}
export function wardBlocksHit(w,a,b,delivery,incoming,move) {
  if(b.mobility === "shield" || !wardOpen(b) || !["shot","beam","contact"].includes(delivery)) return false;
  const ward=moveHooks(b.move).ward;
  if(ward?.ignoreContact && delivery==="contact") return false;
  const dir=incoming ?? b.pos.clone().sub(a.pos).normalize();
  if(ward?.bypassedBy?.(move) || (ward?.faces && !ward.faces(b,dir))) return false;
  if(move?.piercesGuard && !b.awake) return false;
  if(isFrontShieldRush(b.move) && (delivery==="contact" || !shieldFaces(b,dir) || move?.blast_ticks || move?.shockwave_at==="impact")) return false;
  if(dir.dot(b.face)>=-.18) return false;
  if(delivery==="contact" && !move?.remoteContact && !a.escapeGuard && a.pos.distanceTo(b.pos)<5.2) {
    a.stun=Math.max(a.stun,26);
    w.interrupt(a,0,b.face,"light");
    const next=a.pos.clone().addScaledVector(b.face,1.4);
    w.terrain.slide?.(a.pos,next);
    keepInsideArena(next,w.stage.arena_radius||w.stage.radius);
    a.pos.copy(next);
  }
  wardFlash(w,b,undefined,delivery==="shot" ? undefined : a);
  return true;
}
