// Starts the game and runs it, frame by frame.
import * as T from '../vendor/three.min.js';
import { CREATURES, CBY, EL, EGGS, SWBY, ITEMS, ZONES, BOSS, MAX_LEVEL, TEAM_SIZE, xpNeed, xpFrom, enemyCoins, enemyMini } from './data.js';
import { G, load, store, maxHp, hpOf, atkOf, activeId, healTeam } from './state.js';
import { makeModel, animate, makeSword, dropModel, addWizard, addPuffs, addCap, Build, toonV, outlineMat } from './models.js';
import { buildWorld, youAt, ground, zoneAt, bump, EDGE, ARENA, pathX } from './world.js';
import * as C from './combat.js';
import * as E from './enemies.js';
import * as fx from './fx.js';
import * as ui from './ui.js';
import * as au from './audio.js';
import { In, initInput } from './input.js';
import { coin, spark, mini, itemDot } from './icons.js';

const $ = s => document.querySelector(s), { V, flat } = C, S = () => G.save;
const canvas = $('#view');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(58, 1, .1, 900);
scene.fog = new T.Fog('#c4eeff', 60, 210);
const hemi = new T.HemisphereLight('#cfeaff', '#b8c98a', 1.75), sun = new T.DirectionalLight('#fff3d6', 1.9);
sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .05;
scene.add(hemi, sun, sun.target);

let quality = 2;
function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, [1, 1.4, 2][quality])); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < .8 ? 70 : 58; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const world = buildWorld(scene);
fx.initFx(scene, cam, $('#nums')); C.initCombat(scene);
const resumed = load();
Object.assign(au.vol, S().opt);
G.cds = {}; G.swordCd = 0;

// ---------- you ----------
const P = G.P = { side: 0, pos: V(0, 2, 0), vy: 0, yaw: Math.PI, r: .45, h: 1.3, kx: 0, kz: 0, inv: 0, down: false, crouch: false, el: 'light', atk: 8, onGround: true, regen: 0, eggHp: 100, swing: 0, side2: 1, atkCd: 0, last: V(0, 2, 0) };
let camYaw = Math.PI, camPitch = .36, camDist = 9, shake = 0, swordM = null;
function buildMe() {
  const id = activeId(), c = id && CBY[id], y = P.model ? P.model.rotation.y : P.yaw; if (P.model) dropModel(P.model);
  P.model = c ? makeModel(c.look, c.el, 1.05) : makeModel({ form: 'egg', c1: '#fff7e0' }, 'light', 1); P.model.rotation.y = y; scene.add(P.model);
  P.el = c ? c.el : 'light'; stats(); holdSword(); P.model.position.copy(P.pos);
}
function stats() { P.atk = atkOf(activeId()); }
function holdSword() { if (swordM) swordM.parent?.remove(swordM); swordM = new T.Group(); swordM.add(makeSword(SWBY[S().sword].look)); swordM.position.set(-.62, .5, .3); P.model.userData.inner.add(swordM); ui.skills(); }
function become(i, silent) {
  const id = S().team[i]; if (!id || P.down) return;
  if (!silent) { if (i === S().active) return; if (hpOf(id) <= 0) { au.sfx('no'); return ui.say(`${CBY[id].name} has no HP. Visit a healer!`); } }
  S().active = i; buildMe(); au.sfx('swap'); fx.burst(P.pos, [EL[P.el].color, EL[P.el].light, '#ffffff'], 24, { spd: 5, up: 5, shape: 'star', size: .2 }); fx.ring(P.pos, EL[P.el].color, 2.4, .4, 1.4); P.inv = Math.max(P.inv, .6); ui.hud(true);
}

// ---------- getting hurt ----------
C.hooks.hurtPlayer = (dmg, c, o) => {
  if (P.inv > 0 || P.down || !G.playing) return; const id = activeId(); dmg = Math.max(1, Math.round(dmg));
  if (id) S().hp[id] = Math.max(0, hpOf(id) - dmg); else P.eggHp -= dmg;
  P.inv = .5; P.regen = 0; P.model.userData.flash = 1; au.sfx('hurt'); fx.text(V(P.pos.x, P.pos.y + .8, P.pos.z), dmg, 'ouch'); shake = Math.max(shake, .18);
  const v = $('#hurt'); v.classList.remove('go'); void v.offsetWidth; v.classList.add('go');
  if (o.push) { const dx = P.pos.x - c.pos.x, dz = P.pos.z - c.pos.z, d = Math.hypot(dx, dz) || 1; P.kx = dx / d * o.push; P.kz = dz / d * o.push; }
  if ((id ? S().hp[id] : P.eggHp) > 0) return;
  const next = S().team.findIndex(t => hpOf(t) > 0);
  if (next >= 0) { ui.say(`${CBY[id].name} is out of HP! ${CBY[S().team[next]].name} jumps in!`); become(next, true); P.inv = 1.6; return; }
  P.down = true; au.sfx('faint'); fx.burst(P.pos, ['#ffffff', EL[P.el].color], 24, { spd: 4, up: 6 }); P.model.visible = false; $('#fade').classList.add('on'); G.outT = 1.5;
};
function wakeUp() {
  P.down = false; P.model.visible = true; P.kx = P.kz = P.vy = 0; P.eggHp = maxHp(); $('#fade').classList.remove('on');
  if (G.arena) { E.removeBots(); healTeam(); ui.hud(true); buildMe(); return ui.arenaEnd(false, 'You lost no coins. You can go right back in!'); }
  healTeam(); const lose = Math.random() < .7 ? Math.min(60, Math.floor(S().coins * .1)) : 0; S().coins -= lose; goSafe(S().safe); buildMe(); ui.hud(true);
  ui.say(`You woke up at ${ZONES[S().safe].name}. ${lose ? `You dropped ${coin}${lose}.` : 'You kept all your coins!'}`, 4200); store();
}
const SPOT = { beach: [0, 2], vale: [0, 368] };
function goSafe(z) { const [x, p] = SPOT[z] || SPOT.beach; place(x, p); }
function place(x, p, yaw = Math.PI) { P.pos.set(x, Math.max(ground(x, -p), world.plaza && Math.hypot(x, p - 3) < 5 ? world.plaza.y : -99), -p); P.last.copy(P.pos); P.yaw = camYaw = yaw; P.vy = 0; C.clearFights(true); snap = true; }
let snap = true;

// ---------- winning things ----------
C.hooks.charge = n => { G.ult = Math.min(100, G.ult + n * .8); };
C.hooks.shake = n => { shake = Math.max(shake, n); };
C.hooks.killed = e => {
  if (e.dead) return; E.killEnemy(e); au.sfx('pop'); C.hooks.charge(8);
  if (e.bot) return botDown(e);
  const s = S(); s.kills++; let xp = xpFrom(e.lvl), diff = s.lvl - e.lvl; if (diff > 6) xp *= .2; else if (diff > 3) xp *= .5;
  let co = enemyCoins(e.lvl), mi = enemyMini(e.lvl);
  if (e.boss) { co = 600; mi = 500; xp = Math.round(xpNeed(15) * .3); s.items.crown = (s.items.crown || 0) + 1; s.items.shard = (s.items.shard || 0) + 4; s.bossWins++; s.bossAt = Date.now() + BOSS.respawn * 1000; au.sfx('win'); healTeam();
    setTimeout(() => ui.bossWon(`<p class="gets"><span>${coin}600</span><span>${mini}500</span><span>${itemDot(ITEMS.crown.color)}${ITEMS.crown.name}</span><span>${itemDot(ITEMS.shard.color)}4 Star Shards</span></p>`), 1900); }
  drop(e.pos, co, mi); gainXp(Math.max(1, Math.round(xp)));
  if (!e.boss && Math.random() < .22) chest(e); store();
};
function gainXp(n) {
  const s = S(); if (s.lvl >= MAX_LEVEL) return; s.xp += n; ui.loot(`+${n} XP`);
  while (s.lvl < MAX_LEVEL && s.xp >= xpNeed(s.lvl)) { s.xp -= xpNeed(s.lvl); s.lvl++; healTeam(); P.eggHp = maxHp(); stats(); au.sfx('level'); fx.ring(P.pos, '#ffd23f', 4, .8, 3); fx.burst(P.pos, ['#ffd23f', '#ffffff', '#ff9fd0'], 40, { shape: 'star', spd: 6, up: 9, size: .24, life: 1.2 }); ui.zoneToast(`Level ${s.lvl}!`, 'More damage and more HP'); }
}
// coins and mini sparks pop out and fly to you
const coinG = new T.CylinderGeometry(.2, .2, .07, 14); coinG.rotateX(Math.PI / 2); const coinM = new T.MeshBasicMaterial({ color: '#ffc62e' }), miniM = new T.MeshBasicMaterial({ color: '#8fe8ff' }), miniG = new T.OctahedronGeometry(.17);
function drop(pos, co, mi) {
  const give = (n, kind) => { const k = Math.min(5, n); for (let i = 0; i < k; i++) { const m = new T.Mesh(kind ? miniG : coinG, kind ? miniM : coinM), a = Math.random() * 6.28; m.position.set(pos.x, pos.y + .6, pos.z); scene.add(m); G.drops.push({ m, kind, n: Math.floor(n / k) + (i < n % k ? 1 : 0), vx: Math.cos(a) * 3, vz: Math.sin(a) * 3, vy: 5 + Math.random() * 2, t: 0 }); } };
  give(co, 0); give(mi, 1);
}
function updateDrops(dt) {
  for (let i = G.drops.length - 1; i >= 0; i--) {
    const d = G.drops[i], p = d.m.position; d.t += dt; d.m.rotation.y += dt * 6;
    if (d.t < .65) { d.vy -= 16 * dt; p.x += d.vx * dt; p.z += d.vz * dt; p.y += d.vy * dt; const h = ground(p.x, p.z) + .25; if (p.y < h) { p.y = h; d.vy *= -.4; } }
    else { const k = Math.min(1, dt * (4 + d.t * 7)); p.x += (P.pos.x - p.x) * k; p.y += (P.pos.y + .7 - p.y) * k; p.z += (P.pos.z - p.z) * k; if (d.t > 1.6 || p.distanceTo(P.pos) < 1) { scene.remove(d.m); G.drops.splice(i, 1); if (d.kind) S().mini += d.n; else S().coins += d.n; au.sfx('coin'); } }
  }
}
// treasure chests
const chestG = new Build().add('B', '#b9743a', [0, .32, 0], [1, .6, .7]).add('B', '#ffd23f', [0, .32, 0], [1.04, .14, .74]).two('B', '#ffd23f', [.4, .32, 0], [.12, .64, .74]).add('B', '#fff3b0', [0, .5, .37], [.2, .24, .08]).geo();
const lidG = new Build().add(new T.CylinderGeometry(1, 1, 1, 12, 1, false, 0, Math.PI), '#d08a48', [0, 0, .35], [.35, 1, .35], [0, 0, Math.PI / 2]).two('B', '#ffd23f', [.4, .15, .35], [.12, .36, .62]).geo();
function chest(e) {
  const g = new T.Group(), lid = new T.Group(); g.add(new T.Mesh(chestG, toonV), new T.Mesh(chestG, outlineMat)); lid.add(new T.Mesh(lidG, toonV), new T.Mesh(lidG, outlineMat)); lid.position.set(0, .62, -.35); g.add(lid); g.children[0].castShadow = true;
  g.position.copy(e.pos); g.rotation.y = Math.atan2(P.pos.x - e.pos.x, P.pos.z - e.pos.z); scene.add(g); G.chests.push({ g, lid, lvl: e.lvl, zone: e.zone, pos: g.position, t: 0 }); fx.burst(g.position, ['#ffd23f', '#ffffff'], 16, { shape: 'star', spd: 4, up: 5 }); ui.say('A treasure chest! Go and open it!');
}
function openChest(c) {
  c.open = .001; const s = S(), it = { meadow: 'petal', forest: 'gem', islands: 'shard' }[c.zone], co = 12 + c.lvl * 4 + Math.floor(Math.random() * 10), mi = 18 + c.lvl * 4 + Math.floor(Math.random() * 15), n = Math.random() < .3 ? 2 : 1;
  au.sfx('chest'); drop(c.pos, co, mi); s.items[it] = (s.items[it] || 0) + n; fx.burst(V(c.pos.x, c.pos.y + .7, c.pos.z), ['#ffd23f', ITEMS[it].color, '#ffffff'], 30, { shape: 'star', spd: 4, up: 8, life: 1 });
  ui.loot(`${coin} ${co}`); ui.loot(`${mini} ${mi}`); ui.loot(`${itemDot(ITEMS[it].color)} ${n} ${ITEMS[it].name}`); store();
}
function updateChests(dt) { for (let i = G.chests.length - 1; i >= 0; i--) { const c = G.chests[i]; c.t += dt; if (c.open) { c.open += dt; c.lid.rotation.x = -Math.min(1.9, c.open * 7); if (c.open > 1.6) c.g.scale.setScalar(Math.max(.01, 1 - (c.open - 1.6) * 3)); } else if (c.t < .4) c.g.position.y = ground(c.pos.x, c.pos.z) + Math.sin(c.t / .4 * Math.PI) * 1.2; if (c.open > 1.95 || c.t > 150) { scene.remove(c.g); G.chests.splice(i, 1); } } }

// ---------- eggs ----------
function hatch(kind, first) {
  const s = S(), r = Math.random(), o = EGGS[kind].odds, rar = r < o.legendary ? 'legendary' : r < o.legendary + o.rare ? 'rare' : 'common';
  const list = CREATURES.filter(c => c.rar === (first ? 'common' : rar)), c = list[Math.floor(Math.random() * list.length)]; let res = 'new';
  if (!s.owned[c.id]) { s.owned[c.id] = { stars: 0 }; s.hp[c.id] = maxHp(c.id); if (s.team.length < TEAM_SIZE) s.team.push(c.id); } else if (s.owned[c.id].stars < 5) { s.owned[c.id].stars++; res = 'star'; stats(); } else { s.coins += 25; res = 'max'; }
  store(); if (first) { s.active = 0; buildMe(); }
  ui.hatchShow(c, res, kind, { done: first ? () => { become(0, true); ui.say(`You are ${CBY[c.id].name}! Follow the arrow to Flower Meadow.`, 5000); } : null });
}

// ---------- arena ----------
const SKILL = ['Beginner', 'Good', 'Great', 'Master'];
function arena() {
  const s = S(); if (!s.team.length) return ui.say('You need a creature first!');
  E.removeBots(); healTeam(); G.arena = { left: s.team.length, used: [], n: 0, lvls: 0, wait: 0 }; place(ARENA.x, ARENA.p - 11); P.pos.y = ARENA.y; s.safe = 'vale'; become(s.active, true); nextBot();
}
function nextBot() {
  const A = G.arena, lvl = Math.max(1, Math.min(MAX_LEVEL, S().lvl + Math.floor(Math.random() * 7) - 3)), skill = Math.floor(Math.random() * 4), b = E.spawnBot(lvl, skill, A.used); A.used.push(b.c.id); A.n++; A.lvls += lvl * (1 + skill * .2); b.think = 1.6;
  ui.zoneToast(`${b.name}, Lv ${lvl}`, `Bot skill: ${SKILL[skill]}`);
}
function botDown() { const A = G.arena; if (!A) return; A.left--; au.sfx('win'); A.wait = A.left > 0 ? 1.6 : 2; }
function arenaTick(dt) {
  const A = G.arena; if (!A || !A.wait) return; if ((A.wait -= dt) > 0) return; A.wait = 0; E.removeBots();
  if (A.left > 0) return nextBot();
  const s = S(), co = Math.round(15 + A.lvls * 4), mi = Math.round(15 + A.lvls * 5), xp = Math.round(xpFrom(s.lvl) * 1.5 * A.n); s.coins += co; s.mini += mi; s.wins++; gainXp(xp); store(); ui.arenaEnd(true, `<span class="gets"><span>${coin}${co}</span><span>${mini}${mi}</span><span>${xp} XP</span></span>`);
}
function leaveArena() { E.removeBots(); C.clearFights(); G.arena = null; healTeam(); place(-17, 412, Math.PI * .8); ui.hud(true); store(); }

// ---------- townsfolk ----------
const folk = [
  { name: 'Altriff', x: -9, p: 10.5, yaw: .9, say: 'Talk to Altriff', s: 1.25, make: () => { const m = makeModel({ form: 'quad', c1: '#e8c08a', c2: '#fff4e0', c3: '#8a5a30', ears: 'long', tail: 'cat' }, 'none', 1); addWizard(m); return m; }, use: n => ui.eggShop(n, 'common') },
  { name: 'Zephzaru', x: 9, p: 11, yaw: -.9, say: 'Talk to Zephzaru', s: 1.25, make: () => { const m = makeModel({ form: 'quad', c1: '#d9ccff', c2: '#ffffff', c3: '#b7a2f2', ears: 'cat', tail: 'puff' }, 'none', 1); addPuffs(m, '#e6dcff'); return m; }, use: n => ui.healer(n, 'Mrrrow! I am Zephzaru, the puffy cat. Come here for a big fluffy hug. Healing is always free!') },
  { name: 'Olwyn', x: -11.5, p: 382, yaw: .8, say: 'Rare Eggs', s: 1.3, make: () => { const m = makeModel({ form: 'bird', c1: '#7b6bd6', c2: '#f0eaff', c3: '#4b3fa0', beak: '#ffc24a', wings: 'feather', tufts: 1, bigeyes: 1, wide: 1, crest: 0 }, 'none', 1); addCap(m, 'scarf'); return m; }, use: n => ui.eggShop(n, 'rare') },
  { name: 'Pippa', x: 14.5, p: 379, yaw: -.8, say: 'Heal for free', s: 1.25, make: () => { const m = makeModel({ form: 'quad', c1: '#ffffff', c2: '#ffffff', c3: '#ffb3d1', ears: 'bunny', tail: 'puff' }, 'none', 1); addCap(m, 'nurse'); return m; }, use: n => ui.healer(n, 'Hop hop! I am Pippa, the healer of Windview Vale. There, all better!') },
  { name: 'Bramble', x: 15, p: 410.5, yaw: -1, say: 'Crafting Forge', s: 1.45, make: () => { const m = makeModel({ form: 'quad', c1: '#9a6a48', c2: '#f0d4b0', c3: '#5a3a28', ears: 'round', tail: 'nub', socks: 1 }, 'none', 1); addCap(m, 'smith'); return m; }, use: n => ui.forge(n) },
  { name: 'Captain Quack', x: -16.5, p: 415.5, yaw: 1.2, say: 'Battle Arena', s: 1.35, make: () => { const m = makeModel({ form: 'bird', c1: '#ffffff', c2: '#ffffff', c3: '#ffd34d', beak: '#ff9a3c', wide: 1, wings: 'feather', crest: 1 }, 'none', 1); addCap(m, 'captain'); return m; }, use: n => S().team.length ? ui.arenaDoor(n) : ui.say('You need a creature first. See Altriff at the beach!') },
];
for (const n of folk) { n.model = n.make(); n.pos = V(n.x, ground(n.x, -n.p), -n.p); n.model.position.copy(n.pos); n.home = Math.atan2(Math.sin(n.yaw), Math.cos(n.yaw)); n.model.rotation.y = n.yaw; n.model.scale.setScalar(n.s); scene.add(n.model); G.npcs.push(n); }
{ // name tags
  for (const n of folk) { const c = document.createElement('canvas'); c.width = 384; c.height = 72; const g = c.getContext('2d'); g.font = '800 46px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 11; g.strokeStyle = '#2b2350'; g.strokeText(n.name, 192, 38); g.fillStyle = '#ffe98f'; g.fillText(n.name, 192, 38); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthWrite: false, fog: false })); s.scale.set(3.2, .6, 1); s.position.copy(n.pos); s.position.y += n.name === 'Altriff' ? 3.2 : 2.65; scene.add(s); n.tag = s; }
}
E.initEnemies(scene);

// ---------- pressing things ----------
let useT = null;
function act(a) {
  au.unlock();
  if (a === 'esc') { if (ui.isOpen()) { if (!ui.panel.noClose) ui.closePanel(); } else if (G.playing) ui.settings(); return; }
  if (a === 'menu') return void (G.playing && !ui.isOpen() && ui.settings());
  if (a === 'team' && ui.isOpen() && document.querySelector('.team-wrap')) return ui.closePanel();
  if (!G.playing || G.paused || P.down) return;
  if (a[0] === 't' && a.length === 2) return become(+a[1]);
  const id = activeId(), c = id && CBY[id];
  switch (a) {
    case 'team': return ui.teamPanel();
    case 'use': return useT?.();
    case 'jump': P.jumpQ = .14; return;
    case 'attack': if (P.atkCd > 0) { P.atkQ = .2; return; } P.atkCd = .42; P.side2 *= -1; P.swing = 1; P.model.userData.atk = .6; return C.swing(P, SWBY[S().sword], P.side2);
    case 'swordab': if (G.swordCd > 0) return au.sfx('no'); G.swordCd = SWBY[S().sword].ab.cd; P.swing = 1; return C.castSword(P, SWBY[S().sword]);
    case 'a1': case 'a2': { if (!c) return ui.say('Get your first creature from Altriff!'); const i = a === 'a1' ? 0 : 1, k = (G.cds[id] ||= [0, 0]); if (k[i] > 0) return au.sfx('no'); k[i] = C.cdOf(c.ab[i]); return C.cast(P, c.ab[i]); }
    case 'ult': if (!c) return; if (G.ult < 100) { au.sfx('no'); return ui.say('Hit enemies to charge your ultimate!'); } G.ult = 0; ui.zoneToast(c.ab[2].name + '!', c.name); return C.cast(P, c.ab[2], true);
  }
}
initInput(canvas, act, () => G.playing && !G.paused);
ui.initUi(); ui.setGame({ hatch, become, arena, leaveArena, sword: holdSword }); G.hud = () => ui.hud();
$('#team').addEventListener('pointerdown', e => { const b = e.target.closest('[data-t]'); if (b) { e.preventDefault(); act('t' + b.dataset.t); } });

// ---------- moving ----------
function movePlayer(dt) {
  P.inv = Math.max(0, P.inv - dt); P.atkCd -= dt; G.swordCd = Math.max(0, G.swordCd - dt); for (const k in G.cds) G.cds[k] = G.cds[k].map(c => Math.max(0, c - dt));
  if (P.down) { if ((G.outT -= dt) < 0) wakeUp(); return; }
  if (P.atkQ > 0 && (P.atkQ -= dt) && P.atkCd <= 0) { P.atkQ = 0; act('attack'); }
  P.crouch = In.crouch && P.onGround;
  const sp = P.crouch ? 3.4 : 7.4, mag = Math.min(1, Math.hypot(In.x, In.y)); let vx = 0, vz = 0;
  if (mag > .05) { const a = camYaw + Math.atan2(-In.x, -In.y); vx = Math.sin(a) * sp * mag; vz = Math.cos(a) * sp * mag; if (P.atkCd < .22 && !P.dash) { let d = a - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); P.yaw += d * Math.min(1, dt * 13); } if (performance.now() - In.looking > 900) camYaw += Math.sin(a - camYaw) * dt * 1.15 * mag; }
  if (P.dash) { P.dash.t -= dt; vx = Math.sin(P.yaw) * P.dash.spd; vz = Math.cos(P.yaw) * P.dash.spd; fx.burst(V(P.pos.x, P.pos.y + .5, P.pos.z), ['#d8fff4', '#3fc9b5'], 2, { spd: 1, up: 1, life: .4, grav: 0 }); for (const t of C.foes(P)) if (!P.dash.seen.has(t) && flat(P.pos, t.pos) < 1.2 + t.r) { P.dash.seen.add(t); P.dashHit(t); } if (P.dash.t <= 0) P.dash = null; }
  if (P.lunge > 0) { P.lunge -= dt; vx += Math.sin(P.yaw) * 8; vz += Math.cos(P.yaw) * 8; }
  vx += P.kx; vz += P.kz; const q = Math.exp(-6 * dt); P.kx *= q; P.kz *= q;
  const old = P.pos.clone(); P.pos.x += vx * dt; P.pos.z += vz * dt;
  if (G.arena) { const dx = P.pos.x - ARENA.x, dz = P.pos.z + ARENA.p, d = Math.hypot(dx, dz), m = ARENA.r - .4; if (d > m) { P.pos.x = ARENA.x + dx / d * m; P.pos.z = -ARENA.p + dz / d * m; } }
  else {
    if (-P.pos.z < 452) P.pos.x = Math.max(-EDGE, Math.min(EDGE, P.pos.x)); bump(P.pos, P.r);
    if (-P.pos.z < 60 && ground(P.pos.x, P.pos.z) < -.55) { P.pos.x = old.x; P.pos.z = old.z; }
    for (const n of folk) { const dx = P.pos.x - n.pos.x, dz = P.pos.z - n.pos.z, d = Math.hypot(dx, dz); if (d < 1.2 && d > .01) { P.pos.x = n.pos.x + dx / d * 1.2; P.pos.z = n.pos.z + dz / d * 1.2; } }
  }
  for (const e of G.enemies) if (e.awake && !e.dead && !P.dash) { const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, d = Math.hypot(dx, dz), m = e.r + P.r * .8; if (d < m && d > .01 && Math.abs(P.pos.y - e.pos.y) < e.h) { P.pos.x += dx / d * (m - d) * .5; P.pos.z += dz / d * (m - d) * .5; } }
  // jumping and falling
  let gy = ground(P.pos.x, P.pos.z); if (Math.hypot(P.pos.x, P.pos.z + 3) < 5.5) gy = Math.max(gy, world.plaza.y);
  P.jumpQ = Math.max(0, (P.jumpQ || 0) - dt); if (P.onGround) P.air = 0; else P.air = (P.air || 0) + dt;
  if (P.jumpQ > 0 && P.air < .12 && P.vy <= 0) { P.vy = 9; P.onGround = false; P.jumpQ = 0; P.air = 1; au.sfx('jump'); }
  if (P.onGround && gy > P.pos.y - .7) { P.pos.y += (gy - P.pos.y) * Math.min(1, dt * 22); P.vy = 0; } else {
    P.onGround = false; P.vy -= 22 * dt; P.pos.y += P.vy * dt;
    if (P.vy <= 0 && P.pos.y <= gy && P.pos.y > gy - 2.5) { P.pos.y = gy; P.onGround = true; P.model.userData.land = Math.min(1, -P.vy / 10); P.vy = 0; }
  }
  if (P.onGround && gy > -1e3 && !P.kx.toFixed(0) * 1) { P.lastT = (P.lastT || 0) + dt; if (P.lastT > .4) { P.lastT = 0; P.last.copy(P.pos); } }
  if (P.pos.y < P.last.y - 16) { P.pos.copy(P.last); P.vy = 0; P.kx = P.kz = 0; P.onGround = true; P.inv = 1.5; snap = true; ui.say('Whoops! Careful near the edge.'); }
  // resting heals you slowly
  P.regen += dt; if (P.regen > 5 && !G.inFight) { const r = dt * (ZONES[G.zone].safe ? .05 : .02); if (activeId()) for (const t of S().team) { if (hpOf(t) > 0) S().hp[t] = Math.min(maxHp(t), hpOf(t) + maxHp(t) * r); } else P.eggHp = Math.min(maxHp(), P.eggHp + 2 * dt); }
  P.model.position.copy(P.pos); P.model.rotation.y = P.yaw; P.model.visible = !(P.inv > 0 && !P.dash && Math.sin(G.time * 40) > .55);
  animate(P.model, dt, { speed: Math.hypot(vx, vz) > .4 ? sp * mag : 0, air: !P.onGround, crouch: P.crouch });
  P.swing = Math.max(0, P.swing - dt * 4.5); const w = P.swing ? Math.sin((1 - P.swing) * Math.PI) : 0; swordM.rotation.set(.45 + w * 1.5, w * P.side2 * -1.1, .25); swordM.position.y = .45 + Math.sin(G.time * 3) * .04;
}

const look3 = V(), want = V();
function moveCam(dt) {
  camYaw += In.lookX; camPitch = Math.max(-.12, Math.min(1.25, camPitch + In.lookY)); camDist = Math.max(3.8, Math.min(20, camDist + In.zoom)); In.lookX = In.lookY = In.zoom = 0;
  const big = G.boss.awake && !G.boss.dead && G.boss.state !== 'wander' ? 4 : 0, D = camDist + big;
  want.set(P.pos.x, P.pos.y + 1.35 + D * .03, P.pos.z); if (snap) look3.copy(want); else { const k = 1 - Math.exp(-14 * dt), ky = 1 - Math.exp(-7 * dt); look3.x += (want.x - look3.x) * k; look3.z += (want.z - look3.z) * k; look3.y += (want.y - look3.y) * ky; } snap = false;
  const c = Math.cos(camPitch); cam.position.set(look3.x - Math.sin(camYaw) * c * D, look3.y + Math.sin(camPitch) * D, look3.z - Math.cos(camYaw) * c * D);
  const h = ground(cam.position.x, cam.position.z); if (h > -1e3 && cam.position.y < h + .7) cam.position.y = h + .7; if (cam.position.y < .5) cam.position.y = .5;
  if (shake > 0) { shake = Math.max(0, shake - dt * 1.6); const s = shake * .5; cam.position.x += (Math.random() - .5) * s; cam.position.y += (Math.random() - .5) * s; }
  cam.lookAt(look3); cam.updateMatrixWorld(); youAt.value.set(P.pos.x, P.pos.y + .8, P.pos.z).applyMatrix4(cam.matrixWorldInverse);
}

// ---------- where am I? ----------
const cc = new T.Color(); let zoneName = '';
function zones(dt) {
  const z = P.onGround || !G.playing ? zoneAt(P.pos.x, P.pos.z) : G.zone; G.zone = z; const Z = ZONES[z];
  if (z !== zoneName) { const first = !zoneName; zoneName = z; au.setSong(z); if (G.playing && z !== 'arena') { ui.zoneToast(Z.name, Z.sub); S().seen[z] = 1; } if (Z.safe && !first) { S().safe = z; store(); } }
  const k = Math.min(1, dt * 1.6), u = world.sky.material.uniforms; u.a.value.lerp(cc.set(Z.sky[0]), k); u.b.value.lerp(cc.set(Z.sky[1]), k); scene.fog.color.lerp(cc.set(Z.fog), k); sun.color.lerp(cc.set(Z.sun), k); hemi.color.lerp(cc.set(Z.amb), k);
  scene.fog.near += ((z === 'forest' ? 34 : z === 'islands' ? 80 : 60) - scene.fog.near) * k; scene.fog.far += ((z === 'forest' ? 135 : z === 'islands' ? 270 : 210) - scene.fog.far) * k;
}
// what to do next, with an arrow that points the way
function goalNow() {
  const s = S(), n = Object.keys(s.owned).length, at = (x, p) => [x, p];
  if (G.arena) return ['', null]; if (!s.team.length) return ['Talk to Altriff, the wizard dog', at(-9, 10)];
  if (s.lvl < 2) return ['Beat enemies in Flower Meadow to reach level 2', at(0, 95)];
  if (n < 3 && s.lvl < 8) return [s.coins >= 50 ? 'You can buy a new egg from Altriff!' : `Get 50 coins for a new egg (${s.coins}/50)`, s.coins >= 50 ? at(-9, 10) : -P.pos.z < 60 ? at(0, 100) : null];
  if (s.lvl < 5) return ['Reach level 5, then go to Mushroom Forest', null];
  if (!s.seen.vale) return ['Find Windview Vale, past Mushroom Forest', at(pathX(Math.min(350, -P.pos.z + 20)), Math.min(360, -P.pos.z + 20))];
  if (s.swords.length < 2) return ['Craft the Wooden Sword at the Crafting Forge', at(15, 410)];
  if (s.lvl < 11) return ['Reach level 11 to be ready for Light Islands', null];
  if (!s.bossWins) return [`Beat ${BOSS.name} at the end of Light Islands`, at(0, -P.pos.z < 440 ? 445 : 740)];
  return [`Creatures found: ${n} of ${CREATURES.length}`, null];
}

// ---------- one tick of the game ----------
let saveT = 0;
export function tick(dt) {
  G.time += dt; In.read(); movePlayer(dt); if (!P.down && P.jumpQ === 0 && In.jumpHeld && P.onGround) P.jumpQ = .05;
  E.updateEnemies(dt, cam); C.updateShots(dt); C.updateZones(dt); updateDrops(dt); updateChests(dt); arenaTick(dt); zones(dt);
  for (const n of folk) { const d = flat(n.pos, P.pos); n.model.visible = n.tag.visible = d < 75; if (d > 75) continue; const to = d < 9 ? Math.atan2(P.pos.x - n.pos.x, P.pos.z - n.pos.z) : n.home; let a = to - n.model.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); n.model.rotation.y += a * Math.min(1, dt * 5); animate(n.model, dt, { speed: 0 }); n.model.scale.setScalar(n.s); }
  // who can I talk to?
  useT = null; let label = ''; if (!G.arena && !P.down) { let b = 3.6; for (const n of folk) { const d = flat(n.pos, P.pos); if (d < b) { b = d; useT = () => { au.sfx('tap'); n.use(n); }; label = n.say; } } for (const c of G.chests) { const d = flat(c.pos, P.pos); if (!c.open && d < 2.8 && d < b) { b = d; useT = () => openChest(c); label = 'Open the chest'; } } } ui.prompt(label);
  au.setFight(G.inFight);
  if (G.zone === 'vale' && Math.random() < dt * 5) fx.burst(world.chimney, ['#e6e2f2', '#cfc9e2'], 1, { spd: .6, up: 1.6, grav: -.6, life: 2.4, size: .5 });
  if (G.zone === 'vale' && Math.random() < dt * 14) fx.burst(world.fountain, ['#b5ecff', '#ffffff'], 1, { spd: 1.8, up: 4, life: .8, size: .13 });
  if (G.zone === 'forest' && Math.random() < dt * 5) fx.burst(V(P.pos.x, P.pos.y + 1.5, P.pos.z), ['#d8fff0', '#ffe9a8'], 1, { r: 13, h: 2, spd: .4, up: .5, grav: 0, life: 3, size: .08 });
  const [g, to] = goalNow(); let ang = null; if (to) { const a = Math.atan2(to[0] - P.pos.x, -to[1] - P.pos.z) - camYaw; ang = -a; } ui.goal(g, ang);
  if ((saveT += dt) > 5) { saveT = 0; store(); } ui.hud();
}

let drawn = false, prev = 0, slow = 0, frames = 0, ms = 0;
function frame(t) {
  requestAnimationFrame(frame); const raw = (t - prev) / 1000, dt = Math.min(.05, raw || .016); prev = t; if (document.hidden && drawn) return; drawn = true;
  if (G.playing) { if (!G.paused) tick(dt); moveCam(dt); } else title(dt);
  if (!G.paused || !G.playing) { fx.updateFx(dt); world.update(dt, cam, G.zone); } draw();
  // if this device is having a hard time, make the picture a bit simpler
  if (raw < .2) { ms += raw; if (++frames === 90) { const f = ms / 90; frames = ms = 0; if (f > .027) { if (++slow >= 2 && quality > 0) { quality--; slow = 0; if (quality === 0) { sun.castShadow = false; } resize(); } } else slow = 0; } }
}
function draw() { const c = G.playing ? P.pos : V(0, 2, -3); sun.position.set(c.x + 16, c.y + 34, c.z - 14 + 24); sun.target.position.copy(c); renderer.render(scene, cam); }

// ---------- title screen ----------
const show = []; let tt = 0;
function title(dt) {
  G.time += dt; tt += dt; const a = Math.sin(tt * .12) * .55 + .15; cam.position.set(Math.sin(a) * 12.5, 4.3, -3 + Math.cos(a) * 12.5); cam.lookAt(0, cam.aspect < .8 ? 3.4 : 3.1, -4);
  zones(dt); for (const s of show) animate(s, dt, { speed: 0 }); for (const n of folk) { n.model.visible = n.tag.visible = false; }
}
['lightdragon', 'firecat', 'wateraxolotl', 'windbird', 'leafbutterfly'].forEach((id, i) => { const m = makeModel(CBY[id].look, CBY[id].el, 1.25), x = [0, -2.6, 2.6, 4.9, -4.9][i], z = [-3.4, -2.4, -2.4, -3.8, -3.8][i]; m.position.set(x, world.plaza.y, z); m.rotation.y = -x * .06 + .1; scene.add(m); show.push(m); });
function play() {
  au.unlock(); au.sfx('level'); show.forEach(dropModel); show.length = 0; $('#title').classList.add('gone'); setTimeout(() => $('#title').remove(), 700); document.body.classList.add('playing');
  buildMe(); goSafe(S().safe); zoneName = ''; G.playing = true; G.paused = false; ui.hud(true); if (!S().team.length) ui.say('You are a Mystery Egg! Find Altriff to hatch.', 5000);
}
$('#play').textContent = resumed ? 'Keep playing' : 'Play'; $('#play').addEventListener('click', play); $('#load').remove(); $('#play').hidden = false;
document.addEventListener('visibilitychange', () => { au.suspend(document.hidden); if (document.hidden) { if (G.playing) store(); In.clear(); } });
addEventListener('pagehide', () => G.playing && store()); addEventListener('pointerdown', () => au.unlock());
P.model = null; frame(performance.now());

if (['localhost', '127.0.0.1'].includes(location.hostname)) window.DEV = { G, P, S, tick, act, place, become, buildMe, folk, makeModel, C, E, ui, renderer, scene, cam, chest, In, look: (y, p, d) => { camYaw = y; camPitch = p ?? camPitch; camDist = d ?? camDist; snap = true; }, play, step: (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) if (!G.paused) { tick(dt); moveCam(dt); fx.updateFx(dt); } } };
