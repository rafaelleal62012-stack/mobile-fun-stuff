// Everything around the battles: title, pages, army, rivals, saving, and the main loop.
(() => {
  const SS = globalThis.SS, { UNITS, HIRE, UPS, UPMAX, INKS, SPELLS, DIFFS, LEVELS, RULES, RIVALS, CARDS, TIPS, LINES, View, Battle, Sound, Play } = SS, { $, el, icon, face, time, pickOne, spellIcon, cardIcon } = SS.ui;

  // ---------- the save ----------
  const KEY = 'sticks-and-statues-v1', fresh = () => ({ crowns: {}, up: {}, inks: {}, bottles: {}, drops: 0, spells: {}, loadout: ['rain', 'heal', 'rage'], best: 0, run: 0, golden: 0, silver: 0, diff: 1, cup: null, seen: {}, set: { sound: true, music: true, shake: true } });
  const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)), f = fresh(); return s && typeof s === 'object' ? { ...f, ...s, set: { ...f.set, ...s.set } } : f; } catch { return fresh(); } };
  const page = id => LEVELS.findIndex(l => l.id === id), roman = ['no crown', 'pencil crown', 'pen crown', 'marker crown'], PASSING = ['card', 'fight', 'play'];

  class App {
    constructor() {
      this.save = load(); this.trail = ['title']; this.at = 0; this.id = Math.random(); this.view = new View($('#view')); this.sound = new Sound(); this.screen = $('#screen'); this.over = $('#over'); this.play = null; this.last = 0; this.lag = 0; this.tune();
      const wake = () => { this.sound.start(); }; for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, () => { document.body.classList.toggle('keys', e === 'keydown'); wake(); }, { passive: true }); // focus rings only for keyboards
      document.addEventListener('visibilitychange', () => document.hidden ? this.sound.sleep() : this.sound.wake());
      document.addEventListener('click', e => { if (e.target.closest?.('#screen button, #over button')) this.sound.play('click', false, true); });
      this.taps(); addEventListener('gesturestart', e => e.preventDefault(), { passive: false }); addEventListener('popstate', e => this.back(e.state)); addEventListener('keydown', e => { if (e.key === 'Escape' && !this.play && this.over.firstChild) this.sheet(null); });
      // the same game in another tab: take over what was won there instead of writing over it
      addEventListener('storage', e => { if (e.key !== KEY || !e.newValue) return; const s = load(); Object.assign(this.save.set, s.set); Object.assign(this.save, s, { set: this.save.set }); this.tune(); if (!this.play) { this.sheet(null); this.draw(true); } });
      addEventListener('resize', () => { if (!this.play) this.place(); }); addEventListener('contextmenu', e => { if (e.target.closest?.('canvas, button')) e.preventDefault(); });
      try { history.replaceState({ i: 0, id: this.id }, ''); } catch { /* some frames forbid it */ }
      const run = this.save.run, was = run ? this.bank(run) : null; this.go('title', null, false); if (was) this.note(`Your last run still counts: night ${run}, ${was.drops} ink drops`); // the page was closed in the middle of it
      document.fonts?.ready?.then(() => { if (this.name === 'title' && !this.play) this.place(); }); requestAnimationFrame(t => this.loop(t));
    }
    store() { try { localStorage.setItem(KEY, JSON.stringify(this.save)); } catch { /* private window: play on without saving */ } }
    tune() { const s = this.save.set; this.sound.sound = s.sound; this.sound.music = s.music; this.view.calm = !s.shake || matchMedia('(prefers-reduced-motion:reduce)').matches; }

    // ---------- what you have ----------
    won(id) { return this.save.crowns[id] || 0; }
    get units() { return HIRE.filter(k => k === 'digger' || k === 'slicer' || LEVELS.some(l => l.gives.unit === k && this.won(l.id))); }
    get points() { return LEVELS.reduce((n, l) => n + (this.won(l.id) ? 1 + this.won(l.id) : 0), 0) - Object.values(this.save.up).reduce((a, n) => a + n, 0); }
    get scribbles() { return !!this.won('p3'); }
    owns(id) { return !SPELLS[id].price || this.save.spells[id]; }
    get kit() { const s = this.save; return { roster: this.units, up: { ...s.up }, inks: { ...s.inks }, spells: this.scribbles ? s.loadout.filter(k => SPELLS[k] && this.owns(k)).slice(0, 3) : [] }; }
    get nextPage() { const i = LEVELS.findIndex(l => !this.won(l.id)); return i < 0 ? LEVELS.length - 1 : i; }
    open(i) { return i === 0 || !!this.won(LEVELS[i - 1].id); }

    // ---------- getting around ----------
    go(name, arg = null, push = true) {
      if (push) this.mark(name); this.fill(null); this.stop(); this.sound.playing = name === 'title' && !!this.sound.ac; this.sound.minor = false; this.name = name; this.arg = arg;
      this.draw(); if (name === 'title' || !this.demo) this.showreel(); this.place();
    }
    draw(keep) { this.changed = performance.now(); const y = keep ? this.screen.scrollTop : 0; this.screen.className = this.name; this.screen.replaceChildren(this[this.name + 'Page'](this.arg)); this.screen.scrollTop = y; }
    // The trail is what the phone's Back button walks along, one step at a time. First the title, then one entry per screen, then whatever passes: a card, or a fight and the first tap in it.
    mark(name) {
      const T = this.trail; let i = T.indexOf(name); if (i < 0 && name !== 'play') { i = T.findIndex(n => PASSING.includes(n)); if (i > 0) T[i] = name; }
      if (i < 0) T.push(name); else T.length = i + 1; this.align();
    }
    /** Brings the browser's history in line with the trail. Going back takes a moment, and until then nothing may be added. */
    align() {
      if (this.moving) return; const top = this.trail.length - 1;
      try {
        while (this.at < top) { history.pushState({ i: this.at + 1, id: this.id }, ''); this.at++; } if (this.at === top) return;
        if (history.state?.id !== this.id || history.state.i !== this.at) { this.at = top; return; } // these are not our steps, so leave them alone
        this.moving = true; setTimeout(() => { this.moving = false; }, 700); history.go(top - this.at);
      } catch { /* some frames forbid it */ }
    }
    back(s) {
      if (s?.id !== this.id) return history.back(); // left over from before a reload
      this.at = s.i; if (this.moving) { this.moving = false; return this.align(); } const T = this.trail, top = T.length - 1, p = this.play; if (s.i >= top) return this.align(); // Forward leads nowhere
      const shut = T[top] === 'card' && s.i === top - 1; T.length = s.i + 1; if (p && !p.paused && !p.b.over) return p.pause(); if (shut && !p) return this.fill(null);
      while (PASSING.includes(T[T.length - 1])) T.pop(); this.align(); this.go(T[T.length - 1], null, false);
    }
    /** Shows a card over a menu. One that opens by itself gets no step of its own, because browsers skip those. */
    sheet(node, auto) { if (node && !auto && !this.over.firstChild) this.mark('card'); this.fill(node); if (!node && this.trail[this.trail.length - 1] === 'card') { this.trail.pop(); this.align(); } }
    fill(node) { this.changed = this.born = performance.now(); this.over.replaceChildren(...(node ? [node] : [])); if (node) { (node.querySelector('[autofocus]') || node.querySelector('button'))?.focus?.({ preventScroll: true }); } }
    paper(title, body, o = {}) { return el('div', { class: 'page' + (o.wide ? ' wide' : '') }, el('header', {}, el('button', { class: 'back', type: 'button', 'aria-label': 'Back', html: icon('back'), onclick: () => this.go(o.to || 'title') }), el('h2', {}, title), o.purse === false ? null : el('div', { class: 'wallet', title: 'Ink drops' }, el('i', { html: icon('drop') }), el('b', {}, `${this.save.drops}`))), body); }
    btn(text, f, cls = '', extra = {}) { return el('button', { class: 'btn ' + cls, type: 'button', onclick: f, ...extra }, text); }

    /** Every tap on a button comes through here, because two things go wrong otherwise. Browsers make no click while another finger is down, and in a battle one thumb always is. And a quick second tap lands on whatever has just appeared in that spot. */
    taps() {
      const from = new Map(), ours = '.hud button, #over button', name = n => n.getAttribute('aria-label') || n.textContent;
      // true for a tap that was meant for something that is no longer there
      const stray = (what, n, x, y, [x0, y0, t0] = [x, y, performance.now()]) => {
        const L = this.tapped, t = performance.now(), near = !!L && (Math.hypot(x0 - L.x, y0 - L.y) < 32 || Math.hypot(x0 - L.x0, y0 - L.y0) < 32), old = near && L.what !== what && t - L.t < 550 && (L.old || this.changed >= L.t0 || !!n && L.n === n);
        this.tapped = old ? { ...L, t, old } : { what, n, x, y, x0, y0, t0, t }; return old || !!n?.closest('.sudden') && t - this.born < 500;
      };
      document.addEventListener('touchstart', e => { if (e.touches.length === e.changedTouches.length) from.clear(); for (const t of Array.from(e.changedTouches)) from.set(t.identifier, [t.clientX, t.clientY, performance.now()]); }, { capture: true, passive: true });
      document.addEventListener('touchcancel', e => { for (const t of Array.from(e.changedTouches)) from.delete(t.identifier); }, true);
      document.addEventListener('touchend', e => {
        if (e.target.closest?.(ours)) { this.touched = performance.now(); if (e.cancelable) e.preventDefault(); } // no click from the browser as well
        for (const t of Array.from(e.changedTouches)) {
          const s = from.get(t.identifier), n = t.target.closest?.(ours), x = t.clientX, y = t.clientY; from.delete(t.identifier); if (!s) continue;
          if (!n || n.matches('.round')) { if (t.target.closest?.('.hud, #view')) stray('the battle', null, x, y, s); continue; }
          const r = n.getBoundingClientRect(); if (x < r.left || x > r.right || y < r.top || y > r.bottom || n.closest('#over') && Math.hypot(x - s[0], y - s[1]) > 14) continue; // slid off, or scrolling
          if (!stray(name(n), n, x, y, s)) n.click();
        }
      }, { capture: true, passive: false });
      document.addEventListener('click', e => { const n = e.isTrusted && e.target.closest?.('button'); if (n && (n.matches(ours) && performance.now() - this.touched < 400 || stray(name(n), n, e.clientX, e.clientY))) { e.stopImmediatePropagation(); e.preventDefault(); } }, true); // mouse, keys and menu pages
    }

    // ---------- the battle nobody asked for, behind the title ----------
    showreel() {
      const mix = [{ slicer: 3, archer: 2, shield: 2 }, { slicer: 2, archer: 2, shield: 1, hexer: .7, patch: .6 }, { slicer: 3, archer: 1, shield: 1, lump: 1 }], side = i => ({ gold: 1100, diggers: 3, tier: i ? 1 : 2, income: 1.7, up: { cap: 1 + i, plate: 1 + i }, start: { slicer: 2, archer: 1, shield: 1 }, brain: { mix: pickOne(mix), eco: 5, first: 5 + 4 * Math.random(), every: 18, nerve: .7 } });
      this.demo = new Battle({ seed: Math.random() * 1e9 | 0, width: 1750, you: side(0), foe: side(1) }); this.view.setBattle(this.demo, pickOne(['meadow', 'autumn', 'hills', 'canyon', 'sunset', 'swamp'])); this.view.look(875); for (let i = 0; i < 540; i++) { this.demo.step(); this.demo.ev.length = 0; }
    }
    place() { const w = innerWidth, h = innerHeight, menu = $('#screen .menu'), land = w > h * 1.05, r = menu?.getBoundingClientRect(); this.view.user = 1; this.view.lift = 0; this.side = land && r ? (w - r.left) / 2 : 0; this.view.resize(w, h, devicePixelRatio || 1, { top: land || !r ? 0 : h * .2, bottom: land || !r ? h : Math.min(h, r.top + 8) }); this.covered = this.name !== 'title' && w < 700; }
    reel(dt) {
      const b = this.demo, v = this.view; if (!b || this.covered) return; b.step(); if (dt > .02) b.step(); v.react(b.ev); b.ev.length = 0;
      let x = 0, n = 0; for (const u of b.units) if (u.tgt && u.type !== 'digger') { x += u.x; n++; } const at = b.over ? b.side[1 - b.over.win].statue.x : n ? x / n : (b.front(b.side[0]) + b.front(b.side[1])) / 2; v.look(at + this.side / v.z, 1 - Math.exp(-1.4 * dt)); v.draw(dt); if (b.over && b.over.t > 4.5 || b.t > 400) this.showreel();
    }

    loop(now) {
      requestAnimationFrame(t => this.loop(t)); const dt = Math.min(.1, (now - this.last) / 1000 || 0); this.last = now; if (document.hidden) return; if (this.play) this.play.frame(dt); else this.reel(dt);
      // if the phone is struggling, draw with fewer pixels rather than fewer frames
      if (dt > 0 && dt < .1) this.lag += (dt - this.lag) * .02; if (this.lag > .027 && this.view.quality === 1 && now > 6000) { this.view.quality = .7; this.lag = .016; this.play ? this.play.layout() : this.place(); }
    }

    // ---------- title ----------
    titlePage() {
      const n = this.nextPage, all = LEVELS.every(l => this.won(l.id)), first = !this.won('p1'), pts = this.points, mode = (name, small, to, lock) => el('button', { class: 'btn mode' + (lock ? ' shut' : ''), type: 'button', 'aria-disabled': lock ? 'true' : null, onclick: () => lock ? this.note(lock) : to() }, el('b', {}, name), el('small', {}, lock || small), lock ? el('i', { html: icon('lock') }) : null);
      return el('div', { class: 'cover' }, el('h1', { 'aria-label': 'Sticks and Statues' }, el('span', { class: 'a' }, 'Sticks'), el('span', { class: 'b' }, '&'), el('span', { class: 'c' }, 'Statues')), el('p', { class: 'tag' }, 'A very serious war between badly drawn people.'),
        el('nav', { class: 'menu' }, el('button', { class: 'btn go big', type: 'button', autofocus: true, onclick: () => first ? this.start({ kind: 'page', i: 0 }) : this.go('pages', all ? null : n) }, el('b', {}, first ? 'Play' : all ? 'Pages' : 'Continue'), first ? null : el('small', {}, all ? 'All twelve won. Go for crowns.' : `Page ${n + 1}: ${LEVELS[n].name}`)),
          el('div', { class: 'two' }, mode('Rival cup', this.save.cup ? `Round ${this.save.cup.at + 1} of 3` : this.save.golden ? `Golden pencils: ${this.save.golden}` : 'Three oddballs, three rounds', () => this.go('cup'), this.won('p3') ? '' : 'Win page 3 first'), mode('Endless nights', this.save.best ? `Best: night ${this.save.best}` : 'How long can you hold?', () => this.nights(), this.won('p6') ? '' : 'Win page 6 first')),
          el('div', { class: 'two' }, el('button', { class: 'btn', type: 'button', onclick: () => this.go('army') }, el('b', {}, 'Army'), pts > 0 ? el('em', { class: 'dot' }, `${pts}`) : null), el('button', { class: 'btn', type: 'button', onclick: () => this.settings() }, el('b', {}, 'Settings')))));
    }
    note(s) { const n = $('#note'); n.textContent = s; n.classList.remove('go'); void n.offsetWidth; n.classList.add('go'); this.sound.play('no', false, true); }

    // ---------- pages ----------
    scene(L, w, h, o = {}) {
      const c = el('canvas', { class: 'thumb', 'aria-hidden': 'true' }); c.style.aspectRatio = `${w} / ${h}`; const set = L.waves ? L.waves.flatMap(x => Object.keys(x[1])) : Object.keys(L.foe.brain.mix), seen = [...new Set(set)], army = L.waves ? [...seen, ...seen].slice(0, 5) : seen.length < 3 ? [...seen, ...seen, seen[0]].slice(0, 3) : seen.slice(0, 4);
      View.thumb(c, L.scene, army, { w, h, statue: !L.waves, wall: !!L.walls, look: L.waves ? 1700 : 1690, seed: 11 + page(L.id), t: L.scene === 'dusk' ? 40 : 60, ...o }); return c;
    }
    crowns(id) { const c = this.won(id); return el('span', { class: 'crowns', role: 'img', 'aria-label': roman[c] }, DIFFS.map((d, i) => el('i', { class: i < c ? 'on d' + i : '', html: icon('crown') }))); }
    pagesPage(openAt) {
      const next = this.nextPage, all = LEVELS.every(l => this.won(l.id));
      if (openAt !== null && openAt !== undefined && this.open(openAt)) setTimeout(() => { if (this.name === 'pages' && !this.play && !this.over.firstChild) this.brief(openAt, true); }, 60);
      return this.paper('Pages', el('div', { class: 'leaves' }, LEVELS.map((L, i) => this.open(i) ? el('button', { class: 'leaf' + (i === next && !all ? ' next' : ''), type: 'button', onclick: () => this.brief(i) }, this.scene(L, 200, 104), el('b', {}, `${i + 1}. ${L.name}`), this.crowns(L.id)) : el('div', { class: 'leaf shut' }, el('i', { html: icon('lock') }), el('b', {}, `${i + 1}. ${L.name}`)))), { wide: true });
    }
    difficulty(redo) { return el('div', { class: 'diffs', role: 'radiogroup', 'aria-label': 'Difficulty' }, DIFFS.map((d, i) => el('button', { type: 'button', role: 'radio', 'aria-checked': `${this.save.diff === i}`, class: 'diff d' + i + (this.save.diff === i ? ' on' : ''), onclick: () => { this.save.diff = i; this.store(); redo(); } }, el('b', {}, d.name), el('small', {}, d.note)))); }
    packed(redo) {
      if (!this.scribbles) return null; const mine = this.kit.spells;
      return el('div', { class: 'packed' }, el('span', {}, 'Scribbles'), mine.map(k => el('i', { class: 'spellet', title: SPELLS[k].name, html: spellIcon(k) })), Array.from({ length: 3 - mine.length }, () => el('i', { class: 'spellet none' })), el('button', { class: 'link', type: 'button', onclick: () => this.swap(redo) }, 'Change'));
    }
    brief(i, auto) {
      const L = LEVELS[i], redo = () => this.brief(i), foes = L.waves ? [...new Set(L.waves.flatMap(w => Object.keys(w[1])))] : Object.keys(L.foe.brain.mix), pts = this.points, gift = L.gives;
      const prize = this.won(L.id) ? null : gift.unit ? [face(gift.unit, 34, 38), `Win to recruit the ${UNITS[gift.unit].name}`] : gift.spells ? [el('i', { class: 'spellet', html: spellIcon('rain') }), 'Win to learn Scribbles'] : gift.endless ? [el('i', { class: 'spellet', html: icon('clock') }), 'Win to open Endless nights'] : [el('i', { html: icon('drop') }), `Win for ${gift.drops} extra ink drops`];
      this.sheet(el('div', { class: 'card-sheet brief', role: 'dialog', 'aria-label': L.name }, el('button', { class: 'x', type: 'button', 'aria-label': 'Close', html: icon('close'), onclick: () => this.sheet(null) }), this.scene(L, 420, 150, { look: L.waves ? 1640 : 1610 }), el('div', { class: 'in' }, el('h3', {}, L.name), el('p', { class: 'joke' }, L.line), el('p', { class: 'goal' }, el('b', {}, 'Goal: '), L.goal),
        el('div', { class: 'meet' }, foes.map(k => el('figure', {}, face(k, 44, 48, { side: 1, flip: true }), el('figcaption', {}, UNITS[k].name))), L.boss ? el('figure', {}, el('span', { class: 'who' }, '?'), el('figcaption', {}, 'Who?')) : null), prize ? el('p', { class: 'prize' }, prize) : null, this.difficulty(redo), this.packed(redo),
        el('div', { class: 'row' }, this.btn(pts > 0 ? `Army (${pts} to spend)` : 'Army', () => this.go('army')), this.btn('Fight', () => this.start({ kind: 'page', i }), 'go', { autofocus: true })))), auto);
    }

    // ---------- fights ----------
    start(mode) {
      const D = DIFFS[this.save.diff], seed = Math.random() * 1e9 | 0, kit = this.kit; let battle, scene, title, sub, lesson = false; this.mark('fight'); this.fill(null); this.stop(); this.demo = null; this.mode = mode;
      if (mode.kind === 'page') { const L = LEVELS[mode.i]; battle = SS.setup(L, D, kit, seed); scene = L.scene; title = L.name; sub = L.goal; lesson = !!L.teach && !this.won(L.id); }
      else if (mode.kind === 'cup') { const c = this.save.cup, R = RIVALS.find(r => r.id === c.who[c.at]); battle = SS.duel(R, c.rules[c.at], D, kit, seed); scene = ['hills', 'desert', 'autumn', 'swamp', 'sunset', 'meadow', 'night', 'canyon'][R.power]; title = R.name; sub = `“${R.line}”`; }
      else { battle = SS.endless(kit, seed); scene = 'night'; title = 'Endless nights'; sub = 'The first ones arrive in a few seconds.'; }
      this.screen.className = 'fight'; this.screen.replaceChildren(); this.name = 'fight';
      this.play = new Play({ app: this, battle, scene, title, sub, lesson, settle: r => this.tally(r), done: () => this.finish() }); this.sound.playing = true; this.sound.heat = 0; this.sound.minor = ['night', 'swamp', 'blank', 'storm'].includes(scene); if (mode.kind === 'endless') this.first = setTimeout(() => { if (this.play?.b === battle && !battle.night) battle.nextNight(); }, 6000);
    }
    /** Closes the battle, over or not. An unfinished endless run still counts, and so does walking out of a cup round you were losing. */
    stop() {
      const p = this.play; if (!p) return; clearTimeout(this.first); if (!p.b.over && this.mode.kind === 'endless') this.bank(p.b.night + (p.b.dawn ? 1 : 0)); if (this.losing) { this.save.cup.lost = true; this.store(); }
      p.close(); this.play = null;
    }
    get losing() { const p = this.play; return !!p && this.mode.kind === 'cup' && !p.b.over && p.S.statue.hp < p.S.statue.max / 2; }
    leave() { const k = this.mode.kind; this.go(k === 'page' ? 'pages' : k === 'cup' ? 'cup' : 'title'); }
    bank(night) { const s = this.save, drops = Math.max(0, night - 1) * 9, record = night > s.best; s.best = Math.max(s.best, night); s.drops += drops; s.run = 0; this.store(); return { drops, record }; }
    carryOn(p) { for (const k of ['fight', 'play']) if (!this.trail.includes(k)) this.mark(k); this.fill(p.dawning ? this.dealt : null); p.resume(); }
    pauseMenu(p) {
      const cost = this.losing ? ' (counts as a loss)' : ''; this.fill(el('div', { class: 'card-sheet small', role: 'dialog', 'aria-label': 'Paused' }, el('div', { class: 'in' }, el('h3', {}, 'Paused'), el('p', { class: 'joke' }, pickOne(LINES.pause)), this.btn('Carry on', () => this.carryOn(p), 'go', { autofocus: true }), this.btn('Start again' + cost, () => this.start(this.mode)), this.toggles(), this.btn(this.mode.kind === 'endless' ? 'Stop here' : 'Leave' + cost, () => this.leave()), el('p', { class: 'tip' }, pickOne(TIPS)))));
    }
    dawn(p, night) {
      this.save.run = night + 1; this.store(); // so the run still counts if the phone drops the page
      const b = p.b, bad = k => k === 'tower' && b.side[0].tower >= 6 || k === 'lump' && night < 4 || k === 'guard' && night < 2 || k === 'wall' && b.walls.some(w => w.hp > w.max * .4) || k === 'stone' && b.side[0].statue.hp >= b.side[0].statue.max * .97 && Math.random() < .7 || k === 'spells' && !b.side[0].spells.length || k === 'heads' && b.side[0].mod.head > .6, L = Object.keys(CARDS).filter(k => !bad(k)), pick = []; while (pick.length < 3) pick.push(L.splice(Math.random() * L.length | 0, 1)[0]);
      const art = k => ({ squad: 'slicer', guard: 'shield', lump: 'lump' })[k];
      this.fill(this.dealt = el('div', { class: 'dawn sudden', role: 'dialog', 'aria-label': 'Pick a card' }, el('h3', {}, `Night ${night} is over`), el('p', {}, 'Pick one before the next.'), el('div', { class: 'picks' }, pick.map(k => el('button', { class: 'pick', type: 'button', onclick: () => { this.fill(null); b.card(k); this.sound.play('buy', false, true); p.dawning = false; b.nextNight(); } }, art(k) ? face(art(k), 52, 54) : el('i', { html: cardIcon(k) }), el('b', {}, CARDS[k].name), el('small', {}, CARDS[k].does)))), this.btn('Stop here', () => this.leave(), 'quiet')));
    }
    /** Works out what a battle was worth and saves it, the moment it is decided. */
    tally(r) {
      const s = this.save, m = this.mode, D = DIFFS[s.diff], extra = []; let drops = 0, title, line, next = [], tip = null; this.sound.playing = false; clearTimeout(this.first);
      if (m.kind === 'page') {
        const L = LEVELS[m.i], had = this.won(L.id), now = r.win ? s.diff + 1 : 0, gift = L.gives, last = m.i === LEVELS.length - 1;
        if (r.win) {
          drops = Math.round(20 * D.drops) + (had ? now > had ? 30 : 0 : 30 + (gift.drops || 0)); if (now > had) { s.crowns[L.id] = now; const p = had ? now - had : now + 1; extra.push(['crown', `${D.name} crown, and ${p} upgrade ${p === 1 ? 'point' : 'points'}`]); }
          if (!had) { if (gift.unit) extra.push([gift.unit, `${UNITS[gift.unit].name} joins you. ${UNITS[gift.unit].job}`]); if (gift.spells) extra.push(['rain', 'Scribbles unlocked: arrow rain, plasters and fizzy drinks.'], ['star', 'The Rival cup is open.']); if (gift.endless) extra.push(['clock', 'Endless nights is open.']); }
          title = last && !had ? 'You saved the book' : 'You won'; line = last ? 'Everybody is redrawn, slightly worse than before. They love it.' : pickOne(L.survive ? LINES.held : LINES.win); next = [last ? this.btn('Pages', () => this.go('pages'), 'go') : this.btn('Next page', () => this.go('pages', m.i + 1), 'go', { autofocus: true }), this.btn('Again', () => this.start(m))];
        } else { title = 'You lost'; line = pickOne(LINES.lose); tip = this.points > 0 ? `You have ${this.points} upgrade ${this.points === 1 ? 'point' : 'points'} to spend.` : pickOne(TIPS); drops = Math.round(Math.min(10, r.t / 30)); next = [this.btn('Try again', () => this.start(m), 'go', { autofocus: true }), s.diff > 0 ? this.btn(`Try in ${DIFFS[s.diff - 1].name.toLowerCase()}`, () => { s.diff--; this.store(); this.start(m); }) : null, this.btn('Army', () => this.go('army'))]; }
        next.push(this.btn('Pages', () => this.go('pages'), 'quiet')); if (last && r.win) next.splice(2);
      } else if (m.kind === 'cup') {
        const c = s.cup, R = RIVALS.find(x => x.id === c.who[c.at]); title = r.win ? 'You won' : 'You lost'; line = `${R.name}: “${r.win ? R.lose : R.win}”`;
        if (r.win) { drops = Math.round(35 * D.drops); c.at++; if (c.at > 2) { const gold = !c.lost; drops += Math.round((gold ? 120 : 60) * D.drops); s[gold ? 'golden' : 'silver']++; s.cup = null; title = gold ? 'Golden pencil!' : 'Silver pencil'; extra.push(['star', gold ? 'Three rounds without a single loss.' : 'You won the cup. Win it without losing a round for gold.']); next = [this.btn('Back to the cup', () => this.go('cup'), 'go', { autofocus: true })]; } else next = [this.btn(`Round ${c.at + 1}`, () => this.go('cup'), 'go', { autofocus: true })]; }
        else { c.lost = true; tip = R.note; next = [this.btn('Rematch', () => this.start(m), 'go', { autofocus: true }), this.btn('Army', () => this.go('army')), this.btn('Leave', () => this.go('cup'), 'quiet')]; }
      } else { const k = this.bank(r.night); drops = k.drops; title = `Night ${r.night}`; line = k.record ? 'That is your best yet.' : `Your best is night ${s.best}.`; tip = pickOne(TIPS); next = [this.btn('Once more', () => this.start(m), 'go', { autofocus: true }), this.btn('Army', () => this.go('army')), this.btn('Leave', () => this.go('title'), 'quiet')]; }
      if (m.kind !== 'endless') s.drops += drops; this.store(); this.outcome = { r, title, line, next, tip, drops, extra };
    }
    /** Shows it, once the statue has finished falling. */
    finish() {
      const { r, title, line, next, tip, drops, extra } = this.outcome;
      const stat = (n, t) => el('div', {}, el('b', {}, `${n}`), el('span', {}, t)), art = k => UNITS[k] ? face(k, 40, 44) : el('i', { html: SPELLS[k] ? spellIcon(k) : icon(k) });
      this.fill(el('div', { class: 'card-sheet sudden result ' + (r.win ? 'good' : 'bad'), role: 'dialog', 'aria-label': title }, el('div', { class: 'in' }, el('h3', {}, title), el('p', { class: 'joke' }, line), el('div', { class: 'stats' }, stat(time(r.t), 'time'), stat(r.stats.kills, 'splatted'), stat(r.stats.lost, 'lost'), stat(`+${drops}`, 'ink drops')), extra.map(([k, t]) => el('p', { class: 'prize' }, art(k), t)), tip ? el('p', { class: 'tip' }, tip) : null, el('div', { class: 'col' }, next)))); if (extra.length) this.sound.play('buy', false, true);
    }
    nights() { const redo = () => this.nights(); this.sheet(el('div', { class: 'card-sheet', role: 'dialog', 'aria-label': 'Endless nights' }, el('button', { class: 'x', type: 'button', 'aria-label': 'Close', html: icon('close'), onclick: () => this.sheet(null) }), this.scene(LEVELS[5], 420, 150, { look: 1640 }), el('div', { class: 'in' }, el('h3', {}, 'Endless nights'), el('p', { class: 'joke' }, 'Smudges come every night, and there is always a next night. Pick a card each dawn. Every unit is on loan, even ones you have not met.'), this.save.best ? el('p', { class: 'goal' }, el('b', {}, 'Your best: '), `night ${this.save.best}`) : null, this.packed(redo), el('div', { class: 'row' }, this.btn('Army', () => this.go('army')), this.btn('Start', () => this.start({ kind: 'endless' }), 'go', { autofocus: true }))))); }

    // ---------- rival cup ----------
    cupPage() {
      const s = this.save, c = s.cup, mug = (R, w) => { const n = el('canvas', { class: 'mug', 'aria-hidden': 'true' }); View.rival(n, R, { w, h: w }); return n; }, body = el('div', { class: 'cup' });
      if (!c) body.append(el('p', { class: 'lead' }, 'Three rounds, three rivals, one odd rule each. Lose a round and you can try it again, but only a clean run wins the golden pencil. Every unit is on loan for the day.'), el('div', { class: 'mugs' }, RIVALS.map(R => mug(R, 62))), el('div', { class: 'medals' }, el('span', {}, el('i', { class: 'gold', html: icon('star') }), `Golden pencils: ${s.golden}`), el('span', {}, el('i', { class: 'silver', html: icon('star') }), `Silver: ${s.silver}`)), this.difficulty(() => this.draw(true)), this.packed(() => this.draw(true)) || '', this.btn('Draw three names', () => { const L = [...RIVALS]; while (L.length > 3) L.splice(Math.random() * L.length | 0, 1); const rules = Object.keys(RULES); s.cup = { who: L.map(r => r.id), rules: L.map((_, i) => i ? pickOne(rules) : 'classic'), at: 0, lost: false }; this.store(); this.draw(); }, 'go big', { autofocus: true }));
      else { const at = c.at; body.append(...c.who.map((id, i) => { const R = RIVALS.find(r => r.id === id), rule = RULES[c.rules[i]]; return el('div', { class: 'bout' + (i < at ? ' done' : i === at ? ' now' : '') }, mug(R, 76), el('div', {}, el('b', {}, R.name), el('q', {}, i < at ? R.lose : R.line), el('small', {}, i < at ? 'Beaten' : R.note), c.rules[i] !== 'classic' && i >= at ? el('small', { class: 'rule' }, `${rule.name}. ${rule.does}`) : null)); }), this.difficulty(() => this.draw(true)), this.packed(() => this.draw(true)) || '', el('div', { class: 'row' }, this.btn('Give up the cup', e => { if (e.currentTarget.dataset.sure) { s.cup = null; this.store(); this.draw(); } else { e.currentTarget.dataset.sure = 1; e.currentTarget.textContent = 'Sure?'; } }), this.btn(`Fight round ${at + 1}`, () => this.start({ kind: 'cup' }), 'go', { autofocus: true }))); }
      return this.paper('Rival cup', body);
    }

    // ---------- army ----------
    armyPage(tab) {
      tab = tab || 'up'; const s = this.save, tabs = [['up', 'Upgrades'], ['ink', 'Inks'], ['spell', 'Scribbles']], flip = t => { this.arg = t; this.draw(); };
      const body = el('div', { class: 'army' }, el('div', { class: 'tabs', role: 'tablist' }, tabs.map(([k, n]) => el('button', { type: 'button', role: 'tab', 'aria-selected': `${k === tab}`, class: k === tab ? 'on' : '', onclick: () => flip(k) }, n))), this[tab + 'Tab']()); return this.paper('Army', body, { wide: tab === 'up' });
    }
    upTab() {
      const s = this.save, left = this.points, used = Object.values(s.up).some(Boolean), groups = [...this.units, 'statue'], set = (k, n) => { s.up[k] = n; if (!n) delete s.up[k]; this.store(); this.sound.play(n ? 'buy' : 'pop', false, true); this.draw(true); };
      const row = ([k, U]) => { const n = s.up[k] || 0; return el('div', { class: 'track' }, el('div', {}, el('b', {}, U.name), el('small', {}, U.each)), el('button', { type: 'button', class: 'pm', disabled: !n, 'aria-label': `Take a point back from ${U.name}`, onclick: () => set(k, n - 1) }, '–'), el('span', { class: 'pips', role: 'img', 'aria-label': `${n} of ${UPMAX}` }, Array.from({ length: UPMAX }, (_, i) => el('i', { class: i < n ? 'on' : '' }))), el('button', { type: 'button', class: 'pm', disabled: n >= UPMAX || left < 1, 'aria-label': `Add a point to ${U.name}`, onclick: () => set(k, n + 1) }, '+')); };
      const statue = () => { const c = el('canvas', { class: 'face' }); c.style.width = '60px'; c.style.height = '70px'; View.idol(c, { w: 60, h: 70, crown: s.up.crown || 0 }); return c; };
      return el('div', {}, el('div', { class: 'points' }, el('b', {}, `${left}`), el('span', {}, left === 1 ? 'point to spend' : 'points to spend'), used ? el('button', { class: 'link', type: 'button', onclick: () => { s.up = {}; this.store(); this.draw(true); } }, 'Take them all back') : el('small', {}, 'Win pages to earn more')), el('div', { class: 'units' }, groups.map(u => el('section', { class: 'unit' }, u === 'statue' ? statue() : face(u, 60, 70, { up: s.up[{ slicer: 'cap', shield: 'plate' }[u]] || 0, ink: s.inks[u] }), el('div', { class: 'about' }, el('h3', {}, u === 'statue' ? 'Your statue' : UNITS[u].name), el('p', {}, u === 'statue' ? 'If it falls, you lose. Look after it.' : UNITS[u].job)), Object.entries(UPS).filter(([, U]) => U.unit === u).map(row)))));
    }
    inkTab() {
      const s = this.save, U = this.units; if (!U.includes(this.dip)) this.dip = 'slicer'; const u = this.dip, now = s.inks[u] || 'plain', pour = k => { if (k === 'plain') delete s.inks[u]; else s.inks[u] = k; this.store(); this.sound.play('pop', false, true); this.draw(true); };
      return el('div', {}, el('p', { class: 'lead' }, 'Buy a bottle once, then pour it into as many kinds of unit as you like.'), el('div', { class: 'dips', role: 'radiogroup', 'aria-label': 'Unit' }, U.map(k => el('button', { type: 'button', role: 'radio', 'aria-checked': `${k === u}`, class: k === u ? 'on' : '', onclick: () => { this.dip = k; this.draw(true); } }, face(k, 42, 50, { ink: s.inks[k] }), el('small', {}, UNITS[k].name)))),
        el('div', { class: 'bottles' }, Object.entries(INKS).map(([k, I]) => { const own = !I.price || s.bottles[k], on = now === k; return el('div', { class: 'bottle' + (on ? ' on' : '') }, el('i', { class: 'vial', style: `--c:${I.color || '#1a2250'}` }), el('div', {}, el('b', {}, I.name), el('small', {}, I.does)), own ? this.btn(on ? 'In use' : 'Pour', () => pour(k), on ? 'used' : 'go', { disabled: on }) : this.price(I.price, () => { s.bottles[k] = 1; pour(k); this.sound.play('buy', false, true); })); })));
    }
    price(n, buy) { const can = this.save.drops >= n; return el('button', { class: 'btn buy' + (can ? ' go' : ''), type: 'button', 'aria-label': `Buy for ${n} ink drops`, onclick: () => { if (!can) return this.note(`${n - this.save.drops} more drops needed`); this.save.drops -= n; buy(); this.store(); this.draw(true); } }, el('i', { html: icon('drop') }), `${n}`); }
    spellTab(redo) {
      const s = this.save, again = redo || (() => this.draw(true)); if (!this.scribbles) return el('div', {}, el('p', { class: 'lead' }, 'Scribbles are tricks you draw straight onto the battlefield. Win page 3 to learn the first ones.'));
      const set = k => { const i = s.loadout.indexOf(k); if (i >= 0) s.loadout.splice(i, 1); else { if (this.kit.spells.length >= 3) s.loadout.shift(); s.loadout.push(k); } this.store(); again(); };
      return el('div', {}, redo ? null : el('p', { class: 'lead' }, 'Bring three. They recharge, so use them early and often.'), el('div', { class: 'bottles' }, Object.entries(SPELLS).map(([k, S]) => { const own = this.owns(k), on = own && s.loadout.includes(k); return el('div', { class: 'bottle' + (on ? ' on' : '') }, el('i', { class: 'spellet', html: spellIcon(k) }), el('div', {}, el('b', {}, S.name), el('small', {}, `${S.does} Ready every ${S.cd} s.`)), own ? this.btn(on ? 'Packed' : 'Pack', () => set(k), on ? 'used' : 'go', { 'aria-pressed': `${on}` }) : redo ? el('small', { class: 'shop' }, 'In the Army shop') : this.price(S.price, () => { s.spells[k] = 1; set(k); this.sound.play('buy', false, true); })); })));
    }
    swap(redo) { this.sheet(el('div', { class: 'card-sheet', role: 'dialog', 'aria-label': 'Scribbles' }, el('div', { class: 'in' }, el('h3', {}, 'Bring three'), this.spellTab(() => this.swap(redo)), this.btn('Done', () => { const mine = this.over.firstChild; redo(); if (this.over.firstChild === mine) this.sheet(null); }, 'go')))); }

    // ---------- settings ----------
    toggles() { const s = this.save.set, one = (k, name, ic) => el('button', { type: 'button', class: 'toggle' + (s[k] ? ' on' : ''), 'aria-pressed': `${!!s[k]}`, onclick: e => { s[k] = !s[k]; this.store(); this.tune(); const n = e.currentTarget; n.classList.toggle('on', s[k]); n.setAttribute('aria-pressed', `${s[k]}`); } }, el('i', { html: icon(ic) }), name); return el('div', { class: 'toggles' }, one('sound', 'Sound', 'sound'), one('music', 'Band', 'music'), one('shake', 'Shake', 'shake')); }
    settings() {
      this.sheet(el('div', { class: 'card-sheet small', role: 'dialog', 'aria-label': 'Settings' }, el('div', { class: 'in' }, el('h3', {}, 'Settings'), this.toggles(), el('details', {}, el('summary', {}, 'Keyboard'), el('p', { class: 'keys' }, '1 to 7 hire. Q, W, E give orders. Tab steers the next stick, arrows walk, Space swings, F is the special, G blocks, Z X C scribble, Escape lets go or pauses.')),
        this.btn('Erase everything', e => { const n = e.currentTarget; if (n.dataset.sure) { this.save = fresh(); this.store(); this.tune(); this.sheet(null); this.draw(); } else { n.dataset.sure = 1; n.textContent = 'Tap again to erase all progress'; } }, 'quiet'), this.btn('Done', () => this.sheet(null), 'go', { autofocus: true }))));
    }
  }
  SS.App = App; if ($('#view')) SS.app = new App();
})();
