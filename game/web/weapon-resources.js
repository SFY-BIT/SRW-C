import { HEAT_TICKS } from "./sylvie.js";

// Official AuroraCircuit 08275d5 magazines and CS charge durations at 60 Hz.
// Applied before building directional branches so branches inherit slot budgets.
export const weaponResources = {
  caster_a: {
    charge_shot:{charge_ticks:90},
    main_shot:{ammo_recover_ticks:150},
    sub_shot:{reloadAfterWeapon:"funnel"},
    special_melee:{ammo_recover_ticks:600},
  },
  dual_k: {
    charge_shot:{charge_ticks:120},
    main_shot:{ammo_recover_ticks:90},
    sub_shot:{ammo_recover_ticks:240, fixedReload:true, cooldown_ticks:64},
    special_shot:{ammo_recover_ticks:600},
    special_melee:{cooldown_ticks:180},
  },
  polearm_z: {
    charge_shot:{charge_ticks:120},
    main_shot:{ammo_recover_ticks:150},
    special_shot:{ammo_recover_ticks:780},
    special_melee:{cooldown_ticks:180},
  },
  mecha_s_human: {
    charge_shot:{charge_ticks:120},
    main_shot:{ammo_recover_ticks:120},
    special_shot:{ammo_recover_ticks:1500},
  },
  mecha_s_mecha: {charge_shot:{charge_ticks:90}, main_shot:{ammo_recover_ticks:75}},
  knight_x: {
    charge_shot:{charge_ticks:120},
    main_shot:{ammo_recover_ticks:150},
    sub_shot:{ammo_recover_ticks:300, cooldown_ticks:90, reloadAfterWeapon:"trap"},
    special_melee:{cooldown_ticks:180},
  },
  pyro_f: {
    charge_shot:{charge_ticks:120},
    main_shot:{ammo_recover_ticks:150},
    special_shot:{ammo_recover_ticks:600},
    special_melee:{cooldown_ticks:180},
  },
  chloe: {
    charge_shot:{charge_ticks:120},
    special_melee:{ammo_recover_ticks:600, cooldown_ticks:600},
  },
  eleanor: {
    charge_shot:{charge_ticks:90},
    main_shot:{ammo_recover_ticks:180},
    special_shot:{ammo_recover_ticks:540, cooldown_ticks:540},
    special_melee:{ammo_recover_ticks:330, cooldown_ticks:330},
  },
  melody: {
    charge_shot:{charge_ticks:90},
    main_shot:{ammo_recover_ticks:150},
    sub_shot:{ammo_recover_ticks:210, fixedReload:true},
    special_shot:{ammo_recover_ticks:660, cooldown_ticks:660},
    special_melee:{ammo_recover_ticks:240, cooldown_ticks:75},
  },
  rin: {
    charge_shot:{charge_ticks:120},
    main_shot:{ammo_recover_ticks:76},
    sub_shot:{ammo_recover_ticks:300},
    special_shot:{ammo_recover_ticks:210, cooldown_ticks:72},
  },
  suzune: {
    charge_shot:{charge_ticks:90},
    main_shot:{ammo_recover_ticks:150},
    sub_shot:{ammo_recover_ticks:300, fixedReload:true},
    special_shot:{reloadAfterWeapon:"cafeStage"},
    special_melee:{ammo_recover_ticks:600, cooldown_ticks:600},
  },
  yura: {
    charge_shot:{charge_ticks:90},
    main_shot:{ammo_recover_ticks:105},
    sub_shot:{ammo_recover_ticks:270},
    special_shot:{ammo_recover_ticks:210, cooldown_ticks:72},
    special_melee:{ammo_recover_ticks:270},
  },
  noel: {
    charge_shot:{charge_ticks:120},
    special_shot:{ammo_recover_ticks:270},
  },
  sylvie: {
    charge_shot:{charge_ticks:90},
    main_shot:{ammo_recover_ticks:150},
    sub_shot:{ammo_recover_ticks:270},
    special_shot:{ammo_recover_ticks:300},
    special_melee:{ammo_recover_ticks:HEAT_TICKS},
  },
  meridian: {
    charge_shot:{charge_ticks:120},
    main_shot:{ammo_recover_ticks:150},
    sub_shot:{ammo_recover_ticks:270, cooldown_ticks:92},
    special_shot:{ammo_recover_ticks:330, fixedReload:true, cooldown_ticks:84},
    special_melee:{ammo_recover_ticks:480},
  },
  ak_amiya: {
    charge_shot:{charge_ticks:90},
    main_shot:{ammo_recover_ticks:210},
    special_shot:{ammo_recover_ticks:540},
  },
  gi_lumine: {
    charge_shot:{charge_ticks:90},
    main_shot:{ammo_recover_ticks:150},
    sub_shot:{ammo_recover_ticks:240, cooldown_ticks:54},
    special_shot:{ammo_recover_ticks:300, cooldown_ticks:72},
    special_melee:{ammo_recover_ticks:270, cooldown_ticks:84},
  },
};
