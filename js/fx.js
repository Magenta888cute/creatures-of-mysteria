// Sparkles, rings, flying numbers and other eye candy.
import * as T from '../vendor/three.min.js';
import { starGeo } from './models.js';

const MAX = 420, obj = new T.Object3D(), col = new T.Color(), v = new T.Vector3();
let scene, cam, layer;
const pools = {}, timed = [];

export function initFx(sc, camera, dom) {
  scene = sc; cam = camera; layer = dom;
  const petal = new T.SphereGeometry(1, 6, 4); petal.scale(1, .22, .62);
  const small = starGeo.clone();
  for (const [k, g] of [['ball', new T.IcosahedronGeometry(1, 1)], ['petal', petal], ['star', small]]) {
    const m = new T.InstancedMesh(g, new T.MeshBasicMaterial(), MAX);
    m.frustumCulled = false; m.count = 0; m.setColorAt(0, col.set('#fff')); scene.add(m);
    pools[k] = { m, list: [] };
  }
}

const rand = (a, b) => a + Math.random() * (b - a);
export function burst(pos, colors, n = 10, o = {}) {
  const list = pools[o.shape || 'ball'].list; colors = [].concat(colors);
  for (let i = 0; i < n && list.length < MAX; i++) {
    const a = rand(0, 6.283), s = rand(.3, 1) * (o.spd ?? 4), r = rand(0, o.r || 0), b = rand(0, 6.283);
    list.push({ x: pos.x + Math.cos(b) * r, y: pos.y + rand(0, o.h || .3), z: pos.z + Math.sin(b) * r, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: rand(.4, 1) * (o.up ?? 4), g: o.grav ?? 9, life: 0, max: rand(.6, 1) * (o.life || .7), s: rand(.6, 1) * (o.size || .16), c: colors[i % colors.length], ry: rand(0, 6), spin: rand(-6, 6), drag: o.drag || 0 });
  }
}

export function ring(pos, color, r, life = .45, h = .5) {
  const m = new T.Mesh(ringG, new T.MeshBasicMaterial({ color, transparent: true, opacity: .85, side: T.DoubleSide, depthWrite: false }));
  m.position.copy(pos); m.position.y += .15; scene.add(m);
  timed.push({ m, t: 0, life, own: 1, f: k => { const s = r * (1 - Math.pow(1 - k, 2)); m.scale.set(s, h * (1 - k) * 2 + .05, s); m.material.opacity = .85 * (1 - k * k); } });
}
const ringG = new T.CylinderGeometry(1, .86, 1, 36, 1, true);
const discG = new T.CircleGeometry(1, 40); discG.rotateX(-Math.PI / 2);
const edgeG = new T.RingGeometry(.93, 1, 48); edgeG.rotateX(-Math.PI / 2);
const barG = new T.PlaneGeometry(1, 1); barG.rotateX(-Math.PI / 2); barG.translate(0, 0, .5);

// A coloured circle on the ground. The inside can fill up to show when an attack lands.
export function disc(pos, color, r, o = {}) {
  const g = new T.Group(), mk = (geo, op) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.renderOrder = 2; g.add(m); return m; };
  const a = mk(discG, o.op ?? .28), b = mk(edgeG, .9), c = o.fill ? mk(discG, .35) : null;
  if (c) c.scale.setScalar(.01);
  g.position.copy(pos); g.position.y += o.y ?? .14; g.scale.setScalar(r); scene.add(g);
  g.fill = k => c && c.scale.setScalar(Math.max(.01, k));
  g.fade = k => { a.material.opacity = (o.op ?? .28) * k; b.material.opacity = .9 * k; };
  g.drop = () => { scene.remove(g); g.children.forEach(x => x.material.dispose()); };
  return g;
}
export function bar(pos, yaw, len, w, color, life = .35, h = .9) {
  const m = new T.Mesh(barG, new T.MeshBasicMaterial({ color, transparent: true, opacity: .8, depthWrite: false, side: T.DoubleSide }));
  m.position.copy(pos); m.position.y += h; m.rotation.y = yaw; scene.add(m);
  timed.push({ m, t: 0, life, own: 1, f: k => { m.scale.set(w * (1 - k), 1, len); m.material.opacity = .85 * (1 - k); } });
}
export function slash(pos, yaw, color, r = 2.2, side = 1) {
  const g = new T.RingGeometry(r * .55, r, 20, 1, -.95, 1.9); g.rotateX(-Math.PI / 2); g.rotateY(-Math.PI / 2 );
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ color, transparent: true, opacity: .75, side: T.DoubleSide, depthWrite: false }));
  m.position.copy(pos); m.position.y += .75; m.rotation.order = 'YXZ'; scene.add(m);
  timed.push({ m, t: 0, life: .2, own: 2, f: k => { m.rotation.set(0, yaw + side * (.9 - k * 1.4), .18 * side); m.material.opacity = .75 * (1 - k); } });
}
export function later(t, f) { timed.push({ t: 0, life: t, end: f }); }

const texts = [];
export function text(pos, str, cls = '') {
  if (texts.length > 26) { const o = texts.shift(); o.d.remove(); }
  const d = document.createElement('div'); d.className = 'num ' + cls; d.textContent = str; layer.append(d);
  texts.push({ d, p: pos.clone().add(v.set(rand(-.4, .4), rand(1.2, 1.7), rand(-.3, .3))), t: 0 });
}

export function updateFx(dt) {
  for (const k in pools) {
    const { m, list } = pools[k];
    for (let i = list.length - 1; i >= 0; i--) { const p = list[i]; p.life += dt; if (p.life > p.max) { list[i] = list[list.length - 1]; list.pop(); } }
    list.forEach((p, i) => {
      p.vy -= p.g * dt; if (p.drag) { const q = Math.exp(-p.drag * dt); p.vx *= q; p.vz *= q; if (p.vy < 0) p.vy = Math.max(p.vy, -1.6); }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.ry += p.spin * dt;
      obj.position.set(p.x, p.y, p.z); obj.rotation.set(k === 'petal' ? Math.sin(p.ry) : 0, p.ry, k === 'petal' ? Math.cos(p.ry) * .6 : 0);
      obj.scale.setScalar(p.s * Math.min(1, (1 - p.life / p.max) * 2.2)); obj.updateMatrix(); m.setMatrixAt(i, obj.matrix); m.setColorAt(i, col.set(p.c));
    });
    m.count = list.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  for (let i = timed.length - 1; i >= 0; i--) {
    const e = timed[i]; e.t += dt; const k = Math.min(1, e.t / e.life); e.f?.(k);
    if (k >= 1) { timed.splice(i, 1); if (e.m) { scene.remove(e.m); if (e.own) e.m.material.dispose(); if (e.own === 2) e.m.geometry.dispose(); } e.end?.(); }
  }
  for (let i = texts.length - 1; i >= 0; i--) {
    const e = texts[i]; e.t += dt; if (e.t > .95) { e.d.remove(); texts.splice(i, 1); continue; }
    v.copy(e.p); v.y += e.t * 1.3; v.project(cam);
    const show = v.z < 1; e.d.style.display = show ? '' : 'none';
    if (show) { const s = e.t < .12 ? .6 + e.t * 5 : 1.2 - Math.min(.2, (e.t - .12)); e.d.style.transform = `translate(-50%,-50%) translate(${(v.x * .5 + .5) * innerWidth}px,${(-v.y * .5 + .5) * innerHeight}px) scale(${s})`; e.d.style.opacity = Math.min(1, (.95 - e.t) * 4); }
  }
}
export function clearFx() { for (const k in pools) pools[k].list.length = 0; }
