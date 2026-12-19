import {actionScore,actionSlots,validateActions} from "../game/web/fighter-actions.js";
import {importArchive,zipFiles} from "../game/web/ex-packages.js";
import {zipSync,strToU8} from "three/addons/libs/fflate.module.js";

export const signature=c=>JSON.stringify([c.right,c.left,c.ground,c.air,c.side,c.power,
  c.keys?.map(k=>Object.fromEntries(Object.entries(k).sort()))]);
export const selector=c=>[c.move,c.variant,c.branch,c.form,c.space].join("/");

export function movesFor(def,form){
  const kit=form==="mecha"?def.mecha:def.moves;
  const list=new Map(),visited=new Set();
  function add(m){
    if(!m || typeof m!=="object" || visited.has(m)) return;
    visited.add(m);
    if(Array.isArray(m)){m.forEach(add);return;}
    const move=m.ultimateName?"ultimate":m.move_id;
    if(actionSlots.includes(move) && Number.isFinite(m.startup_ticks)){
      const key={move};
      if(m.meleeBranch)key.branch=m.meleeBranch;
      if(m.variant)key.variant=m.variant;
      if(def.has_mecha_form)key.form=form;
      if(!list.has(selector(key)))list.set(selector(key),{key,m});
    }
    for(const k of ["derived","branch","followup","nextMelee","onHitRush","extraBranches","branches","nextMeleeBranches"]){
      const sub=m[k];
      if(sub && typeof sub==="object") {
        if(sub.move_id || Array.isArray(sub))add(sub);
        else Object.values(sub).forEach(add);
      }
    }
  }
  for(const m of Object.values(kit))add(m);
  add(form==="mecha"?def.mechaUltimate:def.ultimate);
  return [...list.values()];
}

export function unusedActions(def,book){
  validateActions(book,def.character_id);
  const remaining=new Set(book.clips);
  for(const form of def.has_mecha_form?["base","mecha"]:["base"]){
    const actor={def:{character_id:def.character_id,choreography:book},form:form==="mecha"};
    for(const {m} of movesFor(def,form))for(const ground of [true,false]){
      actor.ground=ground;
      remaining.delete(actionScore(actor,m)?.clip);
    }
  }
  return [...remaining].map(selector);
}

// Rebuild from the checked source ZIP, including the other pilots and maps.
// A new sidecar never overwrites an unrelated asset.
export async function exportActionsZip(pack,id,book){
  const {files,read}=await zipFiles(pack.zip);
  const root=[...files.keys()].find(k=>/^(?:[^/]+\/)?package\.json$/.test(k)).slice(0,-12);
  const dir=root+"fighters/"+id+"/",name=dir+"fighter.json";
  const entry=JSON.parse(await (await read(name)).text());
  const out=Object.create(null);
  for(const path of files.keys())out[path]=new Uint8Array(await (await read(path)).arrayBuffer());
  if(book.clips.length){
    validateActions(book,id);
    let file="actions.json",i=1;
    while(files.has(dir+file) && file!==entry.choreography)file="actions-"+(++i)+".json";
    entry.choreography=file;
    out[dir+file]=strToU8(JSON.stringify(book,null,2));
  } else {
    if(entry.choreography)delete out[dir+entry.choreography];
    delete entry.choreography;
  }
  out[name]=strToU8(JSON.stringify(entry,null,2));
  const result=new Blob([zipSync(out,{level:1})],{type:"application/zip"});
  await importArchive(result);
  return result;
}
