// The one shared "brain" of the game, plus saving and loading.
import { CBY, RAR, SWBY, TEAM_SIZE, playerHp, playerAtk } from './data.js';

const KEY = 'creatures-of-mysteria-v1';
const fresh = () => ({
  v: 1, lvl: 1, xp: 0, coins: 0, mini: 0, sparks: 0, items: {}, swords: ['stick'], sword: 'stick',
  owned: {}, team: [], active: 0, hp: {}, safe: 'beach', bossAt: 0, bossWins: 0, wins: 0, kills: 0, seen: {},
  opt: { music: .5, sfx: .8 },
});

export const G = {
  save: fresh(), playing: false, paused: true, time: 0, zone: 'beach', arena: null,
  P: null, enemies: [], shots: [], zones: [], drops: [], chests: [], npcs: [], boss: null, ult: 0,
};

let canSave = true;
export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (!d || d.v !== 1) return false;
    const f = fresh();
    G.save = { ...f, ...d, opt: { ...f.opt, ...d.opt } };
    const S = G.save;
    // forget anything this version of the game does not know
    for (const id in S.owned) if (!CBY[id]) delete S.owned[id];
    S.team = S.team.filter(id => S.owned[id]).slice(0, TEAM_SIZE);
    S.swords = S.swords.filter(id => SWBY[id]); if (!S.swords.includes(S.sword)) S.sword = 'stick';
    if (!S.team.length && Object.keys(S.owned).length) S.team = [Object.keys(S.owned)[0]];
    if (!S.team[S.active]) S.active = 0;
    return Object.keys(S.owned).length > 0;
  } catch { return false; }
}
export function store() {
  if (!canSave) return;
  try { localStorage.setItem(KEY, JSON.stringify(G.save)); } catch { /* private browsing: the game still works, it just cannot save */ }
}
export function wipe() { canSave = false; try { localStorage.removeItem(KEY); } catch { /* nothing to remove */ } }

export const starBoost = id => 1 + .05 * (G.save.owned[id]?.stars || 0);
export const maxHp = id => Math.round(playerHp(G.save.lvl) * (id ? Math.sqrt(RAR[CBY[id].rar].mult) * starBoost(id) : 1));
export const atkOf = id => playerAtk(G.save.lvl) * (id ? RAR[CBY[id].rar].mult * starBoost(id) : .8);
export const activeId = () => G.save.team[G.save.active];
export const hpOf = id => Math.min(maxHp(id), G.save.hp[id] ?? maxHp(id));
export const healTeam = () => { for (const id in G.save.owned) G.save.hp[id] = maxHp(id); };
