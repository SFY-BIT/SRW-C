import * as T from "three";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {MeshoptDecoder} from "three/addons/libs/meshopt_decoder.module.js";
import {loadOfficialPackages,checkOwnership} from "../game/web/fighter-packages.js";
import {importArchive,createExDefinition} from "../game/web/ex-packages.js";
import {Match,prepare} from "../game/web/combat.js";
import {rigFor,poseFighter} from "../game/web/choreography.js";
import {buildGear,placeGear} from "../game/web/held-gear.js";
import {buildCafeGuitar} from "../game/web/cafe-guitar.js";
import {mountIronAngel} from "../game/web/rose-mecha.js";
import {handShapes,groundPoses,airPoses,validateActions,actionScore} from "../game/web/fighter-actions.js";
import {movesFor,signature,selector,exportActionsZip,unusedActions} from "./action-authoring.js";
import {scoreFor} from "../game/web/skill-choreography.js";

const $=id=>document.getElementById(id), value=id=>$(id).value;
const slotNames={main_shot:"主射",charge_shot:"蓄射",sub_shot:"副射",special_shot:"特射",melee:"格斗 1",melee_2:"格斗 2",melee_3:"格斗 3",special_melee:"特格",ultimate:"觉醒技"};
const labels={rest:"垂手",guard:"护身",check:"拦挡",cover:"遮护",chamber:"蓄力",draw:"抽出",back:"后拉",cross:"交叉",open:"展开",cut:"下劈",high:"高举",rise:"上挑",lead:"指向",stab:"直刺",flick:"弹腕",across:"横拉",cast:"施放",fan:"扇开",sweep:"横扫",fold:"收臂",balance:"配平",staff:"持杖",low:"低位",reach:"前伸",lunge:"突进",crush:"重压",brace:"架稳",slip:"后撤",float:"漂浮",carve:"侧切",scissors:"绞剪",vault:"腾跃",dive:"俯冲",recoil:"后仰",crosswind:"侧旋",hover:"悬停",thrust:"前冲"};
function options(el,keys){el.replaceChildren(...keys.map(k=>new Option((labels[k]??k)+" · "+k,k)));}
function status(msg,error=false){$("status").textContent=msg;$("status").classList.toggle("err",error);}
function fail(e){status(e.message,true);}
const hands=["right","left"].map(side=>Array.from({length:3},(_,i)=>{
  const el=document.createElement("select");options(el,Object.keys(handShapes));
  el.setAttribute("aria-label",side+" "+(i+1));$(side).append(el);return el;
}));
options($("ground"),groundPoses);options($("air"),airPoses);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.04,80);
const renderer=new T.WebGLRenderer({antialias:true});
const viewport=$("viewport");viewport.append(renderer.domElement);
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
scene.background=new T.Color(0x18273a);
scene.add(new T.GridHelper(18,36,0x628ca3,0x31475d),new T.HemisphereLight(0xffffff,0x8798b9,2.1));
const sun=new T.DirectionalLight(0xfff2de,2.3);sun.position.set(3,5,4);scene.add(sun);
const rim=new T.DirectionalLight(0x92cfff,2.1);rim.position.set(-2,3,-4);scene.add(rim);
camera.position.set(2.1,1.6,3.7);
const orbit=new OrbitControls(camera,renderer.domElement);
orbit.target.set(0,1,0);orbit.update();
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const read=async url=>{const r=await fetch(url);if(!r.ok)throw Error("读取失败 "+url);return r.json();};
let data,official,actor,model,def,moves,current,book,original,preview,pack,entry;
let ticket=0,playing=true,compare=false,tick=0,last=0,dirty=true,edited=false;
const profiles=new Map(),drafts=new Map(),changed=new Set();
function register(pkg,e,definition){
  profiles.set(e.id,{pkg,e,definition});
  $("pilot").add(new Option((pkg.official?"":"EX · ")+definition.display_name+" / "+e.id,e.id));
}
function dispose(root){
  const materials=new Set(),geometries=new Set(),textures=new Set();
  root.traverse(obj=>{
    if(obj.geometry && !obj.geometry.userData.reusable)geometries.add(obj.geometry);
    for(const mat of [obj.material].flat())if(mat)materials.add(mat);
    obj.skeleton?.dispose();
  });
  for(const mat of materials){for(const v of Object.values(mat))if(v?.isTexture)textures.add(v);mat.dispose();}
  for(const tex of textures){tex.dispose();tex.image?.close?.();}
  for(const geo of geometries)geo.dispose();
  root.removeFromParent();
}
async function loadPilot(reset=true){
  const token=++ticket, id=value("pilot");
  if(model){dispose(model.root);model=null;}
  $("name").textContent="正在载入模型…";current=null;edited=false;
  const p=profiles.get(id);def=p.definition;entry=p.e;pack=p.pkg;
  if(reset)$("form").value="base";
  $("form").disabled=!def.has_mecha_form;
  $("zip").hidden=!!pack.official;
  book=drafts.get(id)??def.choreography??{version:1,fighter:id,clips:[]};
  const alt=value("form")==="mecha",file=alt?entry.assets.altModel:entry.assets.standard;
  const path=pack.official?entry.folder+file:null;
  const glb=path?await loader.loadAsync(path):await loader.parseAsync(await pack.blobs["fighters/"+id+"/"+file].arrayBuffer(),"");
  if(token!==ticket){dispose(glb.scene);return;}
  const form=def.has_mecha_form?(alt?"mecha_s_mecha":"mecha_s_human"):(def.behaviorId??id);
  const root=new T.Group(),body=new T.Group(),mesh=glb.scene;
  mesh.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(mesh,true);
  const scale=alt?1.7/(mesh.getObjectByName("Head").getWorldPosition(new T.Vector3()).y-box.min.y):1.9/Math.max(.1,box.max.y-box.min.y);
  mesh.scale.multiplyScalar(scale);mesh.position.y-=box.min.y*scale;
  root.add(body);body.add(mesh);scene.add(root);
  const gear=buildGear(root,mesh,form),muzzles=alt?mountIronAngel(mesh):[];
  const rig=rigFor(mesh,form,alt?[]:glb.animations);
  if(form==="suzune")rig.guitar=buildCafeGuitar(rig);
  if(alt)mesh.getObjectByName("IronAngelDistant").visible=false;
  model={root,body,model:mesh,rig,gear,muzzles};
  const w=new Match({...data,roster:{...data.roster,[id]:def}},[id,"dual_k"],{radius:120,P1Spawn:[0,0,0],EnemySpawn:[0,0,15]});
  actor=w.f[0];if(alt)actor.transform(true);
  actor.def={...actor.def};actor.face.set(0,0,1);actor.launchDir.copy(actor.face);
  actor.aimPoint.set(0,1,15);actor.hasAimPoint=true;actor.lock=true;
  moves=movesFor(def,value("form"));
  $("move").replaceChildren(...moves.map(({key,m},i)=>new Option([slotNames[key.move],key.branch,m.name,key.variant].filter(Boolean).join(" · "),i)));
  $("move").value=String(Math.max(0,moves.findIndex(({key})=>key.move==="special_melee" && !key.branch)));
  selectMove();
}
function selectMove(){
  current=moves[Number(value("move"))];
  const {m,key}=current;
  actor.move=m;actor.ground=value("space")==="ground";actor.flightBlend=actor.ground?0:1;
  actor.def.choreography=book;
  const selected=actionScore(actor,m)?.clip;
  const baseline=scoreFor(model.rig.id,m);
  original=selected??{...key,right:baseline?.hands?.[0]??["guard","lead","check"],
    left:baseline?.hands?.[1]??["fold","guard","rest"],ground:"brace",air:"hover",side:baseline?.side??1,power:baseline?.power??1};
  for(const field of ["label","ground","air","side","power"])$(field).value=original[field]??"";
  $("scope").value=original.space??"";
  hands.forEach((row,i)=>row.forEach((el,j)=>el.value=original[i?"left":"right"][j]));
  $("keys").value=original.keys?"[\n  "+original.keys.map(k=>JSON.stringify(k)).join(",\n  ")+"\n]":"";
  $("scrub").max=Math.max(1,m.startup_ticks+m.active_ticks+m.recovery_ticks-1);
  tick=m.startup_ticks;preview=book;edited=false;setCompare(false);
  $("remove").disabled=!selected;
  status(selected?"已载入 "+(selected.label||selector(selected)):"当前使用原动作。调整后写入草稿。");
}
function setCompare(on){compare=on;$("compare").textContent=on?"看编排":"看原动作";dirty=true;}
function write(save){
  if(!current)return;
  const c={...current.key};
  if(value("scope"))c.space=value("scope");
  if(value("label"))c.label=value("label");
  [c.right,c.left]=hands.map(row=>row.map(el=>el.value));
  c.ground=value("ground");c.air=value("air");c.power=Number(value("power"));c.side=Number(value("side"));
  if(value("keys").trim())c.keys=JSON.parse(value("keys"));
  const others=book.clips.filter(k=>selector(k)!==selector(c));
  const candidate=validateActions({...book,clips:[...others,c]},entry.id);
  const same=others.find(o=>signature(o)===signature(c));
  const sibling=[...profiles].find(([id,p])=>id!==entry.id && (drafts.get(id)??p.definition.choreography)?.clips.some(o=>signature(c)===signature(o)));
  const warning=same?" · 与 "+selector(same)+" 相同":sibling?" · 与 "+sibling[0]+" 编排相同":"";
  if(c.space && actor.ground!==(c.space==="ground")){$("space").value=c.space;actor.ground=c.space==="ground";actor.flightBlend=actor.ground?0:1;}
  preview=candidate;setCompare(false);
  if(save){book=candidate;drafts.set(entry.id,book);changed.add(entry.id);edited=false;$("remove").disabled=false;}
  status((save?"已写入":"预览中，尚未写入")+" · "+candidate.clips.length+" 个动作"+warning);
}
function ensureWritten(){if(edited)write(true);}
function download(blob,name){
  const link=document.createElement("a");link.href=URL.createObjectURL(blob);link.download=name;link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function on(el,event,fn){el.addEventListener(event,async e=>{try{await fn(e);}catch(err){fail(err);}});}
for(const id of ["pilot","form","move","space"])on($(id),"change",()=>{
  try{ensureWritten();}
  catch(err){
    $(id).value={pilot:entry.id,form:actor.form?"mecha":"base",move:moves.indexOf(current),space:actor.ground?"ground":"air"}[id];
    throw err;
  }
  if(id==="pilot" || id==="form")return loadPilot(id==="pilot");
  selectMove();
});
for(const el of document.querySelectorAll("aside select,aside input,textarea")){
  if(!["move","space","form"].includes(el.id))on(el,"input",()=>{edited=true;write(false);});
}
on($("apply"),"click",()=>write(true));
on($("remove"),"click",()=>{
  const active=actionScore({...actor,def:{...def,choreography:book}},current.m)?.clip;
  if(!active)return;
  book={...book,clips:book.clips.filter(c=>c!==active)};drafts.set(entry.id,book);changed.add(entry.id);selectMove();
});
on($("save"),"click",()=>{
  ensureWritten();
  if(!book.clips.length)throw Error("请先写入至少一个动作");
  download(new Blob([JSON.stringify(book,null,2)],{type:"application/json"}),entry.id+".actions.json");
  changed.delete(entry.id);
});
on($("zip"),"click",async()=>{
  ensureWritten();
  const id=entry.id,source=pack,draft=book;
  status("正在校验新包…");
  const blob=await exportActionsZip(source,id,draft);
  download(blob,source.id+"-"+id+".zip");
  if(drafts.get(id)===draft)changed.delete(id);
  status("已另存 "+id+" 的编排，其余角色沿用打开的包。");
});
on($("json"),"change",async e=>{
  const file=e.target.files[0];e.target.value="";if(!file)return;
  if(file.size>4*1024*1024)throw Error("动作文件过大");
  const next=validateActions(JSON.parse(await file.text()),entry.id);
  const missing=unusedActions(def,next);
  book=next;drafts.set(entry.id,book);changed.add(entry.id);selectMove();
  if(missing.length)status("未在常规招式表找到 "+missing.join("、"),true);
});
on($("archive"),"change",async e=>{
  const file=e.target.files[0];e.target.value="";if(!file)return;
  ensureWritten();
  const ex=await importArchive(file);checkOwnership(ex,official);
  if(!ex.entries.length)throw Error("包内没有角色");
  for(const item of ex.entries)if(profiles.has(item.id))throw Error("已打开同名角色，请导出草稿后刷新再载入");
  for(const item of ex.entries)register(ex,item,createExDefinition(item,data.roster));
  $("pilot").value=ex.entries[0].id;await loadPilot();
});
on($("compare"),"click",()=>setCompare(!compare));
function play(on){playing=on;$("play").textContent=on?"暂停":"播放";}
on($("play"),"click",()=>play(!playing));
on($("scrub"),"input",()=>{tick=Number(value("scrub"));play(false);dirty=true;});
window.addEventListener("beforeunload",e=>{if(changed.size||edited){e.preventDefault();e.returnValue=true;}});
new ResizeObserver(()=>{
  const w=viewport.clientWidth,h=viewport.clientHeight;
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;
}).observe(viewport);
orbit.addEventListener("change",()=>{dirty=true;});
function loop(now){
  requestAnimationFrame(loop);
  const dt=Math.min(100,now-last);last=now;
  if(!current||!model||(!playing&&!dirty))return;
  const max=Number($("scrub").max);
  if(playing)tick=(tick+dt*.06)%(max+1);
  actor.frame=Math.floor(tick);actor.time=actor.frame+40;actor.moveSpent=actor.frame>=current.m.startup_ticks;
  actor.def.choreography=compare?undefined:preview;
  $("scrub").value=actor.frame;$("frame").textContent=actor.frame+" / "+max+" F";
  const selected=actionScore(actor,actor.move);
  $("name").textContent=def.display_name+"　·　"+(selected?.clip.label|| (selected?"专属编排":"原动作"));
  try{
    const prone=poseFighter(model,actor);placeGear(model,actor,prone);
    renderer.render(scene,camera);dirty=false;
  }catch(err){current=null;fail(err);console.error(err);}
}
async function init(){
  official=await loadOfficialPackages(read);
  const entries=official.flatMap(p=>p.entries);
  data=prepare({defaults:(await read("assets/game-data.json")).defaults,stages:{},roster:Object.fromEntries(entries.map(e=>[e.id,e.definition]))});
  for(const pkg of official)for(const e of pkg.entries)register(pkg,e,data.roster[e.id]);
  if(profiles.has("franz_alpha"))$("pilot").value="franz_alpha";
  requestAnimationFrame(loop);await loadPilot();
}
init().catch(fail);
