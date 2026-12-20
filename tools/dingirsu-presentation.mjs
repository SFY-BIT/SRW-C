// Port the SRW-C Dingirsu presentation into an AuroraCircuit tree.
// The official shell never learned Dingirsu's custom payload art, ground-spear
// eruption, shield/lance rush FX or enhancement rig, so a merged tree renders
// its moves with generic fallbacks. Every anchor below exists both in the
// official 08275d5 files and in a tree that already carries the merge patches,
// so the same edits apply to either.
export function dingirsuPresentation({ read, web }) {
  const edits = new Map();
  const patch = (file, pairs) => {
    const name = "web/" + file + ".js";
    let src = read(name);
    for (const [needle, replacement] of pairs) {
      if (!src.includes(needle)) throw Error("Upstream changed: " + file + " / " + needle);
      src = src.replace(needle, () => replacement);
    }
    edits.set(name, src);
  };
  const after = (needle, extra) => [needle, needle + extra];
  const before = (needle, extra) => [needle, extra + needle];
  const replace = (needle, replacement) => [needle, replacement];

  patch("view", [
    after('import { weaponArt, placeWeapon, attackCue, showCue } from "./weapon-art.js";',
      '\nimport { dingirsuSpearBurst, tickDingirsuSpear, registerDingirsuLanceTemplate, dingirsuRushWake, tickDingirsuWake, dingirsuChargeImpact, tickDingirsuImpact } from "./srw/dingirsu-fx.js";' +
      '\nimport { buildEnhancement, placeEnhancement } from "./srw/enhancement-gear.js";'),
    after("const muzzles = custom ? mountIronAngel(model) : [];",
      '\n    // The visor flash and the erupting spears read the model sockets and the real lance mesh.' +
      '\n    const weaponMuzzles = id === "dingirsu"' +
      '\n      ? ["MuzzleLance", "MuzzleFace", "MuzzleGround"].map(name => model.getObjectByName(name)).filter(Boolean)' +
      '\n      : [];' +
      '\n    if (id === "dingirsu") registerDingirsuLanceTemplate(model);'),
    after("      skillFx,",
      '\n      weaponMuzzles,' +
      '\n      enhancement: id === "dingirsu" ? buildEnhancement(body, id) : null,'),
    before("const phantom=moonWake(e,this.models?.[(e.attacker ?? e.a)?.slot]?.moons);",
      "const dRush=dingirsuRushWake(e);\n" +
      "      if (dRush) { this.scene.add(dRush.mesh); this.fx.push(dRush); }\n" +
      "      const dHit=dingirsuChargeImpact(e);\n" +
      "      if (dHit) { this.scene.add(dHit.mesh); this.fx.push(dHit); }\n" +
      "      const spearBurst=dingirsuSpearBurst(e, this.models?.[e.a?.slot]?.model);\n" +
      "      if (spearBurst) {\n" +
      "        this.scene.add(spearBurst.mesh); this.fx.push(spearBurst);\n" +
      "        continue;\n" +
      "      }\n" +
      "      "),
    replace("  } else if (f.style) {",
      "  } else if (f.dingirsuWake) {\n" +
      "    if (tickDingirsuWake(f,frame+alpha)) return true;\n" +
      "  } else if (f.dingirsuImpact) {\n" +
      "    if (tickDingirsuImpact(f,frame+alpha)) return true;\n" +
      "  } else if (f.dingirsuSpear) {\n" +
      "    if (tickDingirsuSpear(f,frame+alpha)) return true;\n" +
      "  } else if (f.style) {"),
    before('      if (e.type === "fire" || e.type === "wall") {',
      "      // The visor already draws its own flash at the animated muzzle socket.\n" +
      '      if (e.type === "fire" && e.move?.variant === "dingirsuFaceBeam") continue;\n'),
    after("      placeGear(cur, a, prone, beat?.orbit);",
      '\n      if (cur.enhancement) placeEnhancement(cur.enhancement, a, this.reducedMotion.matches);'),
  ]);

  patch("skill-fx", [
    after('import {buildParalysis,placeParalysis} from "./paralysis-fx.js";',
      '\nimport { buildDingirsuEnhancement, buildDingirsuFaceFlash, placeDingirsuAura } from "./srw/dingirsu-fx.js";'),
    after("  root.add(fx.glint,fx.guard,fx.breakShards,fx.seal,fx.bind,fx.frost,fx.drain,...fx.emitters);",
      '\n  if (id==="dingirsu") {' +
      '\n    fx.dingirsuEnhance=buildDingirsuEnhancement();' +
      '\n    fx.dingirsuFaceFlash=buildDingirsuFaceFlash();' +
      '\n    root.add(fx.dingirsuEnhance.group,fx.dingirsuFaceFlash.g);' +
      '\n  }'),
    replace('cur.rig.id==="meridian" || a.mepeTicks',
      'cur.rig.id==="meridian" || (cur.rig.id==="dingirsu" && (a.dingirsuEnhanceTicks ?? 0) > 0) || a.mepeTicks'),
    after("if (cur.rig.id===\"meridian\") spatialCast(cur,a,reducedMotion ? undefined : orbit);",
      '\n  if (cur.rig.id==="dingirsu") placeDingirsuAura(cur,a,reducedMotion);'),
  ]);

  // Dingirsu has no charge shot: the second slot shows the enhancement instead.
  patch("armament-hud", [
    replace('const label = kit===a.def.glideKit && key==="main_shot" ? t("空滑 · 主射") :',
      'const label = move.variant==="dingirsuEnhance" ? t("后+特射") :\n          kit===a.def.glideKit && key==="main_shot" ? t("空滑 · 主射") :'),
    replace('} else if (key === "charge_shot") {', '} else if (key === "charge_shot" && !move.hudOnly) {'),
    replace('if (shownCharge !== lastCharge) {', 'if (cs && shownCharge !== lastCharge) {'),
    replace('if(move.variant==="harmonicaRush" || move.variant==="mepeShieldSweep" || (move.ammo_max && move.ammo_recover_ticks && !move.triggers_mecha_form_toggle)){',
      'if(move.variant==="dingirsuEnhance" || move.variant==="harmonicaRush" || move.variant==="mepeShieldSweep" || (move.ammo_max && move.ammo_recover_ticks && !move.triggers_mecha_form_toggle)){'),
    after('let fraction=r.reload/(r.reloadTicks ?? kit[key].ammo_recover_ticks);',
      '\n        if(m.variant==="dingirsuEnhance"){' +
      '\n          if(a.dingirsuEnhanceTicks>0){reload.hidden=false;fraction=a.dingirsuEnhanceTicks/(m.enhanceDurationTicks??720);}' +
      '\n          else if(a.dingirsuEnhanceCooldown>0){reload.hidden=false;const maxCd=a.dingirsuEnhanceCooldownMax||m.enhanceInitCooldownTicks||720;fraction=1-a.dingirsuEnhanceCooldown/maxCd;}' +
      '\n          else reload.hidden=true;' +
      '\n        }'),
    before('else write(ammo,route ? route.chainStep+"/"+route.chainLength : unlimited ? "∞" : String(a.ammo[follow].n));',
      'else if (m.variant==="dingirsuEnhance") {' +
      '\n        if (a.dingirsuEnhanceTicks > 0) write(ammo,(a.dingirsuEnhanceTicks/60).toFixed(1)+"s");' +
      '\n        else if (a.dingirsuEnhanceCooldown > 0) write(ammo,(a.dingirsuEnhanceCooldown/60).toFixed(1)+"s");' +
      '\n        else write(ammo,t("就绪"));' +
      '\n      }\n      '),
    before('const route = band && a.move?.chainStep ? a.move : null;',
      'if (m.variant==="dingirsuEnhance") write(slotLabel, a.dingirsuEnhanceTicks > 0 ? t("强化中") : t("后+特射"));\n      '),
    replace('const chargeSlot = key === "charge_shot";',
      'const enhanceSlot = m.variant === "dingirsuEnhance";\n      const chargeSlot = key === "charge_shot" && !enhanceSlot;'),
    replace('weaponReadiness(tile,usable,linked,moveId===follow,followup,!emptyGlide);',
      'weaponReadiness(tile,usable,linked,enhanceSlot ? (a.dingirsuEnhanceTicks > 0 || a.move?.variant === "dingirsuEnhance") : moveId===follow,followup,!emptyGlide);'),
  ]);

  patch("weapon-art", [
    after('import {frogArt,placeFrog} from "./milk-frog-art.js";',
      '\nimport { dingirsuConeArt, placeDingirsuCone, dingirsuSpearLineArt, placeDingirsuSpearLine, dingirsuFaceBeamArt, placeDingirsuFaceBeam } from "./srw/dingirsu-fx.js";'),
    after("export function weaponArt(s, floor = 0, pool) {",
      '\n  if (s.type === "dingirsuCone") return dingirsuConeArt(s);' +
      '\n  if (s.type === "dingirsuSpearLine") return dingirsuSpearLineArt(s);' +
      '\n  if (s.type === "bolt" && s.m?.projectile_visual_style === "dingirsu_face_beam") return dingirsuFaceBeamArt(s);'),
    after("  if (s.type===\"bolt\" && alpha!==undefined) s=sampleBolt(s,alpha);",
      '\n  if (s.type === "dingirsuCone") { placeDingirsuCone(obj, s); return; }' +
      '\n  if (s.type === "dingirsuSpearLine") { placeDingirsuSpearLine(obj, s); return; }' +
      '\n  if (s.type === "bolt" && s.m?.projectile_visual_style === "dingirsu_face_beam") { placeDingirsuFaceBeam(obj, s); return; }'),
  ]);

  edits.set("web/srw/dingirsu-fx.js", web("dingirsu-fx"));
  edits.set("web/srw/enhancement-gear.js", web("enhancement-gear"));
  return edits;
}
