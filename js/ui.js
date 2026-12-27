// Everything drawn on top of the 3D world: bars, buttons, shops and pages.
import { CREATURES, CBY, EL, RAR, KIND, EGGS, SWORDS, SWBY, ITEMS, TEAM_SIZE, BOSS, xpNeed, MAX_LEVEL } from './data.js';
import { G, maxHp, hpOf, activeId, store, wipe, healTeam } from './state.js';
import { icon, elIcon, badge, coin, spark, mini, itemDot } from './icons.js';
import { makeModel, makeSword, portrait } from './models.js';
import { sfx, vol, setVol } from './audio.js';
import { cdOf } from './combat.js';
import { In } from './input.js';

const $ = s => document.querySelector(s);
export let game = {};
export const setGame = g => { game = g; };

export const face = (id, size) => portrait(id, () => makeModel(CBY[id].look, CBY[id].el), size);
const eggFace = () => portrait('egg', () => makeModel({ form: 'egg', c1: '#fff7e0' }, 'light'));
const swordPic = s => portrait('sw' + s.id, () => { const m = makeSword(s.look); m.rotation.z = -.6; return m; }, 140);
const npcPic = n => portrait('npc' + n.name, () => n.make(), 220);

// ---------- one pop-up panel at a time ----------
let onClose = null, openedAt = 0;
// A finger tap also sends a "click" a moment later. Ignore that one, so it cannot press something on a page that just opened.
const tooSoon = () => performance.now() - openedAt < 380;
export function panel(html, o = {}) {
  In.clear?.(); G.paused = true;
  const p = $('#panel'); p.className = 'panel ' + (o.cls || ''); p.innerHTML = (o.noClose ? '' : `<button class="x" data-do="close" aria-label="Close">${icon('close')}</button>`) + html;
  if ($('#shade').hidden) openedAt = performance.now();
  $('#shade').hidden = false; onClose = o.onClose || null; panel.on = o.on || {}; panel.noClose = !!o.noClose;
  p.querySelector('.scroll')?.scrollTo(0, o.scroll || 0);
}
export function closePanel() { if ($('#shade').hidden) return; $('#shade').hidden = true; $('#panel').innerHTML = ''; G.paused = false; const f = onClose; onClose = null; f?.(); hud(true); store(); }
export const isOpen = () => !$('#shade').hidden;
export function initUi() {
  $('#panel').addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b || b.disabled || tooSoon()) return; sfx('tap'); const [k, v] = b.dataset.do.split(':'); if (k === 'close') closePanel(); else panel.on[k]?.(v, b); });
  $('#shade').addEventListener('click', e => { if (e.target.id === 'shade' && !panel.noClose && !tooSoon()) closePanel(); });
  document.querySelectorAll('[data-icon]').forEach(b => { b.querySelector('.ic').innerHTML = icon(b.dataset.icon); });
}

// ---------- messages ----------
let toastT;
export function zoneToast(name, sub) { const t = $('#zone'); t.innerHTML = `<b>${name}</b><span>${sub}</span>`; t.classList.remove('go'); void t.offsetWidth; t.classList.add('go'); }
export function say(html, ms = 2600) { const t = $('#say'); t.innerHTML = html; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
export function loot(html) { const d = document.createElement('div'); d.innerHTML = html; $('#loot').append(d); setTimeout(() => d.remove(), 2400); while ($('#loot').children.length > 5) $('#loot').firstChild.remove(); }

// ---------- bars and buttons ----------
let last = {};
const put = (k, el, v, f) => { if (last[k] !== v) { last[k] = v; f(el, v); } };
const txt = (e, v) => { e.textContent = v; }, wid = (e, v) => { e.style.width = v + '%'; };
export function hud(force) {
  if (force) last = {};
  const S = G.save, id = activeId(), P = G.P; if (!P) return;
  const m = maxHp(id), h = Math.ceil(id ? hpOf(id) : P.eggHp ?? m);
  put('face', $('#me img'), id || 'egg', (e, v) => { e.src = id ? face(id) : eggFace(); $('#me .nm').textContent = id ? CBY[id].name : 'Mystery Egg'; $('#me .el').innerHTML = id ? badge(CBY[id].el) : ''; skills(); });
  put('lvl', $('#me .lv'), S.lvl, txt);
  put('hp', $('#hp i'), Math.max(0, h / m * 100).toFixed(1), wid); put('hpt', $('#hp b'), `${h} / ${m}`, txt); put('low', $('#hp'), h / m < .3, (e, v) => e.classList.toggle('low', v));
  put('xp', $('#xp i'), S.lvl >= MAX_LEVEL ? 100 : (S.xp / xpNeed(S.lvl) * 100).toFixed(1), wid);
  put('coins', $('#w-coin'), S.coins, txt); put('sp', $('#w-spark'), S.sparks, txt); put('mi', $('#w-mini'), S.mini, txt);
  put('team', $('#team'), S.team.join() + S.active, e => { e.innerHTML = S.team.map((t, i) => `<button class="chip ${i === S.active ? 'on' : ''}" data-t="${i}" aria-label="Turn into ${CBY[t].name}"><img src="${face(t)}" alt="" draggable="false"><i><u></u></i><kbd>${i + 1}</kbd></button>`).join(''); e.hidden = S.team.length < 2; });
  S.team.forEach((t, i) => put('th' + i + t, null, Math.round(hpOf(t) / maxHp(t) * 100), (_, v) => { const c = $('#team').children[i]; if (c) { c.querySelector('u').style.width = v + '%'; c.classList.toggle('out', v <= 0); } }));
  // recharge clocks
  const cd = (k, el, v, max) => put('cd' + k, el, v > 0 ? Math.max(0, v / max).toFixed(2) : 0, (e, q) => { e.style.setProperty('--cd', q); e.classList.toggle('wait', q > 0); });
  const c = id && CBY[id];
  if (c) { const k = G.cds[id] || [0, 0]; cd(1, $('#b-a1'), k[0], cdOf(c.ab[0])); cd(2, $('#b-a2'), k[1], cdOf(c.ab[1])); }
  cd('s', $('#b-sa'), G.swordCd, SWBY[S.sword].ab.cd);
  put('ult', $('#b-ult'), Math.floor(G.ult), (e, v) => { e.style.setProperty('--cd', (1 - v / 100).toFixed(2)); e.classList.toggle('ready', v >= 100); });
  put('boss', $('#boss'), G.boss && G.boss.awake && !G.boss.dead && G.boss.state !== 'wander' ? Math.ceil(G.boss.hp / G.boss.max * 1000) : -1, (e, v) => { e.hidden = v < 0; if (v >= 0) e.querySelector('i').style.width = v / 10 + '%'; });
}
export function skills() {
  const id = activeId(), c = id && CBY[id], sw = SWBY[G.save.sword]; document.body.classList.toggle('egg', !c);
  if (c) [['#b-a1', 0], ['#b-a2', 1], ['#b-ult', 2]].forEach(([q, i]) => { const b = $(q); b.querySelector('.ic').innerHTML = icon(KIND[c.ab[i].kind].icon); b.querySelector('.lb').textContent = c.ab[i].name; b.style.setProperty('--c', EL[c.el].color); b.style.setProperty('--d', EL[c.el].dark); });
  $('#b-sa .lb').textContent = sw.ab.name;
}
export function prompt(t) { const b = $('#use'); if (b.dataset.t !== (t || '')) { b.dataset.t = t || ''; b.hidden = !t; b.querySelector('.lb').textContent = t || ''; } }
export function goal(text, ang) { const g = $('#goal'); if (g.dataset.t !== text) { g.dataset.t = text; g.querySelector('span').textContent = text; g.hidden = !text; } g.querySelector('i').style.transform = `rotate(${ang}rad)`; g.querySelector('i').hidden = ang === null; }

// ---------- talking to townsfolk ----------
const wallet = () => `<p class="wallet">${coin}<b>${G.save.coins}</b> ${spark}<b>${G.save.sparks}</b> ${mini}<b>${G.save.mini}</b></p>`;
const talk = (n, words) => `<div class="talk"><img src="${npcPic(n)}" alt=""><div><h2>${n.name}</h2><p>${words}</p></div></div>`;

export function eggShop(n, kind) {
  const S = G.save, E = EGGS[kind], free = !S.team.length;
  if (free && kind === 'common') return panel(talk(n, 'Woof! Welcome to Mysteria! I am Altriff, the wizard dog. Take this egg. It is free! Whoever hatches will be your very first friend.') + `<div class="row"><button class="big" data-do="hatch">Hatch my free egg!</button></div>`, { on: { hatch: () => game.hatch('common', true) } });
  if (free) return panel(talk(n, 'Hoo! You need a starter egg first. Go and see Altriff at Checkstar Beach!'));
  panel(talk(n, kind === 'common' ? 'Woof! Want to hatch a new friend? Every egg is a surprise.' : 'Hoo-hoo! These eggs are very special. Rare creatures sleep inside!')
    + `<div class="egg-buy"><div class="egg ${kind}"></div><div><h3>${E.name}</h3><p>${E.text}</p></div></div>${wallet()}
    <div class="row"><button class="big" data-do="buy" ${S.coins < E.price ? 'disabled' : ''}>Hatch one for ${coin}${E.price}</button></div>${S.coins < E.price ? `<p class="hint">You need ${E.price - S.coins} more coins. Beat enemies to get coins!</p>` : ''}`,
    { on: { buy: () => { if (S.coins >= E.price) { S.coins -= E.price; game.hatch(kind); } } } });
}

export function hatchShow(c, res, kind, again) {
  panel(`<div class="hatch" style="--c:${RAR[c.rar].color}"><div class="egg ${kind} shake"></div><p class="hatch-tip">Something is moving...</p></div>`, { cls: 'center', noClose: true });
  [0, 380, 760].forEach(t => setTimeout(() => sfx('wobble'), t));
  const img = face(c.id, 420);
  setTimeout(() => {
    sfx('hatch'); const E = EGGS[kind], S = G.save;
    const more = again && S.coins >= E.price ? `<button class="alt" data-do="more">Hatch another (${coin}${E.price})</button>` : '';
    panel(`<div class="hatch open" style="--c:${RAR[c.rar].color}"><div class="rays"></div><img src="${img}" alt="${c.name}"><span class="rar" style="--c:${RAR[c.rar].color}">${RAR[c.rar].name}</span><h2>${c.name}</h2>
      <p>${badge(c.el, EL[c.el].name)}</p><p>${res === 'new' ? 'A brand new friend!' : res === 'star' ? `You already have one, so it got a star! ${'★'.repeat(S.owned[c.id].stars)} It is a little stronger now.` : 'This one already has every star, so you get 25 coins back.'}</p>
      <div class="row"><button class="big" data-do="close">Yay!</button>${more}</div></div>`, { cls: 'center', noClose: true, onClose: again?.done, on: { more: () => { S.coins -= E.price; game.hatch(kind); } } });
  }, 1250);
}

export function healer(n, words) { healTeam(); sfx('heal'); hud(true); panel(talk(n, words) + `<p class="big-note">All your creatures have full HP!</p><div class="row"><button class="big" data-do="close">Thank you!</button></div>`); }

// ---------- change creature ----------
export function teamPanel(sel, slot, scroll) {
  const S = G.save; if (!S.team.length) return say('You need a creature first. Talk to Altriff!');
  sel ||= activeId(); const c = CBY[sel], own = S.owned[sel], inT = S.team.indexOf(sel), n = Object.keys(S.owned).length;
  const slots = Array.from({ length: TEAM_SIZE }, (_, i) => { const t = S.team[i]; return `<button class="slot ${t && t === sel ? 'sel' : ''}" data-do="${t ? 'pick:' + t : 'none'}">${t ? `<img src="${face(t)}" alt=""><b>${CBY[t].name}</b>${i === S.active ? '<em>You</em>' : ''}` : '<span>Empty</span>'}</button>`; }).join('');
  const grid = CREATURES.map(k => S.owned[k.id] ? `<button class="cell ${k.id === sel ? 'sel' : ''}" data-do="pick:${k.id}" style="--c:${EL[k.el].color}"><img src="${face(k.id)}" alt="${k.name}">${S.team.includes(k.id) ? '<em>Team</em>' : ''}</button>` : `<div class="cell no" style="--c:${EL[k.el].color}">${elIcon(k.el)}</div>`).join('');
  const act = inT >= 0 ? (S.team.length > 1 ? `<button class="alt" data-do="out">Take out of team</button>` : '') + (inT !== S.active ? `<button class="big" data-do="be">Turn into this one</button>` : '')
    : S.team.length < TEAM_SIZE ? `<button class="big" data-do="in">Put in my team</button>` : S.team.map((t, i) => `<button class="alt sm" data-do="swap:${i}">Swap with ${CBY[t].name}</button>`).join('');
  panel(`<h2>Change Creature</h2><div class="team-wrap scroll"><section><div class="slots">${slots}</div>
    <div class="card" style="--c:${EL[c.el].color}"><img src="${face(sel, 300)}" alt=""><div><h3>${c.name} <small>${'★'.repeat(own.stars || 0)}</small></h3><p>${badge(c.el, EL[c.el].name)} <span class="rar" style="--c:${RAR[c.rar].color}">${RAR[c.rar].name}</span></p><p class="hpline">HP ${Math.ceil(hpOf(sel))} / ${maxHp(sel)}</p></div></div>
    <div class="row left">${act}</div>
    <ul class="abs" style="--c:${EL[c.el].color};--d:${EL[c.el].dark}">${c.ab.map((a, i) => `<li><span>${icon(KIND[a.kind].icon)}</span><div><b>${a.name}</b><small>${['R', 'O', 'Q'][i]}${i === 2 ? ' · Ultimate' : ''}</small><p>${KIND[a.kind].text}</p></div></li>`).join('')}</ul></section>
    <section><h3>Your creatures: ${n} of ${CREATURES.length}</h3><div class="grid">${grid}</div></section></div>`,
  { cls: 'wide', scroll, on: {
    pick: v => teamPanel(v, null, $('#panel .scroll').scrollTop > 40 && innerWidth < 760 ? 0 : $('#panel .scroll').scrollTop), none: () => {},
    in: () => { S.team.push(sel); sfx('swap'); teamPanel(sel); },
    out: () => { const a = activeId(); S.team.splice(inT, 1); S.active = Math.max(0, S.team.indexOf(a)); if (a === sel) game.become(S.active, true); teamPanel(S.team[0]); },
    swap: v => { S.team[+v] = sel; sfx('swap'); if (+v === S.active) game.become(S.active, true); teamPanel(sel); },
    be: () => { closePanel(); game.become(inT); },
  } });
}

// ---------- the Crafting Forge ----------
export function forge(n, scroll) {
  const S = G.save, have = k => k === 'coins' ? S.coins : k === 'sparks' ? S.sparks : S.items[k] || 0;
  const need = (k, v) => `<span class="need ${have(k) >= v ? 'ok' : ''}">${k === 'coins' ? coin : k === 'sparks' ? spark : itemDot(ITEMS[k].color)}<b>${have(k)}/${v}</b>${ITEMS[k] ? ` ${ITEMS[k].name}` : ''}</span>`;
  const rows = SWORDS.map(s => { const got = S.swords.includes(s.id), can = s.cost && Object.entries(s.cost).every(([k, v]) => have(k) >= v);
    return `<div class="sw ${got ? 'got' : ''} ${s.rare ? 'rare' : ''}"><img src="${swordPic(s)}" alt=""><div><h3>${s.name}${s.rare ? ' <span class="rar" style="--c:#ff9d1c">Rare</span>' : ''}</h3><p><b>Damage ${s.dmg}</b> · ${s.ab.name}: ${s.ab.text}</p>${got ? '' : `<p class="needs">${Object.entries(s.cost).map(([k, v]) => need(k, v)).join('')}</p>`}</div>
    ${S.sword === s.id ? '<em>Holding</em>' : got ? `<button class="alt" data-do="hold:${s.id}">Hold</button>` : `<button class="big sm" data-do="make:${s.id}" ${can ? '' : 'disabled'}>Craft</button>`}</div>`; }).join('');
  const times = Math.floor(S.mini / 100);
  panel(talk(n, 'Clang clang! Bring me sparks and coins, and I will make you a better sword. The more a sword needs, the harder it hits!') + `<div class="trade">${wallet()}<button class="alt" data-do="trade" ${times ? '' : 'disabled'}>Trade ${mini}${Math.max(1, times) * 100} for ${spark}${Math.max(1, times)}</button></div><div class="swords scroll">${rows}</div>`,
    { cls: 'wide', scroll, on: {
      trade: () => { S.sparks += times; S.mini -= times * 100; sfx('coin'); forge(n, $('#panel .scroll').scrollTop); },
      hold: v => { S.sword = v; game.sword(); sfx('swap'); forge(n, $('#panel .scroll').scrollTop); },
      make: v => { const s = SWBY[v]; if (S.swords.includes(v) || !Object.entries(s.cost).every(([k, q]) => have(k) >= q)) return; for (const [k, q] of Object.entries(s.cost)) { if (k === 'coins') S.coins -= q; else if (k === 'sparks') S.sparks -= q; else S.items[k] -= q; } S.swords.push(v); S.sword = v; game.sword(); sfx('forge'); store();
        panel(`<div class="hatch open" style="--c:#ffd23f"><div class="rays"></div><img src="${swordPic(s)}" alt=""><h2>${s.name}!</h2><p>Damage ${s.dmg}. New sword move: <b>${s.ab.name}</b>. ${s.ab.text}</p><div class="row"><button class="big" data-do="close">Awesome!</button></div></div>`, { cls: 'center' }); },
    } });
}

// ---------- arena ----------
export function arenaDoor(n) {
  panel(talk(n, 'Quack! Welcome to the Battle Arena! You will fight computer bots. Their level and skill are a surprise. If you lose, you keep all your coins!') + `<p class="big-note">Wins so far: ${G.save.wins}</p><div class="row"><button class="big" data-do="go">Fight!</button><button class="alt" data-do="close">Not now</button></div>`, { on: { go: () => { closePanel(); game.arena(); } } });
}
export function arenaEnd(win, html) {
  panel(`<div class="hatch open" style="--c:${win ? '#ffd23f' : '#8fd8ff'}"><div class="rays"></div><h1>${win ? 'You win!' : 'So close!'}</h1><p>${html}</p><div class="row"><button class="big" data-do="again">Fight again</button><button class="alt" data-do="leave">Leave</button></div></div>`, { cls: 'center', noClose: true, on: { again: () => { closePanel(); game.arena(); }, leave: () => { closePanel(); game.leaveArena(); } } });
}

// ---------- settings ----------
export function settings() {
  const o = G.save.opt, sl = (k, l) => `<label class="sl">${l}<input type="range" min="0" max="1" step=".05" value="${o[k]}" data-v="${k}"></label>`;
  const touch = document.body.classList.contains('touch');
  panel(`<h2>Paused</h2><div class="scroll set">${sl('music', 'Music')}${sl('sfx', 'Sounds')}
    <h3>How to play</h3><p class="how">${touch ? 'Move with your left thumb. Drag on the right side to look around, and pinch there to zoom.' : `<kbd>W A S D</kbd> or arrows move · drag to look · scroll to zoom<br><kbd>Click</kbd> or <kbd>F</kbd> sword · <kbd>R</kbd> <kbd>O</kbd> abilities · <kbd>Q</kbd> ultimate · <kbd>B</kbd> sword move<br><kbd>Space</kbd> jump · <kbd>Shift</kbd> crouch · <kbd>E</kbd> talk or open · <kbd>1 2 3</kbd> turn into a teammate · <kbd>C</kbd> change creature`}</p>
    <p class="how">Crouch to sneak past enemies. Jump over ground slams. When you see <b>!</b> an attack is coming!</p>
    <p class="how">The game saves by itself on this device.</p>
    <div class="row">${G.arena ? '<button class="alt" data-do="leave">Leave the arena</button>' : ''}<button class="big" data-do="close">Keep playing</button></div><div class="row"><button class="link" data-do="reset">Start over from the beginning</button></div></div>`,
  { on: { leave: () => { closePanel(); game.leaveArena(); }, reset: () => panel(`<h2>Start over?</h2><p>This erases all your creatures, coins, swords and levels on this device. You cannot get them back.</p><div class="row"><button class="big" data-do="back">No, keep my game</button><button class="alt danger" data-do="yes">Yes, erase it</button></div>`, { on: { back: settings, yes: () => { wipe(); location.reload(); } } }) } });
  document.querySelectorAll('#panel [data-v]').forEach(i => i.addEventListener('input', () => { o[i.dataset.v] = vol[i.dataset.v] = +i.value; setVol(); }));
}
export function bossWon(html) { panel(`<div class="hatch open" style="--c:#ffd23f"><div class="rays"></div><h1>You beat ${BOSS.name}!</h1>${html}<p>${BOSS.name} will be back in 5 minutes.</p><div class="row"><button class="big" data-do="close">Hooray!</button></div></div>`, { cls: 'center' }); }
