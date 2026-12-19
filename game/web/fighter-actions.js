// Data-only choreography shared by package import, authoring and the pose solver.
import * as poses from "./pose-phrases.js";
// Each hand has three keys: preparation, contact, and the exit into recovery
// or the next attack. Names here describe a shoulder/elbow pair in fighter space.
export const handShapes = {
  rest: "low loose",
  guard: "elbow fold",
  check: "elbow brace",
  cover: "brace fold",
  chamber: "elbow chamber",
  draw: "back cock",
  back: "wide back",
  cross: "reach cross",
  open: "wide cutOut",
  cut: "reach down",
  high: "lift vertical",
  rise: "elbow guide",
  lead: "brace point",
  stab: "point reach",
  flick: "brace cutOut",
  across: "brace drawAcross",
  cast: "elbow up",
  fan: "wide up",
  sweep: "wide cut",
  fold: "freeArm guardWrist",
  balance: "low fallAway",
  staff: "low staffWrist",
  low: "whipArm whipWrist",
  reach: "brace reach",
};

export const actionSlots = ["main_shot","charge_shot","sub_shot","special_shot","melee","melee_2","melee_3","special_melee","ultimate"];
export const groundPoses = ["sweep","draw","lunge","crush","rise","cast","fan","brace","slip","flick"];
export const airPoses = ["float","carve","scissors","vault","dive","recoil","crosswind","hover","thrust"];
export const branches = ["front","left","right","back","bd","finish"];
const angles = ["pitch","bank","hipYaw","chestYaw","ribPitch","ribBank","airTurn"];
const ranges = {depth:.35,shift:.35,drive:.45,footLift:.5,airKnee:.7,airTrail:.7};
const channels = [...angles,...Object.keys(ranges)];
const cache = new WeakMap();
function fields(value,allowed,where) {
  if(!value || typeof value!=="object" || Array.isArray(value)) throw Error(where+" 需要对象");
  for(const key of Object.keys(value)) if(!allowed.includes(key)) throw Error(where+" 未知字段 "+key);
}
export function validateActions(book,id) {
  fields(book,["version","fighter","clips"],id);
  if(book.version!==1 || book.fighter!==id) throw Error(id+" 动作文件版本或角色代号不匹配");
  if(!Array.isArray(book.clips) || !book.clips.length || book.clips.length>96) throw Error(id+" 需要 1–96 个动作");
  const seen=new Set();
  for(const [i,c] of book.clips.entries()){
    const at=id+" clips["+i+"]";
    fields(c,["move","branch","variant","form","space","label","right","left","ground","air","side","power","keys"],at);
    if(!actionSlots.includes(c.move)) throw Error(at+" 未知招式");
    if(c.branch!==undefined && (!c.move.startsWith("melee") || !branches.includes(c.branch))) throw Error(at+" 格斗方向无效");
    if(c.variant!==undefined && (typeof c.variant!=="string" || !/^[a-zA-Z][\w-]{0,63}$/.test(c.variant))) throw Error(at+" 派生名无效");
    if(![undefined,"ground","air"].includes(c.space) || ![undefined,"base","mecha"].includes(c.form)) throw Error(at+" 地空或形态无效");
    if(c.label!==undefined && (typeof c.label!=="string" || c.label.length>64)) throw Error(at+" 动作名过长");
    const key=[c.move,c.variant,c.branch,c.form,c.space].join("/");
    if(seen.has(key)) throw Error(at+" 动作重复 "+key);
    seen.add(key);
    for(const hand of ["right","left"]){
      if(!Array.isArray(c[hand]) || c[hand].length!==3 ||
         !c[hand].every(k=>typeof k==="string" && Object.hasOwn(handShapes,k))) throw Error(at+" "+hand+" 需要三个有效手势");
    }
    if(!groundPoses.includes(c.ground) || !airPoses.includes(c.air)) throw Error(at+" 地面或空中姿态无效");
    if(![1,-1].includes(c.side) || !Number.isFinite(c.power) || c.power<.3 || c.power>1.5) throw Error(at+" 主侧或力度无效");
    if(c.keys===undefined) continue;
    if(!Array.isArray(c.keys) || c.keys.length<2 || c.keys.length>32)throw Error(at+" 需要 2–32 个关键帧");
    let last=-1;
    for(const [j,k] of c.keys.entries()){
      const label=at+".keys["+j+"]";
      fields(k,["at",...channels],label);
      if(!Number.isFinite(k.at) || k.at<0 || k.at>3 || k.at<=last) throw Error(label+" 时点须在 0–3 内严格递增");
      last=k.at;
      for(const [name,v] of Object.entries(k)) if(name!=="at" && (!Number.isFinite(v) || Math.abs(v)>(ranges[name]??60)))
        throw Error(label+" "+name+" 超出范围");
    }
  }
  return book;
}

function compile(book){
  const list=book.clips.map(c=>({
    ...poses.phrase(c.right.join(" "),c.left.join(" "),poses[c.ground],poses[c.air],c.side,c.power),
    clip:c,priority:8*!!c.variant+4*!!c.branch+2*!!c.form+Number(!!c.space),
    channels:channels.filter(name=>c.keys?.some(k=>k[name]!==undefined))
  })).sort((a,b)=>b.priority-a.priority);
  cache.set(book,list);
  return list;
}

export function actionScore(actor,m){
  const book=actor?.def?.choreography;
  if(!book || book.fighter!==actor.def.character_id || !m) return;
  const slot=m.ultimateName ? "ultimate" : m.move_id;
  for(const score of cache.get(book)??compile(book)){
    const c=score.clip;
    if(c.move===slot && (!c.branch || c.branch===m.meleeBranch) && (!c.variant || c.variant===m.variant) &&
       (!c.space || c.space===(actor.ground?"ground":"air")) && (!c.form || c.form===(actor.form?"mecha":"base"))) return score;
  }
}

// Normalized spans follow the actual startup, active and recovery clocks, including hitstop.
export function applyAction(stroke,score,m,frame,weight){
  stroke.handKeys=score.hands;
  const keys=score.clip.keys;
  if(!keys) return;
  const active=frame-m.startup_ticks, recovery=active-m.active_ticks;
  const t=active<0 ? frame/Math.max(1,m.startup_ticks) : recovery<0 ?
    1+active/Math.max(1,m.active_ticks) : 2+recovery/Math.max(1,m.recovery_ticks);
  let i=1;
  while(i<keys.length-1 && t>keys[i].at)i++;
  const a=keys[i-1],b=keys[i], u=Math.max(0,Math.min(1,(t-a.at)/(b.at-a.at)));
  const mix=u*u*(3-2*u);
  for(const name of score.channels){
    const v=(a[name]??0)*(1-mix)+(b[name]??0)*mix;
    stroke[name]+=weight*v*(angles.includes(name)?Math.PI/180:1);
  }
}
