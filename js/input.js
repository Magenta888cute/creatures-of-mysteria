// Turns fingers, mouse and keyboard into moves.
export const In = { x: 0, y: 0, crouch: false, lookX: 0, lookY: 0, zoom: 0, press: {}, looking: 0 };
const keys = new Set();
const KEY = { KeyR: 'a1', KeyO: 'a2', KeyQ: 'ult', KeyE: 'use', KeyB: 'swordab', KeyF: 'attack', Digit1: 't0', Digit2: 't1', Digit3: 't2', KeyC: 'team', Escape: 'esc', Space: 'jump' };
let crouchTap = false;

export function initInput(canvas, act, isPlaying) {
  const setTouch = on => document.body.classList.toggle('touch', on);
  setTouch(matchMedia('(pointer: coarse)').matches);
  addEventListener('touchstart', () => setTouch(true), { passive: true });

  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.matches?.('input')) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && isPlaying()) e.preventDefault();
    if (/^(Key|Arrow|Space|Shift)/.test(e.code)) setTouch(false);
    keys.add(e.code);
    if (!e.repeat && KEY[e.code]) act(KEY[e.code]);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  // buttons on the screen
  document.querySelectorAll('[data-act]').forEach(b => {
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); b.classList.add('down');
      if (b.dataset.act === 'crouch') { crouchTap = !crouchTap; b.classList.toggle('on', crouchTap); } else act(b.dataset.act);
    });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => b.classList.remove('down'));
  });

  // left thumb = joystick, anywhere else = look around, two looking fingers = zoom
  const stick = document.getElementById('stick'), knob = stick.firstElementChild, ptr = new Map(); let joy = null, pinch = 0;
  const home = () => { stick.style.left = stick.style.top = ''; knob.style.transform = ''; stick.classList.remove('live'); };
  canvas.addEventListener('pointerdown', e => {
    if (!isPlaying()) return; canvas.setPointerCapture?.(e.pointerId);
    const touch = e.pointerType !== 'mouse';
    if (touch && !joy && e.clientX < innerWidth * .45 && e.clientY > innerHeight * .3) { joy = { id: e.pointerId, x: e.clientX, y: e.clientY }; stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; stick.classList.add('live'); return; }
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), touch }); pinch = 0;
  });
  canvas.addEventListener('pointermove', e => {
    if (joy?.id === e.pointerId) { let dx = e.clientX - joy.x, dy = e.clientY - joy.y; const d = Math.hypot(dx, dy), m = 52; if (d > m) { dx *= m / d; dy *= m / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; const k = Math.min(1, d / m); if (k < .16) joy.vx = joy.vy = 0; else { joy.vx = dx / m; joy.vy = dy / m; } return; }
    const p = ptr.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptr.size >= 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) In.zoom += (pinch - d) * .03; pinch = d; return; }
    const k = p.touch ? .0065 : .005; In.lookX -= dx * k; In.lookY += dy * k; In.looking = performance.now();
  });
  const up = e => {
    if (joy?.id === e.pointerId) { joy = null; home(); }
    const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); pinch = 0;
    if (p && !p.touch && e.type === 'pointerup' && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 6 && performance.now() - p.t < 350) act('attack');
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); In.zoom += Math.sign(e.deltaY) * Math.min(1.2, Math.abs(e.deltaY) * .02); }, { passive: false });
  for (const n of ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick']) document.addEventListener(n, e => e.preventDefault());
  document.addEventListener('touchmove', e => { if (!e.target.closest?.('.scroll')) e.preventDefault(); }, { passive: false });

  In.read = () => {
    let x = 0, y = 0; const h = (...c) => c.some(k => keys.has(k));
    if (h('KeyA', 'ArrowLeft')) x--; if (h('KeyD', 'ArrowRight')) x++; if (h('KeyW', 'ArrowUp')) y--; if (h('KeyS', 'ArrowDown')) y++;
    const l = Math.hypot(x, y) || 1; x /= l; y /= l;
    if (joy) { x = joy.vx || 0; y = joy.vy || 0; }
    In.x = x; In.y = y; In.crouch = crouchTap || h('ShiftLeft', 'ShiftRight'); In.jumpHeld = h('Space');
  };
  In.clear = () => { keys.clear(); joy = null; ptr.clear(); home(); In.x = In.y = 0; };
}
