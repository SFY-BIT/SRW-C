import {canAimAt} from "./combat.js";
import {mayAttack,plantsFeet} from "./locomotion.js";
import {arrivalTicks,observedMove,exposed,firingLane,landingForecast} from "./nightmare-awareness.js";
import {crossfireInput} from "./nightmare-crossfire.js";

function coversLanding(forecast,eta) {
  return forecast && forecast.ticks<=eta+3 && eta<=forecast.ticks+forecast.recovery;
}

// Budget a single, visible projectile against the spread's armor window.
// Never buy a trade with the last hit point or against a multi-hit volley.
export function armorTrade(w,a,b,gap,threat,held){
  const fan=a.kit.special_shot, shot=threat?.shot;
  if(!fan?.beam_holds_altitude || !fan.super_armor_start_tick || !shot?.damage ||
     !threat.live || threat.beam || !threat.guard || threat.eta<=fan.super_armor_start_tick+1 ||
     threat.eta>=fan.super_armor_end_tick || shot.burst_count>1 || shot.pairedBuster || shot.blast_ticks || shot.down_value>=100 ||
     a.move || a.hot || !mayAttack(a) || !exposed(b) || b.mobility.startsWith("shield") ||
     gap<10 || gap>29 || Math.abs(a.pos.y-b.pos.y)>gap*.22 ||
     !a.available("special_shot") || !canAimAt(a,b,fan))return;
  if(w.weapons.filter(s=>s.a===b && s.type==="bolt" && !s.hit).length!==1)return;
  const risk=Math.ceil(shot.damage*1.25);
  const finish=b.hp<=fan.beam_damage_per_tick*3;
  const sideSpeed=Math.abs((b.pos.x-a.pos.x)*b.vel.z-(b.pos.z-a.pos.z)*b.vel.x)/gap;
  if(!finish && (sideSpeed>8 || b.vel.y>3 || b.boost>80 && gap>21 && !observedMove(b)))return;
  if(a.hp<=risk || (!finish && (a.hp<risk*2 || risk>fan.damage)))return;
  if(!firingLane(w,a,b,arrivalTicks(fan,gap)))return;
  return {press:["special_shot"],held,x:0,z:0};
}

// Reserve the expanding front for targets that have already committed.
function pressureInput(w,a,b,gap,threat,held) {
  if(threat || a.hot || !exposed(b) || !a.lock || gap<6 || gap>32)return;
  const routes=a.weaponCancelRoutes()||[];
  if(a.move ? a.move.move_id!=="main_shot" : !mayAttack(a))return;
  const landing=landingForecast(w,b);
  const guarding=b.mobility==="shield" || b.mobility==="shieldRecovery";
  const pinned=b.stun || guarding || b.mobility==="stepBrake";
  for(const key of ["special_shot","sub_shot"]){
    const m=a.kit[key];
    if(a.move && !routes.includes(key) || !a.available(key,m,!!a.move) || !canAimAt(a,b,m))continue;
    const eta=m.startup_ticks+(key==="special_shot"?gap*60/81:8);
    if((pinned || coversLanding(landing,eta)) && firingLane(w,a,b,eta))
      return {press:[key],held,x:0,z:0};
  }
}

// A route is a sequence of ordinary pilot inputs. Recheck the target and
// firing lane on the actual cancel frame, even after a successful approach.
export class RoutePlanner {
  constructor(){ this.pending=null; }

  choose(w,a,b,gap,threat,held) {
    if(a.kit.special_shot?.variant==="meridianRecoil")return pressureInput(w,a,b,gap,threat,held);
    const rush=a.kit.special_melee, flash=rush?.derived?.main_shot;
    if(flash?.variant!=="zeusFlashBeam")return;
    const m=a.move, pending=this.pending;
    this.pending=null;
    if(!a.lock || !exposed(b) || b.mobility==="shield" || a.hot) return;
    const forecast=landingForecast(w,b), enemyMove=observedMove(b);
    const fire=key=>({press:[key],held,x:0,z:0});
    if(m?.variant==="zeusRushVolley"){
      if(a.castOpponent!==b || a.castEpoch!==b.trackEpoch || !canAimAt(a,b,m) || gap>flash.beam_length_m)return;
      const plan=pending?.target===b && pending.epoch===b.trackEpoch && pending.until>=w.frame;
      const eta=arrivalTicks(flash,gap);
      const opening=coversLanding(forecast,eta) || b.stun>=eta ||
        (enemyMove && plantsFeet(enemyMove) && !b.moveSpent && gap>9);
      if((plan || opening) && firingLane(w,a,b,eta)){
        if(a.weaponCancelRoutes()?.includes("main_shot") && a.available("main_shot",flash,true)){
          if(opening || (plan && forecast && forecast.ticks<=eta+5))return fire("main_shot");
        }else if(plan && a.frame<rush.cancel_window_start){
          this.pending=pending;
          return {held};
        }
      }
      return;
    }
    if(m || !mayAttack(a) || gap<12 || (threat && threat.eta<10))return;
    const fan=a.kit.special_shot;
    const fanEta=arrivalTicks(fan,gap);
    // The spread holds its altitude. Prefer a long commitment or an early
    // descent. The separate trade decision handles incoming projectiles.
    const committed=enemyMove && plantsFeet(enemyMove) &&
      enemyMove.startup_ticks+enemyMove.active_ticks-b.frame>=fanEta-6;
    if(a.available("special_shot") && canAimAt(a,b,fan) &&
       !threat &&
       (committed || coversLanding(forecast,fanEta)) &&
       Math.abs(a.pos.y-b.pos.y)<gap*.28 && firingLane(w,a,b,fanEta))
      return fire("special_shot");
    if(threat || !a.available("special_melee") || !canAimAt(a,b,rush))return;
    const eta=arrivalTicks(flash,gap,rush.cancel_window_start);
    if(coversLanding(forecast,eta) && firingLane(w,a,b,eta)){
      this.pending={target:b,epoch:b.trackEpoch,until:w.frame+rush.cancel_window_start+6};
      return fire("special_melee");
    }
  }
}

export function duelPunish(a,b,axis,travel,gap,window,profile) {
  if(!profile.punish || b.mobility.startsWith("shield"))return;
  if(window || b.moveSpent || gap<9 || b.ground)
    return crossfireInput(a,b,axis,travel,gap,false);
}

export function defensiveSkill(a,b,gap,threat,weaponInput,axis,held) {
  const id=a.def.behaviorId ?? a.def.character_id;
  const fire=key=>({x:axis.x,z:axis.z,held,press:[key]});
  if(id==="sylvie" && !a.move && !a.hot){
    if(threat?.guard && !threat.beam && threat.eta>a.kit.sub_shot.startup_ticks &&
       threat.eta<16 && a.available("sub_shot"))return {...fire("sub_shot"),subAxis:{x:0,z:0}};
    if(!threat && a.phantomTicks && weaponInput.press?.some(k=>k==="sub_shot" || k==="special_shot" || k==="special_melee"))
      return weaponInput;
    if(!threat && !a.phantomTicks && gap<24 && a.available("special_melee")) return fire("special_melee");
  }
  if(id==="noel" && !a.move && !a.hot) {
    if((threat?.eta<12 || (!threat && gap<=18 && !b.down && !b.wake && b.mobility!=="shield" && Math.abs(b.pos.y-a.pos.y)<3)) && a.available("special_melee"))
      return fire("special_melee");
    if(b.mobility==="shield" && !b.awake && gap<34 && a.available("sub_shot"))
      return fire("sub_shot");
  }
}
