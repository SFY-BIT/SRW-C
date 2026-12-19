export {distractedRange,dispiritedDamage} from "./combat-pacing.js";

export function moodLabel(a, translate = value => value) {
  return [[a.distracted,"走神"], [a.dispirited,"泄气"]]
    .filter(([ticks]) => ticks > 0)
    .map(([ticks, name]) => translate(name) + " " + (ticks / 60).toFixed(1) + "s").join("　");
}

export {sonicConeTouches} from "./blade-contact.js";
