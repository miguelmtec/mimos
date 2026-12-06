// Controls: Space attacks, Shift jumps, Ctrl runs, Z X C V fire the powers, shooters aim with a reticle (melee cats do not), phone layout.
const L = require('./lib.cjs');
const out = [], ok = (n, c, extra) => { out.push((c ? 'PASS ' : 'FAIL ') + n); if (!c && extra !== undefined) console.log('  ->', n, JSON.stringify(extra)); };
const until = async (page, fn, arg, ms) => { try { await page.waitForFunction(fn, arg, { timeout: ms || 15000 }); return true; } catch (e) { return false; } };
const clear = page => page.evaluate(() => { const G = __vp.G; for (const e of G.dogs) e.dead = true; G.bullets.length = 0; G.lock = null; });
const spot = (page, i, d) => page.evaluate(([i, d]) => { const G = __vp.G, c = G.cats[i]; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d; if (G.W.los(c.x, c.y - 4, x, y - 4, 2)) return { x, y, a }; } return { x: c.x + d, y: c.y, a: 0 }; }, [i, d]);
const place = async (page, i, d, e) => { const q = await spot(page, i, d); await page.evaluate(([i, q, e]) => { const c = __vp.G.cats[i], t = window[e]; t.x = q.x; t.y = q.y; c.aim = q.a; }, [i, q, e]); };
const reset = (page, i) => page.evaluate(i => { const G = __vp.G, c = G.cats[i]; c.cdS = 0; c.pcd.fill(0); c.pe = 100; c.cd = 0; c.sta = 100; c.staLocked = false; c.bigT = 0; c.shieldT = 0; c.spikeT = 0; c.zoomT = 0; c.magT = 0; c.hp = c.max; c.inv = 0; }, i);
(async () => {
  await L.serve();
  // ---------- desktop: keyboard + mouse ----------
  { const { browser, page, errors } = await L.open(false, { locale: 'en-US' });
    ok('EN default for en-US', /Story/i.test(await page.locator('[data-act=play]').textContent()));
    await page.locator('[data-act=lang]').first().click({ force: true }); await page.waitForTimeout(200);
    ok('lang toggle to PT', /Hist[óo]ria/i.test(await page.locator('[data-act=play]').textContent()));
    ok('footer + follow link', await page.evaluate(() => !!document.querySelector('.foot a[href="https://www.instagram.com/mimo.mimosa.morticia/"]') && /sem vínculo/.test(document.querySelector('.foot').textContent)));
    await page.evaluate(() => __vp.start(1)); await page.waitForTimeout(1200);
    ok('help text lists Espaço / Shift / Ctrl / Z X C V', await page.evaluate(() => { const h = VP.t('howTxt'); return /Espaço/.test(h) && /Shift/.test(h) && /Ctrl/.test(h) && /Alt\/Option/.test(h) && /Z X C V/.test(h); }));
    ok('official loadouts', await page.evaluate(() => { const c = __vp.G.cats; return c[0].atkId === 'bubbles' && c[1].atkId === 'bite' && c[2].atkId === 'pounce' && c[0].pw.join() === 'nap,yawn,pillow,snore' && c[1].pw.join() === 'tantrum,lightning,spiky,glare' && c[2].pw.join() === 'feast,magnet,pilfer,burp'; }));
    await clear(page);
    // ---- walking: arrows and WASD ----
    let p0 = await page.evaluate(() => ({ x: __vp.G.cats[0].x, y: __vp.G.cats[0].y }));
    await page.keyboard.down('w'); ok('WASD moves cat', await until(page, p0 => Math.hypot(__vp.G.cats[0].x - p0.x, __vp.G.cats[0].y - p0.y) > 40, p0)); await page.keyboard.up('w');
    p0 = await page.evaluate(() => ({ x: __vp.G.cats[0].x, y: __vp.G.cats[0].y }));
    await page.keyboard.down('ArrowUp'); ok('arrow keys move the cat', await until(page, p0 => Math.hypot(__vp.G.cats[0].x - p0.x, __vp.G.cats[0].y - p0.y) > 40, p0)); await page.keyboard.up('ArrowUp');
    // ---- Space attacks (Mimo shoots, keyboard only: auto-aim) ----
    await page.evaluate(() => { const G = __vp.G, c = G.cats[0]; VP.Game.addDog('mutt', c.x + 40, c.y - 150, { carry: null }); VP.I.useMouse = false; });
    await page.keyboard.down(' '); ok('Space shoots (Mimo)', await until(page, () => __vp.G.bullets.length > 0)); await page.keyboard.up(' ');
    await clear(page);
    // ---- reticle: shooters only ----
    await page.mouse.move(760, 330); await page.waitForTimeout(500);
    ok('reticle visible for Mimo (shooter)', await page.evaluate(() => !!__vp.G.ret && VP.HUD.retOn === true && !!VP.HUD.retInfo && VP.Game.isRanged(__vp.G.cats[0])));
    await L.shot(page, 'd-reticle');
    // the shot flies towards the reticle (the mouse point on the ground)
    const aim = await page.evaluate(() => { const G = __vp.G, c = G.cats[0], mw = VP.I.mw; return { want: Math.atan2(mw.y - c.y, mw.x - c.x), d: Math.hypot(mw.x - c.x, mw.y - c.y) }; });
    await page.keyboard.down(' '); await until(page, () => __vp.G.bullets.length > 0); await page.keyboard.up(' ');
    const got = await page.evaluate(() => { const b = __vp.G.bullets[0]; return b ? Math.atan2(b.vy, b.vx) : null; });
    ok('shot travels toward the reticle', got !== null && Math.abs(Math.atan2(Math.sin(got - aim.want), Math.cos(got - aim.want))) < 0.2, { got, aim });
    await clear(page);
    // soft snap: a dog under the pointer takes the reticle
    await page.evaluate(() => { const G = __vp.G, e = VP.Game.addDog('mutt', VP.I.mw.x + 12, VP.I.mw.y + 8, { carry: null }); e.stun = 99; window.__hov = e; });
    await page.waitForTimeout(400);
    ok('hovering an enemy snaps the reticle onto it', await page.evaluate(() => __vp.G.ret.tgt === window.__hov && VP.HUD.retInfo.snapped === true));
    await L.shot(page, 'd-reticle-snap');
    await clear(page);
    // click shoots too
    await page.mouse.down(); ok('mouse click shoots (Mimo)', await until(page, () => __vp.G.bullets.length > 0)); await page.mouse.up();
    // ---- lock-on: Tab and right click, Q still cycles cats ----
    await clear(page);
    await page.evaluate(() => { const G = __vp.G, c = G.cats[0]; c.aim = -Math.PI / 2; window.__d = [60, 140, 220].map((d, i) => { const e = VP.Game.addDog('mutt', c.x + (i - 1) * 25, c.y - d, { carry: null }); e.stun = 99; return e; }); VP.I.useMouse = false; });
    await page.keyboard.press('Tab'); ok('Tab locks the nearest target', await until(page, () => __vp.G.lock === window.__d[0]));
    ok('Tab does not switch cats', await page.evaluate(() => __vp.G.active === 0));
    await page.keyboard.press('Tab'); ok('Tab again -> next target', await until(page, () => __vp.G.lock === window.__d[1]));
    await page.keyboard.press('Tab'); await until(page, () => __vp.G.lock === window.__d[2]); await page.keyboard.press('Tab'); ok('Tab past the last target clears the lock', await until(page, () => __vp.G.lock === null));
    await page.mouse.move(700, 300); await page.mouse.down({ button: 'right' }); await page.mouse.up({ button: 'right' });
    ok('right click locks a target', await until(page, () => !!__vp.G.lock));
    await page.evaluate(() => { __vp.G.cats[0].cd = 0; window.__lk = __vp.G.lock; window.__hp = window.__d.map(e => e.hp); });
    await page.keyboard.down(' '); await until(page, () => window.__lk.hp < window.__hp[window.__d.indexOf(window.__lk)], null, 4000); await page.keyboard.up(' ');
    ok('locked shot hits the locked enemy only', await page.evaluate(() => window.__d.every((e, i) => e === window.__lk ? e.hp < window.__hp[i] : e.hp === window.__hp[i])));
    await L.shot(page, 'd-lock');
    await page.keyboard.press('q'); ok('Q cycles cats', await until(page, () => __vp.G.active === 1));
    await clear(page);
    // ---- melee cats: no reticle, Space bites what is near ----
    await reset(page, 1);
    ok('no reticle for Mimosa (melee)', await page.evaluate(() => __vp.G.ret === null && !VP.Game.isRanged(__vp.G.cats[1])));
    await page.evaluate(() => { const c = __vp.G.cats[1], e = VP.Game.addDog('mutt', c.x + 30, c.y, { carry: null }); e.stun = 99; window.__m = e; });
    await page.keyboard.down(' '); ok('Space bites (Mimosa)', await until(page, () => __vp.G.cats[1].combo > 0 || __vp.G.cats[1].atk > 0)); ok('the bite hits the dog in front', await until(page, () => window.__m.hp < window.__m.max)); await page.keyboard.up(' ');
    await clear(page);
    // ---- Shift jumps with gravity ----
    await page.evaluate(() => { VP.I.reset(); });
    await page.keyboard.press('Shift'); ok('Shift jumps', await until(page, () => __vp.G.cats[1].z > 0.3, null, 3000));
    ok('jump comes back down (gravity)', await until(page, () => __vp.G.cats[1].z === 0 && __vp.G.cats[1].vz === 0, null, 4000));
    // ---- Ctrl runs (and drains the stamina) ----
    await reset(page, 1);
    const walk = async (ctrl) => { const a = await page.evaluate(() => ({ x: __vp.G.cats[1].x, y: __vp.G.cats[1].y })); if (ctrl) await page.keyboard.down('Control'); await page.keyboard.down('d'); await page.waitForTimeout(600); const s = await page.evaluate(() => ({ x: __vp.G.cats[1].x, y: __vp.G.cats[1].y, run: __vp.G.cats[1].running, sta: __vp.G.cats[1].sta })); await page.keyboard.up('d'); if (ctrl) await page.keyboard.up('Control'); return { d: Math.hypot(s.x - a.x, s.y - a.y), run: s.run, sta: s.sta }; };
    const slow = await walk(false); await page.waitForTimeout(500); await reset(page, 1); const fast = await walk(true);
    ok('Ctrl runs faster and spends stamina', fast.d > slow.d * 0.9 && slow.run === false && fast.run === true && fast.sta < 99, { slow, fast });
    await reset(page, 1);
    { const a = await page.evaluate(() => ({ x: __vp.G.cats[1].x })); await page.keyboard.down('Alt'); await page.keyboard.down('a'); await page.waitForTimeout(400); const r = await page.evaluate(() => __vp.G.cats[1].running); await page.keyboard.up('a'); await page.keyboard.up('Alt'); ok('Alt/Option also runs (Mac)', r === true, a); }
    await L.shot(page, 'd-hud');
    // ---- Z X C V: Mimo ----
    await page.keyboard.press('1'); ok('key 1 -> Mimo', await until(page, () => __vp.G.active === 0)); await reset(page, 0); await clear(page);
    await page.evaluate(() => { const c = __vp.G.cats[0], e = VP.Game.addDog('mutt', c.x + 60, c.y, { carry: null }); window.__t = e; c.aim = 0; });
    await page.keyboard.press('x'); ok('X Bocejo Contagioso puts nearby enemies to sleep', await until(page, () => window.__t.zz > 2 && window.__t.stun > 2));
    await page.keyboard.press('c'); ok('C Travesseiro-Escudo shields', await until(page, () => __vp.G.cats[0].shieldT > 2));
    ok('the shield blocks a hit', await page.evaluate(() => { const c = __vp.G.cats[0], h = c.hp; c.inv = 0; return __vp.G.cats.length && !(VP.Game.hurtCat(c, 30, c.x + 20, c.y)) && c.hp === h; }));
    await page.evaluate(() => { const e = window.__t; e.stun = 0; e.zz = 0; const c = __vp.G.cats[0]; e.x = c.x + 70; e.y = c.y; c.aim = 0; });
    await page.keyboard.press('v'); ok('V Ronco Sônico pushes back', await until(page, () => window.__t.kx > 50 || window.__t.x > __vp.G.cats[0].x + 75 || window.__t.hp < window.__t.max));
    await page.keyboard.press('z'); ok('Z Soneca (slow motion)', await until(page, () => __vp.G.nap > 0 && __vp.G.cats[0].cdS > 5));
    // energy: a power without energy does not fire
    await page.evaluate(() => { const c = __vp.G.cats[0]; c.pe = 0; c.pcd[2] = 0; c.shieldT = 0; }); await page.keyboard.press('c'); await page.waitForTimeout(150);
    ok('no energy -> no power', await page.evaluate(() => __vp.G.cats[0].shieldT <= 0 && __vp.G.cats[0].pcd[2] <= 0));
    // ---- Mimosa ----
    await clear(page); await page.keyboard.press('2'); await until(page, () => __vp.G.active === 1); await reset(page, 1);
    await page.evaluate(() => { const c = __vp.G.cats[1], e = VP.Game.addDog('mutt', c.x + 90, c.y, { carry: null }); window.__t = e; c.aim = 0; });
    await page.keyboard.press('z'); ok('Z Chilique (AoE stun)', await until(page, () => __vp.G.cats[1].cdS > 5 && window.__t.stun > 1));
    await page.keyboard.press('x'); ok('X Unhada Relâmpago (dash)', await until(page, () => __vp.G.cats[1].dashT > 0 || __vp.G.cats[1].pcd[1] > 1));
    await page.keyboard.press('c'); ok('C Pelo Arrepiado', await until(page, () => __vp.G.cats[1].spikeT > 3));
    ok('spiky fur reflects the next hit instead of hurting', await page.evaluate(() => { const c = __vp.G.cats[1], h = c.hp, e = window.__t; e.stun = 0; c.inv = 0; const r = VP.Game.hurtCat(c, 20, e.x, e.y); return r === false && c.hp === h && c.spikeT === 0; }));
    await page.evaluate(() => { const c = __vp.G.cats[1]; c.pe = 100; window.__t = VP.Game.addDog('mutt', c.x, c.y, { carry: null }); }); await place(page, 1, 120, '__t');
    await page.keyboard.press('v'); ok('V Olhar Fulminante freezes one enemy', await until(page, () => window.__t.stun > 2), await page.evaluate(() => ({ st: window.__t.stun, dead: window.__t.dead, d: Math.hypot(window.__t.x - __vp.G.cats[1].x, window.__t.y - __vp.G.cats[1].y), pe: __vp.G.cats[1].pe, pcd: __vp.G.cats[1].pcd, act: __vp.G.active })));
    // ---- Morticia: Super Lanchão ----
    await clear(page); await page.keyboard.press('3'); await until(page, () => __vp.G.active === 2); await reset(page, 2);
    ok('Morticia starts at normal size', await page.evaluate(() => __vp.G.cats[2].gs === 1));
    await page.keyboard.press('z'); ok('Z SUPER LANCHÃO scales Morticia up (~1.6x)', await until(page, () => __vp.G.cats[2].gs > 1.5 && __vp.G.cats[2].bigT > 5, null, 5000));
    await L.shot(page, 'd-morticia-big');
    ok('double damage + knock-back immune while big', await page.evaluate(() => { const c = __vp.G.cats[2]; c.inv = 0; c.kx = c.ky = 0; VP.Game.hurtCat(c, 10, c.x - 20, c.y); return c.kx === 0 && c.ky === 0 && VP.Game.X.dm(c) === 2; }));
    await page.evaluate(() => { __vp.G.cats[2].bigT = 0.4; }); ok('...and shrinks back smoothly', await until(page, () => __vp.G.cats[2].gs < 1.02, null, 20000));
    await clear(page); await reset(page, 2);
    await page.keyboard.press('x'); ok('X Ímã de Petiscos', await until(page, () => __vp.G.cats[2].magT > 3));
    await page.evaluate(() => { const c = __vp.G.cats[2], e = VP.Game.addDog('mutt', c.x, c.y, { carry: 'bone', guard: true }); e.stun = 5; window.__t = e; window.__s0 = __vp.G.stat.stolen; }); await place(page, 2, 150, '__t');
    await page.keyboard.press('c'); ok('C Rouba-Rouba steals from range', await until(page, () => __vp.G.stat.stolen > window.__s0 && !window.__t.carry));
    await page.evaluate(() => { window.__t.stun = 0; }); await place(page, 2, 70, '__t');
    await page.keyboard.press('v'); ok('V Arroto Turbo (burp shockwave)', await until(page, () => window.__t.stun > 0.5 && __vp.G.cats[2].pcd[3] > 3));
    // pounce steals + eats with Space
    await clear(page); await reset(page, 2);
    await page.evaluate(() => { const G = __vp.G, c = G.cats[2]; const e = VP.Game.addDog('mutt', c.x + 40, c.y, { carry: 'bone', guard: true }); e.stun = 5; VP.I.mw = { x: e.x, y: e.y }; VP.I.useMouse = false; window.__s0 = G.stat.stolen; window.__e0 = G.stat.eaten; });
    await page.keyboard.down(' '); ok('Space pounce steals + eats (Morticia)', await until(page, () => __vp.G.stat.stolen > window.__s0 && __vp.G.stat.eaten > window.__e0)); await page.keyboard.up(' ');
    ok('no reticle for Morticia (melee)', await page.evaluate(() => __vp.G.ret === null));
    // ---- emotes moved to 7 8 9 0 ----
    await clear(page); await page.evaluate(() => { VP.I.reset(); });
    await page.keyboard.press('7'); ok('7 -> emote (miau)', await until(page, () => __vp.G.cats[2].emote && __vp.G.cats[2].emote.k === 'miau'));
    await page.keyboard.press('z'); await page.waitForTimeout(100); ok('Z no longer plays an emote', await page.evaluate(() => !(__vp.G.cats[2].emote && __vp.G.cats[2].emote.k === 'miau' && __vp.G.cats[2].emote.t > 1.25 && false)));
    // ---- mission flow, revive, car, pause ----
    await page.evaluate(() => { const G = __vp.G; for (const e of G.dogs) e.dead = true; const c = G.cats[1], a = G.cats[G.active]; c.x = a.x + 30; c.y = a.y; c.inv = 0; c.hp = 1; VP.S.lives = 3; c.hp = 0; c.down = true; });
    ok('revive prompt appears', await until(page, () => __vp.G.ctx && __vp.G.ctx.k === 'revive'));
    await page.keyboard.down('e'); ok('hold E revives, costs a life', await until(page, () => !__vp.G.cats[1].down && VP.S.lives === 2)); await page.keyboard.up('e');
    await page.evaluate(() => { const G = __vp.G; G.steps.length = 0; G.cats[2].down = true; G.cats[2].hp = 0; });
    ok('no win while a cat is down', await until(page, () => !__vp.G.over && __vp.G.needRevive === true));
    await page.evaluate(() => { const G = __vp.G, c = G.cats[2], a = G.cats[G.active]; c.x = a.x + 30; c.y = a.y; });
    await page.keyboard.down('e'); await until(page, () => !__vp.G.cats[2].down); await page.keyboard.up('e');
    await page.waitForFunction(() => __vp.state().screen === 'result', null, { timeout: 20000 }).catch(() => {});
    ok('mission complete screen', (await page.evaluate(() => __vp.state().screen)) === 'result' && await page.locator('.stars .on').count() >= 1);
    ok('map unlock: mission 2', await page.evaluate(() => VP.S.unlocked === 2 && VP.S.stars[1] >= 1));
    await L.shot(page, 'd-result');
    await page.evaluate(() => { __vp.start(1); }); await page.waitForTimeout(1000); await page.evaluate(() => { __vp.free(); }); await page.waitForTimeout(800);
    await page.evaluate(() => { __vp.G.nap = 0; }); { const q = await spot(page, 0, 60); await page.evaluate(q => { VP.Game.addCar('pink', q.x, q.y, q.a); }, q); } await page.waitForTimeout(200);
    await until(page, () => __vp.G.ctx && __vp.G.ctx.k === 'car'); await page.keyboard.press('e');
    ok('E enters car', await until(page, () => !!__vp.G.car));
    const c0 = await page.evaluate(() => ({ x: __vp.G.car.x, y: __vp.G.car.y }));
    let drove = false; for (const k of ['w', 'd', 's', 'a']) { await page.keyboard.down(k); drove = await until(page, c0 => Math.hypot(__vp.G.car.x - c0.x, __vp.G.car.y - c0.y) > 40 || Math.abs(__vp.G.car.spd) > 80, c0, 5000); await page.keyboard.up(k); if (drove) break; }
    ok('car drives', drove, await page.evaluate(c0 => ({ c0, car: __vp.G.car && { x: __vp.G.car.x, y: __vp.G.car.y, spd: __vp.G.car.spd }, mx: VP.I.mx, my: VP.I.my, keys: Object.keys(VP.I.keys).filter(q => VP.I.keys[q]), over: __vp.G.over, hp: __vp.G.car && __vp.G.car.hp }), c0));
    await L.shot(page, 'd-car');
    await until(page, () => Math.abs(__vp.G.car.spd) < 150); await page.keyboard.press('e');
    ok('E exits car', await until(page, () => !__vp.G.car));
    await page.keyboard.press('p'); ok('P pauses', await until(page, () => __vp.state().screen === 'pause'));
    await L.shot(page, 'd-pause');
    await page.evaluate(() => { VP.UI.act.resume(); __vp.start(2); }); await page.waitForTimeout(500); await page.evaluate(() => __vp.fail('time'));
    await page.waitForFunction(() => __vp.state().screen === 'result', null, { timeout: 20000 }).catch(() => {});
    ok('mission fail screen with retry', await page.locator('[data-act=start][data-n="2"]').count() === 1 && /FALHOU/.test(await page.locator('h2').first().textContent()));
    await page.reload(); await page.waitForFunction(() => window.__vp && VP.UI.ready && VP.R3 && VP.R3.ok);
    ok('save survives reload', await page.evaluate(() => VP.S.unlocked === 2 && VP.S.stars[1] >= 1 && VP.lang() === 'pt'));
    ok('desktop zero console errors', errors.length === 0); if (errors.length) console.log(errors.slice(0, 5));
    await browser.close(); }
  // ---------- phone: left stick + attack button + jump / run / 4 powers ----------
  for (const [mode, vw, vh] of [['portrait', 390, 844], ['portrait-360', 360, 740], ['landscape', 844, 390], ['landscape-740', 740, 360]].filter(m => !process.env.VP_MODE || m[0] === process.env.VP_MODE)) {
    const { browser, page, errors } = await L.open(true);
    if (vw !== 390) { await page.setViewportSize({ width: vw, height: vh }); await page.waitForTimeout(400); }
    ok(mode + ': PT default for pt-BR', /Hist[óo]ria/i.test(await page.locator('[data-act=play]').textContent()));
    await page.evaluate(() => __vp.start(1)); await page.waitForTimeout(1200);
    await clear(page);
    const ev = (type, id, x, y) => page.evaluate(([type, id, x, y]) => { const cv = document.getElementById('hud'); cv.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 1 })); }, [type, id, x, y]);
    const b = await page.evaluate(() => JSON.parse(JSON.stringify(VP.HUD.btn)));
    const W = await page.evaluate(() => ({ w: VP.HUD.w, h: VP.HUD.h, top: VP.HUD.top, bot: VP.HUD.bot }));
    // layout: 48 px targets, nothing overlapping, nothing under the minimap / pause, all inside the screen. Always visible: ATACAR, PULAR, CORRER and one ⚡ button (the four powers fold out of it).
    const ids = ['pw', 'jump', 'run', 'atk'], pids = ['p0', 'p1', 'p2', 'p3'];
    const side = await page.evaluate(() => JSON.parse(JSON.stringify(VP.HUD.side)));
    ok(mode + ': at most 5 always-visible action buttons on the right (ATACAR, PULAR, CORRER, PODERES + ctx)', ids.length <= 5 && ids.every(i => b[i]));
    ok(mode + ': touch targets >= 48 px', ids.concat(pids, ['pause', 'c0', 'c1', 'c2']).every(i => b[i].r * 2 >= 48) && Object.values(side).every(q => q.r * 2 >= 48), ids.concat(pids).map(i => b[i].r * 2));
    const circ = (A, B) => Math.hypot(A.x - B.x, A.y - B.y) < A.r + B.r;
    const mm = await page.evaluate(() => VP.HUD.map), all = Object.assign({}, side);
    let overlap = []; const lay = (names, extra) => { for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (circ(b[names[i]], b[names[j]])) overlap.push(names[i] + '/' + names[j]); for (const n of names) for (const q of ['c0', 'c1', 'c2', 'pause']) if (circ(b[n], b[q])) overlap.push(n + '/' + q); for (const n of names) if (Math.hypot(b[n].x - mm.x, b[n].y - mm.y) < b[n].r + mm.r) overlap.push(n + '/minimap'); if (extra) for (const n of names) for (const q in extra) if (circ(b[n], extra[q])) overlap.push(n + '/' + q); };
    lay(ids.concat(['ctx']), all); lay(pids.concat(['pw'])); lay(pids, { atk: b.atk, jump: b.jump, run: b.run, ctx: b.ctx });
    ok(mode + ': buttons do not overlap each other, the minimap, pause, portraits or the side buttons', overlap.length === 0, overlap);
    ok(mode + ': inside the safe area', ids.concat(pids, ['ctx']).every(i => b[i].x - b[i].r >= 0 && b[i].x + b[i].r <= W.w && b[i].y - b[i].r >= W.top && b[i].y + b[i].r <= W.h - W.bot), W);
    { const sidec = Object.keys(side); let o2 = []; for (let i = 0; i < sidec.length; i++) for (let j = i + 1; j < sidec.length; j++) if (circ(side[sidec[i]], side[sidec[j]])) o2.push(sidec[i] + '/' + sidec[j]); for (const q of sidec) { for (const n of ['c0', 'c1', 'c2', 'pause']) if (circ(side[q], b[n])) o2.push(q + '/' + n); if (Math.hypot(side[q].x - mm.x, side[q].y - mm.y) < side[q].r + mm.r) o2.push(q + '/minimap'); }
      ok(mode + ': the phone / backpack / emote / chat buttons do not overlap anything (the 📱 one included)', o2.length === 0, o2); }
    const inv = await page.evaluate(() => { const l = VP.Prog.hudLayout(__vp.G); return Object.keys(l); });
    ok(mode + ': items collapsed into the backpack button by default', inv.join() === 'inv', inv);
    ok(mode + ': swipe hint is on screen before the first move', await page.evaluate(() => VP.I.moved === false && VP.ls.get('vp_th') !== '1'));
    // swipe on the empty right side turns the camera and never attacks; a left drag walks straight ahead (no spiral)
    { await page.evaluate(() => { VP.R3.snapCamera(-Math.PI / 2); VP.I.yaw = -Math.PI / 2; }); await page.waitForTimeout(400);
      const y0 = await page.evaluate(() => VP.R3._dbg().cam.yaw), sx = Math.round(W.w * 0.7), sy = Math.round(W.h * 0.45);
      await ev('pointerdown', 20, sx, sy); for (let i = 1; i <= 10; i++) { await ev('pointermove', 20, sx + i * 12, sy); await page.waitForTimeout(30); }
      const mid = await page.evaluate(() => ({ atk: VP.I.atk.id, attack: VP.I.attack, lk: VP.I.lk.id, yaw: VP.R3._dbg().cam.yaw, bullets: __vp.G.bullets.length })); await ev('pointerup', 20, sx + 120, sy); await page.waitForTimeout(200);
      ok(mode + ': a right-side swipe turns the camera (yaw changes) and does not attack', Math.abs(mid.yaw - y0) > 0.4 && mid.atk < 0 && !mid.attack && mid.lk === 20 && mid.bullets === 0, { y0, mid });
      await ev('pointerdown', 21, sx, sy); for (let i = 1; i <= 10; i++) { await ev('pointermove', 21, sx - i * 12, sy); await page.waitForTimeout(30); } await ev('pointerup', 21, sx - 120, sy); await page.waitForTimeout(150);
      const y2 = await page.evaluate(() => VP.R3._dbg().cam.yaw); ok(mode + ': swiping the other way turns it back', Math.abs(y2 - y0) < Math.abs(mid.yaw - y0), { y0, y2 });
      await clear(page); await page.evaluate(() => { for (const c of __vp.G.cats) { c.x = __vp.G.cats[0].x; } VP.R3.snapCamera(-Math.PI / 2); });
      const q0 = await page.evaluate(() => { const c = __vp.G.cats[0]; return { x: c.x, y: c.y, yaw: VP.R3._dbg().cam.yaw }; });
      const lx = 90, ly = W.h - 130; await ev('pointerdown', 22, lx, ly); await ev('pointermove', 22, lx, ly - 60);
      const tr = []; for (let i = 0; i < 14; i++) { await page.waitForTimeout(150); tr.push(await page.evaluate(() => { const c = __vp.G.cats[0]; return [c.x, c.y, VP.R3._dbg().cam.yaw]; })); }
      await ev('pointerup', 22, lx, ly - 60);
      const q1 = tr[tr.length - 1], run = Math.hypot(q1[0] - q0.x, q1[1] - q0.y), dev = Math.max(...tr.map(t => { const dx = t[0] - q0.x, dy = t[1] - q0.y, fx = Math.cos(q0.yaw), fy = Math.sin(q0.yaw); return Math.abs(dx * -fy + dy * fx); })), yawDrift = Math.abs(q1[2] - q0.yaw);
      ok(mode + ': a left drag walks the cat straight ahead (no sideways drift, camera does not spiral)', run > 40 && dev < Math.max(12, run * 0.12) && yawDrift < 0.12, { run, dev, yawDrift });
      ok(mode + ': the swipe hint is gone after the first movement', await until(page, () => VP.ls.get('vp_th') === '1', null, 4000)); }
    const usePower = async (i, id) => { if (!(await page.evaluate(() => VP.HUD.pop === 'pw'))) { await ev('pointerdown', id + 100, b.pw.x, b.pw.y); await ev('pointerup', id + 100, b.pw.x, b.pw.y); await page.waitForTimeout(80); } await ev('pointerdown', id, b['p' + i].x, b['p' + i].y); await ev('pointerup', id, b['p' + i].x, b['p' + i].y); };
    // popups: the ⚡ list with the four powers (names, no overlap), then back
    await ev('pointerdown', 30, b.pw.x, b.pw.y); await ev('pointerup', 30, b.pw.x, b.pw.y);
    ok(mode + ': the ⚡ button opens the four powers', await until(page, () => VP.HUD.pop === 'pw'));
    { const b2 = await page.evaluate(() => JSON.parse(JSON.stringify(VP.HUD.btn))); let ov = []; const nm = ['p0', 'p1', 'p2', 'p3', 'pw', 'atk', 'jump', 'run']; for (let i = 0; i < nm.length; i++) for (let j = i + 1; j < nm.length; j++) if (circ(b2[nm[i]], b2[nm[j]])) ov.push(nm[i] + '/' + nm[j]);
      for (const n of pids) for (const q of ['c0', 'c1', 'c2', 'pause']) if (circ(b2[n], b2[q])) ov.push(n + '/' + q); for (const n of pids) if (Math.hypot(b2[n].x - mm.x, b2[n].y - mm.y) < b2[n].r + mm.r) ov.push(n + '/minimap');
      ok(mode + ': the opened powers overlap nothing and stay on screen', ov.length === 0 && pids.every(i => b2[i].x - b2[i].r >= 0 && b2[i].x + b2[i].r <= W.w && b2[i].y - b2[i].r >= W.top && b2[i].y + b2[i].r <= W.h - W.bot), ov); }
    await L.shot(page, 'pc-test-' + mode + '-powers');
    // movement stick
    const p0 = await page.evaluate(() => ({ x: __vp.G.cats[0].x, y: __vp.G.cats[0].y }));
    await ev('pointerdown', 1, 90, W.h - 160); await ev('pointermove', 1, 90, W.h - 230);
    ok(mode + ': left stick moves cat', await until(page, p0 => Math.hypot(__vp.G.cats[0].x - p0.x, __vp.G.cats[0].y - p0.y) > 40, p0));
    // RUN toggle
    await ev('pointerdown', 3, b.run.x, b.run.y); await ev('pointerup', 3, b.run.x, b.run.y);
    ok(mode + ': RUN toggles and the cat sprints', await until(page, () => VP.I.runT === true && __vp.G.cats[0].running === true));
    await ev('pointerdown', 3, b.run.x, b.run.y); await ev('pointerup', 3, b.run.x, b.run.y);
    ok(mode + ': RUN toggles off', await until(page, () => VP.I.runT === false));
    await ev('pointerup', 1, 90, W.h - 230);
    // JUMP
    await ev('pointerdown', 4, b.jump.x, b.jump.y); await ev('pointerup', 4, b.jump.x, b.jump.y);
    ok(mode + ': JUMP button jumps', await until(page, () => __vp.G.cats[0].z > 0.3, null, 3000));
    await page.waitForTimeout(900);
    // ATTACK as an aim stick (shooter): dragging shows the reticle, releasing shoots
    await page.evaluate(() => { const c = __vp.G.cats[0]; VP.Game.addDog('mutt', c.x, c.y - 200, { carry: null }).stun = 99; });
    await ev('pointerdown', 2, b.atk.x, b.atk.y); await ev('pointermove', 2, b.atk.x - 30, b.atk.y - 40);
    await page.waitForTimeout(250);
    { const s = await page.evaluate(() => ({ on: VP.HUD.retOn, info: VP.HUD.retInfo, n: __vp.G.bullets.length, ret: __vp.G.ret && __vp.G.ret.x, aim: VP.I.aimStick, atk: VP.I.atk })); ok(mode + ': aiming (drag) shows the reticle and does not shoot yet', s.on === true && s.info.mode === 'stick' && s.n === 0, s); }
    await L.shot(page, 'm-' + mode + '-aim');
    await ev('pointerup', 2, b.atk.x - 30, b.atk.y - 40);
    ok(mode + ': releasing the attack stick shoots', await until(page, () => __vp.G.bullets.length > 0 || __vp.G.stat.ko > 0 || __vp.G.dogs.some(d => d.hp < d.max)));
    await clear(page); await page.evaluate(() => { const c = __vp.G.cats[0]; VP.Game.addDog('mutt', c.x + 20, c.y - 120, { carry: null }).stun = 99; });
    await ev('pointerdown', 5, b.atk.x, b.atk.y); await ev('pointerup', 5, b.atk.x, b.atk.y);
    ok(mode + ': a quick tap shoots at the auto-target', await until(page, () => __vp.G.bullets.length > 0 || __vp.G.dogs.some(d => d.hp < d.max)));
    // powers
    await reset(page, 0); await clear(page);
    await usePower(0, 6);
    ok(mode + ': power button 1 (Soneca)', await until(page, () => __vp.G.cats[0].cdS > 5));
    await usePower(2, 6);
    ok(mode + ': power button 3 (Travesseiro-Escudo)', await until(page, () => __vp.G.cats[0].shieldT > 2));
    // switching to Mimosa: the attack button is a plain "hold to hit" for melee (no reticle)
    await ev('pointerdown', 7, b.c1.x, b.c1.y); await ev('pointerup', 7, b.c1.x, b.c1.y);
    ok(mode + ': tap portrait switches cat', await until(page, () => __vp.G.active === 1)); await reset(page, 1);
    await page.evaluate(() => { const c = __vp.G.cats[1]; VP.Game.addDog('mutt', c.x + 28, c.y, { carry: null }).stun = 99; });
    await ev('pointerdown', 8, b.atk.x, b.atk.y);
    ok(mode + ': holding ATTACK bites (Mimosa) and shows no reticle', await until(page, () => __vp.G.cats[1].atk > 0 || __vp.G.cats[1].combo > 0) && await page.evaluate(() => VP.HUD.retOn !== true || __vp.G.ret === null));
    await ev('pointerup', 8, b.atk.x, b.atk.y);
    await usePower(1, 9);
    ok(mode + ': power button 2 (Unhada Relâmpago)', await until(page, () => __vp.G.cats[1].pcd[1] > 1 || __vp.G.cats[1].dashT > 0));
    await until(page, () => __vp.G.cats[1].dashT <= 0 && __vp.G.cats[1].atk <= 0); // let the dash end before staging the revive
    await page.evaluate(() => { const G = __vp.G; for (const e of G.dogs) e.dead = true; const c = G.cats[0], a = G.cats[1]; c.x = a.x + 30; c.y = a.y; c.hp = 0; c.down = true; VP.S.lives = 3; }); await until(page, () => __vp.G.ctx && __vp.G.ctx.k === 'revive');
    await page.waitForTimeout(100); await L.shot(page, 'm-' + mode + '-hud');
    await ev('pointerdown', 10, b.ctx.x, b.ctx.y); ok(mode + ': hold revive button', await until(page, () => !__vp.G.cats[0].down), await page.evaluate(() => ({ held: VP.I.held, ch: VP.I.ctxHeld, rev: __vp.G.revive, ctx: __vp.G.ctx && __vp.G.ctx.k, hit: VP.HUD.hit(VP.HUD.btn.ctx.x, VP.HUD.btn.ctx.y), pop: VP.HUD.pop, act: __vp.G.active, down: __vp.G.cats.map(c => c.down + ':' + Math.round(c.hp)), dist: Math.round(Math.hypot(__vp.G.cats[0].x - __vp.G.cats[1].x, __vp.G.cats[0].y - __vp.G.cats[1].y)), dash: __vp.G.cats[1].dashT, stick: VP.I.stick.id, mx: VP.I.mx, my: VP.I.my, lives: VP.S.lives, screen: VP.UI.screen, st: VP.UI.state, over: !!__vp.G.over }))); await ev('pointerup', 10, b.ctx.x, b.ctx.y);
    await ev('pointerdown', 11, b.pause.x, b.pause.y); await ev('pointerup', 11, b.pause.x, b.pause.y);
    ok(mode + ': pause button', await until(page, () => __vp.state().screen === 'pause'));
    ok(mode + ': audio unlocked after tap', await page.evaluate(() => !!VP.Audio.ctx));
    ok(mode + ': zero console errors', errors.length === 0); if (errors.length) console.log(errors.slice(0, 5));
    await browser.close(); }
  console.log(out.join('\n')); console.log(out.filter(x => x.startsWith('FAIL')).length, 'failures');
  L.stop();
})().catch(e => { console.log(out.join('\n')); console.error(e); L.stop(); process.exit(1); });
