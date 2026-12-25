// The battle itself. Knows nothing about screens, so it also runs in Node for tests.
// Space: x runs left to right, z is depth (0 far, 1 near), h is height above the ground.
(() => {
  const SS = globalThis.SS || (globalThis.SS = {});
  const { UNITS, HIRE } = SS;
  const STEP = 1 / 60, G = 720, ZW = 105; // ZW: how many x units one full step of depth is worth
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, sgn = v => v < 0 ? -1 : 1;

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  class Battle {
    /** o: { seed, width, gold, walls, fast, goal:{type:'statue'|'survive'|'boss'|'endless', t}, waves, you, foe } */
    constructor(o) {
      this.o = o; this.w = o.width || 2300; this.rnd = rng(o.seed || 1); this.t = 0; this.tick = 0; this.ids = 1;
      this.units = []; this.shots = []; this.zones = []; this.ev = []; this.goal = o.goal || { type: 'statue' };
      this.fast = o.fast || 1; this.over = null; this.ctl = { id: 0, mx: 0, mz: 0, atk: false, sp: false, fire: null, block: false, aiming: false, aim: 1 };
      this.side = [this.makeSide(0, o.you || {}), this.makeSide(1, o.foe || { none: true })];
      this.walls = (o.walls || []).map(f => ({ x: this.w * f, hp: 1500, max: 1500, wall: true, z: .5, hit: 0 }));
      this.nodes = []; this.layGold(o.gold || 'normal');
      for (const S of this.side) {
        const c = S.cfg; if (S.none) continue;
        for (let i = 0; i < (c.diggers ?? 2); i++) this.spawn('digger', S.i, S.statue.x + S.dir * (60 + 22 * i), .3 + .15 * (i % 4));
        for (const [k, n] of Object.entries(c.start || {})) for (let i = 0; i < n; i++) this.spawn(k, S.i, S.statue.x + S.dir * (300 + this.rnd() * 60), .15 + .7 * this.rnd());
      }
      this.waves = (o.waves || []).map(w => [...w]); this.night = 0; this.drip = [];
      for (const S of this.side) this.formUp(S);
    }

    makeSide(i, c) {
      const dir = i ? -1 : 1, up = c.up || {}, S = {
        i, dir, cfg: c, none: !!c.none, gold: c.gold ?? 350, passive: c.none ? 0 : (c.noEco ? 0 : 3) + 1.5 * (up.crown || 0), mine: c.income || 1, popMax: c.popMax || 50, cmd: 'defend',
        roster: c.roster || HIRE, queue: {}, up, inks: c.inks || {}, stat: c.stat || 1, tier: c.tier || 0, mod: { dmg: 1, hp: 1, cost: 1, train: 1, spell: 1, head: 0, thorns: 0 },
        spells: (c.spells || []).map(id => ({ id, cd: 12, max: SS.SPELLS[id].cd })), march: 0, statue: null, towerCd: 0, tower: (c.tower || 0) + (up.tower || 0), inside: 0,
        stats: { mined: 0, made: 0, lost: 0, kills: 0 }, smudge: c.smudges || 0, smudgeT: 30,
      };
      if (!S.none) { const max = Math.round(2200 * (c.statue || 1) * (1 + .25 * (up.stone || 0))); S.statue = { x: i ? this.w - 190 : 190, z: .42, hp: max, max, statue: true, side: i, shield: 0, called: false, hit: 0 }; S.march = this.line(S); }
      if (c.brain) S.brain = new Brain(c.brain);
      return S;
    }

    /** Where defenders stand: in front of the gold, wherever the gold is. */
    line(S) { return this.o.gold === 'center' ? this.w / 2 - S.dir * 60 : S.statue.x + S.dir * 480; }

    layGold(kind) {
      const add = (x, z, side) => this.nodes.push({ x, z, side, by: [0, 0], hit: 0, id: this.nodes.length });
      if (kind === 'none') return;
      if (kind === 'center') { for (const s of [0, 1]) [[60, .2], [130, .78], [210, .32], [285, .7]].forEach(([d, z]) => add(this.w / 2 + (s ? d : -d), z, s)); return; }
      for (const S of this.side) if (!S.none) [[205, .12], [275, .8], [355, .28], [420, .68]].slice(0, S.cfg.nodes || 4).forEach(([d, z]) => add(S.statue.x + S.dir * d, z, S.i));
    }

    emit(k, o) { if (this.ev.length < 400) this.ev.push({ k, ...o }); }

    // ---------- units ----------
    spawn(type, side, x, z, o = {}) {
      const U = UNITS[type], S = this.side[side], up = S.up, m = S.stat * (1 + .13 * S.tier) * (o.mul || 1);
      let { hp, dmg, every, range, speed } = U;
      if (type === 'digger') every /= 1 + .22 * (up.pick || 0);
      if (type === 'slicer') { dmg *= 1 + .18 * (up.blade || 0); hp *= 1 + .2 * (up.cap || 0); }
      if (type === 'archer') { dmg *= 1 + .18 * (up.bow || 0); range *= 1 + .08 * (up.boots || 0); speed *= 1 + .1 * (up.boots || 0); }
      if (type === 'shield') { dmg *= 1 + .2 * (up.spear || 0); hp *= 1 + .18 * (up.plate || 0); }
      if (type === 'patch') dmg *= 1 + .22 * (up.kit || 0);
      if (type === 'hexer') dmg *= 1 + .15 * (up.hat || 0);
      if (type === 'lump') { dmg *= 1 + .18 * (up.club || 0); hp *= 1 + .18 * (up.belly || 0); }
      hp = Math.round(hp * m * S.mod.hp); dmg *= (type === 'patch' ? Math.sqrt(m) : m) * S.mod.dmg;
      const u = {
        id: this.ids++, type, U, side, dir: S.dir, x: clamp(x, 30, this.w - 30), z: clamp(z, .02, .98), h: 0, vx: 0, hp, max: hp, dmg, every, range, speed, big: U.big || 1, line: U.line,
        cd: this.rnd() * .5, full: 1, sp: U.cd ? U.cd * (.3 + .5 * this.rnd()) : 0, act: null, tgt: null, think: this.rnd() * .25, stun: 0, slow: 0, burn: 0, burnD: 0, poison: 0, rage: 0, hit: 0, moving: 0, walk: this.rnd() * 6,
        ink: U.free ? 'plain' : S.inks[type] || 'plain', hits: 0, inside: false, bag: 0, cap: 50 * (1 + .25 * (up.bag || 0)), node: null, slot: 0, job: 'seek', scare: 0, off: 0, sz: z, noSpear: 0, ttl: o.ttl || 0, auto: !!(o.auto || S.none || (U.undead && side === 0)), crumbs: 3, tier: clamp(S.tier, 0, 3), up: 0,
      };
      if (type === 'slicer') u.up = up.cap || S.tier; if (type === 'shield') u.up = up.plate || S.tier;
      this.units.push(u); return u;
    }

    cost(S, type) { return Math.round(UNITS[type].cost * S.mod.cost * (S.inks[type] === 'neon' ? .88 : 1) / 5) * 5; }
    pop(S) { let n = 0; for (const u of this.units) if (u.side === S.i) n += u.U.pop; for (const k in S.queue) n += S.queue[k].length * UNITS[k].pop; return n; }
    count(S, type) { let n = 0; for (const u of this.units) if (u.side === S.i && u.type === type) n++; return n + (S.queue[type]?.length || 0); }
    canTrain(i, type) {
      const S = this.side[i];
      if (this.over || !S.roster.includes(type)) return 'locked';
      if (S.gold < this.cost(S, type)) return 'gold';
      if (this.pop(S) + UNITS[type].pop > S.popMax) return 'room';
      return (S.queue[type]?.length || 0) >= 9 ? 'queue' : '';
    }
    train(i, type) {
      const why = this.canTrain(i, type); if (why) return why;
      const S = this.side[i], paid = this.cost(S, type), T = UNITS[type].train * S.mod.train * (S.inks[type] === 'neon' ? .65 : 1) / this.fast;
      S.gold -= paid; (S.queue[type] ||= []).push({ t: 0, T, paid }); return '';
    }
    cancel(i, type) { const S = this.side[i], q = S.queue[type]; if (!q?.length) return false; S.gold += q.pop().paid; return true; }
    order(i, cmd) { const S = this.side[i]; if (S.cmd === cmd) return; if (cmd === 'attack') { S.march = this.front(S); this.emit('march', { side: i }); } S.cmd = cmd; if (cmd !== 'home') for (const u of this.units) if (u.side === i) u.inside = false; }
    front(S) { const f = this.fighters(S); if (!f.length) return S.statue.x + S.dir * 440; f.sort((a, b) => S.dir * (b.x - a.x)); return f[f.length >> 2].x + S.dir * 10; }
    fighters(S) { return this.units.filter(u => u.side === S.i && u.type !== 'digger' && !u.auto && u.id !== this.ctl.id); }
    foes(S) { return this.side[1 - S.i]; }

    /** Rows and columns: shields first, archers last. */
    formUp(S) {
      const rows = [[], [], [], []]; for (const u of this.units) if (u.side === S.i && u.type !== 'digger' && !u.auto) rows[Math.min(3, u.line)].push(u);
      let off = 0;
      for (const r of rows) { if (!r.length) continue; r.sort((a, b) => a.id - b.id); const cols = Math.ceil(r.length / 5); r.forEach((u, i) => { const c = i / 5 | 0, n = Math.min(5, r.length - c * 5); u.off = off + c * 38; u.sz = .06 + .86 * ((i % 5) + .5) / n; }); off += cols * 38 + 16; }
    }

    // ---------- one tick ----------
    step() {
      const dt = STEP; this.t += dt; this.tick++;
      if (this.over) { this.over.t += dt; if (this.over.t > 6) return; }
      for (const S of this.side) this.sideStep(S, dt);
      this.goals(dt);
      for (const u of this.units) this.unitStep(u, dt);
      this.separate();
      this.fly(dt);
      for (const z of this.zones) this.zoneStep(z, dt);
      this.zones = this.zones.filter(z => z.t > 0);
      for (const w of this.walls) { w.hit = Math.max(0, w.hit - dt * 5); if (w.hp <= 0 && !w.gone) { w.gone = true; this.emit('wallfall', { x: w.x }); } }
      const dead = this.units.filter(u => u.hp <= 0); if (dead.length) { this.units = this.units.filter(u => u.hp > 0); dead.forEach(u => this.bury(u)); } // burying can bring someone back, so it comes last
    }

    sideStep(S, dt) {
      if (this.tick % 20 === S.i * 10) this.formUp(S);
      if (S.none) return;
      if (!this.over) S.gold += S.passive * S.mine * dt;
      for (const k in S.queue) { const q = S.queue[k]; if (!q.length) continue; q[0].t += dt; if (q[0].t >= q[0].T) { q.shift(); const u = this.spawn(k, S.i, S.statue.x - S.dir * 70, .2 + .6 * this.rnd()); S.stats.made++; this.emit('trained', { id: u.id, side: S.i, type: k, x: u.x }); } }
      for (const s of S.spells) if (s.cd > 0) s.cd -= dt / S.mod.spell;
      const st = S.statue; st.shield = Math.max(0, st.shield - dt); st.hit = Math.max(0, st.hit - dt * 4);
      if (!st.called && st.hp > 0 && st.hp < st.max / 2) this.reinforce(S);
      if (S.smudge && !this.over && (S.smudgeT -= dt) <= 0) { S.smudgeT = S.smudge; for (let i = 0; i < 2; i++) this.spawn('smudge', S.i, st.x + S.dir * 40, .2 + .6 * this.rnd(), { auto: true }); }
      // army advance
      const f = this.fighters(S).filter(u => !u.inside);
      if (S.cmd === 'attack' && f.length) {
        // the line waits for stragglers, but a few new hires on their way cannot hold everyone up
        let sp = 72, lag = 0, busy = 0, n = 0; for (const u of f) { const late = S.dir * (S.march - u.x) - u.off; if (late > 700) continue; n++; lag += clamp(late, -60, 140); sp = Math.min(sp, u.speed); if (u.tgt && u.tgt.hp > 0) busy++; }
        if (!n) S.march = this.front(S); else if (lag / n < 70) S.march += S.dir * sp * dt * (busy > n * .3 ? .15 : 1);
        const E = this.foes(S).statue, lim = E ? E.x - S.dir * 60 : this.w - 200; if (S.dir * (S.march - lim) > 0) S.march = lim;
      } else S.march = this.line(S);
      if (S.cmd === 'attack' && !f.length) S.march = st.x + S.dir * 440;
      // archers on the tower
      let pop = 0; for (const u of this.units) if (u.side === S.i && u.inside) pop += u.U.pop;
      S.inside = Math.min(6, S.tower + Math.min(4, pop / 4 | 0));
      if (S.inside && (S.towerCd -= dt) <= 0) {
        S.towerCd = 1.7 / S.inside; let best = null, bd = 620;
        for (const e of this.units) if (e.side !== S.i && !e.inside && e.hp > 0) { const d = Math.abs(e.x - st.x); if (d < bd) { bd = d; best = e; } }
        if (best) this.arrow({ x: st.x - S.dir * 60, z: .3, side: S.i, id: 0 }, best, 13 * S.stat * (1 + .13 * S.tier) * (1 + .1 * (S.up.bow || 0)) * S.mod.dmg, { h: 175 });
      }
      if (S.brain && !this.over && this.tick % 20 === 7) S.brain.think(this, S);
    }

    reinforce(S) {
      const st = S.statue; st.called = true; st.shield = 5; const list = ['slicer', 'slicer', 'shield']; if (S.tier > 0) list.push('archer'); if (S.tier > 1) list.push('shield', 'slicer');
      list.forEach((k, i) => this.spawn(k, S.i, st.x - S.dir * (60 + 12 * i), .15 + .7 * i / list.length)); this.emit('rescue', { side: S.i, x: st.x });
    }

    goals(dt) {
      if (this.over) return;
      const [A, B] = this.side, g = this.goal;
      if (A.statue.hp <= 0) return this.finish(1);
      while (this.waves.length && this.t >= this.waves[0][0]) { const w = this.waves.shift(); this.emit('wave', { left: this.waves.length }); this.send(w[1]); }
      for (const d of this.drip) if (d.at <= this.t && !d.done) { d.done = true; this.spawn(d.type, 1, this.w - 20 - 40 * this.rnd(), .08 + .84 * this.rnd(), { mul: d.mul, auto: true }); }
      this.drip = this.drip.filter(d => !d.done);
      if (B.statue && B.statue.hp <= 0 && !B.fallen) {
        B.fallen = true; this.emit('topple', { side: 1, x: B.statue.x });
        if (g.type !== 'boss') return this.finish(0);
        this.bossAt = this.t + 4.5; B.brain = null; B.roster = []; B.queue = {}; B.passive = 0; B.cmd = 'defend'; B.tower = 0;
      }
      if (this.bossAt && this.t >= this.bossAt) { this.bossAt = 0; for (const u of this.units) if (u.side === 1) { u.hp = 0; u.wiped = true; } B.none = true; this.boss = this.spawn('eraser', 1, this.w - 260, .5, { auto: true, mul: this.o.bossMul || 1 }); this.boss.sp = 7; this.emit('boss', { x: this.boss.x }); }
      if (this.boss && this.boss.hp <= 0) return this.finish(0);
      if (g.type === 'survive' && this.t >= g.t) { for (const u of this.units) if (u.side === 1) { u.hp = 0; u.wiped = true; } return this.finish(0); }
      if (g.type === 'endless' && this.night && !this.dawn && !this.drip.length && !this.units.some(u => u.side === 1)) { this.dawn = true; this.emit('dawn', { night: this.night }); }
    }
    send(set, mul = 1, over = 6) { for (const [k, n] of Object.entries(set)) for (let i = 0; i < n; i++) this.drip.push({ at: this.t + over * this.rnd() * (n > 1 ? 1 : .3), type: k, mul }); }
    finish(win) { this.over = { win, t: 0 }; if (win === 1) this.emit('topple', { side: 0, x: this.side[0].statue.x }); this.emit('end', { win }); this.ctl.id = 0; }

    /** Endless mode: each night is a budget spent on nastier and nastier Smudges. */
    nextNight() {
      const n = ++this.night, mul = 1 + .09 * (n - 1) + .005 * n * n; this.dawn = false;
      let b = 5 + 4 * n + .26 * n * n; const set = {}, add = (k, c) => { set[k] = (set[k] || 0) + 1; b -= c; };
      const menu = [['smudge', 1, 1], ['runner', 1.3, 3], ['spitter', 1.8, 4], ['husk', 3.2, 6], ['blot', 8, 8]].filter(m => n >= m[2]);
      if (n % 5 === 0 && n % 10) { add('blot', 6); if (n > 5) add('blot', 6); }
      while (b > .9) { const m = menu[Math.floor(this.rnd() ** 1.25 * menu.length)]; if (m[1] <= b + .5 && !(m[0] === 'blot' && set.blot > 1 + n / 6)) add(m[0], m[1]); else add('smudge', 1); }
      this.send(set, mul, Math.min(46, 14 + 2 * n)); if (n % 10 === 0) { const e = this.spawn('eraser', 1, this.w - 60, .5, { auto: true, mul: .55 + .05 * n }); e.sp = 8; this.emit('boss', { x: e.x }); }
      const A = this.side[0]; for (const u of this.units) if (u.side === 0) { u.hp = Math.min(u.max, u.hp + u.max * .4); u.poison = 0; }
      this.emit('night', { n, set }); return set;
    }
    /** A dawn card. Returns nothing; the effect is immediate. */
    card(id) {
      const S = this.side[0], m = S.mod, st = S.statue, bring = (k, n) => { for (let i = 0; i < n; i++) this.spawn(k, 0, st.x - 60, .15 + .7 * this.rnd()); };
      const boost = (key, f) => { for (const u of this.units) if (u.side === 0) { if (key === 'hp') { u.max = Math.round(u.max * f); u.hp = Math.round(u.hp * f); } else u.dmg *= f; } };
      ({
        dmg: () => { m.dmg *= 1.12; boost('dmg', 1.12); }, hp: () => { m.hp *= 1.14; boost('hp', 1.14); }, income: () => { S.passive += 2; }, cheap: () => { m.cost *= .9; }, tower: () => { S.tower++; },
        stone: () => { st.max = Math.round(st.max * 1.15); st.hp = Math.min(st.max, st.hp + st.max * .6); st.called = st.hp < st.max / 2; }, pop: () => { S.popMax += 8; }, haste: () => { m.train *= .75; }, spells: () => { m.spell *= .8; },
        heads: () => { m.head += .16; }, thorns: () => { m.thorns += .15; }, squad: () => { bring('slicer', 3); bring('archer', 1); }, guard: () => bring('shield', 2), lump: () => bring('lump', 1),
        wall: () => { this.walls = this.walls.filter(w => w.hp > 0); this.walls.push({ x: st.x + 560, hp: 2400, max: 2400, wall: true, side: 0, z: .5, hit: 0 }); },
      })[id]();
    }

    // ---------- thinking and moving ----------
    unitStep(u, dt) {
      if (u.hp <= 0) return;
      const S = this.side[u.side], me = u.id === this.ctl.id && !this.over; u.vx = 0; u.moving = Math.max(0, u.moving - dt * 6); u.hit = Math.max(0, u.hit - dt * 5);
      if (u.ttl && (u.ttl -= dt) <= 0) { u.hp = 0; u.fade = true; return; }
      if (u.h > 0 && u.act?.k !== 'leap') u.h = Math.max(0, u.h - 420 * dt); // knocked out of a leap
      if (u.rage > 0) u.rage -= dt; if (u.slow > 0) u.slow -= dt; if (u.noSpear > 0) u.noSpear -= dt;
      const pace = (u.rage > 0 ? 1.6 : 1) * (u.slow > 0 ? .6 : 1) * (this.chill && u.side === 1 ? .4 : 1);
      if (u.burn > 0) { u.burn -= dt; if ((u.tickB = (u.tickB || 0) + dt) > .5) { u.tickB = 0; this.bleed(u, u.burnD / 2, 'burn'); } }
      if (u.poison > 0) { u.poison -= dt; if ((u.tickP = (u.tickP || 0) + dt) > .6) { u.tickP = 0; this.bleed(u, 2.6 * (u.poisonM || 1), 'poison'); } }
      if (u.hp <= 0) return;
      if (u.kx) { u.x = clamp(u.x + u.kx * dt, 24, this.w - 24); u.kx *= Math.exp(-7 * dt); if (Math.abs(u.kx) < 6) u.kx = 0; }
      if (u.stun > 0) { u.stun -= dt; u.act = null; return; }
      u.cd -= dt * pace; u.sp -= dt;
      if (this.over) { if (this.over.win === u.side) u.cheer = 1; if (u.act && u.act.k !== 'leap') u.act = null; if (!u.act) return; }
      if (u.act) { this.acting(u, dt, pace, me); return; }
      if (me) { u.inside = false; this.steer(u, dt, pace); if (u.hp < u.max && (u.regen = (u.regen || 0) + dt) > .5) { u.regen = 0; u.hp = Math.min(u.max, u.hp + 2 + u.max * .006); } return; }
      if (u.type === 'digger') return this.digger(u, S, dt, pace);
      if (S.cmd === 'home' && !u.auto && S.statue) return this.goHome(u, S, dt, pace);
      if ((u.think -= dt) <= 0) { u.think = .16 + .12 * this.rnd(); u.tgt = this.pick(u, S); }
      const t = u.tgt; if (t && (t.hp <= 0 || t.inside)) { u.tgt = null; u.think = 0; }
      if (u.type === 'patch') return this.nurse(u, S, dt, pace);
      if (this.trySpecial(u, S)) return;
      if (u.tgt) {
        const gap = this.gap(u, u.tgt);
        if (gap <= 0) { u.dir = sgn(u.tgt.x - u.x) || u.dir; if (u.cd <= 0) this.start(u, 'hit', u.tgt); return; }
        const reach = u.range + this.girth(u.tgt) - 6, side = sgn(u.x - u.tgt.x); this.go(u, u.tgt.x + side * reach * (u.range > 100 ? .92 : .8), u.tgt.statue ? clamp(u.sz, .12, .8) : u.tgt.z, dt, pace); if (u.wall && u.range < 100) { u.tgt = u.wall; } return;
      }
      if (u.auto) { this.go(u, u.x + S.dir * 60, u.sz, dt, pace); if (u.wall) u.tgt = u.wall; return; }
      const tx = S.march - S.dir * u.off; if (!this.go(u, tx, u.sz, dt, pace)) { if (u.wall && S.cmd === 'attack') u.tgt = u.wall; } else u.dir = S.dir;
    }

    girth(t) { return t.statue ? 44 : t.wall ? 16 : 9 * (t.big || 1); }
    /** How far out of reach a target is; zero or less means it can be hit. */
    gap(u, t) { const dz = t.statue || t.wall ? 0 : Math.abs(t.z - u.z), far = u.range > 100; if (!far && dz > .2 * Math.max(1, (t.big || 1) * .8)) return Math.max(5, Math.abs(t.x - u.x) - u.range); return Math.abs(t.x - u.x) - u.range - this.girth(t); }
    /** Is there a wall between a and b that this side cannot pass? */
    walled(a, b, side) { for (const w of this.walls) if (w.hp > 0 && w.side !== side && (a - w.x) * (b - w.x) < 0) return w; return null; }

    pick(u, S) {
      const E = this.foes(S), melee = u.range < 100, atk = S.cmd === 'attack' || u.auto, [near, far] = this.o.gold === 'center' ? [380, 350] : [460, 480], see = u.auto ? 330 : melee ? (atk ? 260 : near) : u.range + 110; let best = null, bd = 1e9;
      if (u.type === 'patch') return null;
      for (const e of this.units) {
        if (e.side === u.side || e.inside || e.hp <= 0) continue;
        const dx = Math.abs(e.x - u.x); if (dx > see + 40) continue;
        if (!atk && melee && S.statue && S.dir * (e.x - S.march) > (e.range > 100 ? far : 210)) continue; // defenders only chase shooters far
        if (melee && this.walled(u.x, e.x, u.side)) continue;
        let d = dx + Math.abs(e.z - u.z) * ZW * .9; if (u.type === 'runner') d *= e.line >= 2 && e.line < 9 ? .35 : 1; else if (e.type === 'digger') d *= 1.2;
        if (e === u.tgt) d *= .8; if (d < bd) { bd = d; best = e; }
      }
      if (best && bd < see + 60) return best;
      if (E.statue && E.statue.hp > 0 && atk) { const d = Math.abs(E.statue.x - u.x); if (d < (melee ? 330 : u.range + 20) && !(melee && this.walled(u.x, E.statue.x, u.side))) return E.statue; }
      if (u.auto && E.statue && Math.abs(E.statue.x - u.x) < 120) return E.statue;
      for (const w of this.walls) if (atk && w.hp > 0 && w.side !== u.side && S.dir * (w.x - u.x) > 0 && Math.abs(w.x - u.x) < (melee ? 130 : 0)) return w;
      return null;
    }

    /** Walk towards a point. Returns true on arrival. Walls stop everyone but their owners. */
    go(u, tx, tz, dt, pace, mul = 1) {
      const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz * ZW); u.wall = null;
      if (d < 5) return true;
      const v = Math.min(u.speed * pace * mul, d / dt); let nx = u.x + dx / d * v * dt;
      for (const w of this.walls) if (w.hp > 0 && w.side !== u.side) { if (u.x <= w.x - 16 && nx > w.x - 16) { nx = w.x - 16; u.wall = w; } else if (u.x >= w.x + 16 && nx < w.x + 16) { nx = w.x + 16; u.wall = w; } }
      u.vx = (nx - u.x) / dt; u.x = clamp(nx, 20, this.w - 20); u.z = clamp(u.z + dz / d * v * dt, .02, .98);
      if (Math.abs(dx) > 3) u.dir = sgn(dx); u.moving = 1; u.walk += Math.hypot(u.vx, dz / d * v * ZW * .3) * dt; return false;
    }

    goHome(u, S, dt, pace) {
      u.tgt = null; if (u.inside) { u.hp = Math.min(u.max, u.hp + u.max * .07 * dt); u.poison = u.burn = 0; return; }
      if (u.big > 1.4) { if ((u.think -= dt) <= 0) { u.think = .25; u.keep = this.pick(u, S); } const t = u.keep; if (t && t.hp > 0 && Math.abs(t.x - S.statue.x) < 330) { if (this.gap(u, t) <= 0) { u.dir = sgn(t.x - u.x); if (u.cd <= 0) this.start(u, 'hit', t); } else this.go(u, t.x, t.z, dt, pace); return; } if (this.go(u, S.statue.x + S.dir * 70, u.sz, dt, pace)) { u.dir = S.dir; u.hp = Math.min(u.max, u.hp + u.max * .05 * dt); u.poison = u.burn = 0; } return; }
      if (this.go(u, S.statue.x - S.dir * 130, .3 + .3 * u.sz, dt, pace, 1.2)) { u.inside = true; u.dir = S.dir; }
    }

    digger(u, S, dt, pace) {
      const st = S.statue, home = st.x + S.dir * 58;
      if (S.cmd === 'home') { if (u.inside) { u.hp = Math.min(u.max, u.hp + u.max * .07 * dt); return; } if (this.go(u, st.x - S.dir * 120, .4, dt, pace, 1.2)) { if (u.bag) this.bank(u, S); u.inside = true; } return; }
      if (u.scare > 0) u.scare -= dt;
      if ((u.think -= dt) <= 0) { u.think = .35; for (const e of this.units) if (e.side !== u.side && e.hp > 0 && e.type !== 'digger' && Math.abs(e.x - u.x) < 125 && !e.inside) { u.scare = 1.6; break; } }
      if (u.scare > 0) { this.go(u, st.x - S.dir * 60, u.z, dt, pace, 1.15); return; }
      if (u.job === 'haul') { if (this.go(u, home, st.z + (u.id % 5 - 2) * .05, dt, pace)) { this.bank(u, S); u.job = 'go'; } return; }
      const n = u.node;
      if (!n || n.by[u.slot] !== u.id) { u.node = null; this.claim(u, S); if (!u.node) { this.go(u, home + S.dir * (30 + u.id % 4 * 14), .2 + .15 * (u.id % 5), dt, pace); } return; }
      const side = u.slot ? 24 : -24; if (!this.go(u, n.x + side, n.z + .03, dt, pace)) return;
      u.dir = -sgn(side); if (u.cd <= 0) this.start(u, 'dig', n);
    }
    claim(u, S) { let bd = 1e9; for (const n of this.nodes) for (const k of [0, 1]) { if (n.by[k]) continue; if (this.walled(S.statue.x, n.x, S.i)) continue; const d = Math.abs(n.x - S.statue.x) + (n.side === S.i ? 0 : 500) + k * 3; if (d < bd && (n.side === S.i || this.o.gold === 'center')) { bd = d; u.node = n; u.slot = k; } } if (u.node) u.node.by[u.slot] = u.id; }
    bank(u, S) { const g = Math.round(u.bag * S.mine); S.gold += g; S.stats.mined += g; u.bag = 0; this.emit('gold', { x: u.x, z: u.z, n: g, side: S.i }); }

    nurse(u, S, dt, pace) {
      if (u.think > .2 || !u.pat || u.pat.hp <= 0 || u.pat.hp >= u.pat.max || u.pat.inside) { u.pat = null; let w = .94; for (const a of this.units) if (a.side === u.side && a !== u && a.hp > 0 && !a.inside && Math.abs(a.x - u.x) < u.range + 90) { const r = a.hp / a.max; if (r < w) { w = r; u.pat = a; } } u.think = Math.min(u.think, .2); }
      if (this.trySpecial(u, S)) return;
      if (u.pat) { if (Math.abs(u.pat.x - u.x) > u.range) { this.go(u, u.pat.x, u.z, dt, pace); return; } u.dir = sgn(u.pat.x - u.x) || u.dir; if (u.cd <= 0) this.start(u, 'heal', u.pat); return; }
      if (this.go(u, S.march - S.dir * u.off, u.sz, dt, pace)) u.dir = S.dir;
    }

    trySpecial(u, S) {
      if (u.sp > 0 || !u.U.special && !u.U.boss) return false;
      const near = (r, front) => { let n = 0; for (const e of this.units) if (e.side !== u.side && e.hp > 0 && !e.inside && Math.abs(e.x - u.x) < r && (!front || (e.x - u.x) * u.dir > 0)) n++; return n; };
      switch (u.type) {
        case 'slicer': { const t = u.tgt; if (!t || t.statue || t.wall) return false; const d = Math.abs(t.x - u.x); if (d < 75 || d > 165 || this.walled(u.x, t.x, u.side)) return false; u.dir = sgn(t.x - u.x); u.z += clamp(t.z - u.z, -.25, .25); this.start(u, 'leap', t); return true; }
        case 'archer': if (!u.tgt || u.tgt.statue || near(u.range) < 3) return false; this.start(u, 'volley', u.tgt); return true;
        case 'shield': case 'knight': if (!u.tgt || u.tgt.statue || u.tgt.wall || Math.abs(u.tgt.x - u.x) < 110 || !(u.tgt.big > 1.4 || u.type === 'knight' || u.tgt.line >= 2 && u.tgt.line < 9)) return false; u.dir = sgn(u.tgt.x - u.x); this.start(u, 'throw', u.tgt); return true;
        case 'patch': { let n = 0; for (const a of this.units) if (a.side === u.side && a.hp < a.max * .65 && Math.abs(a.x - u.x) < 260 && !a.inside) n++; if (n < 3) return false; this.start(u, 'bigheal'); return true; }
        case 'hexer': if (!near(420)) return false; this.start(u, 'summon'); return true;
        case 'lump': if (near(230, true) < 4) return false; this.start(u, 'stomp'); return true;
        case 'eraser': if (!near(300)) return false; this.start(u, 'stomp'); return true;
      }
      return false;
    }

    // ---------- the player's own hands ----------
    steer(u, dt, pace) {
      const c = this.ctl, m = Math.hypot(c.mx, c.mz);
      if (c.sp) { c.sp = false; if (u.sp <= 0 && u.U.special) { const k = { slicer: 'leap', archer: 'volley', shield: 'throw', knight: 'throw', patch: 'bigheal', hexer: 'summon', lump: 'stomp' }[u.type]; if (k && !(k === 'throw' && u.noSpear > 0)) { this.start(u, k, k === 'volley' || k === 'throw' ? this.ahead(u, u.type === 'archer' ? u.range : 420) : null); return; } } else if (u.U.special) this.emit('nope', { why: 'wait' }); }
      if (c.fire && u.type === 'archer') { if (u.cd <= .15) { const f = c.fire; c.fire = null; u.dir = c.aim < 0 ? -1 : 1; this.start(u, 'aim', null, f); return; } } // even if he is walking the other way
      if (c.atk && u.cd <= 0) {
        if (u.type === 'digger') { const n = this.nodes.find(n => Math.abs(n.x - u.x) < 46 && Math.abs(n.z - u.z) < .3); if (n) { u.dir = sgn(n.x - u.x); this.start(u, 'dig', n); return; } }
        if (u.type === 'patch') { let p = null, w = .999; for (const a of this.units) if (a.side === u.side && a !== u && a.hp > 0 && Math.abs(a.x - u.x) < u.range + 40) { const r = a.hp / a.max; if (r < w) { w = r; p = a; } } if (p) { u.dir = sgn(p.x - u.x) || u.dir; this.start(u, 'heal', p); } else c.atk = false; return; }
        this.start(u, 'hit', this.ahead(u, u.range > 100 ? u.range + 40 : 90)); return;
      }
      if (m > .12) { const sp = c.block && u.type === 'shield' ? .45 : 1.22; this.go(u, u.x + c.mx / m * 60, clamp(u.z + c.mz / m * .5, .02, .98), dt, pace, sp * Math.min(1, m)); }
      if (u.range > 100 && c.aiming) u.dir = c.aim < 0 ? -1 : 1; // face where the arrow will go
      if (u.type === 'digger' && u.bag > 0) { const st = this.side[0].statue; if (Math.abs(u.x - st.x) < 80) this.bank(u, this.side[0]); }
    }
    /** Best target in front of a steered unit. */
    ahead(u, r) {
      let b = null, bd = 1e9; const E = this.side[1 - u.side].statue;
      for (const e of this.units) { if (e.side === u.side || e.inside || e.hp <= 0) continue; const dx = (e.x - u.x) * u.dir; if (dx < -18 || dx > r) continue; const d = Math.abs(dx) + Math.abs(e.z - u.z) * ZW * 1.2; if (d < bd) { bd = d; b = e; } }
      if (b) return b; if (E && E.hp > 0 && Math.abs(E.x - u.x) < r + 44) return E;
      return this.walls.find(w => w.hp > 0 && w.side !== u.side && Math.abs(w.x - u.x) < Math.min(r, 90)) || null;
    }

    // ---------- actions ----------
    start(u, k, tgt = null, o = null) {
      const every = u.every * (u.id === this.ctl.id ? .82 : 1);
      const [dur, at] = { hit: u.type === 'archer' ? [.75, .5] : u.type === 'hexer' ? [.95, .5] : u.type === 'spitter' ? [.8, .45] : u.big > 1.4 ? [1.15, .55] : [Math.min(.52, every * .75), Math.min(.22, every * .3)], dig: [Math.min(.6, every * .8), .3], heal: [.7, .3], aim: [.34, .08], leap: [.52, .5], volley: [.9, .55], throw: [.55, .28], bigheal: [.9, .45], summon: [.9, .5], stomp: [1.1, .55] }[k];
      u.act = { k, t: 0, dur, at, tgt, done: false, o }; u.cd = k === 'aim' ? .95 : k === 'dig' || k === 'hit' || k === 'heal' ? every : .5; u.full = u.cd; if (!['hit', 'dig', 'heal', 'aim'].includes(k)) u.sp = u.type === 'eraser' ? 9 : u.U.cd * (u.id === this.ctl.id ? 1 : 1.7);
      if (k === 'leap') { u.act.x0 = u.x; u.act.x1 = clamp(u.x + u.dir * (tgt ? Math.abs(tgt.x - u.x) - 24 : 170), 30, this.w - 30); const w = this.walled(u.x, u.act.x1, u.side); if (w) u.act.x1 = w.x - u.dir * 18; this.emit('leap', { x: u.x, z: u.z }); }
      this.emit('swing', { id: u.id, type: u.type, act: k, x: u.x, z: u.z });
    }
    acting(u, dt, pace, me) {
      const a = u.act; a.t += dt * (a.k === 'leap' ? 1 : pace);
      if (a.k === 'leap') { const p = Math.min(1, a.t / a.dur); u.x = a.x0 + (a.x1 - a.x0) * p; u.h = Math.sin(p * Math.PI) * 58; }
      else if (me && a.k !== 'stomp' && Math.hypot(this.ctl.mx, this.ctl.mz) > .3 && a.done) { a.t = a.dur; } // recovery can be walked out of
      if (!a.done && a.t >= a.at) { a.done = true; this.land(u, a, me); }
      if (a.t >= a.dur) { u.act = null; u.h = 0; }
    }
    land(u, a, me) {
      const S = this.side[u.side], x2 = me ? 2 : 1;
      switch (a.k) {
        case 'dig': { const n = a.tgt; u.bag = Math.min(u.cap, u.bag + (me ? 16 : 10)); n.hit = 1; this.emit('clink', { x: n.x, z: n.z }); if (u.bag >= u.cap && !me) u.job = 'haul'; else if (!me) u.job = 'go'; return; }
        case 'heal': { const t = a.tgt; if (t && t.hp > 0) this.mend(t, u.dmg * x2, u); return; }
        case 'bigheal': for (const t of this.units) if (t.side === u.side && t.hp > 0 && Math.abs(t.x - u.x) < 270 && !t.inside) this.mend(t, u.dmg * 2.2 * (me ? 1.4 : 1), u); this.emit('ring', { x: u.x, z: u.z, r: 270, c: 'heal' }); return;
        case 'summon': for (let i = 0; i < 3; i++) this.spawn('scribble', u.side, u.x + u.dir * (24 + 10 * i), clamp(u.z + (i - 1) * .2, .05, .95), { ttl: 22, auto: true }); this.emit('poof', { x: u.x + u.dir * 30, z: u.z }); return;
        case 'stomp': { const r = u.type === 'eraser' ? 320 : 270; this.emit('stomp', { x: u.x, z: u.z, dir: u.type === 'eraser' ? 0 : u.dir, r }); for (const e of this.enemiesOf(u)) { const dx = (e.x - u.x) * u.dir; if (dx > (u.type === 'eraser' ? -r : -30) && dx < r) { this.hurt(e, u.dmg * (u.type === 'eraser' ? .45 : .8) * x2, u, { stun: 1.15, kx: u.dir * 70 }); } } return; }
        case 'throw': { u.noSpear = 5; const t = a.tgt; this.shots.push({ k: 'spear', x: u.x + u.dir * 16, z: u.z, h: 48, vx: u.dir * 760, vz: t ? clamp((t.z - u.z) / Math.max(.1, Math.abs(t.x - u.x) / 760), -2, 2) : 0, vh: 70, side: u.side, dmg: u.dmg * 3 * x2, src: u.id, me, pierce: 2, seen: [], ink: u.ink }); return; }
        case 'volley': { const t = a.tgt; for (let i = 0; i < 4; i++) { if (t) this.arrow(u, t, u.dmg * .8 * x2, { spread: 26, me }); else this.loose(u, .2 + .12 * i, u.dmg * .8 * x2, me); } return; }
        case 'aim': this.loose(u, a.o.ang, u.dmg * x2, me, a.o.pow); return;
        case 'leap': { u.h = 0; const e = this.reach(u, 1)[0]; if (e) this.hurt(e, u.dmg * 2.4 * x2, u, { crit: true, kx: u.dir * 90 }); this.emit('dust', { x: u.x, z: u.z }); return; }
      }
      // plain attack
      const t = a.tgt;
      if (u.type === 'archer') { if (t) this.arrow(u, t, u.dmg * x2, { me }); else this.loose(u, .16, u.dmg * x2, me); return; }
      if (u.type === 'spitter') { if (t) this.arrow(u, t, u.dmg, { k: 'spit' }); return; }
      if (u.type === 'hexer') {
        let b = t && !t.wall ? t : null, bn = -1; if (b && !b.statue) for (const e of this.units) if (e.side !== u.side && e.hp > 0 && !e.inside && Math.abs(e.x - u.x) < u.range + 20 && (e.x - u.x) * u.dir > -20) { let n = e === t ? .5 : 0; for (const f of this.units) if (f.side === e.side && f.hp > 0 && !f.inside && Math.hypot(f.x - e.x, (f.z - e.z) * ZW) < u.U.blast) n++; if (n > bn) { bn = n; b = e; } }
        const x = b ? b.x : u.x + u.dir * 200, z = b ? b.z : u.z, r = u.U.blast * (1 + .1 * (S.up.hat || 0)); this.emit('blast', { x, z, r });
        for (const e of this.enemiesOf(u)) if (Math.hypot(e.x - x, (e.z - z) * ZW) < r + 6) this.hurt(e, u.dmg * x2, u, { stun: u.U.stun, magic: true });
        const E = this.side[1 - u.side].statue; if (E && E.hp > 0 && Math.abs(E.x - x) < r + 30) this.crack(E, u.dmg * x2 * .5, u); for (const w of this.walls) if (w.hp > 0 && w.side !== u.side && Math.abs(w.x - x) < r) this.crack(w, u.dmg * x2, u); return;
      }
      const list = u.U.cleave ? this.reach(u, u.U.cleave) : t && t.hp > 0 && !t.statue && !t.wall && this.gap(u, t) < 26 ? [t] : this.reach(u, 1);
      const bash = u.type === 'shield' && u.noSpear > 0, big = u.big > 1.4;
      for (const e of list) this.hurt(e, u.dmg * x2 * (bash ? .7 : 1), u, { stun: bash ? .5 : big ? .35 : 0, kx: big ? u.dir * 130 : u.dir * 18 });
      if (!list.length || u.U.cleave) { const E = this.side[1 - u.side].statue, w = this.walls.find(w => w.hp > 0 && w.side !== u.side && Math.abs(w.x - u.x) < u.range + 24); if (E && E.hp > 0 && Math.abs(E.x - u.x) < u.range + 56) this.crack(E, u.dmg * x2, u); else if (w && (!list.length || t === w)) this.crack(w, u.dmg * x2, u); }
      if (big) this.emit('thud', { x: u.x + u.dir * u.range * .8, z: u.z, n: u.type === 'eraser' ? 3 : 1 });
      if (u.type === 'eraser') this.emit('wipe', { x: u.x, z: u.z, dir: u.dir });
    }
    enemiesOf(u) { return this.units.filter(e => e.side !== u.side && e.hp > 0 && !e.inside); }
    reach(u, n) { const L = []; for (const e of this.units) { if (e.side === u.side || e.hp <= 0 || e.inside) continue; const dx = (e.x - u.x) * u.dir; if (dx > -16 * u.big && dx < u.range + this.girth(e) + 12 && Math.abs(e.z - u.z) < .24 * Math.max(1, u.big * .9)) L.push([Math.abs(dx), e]); } L.sort((a, b) => a[0] - b[0]); return L.slice(0, n).map(x => x[1]); }

    mend(t, n, src) { const g = Math.min(t.max - t.hp, n); if (g <= 0) return; t.hp += g; t.poison = t.burn = 0; this.emit('mend', { x: t.x, z: t.z, n: Math.round(g), big: t.big, from: src ? src.id : 0 }); }
    bleed(u, n, kind) { u.hp -= n; if (u.hp <= 0) u.killer = 0; if (this.rnd() < .6) this.emit('tick', { x: u.x, z: u.z, kind, big: u.big }); }

    hurt(t, d, src, o = {}) {
      if (t.hp <= 0 || t.inside) return 0;
      const me = src && src.id === this.ctl.id, mine = t.id === this.ctl.id, front = src ? (src.x - t.x) * t.dir >= 0 : true; let blocked = false;
      if (t.type === 'shield' || t.type === 'knight') {
        const held = mine && this.ctl.block;
        if (front && !(t.act && t.act.k === 'throw')) { const k = o.shot ? (held ? .12 : .32) : o.magic ? .85 : held ? .3 : .74; d *= k; blocked = !!(o.shot || held); if (held) o.stun = 0; }
      }
      if (t.type === 'husk' && o.shot && front) { d *= .4; blocked = true; }
      if (o.head) d *= 2.2; else if (!front && !o.magic) d *= 1.5; // heads beat backs, backs beat fronts
      if (src && src.ink && !o.echo) {
        if (src.ink === 'frost') t.slow = 1.8;
        if (src.ink === 'ember') { t.burn = 3; t.burnD = Math.max(t.burnD * (t.burn > 0 ? 1 : 0), d * .22); }
        if (src.ink === 'vine' && src.hp > 0) this.mend(src, d * .18, null);
        if (src.ink === 'zap' && ++src.hits % 4 === 0) { const L = this.units.filter(e => e.side === t.side && e !== t && e.hp > 0 && !e.inside && Math.hypot(e.x - t.x, (e.z - t.z) * ZW) < 150).slice(0, 3); this.emit('zap', { x: t.x, z: t.z, to: L.map(e => [e.x, e.z]) }); for (const e of [t, ...L]) if (e !== t) this.hurt(e, d * .7, src, { echo: true, magic: true }); else d *= 1.7; }
      }
      const boss = t.U.boss || t.big > 1.7; if (o.stun && !boss) t.stun = Math.max(t.stun, o.stun); if (o.kx && !boss) t.kx = o.kx;
      t.hp -= d; t.hit = 1; if (t.type === 'digger') t.scare = Math.max(t.scare, 1.4);
      this.emit('hit', { x: t.x, z: t.z, h: 40 * t.big, n: Math.round(d), side: t.side, crit: !!(o.head || o.crit), blocked, me, mine, shot: !!o.shot, head: !!o.head, dir: src ? sgn(t.x - src.x) : 1, big: t.big, from: src ? src.type : '' });
      const T = this.side[t.side]; if (src && src.hp > 0 && !o.shot && !o.magic && !o.echo && src.U) { const back = (t.ink === 'ember' ? .2 : 0) + (T.mod.thorns || 0); if (back) { src.hp -= d * back; src.hit = 1; if (src.hp <= 0) src.killer = t.id; } }
      if (t.hp <= 0) { t.killer = src ? src.id : 0; t.kdir = src ? sgn(t.x - src.x) : 1; const K = this.side[1 - t.side]; K.stats.kills++; }
      else if (t.type === 'eraser') { const q = Math.ceil(t.hp / t.max * 4); if (q <= t.crumbs) { t.crumbs = q - 1; this.emit('crumbs', { x: t.x, z: t.z }); for (let i = 0; i < 4; i++) this.spawn(i ? 'smudge' : 'runner', t.side, t.x - 60 * this.rnd(), this.rnd(), { auto: true }); } }
      return d;
    }
    crack(s, d, src, shot) {
      if (s.hp <= 0) return; if (s.statue) { if (shot) d *= .3; if (s.shield > 0) d *= .15; } else if (shot) d *= .3;
      const me = src && src.id && src.id === this.ctl.id; s.hp -= d; s.hit = 1; this.emit('crack', { x: s.x, z: s.z, n: Math.round(d), statue: !!s.statue, side: s.side, me, shot: !!shot });
    }

    bury(u) {
      const S = this.side[u.side]; if (u.node && u.node.by[u.slot] === u.id) u.node.by[u.slot] = 0; if (!u.U.free) S.stats.lost++;
      this.emit('die', { id: u.id, type: u.type, side: u.side, x: u.x, z: u.z, h: u.h, dir: u.dir, kdir: u.kdir || -u.dir, big: u.big, ink: u.ink, up: u.up, tier: u.tier, mine: u.id === this.ctl.id, fade: !!u.fade, wiped: !!u.wiped });
      if (u.id === this.ctl.id) this.ctl.id = 0;
      if (u.ink === 'ghost' && !u.wiped && !this.over) { const g = this.spawn('smudge', u.side, u.x, u.z, { auto: true }); g.max = g.hp = Math.round(Math.max(60, u.max * .4)); g.dmg = Math.max(8, u.dmg * .6); g.stun = .6; g.ghost = true; }
      if (u.type === 'blot' && !u.wiped) for (let i = 0; i < 3; i++) this.spawn('smudge', u.side, u.x + (i - 1) * 24, clamp(u.z + (i - 1) * .15, .05, .95), { auto: true }).stun = .5;
    }

    // ---------- projectiles ----------
    arrow(u, t, dmg, o = {}) {
      const h0 = o.h || 50, S = this.side[u.side], big = t.big || 1, head = !t.statue && !t.wall && big < 1.5 && this.rnd() < (o.me ? .5 : .12) + S.mod.head, D0 = Math.abs(t.x - u.x), T = clamp(D0 / 560, .22, 1.15) + (o.h ? .12 : 0);
      const lead = (t.vx || 0) * T * .8, err = o.me ? 0 : (this.rnd() - .5) * (D0 * .09 + (o.spread || 0) * 2), tx = t.x + lead + err, th = t.statue ? 90 : head ? 64 : 34 * big, z0 = u.z, tz = t.statue ? .4 : t.z;
      this.shots.push({ k: o.k || 'arrow', x: u.x + sgn(tx - u.x) * 12, z: z0, h: h0, vx: (tx - u.x - sgn(tx - u.x) * 12) / T, vz: (tz - z0) / T, vh: (th - h0 + .5 * G * T * T) / T, side: u.side, dmg, src: u.id || 0, me: !!o.me, ink: u.ink || 'plain' });
      this.emit('shoot', { x: u.x, z: u.z, kind: o.k || 'arrow', me: !!o.me });
    }
    /** An arrow at a chosen angle (radians above flat, in the direction the archer faces). */
    loose(u, ang, dmg, me, pow = 1) {
      const v = 660 * clamp(pow, .4, 1.15); let tz = 0; const e = this.ahead(u, 620); if (e && !e.statue && !e.wall) tz = clamp((e.z - u.z) / Math.max(.25, Math.abs(e.x - u.x) / (v * Math.max(.3, Math.cos(ang)))), -.9, .9);
      this.shots.push({ k: 'arrow', x: u.x + u.dir * 12, z: u.z, h: 50, vx: u.dir * v * Math.cos(ang), vz: tz, vh: v * Math.sin(ang), side: u.side, dmg, src: u.id, me, ink: u.ink }); this.emit('shoot', { x: u.x, z: u.z, kind: 'arrow', me });
    }
    fly(dt) {
      for (const p of this.shots) {
        const x0 = p.x; p.x += p.vx * dt; p.z = clamp(p.z + p.vz * dt, 0, 1); p.vh -= (p.k === 'spear' ? .35 : 1) * G * dt; p.h += p.vh * dt; if (p.dead) continue;
        const src = p.src && this.units.find(u => u.id === p.src) || (p.src ? { id: p.src, x: p.x - sgn(p.vx) * 60, side: p.side, ink: p.ink, hits: 1, hp: 0 } : { id: 0, x: p.x - sgn(p.vx) * 60, side: p.side, hp: 0 });
        for (const w of this.walls) if (w.hp > 0 && w.side !== p.side && p.h < 84 && (x0 - w.x) * (p.x - w.x) <= 0) { this.crack(w, p.dmg, src, true); p.dead = true; }
        if (p.dead) continue;
        const E = this.side[1 - p.side].statue;
        for (const e of this.units) {
          if (e.side === p.side || e.hp <= 0 || e.inside || Math.abs(e.x - p.x) > 12 * e.big + Math.abs(p.vx * dt) * .5 || Math.abs(e.z - p.z) > .17 * Math.max(1, e.big * .8) || p.h > (e.h || 0) + 76 * e.big || p.h < (e.h || 0) - 6) continue;
          if (p.seen) { if (p.seen.includes(e.id)) continue; p.seen.push(e.id); }
          const head = p.k === 'arrow' && e.big < 1.5 && p.h - (e.h || 0) > 53 * e.big;
          this.hurt(e, p.dmg, src, { shot: true, head, crit: head, kx: sgn(p.vx) * (p.k === 'spear' ? 160 : 22), stun: p.k === 'spear' ? .4 : 0 });
          if (p.k === 'spit' && e.hp > 0) { e.poison = 4; e.poisonM = p.dmg / 7; }
          if (!p.pierce || --p.pierce <= 0) { p.dead = true; break; }
        }
        if (!p.dead && E && E.hp > 0 && Math.abs(E.x - p.x) < 26 && p.h < 190 && p.h > 0) { this.crack(E, p.dmg, src, true); p.dead = true; }
        if (!p.dead && p.h <= 0) { p.dead = true; if (p.k !== 'spit') this.emit('stick', { x: p.x, z: p.z, a: Math.atan2(-p.vh, p.vx), kind: p.k }); }
        if (p.x < -50 || p.x > this.w + 50) p.dead = true;
      }
      if (this.shots.some(p => p.dead)) this.shots = this.shots.filter(p => !p.dead);
    }

    shove(u, d) { if (u.id === this.ctl.id || u.U.boss) return; const x = clamp(u.x + d, 24, this.w - 24); if (!this.walls.some(w => w.hp > 0 && w.side !== u.side && Math.abs(w.x - x) < 16)) u.x = x; }
    /** Nobody stands inside anybody else, at least not for long. */
    separate() {
      const L = this.units; L.sort((a, b) => a.x - b.x);
      for (let i = 0; i < L.length; i++) {
        const a = L[i]; if (a.inside || a.h > 0) continue;
        for (let j = i + 1; j < L.length; j++) {
          const b = L[j], dx = b.x - a.x; if (dx > 40) break; if (b.inside || b.h > 0) continue;
          if (a.side !== b.side) { const room = 13 * (a.big + b.big) - dx; if (room > 0 && Math.abs(b.z - a.z) < .16) { this.shove(a, -room * .09); this.shove(b, room * .09); } continue; }
          if (dx > 22 || a.type === 'digger' || b.type === 'digger') continue;
          const dz = b.z - a.z, need = .085; if (Math.abs(dz) < need && dx < 9 * (a.big + b.big)) { const p = (need - Math.abs(dz)) * .08 * (dz < 0 || (dz === 0 && a.id > b.id) ? -1 : 1); if (a.id !== this.ctl.id) a.z = clamp(a.z - p, .02, .98); if (b.id !== this.ctl.id) b.z = clamp(b.z + p, .02, .98); }
        }
      }
    }

    // ---------- scribbles (spells) ----------
    cast(i, id) {
      const S = this.side[i], s = S.spells.find(s => s.id === id); if (!s || s.cd > 0 || this.over) return false;
      const foes = this.units.filter(u => u.side !== i && u.hp > 0 && !u.inside), mine = this.units.filter(u => u.side === i && u.hp > 0);
      if (id === 'rain') { if (!foes.length) return false; let b = foes[0], bn = -1; for (const e of foes) { let n = 0; for (const f of foes) if (Math.abs(f.x - e.x) < 150) n += f.type === 'digger' ? .5 : 1; if (n > bn) { bn = n; b = e; } } this.zones.push({ k: 'rain', x: b.x, side: i, t: 3.6, n: 0 }); }
      if (id === 'bolt') { if (!foes.length) return false; const L = foes.sort((a, b) => b.hp - a.hp).slice(0, 6); for (const e of L) { this.emit('bolt', { x: e.x, z: e.z }); this.hurt(e, 130 * S.stat, { id: 0, x: e.x, side: i, hp: 0 }, { magic: true, stun: .8 }); } }
      if (id === 'heal') for (const u of mine) this.mend(u, u.max * .5, null);
      if (id === 'rage') for (const u of mine) if (u.type !== 'digger') u.rage = 10;
      if (id === 'gold') { S.gold += 400; this.emit('gold', { x: S.statue.x, z: .4, n: 400, side: i }); }
      if (id === 'freeze') { if (i === 0) this.chill = 7; else for (const u of foes) u.slow = 5; this.zones.push({ k: 'chill', t: 7, side: i }); }
      if (id === 'knight') { this.spawn('knight', i, S.statue.x - S.dir * 60, .5); this.emit('knight', { x: S.statue.x }); }
      s.cd = s.max; this.emit('cast', { id, side: i }); return true;
    }
    zoneStep(z, dt) {
      z.t -= dt; if (z.k === 'chill' && z.side === 0) this.chill = z.t > 0 ? z.t : 0;
      if (z.k === 'rain' && (z.n += dt * 26) >= 1) { while (z.n >= 1) { z.n--; const x = z.x + (this.rnd() - .5) * 330; this.shots.push({ k: 'arrow', x: x - 60 * this.side[z.side].dir, z: this.rnd(), h: 420, vx: 130 * this.side[z.side].dir, vz: 0, vh: -420, side: z.side, dmg: 21 * this.side[z.side].stat, src: 0, ink: 'plain' }); } }
    }
  }

  /** Runs a side without a human. Hires by a shopping list, attacks when it feels strong or bored. */
  class Brain {
    constructor(o) { Object.assign(this, o); this.next = o.first; this.home = 0; this.raid = o.raid ?? o.first * .55; }
    power(b, S, x, r = 1e9) { let p = 0; for (const u of b.units) if (u.side === S.i && u.type !== 'digger' && u.hp > 0 && Math.abs(u.x - x) < r) p += Math.sqrt(u.hp * (u.dmg / u.every) * (u.U.cleave || u.U.blast ? 2 : 1) * (u.range > 100 ? 2 : 1)); return p; }
    think(b, S) {
      const t = b.t, st = S.statue, E = b.foes(S), has = k => S.roster.includes(k), foesNear = b.units.filter(u => u.side !== S.i && u.type !== 'digger' && !u.inside && Math.abs(u.x - st.x) < 640);
      const mine = this.power(b, S, 0), theirs = this.power(b, E, 0), threat = this.power(b, E, st.x, 1000);
      // hiring
      const dig = b.count(S, 'digger'), want = S.cfg.noEco ? 0 : Math.min(this.eco, 2 + t / 13 + (threat > mine ? -1 : 0));
      if (dig < want && dig < Math.max(2, b.nodes.length) && !(threat > mine * 1.2 && dig > 1)) b.train(S.i, 'digger'); // no new diggers while someone is at the door
      else {
        let best = null, need = -1e9; const tot = Object.values(this.mix).reduce((a, x) => a + x, 0); let army = 0; const n = {}; for (const k in this.mix) army += (n[k] = b.count(S, k)) * UNITS[k].cost;
        for (const k in this.mix) if (has(k)) { const d = this.mix[k] / tot - (army ? n[k] * UNITS[k].cost / army : 0) + (threat > mine && UNITS[k].cost < 300 ? .4 : 0); if (d > need) { need = d; best = k; } }
        if (t < 45 && b.fighters(S).length < 2 && has('slicer') && !(S.queue.slicer?.length)) best = 'slicer'; // somebody has to mind the door
        if (best) { const c = b.cost(S, best); if (S.gold >= c) b.train(S.i, best); else if (threat > mine && has('slicer') && S.gold >= 120) b.train(S.i, 'slicer'); }
        if (S.gold > 900 && b.pop(S) < S.popMax - 8) for (const k in this.mix) if (has(k)) b.train(S.i, k);
      }
      // now and then two or three Slicers go and make trouble on their own
      if (t > this.raid && t > 25) { const L = b.units.filter(u => u.side === S.i && u.type === 'slicer' && !u.auto && u.id !== b.ctl.id); if (L.length >= 2) { L.slice(0, 2 + (S.tier > 0)).forEach(u => { u.auto = true; }); this.raid = t + this.every * 1.5; b.emit('raid', { side: S.i }); } }
      // orders
      const f = b.fighters(S).length, bored = b.pop(S) > S.popMax - 5;
      if (this.home > 0) { this.home -= .33; if (this.home <= 0) b.order(S.i, 'defend'); return; }
      if (S.cmd === 'attack') { const n = b.units.filter(u => u.side === S.i && u.type !== 'digger' && !u.auto).length; if (n === 0 || (mine < theirs * .42 && n < 6)) { b.order(S.i, 'defend'); this.next = t + this.every; } }
      else if (f >= 2 && t >= this.next && (mine > theirs * this.nerve || bored || t > this.next + this.every * 1.6)) b.order(S.i, 'attack');
      else if (foesNear.length && threat > mine * 2.6 && f > 0 && f < 6 && st.hp > st.max * .3) { b.order(S.i, 'home'); this.home = 7; }
      // scribbles
      for (const s of S.spells) if (s.cd <= 0) { const near = foesNear.length; if (s.id === 'rain' && near > 3 || s.id === 'heal' && b.units.filter(u => u.side === S.i && u.hp < u.max * .6).length > 3 || s.id === 'rage' && S.cmd === 'attack' && near > 1 || s.id === 'bolt' && threat > 60 || s.id === 'knight' && (near > 3 || t > 120) || s.id === 'gold' || s.id === 'freeze' && near > 4) { b.cast(S.i, s.id); break; } }
    }
  }

  SS.Battle = Battle; SS.Brain = Brain; SS.STEP = STEP; SS.G = G; SS.ZW = ZW; SS.clamp = clamp; SS.rng = rng;

  /** Turns a level, a difficulty and a save into a battle. */
  SS.setup = (L, D, save, seed) => {
    const stat = D.stat, you = { ...L.you, roster: save.roster, up: save.up, inks: save.inks, spells: save.spells };
    if (L.you?.noDigger) you.roster = you.roster.filter(k => k !== 'digger');
    const foe = L.foe && { ...L.foe, start: { ...L.foe.start, slicer: (L.foe.start?.slicer || 0) + (L.teach || L.gold === 'center' ? 0 : D.guard) }, tower: L.teach ? 0 : D.tower, stat, income: (L.foe.income || 1) * D.income, roster: Object.keys(L.foe.brain.mix).concat(L.foe.noEco ? [] : 'digger'), brain: { ...L.foe.brain, first: L.foe.brain.first / (.75 + .25 * D.income) } };
    const o = { seed, width: L.width, gold: L.gold, walls: L.walls, fast: L.fast, you, foe: foe || { none: true, stat: stat * (L.tough || 1) }, waves: L.waves, bossMul: stat, goal: L.survive ? { type: 'survive', t: L.survive } : L.boss ? { type: 'boss' } : { type: 'statue' } };
    return new Battle(o);
  };
  SS.duel = (R, rule, D, save, seed) => {
    const r = SS.RULES[rule], inc = r.income || 1, base = { gold: r.gold0 || 450, diggers: r.diggers ?? 3 };
    return new Battle({ seed, width: 2300, gold: r.gold, walls: r.walls, fast: r.fast, goal: { type: 'statue' }, you: { ...base, income: inc, roster: HIRE, up: save.up, inks: save.inks, spells: save.spells },
      foe: { ...base, stat: D.stat, tier: R.tier, tower: (R.tower || 0) + D.tower, smudges: R.smudges, income: R.income * D.income * inc, roster: ['digger', ...Object.keys(R.brain.mix)], brain: { ...R.brain }, spells: D.id === 'pencil' ? [] : D.id === 'pen' ? ['rain'] : ['rain', 'heal', 'knight'] } });
  };
  SS.endless = (save, seed) => new Battle({ seed, width: 1900, goal: { type: 'endless' }, foe: { none: true }, you: { gold: 550, diggers: 3, nodes: 3, roster: HIRE, up: save.up, inks: save.inks, spells: save.spells } });
})();
