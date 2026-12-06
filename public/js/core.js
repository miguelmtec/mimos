'use strict';
// VICE PAWS — core: namespace, utils, save, assets, input
(function () {
const VP = window.VP = { TILE: 48 };
const U = VP.U = {
  clamp: (v, a, b) => v < a ? a : v > b ? b : v,
  lerp: (a, b, t) => a + (b - a) * t,
  rand: (a, b) => a + Math.random() * (b - a),
  pick: a => a[(Math.random() * a.length) | 0],
  d2: (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; },
  dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  angDiff: (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; },
  rng(seed) {
    let s = (seed >>> 0) || 1;
    const f = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    f.int = (a, b) => a + Math.floor(f() * (b - a + 1));
    f.pick = a => a[Math.floor(f() * a.length)];
    f.range = (a, b) => a + f() * (b - a);
    f.shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    return f;
  },
  fmtTime: s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); },
};

// ---------- storage (always try/catch: Instagram in-app browser can block it) ----------
const ls = VP.ls = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } },
};
const SKEY = 'vp_save_v4';
const fresh = () => ({ unlocked: 1, stars: {}, best: {}, lives: 3, cash: 0, bonus: {}, name: '', pos: null, avatar: null });
let S = null;
try { S = JSON.parse(ls.get(SKEY)); } catch (e) { S = null; }
if (!S || typeof S !== 'object' || !S.stars) S = fresh();
VP.S = S;
VP.persist = keepTs => { if (!keepTs) VP.S.ts = Date.now(); ls.set(SKEY, JSON.stringify(VP.S)); };
VP.resetSave = () => { VP.S = S = fresh(); VP.persist(); };
VP.totalStars = () => Object.values(VP.S.stars).reduce((a, b) => a + b, 0);
VP.totalScore = () => Object.values(VP.S.best).reduce((a, b) => a + b, 0);
VP.maxLevel = () => Object.keys(VP.S.stars).reduce((a, b) => Math.max(a, +b), 0);

// ---------- optional art slots (public/assets/manifest.json) ----------
// Every key has a built-in fallback, so missing files never break the game.
const A = VP.Assets = {
  defaults: { title_bg: null, share: null, portrait_mimo: null, portrait_mimosa: null, portrait_morticia: null, boss_1: null, boss_5: null, shop_vip: null, shop_season: null, shop_apoio: null },
  url: {}, img: {},
  get(k) { return A.url[k] || null; },
  image(k) { const i = A.img[k]; return i && i.complete && i.naturalWidth ? i : null; },
  _set(k, u) {
    if (!u) return;
    const i = new Image();
    i.onload = () => { A.url[k] = u; A.img[k] = i; if (A.onchange) A.onchange(k); };
    i.src = u;
  },
  load() {
    for (const k in A.defaults) A._set(k, A.defaults[k]);
    try {
      fetch('assets/manifest.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(m => {
        if (!m) return;
        for (const k in m) if (typeof m[k] === 'string' && k[0] !== '_' && /^[\w./-]+$/.test(m[k]) && !m[k].includes('..')) A._set(k, 'assets/' + m[k]);
      }).catch(() => {});
    } catch (e) { /* offline */ }
  },
};

// ---------- input ----------
const I = VP.I = {
  keys: {}, touch: false, useMouse: false,
  mx: 0, my: 0, attack: false, aim: null, yaw: -Math.PI / 2, mw: null, look: 0, bot: null,
  pressed: { jump: false, lock: false, p0: false, p1: false, p2: false, p3: false, ctx: false, pause: false, sw: -1, cycle: false, emote: false },
  run: false, runT: false, aimStick: false, shotEv: null, rmbMoved: false,
  ctxHeld: false,
  mouse: { x: 0, y: 0, down: false },
  stick: { id: -1, ox: 0, oy: 0, x: 0, y: 0 },
  lk: { id: -1, x: 0 }, lookT: -1e9, moved: false, // touch camera swipe (right side of the screen) · last manual look · has the player moved or looked yet (first-time hint)
  atk: { id: -1, ox: 0, oy: 0, x: 0, y: 0 },
  held: {}, // button id -> pointer id
  enabled: false,
};
try { I.touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window; } catch (e) { I.touch = false; }
// Space = attack (held) · Shift = jump · Ctrl / Alt = run (held) · Z X C V = the four powers · Tab or right click = lock-on (shooters)
// 1 2 3 or Q = switch cats · E F R = action · 7 8 9 0 = emotes · P / Esc = pause · M = mute. Arrows and WASD walk.
const KEYMAP = { shift: 'jump', e: 'ctx', r: 'ctx', f: 'ctx', z: 'p0', x: 'p1', c: 'p2', v: 'p3', tab: 'lock' };
const EMOTE_KEYS = { 7: 'miau', 8: 'dance', 9: 'sit', 0: 'wave' };
// the key as a name that does not change with Shift (Shift+1 is "!"): digits come from the physical key
const keyName = e => { const c = e.code || ''; if (/^Digit\d$/.test(c)) return c.slice(5); return (e.key || '').toLowerCase(); };
addEventListener('keydown', e => {
  const k = keyName(e);
  if (e.target && e.target.tagName === 'INPUT') return;
  if (I.enabled && [' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
  if (e.repeat) return;
  I.keys[k] = true;
  if (KEYMAP[k]) I.pressed[KEYMAP[k]] = true;
  if (k === '1' || k === '2' || k === '3') I.pressed.sw = +k - 1;
  if (k === 'q') I.pressed.cycle = true;
  if (EMOTE_KEYS[k]) I.pressed.emote = EMOTE_KEYS[k];
  if (k === 'p' || k === 'escape') I.pressed.pause = true;
  if (k === 'm' && VP.Audio) VP.Audio.toggleMute();
});
addEventListener('keyup', e => { I.keys[keyName(e)] = false; });
addEventListener('blur', () => { I.keys = {}; I.mouse.down = false; });

// iOS WebViews ignore user-scalable=no and touch-action in places: stop pinch-zoom, rubber-banding and the long-press menu by hand (menus and text fields keep working)
{
  const keep = t => !!(t && t.closest && t.closest('.screen,.sheet,.lf-scroll,.obox,.wdgrid,input,textarea,select,[contenteditable]'));
  for (const g of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(g, e => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', e => { if (e.touches && e.touches.length > 1) e.preventDefault(); else if (!keep(e.target)) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', e => { if (!(e.target && e.target.closest && e.target.closest('input,textarea'))) e.preventDefault(); });
}
I.LOOK_SENS = 0.0075; // radians of camera yaw per pixel of swipe (about 0.43 degrees: a thumb swipe across half a phone turns ~80 degrees)
I.bind = function (cv) {
  const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => {
    if (!I.enabled) return;
    e.preventDefault();
    if (VP.Audio) VP.Audio.unlock();
    const p = pos(e), isTouch = e.pointerType !== 'mouse';
    I.touch = isTouch; I.useMouse = !isTouch;
    try { cv.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
    const hit = VP.HUD ? VP.HUD.hit(p.x, p.y) : null;
    if (hit) {
      if (hit === 'atk') { I.atk.id = e.pointerId; I.atk.t0 = performance.now(); I.atk.ox = I.atk.x = p.x; I.atk.oy = I.atk.y = p.y; }
      else if (hit === 'pause') I.pressed.pause = true;
      else if (hit === 'run') I.runT = !I.runT;
      else if (hit === 'emo') { VP.HUD.pop = null; VP.HUD.emoOpen = VP.HUD.emoOpen > 0 ? 0 : 6; }
      else if (hit === 'pw' || hit === 'invx') { const id = hit === 'pw' ? 'pw' : 'inv'; VP.HUD.emoOpen = 0; VP.HUD.setPop(VP.HUD.pop === id ? null : id); }
      else if (hit.slice(0, 3) === 'em_') { I.pressed.emote = hit.slice(3); VP.HUD.emoOpen = 0; }
      else if (hit.slice(0, 3) === 'on_') { if (VP.Online) VP.Online.hudTap(hit); }
      else if (hit.length === 2 && hit[0] === 'c') I.pressed.sw = +hit[1];
      else { I.pressed[hit] = true; I.held[hit] = e.pointerId; if (VP.HUD && VP.HUD.pop && /^(p[0-3]|q[0-2]|acts|invopen)$/.test(hit)) VP.HUD.pop = null; }
      return;
    }
    if (VP.HUD && isTouch) { VP.HUD.pop = null; VP.HUD.emoOpen = 0; } // a tap on the empty scene folds the power / item / emote menus
    if (!isTouch) {
      if (e.button === 2) { I.rmb = true; I.lastX = p.x; I.rmbMoved = false; I.rmbX0 = p.x; } else I.mouse.down = true;
      I.mouse.x = p.x; I.mouse.y = p.y; return;
    }
    // left side: floating move stick · anywhere else on the empty scene: swipe to look around. Attacking is only the ATACAR button, so a swipe never fires.
    if (p.x < cv.clientWidth * 0.55 && I.stick.id < 0) { I.stick.id = e.pointerId; I.stick.ox = I.stick.x = p.x; I.stick.oy = I.stick.y = p.y; }
    else if (I.lk.id < 0) { I.lk.id = e.pointerId; I.lk.x = p.x; }
  });
  cv.addEventListener('pointermove', e => {
    const p = pos(e);
    if (e.pointerType === 'mouse') { I.mouse.x = p.x; I.mouse.y = p.y; I.useMouse = true; if (I.rmb) { I.look += (p.x - I.lastX) * 0.008; I.lastX = p.x; if (Math.abs(p.x - I.rmbX0) > 6) I.rmbMoved = true; } }
    if (e.pointerId === I.stick.id) { I.stick.x = p.x; I.stick.y = p.y; }
    if (e.pointerId === I.lk.id) { const dx = p.x - I.lk.x; I.lk.x = p.x; if (dx) { I.look += dx * I.LOOK_SENS; I.lookT = performance.now(); if (Math.abs(dx) > 0.5) I.moved = true; } }
    if (e.pointerId === I.atk.id) { I.atk.x = p.x; I.atk.y = p.y; }
  });
  const up = e => {
    if (e.pointerId === I.stick.id) I.stick.id = -1;
    if (e.pointerId === I.lk.id) I.lk.id = -1;
    if (e.pointerId === I.atk.id) { if (I.aimStick && I.touch && !I.atk.auto) { const dr = Math.hypot(I.atk.x - I.atk.ox, I.atk.y - I.atk.oy) > 16; I.shotEv = { aim: dr ? I.aim : null }; } I.atk.id = -1; I.atk.auto = false; } // shooters on touch: release fires
    for (const k in I.held) if (I.held[k] === e.pointerId) delete I.held[k];
    if (e.pointerType === 'mouse') { if (I.rmb && !I.rmbMoved && e.button === 2) I.pressed.lock = true; I.mouse.down = false; I.rmb = false; }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
};
I.reset = function () {
  I.stick.id = I.atk.id = I.lk.id = -1; I.held = {}; I.mouse.down = false; I.keys = {};
  const p = I.pressed; p.jump = p.lock = p.p0 = p.p1 = p.p2 = p.p3 = p.ctx = p.pause = p.cycle = p.emote = false; p.sw = -1; I.run = I.runT = false; I.shotEv = null;
};
// Called once per frame: resolves all devices into one state.
I.poll = function () {
  if (I.bot) return I.bot();
  const k = I.keys;
  let mx = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0);
  let my = (k.s || k.arrowdown ? 1 : 0) - (k.w || k.arrowup ? 1 : 0);
  if (I.stick.id >= 0) {
    const dx = I.stick.x - I.stick.ox, dy = I.stick.y - I.stick.oy, d = Math.hypot(dx, dy), R = 52;
    if (d > 8) { const m = Math.min(1, d / R); mx = dx / d * m; my = dy / d * m; if (d > 14) I.moved = true; }
    if (d > R) { I.stick.ox = I.stick.x - dx / d * R; I.stick.oy = I.stick.y - dy / d * R; }
  }
  const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  I.rawx = mx; I.rawy = my;
  // camera-relative -> world (yaw = angle the camera looks along, in world x/y)
  const yaw = I.yaw, fx = Math.cos(yaw), fy = Math.sin(yaw);
  I.mx = fx * -my - fy * mx; I.my = fy * -my + fx * mx;
  I.run = !!(k.control || k.alt);
  { const a = I.atk, drag = a.id >= 0 && Math.hypot(a.x - a.ox, a.y - a.oy) > 16; a.auto = !!(a.id >= 0 && I.aimStick && I.touch && !drag && performance.now() - (a.t0 || 0) > 350); // shooters on touch: a long press without dragging keeps shooting at the auto-target
  I.attack = (a.id >= 0 && !(I.aimStick && I.touch)) || a.auto || I.mouse.down || !!k[' '] || !!k.j || !!k.k; }
  I.aim = null;
  if (I.atk.id >= 0) {
    const dx = I.atk.x - I.atk.ox, dy = I.atk.y - I.atk.oy;
    if (Math.hypot(dx, dy) > 16) I.aim = Math.atan2(fy * -dy + fx * dx, fx * -dy - fy * dx);
  }
  I.ctxHeld = !!(k.e || k.r || k.f || I.held.ctx !== undefined);
};
// Haptic feedback on hits (Android browsers; iOS has no navigator.vibrate and simply ignores this). Off in Settings.
VP.haptic = function (ms, gap) {
  try {
    if (!I.touch || I.bot || !navigator.vibrate || VP.ls.get('vp_haptic') === '0') return false;
    const now = performance.now(); if (now - (VP._hapT || 0) < (gap || 70)) return false; // rapid fire must not turn into a constant buzz
    VP._hapT = now; navigator.vibrate(ms); VP.haptics = (VP.haptics || 0) + 1; return true;
  } catch (e) { return false; }
};
I.take = function (name) { const v = I.pressed[name]; I.pressed[name] = name === 'sw' ? -1 : false; return v; };
})();
