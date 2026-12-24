// Every sound is made from scratch: a few oscillators, some noise and a small marching band.
(() => {
  const SS = globalThis.SS || (globalThis.SS = {}), rnd = (a, b) => a + Math.random() * (b - a);

  class Sound {
    constructor() { this.v = 1; this.sound = true; this.music = true; this.last = {}; this.heat = 0; this.voices = 0; this.minor = false; this.playing = false; }

    /** Browsers only allow this after a tap. */
    start() {
      if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume().catch(() => {}); return; }
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
      try { this.ac = new AC(); } catch { return; }
      const a = this.ac, squash = a.createDynamicsCompressor(); squash.threshold.value = -16; squash.ratio.value = 5; squash.connect(a.destination);
      this.out = a.createGain(); this.out.gain.value = 2.4; this.out.connect(squash); this.band = a.createGain(); this.band.gain.value = 0; this.band.connect(squash);
      const n = this.hissBuf = a.createBuffer(1, a.sampleRate, a.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.next = a.currentTime + .1; this.beat = 0; this.timer = setInterval(() => this.march(), 60);
    }
    sleep() { this.ac?.suspend?.().catch(() => {}); }
    wake() { this.ac?.resume?.().catch(() => {}); }

    tone(f0, f1, dur, type, vol, at = 0, to = this.out) {
      const a = this.ac, t = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * this.v, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(to); this.count(o); o.start(t); o.stop(t + dur + .03);
    }
    hiss(f0, f1, dur, vol, q = 1, type = 'bandpass', at = 0, to = this.out) {
      const a = this.ac, t = a.currentTime + at, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.hissBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
      g.gain.setValueAtTime(vol * this.v * (type === 'bandpass' ? 2.2 : 1.3), t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f); // filtering takes most of the noise away, so make up for it
      f.connect(g); g.connect(to); this.count(s); s.start(t, Math.random() * .8); s.stop(t + dur + .03);
    }
    count(n) { this.voices++; n.onended = () => this.voices--; }

    play(name, far = false, me = false) {
      if (!this.sound || !this.ac || this.ac.state !== 'running' || !BANK[name]) return;
      const t = this.ac.currentTime; if (t - (this.last[name] || -1) < (me ? .02 : .055) || this.voices > 26 && !me) return;
      this.last[name] = t; this.v = far ? .22 : me ? 1.25 : .8; BANK[name](this, rnd(.92, 1.09)); this.v = 1;
    }

    // ---------- the band ----------
    march() {
      const a = this.ac; if (a.state !== 'running') { this.next = a.currentTime + .1; return; }
      const want = this.music && this.playing ? .42 : 0; this.band.gain.value += (want - this.band.gain.value) * .15;
      if (this.next < a.currentTime - .5) this.next = a.currentTime + .05;
      while (this.next < a.currentTime + .22) { if (this.band.gain.value > .01) this.eighth(this.beat, this.next - a.currentTime); this.beat = (this.beat + 1) % (TUNE.length * 2); this.next += this.minor ? .3 : .262 - .022 * this.heat; }
    }
    eighth(i, at) {
      const bar = (i / 8 | 0) % 8, s = i % 8, second = i >= 64, [root, minorChord] = CHORDS[bar], up = n => 261.63 * 2 ** ((this.minor ? DARK[n] ?? n : n) / 12), to = this.band; this.v = 1;
      if (s === 0 || s === 4) this.tone(up(root) / (s ? 2.67 : 2), up(root) / (s ? 2.7 : 2.02), .24, 'triangle', .34, at, to); // oom
      if (s === 2 || s === 6) for (const n of [root + (minorChord ? 3 : 4), root + 7]) this.tone(up(n), up(n), .1, 'triangle', .07, at, to); // pah
      const n = TUNE[i % 64]; if (n !== null) { const f = up(n) * (second && this.heat > .5 ? 2 : 1); this.tone(f, f * .997, .2, 'square', .034, at, to); this.tone(f * 2, f * 2, .09, 'sine', .035, at, to); }
      if (this.heat > .25) { if (s % 2 === 0) this.hiss(180, 60, .1, .16, .8, 'lowpass', at, to); if (s === 2 || s === 6 || this.heat > .7 && s === 7) this.hiss(2100, 1500, .09, .1, .8, 'bandpass', at, to); } else if (s === 0) this.hiss(160, 60, .1, .1, .8, 'lowpass', at, to);
    }
  }

  const _ = null, CHORDS = [[0, 0], [-5, 0], [-3, 1], [-7, 0], [0, 0], [-5, 0], [-7, 0], [0, 0]], DARK = { 4: 3, 9: 8, 11: 10, 16: 15, '-3': -4 };
  const TUNE = [4, 7, 12, _, 9, _, 7, _, 2, _, 7, 5, 2, _, _, _, 0, 4, 9, _, 12, _, 9, _, 9, 7, 5, 7, 9, _, _, _, 4, 7, 12, _, 16, _, 12, _, 11, _, 14, 11, 7, _, _, _, 9, 9, 12, 9, 7, 5, 4, 2, 0, _, 7, _, 0, _, _, _];

  const BANK = {
    slash: (s, r) => { s.hiss(2700 * r, 900, .09, .2, 1.2); s.tone(400 * r, 150, .08, 'triangle', .2); },
    thunk: (s, r) => { s.tone(250 * r, 90, .08, 'triangle', .22); s.hiss(1300, 700, .04, .1); },
    head: (s, r) => { s.tone(760 * r, 1500 * r, .1, 'square', .07); s.tone(250, 80, .1, 'triangle', .3); },
    block: (s, r) => { s.tone(1750 * r, 1600 * r, .16, 'triangle', .13); s.tone(2630 * r, 2500 * r, .1, 'sine', .07); },
    thud: (s, r) => { s.tone(120 * r, 42, .24, 'sine', .55); s.hiss(420, 90, .16, .22, .7, 'lowpass'); },
    die: (s, r) => { s.tone(560 * r, 120 * r, .28, 'triangle', .26); s.hiss(700, 200, .16, .12, .8, 'lowpass'); },
    fallbig: s => { s.tone(150, 34, .6, 'sine', .6); s.hiss(500, 60, .5, .3, .7, 'lowpass'); s.tone(300, 70, .5, 'sawtooth', .06); },
    stone: (s, r) => { s.hiss(900 * r, 400, .1, .26, 2); s.tone(190 * r, 90, .1, 'triangle', .22); },
    wood: (s, r) => { s.tone(320 * r, 170, .1, 'triangle', .24); s.hiss(1000, 600, .05, .14, 2); },
    tick: s => s.hiss(3000, 2400, .05, .12, 2),
    clink: (s, r) => { s.tone(2050 * r, 1950 * r, .09, 'triangle', .1); s.hiss(3600, 3000, .03, .04, 2); },
    coin: s => { s.tone(1318, 1318, .08, 'triangle', .13); s.tone(1760, 1760, .2, 'triangle', .13, .06); },
    bow: (s, r) => { s.tone(150 * r, 420 * r, .06, 'triangle', .2); s.hiss(3200, 1500, .14, .13, 1.2); },
    bowfar: (s, r) => { s.tone(170 * r, 380 * r, .05, 'triangle', .07); s.hiss(3000 * r, 1600, .1, .05, 1.2); },
    spit: (s, r) => { s.tone(300 * r, 700 * r, .07, 'sine', .12); s.hiss(900, 400, .06, .08); },
    blast: s => { s.tone(170, 38, .5, 'sine', .5); s.hiss(1400, 120, .42, .3, .6, 'lowpass'); s.tone(900, 2300, .26, 'sine', .05); },
    heal: s => { [660, 880, 1175].forEach((f, i) => s.tone(f, f, .16, 'sine', .07, i * .07)); },
    stomp: s => { s.tone(90, 28, .7, 'sine', .5); s.hiss(320, 60, .55, .24, .6, 'lowpass'); },
    leap: s => s.hiss(700, 2300, .22, .2, 1.2),
    poof: s => { s.hiss(500, 1900, .3, .2, .6, 'lowpass'); s.tone(300, 900, .2, 'sine', .08); },
    zap: s => { s.tone(1900, 180, .15, 'sawtooth', .09); s.hiss(4300, 2000, .13, .15, 1.5); },
    crumble: s => { for (let i = 0; i < 12; i++) s.hiss(rnd(300, 1100), 120, rnd(.1, .3), .13, 1.4, 'bandpass', i * .07 + rnd(0, .05)); s.tone(100, 30, 1.2, 'sine', .3, .55); s.hiss(400, 50, 1.1, .2, .6, 'lowpass', .55); },
    boss: s => { s.tone(74, 52, 1.5, 'sawtooth', .22); s.tone(78, 50, 1.5, 'sawtooth', .2); s.hiss(300, 60, 1.3, .35, .6, 'lowpass'); },
    horn: s => { s.tone(392, 392, .16, 'sawtooth', .07); s.tone(523, 523, .4, 'sawtooth', .08, .16); s.tone(659, 659, .4, 'sawtooth', .05, .16); },
    drum: s => { [0, .16, .32].forEach((d, i) => { s.tone(150 - i * 20, 50, .2, 'sine', .26, d); s.hiss(500, 100, .08, .1, .8, 'lowpass', d); }); },
    cast: s => { s.tone(420, 1300, .26, 'triangle', .13); s.tone(630, 1950, .26, 'sine', .07, .04); },
    pop: s => s.tone(420, 900, .1, 'sine', .22),
    click: s => s.tone(880, 520, .06, 'triangle', .2),
    no: s => { s.tone(210, 190, .08, 'square', .06); s.tone(170, 150, .13, 'square', .06, .09); },
    buy: s => { [523, 784, 1047].forEach((f, i) => s.tone(f, f, .14, 'triangle', .13, i * .06)); },
    win: s => { [[523, 0], [523, .15], [523, .3], [784, .45], [659, .75], [784, .9], [1047, 1.05]].forEach(([f, d]) => { s.tone(f, f, d > 1 ? .7 : .2, 'square', .05, d); s.tone(f / 2, f / 2, d > 1 ? .7 : .2, 'triangle', .14, d); }); },
    lose: s => { [[392, 370], [370, 349], [349, 330], [330, 262]].forEach(([a, b], i) => { s.tone(a, b, i === 3 ? 1.1 : .3, 'sawtooth', .07, i * .34); s.tone(a / 2, b / 2, i === 3 ? 1.1 : .3, 'triangle', .14, i * .34); }); },
  };
  SS.Sound = Sound;
})();
