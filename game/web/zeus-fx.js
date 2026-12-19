// AA-Zeus flies its dash flat out with both arms ahead. Three tapered blades of
// light trail the shoulders and the back outlet along the travelled path, so
// the rush reads as a flight and not as a slide.
import * as T from "three";

const SECTIONS = 12, LIFE = 34;
// Height, side offset, half-width, edge tint and ridge tint of each blade.
const blades = [
  [1.34, -.31, .12, new T.Color(0x2f7dff), new T.Color(0xa8dcff)],
  [1.34, .31, .12, new T.Color(0x2f7dff), new T.Color(0xa8dcff)],
  [1.04, 0, .17, new T.Color(0x4d9bff), new T.Color(0xe6f6ff)],
];

// Section-major index order lets one draw range cover the recorded span.
function wakeGeometry() {
  const geometry = new T.BufferGeometry(), index = [];
  const count = SECTIONS * blades.length * 3;
  geometry.setAttribute("position", new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute("color", new T.BufferAttribute(new Float32Array(count * 4), 4).setUsage(T.DynamicDrawUsage));
  for (let s = 0; s < SECTIONS - 1; s++) for (let b = 0; b < blades.length; b++) {
    const n = (b * SECTIONS + s) * 3;
    index.push(n, n + 3, n + 1, n + 1, n + 3, n + 4, n + 1, n + 4, n + 2, n + 2, n + 4, n + 5);
  }
  geometry.setIndex(index);
  return geometry;
}

export function zeusWake(e) {
  if (e.type !== "active" || e.move?.variant !== "zeusRushVolley") return null;
  const mesh = new T.Mesh(wakeGeometry(), new T.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide,
    forceSinglePass: true, toneMapped: false,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  return {
    mesh, zeus: true, a: e.a, start: e.frame, last: 0,
    path: Array.from({ length: SECTIONS }, () => e.a.pos.clone()),
  };
}

export function tickZeusWake(f, frame) {
  const a = f.a, age = frame - f.start;
  if (age < 0 || age > LIFE || a.dead || a.down) return false;
  const head = Math.min(Math.floor(age), SECTIONS - 1);
  if (age <= SECTIONS - 1) { f.path[head].copy(a.pos); f.last = head; }
  const tail = f.last;
  if (tail < 1) { f.mesh.visible = false; return true; }
  const { position, color } = f.mesh.geometry.attributes;
  const fade = Math.min(1, (LIFE - age) / 12);
  const back = a.launchDir.lengthSq() ? a.launchDir : a.face;
  const nx = -back.z, nz = back.x;
  for (let row = 0; row <= tail; row++) {
    const p = row === tail ? a.pos : f.path[row];
    // 0 at the fighter, 1 at the oldest sample still on the ribbon.
    const t = 1 - row / tail, width = (1 - t) * (1 - t);
    for (const [b, [height, side, radius, edge, ridge]] of blades.entries()) {
      for (const [k, sign] of [-1, 0, 1].entries()) {
        const i = (b * SECTIONS + row) * 3 + k;
        const lateral = side + sign * radius * (.35 + width);
        position.setXYZ(i, p.x + nx * lateral, p.y + height, p.z + nz * lateral);
        const tint = sign ? edge : ridge;
        color.setXYZW(i, tint.r, tint.g, tint.b, (sign ? .42 : 1) * width * fade);
      }
    }
  }
  position.needsUpdate = color.needsUpdate = true;
  f.mesh.geometry.setDrawRange(0, tail * blades.length * 12);
  f.mesh.visible = true;
  return true;
}
