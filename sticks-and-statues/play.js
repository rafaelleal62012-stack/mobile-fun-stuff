// The battle screen: what your thumbs do, what the camera does, and everything drawn on top of the page.
(() => {
  const SS = globalThis.SS, { UNITS, HIRE, SPELLS, HOWTO, STEP, clamp } = SS, { el, icon, face, time, pickOne, spellIcon } = SS.ui;
  const ORDERS = [['home', 'Retreat', 'Hide and heal behind the statue'], ['defend', 'Defend', 'Stand in front of the gold'], ['attack', 'Attack', 'March on the enemy statue']];
  const HITICON = { digger: 'dig', archer: 'bow', patch: 'heal', hexer: 'blast', lump: 'club' };
  const buzz = n => { try { navigator.vibrate?.(n); } catch { /* not allowed here */ } };

  class Play {
    /** o: { app, battle, scene, title, sub, lesson, settle(result), done() } settle is called the moment it is over, done when it is time to talk about it */
    constructor(o) {
      Object.assign(this, o); this.b = o.battle; this.view = o.app.view; this.S = this.b.side[0]; this.F = this.b.side[1];
      this.paused = false; this.speed = 1; this.acc = 0; this.real = 0; this.uiT = 0; this.free = false; this.peeks = []; this.keys = new Set(); this.touches = new Map(); this.aim = null; this.tap = 0; this.lift = 0; this.lostT = 0; this.chat = 9; this.off = new AbortController(); this.warn = 0; this.nights = 0;
      this.view.setBattle(this.b, o.scene); this.build(); this.layout(); this.listen();
      const E = this.F.statue; this.view.look(this.restX()); if (E && !this.view.calm) { this.view.look(E.x); this.peek(E.x, 1.1); }
      this.say(o.title, o.sub, 2.6); if (o.lesson) this.teach();
    }

    // ---------- the furniture ----------
    build() {
      const b = this.b, S = this.S, on = (id, f) => ({ id, type: 'button', onclick: f });
      const chip = (id, ic, label) => el('div', { class: 'chip ' + id, title: label }, el('i', { html: icon(ic) }), el('b', { id, 'aria-label': label }));
      this.cards = {}; const open = S.roster;
      const cards = HIRE.filter(k => !(k === 'digger' && !open.includes(k) && b.o.gold === 'none')).map(k => {
        if (!open.includes(k)) return el('div', { class: 'card locked', title: 'Not hired yet' }, el('i', { html: icon('lock') }));
        const n = el('button', { class: 'card', type: 'button', 'data-unit': k }, face(k, 46, 48, { up: S.up[{ slicer: 'cap', shield: 'plate' }[k]] || 0, ink: S.inks[k], zoom: k === 'lump' ? 1.05 : .95 }), el('b', { class: 'cost' }), el('i', { class: 'fill' }), el('em', { class: 'n', hidden: true }));
        if (!this.app.save.seen['card_' + k] && k !== 'digger' && k !== 'slicer') n.classList.add('fresh'); this.press(n, () => this.train(k), () => this.untrain(k)); return this.cards[k] = n;
      });
      this.orders = {}; const orders = ORDERS.map(([k, name, why]) => this.orders[k] = el('button', { class: 'order ' + k, type: 'button', title: why, 'aria-pressed': 'false', onclick: () => this.order(k) }, el('i', { html: icon(k) }), el('span', {}, name)));
      this.spells = S.spells.map(s => { const n = el('button', { class: 'spell', type: 'button', 'data-spell': s.id, title: SPELLS[s.id].name + '. ' + SPELLS[s.id].does, 'aria-label': SPELLS[s.id].name, onclick: () => this.cast(s.id) }, el('i', { html: spellIcon(s.id) }), el('b')); return { s, n }; });
      const bar = (c, name) => el('div', { class: 'hp ' + c }, el('i'), el('span', {}, name));
      this.map = el('canvas', { id: 'map', 'aria-label': 'Map. Drag to look around.' }); this.mine = bar('blue', 'You'); this.theirs = bar('red', 'Red');
      this.n = {
        banner: el('div', { class: 'banner', role: 'status' }), toast: el('div', { class: 'toast', role: 'status' }),
        alarm: el('button', { class: 'alarm', type: 'button', hidden: true, onclick: () => { this.free = false; this.peek(S.statue.x + 60, 2.2); } }, el('i', { html: icon('back') }), 'Statue under attack'),
        steer: el('button', { class: 'steer', type: 'button', onclick: () => this.next() }, el('i', { html: icon('star') }), el('span', {}, 'Steer one')),
        who: el('b'), life: el('i'), sp: el('button', { class: 'round sp', type: 'button' }, el('i', { html: icon('star') }), el('span')), hit: el('button', { class: 'round hit', type: 'button' }, el('i')), block: el('button', { class: 'round block', type: 'button', 'aria-label': 'Block' }, el('i', { html: icon('defend') })),
        zone: el('div', { class: 'zone' }), base: el('div', { class: 'stick' }, el('i')),
      };
      const N = this.n; this.pad = el('div', { class: 'pad', hidden: true }, N.zone, N.base,
        el('div', { class: 'who' }, el('button', { ...on('next', () => this.next()), 'aria-label': 'Steer the next one' }, el('i', { html: icon('next') }), el('span', {}, 'Next')), el('div', {}, N.who, el('u', {}, N.life)), el('button', { ...on('free', () => this.release()), 'aria-label': 'Let go' }, el('span', {}, 'Let go'))), N.block, N.sp, N.hit);
      this.panel = el('div', { class: 'panel' }, el('div', { class: 'orders' }, orders), el('div', { class: 'cards', style: `--n:${cards.length}` }, cards));
      this.top = el('div', { class: 'top' }, el('div', { class: 'purse' }, chip('gold', 'coin', 'Gold'), chip('pop', 'head', 'Army size')), el('div', { class: 'chip clock' }, el('b', { id: 'clock' })), el('button', { ...on('speed', () => this.faster()), class: 'chip', 'aria-label': 'Game speed' }, '1x'), el('button', { ...on('pause', () => this.pause()), class: 'chip', 'aria-label': 'Pause', html: icon('pause') }));
      this.strip = el('div', { class: 'strip' }, this.mine, this.map, this.F.statue ? this.theirs : null);
      this.hud = el('div', { class: 'hud' }, this.top, this.strip, el('div', { class: 'spells' }, this.spells.map(s => s.n)), N.banner, N.toast, N.alarm, N.steer, this.pad, this.panel);
      document.querySelector('#screen').after(this.hud); // under the menus
    }
    q(id) { return this.hud.querySelector('#' + id); }

    layout() {
      const w = innerWidth, h = innerHeight, land = w > h * 1.05; this.hud.classList.toggle('land', land); this.hud.classList.toggle('roomy', land && w >= 1080 && h >= 560); this.hud.classList.toggle('tight', !land && h < 720); this.land = land; this.w = w; this.h = h;
      const wasPad = this.pad.hidden; this.pad.hidden = true; this.hud.classList.remove('steering'); const top = this.strip.getBoundingClientRect().bottom, bottom = land ? h : this.panel.getBoundingClientRect().top; this.pad.hidden = wasPad; this.hud.classList.toggle('steering', !wasPad);
      this.view.resize(w, h, devicePixelRatio || 1, { top, bottom }); const r = this.map.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); this.map.width = r.width * d; this.map.height = r.height * d; this.liftTo = this.pad.hidden ? 0 : this.padLift(); this.lift = this.liftTo; this.view.lift = this.lift;
    }
    padLift() { return this.land ? 18 : Math.max(0, this.view.field.bottom - this.pad.getBoundingClientRect().top - 4); }

    /** Tap for one thing, hold for another. */
    press(n, tap, hold) {
      let t = 0, long = false; const stop = () => { clearTimeout(t); t = 0; };
      n.addEventListener('pointerdown', () => { long = false; stop(); t = setTimeout(() => { long = true; hold(); }, 480); }); for (const e of ['pointerup', 'pointercancel', 'pointerleave']) n.addEventListener(e, stop);
      n.addEventListener('contextmenu', e => { e.preventDefault(); if (!long) hold(); long = true; }); n.addEventListener('click', () => { if (!long) tap(); long = false; });
    }

    // ---------- giving orders ----------
    train(k) {
      const why = this.b.train(0, k); if (!why) { this.app.sound.play('click', false, true); if (this.cards[k].classList.contains('fresh')) { this.cards[k].classList.remove('fresh'); this.app.save.seen['card_' + k] = 1; this.app.store(); } this.refresh(); return; }
      this.app.sound.play('no', false, true); const n = this.cards[k]; n.classList.remove('shake'); void n.offsetWidth; n.classList.add('shake');
      if (why !== 'locked') this.toast({ gold: `${UNITS[k].name} costs ${this.b.cost(this.S, k)} gold`, room: `Army is full (${this.b.pop(this.S)} of ${this.S.popMax})`, queue: 'Nine in the queue is plenty' }[why]);
    }
    untrain(k) { if (this.b.cancel(0, k)) { this.toast(`${UNITS[k].name} cancelled, gold back`); this.app.sound.play('pop', false, true); buzz(12); this.refresh(); } }
    order(k) { if (this.b.over) return; this.b.order(0, k); this.app.sound.play(k === 'attack' ? 'horn' : 'click', false, true); this.free = false; this.peeks = []; this.refresh(); }
    cast(id) { this.spells.forEach(s => s.n.classList.remove('fresh')); const s = this.S.spells.find(s => s.id === id); if (this.b.cast(0, id)) { this.say(SPELLS[id].name, '', 1.1); this.refresh(); } else { this.app.sound.play('no', false, true); this.toast(s && s.cd > 0 ? `Ready in ${Math.ceil(s.cd)} seconds` : 'Nobody to hit yet'); } }
    faster() { this.speed = this.speed === 1 ? 2 : 1; this.q('speed').textContent = this.speed + 'x'; this.q('speed').classList.toggle('on', this.speed > 1); this.app.sound.play('click', false, true); }
    pause() { if (this.b.over || this.paused || this.closed) return; this.paused = true; this.relax(); this.app.sound.play('click', false, true); this.app.pauseMenu(this); }
    resume() { this.paused = false; }

    // ---------- steering one stick ----------
    get me() { const id = this.b.ctl.id; return id ? this.b.units.find(u => u.id === id) : null; }
    take(u) {
      if (!u || this.b.over) return; const c = this.b.ctl; Object.assign(c, { id: u.id, mx: 0, mz: 0, atk: false, sp: false, fire: null, block: false, aiming: false }); u.inside = false; u.auto = u.type === 'scribble' ? u.auto : false; this.free = false; this.peeks = []; this.aim = null; this.app.changed = performance.now();
      const U = u.U, N = this.n, first = this.pad.hidden; this.pad.hidden = false; this.hud.classList.add('steering'); if (first) this.liftTo = this.padLift(); N.who.textContent = U.name; N.hit.firstChild.innerHTML = icon(HITICON[u.type] || 'attack'); N.hit.setAttribute('aria-label', { digger: 'Dig', patch: 'Heal' }[u.type] || 'Attack'); N.block.hidden = u.type !== 'shield'; N.sp.hidden = !U.special; N.sp.setAttribute('aria-label', U.special || ''); N.sp.lastChild.textContent = '';
      this.app.sound.play('pop', false, true); buzz(10); if (U.say) this.view.bubble(u.id, pickOne(U.say)); const seen = this.app.save.seen; if (!this.lesson2 && !seen['how_' + u.type] && HOWTO[u.type]) { seen['how_' + u.type] = 1; this.app.store(); this.toast(HOWTO[u.type], 5.5); } this.refresh();
    }
    release(quiet) { const c = this.b.ctl; Object.assign(c, { id: 0, mx: 0, mz: 0, atk: false, sp: false, fire: null, block: false, aiming: false }); this.aim = null; if (!this.pad.hidden) this.app.changed = performance.now(); this.pad.hidden = true; this.hud.classList.remove('steering'); this.liftTo = 0; if (!quiet) this.app.sound.play('click', false, true); }
    next() {
      const L = this.b.units.filter(u => u.side === 0 && u.hp > 0 && u.type !== 'smudge' && u.type !== 'scribble'), F = L.filter(u => u.type !== 'digger'), P = (F.length ? F : L).sort((a, b) => a.id - b.id); if (!P.length) return this.toast('Nobody to steer yet');
      const id = this.b.ctl.id; this.take(id ? P.find(u => u.id > id) || P[0] : P.reduce((a, u) => u.x > a.x ? u : a));
    }
    relax() { const c = this.b.ctl; c.mx = c.mz = 0; c.atk = c.block = c.aiming = false; this.aim = null; this.grip = null; this.keys.clear(); this.touches.clear(); this.stick(0, 0); this.hud.querySelectorAll('.round.down').forEach(n => n.classList.remove('down')); }
    stick(x, y) { this.n.base.firstChild.style.transform = `translate(${x}px,${y}px)`; }

    listen() {
      const sig = { signal: this.off.signal }, cv = this.view.cv, N = this.n, c = this.b.ctl, on = (t, k, f) => t.addEventListener(k, f, { ...sig, passive: false });
      // a tap also sends a late click, which would press whatever button has just appeared under the finger
      for (const n of [cv, this.map, N.zone, N.hit, N.sp, N.block]) on(n, 'touchend', e => { if (e.cancelable) e.preventDefault(); });
      // the page itself: drag to look, tap to steer, pinch to zoom
      const dist = () => { const [p, q] = [...this.touches.values()]; return Math.hypot(p.x - q.x, p.y - q.y) || 1; };
      on(cv, 'pointerdown', e => {
        if (this.paused) return; try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, cam: this.view.cam.x, moved: false }); if (this.touches.size === 2) this.pinch = { d: dist(), z: this.view.user };
        if (e.pointerType === 'mouse' && this.me && !this.view.pick(e.clientX, e.clientY)) { const p = this.touches.get(e.pointerId); p.hand = true; if (this.me.type === 'archer') this.mouseAim(e); else c.atk = true; }
      });
      on(cv, 'pointermove', e => {
        const p = this.touches.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY; if (Math.hypot(p.x - p.x0, p.y - p.y0) > 9) p.moved = true; if (p.hand) { if (this.me?.type === 'archer') this.mouseAim(e); return; }
        if (this.touches.size === 2 && this.pinch) { this.view.user = clamp(this.pinch.z * dist() / this.pinch.d, .7, 1.7); this.pinched = this.view.user; return; }
        if (p.moved && !this.me && !this.b.over) { this.free = true; this.peeks = []; this.view.look(p.cam - (p.x - p.x0) / this.view.z); }
      });
      const up = e => { const p = this.touches.get(e.pointerId); if (!p) return; this.touches.delete(e.pointerId); this.pinch = null; for (const q of this.touches.values()) { q.x0 = q.x; q.cam = this.view.cam.x; } if (p.hand) { if (this.aim) this.shoot(); c.atk = false; return; } if (!p.moved && e.type === 'pointerup') this.tapAt(p.x, p.y); };
      on(cv, 'pointerup', up); on(cv, 'pointercancel', up);
      on(cv, 'wheel', e => { e.preventDefault(); if (e.ctrlKey) this.pinched = this.view.user = clamp(this.view.user * (1 - e.deltaY * .01), .7, 1.7); else if (!this.me) { this.free = true; this.peeks = []; this.view.look(this.view.cam.x + (e.deltaX + e.deltaY) / this.view.z); } });
      // map
      const go = e => { if (this.b.over) return; const r = this.map.getBoundingClientRect(); this.free = true; this.peeks = []; if (this.me) this.release(true); this.view.look((e.clientX - r.left) / r.width * this.b.w); };
      on(this.map, 'pointerdown', e => { try { this.map.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } this.mapping = e.pointerId; go(e); }); on(this.map, 'pointermove', e => { if (this.mapping === e.pointerId) go(e); }); for (const k of ['pointerup', 'pointercancel']) on(this.map, k, () => { this.mapping = null; });
      // left thumb
      const R = 46, pull = e => { const g = this.grip; let x = e.clientX - g.x, y = e.clientY - g.y; const d = Math.hypot(x, y); if (d > 8) g.moved = true; if (d > R) { x *= R / d; y *= R / d; } this.stick(x, y); const k = d < 9 ? 0 : 1 / R; c.mx = x * k; c.mz = y * k; };
      on(N.zone, 'pointerdown', e => { e.preventDefault(); if (this.grip) return; try { N.zone.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } const z = N.zone.getBoundingClientRect(), x = clamp(e.clientX, z.left + 58, Math.max(z.left + 58, z.right - 30)), y = clamp(e.clientY, z.top + 40, z.bottom - 58); this.grip = { id: e.pointerId, x, y, px: e.clientX, py: e.clientY, t: this.real }; N.base.style.left = x - z.left + 'px'; N.base.style.top = y - z.top + (z.top - this.pad.getBoundingClientRect().top) + 'px'; N.base.style.bottom = 'auto'; N.base.classList.add('on'); pull(e); });
      on(N.zone, 'pointermove', e => { if (this.grip?.id === e.pointerId) pull(e); });
      for (const k of ['pointerup', 'pointercancel']) on(N.zone, k, e => { const g = this.grip; if (g?.id !== e.pointerId) return; this.grip = null; c.mx = c.mz = 0; this.stick(0, 0); N.base.classList.remove('on'); N.base.style.left = N.base.style.top = N.base.style.bottom = ''; if (!g.moved && k === 'pointerup' && this.real - g.t < .3) this.tapAt(g.px, g.py); });
      // right thumb
      const hold = (n, down, move, end) => { let id = null; on(n, 'pointerdown', e => { e.preventDefault(); if (id !== null) return; id = e.pointerId; try { n.setPointerCapture(id); } catch { /* synthetic pointer */ } n.classList.add('down'); down(e); }); on(n, 'pointermove', e => { if (e.pointerId === id && move) move(e); }); for (const k of ['pointerup', 'pointercancel']) on(n, k, e => { if (e.pointerId !== id) return; id = null; n.classList.remove('down'); end?.(e); }); on(n, 'contextmenu', e => e.preventDefault()); };
      hold(N.hit, e => { this.pull = { x: e.clientX, y: e.clientY }; if (this.me?.type !== 'archer') { c.atk = true; this.tap = .28; } }, e => { if (this.me?.type !== 'archer') return; const dx = e.clientX - this.pull.x, dy = e.clientY - this.pull.y, d = Math.hypot(dx, dy); if (d < 14) { this.aim = null; c.aiming = false; } else this.point(-dx, -dy, d / 82); }, e => { if (this.me?.type === 'archer') { if (e.type === 'pointercancel') { this.aim = null; c.aiming = false; } else if (this.aim) this.shoot(); else { c.atk = true; this.tap = .3; } } else if (!(this.tap > 0)) c.atk = false; }); // even the quickest tap gets its swing
      hold(N.sp, () => { c.sp = true; }); hold(N.block, () => { c.block = true; }, null, () => { c.block = false; });
      // keys
      on(window, 'keydown', e => {
        if (e.metaKey || e.ctrlKey || e.altKey || this.closed) return; const k = e.key.toLowerCase();
        if (this.app.over.firstChild) { if (this.paused) { if (!e.repeat && (k === 'escape' || k === 'p')) this.app.carryOn(this); } else if (k === ' ') e.preventDefault(); return; } // cards have the keyboard now, but Space is still a sword
        const had = this.keys.has(k); this.keys.add(k); if (had) { if (k === ' ' || k.startsWith('arrow') || k === 'tab') e.preventDefault(); return; }
        const n = +k; if (n >= 1 && n <= 7 && this.cards[HIRE[n - 1]]) this.train(HIRE[n - 1]); else if (k === 'q') this.order('home'); else if (k === 'w') this.order('defend'); else if (k === 'e') this.order('attack'); else if (k === 'tab') { e.preventDefault(); this.next(); }
        else if (k === ' ') { e.preventDefault(); if (this.me) { c.atk = true; this.tap = .2; } else this.next(); } else if (k === 'f' || k === 'shift') c.sp = !!this.me; else if (k === 'g') c.block = !!this.me; else if ('zxc'.includes(k) && this.spells['zxc'.indexOf(k)]) this.cast(this.spells['zxc'.indexOf(k)].s.id); else if (k === 'escape') this.me ? this.release() : this.pause(); else if (k === 'p') this.pause(); else if (k.startsWith('arrow')) e.preventDefault(); else return;
      });
      on(window, 'keyup', e => { const k = e.key.toLowerCase(); this.keys.delete(k); if (k === ' ' && !(this.tap > 0)) c.atk = false; if (k === 'g') c.block = false; });
      for (const k of ['pointerup', 'keydown']) on(window, k, () => { if (!this.paused && !this.closed) this.app.mark('play'); }); // from here on, Back pauses and Back again leaves
      on(window, 'blur', () => this.relax()); on(document, 'visibilitychange', () => { if (document.hidden && !this.dawning) this.pause(); }); on(window, 'resize', () => this.layout());
    }
    tapAt(x, y) { if (this.b.over) return; const u = this.view.pick(x, y); if (u && u.id !== this.b.ctl.id) this.take(u); }
    point(dx, dy, pow) { const c = this.b.ctl; c.aiming = true; c.aim = dx < 0 ? -1 : 1; this.aim = { ang: clamp(Math.atan2(-dy, Math.abs(dx)), -.45, 1.4), pow: clamp(pow, .45, 1.12) }; }
    mouseAim(e) { const u = this.me, v = this.view; if (!u) return; const dx = e.clientX - v.sx(u.x), dy = e.clientY - v.sy(u.z, 50); this.point(dx, dy, Math.hypot(dx, dy) / 260 + .25); }
    shoot() { const c = this.b.ctl; c.fire = this.aim; this.aim = null; c.aiming = false; buzz(8); }
    walkKeys() {
      const k = this.keys, x = (k.has('arrowright') || k.has('d') ? 1 : 0) - (k.has('arrowleft') || k.has('a') ? 1 : 0), z = (k.has('arrowdown') || k.has('s') ? 1 : 0) - (k.has('arrowup') ? 1 : 0);
      if (this.me) { if (x || z || this.keyed) { this.b.ctl.mx = x; this.b.ctl.mz = z; this.keyed = !!(x || z); } } else if (x) { this.free = true; this.peeks = []; this.view.look(this.view.cam.x + x * 14); }
    }

    // ---------- talking to the player ----------
    say(big, small = '', t = 1.8) { const n = this.n.banner; n.replaceChildren(el('b', {}, big), small ? el('span', {}, small) : ''); n.classList.remove('go'); void n.offsetWidth; n.style.setProperty('--dur', t + 's'); n.classList.add('go'); }
    toast(s, t = 2) { const n = this.n.toast; n.textContent = s; n.classList.remove('go'); void n.offsetWidth; n.style.setProperty('--dur', t + 's'); n.classList.add('go'); }
    peek(x, t) { this.peeks.push({ x, t }); }

    // ---------- every frame ----------
    frame(real) {
      if (this.closed) return; const b = this.b, v = this.view; real = Math.min(real, .1); if (this.paused || this.dawning) { v.draw(0, {}); return; }
      this.real += real; this.walkKeys(); if (this.tap > 0 && (this.tap -= real) <= 0 && !this.n.hit.classList.contains('down') && !this.keys.has(' ')) b.ctl.atk = false;
      let k = this.speed; if (b.over) { k = 1; if (b.goal.type !== 'survive' && b.over.t < .75) k = .4; } if (this.stop > 0) { this.stop -= real; k = 0; }
      this.acc += real * k; const evs = []; let n = 0; while (this.acc >= STEP && n++ < 14) { b.step(); this.acc -= STEP; if (b.ev.length) { evs.push(...b.ev); b.ev.length = 0; } if (b.dawn) break; } if (n >= 14) this.acc = 0;
      const had = this.me; if (evs.length) this.news(evs); if (b.dawn && !this.dawning && !b.over) { this.dawning = true; this.relax(); this.refresh(); this.n.banner.classList.remove('go'); this.app.dawn(this, b.night); } if (!had && !this.pad.hidden) { this.release(true); this.lostT = .8; const L = this.app.tapped; if (L && performance.now() - L.t < 1500) L.t = performance.now(); } // buttons now slide back under a thumb that is still tapping
      this.camera(real); v.draw(real * Math.max(k, .0001), { aim: this.aim && this.me ? { ...this.aim, u: this.me } : null });
      if ((this.uiT += real) > .09) { this.refresh(this.uiT); this.uiT = 0; } else this.drawMap();
      if (this.lesson2) this.lessonStep(real); else if (this.spells.length && !this.app.save.seen.spells && this.spells[0].s.cd <= 0) { this.app.save.seen.spells = 1; this.app.store(); this.toast('Scribbles are ready. Tap one on the right.', 4.5); this.spells.forEach(s => s.n.classList.add('fresh')); } if ((this.chat -= real) < 0) { this.chat = 6 + Math.random() * 9; const L = b.units.filter(u => u.side === 0 && u.U.say && !u.inside && Math.abs(v.sx(u.x) - v.w / 2) < v.w * .42); if (L.length && !b.over) { const u = pickOne(L); v.bubble(u.id, pickOne(u.U.say)); } }
      if (b.over && !this.ended && b.over.t > (b.goal.type === 'survive' ? 1.7 : 2.9)) { this.ended = true; this.done(); }
    }
    /** Where to look when nobody is steered: the statue at first, later the gold and the line in front of it, and past the line when somebody comes. */
    restX() {
      const x = this.S.statue.x, line = this.b.line(this.S), wide = this.view.w / this.view.z; if (this.S.cmd === 'home') return x + 60;
      if (!this.b.units.some(u => u.side === 0 && u.type !== 'digger' && u.x > line - 150)) return x + Math.min(330, wide * .36); return this.hot > 0 ? line + wide * (this.land ? .05 : .2) : line + 70 - wide / 2;
    }
    /** Which way a steered stick looks. Those who shoot look at whoever is closest, even while walking away. */
    facing(u) { if (u.range < 100) return u.dir; if (this.b.ctl.aiming) return this.b.ctl.aim; let d = u.range + 260, s = u.dir; for (const e of this.b.units) if (e.side && e.type !== 'digger' && e.hp > 0 && !e.inside && Math.abs(e.x - u.x) < d) { d = Math.abs(e.x - u.x); s = e.x < u.x ? -1 : 1; } return s; }
    camera(dt) {
      const b = this.b, v = this.view, u = this.me, over = b.over, far = !!u && u.range > 100 && !this.land, edge = b.line(this.S) + 620; let x, k = 3.2; this.hot = b.units.some(e => e.side && e.type !== 'digger' && e.hp > 0 && e.x < edge) ? 1.6 : (this.hot || 0) - dt;
      if (this.peeks.length) { const p = this.peeks[0]; x = p.x; k = 5; if ((p.t -= dt) <= 0) this.peeks.shift(); } else if (over) { x = over.win === 1 ? this.S.statue.x + 40 : b.boss ? b.boss.x : this.F.statue ? this.F.statue.x - 40 : this.restX(); k = 4.5; }
      else if (u) { x = u.x + this.facing(u) * v.w / v.z * (far ? .36 : .13); k = 5; } else if (this.free || this.lostT > 0) { this.lostT -= dt; x = null; } else if (this.S.cmd === 'attack') x = b.front(this.S) + v.w / v.z * .14; else x = this.restX();
      if (x !== null) v.look(x, 1 - Math.exp(-k * dt)); const zoom = this.pinched || (far ? clamp(v.w / v.base * .86 / (u.range + 50), .7, 1.12) : u && !this.land ? 1.12 : 1); if (Math.abs(v.user - zoom) > .002) v.user += (zoom - v.user) * (1 - Math.exp(-5 * dt)); this.lift += (this.liftTo - this.lift) * (1 - Math.exp(-11 * dt)); if (Math.abs(this.lift - this.liftTo) < .4) this.lift = this.liftTo; v.lift = this.lift;
    }

    news(evs) {
      const s = this.app.sound, b = this.b; for (const [name, far, me] of this.view.react(evs)) s.play(name, far, me);
      for (const e of evs) switch (e.k) {
        case 'hit': if (e.me && e.crit && !this.view.calm) this.stop = .05; if (e.me) buzz(e.crit ? 22 : 8); if (e.mine) buzz(14); s.heat = Math.min(1, s.heat + .03); break;
        case 'crack': if (e.statue && e.side === 0) this.warn = 3; break;
        case 'die': if (e.mine) { this.toast(`Your ${UNITS[e.type].name} is a puddle now`); buzz(60); } break;
        case 'wave': this.say(e.left ? `Wave ${b.o.waves.length - e.left}` : 'Last wave', '', 1.3); break;
        case 'march': if (e.side && !b.over) { this.toast('Red is on the march'); s.play('drum', true, true); this.theirs.classList.remove('go'); void this.theirs.offsetWidth; this.theirs.classList.add('go'); } break;
        case 'rescue': this.say(e.side ? 'Red calls for backup' : 'Your statue calls for backup', '', 1.7); break;
        case 'topple': this.release(true); if (b.goal.type === 'boss' && e.side) { this.peek(e.x, 3.6); } break;
        case 'boss': this.say('The Eraser', 'It rubs people the wrong way.', 2.6); this.peek(e.x, 2.2); this.theirs.lastChild.textContent = 'Eraser'; if (!this.F.statue) this.strip.append(this.theirs); this.theirs.classList.add('pink'); break;
        case 'night': this.say(`Night ${e.n}`, e.n % 10 === 0 ? 'Something large is coming.' : '', 1.6); break;
        case 'nope': this.toast('Still catching breath'); s.play('no', false, true); break;
        case 'end': this.settle({ win: e.win === 0, stats: this.S.stats, t: b.t - b.over.t, night: b.night }); this.release(true); this.hud.classList.add('over'); s.playing = false; setTimeout(() => s.play(e.win ? 'lose' : 'win', false, true), 900); buzz(e.win ? 200 : [40, 60, 120]); break;
      }
    }

    refresh(dt = .1) {
      const b = this.b, S = this.S, u = this.me, s = this.app.sound; s.heat = Math.max(0, s.heat - dt * .12);
      this.set('gold', S.gold < 1e4 ? Math.floor(S.gold) : (S.gold / 1e3).toFixed(1) + 'k'); this.set('pop', `${b.pop(S)}/${S.popMax}`); this.set('clock', b.goal.type === 'survive' ? time(b.goal.t - b.t) : b.goal.type === 'endless' ? `Night ${b.night}` : time(b.t));
      const hp = (n, o) => { const k = clamp(o.hp / o.max, 0, 1); n.firstChild.style.transform = `scaleX(${k})`; n.classList.toggle('low', k < .3); }; hp(this.mine, S.statue); const foe = b.boss || b.units.find(q => q.U.boss) || this.F.statue; if (foe) hp(this.theirs, foe); else this.theirs.remove();
      for (const k in this.cards) { const n = this.cards[k], why = b.canTrain(0, k), q = S.queue[k] || [], c = b.cost(S, k); n.classList.toggle('off', !!why); n.classList.toggle('poor', why === 'gold'); const t = `${c}`; if (n.children[1].textContent !== t) { n.children[1].textContent = t; n.setAttribute('aria-label', `Hire ${UNITS[k].name}, ${c} gold`); } n.children[2].style.transform = `scaleY(${q.length ? clamp(q[0].t / q[0].T, 0, 1) : 0})`; const e = n.children[3]; if (e.hidden !== !q.length) e.hidden = !q.length; if (q.length && e.textContent !== `${q.length}`) e.textContent = q.length; }
      for (const k in this.orders) { const on = S.cmd === k; this.orders[k].classList.toggle('on', on); this.orders[k].setAttribute('aria-pressed', on); }
      for (const { s, n } of this.spells) { const w = s.cd > 0; n.classList.toggle('wait', w); n.style.setProperty('--k', w ? 1 - s.cd / s.max : 1); n.lastChild.textContent = w ? Math.ceil(s.cd) : ''; }
      if (u) { this.n.life.style.transform = `scaleX(${clamp(u.hp / u.max, 0, 1)})`; const w = u.sp > 0 && u.U.special; this.n.sp.classList.toggle('wait', !!w); this.n.sp.style.setProperty('--k', w ? 1 - u.sp / u.U.cd : 1); this.n.sp.lastChild.textContent = w ? Math.ceil(u.sp) : ''; const slow = u.every > 1.4 && u.cd > .1; this.n.hit.classList.toggle('wait', slow); this.n.hit.style.setProperty('--k', slow ? 1 - u.cd / u.full : 1); }
      this.warn -= dt; const far = this.warn > 0 && !b.over && this.view.sx(S.statue.x) < -20; if (this.n.alarm.hidden === far) this.n.alarm.hidden = !far; const idle = !u && !b.over && b.units.some(q => q.side === 0 && q.type !== 'digger' && q.hp > 0); this.n.steer.hidden = !idle;
      this.drawMap();
    }
    set(id, v) { const n = this.nodes?.[id] || ((this.nodes ||= {})[id] = this.q(id)); if (n.textContent !== `${v}`) n.textContent = v; }
    drawMap() {
      const cv = this.map, c = cv.getContext('2d'), W = cv.width, H = cv.height, b = this.b, s = W / b.w, v = this.view, half = v.w / 2 / v.z, d = H / 24; c.clearRect(0, 0, W, H);
      c.fillStyle = '#ffd23d66'; c.fillRect((v.cam.x - half) * s, 0, half * 2 * s, H); c.strokeStyle = '#14141c'; c.lineWidth = 1.5 * d; c.strokeRect((v.cam.x - half) * s, 1, half * 2 * s, H - 2);
      c.fillStyle = '#e0a21a'; for (const n of b.nodes) c.fillRect(n.x * s - 1.5 * d, H - 6 * d, 3 * d, 4 * d); c.fillStyle = '#8a5a34'; for (const w of b.walls) if (w.hp > 0) c.fillRect(w.x * s - 1.5 * d, 2 * d, 3 * d, H - 4 * d);
      for (const S of b.side) if (S.statue && S.statue.hp > 0) { c.fillStyle = S.i ? '#d93322' : '#2468e6'; c.fillRect(S.statue.x * s - 3 * d, 4 * d, 6 * d, H - 8 * d); }
      for (const u of b.units) { if (u.inside) continue; const r = (u.type === 'digger' ? 1.6 : 2.3) * Math.sqrt(u.big) * d; c.fillStyle = u.side ? (u.U.undead ? '#4b4f5e' : '#d93322') : u.id === b.ctl.id ? '#14141c' : '#2468e6'; c.beginPath(); c.arc(u.x * s, (5 + 12 * u.z) * d, r * (u.id === b.ctl.id ? 1.5 : 1), 0, 7); c.fill(); }
    }

    // ---------- the first lesson ----------
    teach() {
      const b = this.b, S = this.S, n = k => b.count(S, k), card = k => () => this.cards[k];
      this.lesson2 = [
        { say: 'Gold pays for everything. Hire one more Digger.', at: card('digger'), ok: () => n('digger') >= 3 },
        { say: 'Now two Slicers. They hold the swords.', at: card('slicer'), ok: () => n('slicer') >= 2 },
        { say: 'Tap a Slicer, or the round button, to steer it yourself.', sky: true, at: () => this.n.steer.hidden ? null : this.n.steer, ok: () => this.me, wait: () => b.units.some(u => u.side === 0 && u.type === 'slicer') },
        { say: 'Drag on the left to walk. The sword button swings.', sky: true, at: () => this.n.hit, ok: () => (this.walked ||= Math.hypot(b.ctl.mx, b.ctl.mz) > .3) && (this.swung ||= !!this.me?.act) || !this.me, min: 1.5 },
        { say: 'It hits twice as hard while you steer it. Let go whenever you like.', sky: true, at: () => this.q('free'), ok: () => !this.me, max: 9 },
        { say: 'Four Slicers will do for a start. Then press Attack, and keep hiring.', at: () => n('slicer') >= 4 ? this.orders.attack : this.cards.slicer, ok: () => S.cmd === 'attack', wait: () => !this.me },
        { say: 'Off they go. Keep the Slicers coming until that statue falls!', at: () => null, ok: () => false, max: 5 },
      ];
      this.coach = el('div', { class: 'coach' }, el('p'), el('button', { type: 'button', onclick: () => this.endLesson() }, 'Skip')); this.hud.append(this.coach); this.lt = -1.6; this.li = 0; this.coach.hidden = true;
    }
    lessonStep(dt) {
      const L = this.lesson2[this.li]; if (!L || this.b.over) return this.endLesson(); this.lt += dt; if (this.lt < 0) return;
      if (L.wait && !L.wait()) { this.coach.hidden = true; this.glow(null); return; } if (this.coach.hidden || this.shown !== this.li) { this.shown = this.li; this.coach.hidden = false; this.coach.firstChild.textContent = L.say; }
      const at = L.at(); this.glow(at); if (at && !L.sky) { const r = at.getBoundingClientRect(), c = this.coach.getBoundingClientRect(), x = clamp(r.left + r.width / 2 - c.width / 2, 8, this.w - c.width - 8), below = r.top < this.h * .4; this.coach.style.left = x + 'px'; this.coach.style.top = (below ? r.bottom + 14 : r.top - c.height - 14) + 'px'; this.coach.style.setProperty('--tip', clamp(r.left + r.width / 2 - x, 18, c.width - 18) + 'px'); this.coach.className = 'coach ' + (below ? 'up' : 'down'); } else { this.coach.className = 'coach'; this.coach.style.left = this.w / 2 - this.coach.offsetWidth / 2 + 'px'; this.coach.style.top = this.view.field.top + 14 + 'px'; }
      if (this.lt > (L.min || .4) && L.ok() || L.max && this.lt > L.max) { this.li++; this.lt = -.25; this.app.sound.play('pop', false, true); }
    }
    glow(n) { if (this.lit === n) return; this.lit?.classList.remove('lit'); this.lit = n; n?.classList.add('lit'); }
    endLesson() { this.glow(null); this.coach?.remove(); this.lesson2 = null; }

    close() { this.closed = true; this.off.abort(); this.hud.remove(); this.view.lift = 0; this.view.user = 1; this.b.ctl.id = 0; }
  }
  SS.Play = Play;
})();
