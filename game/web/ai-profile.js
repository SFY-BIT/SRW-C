// Expressions are JSON literals, named inputs or fixed operator tuples.
const defaultProfile={gun:"mid",blade:"melee",special:"mid",dash:"boost"};

function score(rule, inputs) {
  if (typeof rule === "number") return rule;
  if (typeof rule === "string" && Object.hasOwn(inputs,rule)) return inputs[rule];
  if (!Array.isArray(rule)) throw Error("Invalid AI profile rule");
  const [op,left,right,otherwise]=rule;
  const a=score(left,inputs);
  switch (op) {
    case "+": return a+score(right,inputs);
    case "-": return a-score(right,inputs);
    case "*": return a*score(right,inputs);
    case "<": return a<score(right,inputs);
    case ">": return a>score(right,inputs);
    case "and": return a && score(right,inputs);
    case "or": return a || score(right,inputs);
    case "if": return score(a ? right : otherwise,inputs);
    default: throw Error("Unknown AI profile operator: "+op);
  }
}

export function evaluateAiProfile(profile, distance, hp, boost, target) {
  const inputs={
    distance,hp,boost,
    mid:Math.max(0,1-Math.abs(distance-15)/12),
    melee:Math.max(0,1-distance/8),
    targetLanding:!!target.land,
    targetStunned:!!target.stun,
    targetDistracted:!!target.distracted,
    targetShielding:target.mobility==="shield",
  };
  const {gun,blade,special,dash}=profile ?? defaultProfile;
  return [score(gun,inputs),score(blade,inputs),score(special,inputs),score(dash,inputs)];
}
