// Everything you see. Reads a Battle, never changes it.
(() => {
  const SS = globalThis.SS || (globalThis.SS = {});
  const { UNITS, INKS, G, clamp } = SS, PI = Math.PI, TAU = PI * 2;
  const lerp = (a, b, t) => a + (b - a) * t, ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t), out = t => 1 - (1 - clamp(t, 0, 1)) ** 3;
  const INK = ['#1a2250', '#7a1513'], TEAM = ['#2f7bff', '#ef3b2d'], TEAM2 = ['#1d54bd', '#a81f15'], OUT = '#14141c';
  const noise = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const FONT = '"Londrina Solid","Chalkboard SE","Comic Sans MS",sans-serif';

  // ---------- places ----------
  const SCENES = {
    meadow: { sky: ['#7cc8ff', '#dff4ff'], sun: '#fff0a0', far: '#a8d3e8', hill: ['#93cf7d', '#74bb61'], ground: '#9bd666', dark: '#7dbd4e', line: '#3f6b2c', props: ['tuft', 'tuft', 'flower', 'tuft', 'stone'], trees: ['round'], cloud: 1 },
    dusk: { sky: ['#ff9b5e', '#ffd9a0'], sky2: ['#3b2a6b', '#c2557a'], sun: '#fff3c4', far: '#c98a9a', hill: ['#b58a5a', '#96704a'], ground: '#cdb163', dark: '#ae9148', line: '#5e4a22', props: ['tuft', 'stone', 'tuft'], trees: ['round'], cloud: 1 },
    autumn: { sky: ['#a6d4ea', '#f7ecd2'], sun: '#ffe9a6', far: '#cdb7a0', hill: ['#e0a04a', '#c9803a'], ground: '#e3bb62', dark: '#c99a45', line: '#6e4a1a', props: ['tuft', 'leaf', 'stone', 'leaf'], trees: ['autumn', 'autumn', 'bare'], cloud: 1, fall: 'leaf' },
    desert: { sky: ['#6fc3e6', '#ffeec2'], sun: '#fff7cf', far: '#e8c48c', hill: ['#efc77c', '#e0b064'], ground: '#f3d58c', dark: '#dfba69', line: '#8a6428', props: ['stone', 'bone', 'stone', 'tuft'], trees: ['cactus'], cloud: 0, peaks: 'pyramid' },
    canyon: { sky: ['#66b7e8', '#ffdcb4'], sun: '#fff3c0', far: '#dc8a5e', hill: ['#cf6f45', '#b5573a'], ground: '#e39a62', dark: '#c97c49', line: '#6d2f17', props: ['stone', 'stone', 'tuft'], trees: ['cactus'], cloud: 1, peaks: 'mesa' },
    night: { sky: ['#0c1233', '#3b4a86'], sun: '#f3f1d8', moon: true, far: '#2a3566', hill: ['#26375f', '#1d2c4e'], ground: '#3c5a63', dark: '#2d464f', line: '#121c2c', props: ['grave', 'tuft', 'grave', 'tuft'], trees: ['bare'], stars: true, dark2: .16, fog: '#9fb4d8' },
    swamp: { sky: ['#4a3a72', '#d08fb0'], sun: '#ffd9e6', far: '#6d5a8c', hill: ['#5d6a5e', '#495648'], ground: '#7f9a62', dark: '#647f4e', line: '#2b3a24', props: ['shroom', 'tuft', 'shroom', 'tuft'], trees: ['bare', 'willow'], cloud: 1, fog: '#d6b5e0' },
    snow: { sky: ['#a9c9e6', '#eef6fc'], sun: '#ffffff', far: '#c5d8ea', hill: ['#e3eef7', '#cfe0ef'], ground: '#f1f7fc', dark: '#d4e3f0', line: '#6f8aa6', props: ['stone', 'mound', 'mound'], trees: ['pine'], cloud: 1, fall: 'snow' },
    hills: { sky: ['#8ec9f0', '#fff3d6'], sun: '#fff2b0', far: '#9dc2b4', hill: ['#7fb96a', '#679f55'], ground: '#a5d06a', dark: '#86b34e', line: '#3b5c26', props: ['tuft', 'stone', 'flower'], trees: ['pine', 'round'], cloud: 1, peaks: 'lumps' },
    storm: { sky: ['#39465c', '#8fa0ad'], sun: null, far: '#5d6d7c', hill: ['#5b7565', '#4a6354'], ground: '#7d9a74', dark: '#647f5c', line: '#25352b', props: ['tuft', 'puddle', 'tuft', 'stone'], trees: ['round', 'bare'], cloud: 2, fall: 'rain', flash: true },
    sunset: { sky: ['#f0567a', '#ffcf7a'], sun: '#fff1b8', far: '#b4567c', hill: ['#8a4a6e', '#6d3a5a'], ground: '#c98f62', dark: '#a9724c', line: '#4a2433', props: ['tuft', 'stone', 'bone'], trees: ['bare', 'round'], cloud: 1 },
    blank: { sky: ['#fdfdf8', '#fdfdf8'], sun: null, paper: true, far: null, hill: [null, null], ground: '#fbfbf5', dark: '#e9e9df', line: '#9aa0ad', props: ['ghosttuft', 'ghosttuft', 'crumb'], trees: ['ghost'], cloud: 0 },
  };

  // iPhones before iOS 16 cannot draw rounded boxes
  if (globalThis.CanvasRenderingContext2D && !CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };

  class View {
    constructor(canvas) {
      this.cv = canvas; this.c = canvas.getContext('2d'); this.cam = { x: 0, zoom: 1, shake: 0 }; this.user = 1; this.time = 0; this.parts = []; this.texts = []; this.fx = []; this.dead = []; this.stuck = []; this.chunks = new Map(); this.fall = [];
      this.quality = 1; this.scene = SCENES.meadow; this.sceneName = 'meadow'; this.field = { top: 0, bottom: 0 }; this.lift = 0; this.calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    }
    setBattle(b, scene) { this.b = b; this.scene = SCENES[scene] || SCENES.meadow; this.sceneName = scene; this.parts = []; this.texts = []; this.fx = []; this.dead = []; this.stuck = []; this.chunks.clear(); this.fall = []; this.toppled = [0, 0]; this.cam.x = 0; this.cam.shake = 0; this.seed = b.o.seed || 1; this.wipes = []; }
    resize(w, h, dpr, field) {
      this.w = w; this.h = h; this.dpr = Math.min(dpr, this.quality < 1 ? 1.25 : 2); this.cv.width = Math.round(w * this.dpr); this.cv.height = Math.round(h * this.dpr); this.field = field; this.chunks.clear();
      const fh = field.bottom - field.top, tall = fh > w * .85; this.base = tall ? clamp(w / 490, .7, 1.3) : clamp(Math.min(fh / 330, w / 760), .6, 1.7); this.band = tall ? clamp(fh / 3.1 / this.base, 110, 235) : clamp(fh / 3.3 / this.base, 80, 125); this.tall = tall;
    }
    get z() { return this.base * this.user; }
    get ground() { return this.field.bottom - this.lift - 20 * this.z; }
    sx(x) { return (x - this.cam.x) * this.z + this.w / 2 + this.ox; }
    sy(z, h = 0) { return this.ground - (1 - z) * this.band * this.z - h * this.z + this.oy; }
    limit() { const half = this.w / 2 / this.z, W = this.b.w; return W + 80 < half * 2 ? [W / 2, W / 2] : [half - 40, W - half + 40]; }
    look(x, k = 1) { const [a, b] = this.limit(); this.cam.x = lerp(this.cam.x, clamp(x, a, b), k); }
    worldX(px) { return (px - this.w / 2) / this.z + this.cam.x; }
    /** The player's stick nearest to a touch, if any. */
    pick(px, py) {
      let best = null, bd = 46; this.ox = this.oy = 0;
      for (const u of this.b.units) { if (u.side || u.inside || u.hp <= 0 || u.auto && u.type !== 'scribble' || u.type === 'smudge') continue; const d = Math.hypot(this.sx(u.x) - px, (this.sy(u.z, 34 * u.big) - py) * .8) - 8 * (u.big - 1); if (d < bd) { bd = d; best = u; } }
      return best;
    }

    // ---------- effects ----------
    part(o) { if (this.parts.length < 340 * this.quality) this.parts.push({ vx: 0, vz: 0, vh: 0, g: 1, t: 0, life: 1, r: 3, z: .5, h: 0, ...o }); }
    burst(n, x, z, h, o, sp = 140) { n = Math.ceil(n * this.quality); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (.3 + Math.random() * .7); this.part({ x, z, h, vx: Math.cos(a) * v + (o.push || 0), vz: Math.sin(a) * v / 260, vh: 60 + Math.random() * sp * 1.4, ...o, r: (o.r || 3) * (.5 + Math.random()), life: (o.life || .9) * (.6 + Math.random() * .7) }); } }
    text(s, x, z, h, color, size = 17, o = {}) { if (this.texts.length > 34) this.texts.shift(); this.texts.push({ s, x: x + (Math.random() - .5) * 26, z, h: h + Math.random() * 18, color, size, t: 0, life: .95, ...o }); }
    shake(n) { if (!this.calm) this.cam.shake = Math.min(16, Math.max(this.cam.shake, n)); }
    splat(x, z, r, color) {
      if (this.quality < .8 && Math.random() < .4) return;
      const CW = 420, k = Math.floor(x / CW); for (const q of [k, x % CW < r * 2 ? k - 1 : x % CW > CW - r * 2 ? k + 1 : null]) {
        if (q === null || q < 0) continue; let c = this.chunks.get(q); const s = this.z * Math.min(this.dpr, 1.5);
        if (!c) { const cv = document.createElement('canvas'); cv.width = Math.ceil(CW * s); cv.height = Math.ceil((this.band + 40) * s); c = { cv, c: cv.getContext('2d') }; c.c.scale(s, s); this.chunks.set(q, c); }
        const g = c.c, px = x - q * CW, py = 20 + z * this.band; g.fillStyle = color; g.globalAlpha = .55; g.beginPath(); const n = 9; for (let i = 0; i <= n; i++) { const a = i / n * TAU, rr = r * (.65 + .6 * noise(x + i % n * 7.7)); g[i ? 'lineTo' : 'moveTo'](px + Math.cos(a) * rr * 1.5, py + Math.sin(a) * rr * .62); } g.fill();
        for (let i = 0; i < 4; i++) { const a = noise(x + i) * TAU, d = r * (1.2 + noise(z + i) * 1.4); g.beginPath(); g.ellipse(px + Math.cos(a) * d * 1.4, py + Math.sin(a) * d * .6, r * .22, r * .13, 0, 0, TAU); g.fill(); } g.globalAlpha = 1;
      }
    }
    /** Turns battle events into sparks, numbers and noise. Returns the sounds to play. */
    react(ev) {
      const snd = [];
      for (const e of ev) {
        const far = e.x !== undefined && Math.abs(e.x - this.cam.x) > this.w / this.z * .75, col = INK[e.side];
        switch (e.k) {
          case 'hit': {
            snd.push([e.blocked ? 'block' : e.head ? 'head' : e.shot ? 'thunk' : e.big > 1.4 && e.from !== 'slicer' ? 'thud' : 'slash', far, e.me]); if (far) break;
            const grey = e.side && this.b.goal.type !== 'statue' && this.b.side[1].none;
            if (e.blocked) this.burst(4, e.x - e.dir * 14, e.z, e.h, { color: '#ffe27a', r: 1.8, life: .35, kind: 'spark' }, 170); else this.burst(e.crit ? 9 : 4, e.x, e.z, e.h, { color: grey ? '#4b4f5e' : col, r: 2.6, push: e.dir * 60, ink: true });
            if (e.n && (e.me || e.mine || e.crit || e.n >= 32)) this.text(e.head ? 'Head! ' + e.n : e.n, e.x, e.z, 74 * e.big, // everyone else's scratches would only be noise
              e.mine ? '#ff5147' : e.me ? '#ffd23d' : e.crit ? '#ffb02e' : '#ffffff', e.crit ? 24 : e.me ? 20 : 15, e.head ? { life: 1.2 } : {});
            if (e.me && e.crit) this.shake(4); break;
          }
          case 'die': {
            snd.push([e.big > 1.5 ? 'fallbig' : 'die', far]); const grey = UNITS[e.type].undead; const ink = grey ? '#565b6b' : INK[e.side];
            if (e.fade) { this.burst(5, e.x, e.z, 30, { color: '#fff', r: 3, life: .5, g: 0 }, 60); break; }
            this.dead.push({ ...e, t: 0, ink2: ink, U: UNITS[e.type] }); if (this.dead.length > 40) this.dead.shift();
            if (!e.wiped) { this.burst(e.big > 1.5 ? 22 : 11, e.x, e.z, 36 * e.big, { color: ink, r: 3.6 * Math.sqrt(e.big), push: e.kdir * 70, ink: true }, 190); setTimeout(() => this.b && this.splat(e.x + e.kdir * 18, e.z, 15 * e.big, ink), 420); }
            if (e.big > 1.5) this.shake(9); break;
          }
          case 'crack': snd.push([e.shot ? 'tick' : e.statue ? 'stone' : 'wood', far]); if (!far) { this.burst(e.shot ? 1 : 4, e.x + (Math.random() - .5) * 30, e.z + .05, 40 + Math.random() * 60, { color: e.statue ? '#b9bfc9' : '#e0b36a', r: 3, kind: 'chip' }, 120); if (e.me || !e.shot && e.n >= 32) this.text(e.n, e.x, e.z, 150, e.me ? '#ffd23d' : '#e8ecf4', e.me ? 20 : 15); } break;
          case 'clink': snd.push(['clink', far]); if (!far) this.burst(2, e.x, e.z, 26, { color: '#ffd84a', r: 2, kind: 'spark', life: .4 }, 90); break;
          case 'gold': if (e.side === 0) { snd.push(['coin', far]); this.text('+' + e.n, e.x, e.z, 70, '#ffd84a', e.n > 200 ? 30 : 18); } break;
          case 'shoot': snd.push([e.kind === 'spit' ? 'spit' : e.me ? 'bow' : 'bowfar', far]); break;
          case 'stick': if (!far) { this.stuck.push({ x: e.x, z: e.z, a: e.a, t: 0, big: e.kind === 'spear' }); if (this.stuck.length > 50) this.stuck.shift(); } break;
          case 'blast': snd.push(['blast', far]); this.fx.push({ k: 'blast', x: e.x, z: e.z, r: e.r, t: 0, life: .5 }); if (!far) { this.burst(12, e.x, e.z, 20, { color: '#c06bff', r: 3.5, life: .7, g: .4 }, 220); this.shake(5); } break;
          case 'mend': if (!far) for (let i = 0; i < 2; i++) this.part({ x: e.x + (Math.random() - .5) * 20, z: e.z, h: 20 + Math.random() * 40, vh: 50, g: 0, life: .8, kind: 'plus', color: '#57e06a', r: 5 }); if (Math.random() < .3) snd.push(['heal', far]); break;
          case 'ring': snd.push(['heal', false]); this.fx.push({ k: 'ring', x: e.x, z: e.z, r: e.r, t: 0, life: .7, color: '#57e06a' }); break;
          case 'stomp': snd.push(['stomp', false]); this.shake(13); this.fx.push({ k: 'crackline', x: e.x, z: e.z, r: e.r, dir: e.dir, t: 0, life: .9 }); for (let i = 0; i < 14; i++) this.part({ x: e.x + (e.dir || (i % 2 ? 1 : -1)) * e.r * Math.random(), z: e.z + (Math.random() - .5) * .3, h: 0, vh: 60 + Math.random() * 120, r: 6, color: this.scene.dark, kind: 'dust', life: .7 }); break;
          case 'thud': snd.push(['thud', far]); if (!far) { this.shake(4 * e.n); this.burst(6, e.x, e.z, 2, { color: this.scene.dark, kind: 'dust', r: 6, life: .5 }, 70); } break;
          case 'dust': case 'leap': if (!far) this.burst(4, e.x, e.z, 1, { color: this.scene.dark, kind: 'dust', r: 5, life: .45 }, 50); if (e.k === 'leap') snd.push(['leap', far]); break;
          case 'poof': snd.push(['poof', far]); this.burst(14, e.x, e.z, 20, { color: '#d9b3ff', r: 5, kind: 'dust', life: .7, g: .1 }, 90); break;
          case 'zap': snd.push(['zap', far]); for (const [x, z] of e.to) this.fx.push({ k: 'bolt', x0: e.x, z0: e.z, h0: 40, x, z, h: 40, t: 0, life: .22, color: '#c9a6ff' }); break;
          case 'bolt': snd.push(['zap', false]); this.fx.push({ k: 'bolt', x0: e.x + 40, z0: e.z, h0: 520, x: e.x, z: e.z, h: 0, t: 0, life: .34, color: '#fff3a0', thick: 5 }); this.shake(7); this.flash = .5; break;
          case 'tick': if (!far) this.part({ x: e.x, z: e.z, h: 40 * e.big, vh: 30, g: -.1, life: .6, r: 3, color: e.kind === 'burn' ? '#ff9a3a' : '#8ad64a' }); break;
          case 'wallfall': snd.push(['crumble', false]); this.burst(26, e.x, .5, 40, { color: '#e0a94a', r: 6, kind: 'chip', life: 1.2 }, 220); this.shake(10); break;
          case 'topple': this.toppled[e.side] = .001; snd.push(['crumble', false]); this.shake(16); break;
          case 'boss': snd.push(['boss', false]); this.shake(16); this.burst(30, e.x, .5, 60, { color: '#ffb3c4', r: 6, kind: 'chip', life: 1.4 }, 260); break;
          case 'crumbs': snd.push(['poof', false]); this.burst(24, e.x, e.z, 90, { color: '#ff9fb4', r: 5, kind: 'chip', life: 1.2 }, 240); break;
          case 'wipe': this.fx.push({ k: 'wipe', x: e.x, z: e.z, dir: e.dir, t: 0, life: .5 }); break;
          case 'rescue': snd.push(['horn', false]); break;
          case 'wave': case 'night': snd.push(['drum', false]); break;
          case 'cast': snd.push(['cast', false]); break;
          case 'knight': snd.push(['horn', false]); this.burst(20, e.x, .5, 50, { color: '#ffd84a', kind: 'spark', r: 3 }, 200); break;
          case 'trained': if (e.side === 0) snd.push(['pop', far]); break;
        }
      }
      return snd;
    }

    // ---------- the frame ----------
    draw(dt, o = {}) {
      const c = this.c, b = this.b, S = this.scene; if (!b) return; this.time += dt; this.f8 = Math.floor(this.time * 8); this.o = o;
      this.cam.shake *= Math.exp(-6 * dt); if (this.cam.shake < .2) this.cam.shake = 0; this.ox = this.cam.shake ? (Math.random() - .5) * this.cam.shake : 0; this.oy = this.cam.shake ? (Math.random() - .5) * this.cam.shake : 0;
      const [a, z] = this.limit(); this.cam.x = clamp(this.cam.x, a, z);
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.lineCap = c.lineJoin = 'round';
      this.drawBack(c, S, b); this.drawGround(c, S, b);
      const L = []; for (const s of b.side) if (s.statue) { L.push([s.statue.z - .12, () => this.barracks(c, s)]); L.push([s.statue.z, () => this.statue(c, s)]); }
      for (const n of b.nodes) L.push([n.z, () => this.gold(c, n)]); for (const w of b.walls) L.push([.5, () => this.wall(c, w)]);
      for (const d of this.dead) L.push([d.z - .01, () => this.corpse(c, d)]); for (const s of this.stuck) L.push([s.z, () => this.stuckArrow(c, s)]);
      for (const u of b.units) if (!u.inside && Math.abs(this.sx(u.x) - this.w / 2) < this.w / 2 + 90) L.push([u.z, () => this.unit(c, u)]);
      L.sort((p, q) => p[0] - q[0]); for (const f of L) f[1]();
      this.shots(c, b); this.effects(c, dt); this.bubbles(c, dt); if (o.aim) this.aimLine(c, o.aim); this.weather(c, S, dt);
      for (const d of this.dead) d.t += dt; this.dead = this.dead.filter(d => d.t < 3.4); for (const s of this.stuck) s.t += dt; this.stuck = this.stuck.filter(s => s.t < 7);
      for (const i of [0, 1]) if (this.toppled[i] > 0 && this.toppled[i] < 3) { const p = this.toppled[i]; this.toppled[i] += dt; const st = b.side[i].statue; if (p < 1 && this.toppled[i] >= 1) { this.shake(16); this.burst(40, st.x - st.x / 9999 + b.side[i].dir * -40, st.z, 10, { color: '#c3c8d2', kind: 'chip', r: 8, life: 1.6 }, 300); this.burst(20, st.x, st.z, 5, { color: '#d8d8d8', kind: 'dust', r: 14, life: 1.3, g: .1 }, 160); this.onSlam && this.onSlam(); } }
      if (this.flash > 0) { c.fillStyle = `rgba(255,255,255,${this.flash * .6})`; c.fillRect(0, 0, this.w, this.h); this.flash -= dt * 3; }
      if (b.chill) { c.fillStyle = 'rgba(210,240,255,.16)'; c.fillRect(0, 0, this.w, this.h); }
    }

    drawBack(c, S, b) {
      const { w, h } = this, hor = this.sy(0) + 4, t = this.time, dusk = S.sky2 ? clamp(b.t / (b.goal.t || 90), 0, 1) : 0, mix = (p, q, k) => { const f = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), A = f(p), B = f(q); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], k)))})`; };
      const g = c.createLinearGradient(0, 0, 0, hor); g.addColorStop(0, S.sky2 ? mix(S.sky[0], S.sky2[0], dusk) : S.sky[0]); g.addColorStop(1, S.sky2 ? mix(S.sky[1], S.sky2[1], dusk) : S.sky[1]); c.fillStyle = g; c.fillRect(0, 0, w, h);
      if (S.paper) return this.paper(c, hor);
      const px = this.cam.x * this.z, U = clamp(w / 420, .8, 2);
      if (S.stars) { c.fillStyle = '#fff'; for (let i = 0; i < 60; i++) { const x = (noise(i) * w * 1.3 - px * .03) % w, y = noise(i + 90) * hor * .75, r = .8 + noise(i + 7) * 1.3; c.globalAlpha = .4 + .6 * Math.abs(Math.sin(t * (.6 + noise(i)) + i)); c.beginPath(); c.arc(x < 0 ? x + w : x, y, r, 0, TAU); c.fill(); } c.globalAlpha = 1; }
      if (S.sun) { const night = b.goal.type === 'survive' && S.moon ? clamp(b.t / b.goal.t, 0, 1) : .35, x = w * (S.sky2 ? .3 + .1 * dusk : S.moon ? .15 + .6 * night : .76) - px * .02, y = S.sky2 ? lerp(hor * .35, hor * 1.02, dusk) : hor * (S.moon ? .32 - .1 * Math.sin(night * PI) : .34), r = 34 * U; c.fillStyle = S.sun; c.globalAlpha = .22; c.beginPath(); c.arc(x, y, r * 1.7, 0, TAU); c.fill(); c.globalAlpha = 1; this.blob(c, x, y, r, 1.5, S.sun, S.moon ? '#c9c7a8' : '#e0a93a', 2); if (S.moon) { c.fillStyle = '#d9d6ba'; for (const [dx, dy, q] of [[-10, -6, 6], [9, 8, 8], [6, -13, 4]]) { c.beginPath(); c.arc(x + dx * U, y + dy * U, q * U, 0, TAU); c.fill(); } } }
      if (S.cloud) for (let i = 0; i < 5; i++) { const cw = (70 + 50 * noise(i)) * U, x = ((noise(i + 3) * w * 1.6 + t * (4 + 3 * noise(i)) - px * .06) % (w + cw * 2) + w + cw * 2) % (w + cw * 2) - cw, y = this.field.top + (hor - this.field.top) * (.06 + .42 * noise(i + 20)); this.cloud(c, x, y, cw, S.cloud > 1 ? '#6f7d8b' : '#ffffff', S.cloud > 1 ? '#3f4b58' : 'rgba(60,70,110,.35)'); }
      // distance
      const row = (k, base, amp, col, par, step, seed) => { c.fillStyle = col; c.beginPath(); c.moveTo(-20, h); const off = px * par, i0 = Math.floor((off - 40) / step); for (let i = i0; i * step - off < w + step * 2; i++) { const x = i * step - off, y = base - amp * (.35 + .65 * noise(i * 3.1 + seed)); if (i === i0) c.lineTo(x, y); else { const xp = x - step, yp = base - amp * (.35 + .65 * noise((i - 1) * 3.1 + seed)); c.bezierCurveTo(xp + step / 2, yp, xp + step / 2, y, x, y); } } c.lineTo(w + 20, h); c.fill(); c.strokeStyle = S.line; c.globalAlpha = .5; c.lineWidth = 1.6; c.stroke(); c.globalAlpha = 1; };
      const span = hor - this.field.top;
      if (S.peaks) this.peaks(c, S, hor, px, span); else if (S.far) row(0, hor - span * .12, span * (this.tall ? .42 : .3), S.far, .12, 150 * U, this.seed + 5);
      row(1, hor - span * .02, span * (this.tall ? .27 : .2), S.hill[0], .3, 170 * U, this.seed + 50);
      this.hatch(c, S, hor, px * .3); this.trees(c, S, hor + 2, px * .45, .62 * U, 230 * U, 77);
      row(2, hor + 6, span * .07 + 10, S.hill[1], .62, 130 * U, this.seed + 90); this.trees(c, S, hor + 8, px * .8, .95 * U, 330 * U, 11);
      if (S.fog) { for (let i = 0; i < 3; i++) { c.fillStyle = S.fog; c.globalAlpha = .1; const y = hor - 26 + i * 16; c.beginPath(); c.ellipse(w * (.5 + .3 * Math.sin(t * .1 + i * 2)), y, w * .8, 22 + i * 6, 0, 0, TAU); c.fill(); } c.globalAlpha = 1; }
      if (S.flash && noise(Math.floor(t * 3)) > .985) { c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(0, 0, w, hor); }
    }
    hatch(c, S, hor, off) { c.strokeStyle = S.line; c.globalAlpha = .28; c.lineWidth = 1.4; c.beginPath(); for (let i = Math.floor(off / 34); i * 34 - off < this.w + 40; i++) { const x = i * 34 - off + noise(i) * 20, y = hor - 8 - noise(i + 5) * 26; c.moveTo(x, y); c.lineTo(x + 7, y - 8); c.moveTo(x + 6, y + 2); c.lineTo(x + 13, y - 6); } c.stroke(); c.globalAlpha = 1; }
    peaks(c, S, hor, px, span) {
      const st = 210; for (let i = Math.floor(px * .12 / st) - 1; i * st - px * .12 < this.w + st; i++) {
        const x = i * st - px * .12 + noise(i) * 60, H = span * (this.tall ? .3 + .26 * noise(i + 9) : .22 + .2 * noise(i + 9)), W = 90 + 70 * noise(i + 4); c.fillStyle = S.far; c.strokeStyle = S.line; c.lineWidth = 1.8; c.beginPath();
        if (S.peaks === 'pyramid') { c.moveTo(x - W, hor); c.lineTo(x, hor - H); c.lineTo(x + W, hor); c.fill(); c.globalAlpha = .6; c.stroke(); c.globalAlpha = .12; c.fillStyle = '#5a3a10'; c.beginPath(); c.moveTo(x, hor - H); c.lineTo(x + W, hor); c.lineTo(x + W * .3, hor); c.fill(); }
        else if (S.peaks === 'mesa') { c.moveTo(x - W, hor); c.lineTo(x - W * .7, hor - H); c.lineTo(x + W * .6, hor - H * 1.04); c.lineTo(x + W, hor); c.fill(); c.globalAlpha = .55; c.stroke(); c.beginPath(); for (const k of [.35, .65]) { c.moveTo(x - W * (.9 - k * .2), hor - H * k); c.lineTo(x + W * (.85 - k * .3), hor - H * k - 2); } c.stroke(); }
        else { // sleeping Lumps, honest
          c.ellipse(x, hor + 8, W * .8, H, 0, PI, 0); c.fill(); c.globalAlpha = .55; c.stroke(); if (noise(i + 31) > .4) { c.globalAlpha = .7; c.beginPath(); c.arc(x + W * .5, hor - H * .72, H * .2, 0, TAU); c.fill(); c.stroke(); const z = (this.time * .4 + i) % 1; c.fillStyle = S.line; c.font = `${12 + 6 * z}px ${FONT}`; c.globalAlpha = 1 - z; c.fillText('z', x + W * .62 + z * 14, hor - H * .95 - z * 24); }
        } c.globalAlpha = 1;
      }
    }
    trees(c, S, hor, off, s, step, seed) {
      for (let i = Math.floor(off / step) - 1; i * step - off < this.w + 90; i++) {
        if (noise(i + seed) < .32) continue; const x = i * step - off + noise(i * 2 + seed) * step * .6, k = S.trees[Math.floor(noise(i + seed + 3) * S.trees.length)], q = s * (.8 + .5 * noise(i + seed + 9)), sway = Math.sin(this.time * .9 + i) * 1.5; c.save(); c.translate(x, hor); c.scale(q, q); c.strokeStyle = S.line; c.lineWidth = 2;
        if (k === 'round' || k === 'autumn') { c.fillStyle = '#7a5230'; c.fillRect(-4, -34, 8, 36); this.blob(c, sway, -56, 26, 4, k === 'round' ? (S.sky2 || S.fall === 'rain' ? '#5e8c4e' : '#5fae4f') : ['#e2622e', '#f0a02c', '#cf3f2f'][Math.abs(i) % 3], S.line, 2); }
        else if (k === 'pine') { c.fillStyle = '#6b4a30'; c.fillRect(-3, -12, 6, 14); for (const [y, r] of [[-10, 24], [-28, 19], [-44, 13]]) { c.fillStyle = S.fall === 'snow' ? '#5f8f86' : '#3f8a52'; c.beginPath(); c.moveTo(-r + sway * .3, y); c.lineTo(sway, y - 26); c.lineTo(r + sway * .3, y); c.closePath(); c.fill(); c.stroke(); if (S.fall === 'snow') { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-r * .5 + sway * .5, y - 12); c.lineTo(sway, y - 26); c.lineTo(r * .5 + sway * .5, y - 12); c.fill(); } } }
        else if (k === 'cactus') { c.strokeStyle = S.line; c.lineWidth = 15; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -48); c.moveTo(0, -20); c.lineTo(16, -22); c.lineTo(16, -40); c.stroke(); c.strokeStyle = '#4f9a55'; c.lineWidth = 11; c.stroke(); }
        else if (k === 'ghost') { c.globalAlpha = .35; c.setLineDash([5, 6]); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -34); c.stroke(); c.beginPath(); c.arc(0, -56, 24, .6, 5.2); c.stroke(); c.setLineDash([]); }
        else { c.lineWidth = 6; c.strokeStyle = S.line; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-3, -30, 2 + sway, -58); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(0, -30); c.lineTo(-18 + sway, -52); c.moveTo(1, -42); c.lineTo(17 + sway, -62); c.moveTo(-10, -43); c.lineTo(-9 + sway, -60); c.stroke(); if (k === 'willow') { c.globalAlpha = .5; c.strokeStyle = '#6f8a5a'; c.beginPath(); for (let j = -3; j < 4; j++) { c.moveTo(j * 7 + sway, -58 + Math.abs(j) * 4); c.lineTo(j * 9 + sway * 2, -24); } c.stroke(); } }
        c.restore();
      } c.globalAlpha = 1;
    }
    paper(c, hor) {
      const w = this.w, off = this.cam.x * this.z; c.lineWidth = 1.2; c.strokeStyle = '#a9c8ea'; c.beginPath(); for (let y = 24; y < this.h; y += 26) { c.moveTo(0, y); c.lineTo(w, y); } c.stroke(); const m = 120 * this.z - off * .5 + 200; c.strokeStyle = '#f08a8a'; c.lineWidth = 2; c.beginPath(); c.moveTo(m, 0); c.lineTo(m, this.h); c.stroke();
      c.strokeStyle = '#b4b9c6'; c.lineWidth = 2; c.globalAlpha = .55; c.setLineDash([26, 10, 4, 10]); c.beginPath(); for (let x = -20; x < w + 30; x += 16) c[x < 0 ? 'moveTo' : 'lineTo'](x, hor - 50 - 26 * Math.sin((x + off * .3) * .011) - 10 * Math.sin((x + off * .3) * .03)); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; this.trees(c, this.scene, hor + 6, off * .6, 1, 240, 5);
      c.fillStyle = '#c4c8d2'; c.font = `22px ${FONT}`; c.save(); c.translate(w * .5 - off * .2 + 160, hor * .45 + this.field.top * .4); c.rotate(-.06); c.fillText('there used to be a sky here', -120, 0); c.restore();
    }
    drawGround(c, S, b) {
      const { w, h } = this, y0 = this.sy(0) - 6 * this.z, zz = this.z; c.fillStyle = S.ground; c.beginPath(); c.moveTo(0, y0); const off = this.cam.x * zz; for (let x = 0; x <= w + 24; x += 24) c.lineTo(x, y0 + 3 * Math.sin((x + off) * .021) + 2 * Math.sin((x + off) * .053)); c.lineTo(w, h); c.lineTo(0, h); c.fill(); c.strokeStyle = S.line; c.lineWidth = 2; c.globalAlpha = .75; c.beginPath(); for (let x = -2; x <= w + 24; x += 24) c[x < 0 ? 'moveTo' : 'lineTo'](x, y0 + 3 * Math.sin((x + off) * .021) + 2 * Math.sin((x + off) * .053)); c.stroke(); c.globalAlpha = 1;
      const y1 = this.sy(1, -18); c.fillStyle = S.dark; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 30; x += 30) c.lineTo(x, y1 + 5 * Math.sin((x + off) * .017)); c.lineTo(w, h); c.fill();
      if (S.paper) { c.strokeStyle = '#d3dcea'; c.lineWidth = 1; c.beginPath(); for (let y = y0 + 26; y < h; y += 26) { c.moveTo(0, y); c.lineTo(w, y); } c.stroke(); }
      const CW = 420; for (const [k, q] of this.chunks) { const x = this.sx(k * CW); if (x < w + 10 && x + CW * zz > -10) c.drawImage(q.cv, x, this.sy(0) - 20 * zz, CW * zz, (this.band + 40) * zz); }
      // little things on the ground
      const st = 74, i0 = Math.floor((this.cam.x - w / 2 / zz) / st) - 1, i1 = Math.ceil((this.cam.x + w / 2 / zz) / st) + 1;
      for (let i = i0; i <= i1; i++) for (let j = 0; j < 2; j++) { const n = i * 2 + j, p = S.props[Math.floor(noise(n + 40) * S.props.length)], z = noise(n + 80), x = i * st + noise(n) * st; this.prop(c, S, p, this.sx(x), this.sy(z), zz * (.8 + .3 * z), n); }
    }
    prop(c, S, p, x, y, s, n) {
      c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = S.line; c.lineWidth = 1.8; const w = Math.sin(this.time * 1.6 + n) * 1.6;
      switch (p) {
        case 'tuft': c.globalAlpha = .75; c.beginPath(); c.moveTo(-5, 0); c.quadraticCurveTo(-6, -6, -9 + w, -10); c.moveTo(0, 0); c.lineTo(w, -13); c.moveTo(5, 0); c.quadraticCurveTo(6, -6, 9 + w, -9); c.stroke(); break;
        case 'flower': c.beginPath(); c.moveTo(0, 0); c.lineTo(w, -12); c.stroke(); c.fillStyle = ['#ff7eb0', '#fff27a', '#ffffff', '#b99bff'][n & 3]; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(w + Math.cos(i * 1.257) * 3.6, -14 + Math.sin(i * 1.257) * 3.6, 2.7, 0, TAU); c.fill(); } c.fillStyle = '#f0a020'; c.beginPath(); c.arc(w, -14, 2, 0, TAU); c.fill(); break;
        case 'stone': c.fillStyle = S.dark; c.beginPath(); c.moveTo(-8, 0); c.lineTo(-5, -6); c.lineTo(3, -8); c.lineTo(9, 0); c.closePath(); c.fill(); c.globalAlpha = .6; c.stroke(); break;
        case 'leaf': c.fillStyle = ['#e2622e', '#f0a02c', '#cf3f2f'][Math.abs(n) % 3]; c.beginPath(); c.ellipse(0, -1, 5, 2.4, n, 0, TAU); c.fill(); break;
        case 'bone': c.strokeStyle = '#fff7e0'; c.lineWidth = 3; c.beginPath(); c.moveTo(-6, -1); c.lineTo(6, -3); c.stroke(); c.fillStyle = '#fff7e0'; for (const q of [-7, 7]) { c.beginPath(); c.arc(q, -3, 2.3, 0, TAU); c.arc(q, 0, 2.3, 0, TAU); c.fill(); } break;
        case 'grave': c.fillStyle = '#8b96ab'; c.beginPath(); c.moveTo(-8, 0); c.lineTo(-8, -15); c.arc(0, -15, 8, PI, 0); c.lineTo(8, 0); c.closePath(); c.fill(); c.stroke(); c.globalAlpha = .6; c.beginPath(); c.moveTo(-4, -14); c.lineTo(4, -14); c.moveTo(-3, -9); c.lineTo(3, -9); c.stroke(); break;
        case 'shroom': c.fillStyle = '#efe3d0'; c.fillRect(-2, -8, 4, 8); c.fillStyle = n & 1 ? '#d8506e' : '#7fd8c8'; c.beginPath(); c.ellipse(0, -8, 8, 6, 0, PI, 0); c.fill(); c.stroke(); break;
        case 'mound': c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, 0, 16, 7, 0, PI, 0); c.fill(); c.globalAlpha = .4; c.stroke(); break;
        case 'puddle': c.fillStyle = '#9db8c4'; c.globalAlpha = .7; c.beginPath(); c.ellipse(0, 0, 18, 4, 0, 0, TAU); c.fill(); break;
        case 'crumb': c.fillStyle = '#ffb9c7'; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(i * 5 - 5, -1, 3, 1.4, i, 0, TAU); c.fill(); } break;
        case 'ghosttuft': c.globalAlpha = .35; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(-5, 0); c.lineTo(-8, -9); c.moveTo(0, 0); c.lineTo(0, -12); c.moveTo(5, 0); c.lineTo(8, -8); c.stroke(); c.setLineDash([]); break;
      } c.restore(); c.globalAlpha = 1;
    }
    /** A hand-drawn circle. */
    blob(c, x, y, r, wob, fill, line, lw) { const n = 10, f = this.f8 || 0, P = i => { const a = (i % n) / n * TAU, q = r + (noise(i % n + f * .37 + r) - .5) * wob * 2; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }; c.beginPath(); for (let i = 0; i <= n; i++) { const p = P(i), q = P(i + 1), mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; if (i) c.quadraticCurveTo(p[0], p[1], mx, my); else c.moveTo(mx, my); } c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = lw; c.stroke(); } }
    cloud(c, x, y, w, fill, line) { c.fillStyle = fill; c.strokeStyle = line; c.lineWidth = 2; c.beginPath(); c.moveTo(x - w * .5, y); c.bezierCurveTo(x - w * .62, y - w * .22, x - w * .3, y - w * .3, x - w * .24, y - w * .2); c.bezierCurveTo(x - w * .14, y - w * .46, x + w * .18, y - w * .42, x + w * .18, y - w * .2); c.bezierCurveTo(x + w * .4, y - w * .34, x + w * .62, y - w * .1, x + w * .48, y); c.closePath(); c.globalAlpha = .92; c.fill(); c.stroke(); c.globalAlpha = 1; }

    // ---------- buildings ----------
    statue(c, S) {
      const st = S.statue, i = S.i, x = this.sx(st.x), y = this.sy(st.z), s = this.z * 1.12, top = this.toppled[i], hurt = 1 - clamp(st.hp / st.max, 0, 1), k = out(Math.min(1, (top || 0)) ** 2.2), shake = st.hit ? (Math.random() - .5) * 5 * st.hit : 0;
      c.save(); c.translate(x + shake, y); c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(0, 4 * s, 62 * s, 13 * s, 0, 0, TAU); c.fill(); c.scale(s * S.dir, s); c.lineWidth = 3; c.strokeStyle = OUT;
      c.fillStyle = '#8d95a3'; this.poly(c, [[-46, 4], [-40, -16], [40, -16], [46, 4]]); c.fillStyle = '#a7afbd'; this.poly(c, [[-36, -16], [-32, -34], [32, -34], [36, -16]]); c.fillStyle = TEAM[i]; this.poly(c, [[-18, -30], [18, -30], [16, -20], [-16, -20]]);
      c.save(); if (top) { c.translate(-26, -34); c.rotate(-k * 1.62); c.translate(26, 34); if (top > 1) c.translate(0, Math.max(0, 6 - (top - 1) * 20)); }
      const stone = st.shield > 0 ? '#cfe6ff' : '#bcc3cf', dark = '#98a1b0'; c.lineJoin = 'round';
      const limb = (pts, w) => { c.lineWidth = w + 6; c.strokeStyle = OUT; c.beginPath(); pts.forEach((p, j) => c[j ? 'lineTo' : 'moveTo'](p[0], p[1])); c.stroke(); c.lineWidth = w; c.strokeStyle = stone; c.stroke(); };
      limb([[-16, -36], [-12, -62], [0, -86]], 10); limb([[18, -36], [15, -62], [0, -86]], 10); limb([[0, -84], [2, -122]], 15); limb([[2, -118], [-18, -102], [-10, -86]], 8); limb([[2, -118], [24, -124], [52, -138]], 8);
      c.fillStyle = stone; c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.arc(4, -143, 16, 0, TAU); c.fill(); c.stroke(); c.fillStyle = dark; c.beginPath(); c.arc(-1, -139, 11, 1, 3.4); c.fill();
      c.fillStyle = OUT; c.fillRect(8, -148, 3, 6); c.fillRect(15, -148, 3, 6); c.lineWidth = 2; c.beginPath(); c.moveTo(8, -134); c.lineTo(17, hurt > .5 ? -132 : -136); c.stroke();
      const cr = S.up.crown || 0; if (cr) { c.fillStyle = '#ffc933'; c.lineWidth = 2.5; this.poly(c, [[-10, -156], [-12, -170 - cr * 2], [-4, -163], [4, -174 - cr * 3], [11, -163], [19, -170 - cr * 2], [17, -156]]); }
      if (hurt > .15) { c.strokeStyle = '#4a5160'; c.lineWidth = 2.4; c.beginPath(); const L = [[0, -118, 6, -104, -2, -96], [-14, -58, -8, -48, -14, -42], [2, -152, 8, -144, 3, -134], [16, -60, 10, -50, 18, -44], [30, -128, 36, -134, 34, -122]]; for (let j = 0; j < Math.ceil(hurt * 5.2) && j < 5; j++) { const q = L[j]; c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); c.lineTo(q[4], q[5]); } c.stroke(); }
      c.restore(); c.restore();
      if (!top && !S.plain) { const W = 88 * this.z, bx = x - W / 2, by = this.sy(st.z, 200); this.bar(c, bx, by, W, 9, st.hp / st.max, TEAM[i]); }
    }
    poly(c, p) { c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.closePath(); c.fill(); c.stroke(); }
    bar(c, x, y, w, h, k, col) { c.fillStyle = OUT; c.beginPath(); c.roundRect(x - 2, y - 2, w + 4, h + 4, 4); c.fill(); c.fillStyle = '#fff'; c.fillRect(x, y, w, h); c.fillStyle = col; c.fillRect(x, y, w * clamp(k, 0, 1), h); }
    /** A pencil case to sleep in and a tower made of rulers. */
    barracks(c, S) {
      const x = this.sx(S.statue.x - S.dir * 142), y = this.sy(.34), s = this.z; if (x < -160 * s || x > this.w + 160 * s) return; c.save(); c.translate(x, y); c.scale(s * S.dir, s); c.strokeStyle = OUT; c.lineWidth = 3;
      c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(-6, 6, 78, 12, 0, 0, TAU); c.fill(); c.fillStyle = TEAM2[S.i]; c.beginPath(); c.moveTo(-84, 4); c.quadraticCurveTo(-92, -66, -40, -72); c.lineTo(34, -72); c.quadraticCurveTo(66, -66, 62, 4); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#0d0d16'; c.beginPath(); c.moveTo(16, 4); c.quadraticCurveTo(18, -46, 40, -48); c.quadraticCurveTo(60, -44, 60, 4); c.fill(); c.stroke();
      c.strokeStyle = '#ffd766'; c.lineWidth = 4; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(-74, -48); c.quadraticCurveTo(-20, -62, 28, -58); c.stroke(); c.setLineDash([]); c.fillStyle = '#fff'; c.font = `22px ${FONT}`; c.save(); if (S.dir < 0) c.scale(-1, 1); c.fillText(S.i ? 'RED' : 'BLUE', S.dir < 0 ? 28 : -62, -20); c.restore();
      if (S.inside || S.tower) { c.strokeStyle = OUT; for (const q of [52, 96]) { c.fillStyle = '#f5cf6a'; c.lineWidth = 2.5; c.fillRect(q, -140, 11, 146); c.strokeRect(q, -140, 11, 146); c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i < 14; i++) { c.moveTo(q, -132 + i * 10); c.lineTo(q + (i % 2 ? 4 : 7), -132 + i * 10); } c.stroke(); } c.lineWidth = 3; c.fillStyle = '#d99a4a'; c.fillRect(42, -148, 76, 10); c.strokeRect(42, -148, 76, 10); for (let i = 0; i < Math.min(4, S.inside); i++) { c.save(); c.translate(54 + i * 16, -148); c.scale(.62, .62); this.figure(c, { type: 'archer', side: S.i, act: S.towerCd < .5 ? { k: 'hit', t: .4, at: .5, dur: .75 } : null, moving: 0, walk: 0, hit: 0, ink: 'plain', up: 0, stun: 0, id: i, tier: S.tier }, this.time + i); c.restore(); } c.fillStyle = '#d99a4a'; c.fillRect(42, -160, 76, 5); c.strokeRect(42, -160, 76, 5); }
      c.restore();
    }
    gold(c, n) { const x = this.sx(n.x); if (x < -50 || x > this.w + 50) return; n.hit = Math.max(0, (n.hit || 0) - .08); const s = this.z * .95, q = n.hit ? (Math.random() - .5) * 3 : 0; c.save(); c.translate(x + q, this.sy(n.z)); c.scale(s, s); c.strokeStyle = OUT; c.lineWidth = 2.4; c.fillStyle = '#7d8390'; this.poly(c, [[-24, 3], [-20, -8], [-4, -12], [14, -10], [25, 3]]); for (const [px, w, h, r, f] of [[-12, 9, 22, -.25, '#ffcf3a'], [10, 9, 24, .28, '#ffb91f'], [-1, 11, 34, .02, '#ffdf5e']]) { c.save(); c.translate(px, -7); c.rotate(r); c.fillStyle = f; this.poly(c, [[-w / 2, 0], [-w / 2, -h + 7], [0, -h], [w / 2, -h + 7], [w / 2, 0]]); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-w / 2 + 2, -h + 9, 2.4, h - 14); c.restore(); } const g = (this.time * .7 + n.id * .37) % 1; if (g < .25) { c.fillStyle = '#fff'; c.globalAlpha = Math.sin(g * 4 * PI); c.translate(-8 + n.id % 3 * 9, -30); c.rotate(g * 3); this.star(c, 5, 6, 2); } c.restore(); c.globalAlpha = 1; }
    star(c, n, R, r) { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / n * PI - PI / 2, q = i & 1 ? r : R; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); }
    wall(c, w) {
      if (w.hp <= 0) return; const cols = ['#ffd23d', '#ef5a4a', '#4f8cff', '#59c26a', '#ff9a3a', '#b277e8'], k = w.hp / w.max, n = 9;
      for (let i = 0; i < n; i++) { const z = i / (n - 1), x = this.sx(w.x) + (w.hit ? (Math.random() - .5) * 5 : 0), y = this.sy(z), broke = noise(i + 3) > k, h = broke ? 26 + 14 * noise(i) : 70 + 10 * noise(i + 9); c.save(); c.translate(x, y); c.scale(this.z, this.z); c.rotate((noise(i) - .5) * .12); c.strokeStyle = OUT; c.lineWidth = 2.4; c.fillStyle = cols[i % 6]; c.beginPath(); c.rect(-9, -h, 18, h + 2); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(-6, -h + 1, 4, h); if (!broke) { c.fillStyle = '#f7d9a8'; this.poly(c, [[-9, -h], [0, -h - 18], [9, -h]]); c.fillStyle = cols[i % 6]; this.poly(c, [[-3.4, -h - 11], [0, -h - 18], [3.4, -h - 11]]); } else { c.fillStyle = '#f7d9a8'; this.poly(c, [[-9, -h], [-5, -h - 7], [0, -h - 1], [5, -h - 8], [9, -h]]); } c.restore(); }
      if (k < 1) this.bar(c, this.sx(w.x) - 26 * this.z, this.sy(0, 104), 52 * this.z, 6, k, '#59c26a');
    }

    // ---------- people ----------
    unit(c, u) {
      const s = this.z * (.92 + .12 * u.z) * (u.big || 1), x = this.sx(u.x), y = this.sy(u.z), me = u.id === this.b.ctl.id, t = this.time + u.id * 1.7;
      c.fillStyle = 'rgba(10,10,30,.2)'; c.beginPath(); c.ellipse(x, y + 1, 15 * s * (1 - Math.min(.5, u.h / 150)), 4.4 * s, 0, 0, TAU); c.fill();
      if (me) { c.save(); c.translate(x, y + 1); c.scale(1, .36); c.rotate(this.time * .8); c.strokeStyle = '#ffd23d'; c.lineWidth = 3; c.setLineDash([9 * this.z, 7 * this.z]); c.beginPath(); c.arc(0, 0, 25 * s, 0, TAU); c.stroke(); c.restore(); c.setLineDash([]); }
      c.save(); c.translate(x, y - u.h * this.z); c.scale(s * u.dir, s); if (u.side === 0 && u.type === 'smudge') c.globalAlpha = .85;
      const aim = me && this.o.aim ? this.o.aim.ang : null; this.figure(c, u, t, aim, me); c.restore();
      const top = y - (u.h + 84 * (u.big || 1)) * this.z;
      if (u.hp < u.max && u.hp > 0 && !u.U?.boss) { const W = 26 * Math.sqrt(u.big) * this.z; c.fillStyle = OUT; c.fillRect(x - W / 2 - 1.5, top - 1.5, W + 3, 6); c.fillStyle = u.side ? '#ff6a5a' : '#58d368'; c.fillRect(x - W / 2, top, W * clamp(u.hp / u.max, 0, 1), 3); }
      if (me) { c.save(); c.translate(x, top - 14 + Math.sin(this.time * 5) * 2.5); c.fillStyle = OUT; this.star(c, 5, 12, 5.6); c.fillStyle = '#ffd23d'; this.star(c, 5, 8.6, 4); c.restore(); }
      if (u.stun > .1) for (let i = 0; i < 3; i++) { const a = this.time * 6 + i * 2.1; c.save(); c.translate(x + Math.cos(a) * 13 * s, top + 8 + Math.sin(a) * 4 * s); c.fillStyle = '#ffe27a'; this.star(c, 5, 5, 2.2); c.restore(); }
      if (u.rage > 0) { c.fillStyle = '#ff5a3c'; for (let i = 0; i < 2; i++) { const p = (this.time * 2 + i * .5 + u.id) % 1; c.globalAlpha = 1 - p; c.beginPath(); c.arc(x + (i ? 9 : -9) * s, y - (30 + 40 * p) * s, 2.4 * s, 0, TAU); c.fill(); } c.globalAlpha = 1; }
      if (u.slow > 0 || u.poison > 0 || u.burn > 0) { const col = u.burn > 0 ? '#ff9a3a' : u.poison > 0 ? '#8ad64a' : '#8fe8ff'; c.fillStyle = col; for (let i = 0; i < 2; i++) { const p = (this.time * 1.6 + i * .5) % 1; c.globalAlpha = .9 - p * .8; c.beginPath(); c.arc(x + Math.sin(i * 3 + u.id) * 10 * s, y - (14 + 46 * p) * s, 2.8 * s, 0, TAU); c.fill(); } c.globalAlpha = 1; }
    }

    /** Draws one stick at the origin, feet on y=0, facing right. Shared by battle, menus and portraits. */
    figure(c, u, t, aim = null, me = false) {
      const T = u.type; if (T === 'blot') return this.blotFig(c, u, t); if (T === 'eraser') return this.eraserFig(c, u, t);
      const a = u.act, wind = a ? clamp(a.t / a.at, 0, 1) : 0, rec = a && a.t > a.at ? clamp((a.t - a.at) / Math.max(.01, a.dur - a.at), 0, 1) : 0, hitK = a ? (a.t < a.at ? 0 : 1 - rec) : 0;
      const mv = u.moving > .3, dead = u.dead, und = UNITS[T].undead, lump = T === 'lump', run = mv && UNITS[T].speed > 85, f = (this.f8 || 0) + (u.id || 0) * 3, J = i => (noise(f * 1.3 + i) - .5) * 1.5;
      const ink = u.hit > .55 && (!lump || this.f8 % 3 === 0) ? '#ffffff' : und ? '#5b6072' : INK[u.side], lw = lump ? 6.2 : 5.4; let lean = mv ? (run ? .3 : .12) : .03, bob = mv ? Math.abs(Math.sin(u.walk / 13)) * 2.4 : Math.sin(t * 2.4) * .8;
      if (T === 'digger' && u.bag > u.cap * .6) lean = .34; if (T === 'smudge' || T === 'spitter' || T === 'husk') lean = .26 + .06 * Math.sin(t * 2); if (T === 'runner') lean = .85;
      if (a) { if (a.k === 'dig') lean = lerp(-.12, .42, a.t < a.at ? ease(wind) * .1 : 1 - rec * .6); else if (a.k === 'leap') lean = .35; else if (['hit', 'throw'].includes(a.k) && T !== 'archer' && T !== 'hexer') lean = a.t < a.at ? lerp(lean, -.18, ease(wind)) : lerp(.34, .06, rec); else if (a.k === 'stomp') lean = lerp(-.2, .1, wind); }
      if (u.stun > 0) lean = -.16 + Math.sin(t * 9) * .06; if (u.cheer) { bob = Math.abs(Math.sin(t * 7)) * 9; lean = 0; } if (u.h > 0 && !a) lean = .2;
      const hip = [0, -30 - bob], ch = [Math.sin(lean) * 23, hip[1] - Math.cos(lean) * 23], hd = [ch[0] + Math.sin(lean * .7) * 13 + 1.5, ch[1] - 13.5]; if (T === 'runner') hd[0] += 5;
      // legs
      const legs = []; for (const i of [0, 1]) { let fx = i ? 7 : -7, fy = 0; if (a && a.k === 'leap') { fx = i ? 14 : -12; fy = i ? -10 : -4; } else if (a && a.k === 'stomp' && i) { fy = -18 * Math.sin(Math.min(1, wind) * PI * .9); fx = 9; } else if (mv) { const st = run ? 15 : 10.5, p = ((u.walk / (st * 4) + i * .5) % 1 + 1) % 1; if (p < .5) fx = lerp(st, -st, p * 2); else { fx = lerp(-st, st, (p - .5) * 2); fy = -Math.sin((p - .5) * TAU) * (run ? 10 : 6); } } else if (a) fx *= 1.35; if (u.cheer) fy = -bob; legs.push([hip, this.ik(hip[0], hip[1], fx, fy, 16, 16, 1), [fx, fy]]); }
      // arms: hand targets relative to the chest
      const sh = [ch[0], ch[1] + 3], sw = mv ? Math.sin(u.walk / 13 * 1.05) * 8 : 0; let H = [11 + sw * .5, 17], B = [-8 - sw * .5, 17], wa = -.8, wb = 0; // H weapon hand, B other hand, wa weapon angle
      const k = a ? ease(wind) : 0, st = a && a.t >= a.at;
      const armed = T === 'shield' || T === 'knight' || T === 'husk';
      if (u.cheer) { H = [10, -20]; B = armed ? [14, 8] : [-10, -20]; wa = -PI / 2; }
      else switch (T) {
        case 'digger': if (a && a.k === 'dig') { wa = st ? lerp(.75, -.6, rec) : lerp(-.6, -2.5, k); H = [st ? 15 : lerp(12, 3, k), st ? 10 : lerp(8, -14, k)]; B = [H[0] - 5, H[1] + 7]; } else if (a) { wa = st ? .4 : -2.2; H = [st ? 18 : 2, st ? 4 : -12]; } else if (u.bag > 5) { H = [-3, 1]; B = [-6, 8]; wa = 0; } else { wa = -2.45; H = [6, 7]; } break;
        case 'slicer': case 'scribble': if (a && a.k === 'leap') { const q = clamp(a.t / a.dur, 0, 1); wa = q > .8 ? lerp(-2, .5, (q - .8) * 5) : -2.3; H = q > .8 ? [18, 2] : [-2, -19]; } else if (a) { wa = st ? lerp(.7, -.2, rec) : lerp(-.8, -2.6, k); H = st ? [lerp(20, 13, rec), lerp(8, 8, rec)] : [lerp(12, -7, k), lerp(9, -15, k)]; } else if (run) { H = [-13, 9]; wa = 2.75; B = [12, 8]; } else { H = [13, 11]; wa = -.95; } break;
        case 'archer': { const dr = aim !== null ? 1 : a ? (st ? 0 : k) : 0, an = aim !== null ? -aim : a ? (a.o ? -a.o.ang : -.16) : .75; wa = an; H = [Math.cos(an) * 21, Math.sin(an) * 21 + 1]; B = a || aim !== null ? [lerp(H[0], -7, dr), lerp(H[1], -1, dr)] : [-7, 15]; u._dr = dr; break; }
        case 'shield': case 'knight': case 'husk': { B = [mv ? 15 : 14, me && this.b.ctl.block ? 2 : 9]; if (a && a.k === 'throw') { H = st ? [20, -4] : [lerp(-6, -17, k), lerp(4, -12, k)]; wa = -.14; } else if (a) { H = st ? [lerp(22, 4, rec), 5] : [lerp(0, -17, k), 5]; wa = -.05; } else if (mv) { H = [-8, 8]; wa = -.32; } else { H = [-11, 9]; wa = -PI / 2 + .04; } break; }
        case 'patch': if (a) { H = [lerp(12, 22, st ? 1 - rec * .5 : k), lerp(12, -6, st ? 1 - rec * .5 : k)]; B = a.k === 'bigheal' ? [-14, -10 * k] : B; } break;
        case 'hexer': if (a) { H = st ? [20, 0] : [lerp(13, 6, k), lerp(8, -12, k)]; wa = st ? lerp(-.75, -1.5, rec) : lerp(-1.55, -2, k); B = [lerp(-8, 14, k), lerp(16, -4, k)]; } else { H = [14, 9]; wa = -1.52; } break;
        case 'lump': if (a && a.k === 'stomp') { H = [12, -8]; wa = -2.2; } else if (a) { wa = st ? lerp(.62, -.4, rec) : lerp(-2, -2.75, k); H = st ? [20, 9] : [lerp(10, -4, k), lerp(8, -13, k)]; } else { H = [10, 9]; wa = -2.05; } break;
        default: { const q = Math.sin(t * 3) * 3; H = [19, 3 + q]; B = [17, 7 - q]; if (T === 'runner') { H = [-12, 4 + sw]; B = [-14, 8 - sw]; } if (a) { const y = st ? 8 : lerp(2, -14, k); H = [st ? 21 : 12, y]; B = [st ? 19 : 9, y + 3]; } }
      }
      if (u.stun > 0) { H = armed ? [-9, 14] : [12, 18]; B = armed ? [13, 13] : [-10, 18]; }
      const h = [sh[0] + H[0] + J(1), sh[1] + H[1] + J(2)], bk = [sh[0] + B[0] + J(3), sh[1] + B[1] + J(4)], aH = [sh, this.ik(sh[0], sh[1], h[0], h[1], 12.5, 12.5, T === 'archer' ? -1 : 1), h], aB = [sh, this.ik(sh[0], sh[1], bk[0], bk[1], 12.5, 12.5, 1), bk];
      // things on the back
      if (T === 'digger' && u.bag > 5) { const q = .55 + .55 * Math.min(1, u.bag / u.cap); c.save(); c.translate(ch[0] - 15 * q, ch[1] + 13); c.scale(q, q); c.fillStyle = '#c8924a'; c.strokeStyle = OUT; c.lineWidth = 2.4; c.beginPath(); c.moveTo(8, -19); c.bezierCurveTo(-30, -20, -30, 20, -4, 19); c.bezierCurveTo(16, 18, 16, -6, 8, -19); c.fill(); c.stroke(); c.fillStyle = '#ffd23d'; c.beginPath(); c.arc(6, -18, 5, 0, TAU); c.fill(); c.stroke(); c.restore(); }
      if (T === 'archer') { c.save(); c.translate(ch[0] - 7, ch[1] + 9); c.rotate(-.5 + lean); c.strokeStyle = OUT; c.lineWidth = 1.6; c.beginPath(); for (const q of [-3, 0, 3]) { c.moveTo(q, -10); c.lineTo(q + 1, -19); } c.stroke(); c.fillStyle = TEAM[u.side]; c.lineWidth = 2; c.beginPath(); c.roundRect(-5, -12, 10, 23, 3); c.fill(); c.stroke(); c.restore(); }
      if (!und && T !== 'scribble') this.scarf(c, u, ch, t, mv);
      const over = u.ink && u.ink !== 'plain' ? INKS[u.ink].color : null;
      if (T === 'shield' || T === 'husk' || T === 'knight') this.spear(c, h, wa, u);
      // the ink itself: one path, stroked twice so it reads on any background
      const path = new Path2D(); for (const L of [...legs, aB, aH]) { path.moveTo(L[0][0], L[0][1]); path.lineTo(L[1][0] + J(5) * .6, L[1][1] + J(6) * .6); path.lineTo(L[2][0], L[2][1]); if (L[0] === hip) path.lineTo(L[2][0] + 5, L[2][1]); } path.moveTo(hip[0], hip[1]); path.quadraticCurveTo(hip[0] - 1 + J(7), (hip[1] + ch[1]) / 2, ch[0], ch[1]); path.lineTo(hd[0], hd[1]);
      const hr = lump ? 8.4 : 9.3; c.lineWidth = lw + (over ? 5 : 3); c.strokeStyle = over || 'rgba(255,255,255,.8)'; if (over && u.ink === 'ghost') c.globalAlpha *= .8; c.stroke(path); c.beginPath(); c.arc(hd[0], hd[1], hr + (over ? 2.6 : 1.6), 0, TAU); c.fillStyle = c.strokeStyle; c.fill();
      if (lump) { c.beginPath(); c.ellipse((hip[0] + ch[0]) / 2 + 3, (hip[1] + ch[1]) / 2 + 3, 13.5, 15.5, lean, 0, TAU); c.fill(); }
      c.lineWidth = lw; c.strokeStyle = ink; c.stroke(path); c.fillStyle = ink; if (lump) { c.beginPath(); c.ellipse((hip[0] + ch[0]) / 2 + 3, (hip[1] + ch[1]) / 2 + 3, 12, 14, lean, 0, TAU); c.fill(); }
      if (T === 'scribble') { c.lineWidth = 2.6; c.beginPath(); for (let i = 0; i < 26; i++) { const q = i * .75, r = 2 + i * .32 + J(i) * 1.2; c[i ? 'lineTo' : 'moveTo'](hd[0] + Math.cos(q) * r, hd[1] + Math.sin(q) * r); } c.stroke(); } else { c.beginPath(); c.arc(hd[0], hd[1], hr, 0, TAU); c.fill(); }
      if (und) { c.save(); c.globalAlpha *= .3; c.strokeStyle = ink; c.lineWidth = 6; c.beginPath(); for (let i = 0; i < 3; i++) { c.moveTo(ch[0] - 6 - i * 3, ch[1] + i * 14 - 6); c.lineTo(ch[0] - 22 - i * 4 - J(i) * 5, ch[1] + i * 14 - 3); } c.stroke(); c.restore(); }
      this.face(c, u, hd, t, dead, a, und); this.hat(c, u, hd, hr, lean, t);
      this.gear(c, u, { h, bk, wa, ch, hip, a, st, rec, hitK, wind, t, me });
    }
    ik(ax, ay, bx, by, l1, l2, bend) { let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || .01; const m = l1 + l2 - .3; if (d > m) { dx *= m / d; dy *= m / d; d = m; } const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), b = Math.atan2(dy, dx) - a * bend; return [ax + Math.cos(b) * l1, ay + Math.sin(b) * l1]; }
    scarf(c, u, ch, t, mv) { const col = u.type === 'knight' ? '#c92b3b' : TEAM[u.side], w = Math.sin(t * (mv ? 13 : 4)) * (mv ? 4 : 2); c.fillStyle = col; c.strokeStyle = OUT; c.lineWidth = 1.6; c.beginPath(); c.moveTo(ch[0] + 3, ch[1] - 7); c.quadraticCurveTo(ch[0] - 12, ch[1] - 9 + w * .4, ch[0] - (mv ? 27 : 16), ch[1] - (mv ? 6 : -4) + w); c.lineTo(ch[0] - (mv ? 24 : 12), ch[1] + (mv ? 1 : 6) + w); c.quadraticCurveTo(ch[0] - 10, ch[1] - 1, ch[0] + 4, ch[1] - 1); c.closePath(); c.fill(); c.stroke(); }
    face(c, u, hd, t, dead, a, und) {
      const x = hd[0], y = hd[1]; if (u.type === 'husk' || u.type === 'knight' || (u.type === 'shield' && u.up > 0)) return; c.strokeStyle = c.fillStyle = u.hit > .55 ? '#222' : '#fff';
      if (dead || u.stun > 0) { c.lineWidth = 1.7; c.beginPath(); for (const q of [1.5, 6.4]) { c.moveTo(x + q - 1.7, y - 3); c.lineTo(x + q + 1.7, y + .6); c.moveTo(x + q + 1.7, y - 3); c.lineTo(x + q - 1.7, y + .6); } c.stroke(); return; }
      const blink = (t * .37 + (u.id || 0) * .31) % 1 < .03; for (const q of [2, 6.4]) { c.beginPath(); c.ellipse(x + q, y - 1.2, 1.55, blink ? .4 : und ? 2.6 : 2.2, 0, 0, TAU); c.fill(); }
      if (a && a.k !== 'dig' && a.k !== 'heal' || u.rage > 0) { c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - .5, y - 5.6); c.lineTo(x + 3.4, y - 3.8); c.moveTo(x + 8.6, y - 5.4); c.lineTo(x + 5.2, y - 3.8); c.stroke(); }
      if (u.type === 'spitter') { c.fillStyle = '#8ad64a'; c.beginPath(); c.ellipse(x + 6, y + 4.4, 3.4, 2.2, 0, 0, TAU); c.fill(); } else if (und) { c.fillStyle = '#23252e'; c.beginPath(); c.ellipse(x + 4, y + 4.4, 2.4, 1.6, 0, 0, TAU); c.fill(); }
      else if (u.cheer) { c.lineWidth = 1.5; c.beginPath(); c.arc(x + 4.2, y + 1.6, 2.8, .1, PI - .1); c.stroke(); }
    }
    hat(c, u, hd, r, lean, t) {
      const T = u.type, tr = Math.max(u.up || 0, 0); c.save(); c.translate(hd[0], hd[1]); c.rotate(lean * .4); c.strokeStyle = OUT; c.lineWidth = 2;
      if (T === 'digger') { c.fillStyle = '#ffcf3a'; c.beginPath(); c.arc(0, -2, r + 1.4, PI, 0); c.closePath(); c.fill(); c.stroke(); c.fillRect(-r - 1, -4, r * 2 + 7, 3.4); c.strokeRect(-r - 1, -4, r * 2 + 7, 3.4); c.fillStyle = '#fff'; c.beginPath(); c.arc(7, -7, 2.6, 0, TAU); c.fill(); c.stroke(); }
      if (T === 'slicer') { if (tr > 0) { c.fillStyle = tr > 2 ? '#ffd23d' : tr > 1 ? '#c5ccd8' : '#b07a45'; c.beginPath(); c.arc(0, -2, r + 1.6, PI * .98, .05); c.closePath(); c.fill(); c.stroke(); if (tr > 1) { c.fillStyle = TEAM[u.side]; c.beginPath(); c.ellipse(-3, -r - 5, 7, 3.4, -.4, 0, TAU); c.fill(); c.stroke(); } } else { c.fillStyle = TEAM[u.side]; c.fillRect(-r - .4, -6, r * 2 + .8, 4.6); c.strokeRect(-r - .4, -6, r * 2 + .8, 4.6); c.beginPath(); c.moveTo(-r, -4); c.lineTo(-r - 9, -7 + Math.sin(t * 8) * 2); c.lineTo(-r - 7, -1); c.closePath(); c.fill(); c.stroke(); } }
      if (T === 'archer') { c.fillStyle = '#4c8a4e'; c.beginPath(); c.moveTo(-r - 5, -3); c.quadraticCurveTo(-6, -r - 10, 5, -r - 3); c.quadraticCurveTo(9, -6, r + 7, -4); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = '#ef3b2d'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-4, -r - 1); c.quadraticCurveTo(-12, -r - 9, -17, -r - 6); c.stroke(); }
      if (T === 'shield' || T === 'husk' || T === 'knight') { const m = T === 'knight' ? '#ffd23d' : T === 'husk' ? '#7f8696' : tr > 2 ? '#ffd23d' : tr > 1 ? '#d5dbe6' : tr > 0 ? '#c08a4c' : '#aeb6c4'; c.fillStyle = m; c.beginPath(); c.arc(0, -1, r + 2, PI * .86, .12); c.lineTo(r + 2, 3); c.lineTo(r - 1, 9); c.lineTo(r - 4, 3); c.lineTo(1, 3); c.lineTo(-2, 9); c.lineTo(-r - 1, 7); c.closePath(); c.fill(); c.stroke(); c.fillStyle = OUT; c.fillRect(2, -2.2, 8, 2.8); c.fillStyle = T === 'husk' ? '#5a5f6e' : T === 'knight' ? '#c92b3b' : TEAM[u.side]; c.beginPath(); c.moveTo(6, -r - 3); c.quadraticCurveTo(-6, -r - 14, -r - 9, -2 + Math.sin(t * 5)); c.lineTo(-r - 3, 0); c.quadraticCurveTo(-8, -r - 2, 5, -r - .6); c.closePath(); c.fill(); c.stroke(); }
      if (T === 'patch') { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-r - 1, -4); c.lineTo(-r + 1, -r - 6); c.lineTo(r - 1, -r - 6); c.lineTo(r + 1, -4); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#ef3b2d'; c.fillRect(-1.4, -r - 4.6, 2.8, 8); c.fillRect(-4, -r - 2, 8, 2.8); }
      if (T === 'hexer') { c.fillStyle = u.side ? '#8a2f6a' : '#5b3fd0'; c.beginPath(); c.moveTo(-r - 8, -3); c.quadraticCurveTo(0, -8, r + 8, -3); c.lineTo(r - 1, -8); c.quadraticCurveTo(0, -20, -9 + Math.sin(t * 2) * 2, -34); c.quadraticCurveTo(-9, -18, -r + 1, -8); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#ffd23d'; c.save(); c.translate(-1, -15); this.star(c, 5, 4, 1.8); c.restore(); c.fillStyle = '#eef0f5'; c.beginPath(); c.moveTo(0, 4); c.quadraticCurveTo(8, 8, 11, 3); c.quadraticCurveTo(11, 18, 4, 23 + Math.sin(t * 3)); c.quadraticCurveTo(-1, 14, 0, 4); c.fill(); c.stroke(); }
      if (T === 'lump') { c.strokeStyle = INK[u.side]; c.lineWidth = 2; c.beginPath(); for (const q of [-3, 0, 3]) { c.moveTo(q, -r + 1); c.lineTo(q * 1.8, -r - 6); } c.stroke(); }
      if (T === 'smudge' || T === 'runner' || T === 'spitter') { c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(-6, -6, 4, 0, TAU); c.fill(); }
      c.restore();
    }
    spear(c, h, a, u) { if (u.noSpear > 0) return; const L = u.type === 'husk' ? 22 : 44; c.save(); c.translate(h[0], h[1]); c.rotate(a); c.lineWidth = 5; c.strokeStyle = OUT; c.beginPath(); c.moveTo(-26, 0); c.lineTo(L, 0); c.stroke(); c.lineWidth = 2.6; c.strokeStyle = u.type === 'knight' ? '#ffd23d' : '#c98f4e'; c.stroke(); if (u.type !== 'husk') { c.fillStyle = u.type === 'knight' ? '#fff3b0' : '#e3e8f0'; c.strokeStyle = OUT; c.lineWidth = 2; this.poly(c, [[L - 2, -5], [L + 15, 0], [L - 2, 5], [L + 2, 0]]); } c.restore(); }
    gear(c, u, p) {
      const { h, bk, wa, a, st, rec, wind, t, me } = p, T = u.type; c.save(); c.strokeStyle = OUT; c.lineWidth = 2;
      if (T === 'digger' && !(u.bag > 5 && !a)) { c.translate(h[0], h[1]); c.rotate(wa); c.lineWidth = 5; c.beginPath(); c.moveTo(-9, 0); c.lineTo(27, 0); c.stroke(); c.lineWidth = 2.6; c.strokeStyle = '#c98f4e'; c.stroke(); c.strokeStyle = OUT; c.lineWidth = 2; c.fillStyle = '#c9d0dc'; c.beginPath(); c.moveTo(24, -17); c.quadraticCurveTo(35, 0, 22, 17); c.quadraticCurveTo(28, 0, 21, -14); c.closePath(); c.fill(); c.stroke(); }
      if (T === 'slicer' || T === 'scribble') { const L = T === 'scribble' ? 20 : 34, tr = u.tier + (u.up || 0); if (a && st && rec < .55 && a.k !== 'leap' || a && a.k === 'leap' && a.t / a.dur > .8) { c.save(); c.globalAlpha = .75 * (1 - rec); c.strokeStyle = me ? '#ffe27a' : '#fff'; c.lineWidth = 7 * (1 - rec); c.beginPath(); c.arc(p.ch[0] + 4, p.ch[1] + 4, 40, -1.5, .55); c.stroke(); c.restore(); } c.translate(h[0], h[1]); c.rotate(wa); c.fillStyle = tr > 3 ? '#ffe27a' : '#eef2f8'; c.beginPath(); c.moveTo(4, -3); c.quadraticCurveTo(L * .6, -8, L, -7); c.quadraticCurveTo(L * .8, 3, 4, 3.4); c.closePath(); c.fill(); c.stroke(); c.fillStyle = TEAM[u.side]; c.fillRect(1, -6.5, 4, 13); c.strokeRect(1, -6.5, 4, 13); c.lineWidth = 4; c.beginPath(); c.moveTo(1, 0); c.lineTo(-6, 0); c.stroke(); }
      if (T === 'archer') { const dr = u._dr || 0; c.save(); c.translate(h[0], h[1]); c.rotate(wa); c.lineWidth = 5.4; c.beginPath(); c.arc(-15, 0, 24, -1.02, 1.02); c.stroke(); c.lineWidth = 3; c.strokeStyle = (u.side ? '#d9764a' : '#d99a4a'); c.stroke(); c.restore(); const e1 = [h[0] + Math.cos(wa) * -2.5 - Math.sin(wa) * -20.5, h[1] + Math.sin(wa) * -2.5 + Math.cos(wa) * -20.5], e2 = [h[0] + Math.cos(wa) * -2.5 - Math.sin(wa) * 20.5, h[1] + Math.sin(wa) * -2.5 + Math.cos(wa) * 20.5]; c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(e1[0], e1[1]); if (dr > .05) c.lineTo(bk[0], bk[1]); c.lineTo(e2[0], e2[1]); c.stroke(); if (dr > .05) { c.strokeStyle = OUT; c.lineWidth = 2.6; c.beginPath(); c.moveTo(bk[0], bk[1]); c.lineTo(h[0] + Math.cos(wa) * 9, h[1] + Math.sin(wa) * 9); c.stroke(); c.save(); c.translate(h[0] + Math.cos(wa) * 9, h[1] + Math.sin(wa) * 9); c.rotate(wa); c.fillStyle = '#e3e8f0'; c.lineWidth = 1.4; this.poly(c, [[0, -3.4], [8, 0], [0, 3.4]]); c.restore(); } }
      if (T === 'shield' || T === 'knight' || T === 'husk') { const up = me && this.b.ctl.block; c.translate(bk[0] + (up ? 3 : 1), bk[1] + (up ? -3 : 0)); c.fillStyle = T === 'knight' ? '#ffd23d' : T === 'husk' ? '#8a8472' : (u.up || 0) > 2 ? '#ffd23d' : (u.up || 0) > 1 ? '#c5ccd8' : '#c08a4c'; c.lineWidth = 2.6; c.beginPath(); c.ellipse(0, 0, 9.5, 17.5, .06, 0, TAU); c.fill(); c.stroke(); c.fillStyle = T === 'husk' ? '#6b665a' : T === 'knight' ? '#c92b3b' : TEAM[u.side]; c.beginPath(); c.ellipse(0, 0, 5.6, 11.5, .06, 0, TAU); c.fill(); c.lineWidth = 1.6; c.stroke(); c.fillStyle = '#fff'; if (T !== 'husk') { c.save(); c.scale(.62, 1); this.star(c, 5, 7, 3); c.restore(); } }
      if (T === 'patch') { c.save(); c.translate(p.hip[0] - 6, p.hip[1] - 5); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-10, -6, 16, 13, 3); c.fill(); c.stroke(); c.fillStyle = '#ef3b2d'; c.fillRect(-3.4, -4, 2.8, 9); c.fillRect(-6.5, -1, 9, 2.8); c.restore(); if (a) { const q = st ? 1 - rec : wind; c.translate(h[0] + 5, h[1] - 3); c.globalAlpha *= q; c.fillStyle = '#57e06a'; const r = 5 + 4 * q; c.fillRect(-r, -r / 3, r * 2, r * .66); c.fillRect(-r / 3, -r, r * .66, r * 2); } else { c.translate(h[0], h[1]); c.rotate(-.6); c.fillStyle = '#f0c79a'; c.beginPath(); c.roundRect(-8, -3.2, 18, 6.4, 3); c.fill(); c.stroke(); } }
      if (T === 'hexer') { c.translate(h[0], h[1]); c.rotate(wa); c.lineWidth = 5.4; c.beginPath(); c.moveTo(-32, 0); c.lineTo(26, 0); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#8a5a34'; c.stroke(); const g = a ? (st ? 1 - rec : wind) : .25 + .1 * Math.sin(t * 4); c.fillStyle = '#d08bff'; c.globalAlpha = .35 * g + .1; c.beginPath(); c.arc(31, 0, 9 + 13 * g, 0, TAU); c.fill(); c.globalAlpha = 1; c.fillStyle = '#b04cf0'; c.strokeStyle = OUT; c.lineWidth = 2; c.beginPath(); c.arc(31, 0, 6.4 + 1.5 * g, 0, TAU); c.fill(); c.stroke(); }
      if (T === 'lump') { c.translate(h[0], h[1]); c.rotate(wa); c.fillStyle = '#9a6a3c'; c.lineWidth = 2; c.beginPath(); c.moveTo(-7, -2.4); c.lineTo(20, -5.5); c.quadraticCurveTo(40, -11, 41, 0); c.quadraticCurveTo(40, 11, 20, 5.5); c.lineTo(-7, 2.4); c.closePath(); c.fill(); c.stroke(); c.fillStyle = TEAM[u.side]; c.fillRect(6, -4.6, 5, 9.2); c.strokeRect(6, -4.6, 5, 9.2); c.fillStyle = '#d5dbe6'; for (const [x, y] of [[26, -8], [34, -9], [30, 8.6], [38, 7]]) { c.beginPath(); c.arc(x, y, 2.4, 0, TAU); c.fill(); c.stroke(); } if (a && a.k !== 'stomp' && st && rec < .5) { c.rotate(-wa); c.globalAlpha = .6 * (1 - rec); c.strokeStyle = '#fff'; c.lineWidth = 9 * (1 - rec); c.beginPath(); c.arc(-14, -8, 46, -1.6, .5); c.stroke(); } }
      c.restore();
    }
    blotFig(c, u, t) {
      const a = u.act, w = a ? clamp(a.t / a.at, 0, 1) : 0, sq = a && a.t > a.at ? .84 : 1 + .05 * Math.sin(t * 3) + (a ? .12 * w : 0), hit = u.hit > .55 && this.f8 % 4 === 0; c.save(); c.scale(1 / Math.sqrt(sq), sq); c.strokeStyle = OUT; c.lineWidth = 5; const p = u.moving > .3 ? Math.sin(u.walk / 9) * 6 : 0; c.beginPath(); c.moveTo(-8, -14); c.lineTo(-8 + p, 0); c.moveTo(8, -14); c.lineTo(8 - p, 0); c.stroke();
      c.fillStyle = hit ? '#fff' : '#3b3f4e'; c.lineWidth = 2.4; c.beginPath(); for (let i = 0; i <= 16; i++) { const q = i / 16 * TAU, r = 22 + 3.4 * Math.sin(q * 3 + t * 3) + 2 * noise(i % 16 + (this.f8 || 0)); c[i ? 'lineTo' : 'moveTo'](Math.cos(q) * r, -34 + Math.sin(q) * r * .98); } c.closePath(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 4; c.stroke(); c.strokeStyle = OUT; c.lineWidth = 2; c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.ellipse(-8, -46, 6, 3.6, -.5, 0, TAU); c.fill(); c.fillStyle = '#fff'; for (const q of [5, 14]) { c.beginPath(); c.ellipse(q, -40, 3.4, 4.4, 0, 0, TAU); c.fill(); } c.fillStyle = OUT; for (const q of [6.4, 15.4]) { c.beginPath(); c.arc(q, -39.4, 1.7, 0, TAU); c.fill(); } c.fillStyle = '#15161d'; c.beginPath(); c.ellipse(10, -27, 8, a ? 6.4 : 2.6, 0, 0, TAU); c.fill(); c.restore();
    }
    eraserFig(c, u, t) {
      const a = u.act, w = a ? ease(a.t / a.at) : 0, st = a && a.t > a.at, tilt = a ? (st ? .34 : lerp(0, -.3, w)) : Math.sin(t * 2) * .04, p = u.moving > .3 ? Math.sin(u.walk / 11) * 7 : 0, hit = u.hit > .55 && this.f8 % 4 === 0; c.strokeStyle = OUT; c.lineWidth = 4.4; c.beginPath(); c.moveTo(-9, -16); c.lineTo(-10 + p, 0); c.lineTo(-4 + p, 0); c.moveTo(9, -16); c.lineTo(9 - p, 0); c.lineTo(15 - p, 0); c.stroke(); c.save(); c.translate(0, -14 - (a && a.k === 'stomp' && !st ? 14 * w : 0)); c.rotate(tilt); c.lineWidth = 2.4;
      c.fillStyle = hit ? '#fff' : '#ff8fa8'; c.beginPath(); c.roundRect(-18, -58, 36, 60, 7); c.fill(); c.stroke(); c.fillStyle = hit ? '#fff' : '#3f7fe0'; c.beginPath(); c.roundRect(-19, -25, 38, 27, 4); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-14, -53, 5, 24); c.fillStyle = '#fff'; c.font = `10px ${FONT}`; c.save(); if (u.dir < 0) c.scale(-1, 1); c.fillText('SORRY', -13, -8); c.restore();
      c.fillStyle = '#fff'; for (const q of [2, 12]) { c.beginPath(); c.ellipse(q, -42, 4, 5, 0, 0, TAU); c.fill(); c.stroke(); } c.fillStyle = OUT; for (const q of [3.6, 13.6]) { c.beginPath(); c.arc(q, -41, 1.9, 0, TAU); c.fill(); } c.lineWidth = 3; c.beginPath(); c.moveTo(-3, -50); c.lineTo(5, -46.6); c.moveTo(17, -50); c.lineTo(10, -46.6); c.stroke(); c.lineWidth = 2.4; c.beginPath(); c.arc(8, -28.5, 5, PI + .3, -.3); c.stroke();
      c.lineWidth = 4.4; c.beginPath(); const hx = a ? (st ? 34 : lerp(24, 4, w)) : 22, hy = a ? (st ? -14 : lerp(-22, -66, w)) : -18 + Math.sin(t * 3) * 2; c.moveTo(18, -34); c.lineTo(hx, hy); c.moveTo(-18, -34); c.lineTo(-25, -18); c.stroke(); c.fillStyle = OUT; c.beginPath(); c.arc(hx, hy, 4, 0, TAU); c.arc(-25, -18, 4, 0, TAU); c.fill(); c.restore();
    }
    corpse(c, d) {
      const s = this.z * (.92 + .12 * d.z) * d.big, k = out(d.t / .42), melt = clamp((d.t - 1.7) / 1.3, 0, 1), x = this.sx(d.x + d.kdir * 26 * k), y = this.sy(d.z); if (x < -120 || x > this.w + 120) return; c.save(); c.translate(x, y - Math.sin(k * PI) * 16 * this.z);
      if (d.wiped) { c.globalAlpha = 1 - clamp(d.t / 1.1, 0, 1); c.translate(Math.sin(d.t * 30) * 6, 0); c.scale(s * d.dir, s); } else { c.rotate(d.kdir * k * 1.5); c.scale(s * d.dir, s * (1 - melt * .85)); c.globalAlpha = 1 - melt; }
      const u = { type: d.type, side: d.side, act: null, moving: 0, walk: 0, hit: 0, ink: d.ink, up: d.up, tier: d.tier, stun: 0, dead: true, id: d.id, dir: d.dir, bag: 0, cap: 50, noSpear: 1 }; this.figure(c, u, d.t); c.restore(); c.globalAlpha = 1;
    }

    // ---------- flying things ----------
    shots(c, b) {
      for (const p of b.shots) { const x = this.sx(p.x), y = this.sy(p.z, p.h); if (x < -40 || x > this.w + 40) continue; const a = Math.atan2(-p.vh, p.vx); c.fillStyle = 'rgba(10,10,30,.16)'; c.beginPath(); c.ellipse(x, this.sy(p.z), 8 * this.z, 2 * this.z, 0, 0, TAU); c.fill(); c.save(); c.translate(x, y); c.scale(this.z, this.z);
        if (p.k === 'spit') { c.fillStyle = '#7fd043'; c.strokeStyle = OUT; c.lineWidth = 1.8; c.beginPath(); c.arc(0, 0, 5.4, 0, TAU); c.fill(); c.stroke(); } else { c.rotate(a); this.arrowFig(c, p.k === 'spear', p.me ? '#ffd23d' : INKS[p.ink]?.color || TEAM[p.side]); if (p.me && p.k === 'arrow') { c.globalAlpha = .4; c.strokeStyle = '#ffd23d'; c.lineWidth = 3; c.beginPath(); c.moveTo(-16, 0); c.lineTo(-52, 0); c.stroke(); } } c.restore(); c.globalAlpha = 1; }
    }
    arrowFig(c, big, col) { const L = big ? 34 : 13; c.strokeStyle = OUT; c.lineWidth = big ? 5 : 3; c.beginPath(); c.moveTo(-L, 0); c.lineTo(L - 4, 0); c.stroke(); c.strokeStyle = big ? '#c98f4e' : '#8a6238'; c.lineWidth = big ? 2.6 : 1.4; c.stroke(); c.fillStyle = '#e3e8f0'; c.strokeStyle = OUT; c.lineWidth = 1.4; const q = big ? 5 : 3.4; this.poly(c, [[L - 5, -q], [L + q * 1.6, 0], [L - 5, q]]); if (!big) { c.fillStyle = col; this.poly(c, [[-L, 0], [-L - 5, -4], [-L + 3, -1]]); this.poly(c, [[-L, 0], [-L - 5, 4], [-L + 3, 1]]); } }
    stuckArrow(c, s) { const x = this.sx(s.x); if (x < -20 || x > this.w + 20) return; c.save(); c.globalAlpha = clamp((7 - s.t) / 1.5, 0, 1); c.translate(x, this.sy(s.z)); c.scale(this.z, this.z); c.rotate(s.a); c.translate(-9, 0); this.arrowFig(c, s.big, '#ddd'); c.restore(); }
    aimLine(c, o) { const u = o.u, v = 660 * o.pow; let x = u.x + u.dir * 12, h = 50, vx = u.dir * v * Math.cos(o.ang), vh = v * Math.sin(o.ang); c.fillStyle = '#ffd23d'; c.strokeStyle = OUT; c.lineWidth = 1; for (let i = 0; i < 60 && h > 0; i++) { const d = .024; x += vx * d; vh -= G * d; h += vh * d; if (i % 2) continue; const r = Math.max(1.4, 4 - i * .05) * this.z; c.beginPath(); c.arc(this.sx(x), this.sy(u.z, Math.max(0, h)), r, 0, TAU); c.fill(); c.stroke(); } }
    effects(c, dt) {
      const z = this.z;
      for (const f of this.fx) { f.t += dt; const k = f.t / f.life; if (k >= 1) continue; const x = this.sx(f.x), y = this.sy(f.z); c.save(); c.globalAlpha = 1 - k;
        if (f.k === 'blast') { c.translate(x, y); c.scale(1, .55); const r = f.r * z * out(k); c.strokeStyle = '#b04cf0'; c.lineWidth = 9 * (1 - k) * z; this.blob(c, 0, 0, r, 6, null, '#b04cf0', 9 * (1 - k) * z + 1); this.blob(c, 0, 0, r * .66, 5, null, '#ffe27a', 6 * (1 - k) * z + 1); c.globalAlpha = .28 * (1 - k); c.fillStyle = '#d08bff'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); }
        if (f.k === 'ring') { c.translate(x, y); c.scale(1, .34); c.strokeStyle = f.color; c.lineWidth = 10 * (1 - k); c.beginPath(); c.arc(0, 0, f.r * z * out(k), 0, TAU); c.stroke(); }
        if (f.k === 'bolt') { c.globalAlpha = 1; const x0 = this.sx(f.x0), y0 = this.sy(f.z0, f.h0), y1 = this.sy(f.z, f.h); for (const [w, q] of [[(f.thick || 3) + 5, f.color], [f.thick || 3, '#fff']]) { c.strokeStyle = q; c.globalAlpha = q === '#fff' ? 1 - k * .5 : .6; c.lineWidth = w * (1 - k * .6); c.beginPath(); c.moveTo(x0, y0); for (let i = 1; i < 7; i++) c.lineTo(lerp(x0, x, i / 7) + (noise(i + f.x + this.f8) - .5) * 26, lerp(y0, y1, i / 7) + (noise(i * 3 + this.f8) - .5) * 10); c.lineTo(x, y1); c.stroke(); } }
        if (f.k === 'crackline') { c.strokeStyle = OUT; c.lineWidth = 4 * z; for (const s of f.dir ? [f.dir] : [-1, 1]) { c.beginPath(); c.moveTo(x, y); const n = 9, m = Math.ceil(n * out(k * 2.5)); for (let i = 1; i <= m; i++) c.lineTo(this.sx(f.x + s * f.r * i / n), y + (i & 1 ? -7 : 6) * z); c.stroke(); } }
        if (f.k === 'wipe') { c.globalAlpha = .75 * (1 - k); c.strokeStyle = '#fff'; c.lineWidth = 46 * z; c.beginPath(); c.moveTo(x + f.dir * 20 * z, y - 90 * z); c.quadraticCurveTo(x + f.dir * 190 * z, y - 70 * z, x + f.dir * 130 * z * out(k * 2), y - 4 * z); c.stroke(); }
        c.restore(); }
      this.fx = this.fx.filter(f => f.t < f.life);
      for (const p of this.parts) { p.t += dt; p.x += p.vx * dt; p.z = p.z + p.vz * dt; p.vh -= 520 * p.g * dt; p.h += p.vh * dt; if (p.h < 0 && p.g > 0) { if (p.ink && p.r > 2.2 && Math.random() < .5) this.splat(p.x, clamp(p.z, 0, 1), p.r * 1.3, p.color); if (p.kind === 'chip' && Math.abs(p.vh) > 60) { p.h = 0; p.vh *= -.35; p.vx *= .6; } else if (p.kind !== 'dust') p.t = p.life; else p.h = 0; } if (p.t >= p.life) continue;
        const x = this.sx(p.x); if (x < -30 || x > this.w + 30) continue; const y = this.sy(p.z, p.h), k = 1 - p.t / p.life; c.fillStyle = p.color;
        if (p.kind === 'spark') { c.strokeStyle = p.color; c.lineWidth = p.r * z; c.beginPath(); c.moveTo(x, y); c.lineTo(x - p.vx * .025, y + p.vh * .025); c.stroke(); } else if (p.kind === 'plus') { c.globalAlpha = k; const r = p.r * z; c.fillRect(x - r, y - r / 3, r * 2, r * .66); c.fillRect(x - r / 3, y - r, r * .66, r * 2); } else if (p.kind === 'dust') { c.globalAlpha = .5 * k; c.beginPath(); c.arc(x, y, p.r * z * (1.6 - k * .6), 0, TAU); c.fill(); } else if (p.kind === 'chip') { c.save(); c.translate(x, y); c.rotate(p.t * 9 + p.r); c.strokeStyle = OUT; c.lineWidth = 1; const r = p.r * z * .8; c.fillRect(-r, -r * .7, r * 2, r * 1.4); c.strokeRect(-r, -r * .7, r * 2, r * 1.4); c.restore(); } else { c.globalAlpha = Math.min(1, k * 2); c.beginPath(); c.arc(x, y, p.r * z * (.5 + k * .5), 0, TAU); c.fill(); } c.globalAlpha = 1; }
      this.parts = this.parts.filter(p => p.t < p.life);
      c.textAlign = 'center'; for (const q of this.texts) { q.t += dt; const k = q.t / q.life; if (k >= 1) continue; const s = q.size * (this.tall ? 1 : Math.min(1.25, z)) * (k < .14 ? .5 + k * 5 : 1.2 - .2 * Math.min(1, (k - .14) * 5)); c.font = `${s}px ${FONT}`; c.globalAlpha = k > .65 ? (1 - k) / .35 : 1; const x = this.sx(q.x), y = this.sy(q.z, q.h) - out(k) * 26; c.lineWidth = 4; c.strokeStyle = OUT; c.strokeText(q.s, x, y); c.fillStyle = q.color; c.fillText(q.s, x, y); } c.globalAlpha = 1; c.textAlign = 'left'; this.texts = this.texts.filter(q => q.t < q.life);
    }
    bubble(id, s) { this.bubs = (this.bubs || []).filter(q => q.id !== id).slice(-2); this.bubs.push({ id, s, t: 0 }); }
    bubbles(c, dt) {
      if (!this.bubs?.length) return; c.font = '17px "Patrick Hand","Chalkboard SE","Comic Sans MS",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const q of this.bubs) { q.t += dt; const u = this.b.units.find(u => u.id === q.id); if (!u || u.inside || q.t > 2.3) { q.t = 9; continue; } const w = c.measureText(q.s).width + 22, k = Math.min(1, q.t * 9) * Math.min(1, (2.3 - q.t) * 9), x0 = this.sx(u.x), x = clamp(x0, w / 2 + 8, this.w - w / 2 - 8), y = this.sy(u.z, (u.h + 104 * u.big)) - 8; if (Math.abs(x0 - this.w / 2) > this.w / 2) continue;
        c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = '#fff'; c.strokeStyle = OUT; c.lineWidth = 2.4; const t = clamp(x0 - x, -w / 2 + 14, w / 2 - 14); c.beginPath(); c.roundRect(-w / 2, -15, w, 30, 12); c.fill(); c.stroke(); c.beginPath(); c.moveTo(t - 6, 14); c.lineTo(t, 24); c.lineTo(t + 6, 14); c.fill(); c.beginPath(); c.moveTo(t - 6.5, 15); c.lineTo(t, 24); c.lineTo(t + 6.5, 15); c.stroke(); c.fillStyle = OUT; c.fillText(q.s, 0, 1); c.restore(); }
      this.bubs = this.bubs.filter(q => q.t < 3); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    }
    weather(c, S, dt) {
      if (!S.fall) return; const n = (S.fall === 'rain' ? 70 : 34) * this.quality * (this.calm ? .4 : 1); while (this.fall.length < n) this.fall.push({ x: Math.random() * this.w, y: Math.random() * this.h, v: .6 + Math.random() * .6, a: Math.random() * 6 });
      if (S.fall === 'rain') { c.strokeStyle = 'rgba(215,232,245,.5)'; c.lineWidth = 1.5; c.beginPath(); } for (const p of this.fall) { if (S.fall === 'rain') { p.y += 900 * p.v * dt; p.x -= 180 * p.v * dt; c.moveTo(p.x, p.y); c.lineTo(p.x + 5, p.y - 22); } else { p.a += dt; p.y += (S.fall === 'snow' ? 46 : 38) * p.v * dt; p.x += Math.sin(p.a * 1.7) * 26 * dt - 12 * dt; if (S.fall === 'snow') { c.fillStyle = '#fff'; c.globalAlpha = .85; c.beginPath(); c.arc(p.x, p.y, 1.4 + 1.8 * p.v, 0, TAU); c.fill(); } else { c.save(); c.translate(p.x, p.y); c.rotate(p.a * 2); c.fillStyle = ['#e2622e', '#f0a02c', '#cf3f2f'][Math.floor(p.v * 50) % 3]; c.beginPath(); c.ellipse(0, 0, 5, 2.4, 0, 0, TAU); c.fill(); c.restore(); } } if (p.y > this.h + 20) { p.y = -20; p.x = Math.random() * this.w * 1.2; } if (p.x < -20) p.x = this.w + 10; }
      if (S.fall === 'rain') c.stroke(); c.globalAlpha = 1;
    }

    // ---------- small pictures for the interface ----------
    /** Draws a still portrait of a unit into a canvas. */
    static portrait(cv, type, o = {}) {
      const d = Math.min(3, devicePixelRatio || 1), w = o.w || cv.clientWidth || 56, h = o.h || cv.clientHeight || 56; cv.width = w * d; cv.height = h * d; const c = cv.getContext('2d'), v = View.still || (View.still = Object.assign(Object.create(View.prototype), { f8: 1, time: 1.3, b: { ctl: { id: -1 } }, o: {} })), U = UNITS[type], big = type === 'lump' ? 1 : 1; c.setTransform(d, 0, 0, d, 0, 0); c.lineCap = c.lineJoin = 'round';
      const s = h / (type === 'hexer' ? 104 : type === 'eraser' ? 84 : type === 'blot' ? 66 : 88) * big * (o.zoom || 1); c.translate(w / 2 - (o.dx || 3) * s, h - (o.pad ?? 3)); c.scale(s * (o.flip ? -1 : 1), s); const u = { type, side: o.side || 0, act: o.act || null, moving: 0, walk: 0, hit: 0, ink: o.ink || 'plain', up: o.up || 0, tier: 0, stun: 0, id: 1, dir: o.flip ? -1 : 1, bag: 0, cap: 50, noSpear: 0, cheer: o.cheer }; if (o.dead) u.dead = true; v.figure(c, u, 1.3); return U;
    }
  }
  /** A postcard of a battlefield, for the menus. */
  View.thumb = (cv, scene, army, o) => {
    const { w, h } = o, side = i => ({ i, dir: i ? -1 : 1, up: {}, statue: null, inside: 0, tower: 0, plain: true }), b = { o: { seed: o.seed || 7 }, w: 2000, t: o.t || 0, units: [], shots: [], nodes: [], walls: o.wall ? [{ x: 1500, hp: 1, max: 1 }] : [], goal: { type: 'statue', t: 100 }, ctl: { id: -1 }, side: [side(0), side(1)] };
    if (o.statue) b.side[1].statue = { x: 1830, z: .4, hp: 1, max: 1, shield: 0, hit: 0 };
    army.forEach((type, i) => { const U = UNITS[type]; b.units.push({ id: i + 1, type, U, side: 1, dir: -1, x: (o.statue ? 1700 : 1840) - i * (o.gap || 74), z: .62 + (i % 3) * .16, h: 0, hp: 1, max: 1, act: null, stun: 0, slow: 0, burn: 0, poison: 0, rage: 0, hit: 0, moving: 1, walk: 7 * i + 5, ink: 'plain', bag: 0, cap: 50, big: U.big || 1, up: i % 3, tier: 1, noSpear: 0 }); });
    const v = new View(cv); v.calm = true; v.setBattle(b, scene); v.resize(w, h, Math.min(2, devicePixelRatio || 1), { top: 0, bottom: h }); v.base = h * .0032; v.band = 96; v.tall = false; v.look(o.look || 1700); v.draw(.001);
  };

  /** Your statue on its own, crown and all. */
  View.idol = (cv, o) => {
    const d = Math.min(3, devicePixelRatio || 1), c = cv.getContext('2d'); cv.width = o.w * d; cv.height = o.h * d; c.setTransform(d, 0, 0, d, 0, 0); c.lineCap = c.lineJoin = 'round';
    const v = Object.assign(Object.create(View.prototype), { f8: 1, time: 1, toppled: [0, 0], cam: { x: 12 }, base: o.h / 238, user: 1, w: o.w, ox: 0, oy: 0, lift: 0, band: 0, field: { top: 0, bottom: o.h + 6 } }); v.statue(c, { i: 0, dir: 1, plain: true, up: { crown: o.crown }, statue: { x: 0, z: 1, hp: 1, max: 1, shield: 0, hit: 0 } });
  };

  /** Head and shoulders of a rival. */
  View.rival = (cv, R, o = {}) => {
    const w = o.w || 84, h = o.h || 84, d = Math.min(3, devicePixelRatio || 1), c = cv.getContext('2d'), col = R.color, ink = INK[1]; cv.width = w * d; cv.height = h * d; cv.style.width = w + 'px'; cv.style.height = h + 'px'; c.setTransform(d * w / 100, 0, 0, d * h / 100, 0, 0); c.lineCap = c.lineJoin = 'round';
    const P = (pts, fill, lw = 2.6) => { c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } c.strokeStyle = OUT; c.lineWidth = lw; c.stroke(); }, O = (x, y, r, fill, lw = 2.6, ry = r) => { c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.strokeStyle = OUT; c.lineWidth = lw; c.stroke(); } }, L = (pts, lw, s = OUT) => { c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.strokeStyle = s; c.lineWidth = lw; c.stroke(); };
    const big = R.look === 'crown', r = big ? 29 : 25, hy = big ? 50 : 47;
    if (R.look === 'moth') for (const s of [-1, 1]) { c.fillStyle = '#cfd6ff'; c.beginPath(); c.moveTo(50, 84); c.bezierCurveTo(50 + s * 20, 44, 50 + s * 58, 40, 50 + s * 47, 74); c.bezierCurveTo(50 + s * 44, 92, 50 + s * 24, 98, 50, 92); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2.6; c.stroke(); O(50 + s * 34, 68, 5, col, 2); }
    for (const [lw, s] of [[17, '#fff'], [12, ink]]) { L([[50, 62], [50, 104]], lw, s); L([[24, 104], [28, 88], [50, 82], [72, 88], [76, 104]], lw, s); } O(50, hy, r + 2.5, '#fff', 0); O(50, hy, r, ink, 0);
    if (big) { O(50, 62, 25, ink, 0, 17); }
    const eye = (x, y) => { O(x, y, 4.2, '#fff', 0, 5.6); O(x + .6, y + 1, 1.9, OUT, 0); }; eye(42, hy); eye(59, hy); const mouth = (p, lw = 2.8) => L(p, lw, '#fff');
    switch (R.look) {
      case 'tie': P([[38, 82], [50, 90], [62, 82], [58, 78], [42, 78]], '#fff'); P([[46, 87], [54, 87], [56, 104], [44, 104]], col); for (const q of [-9, 0, 9]) L([[50 + q, 24], [50 + q * 1.7, 13]], 3.4, ink); mouth([[43, 61], [50, 59], [57, 61]]); L([[36, 36], [44, 38]], 2.4, '#fff'); L([[65, 36], [57, 38]], 2.4, '#fff'); break;
      case 'glasses': for (const x of [41, 60]) { c.globalAlpha = .35; O(x, hy, 9.5, '#fff', 0); c.globalAlpha = 1; c.beginPath(); c.arc(x, hy, 9.5, 0, TAU); c.strokeStyle = col; c.lineWidth = 3.4; c.stroke(); eye(x, hy); } L([[50, hy], [51, hy]], 3.4, col); L([[27, 34], [40, 22], [60, 21], [72, 31]], 3, '#d9a066'); L([[28, 38], [42, 25], [62, 24]], 2.4, '#d9a066'); mouth([[42, 63], [58, 63]]); P([[40, 80], [50, 88], [60, 80]], '#fff'); break;
      case 'plume': c.fillStyle = col; c.beginPath(); c.ellipse(50, 27, 38, 8, -.12, 0, TAU); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2.6; c.stroke(); c.beginPath(); c.arc(50, 25, 17, PI, 0); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(62, 20); c.bezierCurveTo(74, -4, 98, 4, 94, 24); c.bezierCurveTo(84, 12, 74, 14, 64, 24); c.fill(); c.stroke(); c.fillStyle = '#ff5d73'; c.beginPath(); c.ellipse(50, 62, 6, 3.4, 0, 0, TAU); c.fill(); O(64, 60, 1.5, '#fff', 0); break;
      case 'beard': c.fillStyle = '#e8ebf2'; c.beginPath(); c.moveTo(26, 50); c.bezierCurveTo(24, 92, 42, 100, 50, 98); c.bezierCurveTo(60, 100, 77, 90, 74, 50); c.bezierCurveTo(66, 62, 58, 56, 50, 58); c.bezierCurveTo(42, 56, 34, 62, 26, 50); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2.6; c.stroke(); L([[44, 67], [56, 67]], 2.8); c.fillStyle = col; c.beginPath(); c.arc(50, 34, 25, PI, 0); c.closePath(); c.fill(); c.stroke(); P([[23, 32], [77, 32], [77, 39], [23, 39]], '#fff'); O(50, 8, 6, '#fff'); break;
      case 'phones': c.beginPath(); c.arc(50, 42, 29, PI * 1.05, -.05 * PI); c.strokeStyle = OUT; c.lineWidth = 9; c.stroke(); c.strokeStyle = col; c.lineWidth = 5; c.stroke(); for (const x of [21, 79]) { c.beginPath(); c.roundRect(x - 7, 36, 14, 24, 6); c.fillStyle = col; c.fill(); c.strokeStyle = OUT; c.lineWidth = 2.6; c.stroke(); } P([[38, 15], [36, 2], [42, -1], [58, -1], [64, 2], [62, 15]], '#e0a35a'); c.fillStyle = '#ffe0a8'; c.fillRect(41, 3, 18, 9); mouth([[42, 60], [47, 64], [55, 64], [60, 59]]); break;
      case 'cap': c.fillStyle = col; c.beginPath(); c.arc(50, 38, 25, PI, 0); c.closePath(); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2.6; c.stroke(); P([[60, 38], [93, 36], [92, 43], [60, 43]], col); L([[38, 82], [50, 95], [62, 82]], 2.6, '#fff'); O(50, 95, 5.5, '#ffd23d'); O(50, 62, 5, '#fff', 0, 4); L([[35, 40], [45, 42]], 2.6, '#fff'); L([[66, 40], [56, 42]], 2.6, '#fff'); break;
      case 'moth': for (const s of [-1, 1]) { L([[50 + s * 8, 24], [50 + s * 14, 10], [50 + s * 25, 5]], 3); for (let i = 0; i < 3; i++) L([[50 + s * (13 + i * 4), 12 - i * 3], [50 + s * (17 + i * 5), 15 - i * 2]], 2.2); } for (const x of [40, 61]) { O(x, hy, 10, col); O(x - 3, hy - 3, 2.8, '#fff', 0); } L([[50, hy], [51, hy]], 3); mouth([[45, 63], [50, 65], [56, 63]]); break;
      case 'crown': P([[28, 26], [24, 6], [38, 16], [50, 1], [62, 16], [76, 6], [72, 26]], '#ffd23d'); O(50, 19, 3.4, col, 1.6); O(36, 21, 2.4, '#2468e6', 1.4); O(64, 21, 2.4, '#2468e6', 1.4); P([[38, 67], [62, 67], [59, 73], [41, 73]], '#15161d', 1.6); P([[42, 67], [47, 67], [44.5, 62]], '#fff', 1.4); P([[54, 67], [59, 67], [56.5, 62]], '#fff', 1.4); L([[35, 41], [46, 44]], 3, '#fff'); L([[66, 41], [55, 44]], 3, '#fff'); break;
    }
  };
  SS.View = View; SS.SCENES = SCENES; SS.TEAM = TEAM; SS.INKCOL = INK;
})();
