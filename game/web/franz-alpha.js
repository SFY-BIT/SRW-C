import { defineUnit, validateUnitSchema } from "./exvs-unit-schema.js";
import { franzAlphaMainShot } from "./franz-alpha-main-shot.js";
import { franzAlphaChargeShot } from "./franz-alpha-charge-shot.js";
import { franzAlphaSubShot } from "./franz-alpha-sub-shot.js";
import { franzAlphaSpecialShot } from "./franz-alpha-special-shot.js";
import { franzAlphaSpecialMelee } from "./franz-alpha-special-melee.js";
import { franzAlphaMeleeMoves } from "./franz-alpha-melee.js";

const cyanBeam = [0.22, 0.85, 1.0, 1.0];

/**
 * Assemble the complete Franz-Alpha unit definition from its split weapon modules.
 */
export function franzAlphaDefinition() {
  const def = defineUnit({
    character_id: "franz_alpha",
    aiProfile: {
      gun: ["*", "mid", 0.92],
      blade: ["*", "melee", 1.06],
      special: ["if", ["and", ["<", "distance", 36], [">", "distance", 7]], 1.16, 0.44],
      dash: ["if", ["<", "distance", 24], 1.18, 0.26],
    },
    display_name: "Franz-Alpha · 弗朗茨·阿尔法",
    isMecha: true,
    cost: 2500,
    hp_max: 510,
    boost_max: 260,
    move_speed_ground: 5.5,
    move_speed_air: 6.15,
    awaken_type: "assault",
    awaken_max: 100,
    awaken_duration_ticks: 600,
    red_lock_range_m: 38,
    visual_color: cyanBeam,
    npr_rim_color: [0.45, 0.78, 1.0, 1.0],
    npr_shadow_tint: [0.18, 0.24, 0.40, 1.0],
    physics: {
      bdCruiseScale: 3.60,
      climbMaxSpeed: 8.2,
      meleeTurnRateRad: 0.36,
    },
    moves: {
      main_shot: franzAlphaMainShot(),
      charge_shot: franzAlphaChargeShot(),
      sub_shot: franzAlphaSubShot(),
      special_shot: franzAlphaSpecialShot(),
      special_melee: franzAlphaSpecialMelee(),
      ...franzAlphaMeleeMoves(),
    },
  });

  const errors = validateUnitSchema(def);
  if (errors.length) {
    throw new Error(`Invalid Franz-Alpha unit schema: ${errors.join("; ")}`);
  }
  return def;
}
