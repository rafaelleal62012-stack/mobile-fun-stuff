// Checks the rules of Sticks & Statues without a browser, then lets a bot play whole matches. Run: node test/sticks-rules.js
const assert = require('assert'), dir = '../sticks-and-statues/'; require(dir + 'data.js'); require(dir + 'sim.js');
const { UNITS, HIRE, UPS, UPMAX, INKS, SPELLS, DIFFS, LEVELS, RULES, RIVALS, CARDS, Battle, Brain, setup, duel, endless } = globalThis.SS;
let n = 0; const ok = (what, f) => { try { f(); } catch (e) { console.log('FAIL', what); throw e; } n++; console.log('ok  ', what); };

const KIT = (o = {}) => ({ roster: HIRE, up: {}, inks: {}, spells: ['rain', 'heal', 'rage'], ...o }), pen = DIFFS[1];
const field = (o = {}) => new Battle({ seed: 5, width: 2300, you: { gold: 5000, diggers: 0, spells: Object.keys(SPELLS), ...o.you }, foe: { gold: 0, diggers: 0, noEco: true, ...o.foe }, ...o.top });
const run = (b, s, each) => { const end = b.t + s, seen = []; while (b.t < end) { b.step(); each?.(b); seen.push(...b.ev); b.ev.length = 0; } return seen; };
const put = (b, type, side, x, z = .5, o) => { const u = b.spawn(type, side, x, z, o); u.cd = 0; return u; };
/** Damage a dummy takes from one attacker in a while. */
const harm = (type, foe, s, o = {}) => { const b = field(o); const t = put(b, foe, 1, 1100); t.hp = t.max = 1e6; t.dmg = 0; t.speed = 0; const u = put(b, type, 0, o.x || 1050); u.hp = u.max = 1e6; b.order(0, 'attack'); b.order(1, 'attack'); run(b, s, o.each && (b => o.each(b, u, t))); return 1e6 - t.hp; };

ok('every number points at something that exists', () => {
  assert.strictEqual(LEVELS.length, 12); assert.strictEqual(new Set(LEVELS.map(l => l.id)).size, 12);
  for (const k of HIRE) assert(UNITS[k].cost > 0 && UNITS[k].job && UNITS[k].say.length > 2, k);
  for (const U of Object.values(UPS)) assert(HIRE.includes(U.unit) || U.unit === 'statue');
  for (const k of HIRE) assert(Object.values(UPS).some(U => U.unit === k), `${k} has upgrades`);
  const given = LEVELS.map(l => l.gives.unit).filter(Boolean); assert.deepStrictEqual([...given].sort(), HIRE.filter(k => k !== 'digger' && k !== 'slicer').sort());
  for (const L of LEVELS) { assert(L.waves || L.foe, L.id); for (const [, w] of L.waves || []) for (const k in w) assert(UNITS[k], k); for (const k in L.foe?.brain.mix || {}) assert(HIRE.includes(k), k); if (L.waves) assert(L.waves.at(-1)[0] < L.survive); }
  for (const R of RIVALS) for (const k in R.brain.mix) assert(HIRE.includes(k), k);
});

ok('hiring costs gold, takes time, respects the limits and can be undone', () => {
  const b = field({ you: { gold: 500 } }); assert.strictEqual(b.train(0, 'slicer'), ''); assert.strictEqual(b.side[0].gold, 380); assert.strictEqual(b.train(0, 'lump'), 'gold');
  assert(b.cancel(0, 'slicer')); assert.strictEqual(b.side[0].gold, 500); assert(!b.cancel(0, 'slicer')); b.train(0, 'slicer'); run(b, 3); assert.strictEqual(b.units.length, 0); const ev = run(b, 1.2); assert.strictEqual(b.units.length, 1); assert(ev.some(e => e.k === 'trained'));
  b.side[0].gold = 1e6; for (let i = 0; i < 9; i++) b.train(0, 'digger'); assert.strictEqual(b.train(0, 'digger'), 'queue'); while (!b.train(0, 'lump')); assert(b.pop(b.side[0]) <= 50); assert.strictEqual(field({ you: { roster: ['digger'] } }).train(0, 'archer'), 'locked');
});
ok('diggers earn, and stop earning when told to hide', () => {
  const b = field({ you: { diggers: 4, gold: 0 } }); run(b, 60); const earned = b.side[0].stats.mined; assert(earned > 400 && earned < 2500, `earned ${earned}`); b.order(0, 'home'); run(b, 12); assert(b.units.every(u => u.inside)); const m = b.side[0].stats.mined; run(b, 10); assert.strictEqual(b.side[0].stats.mined, m); b.order(0, 'defend'); run(b, 25); assert(b.side[0].stats.mined > m);
});
ok('orders: attack marches, defend holds the line, retreat hides and heals', () => {
  const b = field(); const u = put(b, 'slicer', 0, 600); u.max = 400; u.hp = 40; run(b, 6); assert(Math.abs(u.x - 670) < 60, `held at ${u.x}`); b.order(0, 'attack'); run(b, 5); assert(u.x > 850); b.order(0, 'home'); run(b, 16); assert(u.inside && u.hp > 60, `${u.inside} ${u.hp}`);
});
ok('each fighter hurts the enemy in its own way', () => { for (const k of ['slicer', 'archer', 'shield', 'hexer', 'lump', 'knight']) { const d = harm(k, 'slicer', 8, { x: k === 'archer' || k === 'hexer' ? 800 : 1050 }); assert(d > 40, `${k} dealt ${d}`); } });
ok('a Patch heals', () => { const b = field(); const a = put(b, 'shield', 0, 650), p = put(b, 'patch', 0, 600); a.hp = 100; run(b, 8); assert(a.hp > 180, `${a.hp}`); assert(p.hp > 0); });
ok('shields stop arrows, and blocking stops more', () => {
  const plain = harm('archer', 'slicer', 14, { x: 800 }), shield = harm('archer', 'shield', 14, { x: 800 }); assert(shield < plain * .6, `${shield} vs ${plain}`);
  const taken = block => { const b = field(); const s = put(b, 'shield', 0, 800); s.hp = s.max = 1e5; for (let i = 0; i < 4; i++) { const a = put(b, 'archer', 1, 1120, .3 + i * .1); a.hp = a.max = 1e6; } b.order(1, 'attack'); b.ctl.id = s.id; run(b, 10, b => { b.ctl.block = block; s.z = .45; s.dir = 1; s.x = 800; }); return 1e5 - s.hp; }; const open = taken(false), up = taken(true); assert(up < open * .6 && open > 0, `${up} vs ${open}`);
});
ok('walls stop everyone until they are broken', () => { const b = field({ top: { walls: [.5] } }); const u = put(b, 'slicer', 0, 900); b.order(0, 'attack'); run(b, 8); assert(u.x < 1150 && u.x > 1100, `${u.x}`); assert(b.walls[0].hp < 1500); b.walls[0].hp = 1; const ev = run(b, 6); assert(ev.some(e => e.k === 'wallfall')); assert(u.x > 1180); });

ok('steering: the stick walks, the button hits twice as hard, nobody else moves it', () => {
  const b = field(); const u = put(b, 'slicer', 0, 700); b.ctl.id = u.id; run(b, 1); assert.strictEqual(u.x, 700); b.ctl.mx = 1; run(b, 1); assert(u.x > 790); b.ctl.mx = 0; b.ctl.mz = -1; run(b, .5); assert(u.z < .3); b.ctl.mz = 0;
  const hit = me => { const b = field(), t = put(b, 'shield', 1, 740); t.hp = t.max = 1e6; t.dmg = 0; t.speed = 0; const u = put(b, 'slicer', 0, 712); u.sp = 99; if (me) { b.ctl.id = u.id; b.ctl.atk = true; } return run(b, 1.2).find(e => e.k === 'hit' && e.side === 1).n; }; assert(Math.abs(hit(true) / hit(false) - 2) < .15);
});
ok('steering: every kind of unit can attack and use its special', () => {
  for (const k of [...HIRE, 'knight']) { const b = field({ you: { gold: 0 } }); const u = put(b, k, 0, 800); u.sp = 0; const t = put(b, 'slicer', 1, k === 'archer' || k === 'hexer' ? 1000 : 840); t.hp = t.max = 1e5; t.speed = 0; t.dmg = 0; const f = put(b, 'slicer', 0, 780, .55); f.max = 1e5; f.hp = 5e4; f.dmg = 0; b.ctl.id = u.id; if (UNITS[k].special) { b.ctl.sp = true; run(b, .1); assert(u.act, `${k} special starts`); run(b, 1.6); assert(!b.ctl.sp); } b.ctl.atk = true; const ev = run(b, 3); if (k !== 'digger') assert(ev.some(e => ['hit', 'mend'].includes(e.k)), `${k} did something`); }
});
ok('steering an archer: a higher aim lands further, an aim to the left turns it round, heads count more', () => {
  const land = (ang, pow = 1, aim = 1) => { const b = field(); const u = put(b, 'archer', 0, 1100); b.ctl.id = u.id; Object.assign(b.ctl, { aiming: true, aim }); run(b, .05); b.ctl.aiming = false; b.ctl.fire = { ang, pow }; const s = run(b, 3).find(e => e.k === 'stick'); return (s.x - 1100) * aim; };
  assert(land(.5) > land(.15) + 100); assert(land(.5, .6) < land(.5) - 100); assert(land(.3, 1, -1) > 150); const b = field(); const u = put(b, 'archer', 0, 800), t = put(b, 'slicer', 1, 1000); t.hp = t.max = 1e5; t.speed = 0; t.dmg = 0; b.order(1, 'attack'); b.ctl.id = u.id; let head = 0, body = 0; for (let a = -.1; a < .5; a += .02) { b.ctl.fire = { ang: a, pow: 1 }; for (const e of run(b, 1.4)) if (e.k === 'hit') e.head ? head = e.n : body = e.n; } assert(head > body * 1.8 && body > 0, `${head} ${body}`);
});
ok('letting go or dying ends the steering', () => { const b = field(); const u = put(b, 'slicer', 0, 800); b.ctl.id = u.id; u.hp = 0; run(b, .1); assert.strictEqual(b.ctl.id, 0); });

ok('every scribble works for both sides and then recharges', () => {
  const walked = (i, cold) => { const b = field({ foe: { spells: ['freeze'] } }), F = 1 - i, u = put(b, 'slicer', F, 1150); u.auto = true; for (const s of b.side[i].spells) s.cd = 0; if (cold) assert(b.cast(i, 'freeze')); run(b, 4); return Math.abs(u.x - 1150); };
  for (const i of [0, 1]) for (const id in SPELLS) { const b = field({ foe: { spells: Object.keys(SPELLS) } }), S = b.side[i], F = 1 - i; for (const s of S.spells) s.cd = 0; const mine = put(b, 'shield', i, 700 + 900 * i); mine.hp = 100; const foes = [0, 1, 2].map(k => put(b, 'slicer', F, 1500 - 700 * i + k * 20)); foes.forEach(f => { f.hp = f.max = 5000; }); const gold = S.gold, count = b.units.length; assert(b.cast(i, id), `${id} by ${i}`); assert(!b.cast(i, id)); const x = foes[0].x; run(b, 4);
    const hurt = foes.some(f => f.hp < 5000); if (id === 'rain' || id === 'bolt') assert(hurt, id); if (id === 'heal') assert(mine.hp > 200); if (id === 'gold') assert(S.gold >= gold + 400); if (id === 'knight') assert(b.units.length > count); if (id === 'rage') assert(mine.rage > 0); if (id === 'freeze') assert(walked(i, true) < walked(i, false) * .75, 'slower'); }
});
ok('every ink does what the bottle says, and a Blot splits in three', () => {
  const ink = (k, unit = 'slicer') => ({ you: { inks: { [unit]: k } } }), b = field(ink('neon')); assert.strictEqual(b.cost(b.side[0], 'slicer'), 105);
  let slow = 0; harm('slicer', 'shield', 3, { ...ink('frost'), each: (b, u, t) => { slow = Math.max(slow, t.slow); } }); assert(slow > 1); let burn = 0; harm('slicer', 'shield', 3, { ...ink('ember'), each: (b, u, t) => { burn = Math.max(burn, t.burn); } }); assert(burn > 1);
  const v = field(ink('vine')); const u = put(v, 'slicer', 0, 1060), t = put(v, 'shield', 1, 1100); t.hp = t.max = 1e6; t.dmg = 0; u.hp = 20; v.order(0, 'attack'); run(v, 6); assert(u.hp > 28, `${u.hp}`); const z = field(ink('zap')); const zu = put(z, 'slicer', 0, 1060); zu.hp = zu.max = 1e6; for (let i = 0; i < 4; i++) { const q = put(z, 'shield', 1, 1095 + i * 12, .3 + i * .1); q.hp = q.max = 1e6; } z.order(0, 'attack'); assert(run(z, 8).some(e => e.k === 'zap' && e.to.length));
  const bl = field(); put(bl, 'blot', 1, 900).hp = 0; run(bl, .1); assert.strictEqual(bl.units.filter(u => u.type === 'smudge' && u.side === 1).length, 3, 'a Blot splits');
  const g = field(ink('ghost')); const gu = put(g, 'slicer', 0, 800); gu.hp = 0; run(g, .1); assert(g.units.some(u => u.ghost && u.side === 0));
});
ok('every dawn card does something at once', () => { for (const id in CARDS) { const b = endless(KIT(), 3), S = b.side[0]; put(b, 'slicer', 0, 600); const look = () => JSON.stringify([S.mod, S.passive, S.tower, S.popMax, S.statue.max, b.units.map(u => [u.type, u.dmg, u.max]), b.walls.length]), was = look(); b.card(id); assert.notStrictEqual(look(), was, id); run(b, 1); } });
ok('every upgrade changes a number', () => { for (const k in UPS) { const U = UPS[k], see = up => { const b = field({ you: { up } }), S = b.side[0], u = U.unit === 'statue' ? null : put(b, U.unit, 0, 700), foe = put(b, 'slicer', 1, 1000); foe.hp = foe.max = 1e5; foe.speed = 0; if (U.unit === 'hexer') { u.cd = 0; b.ctl.id = u.id; b.ctl.atk = true; } const r = run(b, 1).find(e => e.k === 'blast')?.r; return JSON.stringify([S.statue.max, S.passive, S.tower, u && [u.dmg, u.max, u.every, u.range, u.speed, u.cap], r]); }; assert.notStrictEqual(see({ [k]: 1 }), see({}), k); assert.notStrictEqual(see({ [k]: UPMAX }), see({ [k]: 1 }), k); } });

ok('statues call for help once at half health, then fall', () => { const b = field(); const T = b.side[1].statue; T.hp = T.max / 2 + 5; b.crack(T, 10, null); let ev = run(b, .1); assert.strictEqual(ev.filter(e => e.k === 'rescue').length, 1); assert(b.units.filter(u => u.side === 1).length >= 3); T.shield = 0; T.hp = 1; b.crack(T, 5, null); ev = run(b, .1); assert(ev.some(e => e.k === 'topple') && ev.some(e => e.k === 'end')); assert.strictEqual(b.over.win, 0); assert.strictEqual(b.train(0, 'slicer'), 'locked'); });
ok('holding out ends on time', () => { const b = setup(LEVELS[1], DIFFS[0], KIT({ roster: ['digger', 'slicer'] }), 9); b.side[0].statue.hp = b.side[0].statue.max = 1e9; run(b, 94); assert(!b.over); run(b, 2); assert.strictEqual(b.over.win, 0); assert(!b.units.some(u => u.side === 1)); });
ok('the last page has something to say about winning', () => { const b = setup(LEVELS[11], pen, KIT(), 4); b.side[1].statue.hp = 1; b.crack(b.side[1].statue, 9, null); run(b, 1); assert(!b.over); run(b, 5); assert(b.boss && b.boss.hp > 0); const c = b.boss.crumbs; b.hurt(b.boss, b.boss.max * .6, null); assert(b.boss.crumbs < c); b.hurt(b.boss, 1e6, null); run(b, .1); assert.strictEqual(b.over.win, 0); });
ok('nights keep coming and keep growing', () => { const b = endless(KIT(), 8); const size = []; for (let k = 0; k < 10; k++) { const set = b.nextNight(); size.push(Object.values(set).reduce((a, n) => a + n, 0)); for (let s = 0; s < 700 && !b.dawn; s++) { for (const u of b.units) if (u.side === 1) u.hp = 0; run(b, .1); } assert(b.dawn, `dawn ${k + 1}`); } assert(size[8] > size[0] * 2); assert.strictEqual(b.night, 10); });
ok('the same seed gives the same battle', () => { const f = () => { const b = setup(LEVELS[2], pen, KIT(), 77); b.side[0].brain = new Brain({ mix: { slicer: 1, archer: 1 }, eco: 6, first: 60, every: 40, nerve: 1 }); run(b, 90); return b.units.map(u => [u.type, u.x, u.hp]); }; assert.deepStrictEqual(f(), f()); });

// Whole matches. The bot in the player's chair is steady but never steers anyone, so a person should do better.
const bot = b => { const S = b.side[0], mix = Object.fromEntries(Object.entries({ slicer: 2, archer: 2, shield: 2, patch: .5, hexer: .7, lump: .8 }).filter(([k]) => S.roster.includes(k))); if (!S.roster.includes('digger')) S.cfg.noEco = true; S.brain = new Brain({ mix, eco: 8, first: 85, every: 45, nerve: 1.1 }); return b; };
const play = (b, max) => { while (!b.over && b.t < max) { b.step(); b.ev.length = 0; if (b.tick % 300 === 0) for (const u of b.units) assert(Number.isFinite(u.x + u.z + u.hp), `${u.type} went missing`); } return b; };
const kitAt = i => { const roster = ['digger', 'slicer', ...LEVELS.slice(0, i).map(l => l.gives.unit).filter(Boolean)], up = {}; let p = 2 * i; for (const k of ['blade', 'pick', 'cap', 'bow', 'plate', 'bag', 'crown', 'blade', 'bow', 'plate', 'spear', 'pick', 'stone', 'cap', 'kit', 'hat', 'belly', 'club']) if (p > 0 && (UPS[k].unit === 'statue' || roster.includes(UPS[k].unit))) { up[k] = (up[k] || 0) + 1; p--; } return { roster, up, inks: {}, spells: i > 2 ? ['rain', 'heal', 'rage'] : [] }; };
LEVELS.forEach((L, i) => ok(`page ${i + 1}, ${L.name}: can be won in pencil`, () => { let b; for (const seed of [31, 32, 33]) { b = play(bot(setup(L, DIFFS[0], kitAt(i), seed)), 700); if (b.over?.win === 0) return; } assert.fail(b.over ? 'lost three times' : 'never ended'); }));
ok('every rival finishes a match under every rule', () => { const rules = Object.keys(RULES); RIVALS.forEach((R, i) => { const b = play(bot(duel(R, rules[i % rules.length], pen, kitAt(8), 60 + i)), 900); assert(b.over, `${R.name} (${rules[i % rules.length]}) never ended`); }); });
ok('endless nights do not stall', () => { const b = bot(endless(kitAt(8), 21)); b.side[0].brain.next = 1e9; b.nextNight(); let since = 0; while (!b.over && b.t < 900) { b.step(); b.ev.length = 0; if (b.dawn) { b.card('dmg'); b.nextNight(); since = b.t; } assert(b.t - since < 240, `night ${b.night} got stuck`); } assert(b.night > 4); });
console.log(`\n${n} checks passed`);
