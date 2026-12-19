import * as T from "three";

const forward = new T.Vector3(0, 0, 1);
const clamp = (n) => Math.max(0, Math.min(1, n));
const SPEAR_LIFE = 26;

function axialProfile(points, sides) {
  return new T.LatheGeometry(points.map(([radius, z]) => new T.Vector2(radius, z)), sides)
    .rotateX(Math.PI / 2);
}

const lanceSocket = axialProfile([[.045,-1.20],[.085,-1.13],[.10,-.79],[.19,-.68],[.18,-.26]], 8);
const lanceHead = axialProfile([[.43,-.30],[.46,-.25],[.40,-.17],[.23,.22],[.065,.53],[0,.59]], 12);
const lanceCollar = axialProfile([[.32,-.75],[.43,-.70],[.43,-.65],[.38,-.61]], 12);
const lanceTip = axialProfile([[0,.47],[.07,.51],[.06,.56],[0,.64]], 8);
const bronze = new T.Color(0x9c6131), paleGold = new T.Color(0xf7d696);
const lanceHeadPos = lanceHead.getAttribute("position"), lanceHeadColors = [];
const facet = new T.Color();
for (let i = 0; i < lanceHeadPos.count; i++) {
  const angle = Math.atan2(lanceHeadPos.getY(i),lanceHeadPos.getX(i));
  const highlight = .28 + .38 * clamp((lanceHeadPos.getZ(i) + .30) / .89) + .19 * Math.cos(4 * angle);
  facet.copy(bronze).lerp(paleGold,highlight);
  lanceHeadColors.push(facet.r,facet.g,facet.b);
}
lanceHead.setAttribute("color",new T.Float32BufferAttribute(lanceHeadColors,3));

function lanceLatticeGeometry() {
  const vertices = [], sides = 12;
  for (let i = 0; i < sides; i += 2) {
    const left = i * Math.PI * 2 / sides, right = (i + 2) * Math.PI * 2 / sides;
    for (const [theta, z] of [[left,-.64],[right,-.32],[right,-.64],[left,-.32]]) {
      vertices.push(Math.cos(theta) * .405, Math.sin(theta) * .405, z);
    }
  }
  return new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
}

function lanceWaveGeometry() {
  const vertices = [], colors = [];
  const warm = new T.Color(0xf6d898), violet = new T.Color(0x9479b6);
  function vertex(theta, r, z, color, alpha) {
    vertices.push(Math.cos(theta) * r, Math.sin(theta) * r, z);
    colors.push(color.r, color.g, color.b, alpha);
  }
  // Four thin swept fins make the width of the shockwave readable in profile.
  for (let fin = 0; fin < 4; fin++) {
    const angle = fin * Math.PI / 2 + Math.PI / 4;
    for (let i = 0; i < 5; i++) {
      const a = angle + .68 * i / 5, b = a + .68 / 5;
      vertex(a, .47, -.20, warm, .17);
      vertex(a, 1, -.60, violet, 0);
      vertex(b, .82, -.47, warm, .77);
      vertex(a, .47, -.20, warm, .17);
      vertex(b, .82, -.47, warm, .77);
      vertex(b, .47, -.20, warm, .17);
    }
    vertex(angle + .18, .24, -1.46, violet, 0);
    vertex(angle, .47, -.63, warm, .61);
    vertex(angle + .23, .51, -.43, warm, .10);
  }
  return new T.BufferGeometry()
    .setAttribute("position", new T.Float32BufferAttribute(vertices, 3))
    .setAttribute("color", new T.Float32BufferAttribute(colors, 4));
}

const lanceLattice = lanceLatticeGeometry();
const lanceWave = lanceWaveGeometry();

export function dingirsuConeArt() {
  const group = new T.Group();
  const body = new T.MeshBasicMaterial({ color: 0x342735, transparent: true, depthWrite: false });
  const brass = new T.MeshBasicMaterial({ color: 0xf0c275, transparent: true, depthWrite: false });
  const head = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  const tip = new T.MeshBasicMaterial({ color: 0xa7e4ea, transparent: true, depthWrite: false });
  const wires = new T.LineBasicMaterial({ color: 0xffda8e, transparent: true, depthWrite: false });
  const wave = new T.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
  });
  group.add(new T.Mesh(lanceSocket, body), new T.Mesh(lanceHead, head),
    new T.Mesh(lanceCollar, brass), new T.Mesh(lanceTip, tip),
    new T.LineSegments(lanceLattice, wires), new T.Mesh(lanceWave, wave));
  group.userData.dingirsuCone = { body, brass, head, tip, wires, wave };
  return group;
}

export function placeDingirsuCone(obj, s) {
  const { body, brass, head, tip, wires, wave } = obj.userData.dingirsuCone;
  obj.position.copy(s.pos);
  obj.quaternion.setFromUnitVectors(forward, s.dir);
  obj.rotateZ((s.age ?? 0) * .045);
  const r = s.radius ?? .27;
  obj.scale.set(r, r, .99 + .42 * r);
  const fade = clamp((1 - s.distance / s.limit) / .22);
  body.opacity = .66 * fade;
  brass.opacity = fade;
  head.opacity = .97 * fade;
  tip.opacity = .90 * fade;
  wires.opacity = .93 * fade;
  wave.opacity = .66 * fade;
}

const visorCoreLength = 1.95;
const beamCore = axialProfile([[0,-visorCoreLength],[.06,-1.68],[.155,-1.22],[.202,-.68],[.202,.06],[.143,.29],[0,.45]], 8)
  .scale(1,.72,1);
const beamSleeve = axialProfile([[0,-visorCoreLength],[.108,-1.69],[.21,-1.15],[.257,-.62],[.257,.08],[.174,.31],[0,.44]], 8)
  .scale(1,.73,1);
const beamWake = axialProfile([[0,-1],[.043,-.70],[.087,-.48],[.13,-.21],[.17,0]], 8)
  .scale(1,.70,1);
const beamWakeColors = [], beamWakePos = beamWake.getAttribute("position");
const ice = new T.Color(0x9fe7fa);
for (let i = 0; i < beamWakePos.count; i++) {
  const t = clamp(1 + beamWakePos.getZ(i));
  beamWakeColors.push(ice.r, ice.g, ice.b, Math.sqrt(t) * .54);
}
beamWake.setAttribute("color", new T.Float32BufferAttribute(beamWakeColors, 4));

export function dingirsuFaceBeamArt() {
  const group = new T.Group();
  const body = new T.Group();
  const core = new T.Mesh(beamCore,
    new T.MeshBasicMaterial({ color: 0xe3fcff, toneMapped: false }));
  const sleeve = new T.Mesh(beamSleeve,
    new T.MeshBasicMaterial({ color: 0x54c6e2, opacity: .34, transparent: true, depthWrite: false }));
  const wake = new T.Mesh(beamWake,
    new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
  body.add(core, sleeve);
  group.add(body, wake);
  group.userData.dingirsuFaceBeam = { body, wake };
  return group;
}

export function placeDingirsuFaceBeam(obj, s) {
  obj.position.copy(s.pos);
  obj.quaternion.setFromUnitVectors(forward, s.dir);
  const { body, wake } = obj.userData.dingirsuFaceBeam;
  // The beam grows forward on release without leaving its full tail behind the visor.
  const flown = Math.max(.04,(s.age ?? 0) * (s.speed ?? 85) / 60);
  body.scale.z = Math.min(1,flown / visorCoreLength);
  wake.scale.z = Math.min(3.60,flown);
}

// 特射：地裂纵列长矛引导线（实际柱体爆发由 wave 事件驱动）。
export function dingirsuSpearLineArt(s) {
  const group = new T.Group();
  const track = new T.Mesh(
    new T.PlaneGeometry(0.48, 1),
    new T.MeshBasicMaterial({
      color: 0xa46eff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    }),
  );
  track.rotation.x = -Math.PI / 2;
  track.position.y = 0.04;
  group.add(track);
  group.userData.spearTrack = track;
  return group;
}

export function placeDingirsuSpearLine(obj, s) {
  const track = obj.userData.spearTrack;
  if (!track) return;
  const dist = Math.max(0.5, s.origin?.distanceTo(s.pos) ?? 1);
  obj.position.copy(s.origin ?? s.pos).lerp(s.pos, 0.5);
  obj.position.y = (s.origin?.y ?? s.pos.y) + 0.04;
  obj.quaternion.setFromUnitVectors(forward, s.dir);
  track.scale.set(1, dist, 1);
  const endTick = (s.count - 1) * s.interval + 6;
  track.material.opacity = 0.52 * clamp((endTick - (s.age ?? 0)) / 8);
}

// 从 dingirsu.glb 抽出真实 Dingirsu_Lance 同款长枪网格，旋转为枪尖朝 +Y 竖直破土而出。
let cachedLanceTemplate = null;

export function registerDingirsuLanceTemplate(modelRoot) {
  if (cachedLanceTemplate || !modelRoot) return cachedLanceTemplate;
  const lanceNode = modelRoot.getObjectByName("Dingirsu_Lance");
  if (!lanceNode) return null;

  const box = new T.Box3();
  const meshes = [];
  lanceNode.traverse((child) => {
    if (child.isMesh && child.geometry) {
      meshes.push(child);
      child.geometry.computeBoundingBox();
      if (child.geometry.boundingBox) box.union(child.geometry.boundingBox);
    }
  });
  if (!meshes.length || box.isEmpty()) return null;

  const center = new T.Vector3();
  box.getCenter(center);
  const zMin = box.min.z;

  const tpl = new T.Group();
  for (const src of meshes) {
    const geom = src.geometry.clone();
    geom.deleteAttribute("skinIndex");
    geom.deleteAttribute("skinWeight");
    // 居中 X/Y，把枪尾对齐到地下一小段，再绕 X 转 -90° 让原 +Z 枪尖直指向 +Y 天空。
    geom.translate(-center.x, -center.y, -(zMin + 0.36));
    geom.rotateX(-Math.PI / 2);
    geom.computeBoundingSphere();

    const rawMat = Array.isArray(src.material) ? src.material[0] : src.material;
    const mat = rawMat ? rawMat.clone() : new T.MeshBasicMaterial({ color: 0xe6be5c });
    mat.transparent = true;
    mat.opacity = 1;
    const m = new T.Mesh(geom, mat);
    tpl.add(m);
  }
  tpl.scale.setScalar(1.38);
  cachedLanceTemplate = tpl;
  return cachedLanceTemplate;
}

function buildFallbackLanceMesh() {
  const g = new T.Group();
  const mat = new T.MeshBasicMaterial({
    color: 0xe6be5c,
    transparent: true,
    opacity: 0.96,
    toneMapped: false,
  });
  const m = new T.Mesh(new T.ConeGeometry(0.26, 3.4, 8), mat);
  m.position.y = 1.65;
  g.add(m);
  return g;
}

// 从地面破土突出的丁吉尔苏同款长枪爆发特效（wave 事件）。
export function dingirsuSpearBurst(e, modelRoot = null) {
  if (e.type !== "wave" || e.move?.variant !== "dingirsuGroundSpear") return null;
  if (modelRoot) registerDingirsuLanceTemplate(modelRoot);

  const mesh = new T.Group();
  mesh.position.copy(e.pos);
  if (e.move && e.a?.face) {
    mesh.rotation.y = Math.atan2(e.a.face.x, e.a.face.z);
  }

  let spear;
  if (cachedLanceTemplate) {
    spear = new T.Group();
    for (const part of cachedLanceTemplate.children) {
      const m = new T.Mesh(part.geometry, part.material.clone());
      spear.add(m);
    }
    spear.scale.copy(cachedLanceTemplate.scale);
  } else {
    spear = buildFallbackLanceMesh();
  }
  // 略微前倾穿刺姿态
  spear.rotation.x = 0.09;

  const aura = new T.Mesh(
    new T.ConeGeometry(0.54, 3.2, 10, 1, true),
    new T.MeshBasicMaterial({
      color: 0x9966ff,
      transparent: true,
      opacity: 0.42,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    }),
  );
  aura.position.y = 1.45;
  const ring = new T.Mesh(
    new T.RingGeometry(0.45, Math.max(0.85, (e.radius ?? 1.15) * 0.95), 20),
    new T.MeshBasicMaterial({
      color: 0xffd26b,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  mesh.add(spear, aura, ring);
  return {
    mesh,
    dingirsuSpear: true,
    start: e.frame ?? 0,
    spear,
    baseScaleY: spear.scale.y,
    aura,
    ring,
    radius: e.radius ?? 1.15,
  };
}

export function tickDingirsuSpear(f, frame) {
  const age = frame - f.start;
  if (age < 0) return true;
  if (age > SPEAR_LIFE) return false;
  const rise = clamp(age / 4.5);
  const fade = clamp((SPEAR_LIFE - age) / 10);
  f.spear.position.y = -1.65 * (1 - rise);
  f.spear.scale.y = f.baseScaleY * (0.45 + 0.55 * rise);
  f.spear.traverse((child) => {
    if (child.isMesh && child.material) child.material.opacity = fade;
  });
  f.aura.scale.set(1 + 0.22 * (1 - fade), 0.35 + 0.65 * rise, 1 + 0.22 * (1 - fade));
  f.aura.position.y = 1.45 * (0.35 + 0.65 * rise);
  f.aura.material.opacity = 0.42 * fade;
  f.ring.scale.setScalar(0.55 + 0.65 * rise);
  f.ring.material.opacity = 0.78 * fade;
  return true;
}

function babelLatticeGeometry() {
  const vertices = [], colors = [];
  const dark = new T.Color(0x3e2c42), brass = new T.Color(0xb07838), gold = new T.Color(0xe6bc70);
  const tiers = 4, bays = 6;
  function vertex(t, height, color) {
    const angle = -.86 + t * Math.PI * 2.4;
    const radius = .82 - .50 * t;
    vertices.push(radius * Math.cos(angle), t * 1.38 + height, radius * .73 * Math.sin(angle));
    colors.push(color.r, color.g, color.b);
  }
  function strip(a, b, lowA, highA, lowB, highB, color) {
    vertex(a, lowA, color);
    vertex(b, lowB, color);
    vertex(b, highB, color);
    vertex(a, lowA, color);
    vertex(b, highB, color);
    vertex(a, highA, color);
  }
  // Dark plates alternate with open brass trusses around a tapered spine.
  for (let tier = 0; tier < tiers; tier++) {
    const halfHeight = .108 - .011 * tier;
    const bay = .95 / (tiers * bays);
    for (let i = 0; i < bays; i++) {
      const a = tier / tiers + i * bay;
      const b = a + bay;
      const mid = (a + b) * .5;
      if ((i + tier) % 3 === 0) {
        strip(a,b,-halfHeight*.88,halfHeight*.88,-halfHeight*.88,halfHeight*.88,dark);
        strip(a,b,-.016,.012,-.016,.012,brass);
      } else {
        strip(a,mid,-halfHeight,-halfHeight+.022,halfHeight-.022,halfHeight,brass);
        strip(mid,b,halfHeight-.022,halfHeight,-halfHeight,-halfHeight+.022,brass);
      }
      strip(a,b,halfHeight-.012,halfHeight+.012,halfHeight-.012,halfHeight+.012,gold);
      strip(a,b,-halfHeight-.014,-halfHeight+.012,-halfHeight-.014,-halfHeight+.012,brass);
    }
  }
  return new T.BufferGeometry()
    .setAttribute("position", new T.Float32BufferAttribute(vertices,3))
    .setAttribute("color", new T.Float32BufferAttribute(colors,3));
}

const babelLattice = babelLatticeGeometry();
const babelSpine = new T.LatheGeometry([
  new T.Vector2(.09,0), new T.Vector2(.16,.09), new T.Vector2(.12,.21),
  new T.Vector2(.07,1.05), new T.Vector2(.041,1.35), new T.Vector2(0,1.47),
], 6);
const babelBase = new T.CylinderGeometry(.33,.40,.075,8).translate(0,-.03,0);
const babelHeight = 1.99, babelScale = .65;

export function buildDingirsuEnhancement() {
  const group = new T.Group();
  const lattice = new T.Mesh(babelLattice, new T.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
  }));
  const base = new T.Mesh(babelBase, new T.MeshBasicMaterial({
    color: 0xa57a45, transparent: true, depthWrite: false,
  }));
  const spine = new T.Mesh(babelSpine, new T.MeshBasicMaterial({
    color: 0x4d3c4a, transparent: true, depthWrite: false,
  }));
  const filament = new T.Mesh(new T.CylinderGeometry(.011,.024,1.39,5).translate(0,.71,0),
    new T.MeshBasicMaterial({ color: 0xf8d598, transparent: true, depthWrite: false }));
  group.position.set(1.24, babelHeight, -.27);
  group.scale.setScalar(babelScale);
  group.add(base, spine, lattice, filament);
  group.visible = false;
  return { group, lattice, base, spine, filament };
}

export function buildDingirsuFaceFlash() {
  const g = new T.Group();
  const gem = new T.Mesh(new T.OctahedronGeometry(.095), new T.MeshBasicMaterial({
    color: 0xc2fbff, transparent: true, depthWrite: false, toneMapped: false,
  }));
  gem.scale.set(1.4,.54,.65);
  const slit = new T.Mesh(new T.PlaneGeometry(.36,.024), new T.MeshBasicMaterial({
    color: 0x76d2e3, transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass:true,
  }));
  g.add(gem,slit);
  return { g, gem, slit };
}

const facePos = new T.Vector3();
const rootRotation = new T.Quaternion();

// 特格一段用盾撞：曲弧状圣盾前撞护罩与蓝金冲击气浪。
function buildShieldBashWave() {
  const g = new T.Group();
  const arc = new T.Mesh(
    new T.CylinderGeometry(1.05, 1.15, 1.35, 18, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
    new T.MeshBasicMaterial({
      color: 0x5cbbd0,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      toneMapped: false,
    }),
  );
  const rim = new T.Mesh(
    new T.TorusGeometry(0.92, 0.055, 8, 24),
    new T.MeshBasicMaterial({
      color: 0xe2ba64,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const edgeWave = new T.Mesh(
    new T.RingGeometry(0.75, 1.12, 22),
    new T.MeshBasicMaterial({
      color: 0x9ddce7,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      toneMapped: false,
    }),
  );
  g.add(arc, rim, edgeWave);
  return { g, arc, rim, edgeWave };
}

// 特格二段用骑枪撞：枪尖高速紫金钻破音爆锥与双螺旋气浪。
function buildLanceChargeCone() {
  const g = new T.Group();
  const coneGeo = new T.ConeGeometry(0.68, 2.35, 18, 1, true);
  coneGeo.rotateX(Math.PI / 2);
  const innerGeo = new T.ConeGeometry(0.32, 1.95, 12);
  innerGeo.rotateX(Math.PI / 2);

  const outer = new T.Mesh(
    coneGeo,
    new T.MeshBasicMaterial({
      color: 0xa075d7,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      toneMapped: false,
    }),
  );
  const inner = new T.Mesh(
    innerGeo,
    new T.MeshBasicMaterial({
      color: 0xe6bf70,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const swirlA = new T.Mesh(
    new T.TorusGeometry(0.56, 0.04, 6, 20),
    new T.MeshBasicMaterial({
      color: 0xe9c97a,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const swirlB = new T.Mesh(
    new T.TorusGeometry(0.78, 0.032, 6, 20),
    new T.MeshBasicMaterial({
      color: 0xbf9ddf,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  swirlA.position.z = -0.35;
  swirlB.position.z = -0.82;
  g.add(outer, inner, swirlA, swirlB);
  return { g, outer, inner, swirlA, swirlB };
}

// 后格挑空后插在骑枪上上下突刺：随枪尖高频闪烁的紫金穿刺星环与上下突刺气痕。
function buildImpaleThrustFx() {
  const g = new T.Group();
  const ring = new T.Mesh(
    new T.TorusGeometry(0.52, 0.045, 6, 20),
    new T.MeshBasicMaterial({
      color: 0xffe07d,
      transparent: true,
      opacity: 0.86,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const streak = new T.Mesh(
    new T.CylinderGeometry(0.10, 0.24, 1.85, 10, 1, true),
    new T.MeshBasicMaterial({
      color: 0xb17eff,
      transparent: true,
      opacity: 0.65,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    }),
  );
  g.add(ring, streak);
  return { g, ring, streak };
}

// 二段无盾骑枪突刺：金紫三刃高速尾迹（类似 zeusWake）。
const WAKE_SECTIONS = 10;
const WAKE_LIFE = 22;
const rushBlades = [
  [1.24, -0.25, 0.10, new T.Color(0x8053bc), new T.Color(0xecc387)],
  [1.24, 0.25, 0.10, new T.Color(0x8053bc), new T.Color(0xecc387)],
  [1.06, 0, 0.14, new T.Color(0xd5983f), new T.Color(0xf0d399)],
];

function rushWakeGeometry() {
  const geometry = new T.BufferGeometry(), index = [];
  const count = WAKE_SECTIONS * rushBlades.length * 3;
  geometry.setAttribute("position", new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute("color", new T.BufferAttribute(new Float32Array(count * 4), 4).setUsage(T.DynamicDrawUsage));
  for (let s = 0; s < WAKE_SECTIONS - 1; s++) for (let b = 0; b < rushBlades.length; b++) {
    const n = (b * WAKE_SECTIONS + s) * 3;
    index.push(n, n + 3, n + 1, n + 1, n + 3, n + 4, n + 1, n + 4, n + 2, n + 2, n + 4, n + 5);
  }
  geometry.setIndex(index);
  return geometry;
}

export function dingirsuRushWake(e) {
  if (e.type !== "active" || e.move?.variant !== "dingirsuLanceCharge") return null;
  const mesh = new T.Mesh(
    rushWakeGeometry(),
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      toneMapped: false,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  return {
    mesh,
    dingirsuWake: true,
    a: e.a,
    start: e.frame ?? 0,
    last: 0,
    path: Array.from({ length: WAKE_SECTIONS }, () => e.a.pos.clone()),
  };
}

export function tickDingirsuWake(f, frame) {
  const a = f.a, age = frame - f.start;
  if (age < 0 || age > WAKE_LIFE || a.dead || a.down) return false;
  const head = Math.min(Math.floor(age), WAKE_SECTIONS - 1);
  if (age <= WAKE_SECTIONS - 1) { f.path[head].copy(a.pos); f.last = head; }
  const tail = f.last;
  if (tail < 1) { f.mesh.visible = false; return true; }
  const { position, color } = f.mesh.geometry.attributes;
  const fade = Math.min(1, (WAKE_LIFE - age) / 10);
  const back = a.launchDir?.lengthSq() ? a.launchDir : a.face;
  const nx = -back.z, nz = back.x;
  for (let row = 0; row <= tail; row++) {
    const p = row === tail ? a.pos : f.path[row];
    const t = 1 - row / tail, width = (1 - t) * (1 - t);
    for (const [b, [height, side, radius, edge, ridge]] of rushBlades.entries()) {
      for (const [k, sign] of [-1, 0, 1].entries()) {
        const i = (b * WAKE_SECTIONS + row) * 3 + k;
        const lateral = side + sign * radius * (0.35 + width);
        position.setXYZ(i, p.x + nx * lateral, p.y + height, p.z + nz * lateral);
        const tint = sign ? edge : ridge;
        color.setXYZW(i, tint.r, tint.g, tint.b, (sign ? 0.25 : 0.68) * width * fade);
      }
    }
  }
  position.needsUpdate = color.needsUpdate = true;
  f.mesh.geometry.setDrawRange(0, tail * rushBlades.length * 12);
  f.mesh.visible = true;
  return true;
}

// 一段盾撞（蓝金盾冲击圈）与二段枪突（紫金穿刺星爆）的命中差异化特效。
export function dingirsuChargeImpact(e) {
  if (e.type !== "hit") return null;
  const variant = e.move?.variant;
  if (variant !== "dingirsuShieldRush" && variant !== "dingirsuLanceCharge") return null;
  const mesh = new T.Group();
  mesh.position.copy(e.pos);
  mesh.scale.setScalar(0.76);
  const facing = e.attacker?.face;
  if (facing) mesh.rotation.y = Math.atan2(facing.x, facing.z);

  if (variant === "dingirsuShieldRush") {
    const outer = new T.Mesh(
      new T.RingGeometry(0.65, 1.45, 24),
      new T.MeshBasicMaterial({
        color: 0x62deff,
        transparent: true,
        opacity: 0.54,
        depthWrite: false,
        side: T.DoubleSide,
        forceSinglePass: true,
        toneMapped: false,
      }),
    );
    const inner = new T.Mesh(
      new T.TorusGeometry(0.85, 0.07, 8, 24),
      new T.MeshBasicMaterial({
        color: 0xffd966,
        transparent: true,
        opacity: 0.66,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    mesh.add(outer, inner);
    return { mesh, dingirsuImpact: true, kind: "shield", start: e.frame ?? 0, life: 16, outer, inner };
  }

  const crossA = new T.Mesh(
    new T.PlaneGeometry(3.2, 0.28),
    new T.MeshBasicMaterial({
      color: 0xffe488,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      toneMapped: false,
    }),
  );
  const crossB = new T.Mesh(new T.PlaneGeometry(0.28, 3.2), crossA.material.clone());
  const shock = new T.Mesh(
    new T.RingGeometry(0.75, 1.85, 24),
    new T.MeshBasicMaterial({
      color: 0xa46eff,
      transparent: true,
      opacity: 0.50,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      toneMapped: false,
    }),
  );
  mesh.add(crossA, crossB, shock);
  return { mesh, dingirsuImpact: true, kind: "lance", start: e.frame ?? 0, life: 20, crossA, crossB, shock };
}

export function tickDingirsuImpact(f, frame) {
  const age = frame - f.start;
  if (age < 0) return true;
  if (age > f.life) return false;
  const t = age / f.life;
  const fade = clamp(1 - t);
  if (f.kind === "shield") {
    const s = 0.65 + 1.22 * t;
    f.outer.scale.setScalar(s);
    f.outer.material.opacity = 0.54 * fade;
    f.inner.scale.setScalar(0.55 + 1.25 * t);
    f.inner.material.opacity = 0.66 * fade;
  } else {
    const s = 0.75 + 1.25 * t;
    f.crossA.scale.set(s, 1.2 - 0.5 * t, 1);
    f.crossA.rotation.z = t * 0.45;
    f.crossA.material.opacity = 0.66 * fade;
    f.crossB.scale.set(1.2 - 0.5 * t, s, 1);
    f.crossB.rotation.z = t * 0.45;
    f.crossB.material.opacity = 0.66 * fade;
    f.shock.scale.setScalar(0.7 + 1.35 * t);
    f.shock.material.opacity = 0.50 * fade;
  }
  return true;
}

export function placeDingirsuAura(cur, a, reducedMotion) {
  const activeTicks = a.dingirsuEnhanceTicks ?? 0;
  const casting = a.move?.variant === "dingirsuEnhance" && !a.stun;
  const m = a.move;
  const faceFiring = m?.variant === "dingirsuFaceBeam" && !a.stun &&
    a.frame >= m.startup_ticks - 6 && a.frame < m.startup_ticks + 5;
  const shieldRush = m?.variant === "dingirsuShieldRush" && !a.stun && !a.down &&
    a.frame >= 4 && a.frame < m.startup_ticks + m.active_ticks;
  const lanceRush = m?.variant === "dingirsuLanceCharge" && !a.stun && !a.down &&
    a.frame >= 3 && a.frame < m.startup_ticks + m.active_ticks;
  const airImpale = (m?.variant === "dingirsuGrappleHold" || m?.variant === "dingirsuGrappleLift") &&
    !a.stun && !a.down && a.frame >= m.startup_ticks && a.frame < m.startup_ticks + m.active_ticks;

  const fx = cur.skillFx;
  if (activeTicks > 0 || casting) {
    const { group, lattice, base, spine, filament } = fx.dingirsuEnhance;
    const fade = activeTicks > 0 ? clamp(activeTicks / 22) : clamp((a.frame + 1) / m.startup_ticks);
    group.visible = true;
    group.scale.y = babelScale * (casting && !activeTicks && !reducedMotion ? .52 + .48 * fade : 1);
    group.position.y = babelHeight + (reducedMotion ? 0 : .035 * Math.sin(a.time * .058));
    group.rotation.y = reducedMotion ? .18 : .18 + .11 * Math.sin(a.time * .038);
    lattice.material.opacity = .88 * fade;
    base.material.opacity = .68 * fade;
    spine.material.opacity = .72 * fade;
    const pulse = reducedMotion ? 1 : .8 + .2 * Math.sin(a.time * .075);
    filament.material.opacity = .48 * pulse * fade;
  }

  if (faceFiring) {
    const flash = fx.dingirsuFaceFlash;
    const muzzle = cur.weaponMuzzles?.find(node => node.name === "MuzzleFace");
    const headNode = muzzle ?? cur.rig.headfront ?? cur.rig.head;
    if (headNode) {
      flash.g.position.copy(cur.root.worldToLocal(headNode.getWorldPosition(facePos)));
      if (!muzzle) flash.g.position.z += .06;
      headNode.getWorldQuaternion(flash.g.quaternion);
      flash.g.quaternion.premultiply(cur.root.getWorldQuaternion(rootRotation).invert());
    } else {
      flash.g.position.set(0, 1.72, 0.18);
    }
    const offset = a.frame - m.startup_ticks;
    const power = offset < 0 ? clamp(1 + offset / 7) : clamp(1 - offset / 5);
    flash.g.visible = power > 0.02;
    flash.g.scale.setScalar(.64 + .36 * power);
    flash.gem.material.opacity = .76 * power;
    flash.slit.material.opacity = .52 * power;
  }

  if (shieldRush) {
    const shield = fx.dingirsuShieldWave ??= (() => {
      const wfx = buildShieldBashWave();
      fx.root.add(wfx.g);
      return wfx;
    })();
    const ramp = clamp((a.frame - 3) / Math.max(1, m.startup_ticks - 2));
    const endFade = clamp((m.startup_ticks + m.active_ticks - a.frame) / 6);
    const w = ramp * endFade;
    shield.g.visible = w > 0.02;
    shield.g.position.set(0, 1.15, 0.86);
    shield.g.scale.setScalar(0.66 + 0.23 * w);
    shield.arc.material.opacity = 0.34 * w;
    shield.rim.material.opacity = 0.58 * w;
    shield.edgeWave.material.opacity = 0.32 * w;
    shield.edgeWave.position.z = 0.12 + 0.18 * Math.sin(a.frame * 0.55);
  }

  if (lanceRush) {
    const lance = fx.dingirsuLanceCone ??= (() => {
      const lfx = buildLanceChargeCone();
      fx.root.add(lfx.g);
      return lfx;
    })();
    const w = clamp((a.frame - 2) / Math.max(1, m.startup_ticks)) *
      clamp((m.startup_ticks + m.active_ticks - a.frame) / 5);
    lance.g.visible = w > 0.02;
    lance.g.position.set(-0.20, 1.24, 1.95);
    lance.g.rotation.z = reducedMotion ? 0 : a.frame * 0.36;
    lance.g.scale.set(0.72 * w, 0.72 * w, 0.9 * w);
    lance.outer.material.opacity = 0.38 * w;
    lance.inner.material.opacity = 0.58 * w;
    lance.swirlA.material.opacity = 0.54 * w;
    lance.swirlB.material.opacity = 0.42 * w;
    cur.palette.skillRim.value.set(0.32, 0.18, 0.53, 0.31 * w);
  }

  if (airImpale) {
    const imp = fx.dingirsuImpaleFx ??= (() => {
      const ifx = buildImpaleThrustFx();
      fx.root.add(ifx.g);
      return ifx;
    })();
    const jab = m.variant === "dingirsuGrappleLift" ? Math.sin((a.frame - m.startup_ticks) * 0.98) : 0.6;
    const pulse = 0.7 + 0.5 * Math.abs(jab);
    imp.g.visible = true;
    imp.g.position.set(-0.22, 1.35 + 0.48 * jab, 1.28);
    imp.g.rotation.set(0.35 - 0.55 * jab, 0, a.frame * 0.3);
    imp.g.scale.setScalar(pulse);
    imp.ring.material.opacity = 0.86;
    imp.streak.material.opacity = 0.65;
  }
}
