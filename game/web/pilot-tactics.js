// Distances are in metres. Team ordering is independent of the duel controller.
const profiles = {
  rin:          {range:5,  team:5,  punish:true},
  dual_k:       {range:6,  team:6,  punish:true},
  yura:         {range:5,  team:8,  punish:true},
  knight_x:     {range:7,  team:10, punish:true},
  sylvie:       {range:11, team:11},
  polearm_z:    {range:12, team:12, punish:true},
  mecha_s:      {range:14, team:14, armorRange:19, punish:true},
  suzune:       {range:17, team:17, punish:true},
  chloe:        {range:19, team:19, punish:true},
  eleanor:      {range:15, team:21},
  melody:       {range:18, team:22, kite:true, punish:true},
  pyro_f:       {range:23, team:23, punish:true},
  caster_a:     {range:26, team:26, kite:true, punish:true},
  noel:         {range:19, team:16},
  meridian:     {range:17, team:16},
  ak_amiya:     {range:16, team:16},
  aa_zeus:      {range:22, team:16, kite:true},
  dingirsu:     {range:14, team:16},
  franz_alpha:  {range:20, team:21},
};
const fallback = {range:16, team:16};

export function validateTactics(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("AI 战术需要对象");
  for (const [key,v] of Object.entries(value)) {
    if (["range","team","armorRange"].includes(key) && Number.isFinite(v) && v>=3 && v<=40) continue;
    if (["kite","punish"].includes(key) && typeof v==="boolean") continue;
    throw Error("AI 战术配置无效 · "+key);
  }
  return value;
}

export function pilotProfile(def) {
  const key=def.behaviorId ?? def.character_id;
  const defaults=Object.hasOwn(profiles,key)?profiles[key]:fallback;
  return def.tactics ? {...defaults,...validateTactics(def.tactics)} : defaults;
}

export function engagementRange(a,team) {
  const p=pilotProfile(a.def);
  if (a.phantomTicks && a.kit.sub_shot.branch?.whipReach) return a.kit.sub_shot.branch.whipReach-1;
  if (a.form && a.def.has_mecha_form && p.armorRange) return p.armorRange;
  return team ? p.team : p.range;
}

// A melee guard only opens a brief counter window. Waiting for shield recovery
// lets both pilots alternate the same blocked attack indefinitely.
export function shieldCounter(w,a,b) {
  const age=w.frame-a.meleeGuardAt;
  if (a.mobility==="shield" && age>=5 && age<=10 && !a.stop && !a.stun && !a.down &&
      b.hp>0 && !b.down && b.stun>=12 && a.pos.distanceToSquared(b.pos)<4.8**2)
    return {press:["melee"], x:0,z:0,held:{}};
}
