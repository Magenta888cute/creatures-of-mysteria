// Builds the whole land: beach, meadow, forest, vale, sky islands and the arena.
// p means "how far along the world". In 3D, p = -z.
import * as T from '../vendor/three.min.js';
import { ZONES } from './data.js';
import { Build, toon, toonV, starGeo, outlineMat } from './models.js';

let seed = 7;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const R = (a, b) => a + rnd() * (b - a);
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wob = (x, p) => Math.sin(x * .09 + p * .05) * .5 + Math.sin(p * .11 - x * .04) * .35 + Math.sin(x * .21 + p * .17) * .15;

export const pathX = p => 10 * Math.sin((p - 50) * .032) * sm(50, 85, p) * (1 - sm(315, 350, p));
export const EDGE = 56;        // how far left and right you can walk
const CLIFF = 449;             // where the vale ends and the sky begins

export const ISLES = [
  { x: 0, p: 495, r: 23, y: 15.5 }, { x: -31, p: 551, r: 24, y: 18.5 }, { x: 25, p: 602, r: 26, y: 21.5 },
  { x: -15, p: 660, r: 24, y: 24.5 }, { x: 8, p: 738, r: 37, y: 28 },
];
export const BOSS_ISLE = ISLES[4];
export const ARENA = { x: 500, p: 400, r: 21, y: 60 };
const BRIDGES = [];
{
  let a = { x: 0, p: CLIFF - 3, r: 0, y: 14 };
  for (const b of ISLES) {
    const dx = b.x - a.x, dp = b.p - a.p, d = Math.hypot(dx, dp), ux = dx / d, up = dp / d;
    const s0 = Math.max(0, a.r - 1.5), s1 = d - b.r + 1.5;
    BRIDGES.push({ ax: a.x + ux * s0, ap: a.p + up * s0, ux, up, len: s1 - s0, y0: a.y, y1: b.y, w: 3 });
    a = b;
  }
}

function landHeight(x, p) {
  const path = sm(3.5, 12, Math.abs(x - pathX(p)));
  let h = -5 + 6.4 * sm(-52, -12, p);                              // beach
  h += .8 * sm(40, 75, p) + 2.2 * sm(150, 215, p) + 10.2 * sm(300, 352, p); // steps up through the world
  const bump = 1.5 * sm(50, 80, p) * (1 - sm(300, 345, p)) + .25;
  h += (wob(x, p) + .6) * bump * path;
  const e = Math.max(0, Math.abs(x) - EDGE + 3);
  const hill = sm(20, 70, p);
  h += hill * Math.min(e * e * .035, 13) * (1 + .25 * wob(x * 2, p)) - (1 - hill) * Math.min(e * .3, 7);
  if (Math.abs(x) > 86) h -= (Math.abs(x) - 86) * 2.2;
  return h;
}

// Height of the ground at a spot. -Infinity means open sky.
export function ground(x, z) {
  const p = -z;
  if (x > 300) return Math.hypot(x - ARENA.x, p - ARENA.p) < ARENA.r + 3 ? ARENA.y : -Infinity;
  let h = p < CLIFF ? landHeight(x, p) : -Infinity;
  if (p > CLIFF - 6) {
    for (const i of ISLES) if (Math.hypot(x - i.x, p - i.p) < i.r) h = Math.max(h, i.y);
    for (const b of BRIDGES) {
      const dx = x - b.ax, dp = p - b.ap, t = dx * b.ux + dp * b.up, l = Math.abs(dx * b.up - dp * b.ux);
      if (t >= 0 && t <= b.len && l < b.w) { const k = t / b.len; h = Math.max(h, b.y0 + (b.y1 - b.y0) * k + Math.sin(k * Math.PI) * 2.2); }
    }
  }
  return h;
}

export function zoneAt(x, z) {
  if (x > 300) return 'arena';
  const p = -z;
  for (const k of ['beach', 'meadow', 'forest', 'vale']) if (p < ZONES[k].to) return k;
  return 'islands';
}

// ---------- things you bump into ----------
const solids = new Map();
function solid(x, p, r) {
  const c = { x, z: -p, r };
  for (let i = Math.floor((p - r - 1) / 10); i <= Math.floor((p + r + 1) / 10); i++) { if (!solids.has(i)) solids.set(i, []); solids.get(i).push(c); }
}
export function bump(pos, rad) {
  const list = solids.get(Math.floor(-pos.z / 10));
  if (list) for (const s of list) {
    const dx = pos.x - s.x, dz = pos.z - s.z, d = Math.hypot(dx, dz), m = s.r + rad;
    if (d < m && d > .001) { pos.x = s.x + dx / d * m; pos.z = s.z + dz / d * m; }
  }
}

// ---------- drawing text on signs ----------
export function textTexture(lines, w, h, bg, fg = '#2b2350') {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg;
  lines.forEach(([t, size, y]) => { g.font = `800 ${size}px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif`; g.fillText(t, w / 2, y); });
  const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
  return tx;
}

export const sway = { value: 0 };
// Trees and houses between the camera and you turn see-through, so you never lose yourself
export const youAt = { value: new T.Vector3(0, 0, -9) };
function seeThrough(m) {
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); s.uniforms.uYou = youAt;
    s.vertexShader = 'varying vec3 vV;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vV = mvPosition.xyz;');
    s.fragmentShader = 'varying vec3 vV; uniform vec3 uYou;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      float yt = dot(vV, uYou) / dot(uYou, uYou);
      if (yt < .9) { float yr = length(vV - uYou * yt) / (2.1 * yt + .5); vec2 g = floor(mod(gl_FragCoord.xy, 4.)); float th = mod(g.x * 5. + g.y * 7. + g.x * g.y * 3., 16.) / 16.; if (yr < .8 + th * .45) discard; }`);
  };
  m.customProgramCacheKey = () => m.type + 'see';
  return m;
}
const worldV = seeThrough(toon({ vertexColors: true })), worldLine = (() => { const m = outlineMat.clone(); m.onBeforeCompile = outlineMat.onBeforeCompile; return seeThrough(m); })();
function swayMat(o) {
  const m = toon(o);
  m.onBeforeCompile = s => {
    s.uniforms.uT = sway;
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float sw = sin(uT * 1.8 + instanceMatrix[3].x * .5 + instanceMatrix[3].z * .35) * .16 * position.y; transformed.x += sw; transformed.z += sw * .5;`);
  };
  return m;
}

export function buildWorld(scene) {
  const W = { spin: [], bob: [], solids };
  const obj = new T.Object3D(), color = new T.Color();

  // Put many copies of one shape in the world, grouped in rows so far ones are skipped
  function scatter(geo, mat, spots, o = {}) {
    const rows = new Map();
    for (const s of spots) { const k = Math.floor(s.p / 45); if (!rows.has(k)) rows.set(k, []); rows.get(k).push(s); }
    for (const list of rows.values()) {
      const m = new T.InstancedMesh(geo, mat, list.length);
      list.forEach((s, i) => {
        obj.position.set(s.x, s.y ?? ground(s.x, -s.p), -s.p); obj.rotation.set(s.rx || 0, s.ry ?? R(0, 6.28), 0);
        const k = s.s || 1; obj.scale.set(k, k * (s.sy || 1), k); obj.updateMatrix(); m.setMatrixAt(i, obj.matrix);
        if (s.c) m.setColorAt(i, color.set(s.c));
      });
      m.castShadow = !!o.cast; m.receiveShadow = !!o.recv;
      m.computeBoundingSphere();
      scene.add(m);
      if (o.outline) { const l = new T.InstancedMesh(geo, instOutline, list.length); l.instanceMatrix = m.instanceMatrix; l.computeBoundingSphere(); scene.add(l); }
    }
  }
  const instOutline = new T.MeshBasicMaterial({ color: '#2b2350', side: T.BackSide });
  instOutline.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.045;'); };
  seeThrough(instOutline); instOutline.customProgramCacheKey = () => 'instline';

  const add = (b, x, y, p, ry = 0, s = 1, line = true) => {
    const g = b.geo ? b.geo() : b, grp = new T.Group(), m = new T.Mesh(g, line ? worldV : toonV);
    m.castShadow = m.receiveShadow = true; grp.add(m);
    if (line) grp.add(new T.Mesh(g, worldLine));
    grp.position.set(x, y, -p); grp.rotation.y = ry; grp.scale.setScalar(s); scene.add(grp);
    return grp;
  };

  // ---------- land ----------
  {
    const p0 = -95, p1 = 455, w = 200, nx = 90, np = 250;
    const g = new T.PlaneGeometry(w, p1 - p0, nx, np); g.rotateX(-Math.PI / 2); g.translate(0, 0, -(p0 + p1) / 2);
    const P = g.attributes.position, cs = new Float32Array(P.count * 3);
    const col = s => new T.Color(s);
    const sand = col('#ffe3a3'), wet = col('#e8bf7c'), grass = col('#7fd650'), grass2 = col('#5fc046'), wood = col('#4aa866'), wood2 = col('#3a8d6c'), vale = col('#a5dd62'), vale2 = col('#8ccf56'), dirt = col('#e9c98c'), dirt2 = col('#b69a86'), rock = col('#b8a0a8'), c = new T.Color(), c2 = new T.Color();
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), p = -P.getZ(i), n = wob(x * 2.3, p * 2.1) * .5 + .5;
      let h = landHeight(x, Math.min(p, CLIFF));
      if (p > CLIFF) h -= (p - CLIFF) * 9;
      P.setY(i, h);
      c.copy(wet).lerp(sand, sm(-.3, 1.2, h));
      const edge = 47 + wob(x * 1.5, 3) * 5;
      c.lerp(c2.copy(grass).lerp(grass2, n), sm(edge, edge + 6, p));
      c.lerp(c2.copy(wood).lerp(wood2, n), sm(184, 204, p + wob(x, 9) * 6));
      c.lerp(c2.copy(vale).lerp(vale2, n), sm(338, 356, p));
      const d = Math.abs(x - pathX(p)), pw = 1 - sm(2.2, 3.4, d + wob(x * 5, p * 4) * .5);
      if (p > 42) c.lerp(c2.copy(dirt).lerp(dirt2, sm(190, 210, p) * (1 - sm(340, 355, p))), pw * .9);
      if (p > CLIFF) c.copy(rock);
      cs.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(cs, 3)); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; scene.add(m);
  }

  // ---------- sea ----------
  {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#45c3f2'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 5; g.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const x = R(20, 200), y = 14 + i * 27; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y - 10, x + 28, y); g.quadraticCurveTo(x + 42, y + 8, x + 54, y); g.stroke(); }
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(90, 90);
    const m = new T.Mesh(new T.PlaneGeometry(1500, 1500), new T.MeshBasicMaterial({ map: tx, transparent: true, opacity: .9 })); m.rotation.x = -Math.PI / 2; m.position.set(0, -.35, -350); scene.add(m);
    W.sea = tx; W.seaMesh = m;
  }

  // ---------- grass and flowers ----------
  const tuft = (() => { const b = new Build(); for (let i = 0; i < 4; i++) { const a = i * 1.7; b.add(new T.ConeGeometry(1, 1, 3, 1, true), '#ffffff', [Math.cos(a) * .1, .22, Math.sin(a) * .1], [.06, .5 - (i % 2) * .14, .06], [Math.sin(a) * .35, 0, -Math.cos(a) * .35]); } return b.geo(); })();
  const flower = (() => {
    const b = new Build(), n = 10, sh = new T.Shape();
    for (let i = 0; i <= n; i++) { const a = i / n * 6.283, r = i % 2 ? .115 : .165; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    b.add(new T.CylinderGeometry(1, 1, 1, 3, 1, true), '#4aa83c', [0, .16, 0], [.02, .34, .02]).add(new T.ShapeGeometry(sh), '#ffffff', [0, .35, 0], 1, [-Math.PI / 2, 0, 0]).add(new T.ConeGeometry(1, 1, 6, 1, true), '#ff9d2e', [0, .375, 0], [.065, .05, .065]);
    return b.geo();
  })();
  const offPath = (x, p, d) => Math.abs(x - pathX(p)) > d;
  const spots = (n, a, b, d, f) => { const o = []; let guard = 0; while (o.length < n && guard++ < n * 6) { const p = R(a, b), x = R(-EDGE - 8, EDGE + 8); if (offPath(x, p, d)) o.push({ x, p, ...f(x, p) }); } return o; };
  const swayG = swayMat({}), swayV = swayMat({ vertexColors: true });
  scatter(tuft, swayG, spots(5200, 52, 192, 3, () => ({ s: R(.8, 1.7), c: ['#6fd044', '#59bb3c', '#8fe05a'][Math.floor(rnd() * 3)] })));
  scatter(tuft, swayG, spots(1500, 194, 345, 3.2, () => ({ s: R(.9, 1.8), c: ['#3f9c5c', '#2f8560', '#57b577'][Math.floor(rnd() * 3)] })));
  scatter(tuft, swayG, spots(1300, 350, 446, 4, () => ({ s: R(.7, 1.3), c: ['#9adb55', '#7cc648'][Math.floor(rnd() * 2)] })));
  scatter(flower, swayV, spots(4600, 53, 190, 3, () => ({ s: R(1, 1.9), c: rnd() < .93 ? '#ffe23d' : '#ffffff' })));
  scatter(flower, swayV, spots(420, 352, 446, 5, () => ({ s: R(.9, 1.5), c: ['#ff9ec7', '#c9a5ff', '#ffffff'][Math.floor(rnd() * 3)] })));

  // ---------- trees ----------
  const tree = new Build().add('Y', '#9a6a3f', [0, 1, 0], [.28, 2, .28]).add('M', '#58b944', [0, 2.9, 0], [1.5, 1.25, 1.5]).add('M', '#6fd050', [.55, 3.7, .2], [1.05, .95, 1.05]).add('M', '#4dab40', [-.7, 3.3, -.2], [.95, .85, .95]).geo();
  const pine = new Build().add('Y', '#6b4a45', [0, .9, 0], [.27, 1.8, .27]).add('K', '#2f7f68', [0, 2.6, 0], [1.6, 2.2, 1.6]).add('K', '#3a9474', [0, 3.8, 0], [1.25, 1.9, 1.25]).add('K', '#4aa982', [0, 4.9, 0], [.85, 1.6, .85]).geo();
  const shroomTree = c => { const b = new Build().add('C', '#fbeed8', [0, 1.35, 0], [.38, .95, .38]).add('M', c, [0, 3.1, 0], [1.75, 1.05, 1.75]).add('M', '#ffeedd', [0, 2.78, 0], [1.5, .6, 1.5]); for (let i = 0; i < 6; i++) { const a = i * 1.05; b.add('s', '#ffffff', [Math.cos(a) * 1.12, 3.85 - (i % 2) * .06, Math.sin(a) * 1.12], [.34, .2, .34]); } b.add('s', '#ffffff', [0, 4.1, 0], [.42, .16, .42]); return b.geo(); };
  const smallShroom = new Build().add('C', '#fff2dc', [0, .2, 0], [.09, .15, .09]).add('M', '#ffffff', [0, .43, 0], [.3, .2, .3]).geo();
  const palm = (() => { const b = new Build(); for (let i = 0; i < 6; i++) b.add('Y', i % 2 ? '#c08a52' : '#ab7743', [Math.sin(i * .25) * i * .12, .35 + i * .62, 0], [.25 - i * .015, .66, .25 - i * .015], [0, 0, -.1 * i * .5]); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; b.add('S', i % 2 ? '#4fbf5a' : '#66d06a', [.62 + Math.cos(a) * 1.05, 3.8 - .16, Math.sin(a) * 1.05], [1.15, .09, .34], [0, -a, -.32]); } b.add('S', '#8a5a30', [.45, 3.6, .25], .18).add('S', '#8a5a30', [.8, 3.58, -.1], .18); return b.geo(); })();
  const treeAt = (n, a, b, s0, s1, r, side) => {
    const o = []; let guard = 0;
    while (o.length < n && guard++ < n * 20) {
      const p = R(a, b), x = side ? (rnd() < .5 ? -1 : 1) * R(EDGE - 2, EDGE + 24) : R(-EDGE + 3, EDGE - 3);
      if (!offPath(x, p, 7) || o.some(t => Math.hypot(t.x - x, t.p - p) < 4.2)) continue;
      const s = R(s0, s1); o.push({ x, p, s }); if (!side) solid(x, p, r * s);
    }
    return o;
  };
  const wood = { cast: 1, outline: 1 };
  scatter(tree, worldV, treeAt(22, 58, 186, .8, 1.25, .5), wood);
  scatter(tree, worldV, treeAt(75, 55, 192, 1, 1.9, .5, 1), wood);
  scatter(tree, worldV, treeAt(46, 352, 446, 1, 1.7, .5, 1), wood);
  scatter(pine, worldV, treeAt(34, 196, 340, .9, 1.5, .5), wood);
  scatter(pine, worldV, treeAt(80, 188, 348, 1.1, 2, .5, 1), wood);
  scatter(shroomTree('#ff6f7d'), worldV, treeAt(26, 196, 338, .75, 1.7, .62), wood);
  scatter(shroomTree('#a279ea'), worldV, treeAt(22, 200, 338, .75, 1.6, .62), wood);
  scatter(shroomTree('#4fc4d8'), worldV, treeAt(18, 230, 338, .8, 1.9, .62), wood);
  scatter(smallShroom, toon({ vertexColors: true, emissive: '#3a4a6a' }), spots(230, 195, 345, 3.4, () => ({ s: R(.6, 1.9), c: ['#ff8fa0', '#c7a2ff', '#7fe8ea', '#ffd27a'][Math.floor(rnd() * 4)] })));
  { const o = []; for (const [x, p] of [[-26, 4], [-34, 22], [27, 2], [35, 20], [-45, 10], [46, 34], [-40, 38], [22, 40], [-22, 42], [44, 6]]) { o.push({ x, p, s: R(1, 1.35) }); solid(x, p, .45); } scatter(palm, worldV, o, wood); }
  const rockG = new Build().add('D', '#b9b3c9', [0, .3, 0], [.8, .6, .7]).add('D', '#cbc6d8', [.6, .15, .2], [.4, .32, .4]).geo();
  { const o = spots(40, 55, 340, 5, () => ({ s: R(.5, 1.3) })); o.forEach(s => solid(s.x, s.p, .7 * s.s)); scatter(rockG, toonV, o, { cast: 1, outline: 1 }); }

  // ---------- Checkstar Beach ----------
  const checker = (a, b, n) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), k = 256 / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * k, j * k, k, k); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  {
    const s = new T.Shape(); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.2832 + Math.PI / 2, r = k % 2 ? 4.6 : 9; s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    const tx = checker('#ffd23f', '#fff7e0', 2); tx.repeat.set(.3, .3);
    const y = 1.75;
    const rim = new T.Mesh(new T.ExtrudeGeometry(s, { depth: .5, bevelEnabled: true, bevelSize: .35, bevelThickness: .1, bevelSegments: 2 }), [new T.MeshLambertMaterial({ map: tx }), toon({ color: '#ff8f5a' })]);
    rim.rotation.x = -Math.PI / 2; rim.position.set(0, y - .55, -3); rim.receiveShadow = true; scene.add(rim);
    W.plaza = { x: 0, p: 3, y: y + .05 };
    const flag = checker('#ff6f91', '#ffffff', 4);
    for (const [x, p] of [[-10, -4], [10, -4], [-12, 30], [12, 30]]) {
      const y0 = ground(x, -p); add(new Build().add('Y', '#fff7e0', [0, 2, 0], [.09, 4, .09]).add(starGeo, '#ffd23f', [0, 4.25, 0], .35), x, y0, p);
      const f = new T.Mesh(new T.PlaneGeometry(1.7, 1.1, 6, 1), new T.MeshBasicMaterial({ map: flag, side: T.DoubleSide })); f.geometry.translate(.9, 0, 0); f.position.set(x, y0 + 3.3, -p); scene.add(f); W.bob.push({ o: f, kind: 'flag' });
    }
    const star = new Build().add(starGeo, '#ff8a6b', [0, .06, 0], .3, [-Math.PI / 2, 0, 0]).geo(), shell = new Build().add('S', '#ffc9dc', [0, .06, 0], [.24, .12, .2]).add('S', '#fff', [0, .1, .05], [.14, .08, .13]).geo();
    const bs = n => { const o = []; while (o.length < n) { const p = R(-22, 44), x = R(-52, 52); if (Math.hypot(x, p - 3) > 11) o.push({ x, p, s: R(.8, 1.6) }); } return o; };
    scatter(star, toonV, bs(34)); scatter(shell, toonV, bs(40));
    for (const [x, p, c] of [[-24, -10, '#ff6f91'], [24, -8, '#35a8f5'], [38, -6, '#ffb52e'], [-38, -8, '#7fd650']]) {
      const b = new Build().add('Y', '#ffffff', [0, 1.4, 0], [.07, 2.8, .07]); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; b.add(new T.ConeGeometry(1, 1, 3, 1, false, 0, Math.PI / 4), i % 2 ? '#ffffff' : c, [0, 2.75, 0], [2, .8, 2], [0, a, 0]); }
      const g = add(b, x, ground(x, -p), p, 0, 1, false); g.rotation.z = .12; solid(x, p, .3);
      const t = new T.Mesh(new T.BoxGeometry(1.5, .06, 2.8), new T.MeshLambertMaterial({ map: checker(c, '#ffffff', 4) })); t.position.set(x + 2, ground(x + 2, -p) + .05, -p); scene.add(t);
    }
  }

  // ---------- signs between places ----------
  const gate = (p, title, sub, c) => {
    const x = pathX(p), y = ground(x, -p), b = new Build();
    b.two('Y', c, [4.3, 2.4, 0], [.38, 5, .38]).two('S', '#ffffff', [4.3, 5, 0], .55).add('B', c, [0, 4.7, 0], [9, 1.7, .3]);
    b.two(starGeo, '#ffd23f', [4.3, 5.75, 0], .45);
    add(b, x, y, p); solid(x - 4.3, p, .5); solid(x + 4.3, p, .5);
    const tx = textTexture([[title, 92, 78], [sub, 54, 160]], 1024, 208, '#fff7e0');
    for (const s of [1, -1]) { const m = new T.Mesh(new T.PlaneGeometry(8, 1.45), new T.MeshBasicMaterial({ map: s > 0 ? tx : textTexture([['Creatures of Mysteria', 74, 104]], 1024, 208, '#fff7e0') })); m.position.set(x, y + 4.7, -p + .17 * s); if (s < 0) m.rotation.y = Math.PI; scene.add(m); }
  };
  gate(50, 'Flower Meadow', 'Levels 1 to 4', '#ffb52e');
  gate(190, 'Mushroom Forest', 'Levels 5 to 10', '#a279ea');
  gate(350, 'Windview Vale', 'Safe place', '#3fc9b5');
  gate(443, 'Light Islands', 'Levels 11 to 15', '#ff8fd0');

  // ---------- Windview Vale ----------
  const windmill = (x, p, s, ry) => {
    const y = ground(x, -p), b = new Build().add(new T.CylinderGeometry(.75, 1.25, 1, 12), '#fff3dc', [0, 2.3, 0], [1.2, 4.6, 1.2]).add('K', '#ff7f6b', [0, 5.4, 0], [1.35, 1.8, 1.35]).add('B', '#9a6a3f', [0, .8, 1.35], [.9, 1.6, .3]).add('S', '#8fd8f5', [0, 2.8, 1.15], [.35, .35, .15]);
    add(b, x, y, p, ry, s); solid(x, p, 1.6 * s);
    const r = new Build().add('S', '#ffd23f', [0, 0, 0], .28); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; r.add('B', '#9a6a3f', [Math.cos(a) * 1.3, Math.sin(a) * 1.3, 0], [2.6, .12, .1], [0, 0, a]).add('B', ['#ffffff', '#bff0e6'][i % 2], [Math.cos(a) * 1.65 - Math.sin(a) * .3, Math.sin(a) * 1.65 + Math.cos(a) * .3, 0], [1.8, .55, .05], [0, 0, a]); }
    const g = add(r, x + Math.sin(ry) * 1.35 * s, y + 4.3 * s, p - Math.cos(ry) * 1.35 * s, ry, s); g.rotation.order = 'YXZ'; W.spin.push({ o: g, v: .8 / s });
  };
  windmill(-38, 372, 1.5, .7); windmill(40, 392, 1.7, -.8); windmill(-42, 436, 1.3, .9); windmill(34, 436, 1.2, -.6);
  const hut = (x, p, ry, wall, roof, extra) => { const b = new Build().add('B', wall, [0, 1.4, 0], [4.4, 2.8, 3.4]).add(new T.ConeGeometry(1, 1, 4), roof, [0, 3.7, 0], [3.9, 2.1, 3.3], [0, Math.PI / 4, 0]).add('B', '#8a5a30', [0, .95, 1.72], [1.1, 1.9, .12]).two('B', '#aee6ff', [1.45, 1.6, 1.72], [.8, .8, .1]); extra?.(b); add(b, x, ground(x, -p), p, ry); solid(x, p, 2.6); };
  const stall = (x, p, ry, c, eggs) => {
    const b = new Build().add('B', '#b98352', [0, .5, 0], [3.4, 1, 1.1]).two('Y', '#8a5a30', [1.6, 1.5, -.4], [.08, 3, .08]);
    for (let i = 0; i < 7; i++) b.add('B', i % 2 ? '#ffffff' : c, [-1.65 + i * .55, 2.95, 0], [.55, .12, 1.9], [.22, 0, 0]);
    eggs.forEach((e, i) => b.add('S', e, [-1.1 + i * .72, 1.28, 0], [.25, .33, .25]).add('s', '#ffffff', [-1.1 + i * .72, 1.35, .22], [.08, .08, .05]));
    add(b, x, ground(x, -p), p, ry); solid(x, p, 1.5);
  };
  W.stall = stall;
  stall(-11.5, 14, .5, '#ff6f91', ['#ffd7a8', '#bfe9ff', '#d3f5b0', '#fff0a8']);
  stall(-15.5, 384, .6, '#6d5fe6', ['#ff8f5a', '#4fb4ff', '#c79bff', '#ffd23f']);
  hut(-23, 379, .6, '#fff0d8', '#6d5fe6');
  hut(22, 376, -.6, '#ffffff', '#ff8fb0', b => b.add('B', '#ff6f91', [0, 3.0, 1.75], [.9, .28, .1]).add('B', '#ff6f91', [0, 3.0, 1.75], [.28, .9, .1]));
  hut(25, 410, -.9, '#8f93ab', '#4d4668', b => b.add('Y', '#6a6488', [1.4, 4, -.6], [.42, 2.6, .42]).add('B', '#ff9d3c', [0, .8, 1.74], [1.3, 1.3, .12]));
  W.chimney = new T.Vector3(25, ground(25, -410) + 5.6, -410);
  { const b = new Build().add('B', '#5c6680', [0, .5, 0], [.5, 1, .5]).add('B', '#7f8aa8', [0, 1.05, 0], [1.3, .35, .6]).add('K', '#7f8aa8', [.85, 1.08, 0], [.17, .5, .28], [0, 0, -1.57]); add(b, 17.5, ground(17.5, -414), 414, .3); solid(17.5, 414, .7); }
  // fountain where the healer stands
  { const x = 0, p = 388, b = new Build().add('Y', '#e6e2f2', [0, .35, 0], [3, .7, 3]).add('Y', '#7fd8ff', [0, .66, 0], [2.65, .12, 2.65]).add('Y', '#e6e2f2', [0, 1.1, 0], [.45, 1.6, .45]).add('S', '#e6e2f2', [0, 1.9, 0], [1.2, .3, 1.2]).add('S', '#7fd8ff', [0, 2.02, 0], [1.02, .22, 1.02]).add(starGeo, '#ffd23f', [0, 2.75, 0], .5); add(b, x, ground(x, -p), p); solid(x, p, 3.1); W.fountain = new T.Vector3(x, ground(x, -p) + 2.4, -p); }
  // arena gate
  { const x = -27, p = 417, b = new Build(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; b.add('Y', i % 2 ? '#ffdca8' : '#f6c98c', [Math.cos(a) * 6, 2, Math.sin(a) * 6], [1.05, 4, 1.05]).add('K', i % 2 ? '#ff6f6f' : '#6d5fe6', [Math.cos(a) * 6, 4.6, Math.sin(a) * 6], [1.2, 1.2, 1.2]); } b.add('Y', '#ffdca8', [0, .8, 0], [5.8, 1.6, 5.8]).add('B', '#4a3370', [5.2, 1.5, -.8], [2.2, 3, 2], [0, .15, 0]).add(starGeo, '#ffd23f', [6.9, 4.9, -1.1], .8, [0, 1.45, 0]); add(b, x, ground(x, -p), p, 0); solid(x, p, 7.2); }

  // ---------- Light Islands ----------
  ISLES.forEach((i, n) => {
    const boss = n === 4;
    const top = new Build().add(new T.CylinderGeometry(1, .96, 1, 40), boss ? '#e6d3fb' : '#c8f0c2', [0, -.6, 0], [i.r, 1.2, i.r]).add(new T.ConeGeometry(1, 1, 14, 3), '#cbb3e6', [0, -i.r * .45 - 1.1, 0], [i.r * .93, i.r * .9, i.r * .93], [Math.PI, 0, 0]);
    const g = add(top, i.x, i.y, i.p, 0, 1, false); g.children[0].castShadow = false;
    const b = new Build();
    for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + n; b.add('S', '#ffffff', [Math.cos(a) * i.r * .95, -2.4 - (k % 3), Math.sin(a) * i.r * .95], [R(3, 5), R(1.2, 2), R(3, 5)]); }
    add(b, i.x, i.y, i.p, 0, 1, false).children[0].castShadow = false;
    const cr = [], lamps = [];
    const cols = ['#ff9fd0', '#8fd8ff', '#ffe27a', '#c79bff', '#9bf0c0'];
    const next = ISLES[n + 1], prev = ISLES[n - 1] || { x: 0, p: 446 };
    const near = (a, t) => t && Math.abs(Math.atan2(Math.sin(a - Math.atan2(t.p - i.p, t.x - i.x)), Math.cos(a - Math.atan2(t.p - i.p, t.x - i.x)))) < .32;
    for (let k = 0; k < (boss ? 26 : 13); k++) { const a = k / (boss ? 26 : 13) * 6.283, r = i.r - 2; if (near(a, next) || near(a, prev)) continue; const x = i.x + Math.cos(a) * r, p = i.p + Math.sin(a) * r; cr.push({ x, p, y: i.y, s: R(.8, 1.7), c: cols[k % 5] }); solid(x, p, .7); }
    const cg = new Build().add('I', '#ffffff', [0, .9, 0], [.42, 1.2, .42], [.1, 0, .08]).add('I', '#f2ecff', [.5, .45, .1], [.28, .7, .28], [0, 0, -.35]).add('I', '#f2ecff', [-.42, .4, -.1], [.25, .6, .25], [0, 0, .4]).geo();
    scatter(cg, crystalMat, cr, { cast: 1 });
    for (let k = 0; k < 70; k++) { const a = R(0, 6.28), r = Math.sqrt(rnd()) * (i.r - 2.5); lamps.push({ x: i.x + Math.cos(a) * r, p: i.p + Math.sin(a) * r, y: i.y, s: R(.8, 1.5), c: cols[Math.floor(rnd() * 5)] }); }
    scatter(flower, swayV, lamps);
  });
  // rainbow bridges
  const bow = ['#ff7a8f', '#ffb75a', '#ffec6b', '#86e58a', '#7cc8ff', '#c79bff'];
  for (const b of BRIDGES) {
    const n = 16, pos = [], cs = [], idx = [], c = new T.Color();
    bow.forEach((h, k) => {
      c.set(h);
      for (let i = 0; i <= n; i++) { const t = i / n, y = b.y0 + (b.y1 - b.y0) * t + Math.sin(t * Math.PI) * 2.2 + .02; for (const e of [0, 1]) { const l = -b.w + (k + e) * b.w / 3; pos.push(b.ax + b.ux * b.len * t + b.up * l, y, -(b.ap + b.up * b.len * t - b.ux * l)); cs.push(c.r, c.g, c.b); } }
      const o = k * (n + 1) * 2; for (let i = 0; i < n; i++) { const q = o + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); g.setIndex(idx);
    scene.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })));
  }
  // boss star
  { const i = BOSS_ISLE, m = new T.Mesh(starGeo, toon({ color: '#ffd23f' })); m.scale.set(9, 9, .3); m.rotation.x = -Math.PI / 2; m.position.set(i.x, i.y - .03, -i.p); m.receiveShadow = true; scene.add(m);
    ['#9bf0c0', '#ffe27a', '#8fd8ff'].forEach((c, k) => { const r = new T.Mesh(new T.RingGeometry(14 + k * 5, 15.2 + k * 5, 64), toon({ color: c })); r.rotation.x = -Math.PI / 2; r.position.set(i.x, i.y + .03, -i.p); r.receiveShadow = true; scene.add(r); }); }

  // ---------- arena ----------
  {
    const A = ARENA, tx = checker('#ffe0ae', '#ffd091', 2); tx.repeat.set(5, 5);
    const f = new T.Mesh(new T.CylinderGeometry(A.r + 2, A.r, 3, 48), [toon({ color: '#c98f5a' }), new T.MeshLambertMaterial({ map: tx }), toon({ color: '#c98f5a' })]); f.position.set(A.x, A.y - 1.5, -A.p); f.receiveShadow = true; scene.add(f);
    const b = new Build(), cols = ['#ff8a4c', '#8fd6ff', '#79cf4c', '#c7b5ff', '#ffe07a', '#ff9dc0'];
    for (let k = 0; k < 40; k++) { const a = k / 40 * 6.283; b.add('B', k % 2 ? '#ff6f6f' : '#ffffff', [Math.cos(a) * (A.r + .6), .6, Math.sin(a) * (A.r + .6)], [3.4, 1.2, .5], [0, -a + Math.PI / 2, 0]); }
    const W2 = add(b, A.x, A.y, A.p, 0, 1, false);
    W2.children[0].castShadow = false;
    const fan = new Build().add('S', '#ffffff', [0, .55, 0], [.55, .6, .5]).two('S', '#ffffff', [.32, 1.12, 0], .17).two('S', '#231b3d', [.2, .7, .44], [.08, .12, .06]).geo();
    const o = []; for (let row = 0; row < 3; row++) for (let k = 0; k < 44; k++) { const a = k / 44 * 6.283 + row * .07; o.push({ x: A.x + Math.cos(a) * (A.r + 4 + row * 2.2), p: A.p + Math.sin(a) * (A.r + 4 + row * 2.2), y: A.y + .6 + row * 1.5, ry: a + Math.PI * 1.5 + Math.PI, c: cols[Math.floor(rnd() * 6)] }); }
    o.forEach(s => { s.ry = Math.atan2(A.x - s.x, -(A.p - s.p)); });
    const m = new T.InstancedMesh(fan, toonV, o.length); m.frustumCulled = false; scene.add(m); W.fans = { m, o };
    for (let row = 0; row < 3; row++) { const r = new T.Mesh(new T.CylinderGeometry(A.r + 5.2 + row * 2.2, A.r + 5.2 + row * 2.2, 1.5, 48, 1, false), toon({ color: ['#a86fd0', '#8f5cc0', '#7a4bb0'][row] })); r.position.set(A.x, A.y - .15 - 1.5 * (2 - row) - .0 + (row - 0) * 0, -A.p); r.visible = false; scene.add(r); }
    const ring = new T.Mesh(new T.RingGeometry(A.r + 1.2, A.r + 11, 48), toon({ color: '#8f5cc0', side: T.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(A.x, A.y + .3, -A.p); scene.add(ring);
    for (let row = 1; row < 3; row++) { const s = new T.Mesh(new T.CylinderGeometry(A.r + 2.9 + row * 2.2, A.r + 2.9 + row * 2.2, 1.6, 48, 1, true), toon({ color: '#a86fd0', side: T.BackSide })); s.position.set(A.x, A.y + row * 1.5 - .2, -A.p); scene.add(s); const t = new T.Mesh(new T.RingGeometry(A.r + 2.9 + row * 2.2, A.r + 5.1 + row * 2.2, 48), toon({ color: '#c79be8' })); t.rotation.x = -Math.PI / 2; t.position.set(A.x, A.y + row * 1.5 + .55, -A.p); scene.add(t); }
  }

  // ---------- sky ----------
  const sky = new T.Mesh(new T.SphereGeometry(420, 24, 14), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new T.Color('#3aa7f0') }, b: { value: new T.Color('#c9f3ff') } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec3 d; uniform vec3 a; uniform vec3 b; void main(){ float h = smoothstep(-.02,.55,d.y); gl_FragColor = vec4(mix(b,a,h),1.);\n#include <colorspace_fragment>\n}',
  }));
  sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky); W.sky = sky;
  const cb = new Build().add('S', '#ffffff', [0, 0, 0], [6, 2.4, 3.4]).add('S', '#ffffff', [4.5, -.4, .5], [4, 1.7, 2.6]).add('S', '#ffffff', [-4.8, -.5, 0], [4.2, 1.8, 2.8]).add('S', '#ffffff', [1.2, 1.7, 0], [3.6, 2.2, 2.6]).geo();
  const clouds = new T.InstancedMesh(cb, new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .92, fog: false }), 26);
  const co = []; for (let i = 0; i < 26; i++) { const a = R(0, 6.283); co.push({ a, r: R(170, 330), y: R(45, 130), s: R(1.2, 2.9), v: R(.002, .006) }); }
  clouds.frustumCulled = false; scene.add(clouds);
  const sun = new T.Mesh(new T.CircleGeometry(20, 32), new T.MeshBasicMaterial({ color: '#fff6c8', fog: false, depthWrite: false })); scene.add(sun);

  let fanT = 0;
  W.update = (dt, cam, zone) => {
    sway.value += dt;
    W.sea.offset.x += dt * .012; W.sea.offset.y += dt * .006;
    W.spin.forEach(s => s.o.rotateZ(dt * s.v));
    W.bob.forEach((b, i) => { b.o.rotation.y = Math.sin(sway.value * 2 + i) * .35; });
    sky.position.copy(cam.position);
    sun.position.set(cam.position.x + 170, cam.position.y + 150, cam.position.z - 260); sun.lookAt(cam.position);
    co.forEach((c, i) => { c.a += dt * c.v; obj.position.set(cam.position.x + Math.cos(c.a) * c.r, c.y + cam.position.y * .5, cam.position.z + Math.sin(c.a) * c.r); obj.rotation.set(0, -c.a + Math.PI / 2, 0); obj.scale.setScalar(c.s); obj.updateMatrix(); clouds.setMatrixAt(i, obj.matrix); });
    clouds.instanceMatrix.needsUpdate = true;
    W.fans.m.visible = zone === 'arena';
    if (zone === 'arena' || !fanT) {
      fanT += dt;
      W.fans.o.forEach((s, i) => { obj.position.set(s.x, s.y + Math.abs(Math.sin(fanT * 5 + i * 1.3)) * .35, -s.p); obj.rotation.set(0, s.ry, 0); obj.scale.setScalar(1); obj.updateMatrix(); W.fans.m.setMatrixAt(i, obj.matrix); if (fanT < .1) W.fans.m.setColorAt(i, color.set(s.c)); });
      W.fans.m.instanceMatrix.needsUpdate = true;
    }
  };
  return W;
}
const crystalMat = toon({ vertexColors: true, emissive: '#5a4a80' });
