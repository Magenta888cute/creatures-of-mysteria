// All music and sounds are made here with code, so there are no sound files to load.
let ac, master, musicBus, sfxBus, noiseBuf, step = 0, nextT = 0, song = 'beach', fight = 0;
export const vol = { music: .5, sfx: .8 };

export function unlock() {
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A();
    master = ac.createDynamicsCompressor(); master.connect(ac.destination);
    musicBus = ac.createGain(); sfxBus = ac.createGain(); musicBus.connect(master); sfxBus.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * .6, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setVol(); nextT = ac.currentTime + .1; setInterval(tick, 80);
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
export function setVol() { if (ac) { musicBus.gain.value = vol.music * .5; sfxBus.gain.value = vol.sfx * .8; } }
export function suspend(on) { if (ac) on ? ac.suspend() : ac.resume().catch(() => {}); }
export const setSong = z => { song = z; };
export const setFight = v => { fight = v; };

const hz = n => 440 * Math.pow(2, (n - 69) / 12);
function tone(n, t, len, type, g, bus, slide) {
  const o = ac.createOscillator(), v = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(hz(n), t); if (slide) o.frequency.exponentialRampToValueAtTime(hz(n + slide), t + len);
  v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + .012); v.gain.exponentialRampToValueAtTime(.0008, t + len);
  o.connect(v); v.connect(bus); o.start(t); o.stop(t + len + .03);
}
function noise(t, len, g, f, bus, f2) {
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain();
  s.buffer = noiseBuf; b.type = 'bandpass'; b.Q.value = .9; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + len);
  v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0008, t + len);
  s.connect(b); b.connect(v); v.connect(bus); s.start(t); s.stop(t + len);
}

// Each place has its own tune: chords (4 bars), a melody pattern, and a speed
const M = {
  beach:   { bpm: 104, ch: [[60, 64, 67], [65, 69, 72], [57, 60, 64], [67, 71, 74]], mel: [0, -1, 2, 1, -1, 2, 4, -1, 3, -1, 2, 1, 0, -1, -1, 1], lead: 'triangle' },
  meadow:  { bpm: 116, ch: [[62, 66, 69], [67, 71, 74], [59, 62, 66], [69, 73, 76]], mel: [2, -1, 1, 2, 4, -1, 2, -1, 1, -1, 0, 1, 2, -1, 1, -1], lead: 'triangle' },
  forest:  { bpm: 96, ch: [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]], mel: [0, -1, -1, 2, -1, 1, -1, -1, 3, -1, 2, -1, 1, -1, -1, -1], lead: 'sine' },
  vale:    { bpm: 92, ch: [[65, 69, 72], [60, 64, 67], [62, 65, 69], [58, 62, 65]], mel: [4, -1, 3, -1, 2, -1, -1, 1, 2, -1, -1, 0, 1, -1, -1, -1], lead: 'triangle' },
  islands: { bpm: 108, ch: [[64, 68, 71], [61, 64, 68], [57, 61, 64], [59, 63, 66]], mel: [0, 2, 4, 2, 3, -1, 2, -1, 0, 2, 4, 5, 4, -1, -1, 2], lead: 'sine' },
  arena:   { bpm: 138, ch: [[57, 60, 64], [57, 60, 64], [53, 57, 60], [55, 59, 62]], mel: [0, 0, 2, -1, 0, -1, 3, 2, 0, 0, 2, -1, 4, 3, 2, -1], lead: 'square' },
};
function tick() {
  if (ac.state !== 'running') return;
  if (nextT < ac.currentTime - .5) nextT = ac.currentTime + .05;
  while (nextT < ac.currentTime + .22) {
    const s = M[song] || M.beach, bar = Math.floor(step / 16) % 4, i = step % 16, ch = s.ch[bar], t = nextT;
    const loud = fight || song === 'arena';
    if (i % 8 === 0) tone(ch[0] - 24, t, .5, 'triangle', .3, musicBus);
    if (loud && i % 4 === 2) tone(ch[0] - 12, t, .16, 'triangle', .2, musicBus);
    if (i === 0) ch.forEach(n => tone(n - 12, t, 1.9, 'sine', .07, musicBus));
    const m = s.mel[(i + (bar === 3 ? 4 : 0)) % 16];
    if (m >= 0) { const n = ch[m % 3] + 12 * Math.floor(m / 3) + 12; tone(n, t, .38, s.lead, s.lead === 'square' ? .035 : .1, musicBus); }
    if (i % 4 === 2) noise(t, .05, .05, 7000, musicBus);
    if (loud) { if (i % 8 === 0) tone(38, t, .16, 'sine', .4, musicBus, -14); if (i % 8 === 4) noise(t, .13, .14, 1800, musicBus); }
    nextT += 60 / s.bpm / 4 * (i % 2 ? .94 : 1.06); step++;
  }
}

export function sfx(name) {
  if (!ac || ac.state !== 'running' || !vol.sfx) return;
  const t = ac.currentTime, b = sfxBus;
  switch (name) {
    case 'swing': noise(t, .13, .22, 900, b, 2600); break;
    case 'hit': tone(52, t, .11, 'square', .1, b, -10); noise(t, .08, .3, 1500, b); break;
    case 'super': tone(76, t, .1, 'square', .08, b); tone(83, t + .06, .16, 'square', .08, b); noise(t, .1, .3, 2000, b); break;
    case 'hurt': tone(55, t, .2, 'sawtooth', .12, b, -9); break;
    case 'jump': tone(62, t, .16, 'sine', .22, b, 10); break;
    case 'fire': noise(t, .35, .4, 600, b, 200); tone(48, t, .25, 'sawtooth', .06, b, -8); break;
    case 'water': tone(70, t, .14, 'sine', .2, b, 9); tone(74, t + .09, .14, 'sine', .18, b, 9); break;
    case 'leaf': [79, 83, 86].forEach((n, i) => tone(n, t + i * .05, .18, 'triangle', .13, b)); break;
    case 'wind': noise(t, .4, .5, 500, b, 2400); break;
    case 'light': [76, 80, 83, 88].forEach((n, i) => tone(n, t + i * .045, .25, 'sine', .13, b)); break;
    case 'heal': [72, 76, 79, 84].forEach((n, i) => tone(n, t + i * .07, .3, 'sine', .16, b)); break;
    case 'ult': [60, 64, 67, 72, 76].forEach((n, i) => tone(n, t + i * .05, .5, 'sawtooth', .07, b)); noise(t + .1, .5, .4, 400, b, 3000); break;
    case 'coin': tone(88, t, .07, 'square', .05, b); tone(93, t + .06, .14, 'square', .05, b); break;
    case 'pop': tone(60, t, .12, 'sine', .3, b, 16); noise(t, .08, .15, 2500, b); break;
    case 'alert': tone(81, t, .09, 'square', .06, b); break;
    case 'warn': tone(57, t, .3, 'sawtooth', .1, b, 5); break;
    case 'boom': tone(40, t, .5, 'sine', .5, b, -14); noise(t, .4, .5, 220, b, 80); break;
    case 'level': [67, 71, 74, 79, 83, 86].forEach((n, i) => tone(n, t + i * .08, .4, 'triangle', .2, b)); break;
    case 'chest': [64, 69, 73, 76, 81].forEach((n, i) => tone(n, t + i * .09, .35, 'triangle', .18, b)); break;
    case 'wobble': tone(50, t, .12, 'triangle', .3, b, 4); break;
    case 'hatch': noise(t, .15, .4, 3000, b); [72, 76, 79, 84, 88].forEach((n, i) => tone(n, t + .12 + i * .07, .5, 'triangle', .18, b)); break;
    case 'forge': [0, .22, .44].forEach(d => { tone(86, t + d, .3, 'square', .06, b); noise(t + d, .06, .4, 4000, b); }); break;
    case 'faint': [64, 60, 55, 48].forEach((n, i) => tone(n, t + i * .13, .28, 'triangle', .18, b)); break;
    case 'swap': tone(67, t, .1, 'triangle', .2, b, 7); tone(79, t + .08, .15, 'triangle', .18, b); break;
    case 'tap': tone(76, t, .05, 'triangle', .12, b); break;
    case 'no': tone(52, t, .12, 'square', .05, b); tone(49, t + .1, .16, 'square', .05, b); break;
    case 'win': [67, 67, 67, 72, 76, 79, 84].forEach((n, i) => tone(n, t + [0, .1, .2, .3, .45, .6, .75][i], .4, 'triangle', .22, b)); break;
  }
}
