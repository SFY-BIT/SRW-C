// Usage: node studio/fighter-actions.mjs audit | check file.json | install file.json
import {readFile,writeFile,rename} from "node:fs/promises";
import {loadGame,readTestJson} from "../game/scripts/test-game.mjs";
import {validateActions} from "../game/web/fighter-actions.js";
import {unusedActions,signature,selector} from "./action-authoring.js";
import {checkCode} from "../game/web/package-schema.js";

const [mode="audit",input]=process.argv.slice(2);
const {roster}=loadGame(),seen=new Map();
function inspect(book){
  const id=checkCode(book?.fighter),def=roster[id];
  if(!def)throw Error("官方名单没有 "+id+"，EX 请在动作编排室打开 ZIP");
  validateActions(book,id);
  const missing=unusedActions(def,book);
  if(missing.length)console.warn(id+" · 请复核动态派生或被覆盖的选择器",missing);
  for(const c of book.clips){
    const key=signature(c),tag=id+" "+selector(c);
    if(seen.has(key))console.warn("重复动作",seen.get(key),tag);
    seen.set(key,tag);
  }
  console.log(id,book.clips.length,"个动作",book.clips.map(selector).join(", "));
}
async function replace(path,value){
  const temp=new URL(path.href+"."+process.pid+".tmp");
  await writeFile(temp,JSON.stringify(value,null,2)+"\n",{flag:"wx"});
  await rename(temp,path);
}
if(mode==="audit" || mode==="check" || mode==="install"){
  const next=mode==="audit"?null:JSON.parse((await readFile(input,"utf8")).replace(/^\uFEFF/,""));
  const ids=Object.keys(roster);
  for(const id of ids)if(roster[id].choreography && id!==next?.fighter)inspect(roster[id].choreography);
  if(mode!=="audit")inspect(next);
  else console.log("已检查",ids.length,"名官方角色");
  if(mode==="install"){
    const id=next.fighter;
    const pkg=readTestJson("assets/packages/catalog.json").packages.find(p=>readTestJson("assets/packages/"+p+"/package.json").fighters?.includes(id));
    const folder=new URL("../game/assets/packages/"+pkg+"/fighters/"+id+"/",import.meta.url);
    const path=new URL("fighter.json",folder),entry=JSON.parse(await readFile(path,"utf8"));
    if(entry.choreography)await replace(new URL(entry.choreography,folder),next);
    else{
      entry.choreography="actions.json";
      await writeFile(new URL(entry.choreography,folder),JSON.stringify(next,null,2)+"\n",{flag:"wx"});
      await replace(path,entry);
    }
    console.log("已写入",id,entry.choreography);
  }
}else throw Error("使用 audit、check 文件 或 install 文件");
