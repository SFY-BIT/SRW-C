import { Vector3 } from "three";
import { yellowLock } from "./combat.js";
import { keepInsideArena } from "./arena-collision.js";

const eye=a=>a.pos.clone().add(new Vector3(0,1,0));

export function castField(w,a,b,m,aim,type="gravityWell",moveFields=null) {
  const origin=eye(a), {dir,locked}=aim(a,b,m,origin);
  const range=locked ? Math.min(m.field_range_m,origin.distanceTo(eye(b))) : m.field_range_m;
  const floor=w.terrain.floorBase??0;
  const ground=dir.y<0 ? Math.max(0,(origin.y-floor-.65)/-dir.y) : Infinity;
  const length=Math.min(ground,w.terrain.clip?.(origin,dir,range)??range);
  const pos=origin.addScaledVector(dir,Math.max(0,length-.16));
  keepInsideArena(pos,w.stage.arena_radius||w.stage.radius);
  const floorY=w.terrain.height?.(pos,pos)??floor;
  if (type==="cafeStage") pos.y=floorY+.06;
  if (moveFields) m={...m,...moveFields};
  w.weapons.push({type,a,b,m,pos,floorY,age:0,radius:0,
    ...(type==="cafeStage" && m.ultimateName && {encoreCast:a.encoreCast})});
  w.emit("fire",a,{move:m,pos:pos.clone(),color:m.visual_color});
}
export function advanceField(w,s) {
  const {m,a,pos,age}=s;
  const tick=age-m.field_windup;
  const collapse=tick===m.field_ticks && m.collapseDamage>0;
  if(a.dead || !a.hp || (tick>=m.field_ticks && !collapse)) return false;
  s.radius=m.field_radius_m*Math.min(1,Math.max(0,(tick+1)/12));
  if(tick<0) return true;
  const pulse=collapse ? {...m,damage:m.collapseDamage,down_value:100} : m;
  if(collapse) w.emit("gravityCollapse",a,{move:m,pos:pos.clone()});
  for(const b of w.enemies(a)) {
    if(b.dead || !b.hp || yellowLock(b)) continue;
    const target=eye(b), delta=pos.clone().sub(target), dist=delta.length();
    if(dist>s.radius) continue;
    if(dist>.001 && (w.terrain.clip?.(target,delta.clone().normalize(),dist)??dist)<dist-.001) continue;
    if(dist>.04) {
      delta.multiplyScalar(Math.min(dist,.11+.13*(1-dist/m.field_radius_m))/dist);
      const next=b.pos.clone().add(delta);
      w.terrain.slide?.(b.pos,next);
      next.y=Math.max(w.terrain.height?.(next,b.pos)??0,next.y);
      keepInsideArena(next,w.stage.arena_radius||w.stage.radius);
      b.pos.copy(next);
    }
    if(collapse || tick%18===0) w.hit(a,b,pulse,"field",new Vector3().subVectors(target,pos).normalize());
  }
  return !collapse;
}
