// How enemies, the boss and the arena bots think and move.
import * as T from '../vendor/three.min.js';
import { ENEMIES, BOSS, SPAWNS, EL, CREATURES, RAR, enemyHp, enemyAtk, SWORDS } from './data.js';
import { G } from './state.js';
import { makeModel, animate, setOutline, dropModel, makeSword } from './models.js';
import { ground, zoneAt, bump, EDGE, BOSS_ISLE, ARENA } from './world.js';
import { drawBadge } from './icons.js';
import { hit, shoot, flat, cast, cdOf, V, dirOf, hooks, swing } from './combat.js';
import * as fx from './fx.js';
import { sfx } from './audio.js';

let scene;
const FONT = 'ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif';

// ---------- the sign above each enemy's head ----------
function makeLabel(e) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 128;
  const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace;
  const s = new T.Sprite(new T.SpriteMaterial({ map: tx, depthWrite: false, transparent: true, fog: false })); s.renderOrder = 5;
  s.scale.set(3, 1, 1); e.label = s; e.labelC = c; e.dirty = true; scene.add(s);
}
function drawLabel(e) {
  e.dirty = false; const g = e.labelC.getContext('2d'); g.clearRect(0, 0, 384, 128);
  g.lineJoin = 'round'; g.textBaseline = 'middle';
  const txt = (s, x, y, size, col, al = 'left') => { g.textAlign = al; g.font = `800 ${size}px ${FONT}`; g.lineWidth = 9; g.strokeStyle = '#2b2350'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); return g.measureText(s).width; };
  const tough = e.lvl - G.save.lvl, col = tough >= 4 ? '#ff8f8f' : tough >= 2 ? '#ffd27a' : '#ffffff';
  txt(`Lv ${e.lvl}`, 192, 24, 42, col, 'center');
  // health bar
  const w = 226, x = 79, y = 54; g.fillStyle = '#2b2350'; g.beginPath(); g.roundRect(x - 5, y - 5, w + 10, 32, 16); g.fill(); g.fillStyle = '#5a5080'; g.beginPath(); g.roundRect(x, y, w, 22, 11); g.fill();
  const k = Math.max(0, e.hp / e.max); if (k > 0) { g.fillStyle = k > .5 ? '#6be06a' : k > .25 ? '#ffc93d' : '#ff6b6b'; g.beginPath(); g.roundRect(x, y, Math.max(22, w * k), 22, 11); g.fill(); }
  drawBadge(g, e.el, 42, 64, 27);
  txt('weak to', 176, 108, 28, '#fff7e0', 'center'); drawBadge(g, EL[e.el].weakTo, 252, 107, 18);
  e.label.material.map.needsUpdate = true;
}
function dropLabel(e) { if (!e.label) return; scene.remove(e.label); e.label.material.map.dispose(); e.label.material.dispose(); e.label = null; }

// ---------- making them ----------
const baseE = o => ({ side: 1, state: 'wander', st: 1, yaw: Math.random() * 6, kx: 0, kz: 0, vy: 0, stun: 0, slow: 0, root: 0, inv: 0, hitAt: -99, cool: 0, awake: false, dead: false, ...o });
export function initEnemies(sc) {
  scene = sc;
  for (const [type, lvl, x, p] of SPAWNS) G.enemies.push(spawn(type, lvl, x, p));
  spawnBoss();
}
function spawn(type, lvl, x, p) {
  const D = ENEMIES[type], y = ground(x, -p), hp = Math.round(enemyHp(lvl) * D.hp);
  const m = makeModel(D.look, D.el, 1); m.position.set(x, y, -p); scene.add(m);
  const s = m.userData.scale;
  return baseE({ type, name: D.name, lvl, el: D.el, hp, max: hp, atk: enemyAtk(lvl) * D.atk, spd: D.spd, kind: D.atkKind, pos: V(x, y, -p), home: V(x, y, -p), r: .5 * s, h: (1.35 + (D.look.hover || 0)) * s, model: m, zone: zoneAt(x, -p) });
}
export function spawnBoss() {
  const i = BOSS_ISLE, hp = enemyHp(BOSS.lvl) * 12, m = makeModel(BOSS.look, BOSS.el, 3.9); scene.add(m);
  const b = baseE({ type: 'boss', boss: 1, name: BOSS.name, lvl: BOSS.lvl, el: BOSS.el, hp, max: hp, atk: enemyAtk(BOSS.lvl) * 1.1, spd: 4, pos: V(i.x, i.y, -i.p - 8), home: V(i.x, i.y, -i.p - 8), r: 2, h: 5.4, model: m, zone: 'islands', turn: 0, yaw: 0 });
  m.position.copy(b.pos);
  if (Date.now() < G.save.bossAt) { b.dead = true; m.visible = false; }
  G.boss = b; G.enemies.push(b);
}
function revive(e) {
  e.dead = false; e.gone = 0; e.hp = e.max; e.pos.copy(e.home); e.state = 'wander'; e.stun = e.slow = e.root = 0; e.burn = null; e.kx = e.kz = e.vy = 0; e.windup = false; e.model.visible = true; e.model.scale.setScalar(e.model.userData.scale); e.dirty = true; e.angry = 0;
  if (e.awake) fx.burst(e.pos, ['#ffffff', EL[e.el].color], 14, { spd: 4, up: 4 });
}
export function killEnemy(e) {
  e.dead = true; e.gone = 0; e.windup = false; clearTell(e); e.burn = null; dropLabel(e);
  e.respawn = e.boss ? 1e9 : 26 + Math.random() * 8;
  fx.burst(V(e.pos.x, e.pos.y + e.h * .4, e.pos.z), ['#ffffff', EL[e.el].color, EL[e.el].light], e.boss ? 70 : 18, { spd: e.boss ? 13 : 5, up: e.boss ? 11 : 5, size: e.boss ? .4 : .22, life: e.boss ? 1.4 : .7 });
}

// ---------- arena bots ----------
export function spawnBot(lvl, skill, avoid) {
  const c = CREATURES.filter(k => !avoid.includes(k.id))[Math.floor(Math.random() * (CREATURES.length - avoid.length))];
  const hp = Math.round(enemyHp(lvl) * 1.7 * Math.sqrt(RAR[c.rar].mult)), m = makeModel(c.look, c.el, 1.05); scene.add(m);
  const sw = SWORDS[Math.max(0, Math.min(SWORDS.length - 1, Math.floor(lvl / 3.2)))], sm = makeSword(sw.look); sm.position.set(.55, .5, .25); sm.rotation.set(.5, 0, -.3); m.userData.inner.add(sm);
  const pos = V(ARENA.x, ARENA.y, -ARENA.p - 11);
  const b = baseE({ type: 'bot', bot: 1, c, name: c.name, lvl, skill, el: c.el, hp, max: hp, atk: enemyAtk(lvl) * .7, spd: 5.2 + skill * .5, pos, home: pos.clone(), r: .5, h: 1.4, model: m, zone: 'arena', state: 'chase', cds: [2, 4, 14 - skill * 2], think: 1, strafe: 1, awake: true, sword: { ...sw, dmg: 10 }, swordM: sm });
  G.enemies.push(b); fx.burst(pos, ['#ffffff', EL[c.el].color], 20, { spd: 5, up: 5 }); sfx('pop');
  return b;
}
export function removeBots() { for (let i = G.enemies.length - 1; i >= 0; i--) { const e = G.enemies[i]; if (e.bot) { dropLabel(e); clearTell(e); dropModel(e.model); G.enemies.splice(i, 1); } } }

// ---------- moving ----------
function step(e, dx, dz) {
  const x = Math.max(-EDGE, Math.min(e.zone === 'arena' || e.zone === 'islands' ? 1e4 : EDGE, e.pos.x + dx)), z = e.pos.z + dz;
  const ok = (a, b) => { if (e.zone === 'arena') return Math.hypot(a - ARENA.x, b + ARENA.p) < ARENA.r - .6; const h = ground(a, b); if (h < -1e3 || zoneAt(a, b) !== e.zone) return false; if (e.zone === 'islands') return Math.hypot(a - e.home.x, b - e.home.z) < (e.boss ? 30 : 24) && ground(a + Math.sign(dx) * 1.2, b + Math.sign(dz) * 1.2) > -1e3 && Math.abs(h - e.home.y) < .6; return true; };
  if (ok(x, z)) { e.pos.x = x; e.pos.z = z; } else if (ok(x, e.pos.z)) e.pos.x = x; else if (ok(e.pos.x, z)) e.pos.z = z; else return false;
  bump(e.pos, e.r); return true;
}
const turn = (e, to, dt, sp = 9) => { let a = to - e.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); e.yaw += a * Math.min(1, dt * sp); };
const toP = e => Math.atan2(G.P.pos.x - e.pos.x, G.P.pos.z - e.pos.z);
const clearTell = e => { if (e.tell) { e.tell.drop(); e.tell = null; } };

function windup(e, t, r) {
  e.state = 'windup'; e.windup = true; e.st = e.wt = t; e.move = null;
  if (!e.boss) { fx.text(V(e.pos.x, e.pos.y + e.h * .8, e.pos.z), '!', 'bang'); sfx('alert'); }
  if (r) e.tell = fx.disc(V(e.pos.x, e.pos.y, e.pos.z), '#ff5a5a', r, { fill: 1, op: .2 });
  e.cancel = () => { e.windup = false; clearTell(e); e.state = 'recover'; e.st = 1.2; };
}
const canHitP = (r, p, high = 1.1) => !G.P.down && flat(p, G.P.pos) < r + G.P.r && G.P.pos.y - p.y < high;

function strike(e) {
  e.windup = false; e.model.userData.atk = 1; clearTell(e); e.state = 'recover'; e.st = .8 + Math.random() * .5;
  switch (e.kind) {
    case 'melee': { const d = dirOf(e.yaw), p = V(e.pos.x + d.x * .7, e.pos.y, e.pos.z + d.z * .7); fx.slash(e.pos, e.yaw, '#ffb0b0', 2); if (canHitP(e.r + 1.15, p, 1.3)) hit(e, G.P, 1, { push: 6 }); break; }
    case 'swoop': e.state = 'swoop'; e.st = .42; e.did = false; sfx('swing'); break;
    case 'shoot': shoot(e, { look: e.type === 'cloud' ? 'bolt' : e.type === 'stonefly' ? 'star' : 'seed', color: e.type === 'cloud' ? '#ffe04a' : EL[e.el].color, spd: 8.5, life: 2, r: .4, mult: .9, scale: 1.4, y: e.h * .45, spin: e.type === 'stonefly' ? 8 : 0, hit: { push: 3 } }); break;
    case 'slam': fx.ring(e.pos, '#ffb0a0', 3.6, .4, 1); fx.burst(e.pos, ['#d9c2a8', '#ffffff'], 14, { spd: 6, up: 4 }); sfx('boom'); hooks.shake(.15); if (canHitP(3.5, e.pos, .55)) hit(e, G.P, 1.35, { push: 9 }); break;
  }
}
const RANGE = { melee: 1.7, swoop: 5, shoot: 8.5, slam: 2.3 };

// ---------- every frame ----------
export function updateEnemies(dt, cam) {
  const P = G.P; let fight = 0;
  for (const e of [...G.enemies]) {
    const d = flat(e.pos, P.pos), near = d < 62;
    if (e.dead) {
      e.gone += dt; const k = Math.max(0, 1 - e.gone * 3.2); if (e.model.visible) { e.model.scale.setScalar(Math.max(.001, k) * e.model.userData.scale); if (!k) e.model.visible = false; }
      if (e.bot) continue;
      if (e.boss) { if (Date.now() > G.save.bossAt && e.gone > 2) { revive(e); e.turn = 0; } } else if (e.gone > e.respawn && d > 13) revive(e);
      continue;
    }
    if (near !== e.awake || e.fresh === undefined) { e.awake = near; e.fresh = 1; e.model.visible = near; if (!near) { dropLabel(e); clearTell(e); e.windup = false; e.pos.copy(e.home); e.hp = e.max; e.state = 'wander'; e.st = 1; e.burn = null; } }
    if (!near) continue;

    // effects from abilities
    if (e.burn) { e.burn.t -= dt; if ((e.burn.tick -= dt) <= 0) { e.burn.tick = .8; const b = e.burn; fx.burst(V(e.pos.x, e.pos.y + e.h * .5, e.pos.z), ['#ff7038', '#ffb03c'], 3, { up: 3, spd: 1, grav: -1, life: .5 }); hit(b.c, e, b.dps / b.c.atk, { quiet: 1, el: 'fire', charge: .6 }); if (e.dead) continue; } if (e.burn && e.burn.t <= 0) e.burn = null; }
    e.slow = Math.max(0, e.slow - dt); e.root = Math.max(0, e.root - dt); e.stun = Math.max(0, e.stun - dt); e.cool -= dt;
    if (Math.abs(e.kx) + Math.abs(e.kz) > .2) { step(e, e.kx * dt, e.kz * dt); const q = Math.exp(-5 * dt); e.kx *= q; e.kz *= q; }
    let speed = 0; const k = (e.slow ? .45 : 1) * (e.root ? 0 : 1);
    const go = (yaw, sp) => { turn(e, yaw, dt); speed = sp * k; if (speed && !step(e, Math.sin(yaw) * speed * dt, Math.cos(yaw) * speed * dt)) { e.move = null; return false; } return true; };

    if (e.stun > 0) { /* dizzy */ if (Math.random() < dt * 5) fx.burst(V(e.pos.x, e.pos.y + e.h, e.pos.z), '#ffe27a', 1, { shape: 'star', spd: 1.5, up: 1, grav: 1, life: .6, r: .4 }); }
    else if (e.bot) speed = botThink(e, dt, d, go, k);
    else if (e.boss) speed = bossThink(e, dt, d, go);
    else {
      const seen = !P.down && G.zone === e.zone && G.playing, aggro = P.crouch ? 4.2 : 9;
      switch (e.state) {
        case 'wander':
          if (seen && (d < aggro || e.angry)) { e.state = 'chase'; break; }
          if ((e.st -= dt) < 0) { e.st = 2 + Math.random() * 3; const a = Math.random() * 6.28, r = Math.random() * 7; e.move = Math.random() < .3 ? null : V(e.home.x + Math.cos(a) * r, 0, e.home.z + Math.sin(a) * r); }
          if (e.move) { if (flat(e.pos, e.move) < .6) e.move = null; else go(Math.atan2(e.move.x - e.pos.x, e.move.z - e.pos.z), 1.4); } break;
        case 'chase': {
          if (!seen || flat(e.pos, e.home) > 25 || (d > 19 && G.time - e.hitAt > 3)) { e.state = 'return'; e.angry = 0; break; }
          fight = 1; const want = RANGE[e.kind] + e.r;
          if (d < want && e.cool <= 0 && Math.abs(P.pos.y - e.pos.y) < 4) { e.yaw = toP(e); e.cool = 1.6; windup(e, { melee: .65, swoop: .7, shoot: .8, slam: 1.05 }[e.kind], e.kind === 'slam' ? 3.5 : 0); }
          else if (d > want * .85) go(toP(e), e.spd); else turn(e, toP(e), dt); break;
        }
        case 'windup': fight = 1; if (e.st > .25) turn(e, toP(e), dt, 6); e.st -= dt; e.tell?.fill(1 - e.st / e.wt); if (e.st <= 0) strike(e); break;
        case 'swoop': fight = 1; e.st -= dt; speed = 12 * k; step(e, Math.sin(e.yaw) * speed * dt, Math.cos(e.yaw) * speed * dt); if (!e.did && canHitP(e.r + .35, e.pos, 1.3)) { e.did = true; hit(e, P, 1, { push: 6 }); } if (e.st <= 0) { e.state = 'recover'; e.st = 1; } break;
        case 'recover': fight = 1; e.st -= dt; if (e.st <= 0) e.state = 'chase'; break;
        case 'return': if (flat(e.pos, e.home) < 2) { e.state = 'wander'; e.st = 1; } else if (!go(Math.atan2(e.home.x - e.pos.x, e.home.z - e.pos.z), e.spd * 1.3)) { e.stuck = (e.stuck || 0) + dt; if (e.stuck > 2) { e.pos.copy(e.home); e.stuck = 0; } } if (e.hp < e.max) { e.hp = Math.min(e.max, e.hp + e.max * dt * .4); e.dirty = true; } if (seen && d < aggro * .7 && flat(e.pos, e.home) < 12) e.state = 'chase'; break;
      }
      // do not stand inside each other
      for (const o of G.enemies) if (o !== e && !o.dead && o.awake && !o.boss) { const dx = e.pos.x - o.pos.x, dz = e.pos.z - o.pos.z, q = Math.hypot(dx, dz), m = e.r + o.r; if (q < m && q > .01) step(e, dx / q * (m - q) * .3, dz / q * (m - q) * .3); }
    }
    if (e.dead) continue;
    // height
    const gy = ground(e.pos.x, e.pos.z); if (e.vy || e.pos.y > gy + .05) { e.vy -= 20 * dt; e.pos.y += e.vy * dt; if (e.pos.y <= gy) { e.pos.y = gy; e.vy = 0; } } else e.pos.y = gy;
    e.model.position.copy(e.pos); e.model.rotation.y = e.yaw;
    animate(e.model, dt, { speed, wind: e.windup ? Math.min(1, (e.wt - e.st) * 4) : 0, dizzy: e.stun > 0 });
    const far = d > 26; if (e.far !== far) { e.far = far; setOutline(e.model, !far); }
    // label
    const show = d < 30 && !e.boss; if (show && !e.label) makeLabel(e); else if (!show && e.label) dropLabel(e);
    if (e.label) { if (e.dirty || e.pl !== G.save.lvl) { e.pl = G.save.lvl; drawLabel(e); } const s = .75 + Math.min(1, cam.position.distanceTo(e.pos) / 22) * .6; e.label.scale.set(3 * s, s, 1); e.label.position.set(e.pos.x, e.pos.y + e.h + .35 + s * .5, e.pos.z); }
  }
  G.inFight = fight || (G.boss.awake && !G.boss.dead && G.boss.state !== 'wander') || !!G.arena;
}

// ---------- the boss ----------
function bossThink(e, dt, d, go) {
  const P = G.P, seen = !P.down && d < 30 && flat(P.pos, e.home) < 40 && G.zone === 'islands', rage = e.hp < e.max * .5;
  if (e.state === 'wander') { if (seen && d < 24) { e.state = 'chase'; e.cool = 1.5; sfx('warn'); hooks.bossStart?.(); } else if (e.hp < e.max) { e.hp = Math.min(e.max, e.hp + e.max * dt * .1); } if (flat(e.pos, e.home) > 2) go(Math.atan2(e.home.x - e.pos.x, e.home.z - e.pos.z), 4); return 0; }
  if (!seen && e.state !== 'windup') { e.lost = (e.lost || 0) + dt; if (e.lost > 2) { e.state = 'wander'; e.lost = 0; e.turn = 0; } return 0; } e.lost = 0;
  if (e.state === 'windup') {
    e.st -= dt; e.tell?.fill(1 - e.st / e.wt); if (e.act === 'stars') turn(e, toP(e), dt, 5);
    if (e.act === 'big' && Math.random() < dt * 40) { const a = Math.random() * 6.28; fx.burst(V(e.pos.x + Math.cos(a) * 5, e.pos.y + 1, e.pos.z + Math.sin(a) * 5), ['#ffe27a', '#ffffff'], 1, { shape: 'star', spd: .5, up: 7, grav: 2, size: .3, life: 1 }); }
    if (e.st <= 0) {
      e.windup = false; clearTell(e); e.model.userData.atk = 1; e.state = 'chase'; e.cool = rage ? 1.1 : 1.8;
      if (e.act === 'swipe') { fx.ring(e.pos, '#ffb75a', 7, .45, 2); sfx('boom'); hooks.shake(.35); if (canHitP(6.6, e.pos, .6)) hit(e, P, 1, { push: 13 }); }
      if (e.act === 'stars') { const n = rage ? 7 : 5; for (let i = 0; i < n; i++) shoot(e, { look: 'star', color: '#ffd23f', yaw: e.yaw + (i - (n - 1) / 2) * .26, spd: 10, life: 2.4, r: .7, scale: 2, mult: .7, y: .5, spin: 9, hit: { push: 5 } }); }
      if (e.act === 'big') { e.cool = 3.2; ['#ff7a8f', '#ffb75a', '#ffec6b', '#86e58a', '#7cc8ff', '#c79bff'].forEach((c, i) => fx.later(.01 + i * .05, () => fx.ring(e.pos, c, 14.5, .7, 4))); fx.burst(e.pos, ['#ffe27a', '#ffffff', '#ff9fd0'], 90, { shape: 'star', spd: 18, up: 10, size: .4, life: 1.2 }); sfx('boom'); sfx('ult'); hooks.shake(.9); if (canHitP(14, e.pos, 99)) hit(e, P, 2.9, { push: 20 }); }
    }
    return 0;
  }
  if (e.cool <= 0) {
    e.turn++; const big = e.turn % (rage ? 3 : 4) === 0;
    if (big) { e.act = 'big'; windup(e, 2.9, 14); hooks.bossBig?.(); sfx('warn'); }
    else if (d < 7.5) { e.act = 'swipe'; windup(e, 1.05, 6.6); sfx('alert'); }
    else { e.act = 'stars'; windup(e, .9); sfx('alert'); }
    return 0;
  }
  if (d > 5) { go(toP(e), rage ? 5.2 : 4); return 4; } turn(e, toP(e), dt); return 0;
}

// ---------- bots play with the same abilities as you ----------
function botThink(e, dt, d, go, k) {
  const P = G.P; e.cds = e.cds.map(c => c - dt); e.swordCd = (e.swordCd || 0) - dt; e.inv = 0;
  e.swordM.rotation.x = .5 + Math.max(0, e.swordCd - .25) * 3;
  if (e.dash) { e.dash.t -= dt; step(e, Math.sin(e.yaw) * e.dash.spd * dt, Math.cos(e.yaw) * e.dash.spd * dt); if (!e.dash.seen.has(P) && canHitP(1, e.pos, 1.4)) { e.dash.seen.add(P); e.dashHit(P); } if (e.dash.t <= 0) e.dash = null; return 9; }
  if (P.down) return 0;
  if (e.state === 'windup') { e.st -= dt; turn(e, toP(e), dt, 5); if (e.st <= 0) { e.windup = false; e.state = 'chase'; const i = e.act; if (i < 0) { swing(e, e.sword, 1); e.swordCd = 1.7 - e.skill * .22; } else { cast(e, e.c.ab[i], i === 2); e.cds[i] = i === 2 ? 26 - e.skill * 3 : cdOf(e.c.ab[i]) * (1.75 - e.skill * .22); } } return 0; }
  if ((e.think -= dt) < 0) {
    e.think = 1.1 - e.skill * .2; if (Math.random() < .4) e.strafe *= -1;
    const start = (i, t) => { windup(e, t); e.act = i; };
    const close = ['ring', 'breath', 'gust', 'flash', 'blaze', 'petalstorm', 'cyclone', 'nova', 'garden', 'tidal', 'rain'], isHeal = ['heal', 'pool', 'leafheal'];
    for (const i of [2, 1, 0]) { if (e.cds[i] > 0) continue; const kd = e.c.ab[i].kind; if (isHeal.includes(kd) ? e.hp < e.max * .65 : d < (close.includes(kd) ? 4 : 10)) { start(i, .75 - e.skill * .08); return 0; } }
    if (d < 2.6 && e.swordCd <= 0) { start(-1, .5 - e.skill * .06); return 0; }
  }
  const a = toP(e), sp = e.spd; if (d > 2.3) { go(a + (d < 7 ? e.strafe * .6 : 0), sp); return sp * k; } go(a + e.strafe * 1.5, sp * .5); e.yaw = a; return sp * .5;
}
