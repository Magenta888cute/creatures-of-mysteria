// Builds every animal, monster and sword out of simple rounded shapes.
import * as T from '../vendor/three.min.js';
import { EL } from './data.js';

export const INK = '#2b2350';

// ---------- toon materials ----------
const ramp = new T.DataTexture(new Uint8Array([150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]), 3, 1, T.RGBAFormat);
ramp.minFilter = ramp.magFilter = T.NearestFilter;
ramp.needsUpdate = true;
export const toon = (o = {}) => new T.MeshToonMaterial({ gradientMap: ramp, ...o });
export const toonV = toon({ vertexColors: true });

export const outlineMat = new T.MeshBasicMaterial({ color: INK, side: T.BackSide });
outlineMat.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.026;');
};

// ---------- merge simple shapes into one mesh ----------
const base = {
  S: new T.SphereGeometry(1, 20, 14),
  s: new T.SphereGeometry(1, 9, 7),
  M: new T.SphereGeometry(1, 11, 8),
  K: new T.ConeGeometry(1, 1, 12),
  Y: new T.CylinderGeometry(1, 1, 1, 14),
  B: new T.BoxGeometry(1, 1, 1),
  T: new T.TorusGeometry(1, .28, 8, 18),
  C: new T.CapsuleGeometry(1, 1, 5, 12),
  I: new T.IcosahedronGeometry(1, 0),
  D: new T.DodecahedronGeometry(1, 0),
};
const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), sc = new T.Vector3(), nm = new T.Matrix3(), col = new T.Color();

export class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  // shape, colour, position, scale, rotation
  add(shape, color, pos, scale, rot) {
    const g = typeof shape === 'string' ? base[shape] : shape;
    const s = typeof scale === 'number' ? [scale, scale, scale] : scale || [1, 1, 1];
    e.set(...(rot || [0, 0, 0]));
    m4.compose(v.set(...(pos || [0, 0, 0])), q.setFromEuler(e), sc.set(...s));
    nm.getNormalMatrix(m4);
    col.set(color);
    const off = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal;
    for (let k = 0; k < P.count; k++) {
      v.fromBufferAttribute(P, k).applyMatrix4(m4); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(col.r, col.g, col.b);
    }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(off + g.index.getX(k));
    else for (let k = 0; k < P.count; k++) this.i.push(off + k);
    return this;
  }
  // same thing on both sides
  two(shape, color, pos, scale, rot = [0, 0, 0]) {
    this.add(shape, color, pos, scale, rot);
    return this.add(shape, color, [-pos[0], pos[1], pos[2]], scale, [rot[0], -rot[1], -rot[2]]);
  }
  geo() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
}

const starGeo = (() => {
  const s = new T.Shape();
  for (let k = 0; k < 10; k++) {
    const a = k / 10 * Math.PI * 2 + Math.PI / 2, r = k % 2 ? .48 : 1;
    s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new T.ExtrudeGeometry(s, { depth: .3, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 1 });
  g.translate(0, 0, -.15);
  return g;
})();
export { starGeo };

// ---------- shared face ----------
function face(b, L, y, z, r, o = {}) {
  const eye = L.bigeyes ? .2 : .135, ex = o.ex || .43, ink = '#231b3d';
  const ey = y + r * (o.ey ?? .06);
  const fz = zAt => z + r * zAt;
  if (L.eyepatch) b.two('S', L.c3, [r * ex, ey, fz(.8)], [r * .27, r * .32, r * .16], [0, .4, .4]);
  if (L.mask) b.two('S', L.c2, [r * .45, ey + r * .1, fz(.72)], [r * .33, r * .34, r * .22]);
  if (L.bigeyes) b.two('S', '#ffffff', [r * ex, ey, fz(.78)], [r * .36, r * .36, r * .2]);
  const ez = L.bigeyes ? .92 : .86;
  b.two('S', ink, [r * ex, ey, fz(ez)], [r * eye, r * eye * 1.35, r * .1]);
  b.two('s', '#ffffff', [r * ex + r * .045, ey + r * .08, fz(ez + .085)], r * .055);
  if (L.angry) b.two('B', ink, [r * ex, ey + r * .3, fz(.9)], [r * .36, r * .08, r * .1], [0, 0, .42]);
  else b.two('S', '#ff9db0', [r * .66, y - r * .2, fz(.69)], [r * .13, r * .08, r * .06], [0, .6, 0]);
}

function flair(b, el, pos, s) {
  const E = EL[el]; if (!E) return;
  if (el === 'fire') b.add('S', E.color, pos, [s, s * 1.1, s]).add('K', E.color, [pos[0], pos[1] + s * 1.3, pos[2]], [s * .8, s * 1.7, s * .8]).add('S', E.light, [pos[0], pos[1], pos[2] + s * .3], [s * .65, s * .7, s * .8]);
  else if (el === 'water') b.add('S', E.color, pos, s).add('K', E.color, [pos[0], pos[1] + s * 1.05, pos[2]], [s * .8, s * 1.3, s * .8]);
  else if (el === 'leaf') b.two('S', E.color, [s * .8, pos[1] + s * .5, pos[2]], [s, s * .25, s * .55], [0, 0, .5]).add('Y', E.dark, [0, pos[1], pos[2]], [s * .12, s, s * .12]);
  else if (el === 'wind') b.add('T', E.color, pos, [s * .75, s * .75, s * .75], [0, .5, 0]).add('s', E.light, [pos[0], pos[1] + s * .9, pos[2]], s * .35);
  else b.add(starGeo, E.color, pos, s);
}

// ---------- creatures ----------
// Every part: { name, geo, at:[pivot] }. Cached so friends of the same kind share.
const cache = new Map();

function quad(L, el) {
  const parts = [], b = new Build(), h = new Build();
  const low = L.low ? -.13 : 0, tall = L.tall ? .16 : 0, w = L.wide ? 1.2 : 1, len = L.long ? 1.25 : 1;
  const by = .58 + low + tall;
  // body
  b.add('S', L.c1, [0, by, 0], [.4 * w, .37, .52 * len]);
  b.add('S', L.c2, [0, by - .07, .07], [.33 * w, .33, .47 * len]);
  if (L.stripes) for (const z of [-.28, -.05, .18]) b.add('T', L.c3, [0, by + .02, z], [.385 * w * (1 - Math.abs(z) * .28), .35 * (1 - Math.abs(z) * .28), .12], [0, 0, 0]);
  if (L.spots) for (const [x, z] of [[.2, -.2], [-.18, -.02], [.1, .1], [-.2, -.3], [0, -.32], [.24, .02]]) b.add('s', L.form === 'quad' && L.c3 === '#4fbf4a' ? '#fff3da' : L.c3, [x * w, by + .27, z], [.07, .06, .07]);
  if (L.shell) {
    b.add('S', L.c3, [0, by + .14, -.05], [.52, .42, .58]).add('T', '#ffe9b0', [0, by + .02, -.05], [.44, .5, .3], [Math.PI / 2, 0, 0]);
    for (const [x, z] of [[0, -.05], [.27, .12], [-.27, .12], [.25, -.28], [-.25, -.28]]) b.add('S', '#64b4ea', [x, by + (x ? .42 : .5), z], [.14, .07, .14]);
  }
  if (L.spikes) for (let i = 0; i < 26; i++) {
    const a = (i % 7) / 6 * Math.PI - Math.PI / 2, z = -.42 + Math.floor(i / 7) * .2;
    b.add('K', i % 2 ? L.c3 : '#6fce6a', [Math.sin(a) * .4, by + .05 + Math.cos(a) * .36, z], [.13, .52, .13], [-.5, 0, -a]);
  }
  if (L.plates) for (let i = 0; i < 4; i++) b.add('K', L.c3, [0, by + .4 - i * .02, .2 - i * .2], [.07, .2, .12], [-.3, 0, 0]);
  if (L.mane && !L.mane2) for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    h.add('S', i % 2 ? L.c3 : (L.mane === 2 ? '#ffce3a' : L.c3), [Math.cos(a) * .42, .02 + Math.sin(a) * .42, -.1], [.2, .2, .17]);
  }
  // head
  const hy = by + .47 + tall * .9 + (L.neck ? .55 : 0), hz = .4 * len + (L.neck ? .15 : 0), r = .43;
  if (L.neck) b.add('C', L.c1, [0, by + .42, .42], [.17, .42, .17], [.25, 0, 0]).add('C', L.c2, [0, by + .4, .48], [.12, .4, .14], [.25, 0, 0]);
  else if (L.tall) b.add('C', L.c1, [0, by + .28, .36], [.17, .2, .17], [.35, 0, 0]);
  h.add('S', L.c1, [0, 0, 0], [r * (L.cheeks ? 1.12 : 1.04), r * .95, r * .96]);
  // muzzle
  const dark = '#3a2440';
  if (L.ears !== 'eyes') {
    h.add('S', L.c2, [0, -.13, .3], [.2, .145, .17]);
    if (L.cheeks) h.two('S', L.c2, [.2, -.14, .24], [.17, .16, .15]);
    h.add('S', L.nose || (L.angry ? '#2a1c38' : dark), [0, -.055, .465], L.nose ? [.08, .11, .05] : [.055, .04, .035]);
    h.add('s', dark, [0, -.18, .462], [.05, .016, .02]);
  } else h.add('S', L.c2, [0, -.17, .16], [.34, .2, .27]).add('T', dark, [0, -.1, .3], [.13, .07, .06], [-.2, 0, 0]);
  if (L.ears !== 'eyes') face(h, L, 0, 0, r);
  // ears
  const ink2 = L.earDark ? L.c3 : L.c1, pink = '#ffb9c6';
  switch (L.ears) {
    case 'cat': h.two('K', ink2, [.26, .4, -.02], [.15, .3, .1], [0, 0, -.35]).two('K', pink, [.26, .38, .05], [.09, .2, .05], [0, 0, -.35]); break;
    case 'fox': h.two('K', ink2, [.26, .45, -.04], [.16, .42, .1], [0, 0, -.28]).two('K', L.c2, [.26, .42, .035], [.1, .28, .05], [0, 0, -.28]); break;
    case 'bunny': h.two('S', ink2, [.17, .62, -.05], [.11, .36, .08], [0, 0, -.18]).two('S', pink, [.17, .62, .015], [.065, .28, .04], [0, 0, -.18]); break;
    case 'round': h.two('S', ink2, [.31, .32, -.05], [.14, .14, .08]).two('S', L.earDark ? L.c3 : pink, [.31, .32, .01], [.085, .085, .05]); break;
    case 'koala': h.two('S', ink2, [.43, .2, -.04], [.2, .2, .1]).two('S', '#ffffff', [.43, .2, .03], [.13, .13, .06]); break;
    case 'long': h.two('S', ink2, [.4, .27, -.05], [.2, .085, .07], [0, 0, .5]).two('S', pink, [.41, .275, .0], [.13, .05, .04], [0, 0, .5]); break;
    case 'tiny': h.two('S', ink2, [.3, .31, -.04], [.085, .085, .06]); break;
    case 'eyes': h.two('S', L.c1, [.22, .33, .1], [.17, .17, .16]).two('S', '#ffffff', [.23, .35, .2], [.12, .12, .08]).two('S', '#231b3d', [.225, .35, .265], [.065, .085, .03]).two('s', '#ffffff', [.24, .38, .29], .025).two('S', '#ff9db0', [.32, -.02, .28], [.07, .04, .04]);
  }
  if (L.gills) for (const s of [1, -1]) for (let i = 0; i < 3; i++) h.add('C', L.c3, [s * (.5 + (i === 1 ? .04 : 0)), .2 - i * .15, -.08], [.05, .16, .05], [0, 0, -s * (1.0 + i * .45)]).add('s', '#ffd0e2', [s * (.66 + (i === 1 ? .05 : 0)), .33 - i * .2, -.08], .055);
  if (L.horn === 'antler') h.two('C', '#8a5a30', [.18, .52, -.08], [.035, .22, .035], [0, 0, -.35]).two('C', '#8a5a30', [.31, .62, -.08], [.03, .1, .03], [0, 0, -1]).two('S', '#ff9ec7', [.26, .74, -.08], .06).two('S', EL.leaf.color, [.4, .67, -.08], [.09, .04, .06]);
  if (L.horn === 'uni') h.add('K', '#ffd86b', [0, .56, .16], [.08, .46, .08], [.3, 0, 0]);
  if (L.horn === 'drag') h.two('K', L.c3, [.2, .46, -.1], [.07, .28, .07], [-.35, 0, -.25]);
  if (L.horsemane) {
    const cs = L.horsemane === 2 ? ['#ff8fb0', '#ffc36b', '#fff08a', '#9be89a', '#8fd0ff', '#c9a5ff'] : [L.c3, '#c3f1ff', L.c3, '#c3f1ff', L.c3, '#c3f1ff'];
    cs.forEach((c, i) => h.add('S', c, [i % 2 ? .09 : -.09, .44 - i * .16, -.2 - Math.sin(i / 5 * Math.PI) * .22], [.2, .17, .19]));
    h.add('S', cs[0], [.1, .4, .2], [.17, .1, .15]);
  }
  if (L.crown) {
    h.add('Y', '#ffc62e', [0, .42, -.02], [.25, .13, .25]);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; h.add('K', '#ffe27a', [Math.cos(a) * .22, .56, Math.sin(a) * .22 - .02], [.07, .2, .07]).add('s', ['#ff6fb5', '#6fd8ff'][i % 2], [Math.cos(a) * .25, .42, Math.sin(a) * .25 - .02], .045); }
  }
  if (!L.angry && !L.mane && L.horn !== 'uni' && L.ears !== 'eyes' && !L.crown && (el === 'leaf' || el === 'water')) flair(h, el, [0, .46, 0], el === 'leaf' ? .13 : .075);
  // tail
  const t = new Build(); let tail = true;
  switch (L.tail) {
    case 'cat': t.add('C', L.c1, [0, .2, -.12], [.065, .32, .065], [-.4, 0, 0]).add('S', L.c3, [0, .42, -.21], .09); break;
    case 'fox': t.add('S', L.c1, [0, .16, -.26], [.17, .19, .34], [.55, 0, 0]).add('S', L.c2, [0, .34, -.48], [.12, .13, .16], [.55, 0, 0]); break;
    case 'puff': t.add('S', L.c2, [0, .02, -.08], .15); break;
    case 'nub': t.add('S', L.c3 === '#2f3346' ? L.c3 : L.c1, [0, 0, -.05], .1); break;
    case 'flat': t.add('S', L.c1, [0, -.05, -.28], [.13, .07, .34]); break;
    case 'fin': t.add('S', L.c1, [0, .02, -.2], [.07, .16, .32]).add('S', L.c3, [0, .1, -.3], [.03, .2, .28]); break;
    case 'stripes': for (let i = 0; i < 5; i++) t.add('S', i % 2 ? L.c2 : L.c1, [0, .04 + i * .07, -.08 - i * .11], [.13 + (i === 2 ? .02 : 0), .13, .1]); break;
    case 'lion': t.add('C', L.c1, [0, .12, -.18], [.05, .34, .05], [-.7, 0, 0]).add('S', L.c3, [0, .32, -.36], .13); break;
    case 'lizard': t.add('S', L.c1, [0, -.02, -.14], [.17, .15, .26]).add('S', L.c1, [0, .0, -.38], [.1, .09, .22]).add('K', L.c3, [0, .05, -.62], [.09, .2, .05], [-1.3, 0, 0]); break;
    case 'squirrel': t.add('S', L.c1, [0, .25, -.2], [.18, .32, .18]).add('S', L.c1, [0, .55, -.3], [.2, .2, .2]).add('S', L.c2, [0, .6, -.18], [.13, .13, .12]); break;
    case 'horse': { const cs = L.horsemane === 2 ? ['#ff8fb0', '#fff08a', '#8fd0ff', '#c9a5ff'] : [L.c3, '#c3f1ff', L.c3, '#c3f1ff']; cs.forEach((c, i) => t.add('S', c, [0, -.02 - i * .1, -.12 - i * .06], [.1, .14, .1])); break; }
    default: tail = false;
  }
  if (tail && !L.angry && (el === 'fire' || el === 'light' || el === 'wind') && ['cat', 'lizard', 'lion', 'stripes', 'fox'].includes(L.tail)) {
    const p = { cat: [0, .5, -.23], lizard: [0, .1, -.66], lion: [0, .42, -.38], stripes: [0, .42, -.54], fox: [0, .44, -.58] }[L.tail];
    flair(t, el, p, el === 'light' ? .13 : .1);
  }
  parts.push({ name: 'body', geo: b.geo(), at: [0, 0, 0] });
  parts.push({ name: 'head', geo: h.geo(), at: [0, hy, hz] });
  if (tail) parts.push({ name: 'tail', geo: t.geo(), at: [0, by + .08, -.45 * len] });
  // legs
  const lh = by - .17;
  const leg = new Build().add('C', L.socks ? L.c3 : L.c1, [0, -lh * .5, 0], [.105, Math.max(.05, lh - .2), .105]).add('S', L.socks ? L.c3 : L.c2, [0, -lh + .075, .035], [.12, .075, .145]).geo();
  for (const [n, x, z] of [['legFL', .22, .27], ['legFR', -.22, .27], ['legBL', .22, -.28], ['legBR', -.22, -.28]]) parts.push({ name: n, geo: leg, at: [x * w, lh, z * len] });
  if (L.wings) wings(parts, L, el, [.24, by + .22, .02], L.wings === 'feather' ? 1 : .95);
  return parts;
}

function wings(parts, L, el, at, k) {
  const w = new Build();
  if (L.wings === 'feather') {
    const c = L.beak ? L.c1 : L.c2;
    for (let i = 0; i < 4; i++) w.add('S', i === 0 ? c : (i % 2 ? L.c3 : c), [.2 + i * .14, .04 - i * .015, -.03 - i * .05], [.2 - i * .015, .05, .2 - i * .025], [0, .35 + i * .12, 0]);
  } else if (L.wings === 'flipper') w.add('S', L.c1, [.12, -.1, 0], [.08, .24, .13], [0, 0, .5]);
  else if (L.wings === 'drag') {
    const s = new T.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(.3, .5, .85, .42); s.quadraticCurveTo(.66, .2, .72, .0); s.quadraticCurveTo(.5, .08, .42, -.12); s.quadraticCurveTo(.25, .02, 0, -.08);
    const g = new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .025, bevelThickness: .02, bevelSegments: 2 });
    w.add(g, L.c3, [0, 0, 0], .95, [-.5, 0, 0]);
  } else {
    w.add('S', L.c1, [.42, .26, 0], [.42, .34, .04], [0, 0, .45]).add('S', L.c3, [.44, .28, .02], [.27, .21, .04], [0, 0, .45]).add('S', L.c2, [.56, .38, .04], [.09, .09, .04])
      .add('S', L.c1, [.32, -.2, 0], [.28, .24, .04], [0, 0, -.5]).add('S', L.c2, [.33, -.2, .02], [.17, .14, .04], [0, 0, -.5]);
  }
  const g = w.geo();
  parts.push({ name: 'wingL', geo: g, at, sx: k });
  parts.push({ name: 'wingR', geo: g, at: [-at[0], at[1], at[2]], sx: k, mirror: 1 });
}

function bird(L, el) {
  const parts = [], b = new Build(), h = new Build();
  const w = L.wide ? 1.16 : 1, up = L.stilts ? .42 : 0, by = .48 + up;
  b.add('S', L.c1, [0, by, -.02], [.38 * w, .4, .42]).add('S', L.c2, [0, by - .03, .1], [.3 * w, .33, .34]);
  // tail feathers
  const n = L.longtail ? 5 : 3;
  const t = new Build();
  for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * .33; t.add('S', i % 2 ? L.c3 : L.c1, [Math.sin(a) * .3, 0, -Math.cos(a) * (L.longtail ? .45 : .2)], [.075, .04, L.longtail ? .46 : .22], [0, -a + Math.PI, 0]); if (L.longtail) t.add('S', L.c2, [Math.sin(a) * .56, .02, -Math.cos(a) * .84], [.1, .05, .1]); }
  parts.push({ name: 'body', geo: b.geo(), at: [0, 0, 0] });
  parts.push({ name: 'tail', geo: t.geo(), at: [0, by + .1, -.34] });
  const neck = L.swan ? .42 : L.stilts ? .28 : 0;
  if (neck) { const nb = new Build().add('C', L.c1, [0, 0, 0], [.1, neck + .1, .1], [.12, 0, 0]); parts.push({ name: 'neck', geo: nb.geo(), at: [0, by + .42, .22] }); }
  const r = neck ? .31 : .39;
  h.add('S', L.c1, [0, 0, 0], [r * 1.04, r * .97, r]);
  if (!neck && !L.bigeyes) h.add('S', L.c2, [0, -.08, .13], [r * .74, r * .62, r * .74]);
  if (L.bigeyes) h.two('S', L.c2, [.16, .02, .14], [.21, .22, .22]);
  h.add('K', L.beak, [0, -.05, r + .06], [.1 * (L.id === 'duck' ? 2 : 1), .2, .09], [Math.PI / 2, 0, 0]);
  face(h, L, 0, 0, r, { ey: .12, ex: .5 });
  if (L.crest) for (let i = 0; i < 3; i++) h.add('S', i === 1 ? L.c3 : L.c1, [0, r + .06 - i * .05, .04 - i * .12], [.05, .16, .07], [-.4 - i * .4, 0, 0]);
  if (L.tufts) h.two('K', L.c3, [.25, .36, -.02], [.09, .26, .07], [0, 0, -.5]);
  if (!L.angry && !L.crest) flair(h, el, [0, r + (el === 'light' ? .2 : .1), -.02], el === 'light' ? .13 : .08);
  if (L.hat === 'none') { /* room for hats */ }
  parts.push({ name: 'head', geo: h.geo(), at: [0, by + .5 + neck * 1.25, .1 + (neck ? .16 : 0)] });
  const lh = L.stilts ? .5 : .16;
  const leg = new Build().add('Y', L.beak, [0, -lh / 2, 0], [.035, lh, .035]).add('S', L.beak, [0, -lh, .06], [.09, .035, .12]).geo();
  parts.push({ name: 'legBL', geo: leg, at: [.14, by - .3, 0] }, { name: 'legBR', geo: leg, at: [-.14, by - .3, 0] });
  wings(parts, L, el, [.32 * w, by + .1, -.02], L.wings === 'flipper' ? 1 : .8);
  return parts;
}

function flutter(L, el) {
  const parts = [], b = new Build(), h = new Build();
  b.add('C', L.c1, [0, .5, -.05], [.15, .25, .15], [.5, 0, 0]).add('T', L.c2, [0, .46, -.07], [.14, .14, .14], [.5 + Math.PI / 2, 0, 0]);
  h.add('S', L.angry ? L.c2 : L.c2, [0, 0, 0], [.35, .33, .33]);
  h.two('C', L.c1, [.12, .4, .02], [.022, .2, .022], [0, 0, -.35]).two('S', L.c3, [.18, .55, .02], .06);
  face(h, L, 0, 0, .34, { ey: .06, ex: .46 });
  h.add('s', '#3a2440', [0, -.09, .33], [.05, .02, .02]);
  parts.push({ name: 'body', geo: b.geo(), at: [0, 0, 0] }, { name: 'head', geo: h.geo(), at: [0, .84, .12] });
  wings(parts, L, el, [.1, .6, -.12], 1.05);
  return parts;
}

function fish(L, el) {
  const b = new Build(), t = new Build(), f = new Build();
  b.add('S', L.c1, [0, .55, 0], [.5, .46, .66]).add('S', L.c2, [0, .45, .08], [.42, .38, .6]).add('K', L.horn ? '#ffd86b' : L.c3, [0, .95, .62], [.07, .75, .07], [.75, 0, 0]);
  for (const [x, z] of [[.2, -.2], [-.15, -.05], [.05, -.35], [-.25, -.3]]) b.add('s', '#c5e1ff', [x, .97 - Math.abs(z) * .2, z], [.07, .04, .07]);
  face(b, L, .56, .15, .52, { ey: .12, ex: .5 });
  b.add('s', '#3a2440', [0, .46, .665], [.06, .02, .02]);
  t.add('S', L.c1, [0, 0, -.12], [.16, .14, .26]).two('S', L.c3, [.2, .02, -.42], [.24, .05, .15], [0, .5, 0]);
  f.add('S', L.c1, [.18, -.04, 0], [.24, .05, .14], [0, .3, -.3]);
  const g = f.geo();
  return [{ name: 'body', geo: b.geo(), at: [0, 0, 0] }, { name: 'tail', geo: t.geo(), at: [0, .56, -.55] },
    { name: 'wingL', geo: g, at: [.4, .42, .1], sx: 1 }, { name: 'wingR', geo: g, at: [-.4, .42, .1], sx: 1, mirror: 1 }];
}

function ant(L) {
  const b = new Build(), h = new Build(), parts = [];
  b.add('S', L.c1, [0, .5, -.5], [.4, .36, .48]).add('S', L.c2, [0, .55, -.52], [.3, .34, .3]).add('S', L.c1, [0, .44, .05], [.26, .24, .28]);
  h.add('S', L.c1, [0, 0, 0], [.38, .34, .34]).two('C', L.c3, [.16, .4, .1], [.028, .11, .028], [.4, 0, -.4]).two('s', L.c2, [.23, .56, .17], .06)
    .two('K', L.c3, [.13, -.2, .34], [.06, .24, .05], [1.8, 0, .5]);
  face(h, L, 0, 0, .37, { ey: .1 });
  parts.push({ name: 'body', geo: b.geo(), at: [0, 0, 0] }, { name: 'head', geo: h.geo(), at: [0, .62, .42] });
  const leg = new Build().add('C', L.c3, [.17, .04, 0], [.045, .13, .045], [0, 0, 1.15]).add('C', L.c3, [.36, -.16, 0], [.04, .14, .04], [0, 0, .25]).geo();
  [['legFL', .24], ['legBL', .02], ['legFL2', -.2]].forEach(([n, z]) => parts.push({ name: n, geo: leg, at: [.16, .4, z] }));
  [['legBR', .24], ['legFR', .02], ['legBR2', -.2]].forEach(([n, z]) => parts.push({ name: n, geo: leg, at: [-.16, .4, z], mirror: 1, sx: 1 }));
  return parts;
}

function plant(L) {
  const b = new Build(), h = new Build(), parts = [];
  b.add('C', L.c1, [0, .4, 0], [.1, .55, .1]).two('S', L.c1, [.26, .1, .1], [.3, .06, .16], [0, .4, .25]).two('S', '#7ed06a', [.2, .09, -.18], [.26, .06, .15], [0, -.6, .2]);
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; h.add('S', i % 2 ? L.c3 : '#ffa9cb', [Math.cos(a) * .44, Math.sin(a) * .44, -.05], [.22, .15, .08], [0, 0, a]); }
  h.add('S', L.c2, [0, 0, 0], [.36, .36, .24]);
  face(h, L, 0, -.1, .37, { ey: .12, ex: .42 });
  h.add('S', '#7a2440', [0, -.14, .2], [.14, .07, .06]).two('K', '#ffffff', [.06, -.11, .25], [.03, .06, .02], [Math.PI, 0, 0]);
  const arm = new Build().add('C', L.c1, [.14, 0, 0], [.045, .26, .045], [0, 0, 1.3]).add('S', '#7ed06a', [.36, .06, 0], [.15, .05, .11], [0, 0, .3]).geo();
  parts.push({ name: 'body', geo: b.geo(), at: [0, 0, 0] }, { name: 'head', geo: h.geo(), at: [0, .98, .06] },
    { name: 'wingL', geo: arm, at: [.07, .52, 0], sx: 1 }, { name: 'wingR', geo: arm, at: [-.07, .52, 0], sx: 1, mirror: 1 });
  return parts;
}

function shroom(L) {
  const b = new Build(), h = new Build();
  b.add('C', L.c1, [0, .42, 0], [.32, .22, .3]);
  face(b, L, .5, 0, .34, { ey: .1 });
  b.add('S', '#4a2440', [0, .37, .3], [.08, .05, .04]);
  h.add('S', L.c3, [0, 0, 0], [.68, .44, .68]).add('S', '#dfeaff', [0, -.12, 0], [.6, .3, .6]);
  for (const [x, y, z, r] of [[0, .4, .1, .15], [.38, .22, .3, .12], [-.4, .2, .28, .13], [.42, .2, -.25, .13], [-.35, .24, -.3, .12], [0, .16, .6, .1]]) h.add('S', L.c2, [x, y, z], [r, r * .6, r]);
  const leg = new Build().add('S', L.c1, [0, -.06, .03], [.14, .1, .18]).geo();
  const arm = new Build().add('C', L.c1, [.1, -.06, 0], [.07, .12, .07], [0, 0, .9]).geo();
  return [{ name: 'body', geo: b.geo(), at: [0, 0, 0] }, { name: 'head', geo: h.geo(), at: [0, 1.06, -.04] },
    { name: 'legBL', geo: leg, at: [.17, .14, 0] }, { name: 'legBR', geo: leg, at: [-.17, .14, 0] },
    { name: 'wingL', geo: arm, at: [.28, .5, .05], sx: 1 }, { name: 'wingR', geo: arm, at: [-.28, .5, .05], sx: 1, mirror: 1 }];
}

function golem(L) {
  const b = new Build(), h = new Build(), flat = 'D';
  b.add(flat, L.c1, [0, .75, 0], [.5, .44, .38]).add(flat, '#8d8a78', [0, .42, 0], [.34, .22, .28]).two('S', L.c2, [.32, 1.08, 0], [.26, .12, .24]).add(starGeo, L.c3, [0, .78, .38], .14);
  h.add(flat, L.c1, [0, 0, 0], [.33, .28, .3]).add('S', L.c2, [0, .22, 0], [.28, .12, .27]);
  h.two('S', L.c3, [.12, .02, .27], [.065, .05, .04]).two('B', '#5d5a4c', [.13, .1, .28], [.16, .05, .07], [0, 0, .3]);
  const arm = new Build().add(flat, '#8d8a78', [.12, -.12, 0], [.15, .22, .16]).add(flat, L.c1, [.18, -.48, .04], [.22, .24, .22]).geo();
  const leg = new Build().add(flat, '#8d8a78', [0, -.12, .02], [.18, .2, .2]).geo();
  return [{ name: 'body', geo: b.geo(), at: [0, 0, 0] }, { name: 'head', geo: h.geo(), at: [0, 1.28, .08] },
    { name: 'legBL', geo: leg, at: [.2, .3, 0] }, { name: 'legBR', geo: leg, at: [-.2, .3, 0] },
    { name: 'wingL', geo: arm, at: [.44, .92, 0], sx: 1 }, { name: 'wingR', geo: arm, at: [-.44, .92, 0], sx: 1, mirror: 1 }];
}

function cloudy(L) {
  const b = new Build();
  b.add('S', L.c1, [0, .5, 0], [.5, .42, .42]).two('S', L.c1, [.42, .42, 0], [.32, .3, .32]).add('S', L.c2, [.14, .82, -.02], [.32, .28, .3]).add('S', L.c2, [-.22, .74, 0], [.28, .26, .28]).two('S', L.c3, [.24, .22, 0], [.3, .16, .3]);
  face(b, L, .52, .02, .44, { ey: .08 });
  b.add('S', '#3a3560', [0, .36, .42], [.09, .06, .04]);
  const bolt = new Build();
  bolt.add('B', '#ffd84a', [.02, -.02, 0], [.07, .2, .05], [0, 0, -.4]).add('B', '#ffd84a', [.0, -.14, 0], [.14, .06, .05]).add('K', '#ffd84a', [-.03, -.26, 0], [.05, .2, .04], [Math.PI, 0, .3]);
  const g = bolt.geo();
  return [{ name: 'body', geo: b.geo(), at: [0, 0, 0] }, { name: 'legBL', geo: g, at: [.25, .1, 0] }, { name: 'legBR', geo: g, at: [-.25, .1, 0] }];
}

function egg(L) {
  const b = new Build();
  b.add('S', L.c1, [0, .62, 0], [.44, .56, .44]);
  const dots = [EL.fire.color, EL.water.color, EL.leaf.color, EL.wind.color, EL.light.color];
  dots.forEach((c, i) => { const a = i / 5 * Math.PI * 2 + .63; b.add('S', c, [Math.sin(a) * .36, .42 + (i % 2) * .5, Math.cos(a) * .36], [.11, .11, .11]); });
  face(b, L, .62, .02, .43, { ey: .1 });
  b.add('s', '#3a2440', [0, .55, .44], [.05, .02, .02]);
  const leg = new Build().add('S', '#ffb84a', [0, -.05, .04], [.1, .07, .15]).geo();
  return [{ name: 'body', geo: b.geo(), at: [0, 0, 0] }, { name: 'legBL', geo: leg, at: [.16, .12, 0] }, { name: 'legBR', geo: leg, at: [-.16, .12, 0] }];
}

const FORMS = { quad, bird, flutter, fish, ant, plant, shroom, golem, cloud: cloudy, egg };

export function makeModel(look, el, scale = 1, outline = true) {
  const key = JSON.stringify([look, el]);
  if (!cache.has(key)) cache.set(key, FORMS[look.form](look, el));
  const root = new T.Group(), inner = new T.Group(), mat = toonV.clone();
  root.add(inner);
  const parts = {};
  for (const p of cache.get(key)) {
    const m = new T.Mesh(p.geo, mat);
    const g = new T.Group();
    m.castShadow = true;
    g.add(m);
    if (outline) { const o = new T.Mesh(p.geo, outlineMat); o.userData.outline = 1; g.add(o); }
    g.position.set(...p.at);
    if (p.mirror) {
      // turn the right-hand part around instead of flipping it, so lighting stays right
      g.rotation.y = 0; m.scale.x = -1; m.material = mirrorMat(mat); if (g.children[1]) { g.children[1].scale.x = -1; g.children[1].material = outlineMirror; }
    }
    if (p.sx) g.scale.setScalar(p.sx);
    inner.add(g);
    parts[p.name] = g;
  }
  const s = scale * (look.size || 1);
  root.scale.setScalar(s);
  root.userData = { inner, parts, mat, look, t: Math.random() * 10, hover: look.hover || 0, scale: s, flash: 0, atk: 0, squash: 0 };
  return root;
}
// three.js already swaps the winding for negative scales, so mirrored parts can share materials
const mirrorMat = m => m;
const outlineMirror = outlineMat;

export function setOutline(model, on) {
  model.traverse(o => { if (o.userData.outline) o.visible = on; });
}

// Moves the legs, wings, head and tail. s = { speed, air, crouch, wind }
export function animate(model, dt, s) {
  const u = model.userData, P = u.parts;
  u.t += dt * (1 + Math.min(s.speed || 0, 9) * .12);
  const t = u.t, mv = Math.min((s.speed || 0) / 5, 1.4), sw = Math.sin(t * 9) * .75 * mv, form = u.look.form;
  const L = (n, a) => { if (P[n]) P[n].rotation.x = a; };
  if (s.air) { L('legFL', -.9); L('legFR', -.9); L('legBL', .8); L('legBR', .8); }
  else { L('legFL', sw); L('legFR', -sw); L('legBL', -sw); L('legBR', sw); L('legFL2', sw); L('legBR2', -sw); }
  u.squash += ((s.crouch ? .32 : 0) - u.squash) * Math.min(1, dt * 14);
  u.land = Math.max(0, (u.land || 0) - dt * 4);
  const breathe = Math.sin(t * 2.6) * .015, sq = u.squash + u.land * .22;
  u.inner.scale.set(1 + sq * .4 - breathe, 1 - sq + breathe, 1 + sq * .4 - breathe);
  u.inner.position.y = u.hover * (u.squash > .1 ? .35 : 1) + (u.hover ? Math.sin(t * 3) * .07 : Math.abs(Math.sin(t * 9)) * .07 * mv);
  const flap = u.hover || s.air ? Math.sin(t * (u.hover && form === 'flutter' ? 11 : 13)) * .65 + .15 : Math.sin(t * 2.6) * .08 - .1 + mv * Math.sin(t * 9) * .12;
  if (P.wingL) {
    if (form === 'flutter') { P.wingL.rotation.y = flap * .9 + .1; P.wingR.rotation.y = -flap * .9 - .1; }
    else if (form === 'golem' || form === 'shroom') { P.wingL.rotation.x = -sw * .8 - (s.wind || 0) * 2.4; P.wingR.rotation.x = sw * .8 - (s.wind || 0) * 2.4; }
    else {
      const fold = u.hover || s.air ? 0 : (u.look.wings === 'flipper' ? 0 : u.look.form === 'bird' ? -.95 : .35);
      P.wingL.rotation.z = flap + fold; P.wingR.rotation.z = -flap - fold;
    }
  }
  if (P.tail) { P.tail.rotation.y = Math.sin(t * 5) * .28; if (form === 'fish') P.tail.rotation.set(Math.sin(t * 5) * .3, 0, 0); }
  if (P.head) { P.head.rotation.z = Math.sin(t * 1.7) * .045; P.head.rotation.x = -(s.wind || 0) * .3 + (u.atk > 0 ? .35 * u.atk : 0); }
  u.atk = Math.max(0, u.atk - dt * 4);
  u.inner.position.z = Math.sin(Math.min(1, u.atk) * Math.PI) * .45 - (s.wind || 0) * .22;
  u.inner.rotation.x = s.dizzy ? Math.sin(t * 8) * .12 : 0;
  u.inner.rotation.z = s.dizzy ? Math.cos(t * 8) * .16 : 0;
  if (u.flash > 0 || u.lit) { u.flash = Math.max(0, u.flash - dt * 5); u.mat.emissive.setRGB(u.flash * .9, u.flash * .8, u.flash * .8); u.lit = u.flash > 0; }
}

// Take a model's own material out of the graphics memory when it leaves the game
export function dropModel(m) { m.parent?.remove(m); m.userData.mat?.dispose(); }

// ---------- swords ----------
export function makeSword(look) {
  const b = new Build();
  if (look.kind === 'stick') b.add('C', look.c, [0, .42, 0], [.06, .34, .06]).add('C', look.c, [.1, .62, 0], [.035, .08, .035], [0, 0, -.8]).add('S', '#7ed06a', [.22, .74, 0], [.1, .04, .07], [0, 0, .6]);
  else {
    b.add('C', look.g, [0, .1, 0], [.045, .18, .045]).add('S', look.g, [0, -.05, 0], .07);
    b.add('C', look.g, [0, .27, 0], [.05, .28, .06], [0, 0, Math.PI / 2]);
    if (look.rainbow) ['#ff7a8f', '#ffb75a', '#ffec6b', '#86e58a', '#7cc8ff', '#c79bff'].forEach((c, i) => b.add('B', c, [0, .38 + i * .14, 0], [.17 - i * .006, .145, .05]));
    else b.add('B', look.c, [0, .7, 0], [.16, .8, .05]).add('B', '#ffffff', [.02, .7, 0], [.03, .74, .06]);
    b.add('K', look.rainbow ? '#c79bff' : look.c, [0, look.rainbow ? 1.25 : 1.19, 0], [.1, .2, .04]);
    if (look.glow) b.add(starGeo, look.rainbow ? '#ffd84a' : look.c, [0, .27, .06], .09);
  }
  const g = b.geo(), m = new T.Mesh(g, look.glow ? new T.MeshBasicMaterial({ vertexColors: true }) : toonV), o = new T.Mesh(g, outlineMat);
  const grp = new T.Group(); grp.add(m, o); m.castShadow = true;
  return grp;
}

// ---------- helpers in the towns ----------
export function addWizard(model) {
  const h = new Build();
  h.add('Y', '#5b4fd0', [0, .33, -.02], [.5, .05, .5]).add('K', '#6d5fe6', [0, .7, -.05], [.32, .8, .32], [-.12, 0, 0]).add('T', '#ffd34d', [0, .38, -.03], [.29, .29, .2], [Math.PI / 2, 0, 0]).add(starGeo, '#ffd34d', [0, .62, .22], .1, [-.3, 0, 0]).add(starGeo, '#ffd34d', [0, 1.12, -.1], .1);
  addTo(model.userData.parts.head, h.geo());
  const c = new Build().add('S', '#6d5fe6', [0, .62, -.12], [.46, .4, .5]).add('T', '#ffd34d', [0, .72, .22], [.32, .3, .2]);
  addTo(model.userData.parts.body, c.geo());
  const s = new Build().add('C', '#8a5a30', [.62, .66, .3], [.045, .42, .045]).add(starGeo, '#ffe36b', [.62, 1.36, .3], .19);
  addTo(model.userData.parts.body, s.geo());
}
export function addPuffs(model, c) {
  const b = new Build();
  for (let i = 0; i < 22; i++) { const y = 1 - i / 21 * 2, r = Math.sqrt(1 - y * y), a = i * 2.4; b.add('S', i % 3 ? c : '#ffffff', [Math.cos(a) * r * .38, .56 + y * .3, Math.sin(a) * r * .5 - .04], .2); }
  addTo(model.userData.parts.body, b.geo());
  const h = new Build(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; h.add('S', i % 2 ? c : '#ffffff', [Math.cos(a) * .4, Math.sin(a) * .36, -.16], .17); }
  h.add('Y', '#ffffff', [0, .42, .02], [.17, .1, .17]).add('B', '#ff6f91', [0, .43, .19], [.12, .035, .03]).add('B', '#ff6f91', [0, .43, .19], [.035, .12, .03]);
  addTo(model.userData.parts.head, h.geo());
}
export function addCap(model, kind) {
  const h = new Build();
  if (kind === 'nurse') h.add('Y', '#ffffff', [0, .4, .08], [.2, .13, .2]).add('B', '#ff6f91', [0, .41, .28], [.13, .04, .03]).add('B', '#ff6f91', [0, .41, .28], [.04, .13, .03]);
  if (kind === 'smith') h.add('T', '#7a4a2a', [0, .14, .02], [.42, .42, .3], [1.45, 0, 0]).two('T', '#ffd34d', [.15, .24, .37], [.1, .1, .1], [-.3, 0, 0]);
  if (kind === 'captain') h.add('Y', '#d8445a', [0, .36, 0], [.3, .16, .3]).add('Y', '#7a2036', [0, .29, .1], [.34, .04, .36]).add(starGeo, '#ffd34d', [0, .38, .3], .08);
  if (kind === 'scarf') h.add('T', '#ff8fb5', [0, -.34, 0], [.27, .27, .4], [Math.PI / 2, 0, 0]);
  addTo(model.userData.parts.head, h.geo());
}
function addTo(group, geo) { group.add(new T.Mesh(geo, toonV), new T.Mesh(geo, outlineMat)); group.children.forEach(c => c.castShadow = true); }

// ---------- little portraits for menus ----------
let pr, ps, pc;
const thumbs = new Map();
export function portrait(key, make, size = 160) {
  const k = key + size;
  if (thumbs.has(k)) return thumbs.get(k);
  if (!pr) {
    pr = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    ps = new T.Scene();
    ps.add(new T.HemisphereLight('#ffffff', '#cdd6ff', 2.1));
    const d = new T.DirectionalLight('#fff4dc', 2.2); d.position.set(2, 4, 4); ps.add(d);
    pc = new T.PerspectiveCamera(26, 1, .1, 50);
  }
  pr.setSize(size, size, false);
  const m = make();
  ps.add(m);
  const box = new T.Box3().setFromObject(m), c = box.getCenter(new T.Vector3()), s = box.getSize(new T.Vector3());
  const d = Math.max(s.x * .92, s.y, s.z * .75) * 2.35 + .3;
  pc.position.set(c.x + d * .42, c.y + d * .2, c.z + d * .88);
  pc.lookAt(c);
  pr.render(ps, pc);
  const url = pr.domElement.toDataURL();
  ps.remove(m);
  thumbs.set(k, url);
  return url;
}
