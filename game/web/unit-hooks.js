// The game installs fighter behavior before the simulation prepares a roster.
const units=new Map(), moves=new Map(), payloads=new Map();
const empty=Object.freeze({});

function addHooks(table, key, incoming) {
  const previous=table.get(key) ?? empty;
  for (const hook of Object.keys(incoming)) {
    if (Object.hasOwn(previous,hook)) throw Error("Duplicate unit hook: "+key+"/"+hook);
  }
  table.set(key,Object.freeze({...previous,...incoming}));
}

export function registerUnitHooks(id, {moveVariants={}, weaponTypes={}, ...hooks}) {
  addHooks(units,id,hooks);
  for (const [variant, entries] of Object.entries(moveVariants)) addHooks(moves,variant,entries);
  for (const [type, entries] of Object.entries(weaponTypes)) addHooks(payloads,type,entries);
}

export function unitHooks(definitionOrId) {
  const id=typeof definitionOrId==="string" ? definitionOrId : definitionOrId?.behaviorId ?? definitionOrId?.character_id;
  return units.get(id) ?? empty;
}

export const moveHooks = move => moves.get(move?.variant) ?? empty;
export const weaponHooks = weapon => payloads.get(weapon.type) ?? empty;
