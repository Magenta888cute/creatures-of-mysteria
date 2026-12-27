// Hits, flying shots, ground effects, and every ability in the game.
import * as T from '../vendor/three.min.js';
import { EL, WEAK_BONUS, KIND, KIND_DEFAULT_CD } from './data.js';
import { G, activeId, maxHp, hpOf } from './state.js';
import { Build, toonV, starGeo } from './models.js';
import { ground } from './world.js';
import * as fx from './fx.js';
import { sfx } from './audio.js';

let scene;
export const hooks = { hurtPlayer() {}, killed() {}, charge() {}, shake() {} };
export const initCombat = s => { scene = s; };

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const dirOf = yaw => V(Math.sin(yaw), 0, Math.cos(yaw));
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const front = (c, d) => { const f = dirOf(c.yaw); const p = V(c.pos.x + f.x * d, 0, c.pos.z + f.z * d); const h = ground(p.x, p.z); p.y = h > -1e3 ? h : c.pos.y; return p; };
export const foes = c => c.side ? (G.P.down ? [] : [G.P]) : G.enemies.filter(e => !e.dead && e.awake);
const angleTo = (c, t) => { const a = Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z) - c.yaw; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };

export function nearest(c, range) {
  let best = null, bs = 1e9;
  for (const t of foes(c)) { const d = flat(c.pos, t.pos) - t.r; if (d > range || Math.abs(t.pos.y - c.pos.y) > 5) continue; const s = d + angleTo(c, t) * 2.2; if (s < bs) { bs = s; best = t; } }
  return best;
}
export function aim(c, range) { const t = nearest(c, range); if (t) c.yaw = Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z); return t; }

// ---------- one hit ----------
// o: burn, slow, stun, root (seconds), push (strength), el (element), from (position the push comes from)
export function hit(c, t, mult, o = {}) {
  if (t.dead || t.down) return 0;
  const el = o.el || c.el, weak = EL[t.el]?.weakTo === el;
  let dmg = c.atk * mult * (.92 + Math.random() * .16);
  if (c.side) { if (c.bot && weak) dmg *= 1.25; hooks.hurtPlayer(dmg, c, o); return dmg; }
  if (weak) dmg *= WEAK_BONUS;
  if (o.perfect) dmg *= 2;
  dmg = Math.max(1, Math.round(dmg));
  t.hp -= dmg; t.dirty = true; t.model.userData.flash = 1; t.hitAt = G.time;
  if (!o.quiet) { sfx(weak || o.perfect ? 'super' : 'hit'); fx.burst(V(t.pos.x, t.pos.y + t.h * .5, t.pos.z), [EL[el].color, '#ffffff'], weak ? 9 : 5, { spd: 5, up: 4, life: .4 }); }
  fx.text(V(t.pos.x, t.pos.y + t.h * .7, t.pos.z), o.perfect ? `PERFECT ${dmg}` : weak ? `${dmg}!` : dmg, o.perfect ? 'perfect' : weak ? 'super' : o.quiet ? 'small' : '');
  const k = t.boss ? .12 : 1;
  if (o.burn) { t.burn = { t: o.burn, dps: c.atk * .28, c, tick: .5 }; }
  if (o.slow) t.slow = Math.max(t.slow || 0, o.slow);
  if (o.stun) t.stun = Math.max(t.stun || 0, o.stun * (t.boss ? .35 : 1));
  if (o.root) t.root = Math.max(t.root || 0, o.root * (t.boss ? .4 : 1));
  if ((o.stun || o.perfect || o.push > 10) && t.windup && !t.boss) t.cancel?.();
  if (o.push) { const f = o.from || c.pos, dx = t.pos.x - f.x, dz = t.pos.z - f.z, d = Math.hypot(dx, dz) || 1; t.kx = dx / d * o.push * k; t.kz = dz / d * o.push * k; if (o.push > 9 && !t.boss) t.vy = 5; }
  if (!c.side) { hooks.charge(o.charge ?? (o.quiet ? 1.2 : 5)); t.angry = 1; }
  if (t.hp <= 0) hooks.killed(t);
  return dmg;
}

export function heal(c, frac, revive) {
  if (c === G.P) {
    const S = G.save; let any = false;
    for (const id of S.team) { const m = maxHp(id), h = hpOf(id); if (h > 0 || revive) { if (h < m) any = true; S.hp[id] = Math.min(m, h + m * frac); } }
    if (activeId()) { fx.text(c.pos, `+${Math.round(maxHp(activeId()) * frac)}`, 'heal'); G.hud?.(); }
    if (any || frac > .08) fx.burst(c.pos, ['#8dffb0', '#ffffff'], 7, { grav: -3, up: 2, spd: 1.4, r: .6, life: .8, size: .13 });
  } else { c.hp = Math.min(c.max, c.hp + c.max * frac * .5); c.dirty = true; fx.text(c.pos, 'heal', 'heal'); fx.burst(c.pos, ['#8dffb0', '#ffffff'], 7, { grav: -3, up: 2, spd: 1.4, r: .6, life: .8, size: .13 }); }
}
const around = (c, p, r, fn) => { for (const t of foes(c)) if (flat(p, t.pos) < r + t.r && Math.abs(t.pos.y - p.y) < 4) fn(t); };
const cone = (c, r, a, fn) => { for (const t of foes(c)) if (flat(c.pos, t.pos) < r + t.r && (angleTo(c, t) < a || flat(c.pos, t.pos) < t.r + .5) && Math.abs(t.pos.y - c.pos.y) < 3) fn(t); };

// ---------- flying shots ----------
const shotGeo = {
  ball: c => new Build().add('S', c, [0, 0, 0], .3).add('S', '#ffffff', [.08, .1, .1], .13).geo(),
  fire: c => new Build().add('S', c, [0, 0, 0], .32).add('S', '#ffd27a', [0, 0, .08], .22).add('K', c, [0, 0, -.42], [.27, .6, .27], [-Math.PI / 2, 0, 0]).geo(),
  star: c => new Build().add(starGeo, c, [0, 0, 0], .34).geo(),
  feather: c => new Build().add('S', c, [0, 0, 0], [.11, .05, .38]).add('S', '#ffffff', [0, .02, .12], [.06, .05, .2]).geo(),
  seed: c => new Build().add('S', c, [0, 0, 0], [.15, .15, .24]).add('S', '#fff6c2', [0, .06, .08], [.08, .08, .1]).geo(),
  wave: c => new Build().add('T', c, [0, .15, 0], [1.7, 1.0, 1.3]).add('T', '#ffffff', [0, .3, .1], [1.5, .85, .6]).geo(),
  crescent: c => { const b = new Build(); for (let i = 0; i < 9; i++) { const a = (i - 4) / 4 * 1.15; b.add('S', i % 2 ? c : '#ffffff', [Math.sin(a) * 1.4, 0, Math.cos(a) * 1.1 - .7], [.26, .09, .3 - Math.abs(i - 4) * .045]); } return b.geo(); },
  tornado: c => { const b = new Build(); for (let i = 0; i < 6; i++) b.add('T', i % 2 ? '#ffffff' : c, [Math.sin(i) * .1, .2 + i * .42, Math.cos(i) * .1], [.32 + i * .19, .32 + i * .19, .5], [Math.PI / 2, 0, 0]); return b.geo(); },
  bolt: c => new Build().add('I', c, [0, 0, 0], [.2, .2, .42]).geo(),
};
const geoCache = {};
const sGeo = (k, c) => geoCache[k + c] ||= shotGeo[k](c);
const glow = new T.MeshBasicMaterial({ vertexColors: true });

export function shoot(c, o) {
  const y = o.yaw ?? c.yaw, d = dirOf(y), m = new T.Mesh(sGeo(o.look || 'ball', o.color || EL[c.el].color), o.look === 'seed' ? toonV : glow);
  const s = { c, m, pos: V(c.pos.x + d.x * (c.r + .4), c.pos.y + (o.y ?? .8) * (c.boss ? 2.4 : 1), c.pos.z + d.z * (c.r + .4)), yaw: y, spd: o.spd || 15, life: o.life || 1.3, r: o.r || .5, mult: o.mult, o, hits: new Map(), trail: 0 };
  m.scale.setScalar(o.scale || 1); m.position.copy(s.pos); m.rotation.y = y; scene.add(m); G.shots.push(s);
  return s;
}
export function updateShots(dt) {
  for (let i = G.shots.length - 1; i >= 0; i--) {
    const s = G.shots[i], o = s.o; s.life -= dt;
    if (o.home) { let t = s.t; if (!t || t.dead || t.down) { t = null; let b = 13; for (const f of foes(s.c)) { const d = flat(s.pos, f.pos); if (d < b) { b = d; t = f; } } s.t = t; } if (t) { let a = Math.atan2(t.pos.x - s.pos.x, t.pos.z - s.pos.z) - s.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); s.yaw += Math.max(-o.home * dt, Math.min(o.home * dt, a)); s.pos.y += (t.pos.y + t.h * .45 - s.pos.y) * dt * 4; } }
    s.pos.x += Math.sin(s.yaw) * s.spd * dt; s.pos.z += Math.cos(s.yaw) * s.spd * dt;
    const h = ground(s.pos.x, s.pos.z);
    if (o.hug) { if (h > -1e3) s.pos.y += (h + (o.hugY ?? .1) - s.pos.y) * Math.min(1, dt * 12); else s.life = 0; }
    else if (h > s.pos.y) s.pos.y = h + .15;
    s.m.position.copy(s.pos); s.m.rotation.y = o.spin ? s.m.rotation.y + dt * o.spin : s.yaw; if (o.roll) s.m.rotation.z += dt * o.roll;
    if ((s.trail -= dt) < 0) { s.trail = .06; fx.burst(s.pos, [o.color || EL[s.c.el].color], 1, { spd: .5, up: .6, grav: 0, life: .4, size: .13 * (o.scale || 1) }); }
    let gone = s.life <= 0;
    for (const t of foes(s.c)) {
      if (gone) break;
      if (flat(s.pos, t.pos) > s.r + t.r || s.pos.y > t.pos.y + t.h + .7 || s.pos.y < t.pos.y - 1.6) continue;
      const last = s.hits.get(t); if (last !== undefined && !(o.every && G.time - last > o.every)) continue;
      s.hits.set(t, G.time);
      hit(s.c, t, s.mult, { ...o.hit, from: o.pull ? V(t.pos.x * 2 - s.pos.x, 0, t.pos.z * 2 - s.pos.z) : V(s.pos.x - Math.sin(s.yaw) * 3, 0, s.pos.z - Math.cos(s.yaw) * 3) });
      if (o.splash) { fx.ring(s.pos, o.color || EL[s.c.el].color, o.splash, .35); around(s.c, s.pos, o.splash, u => u !== t && hit(s.c, u, s.mult * .6, { ...o.hit })); }
      if (!o.pierce) gone = true;
    }
    if (gone) { fx.burst(s.pos, [o.color || EL[s.c.el].color, '#ffffff'], 5, { spd: 3, up: 2, life: .35 }); scene.remove(s.m); G.shots.splice(i, 1); }
  }
}

// ---------- things that stay on the ground ----------
export function zone(c, o) {
  const z = { c, t: 0, tick: o.first ?? .15, ...o, pos: o.pos.clone() };
  z.mesh = o.mesh || fx.disc(z.pos, o.color || EL[c.el].color, o.r); if (o.mesh) { o.mesh.position.copy(z.pos); scene.add(o.mesh); }
  G.zones.push(z); return z;
}
const dropZone = z => { if (z.mesh.drop) z.mesh.drop(); else { scene.remove(z.mesh); z.mesh.userData.free?.(); } };
export function updateZones(dt) {
  for (let i = G.zones.length - 1; i >= 0; i--) {
    const z = G.zones[i]; z.t += dt;
    if (z.follow) { z.pos.copy(z.c.pos); z.mesh.position.set(z.pos.x, z.pos.y + .14, z.pos.z); }
    z.draw?.(dt, z);
    if (z.t > z.dur - .5) z.mesh.fade?.(Math.max(0, (z.dur - z.t) * 2));
    if ((z.tick -= dt) <= 0 && z.t < z.dur) { z.tick = z.every; z.on(z); }
    if (z.t >= z.dur || z.c.dead) { z.end?.(z); dropZone(z); G.zones.splice(i, 1); }
  }
}
export function clearFights(botsOnly) {
  for (const a of [G.shots]) while (a.length) scene.remove(a.pop().m);
  while (G.zones.length) dropZone(G.zones.pop());
  if (!botsOnly) fx.clearFx();
}

const flowerMesh = r => {
  const b = new Build().add('C', '#4aa83c', [0, .9, 0], [.09, 1.5, .09]).two('S', '#63c955', [.4, .35, 0], [.42, .08, .2], [0, 0, .4]);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; b.add('S', i % 2 ? '#ff8fbf' : '#ffb3d6', [Math.cos(a) * .55, 1.95, Math.sin(a) * .55], [.42, .12, .25], [0, -a, .3]); }
  b.add('S', '#ffe04a', [0, 2, 0], [.33, .22, .33]);
  const m = new T.Mesh(b.geo(), toonV), g = new T.Group(); m.castShadow = true; g.add(m); g.userData.free = () => m.geometry.dispose();
  const d = fx.disc(V(), '#ff9ec7', r); d.parent.remove(d); g.add(d); g.fade = k => { d.fade(k); m.scale.setScalar(Math.max(.01, k)); };
  g.userData.free = () => { m.geometry.dispose(); d.children.forEach(x => x.material.dispose()); };
  g.grow = k => m.scale.setScalar(Math.min(1, k)); return g;
};
let archG;
const archMesh = () => {
  archG ||= (() => { const b = new Build(); ['#ff7a8f', '#ffb75a', '#ffec6b', '#86e58a', '#7cc8ff', '#c79bff'].forEach((c, i) => b.add(new T.TorusGeometry(2.5 - i * .19, .1, 6, 26, Math.PI), c, [0, 0, 0], [1, 1, 2.4])); b.two('S', '#ffffff', [2.1, .1, 0], [.75, .4, .6]); return b.geo(); })();
  const m = new T.Mesh(archG, new T.MeshBasicMaterial({ vertexColors: true, transparent: true })), g = new T.Group(); g.add(m);
  g.fade = k => { m.material.opacity = k; }; g.userData.free = () => m.material.dispose(); g.grow = k => m.scale.set(1, Math.min(1, k), 1); return g;
};

function growFlower(c, pos, ab) {
  const r = ab.r || 4.3;
  const mesh = flowerMesh(r);
  zone(c, { pos, r, dur: ab.dur || 7, every: .7, first: .4, mesh, draw: (dt, z) => { z.t < .5 && mesh.grow(z.t * 3); if (Math.random() < dt * 16) fx.burst(V(z.pos.x, z.pos.y + 3, z.pos.z), ['#ff9ec7', '#ffd1e6', '#ffffff'], 1, { shape: 'petal', r, spd: .8, up: .2, grav: 2, drag: 1, life: 2, size: .2 }); }, on: z => around(c, z.pos, r, t => hit(c, t, .42, { quiet: 1, slow: .5 })) });
}
function makeRainbow(c, pos, yaw, ab, mult = .7) {
  const mesh = archMesh(); mesh.rotation.y = yaw;
  zone(c, { pos, r: 2.6, dur: ab.dur || 10, every: .12, mesh, seen: new Map(), draw: (dt, z) => { z.t < .5 && mesh.grow(z.t * 3); }, on: z => {
    const s = Math.sin(yaw), k = Math.cos(yaw);
    for (const t of foes(c)) { const dx = t.pos.x - z.pos.x, dz = t.pos.z - z.pos.z, lx = dx * k - dz * s, lz = dx * s + dz * k; if (Math.abs(lx) < 2.6 + t.r && Math.abs(lz) < 1 + t.r && G.time - (z.seen.get(t) ?? -9) > 1.1) { z.seen.set(t, G.time); hit(c, t, mult, { slow: 1, charge: 3 }); fx.burst(V(t.pos.x, t.pos.y + 1, t.pos.z), ['#ff7a8f', '#ffec6b', '#7cc8ff', '#c79bff'], 8, { shape: 'star', spd: 4, life: .6 }); } }
  } });
}
const lava = (c, pos, r, dur) => zone(c, { pos, r, dur, every: .6, color: '#ff7038', draw: (dt, z) => { if (Math.random() < dt * 22) fx.burst(z.pos, ['#ff7038', '#ffb03c', '#ffe27a'], 1, { r: r * .8, spd: .3, up: 2.6, grav: -1, life: .7, size: .24 }); }, on: z => around(c, z.pos, r, t => hit(c, t, .34, { quiet: 1, burn: 2 })) });

// ---------- all the abilities ----------
const DO = {
  // Fire: keeps hurting after it hits
  bolt(c, ab) { aim(c, 14); const n = ab.n || 1; for (let i = 0; i < n; i++) shoot(c, { look: 'fire', yaw: c.yaw + (i - (n - 1) / 2) * .22, spd: 16, mult: n > 1 ? 1 : 1.7, splash: 1.8, hit: { burn: 4 } }); },
  patch(c, ab) { const t = aim(c, 8); lava(c, t ? t.pos : front(c, 3), ab.r || 3, 6); },
  breath(c) { aim(c, 6); for (let i = 0; i < 6; i++) fx.later(.01 + i * .13, () => { if (c.dead || c.down) return; const d = dirOf(c.yaw); for (let k = 0; k < 7; k++) { const a = c.yaw + (Math.random() - .5) * .8, s = 6 + Math.random() * 5; fx.burst(V(c.pos.x + d.x * .8 + Math.sin(a) * s * .25 * Math.random(), c.pos.y + .7, c.pos.z + d.z * .8 + Math.cos(a) * s * .25 * Math.random()), ['#ff7038', '#ffb03c', '#ffe27a'], 2, { spd: 1.6, up: 1.4, grav: -1, life: .45, size: .26 }); } cone(c, 5.6, .6, t => hit(c, t, .42, { quiet: i % 2, burn: 3 })); }); },
  ring(c, ab) { const r = ab.r || 5; fx.ring(c.pos, '#ff7038', r, .5, 1.1); fx.burst(c.pos, ['#ff7038', '#ffb03c', '#ffe27a'], 26, { spd: 8, up: 3, life: .6, size: .22 }); around(c, c.pos, r, t => hit(c, t, 1.35, { burn: 4, push: 6 })); },
  meteor(c, ab) {
    const n = ab.n || 9; if (ab.heal) heal(c, ab.heal);
    for (let i = 0; i < n; i++) fx.later(.05 + i * .22, () => {
      if (c.down || c.dead) return; const f = foes(c).filter(t => flat(t.pos, c.pos) < 13), t = f[Math.floor(Math.random() * f.length)];
      const a = Math.random() * 6.28, r = t ? Math.random() * 1 : 2 + Math.random() * 6, p = t ? t.pos.clone() : c.pos.clone(); p.x += Math.cos(a) * r; p.z += Math.sin(a) * r; const h = ground(p.x, p.z); if (h < -1e3) return; p.y = h;
      const d = fx.disc(p, '#ff7038', 2.4, { fill: 1 }), m = new T.Mesh(sGeo('fire', '#ff7038'), glow); m.scale.setScalar(2.4); m.rotation.x = 1.3; scene.add(m);
      zone(c, { pos: p, r: 2.4, dur: .55, every: 9, first: 9, mesh: d, draw: (dt, z) => { const k = z.t / .55; d.fill(k); m.position.set(p.x, p.y + 12 * (1 - k), p.z - 3 * (1 - k)); }, on() {}, end: () => { scene.remove(m); sfx('fire'); fx.ring(p, '#ffb03c', 2.6, .35, .8); fx.burst(p, ['#ff7038', '#ffb03c', '#ffe27a'], 14, { spd: 6, up: 5, size: .22 }); around(c, p, 2.5, t => hit(c, t, 1.35, { burn: 4, charge: 0 })); } });
    });
  },
  blaze(c) { fx.ring(c.pos, '#ff7038', 9, .6, 2); fx.burst(c.pos, ['#ff7038', '#ffb03c', '#ffe27a'], 50, { spd: 13, up: 7, size: .3, life: .9 }); around(c, c.pos, 9, t => hit(c, t, 3.4, { burn: 6, push: 9, charge: 0 })); lava(c, c.pos, 6, 7); hooks.shake(.5); },
  // Water: heals friends
  heal(c, ab) { heal(c, ab.amt || .28); fx.ring(c.pos, '#7fe0ff', 4, .6); fx.burst(c.pos, ['#b5ecff', '#35a8f5', '#ffffff'], 18, { spd: 3, up: 5, grav: 3, life: 1, size: .2 }); around(c, c.pos, 3.5, t => hit(c, t, .5, { push: 6 })); },
  pool(c, ab) { const r = ab.r || 4; zone(c, { pos: c.pos, r, dur: 7, every: .8, color: '#35a8f5', draw: (dt, z) => { if (Math.random() < dt * 12) fx.burst(z.pos, ['#b5ecff', '#ffffff'], 1, { r: r * .8, spd: .2, up: 2, grav: -.5, life: .9, size: .17 }); }, on: z => { if (flat(c.pos, z.pos) < r + .5) heal(c, .055); around(c, z.pos, r, t => hit(c, t, .3, { quiet: 1, slow: 1.2 })); } }); },
  bubble(c, ab) { aim(c, 14); const n = ab.n || 1; for (let i = 0; i < n; i++) shoot(c, { look: 'ball', color: '#7fd0ff', yaw: c.yaw + (i - (n - 1) / 2) * .28, spd: 12, r: .7, scale: n > 1 ? 1.2 : 1.8, mult: n > 1 ? .8 : 1.8, home: 1.6, splash: 1.5, hit: { slow: 3 } }); },
  wave(c) { aim(c, 11); shoot(c, { look: 'wave', color: '#35a8f5', spd: 11, life: 1.1, r: 1.9, mult: 1.5, pierce: 1, hug: 1, y: .2, hit: { push: 9, slow: 1.5 } }); },
  tidal(c, ab) { heal(c, ab.heal || .5, true); for (let i = 0; i < 10; i++) shoot(c, { look: 'wave', color: '#35a8f5', yaw: i / 10 * 6.283, spd: 12, life: .95, r: 1.8, mult: 2.4, pierce: 1, hug: 1, y: .2, hit: { push: 13, charge: 0 } }); fx.ring(c.pos, '#b5ecff', 11, .7, 2); hooks.shake(.4); },
  rain(c) { const r = 7.5; zone(c, { pos: c.pos, r, dur: 7, every: .8, follow: 1, color: '#35a8f5', draw: (dt, z) => { for (let i = 0; i < 3; i++) if (Math.random() < dt * 45) { const a = Math.random() * 6.28, q = Math.sqrt(Math.random()) * r; fx.burst(V(z.pos.x + Math.cos(a) * q, z.pos.y + 4.5, z.pos.z + Math.sin(a) * q), ['#7fd0ff', '#ffffff'], 1, { spd: .1, up: -3, grav: 14, life: .75, size: .12 }); } }, on: z => { heal(c, .09, z.t < 1); around(c, z.pos, r, t => hit(c, t, .62, { quiet: 1, slow: 1, charge: 0 })); } }); },
  // Leaf: flowers with falling petals
  flower(c, ab) { const t = aim(c, 9); growFlower(c, (t ? t.pos : front(c, 3)).clone(), ab); },
  seeds(c, ab) { aim(c, 12); const n = ab.n || 4; for (let i = 0; i < n; i++) shoot(c, { look: 'seed', yaw: c.yaw + (i - (n - 1) / 2) * .15, spd: 17, r: .45, mult: 2.4 / n, hit: { slow: .6 } }); },
  vines(c, ab) { const t = aim(c, 10), p = t ? t.pos.clone() : front(c, 4), r = ab.r || 3.6; const b = new Build(); for (let i = 0; i < 12; i++) { const a = i * 2.4, q = r * Math.sqrt((i + .5) / 12); b.add('T', i % 2 ? '#3f9e4c' : '#66c95a', [Math.cos(a) * q, .1, Math.sin(a) * q], [.5, .75, .5], [0, a, 0]).add('S', '#8fe07a', [Math.cos(a) * q, .9, Math.sin(a) * q], [.22, .08, .13]); } const m = new T.Mesh(b.geo(), toonV); m.grow = 1; m.userData.free = () => m.geometry.dispose(); m.fade = k => m.scale.set(1, Math.max(.01, k), 1); m.scale.y = .01; zone(c, { pos: p, r, dur: 3, every: .9, mesh: m, draw: (dt, z) => { if (z.t < .3) m.scale.y = Math.min(1, z.t * 5); }, on: z => around(c, p, r, u => hit(c, u, z.t < .6 ? .9 : .35, { root: 1.1, quiet: z.t > .6 })) }); },
  leafheal(c) { heal(c, .4); fx.burst(c.pos, ['#8fe07a', '#d3f58c', '#ff9ec7'], 18, { shape: 'petal', spd: 3, up: 5, grav: 4, drag: 1, life: 1.2, size: .24 }); },
  garden(c, ab) { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, p = V(c.pos.x + Math.cos(a) * 4.5, 0, c.pos.z + Math.sin(a) * 4.5), h = ground(p.x, p.z); if (h < -1e3) continue; p.y = h; growFlower(c, p, { r: 4.6, dur: 8 }); } fx.ring(c.pos, '#ff9ec7', 9, .6, 1.4); around(c, c.pos, 9, t => hit(c, t, 1.5, { root: 1.5, charge: 0 })); },
  petalstorm(c) { const r = 6.5; zone(c, { pos: c.pos, r, dur: 5, every: .4, follow: 1, color: '#ff9ec7', draw: (dt, z) => { for (let i = 0; i < 2; i++) { const a = z.t * 5 + i * 3.14 + Math.random(), q = 1.5 + Math.random() * (r - 1.5); fx.burst(V(z.pos.x + Math.cos(a) * q, z.pos.y + .3 + Math.random() * 2, z.pos.z + Math.sin(a) * q), ['#ff9ec7', '#ffd1e6', '#a5e88f'], 1, { shape: 'petal', spd: 2.5, up: 1, grav: 1, life: .7, size: .24 }); } }, on: z => around(c, z.pos, r, t => hit(c, t, .5, { quiet: 1, slow: .5, charge: 0 })) }); },
  // Wind: get close, and time it right
  gust(c) { aim(c, 4.5); const d = dirOf(c.yaw); fx.slash(c.pos, c.yaw, '#d8fff4', 4, 1); fx.slash(c.pos, c.yaw, '#3fc9b5', 3.1, -1); fx.burst(V(c.pos.x + d.x, c.pos.y + .6, c.pos.z + d.z), ['#d8fff4', '#7fe5d8', '#ffffff'], 18, { spd: 9, up: 2, life: .45, size: .15 }); cone(c, 3.6, 1.05, t => { const perfect = !!t.windup; hit(c, t, 1.75, { push: perfect ? 19 : 14, perfect, stun: perfect ? 1.6 : 0 }); if (perfect) hooks.shake(.3); }); },
  dash(c) { const t = aim(c, 10); c.dash = { t: .28, spd: 30, seen: new Set() }; c.dashHit = u => hit(c, u, 1.5, { push: 9 }); if (c === G.P) c.inv = Math.max(c.inv, .4); void t; },
  feathers(c, ab) { aim(c, 13); const n = ab.n || 5; for (let i = 0; i < n; i++) shoot(c, { look: 'feather', yaw: c.yaw + (i - (n - 1) / 2) * .17, spd: 20, life: .8, r: .45, mult: 2.7 / n, hit: { push: 3 } }); },
  tornado(c) { aim(c, 12); shoot(c, { look: 'tornado', color: '#7fe5d8', spd: 5.5, life: 3.2, r: 1.8, mult: .42, pierce: 1, every: .45, hug: 1, y: 0, spin: 14, pull: 1, hit: { push: 5, quiet: 1, charge: 2 } }); },
  cyclone(c, ab) { const r = ab.r || 8.5, m = new T.Mesh(sGeo('tornado', '#7fe5d8'), new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .55 })); m.scale.set(r * .6, 2.6, r * .6); m.userData.free = () => m.material.dispose(); m.fade = k => { m.material.opacity = .55 * k; }; zone(c, { pos: c.pos, r, dur: 4, every: .45, follow: 1, mesh: m, draw: dt => { m.rotation.y += dt * 9; }, on: z => around(c, z.pos, r, t => hit(c, t, .55, { quiet: 1, push: 5, from: V(t.pos.x * 2 - c.pos.x, 0, t.pos.z * 2 - c.pos.z), charge: 0 })), end: z => { around(c, z.pos, r, t => hit(c, t, 1.9, { push: 18, charge: 0 })); fx.ring(z.pos, '#d8fff4', r, .5, 2); sfx('wind'); hooks.shake(.4); } }); },
  // Light: rainbows that attack by themselves
  rainbow(c, ab) { const t = aim(c, 9); makeRainbow(c, front(c, t ? Math.min(4, Math.max(2, flat(c.pos, t.pos) - 1.2)) : 3), c.yaw, ab, .85); },
  stars(c, ab) { aim(c, 13); const n = ab.n || 3; for (let i = 0; i < n; i++) shoot(c, { look: 'star', yaw: c.yaw + (i - (n - 1) / 2) * .5, spd: 12, life: 1.9, mult: 2.4 / n, home: 5, spin: 10, r: .5 }); },
  flash(c) { fx.ring(c.pos, '#fff6c2', 5.5, .5, 1.6); fx.burst(c.pos, ['#ffe27a', '#ffffff'], 26, { shape: 'star', spd: 8, up: 4, life: .7, size: .2 }); around(c, c.pos, 5.5, t => hit(c, t, .9, { stun: 2.2 })); },
  beam(c) { aim(c, 13); const d = dirOf(c.yaw); fx.bar(c.pos, c.yaw, 14, 1.6, '#ffe27a', .5); fx.bar(c.pos, c.yaw, 14, .7, '#ffffff', .4, .95); for (let i = 1; i < 9; i++) fx.burst(V(c.pos.x + d.x * i * 1.6, c.pos.y + .8, c.pos.z + d.z * i * 1.6), ['#ffe27a', '#ffffff'], 2, { shape: 'star', spd: 2, up: 2, life: .5 }); for (const t of foes(c)) { const dx = t.pos.x - c.pos.x, dz = t.pos.z - c.pos.z, f = dx * d.x + dz * d.z, l = Math.abs(dx * d.z - dz * d.x); if (f > -t.r && f < 14 && l < 1 + t.r) hit(c, t, 1.9, { push: 4 }); } },
  nova(c, ab) { const r = ab.r || 9; if (ab.heal) heal(c, ab.heal, true); ['#ff7a8f', '#ffb75a', '#ffec6b', '#86e58a', '#7cc8ff', '#c79bff'].forEach((k, i) => fx.later(.01 + i * .07, () => fx.ring(c.pos, k, r, .6, 2))); fx.burst(c.pos, ['#ff7a8f', '#ffec6b', '#7cc8ff', '#c79bff'], 46, { shape: 'star', spd: 12, up: 7, life: 1, size: .26 }); around(c, c.pos, r, t => hit(c, t, 2.8, { stun: 1.6, charge: 0 })); for (let i = 0; i < 4; i++) { const a = c.yaw + i * Math.PI / 2, p = V(c.pos.x + Math.sin(a) * 4.5, 0, c.pos.z + Math.cos(a) * 4.5), h = ground(p.x, p.z); if (h < -1e3) continue; p.y = h; makeRainbow(c, p, a, { dur: 8 }, .7); } hooks.shake(.4); },
};
export const cdOf = ab => ab.cd ?? KIND[ab.kind].cd ?? KIND_DEFAULT_CD;
export function cast(c, ab, ult) { sfx(ult ? 'ult' : ['heal', 'pool', 'leafheal'].includes(ab.kind) ? 'heal' : c.el); c.model.userData.atk = 1; DO[ab.kind](c, ab); }

// ---------- swords ----------
export function swing(c, sword, side) {
  const t = aim(c, 4.2); fx.slash(c.pos, c.yaw, sword.look.glow ? sword.look.c : '#ffffff', 2.5, side); sfx('swing');
  if (t && flat(c.pos, t.pos) > t.r + 1.5) c.lunge = .12;
  cone(c, 2.7, 1.15, u => hit(c, u, sword.dmg / 10, { push: 3.5 }));
}
const stars = (c, n, r, col) => fx.burst(c.pos, col, n, { shape: 'star', spd: r, up: 4, life: .7, size: .2 });
const SW = {
  bonk(c, m) { const t = aim(c, 4); fx.slash(c.pos, c.yaw, '#fff0b8', 2.6); if (t) { hit(c, t, m * 2.2, { stun: 2.2, push: 3 }); fx.text(t.pos, 'BONK!', 'perfect'); } },
  spin(c, m) { for (let i = 0; i < 3; i++) fx.slash(c.pos, c.yaw + i * 2.1, '#ffe0a8', 3.4); around(c, c.pos, 3.5, t => hit(c, t, m * 2, { push: 7 })); },
  quake(c, m) { fx.ring(c.pos, '#c9cfdf', 4.6, .45, 1.2); fx.burst(c.pos, ['#a9b2c6', '#7f8aa8'], 24, { spd: 7, up: 6, size: .24 }); hooks.shake(.35); sfx('boom'); around(c, c.pos, 4.6, t => hit(c, t, m * 2, { stun: 1.5 })); },
  slash(c, m) { aim(c, 13); shoot(c, { look: 'crescent', color: '#7fe3ff', spd: 17, life: .9, r: 1.5, mult: m * 2, pierce: 1, scale: 1.2, hit: { push: 5 } }); },
  spores(c, m) { fx.ring(c.pos, '#8dffd2', 5.5, .6, 1.3); fx.burst(c.pos, ['#8dffd2', '#d79bff', '#ffffff'], 32, { spd: 6, up: 5, grav: 2, life: 1.1, size: .2 }); around(c, c.pos, 5.5, t => hit(c, t, m * 2.1, { slow: 4 })); heal(c, .08); },
  starfall(c, m) { stars(c, 14, 5, ['#ffe36b', '#ffffff']); let n = 0; around(c, c.pos, 9, t => { if (n++ < 6) fx.later(.05 + n * .1, () => { if (t.dead || t.down) return; fx.burst(V(t.pos.x, t.pos.y + 2, t.pos.z), ['#ffe36b', '#7a5cff'], 14, { shape: 'star', spd: 5, up: 1, life: .5 }); hit(c, t, m * 2.3, { stun: .7 }); }); }); },
  mysteria(c, m) { ['#ff7a8f', '#ffb75a', '#86e58a', '#7cc8ff', '#c79bff'].forEach((k, i) => shoot(c, { look: 'crescent', color: k, yaw: c.yaw + i / 5 * 6.283, spd: 14, life: 1, r: 1.6, mult: m * 1.9, pierce: 1, scale: 1.3, home: 2.5, hit: { push: 6 } })); stars(c, 20, 7, ['#ff7a8f', '#ffec6b', '#7cc8ff']); hooks.shake(.3); },
};
export function castSword(c, sword) { c.model.userData.atk = 1; sfx('swing'); sfx('light'); SW[sword.ab.kind](c, sword.dmg / 10); }
export { flat, front, dirOf, V };
