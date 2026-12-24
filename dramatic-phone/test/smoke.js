// Fakes a phone's motion sensors and checks each reaction. Run: node test/smoke.js [screenshot folder]
const { chromium } = require('playwright'), path = require('path'), assert = require('assert');
const shots = process.argv[2], url = 'file://' + path.resolve(__dirname, '../index.html');
const G = 9.81, REST = [0, 6.9, 6.9];

(async () => {
  const b = await chromium.launch(), errors = [];
  const open = async (ios) => {
    const c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    const p = await c.newPage();
    p.on('pageerror', e => errors.push(e.message));
    await p.route(/^https?:/, r => r.abort());
    await p.addInitScript(ios => {
      if (ios) DeviceMotionEvent.requestPermission = async () => 'granted'; else delete DeviceMotionEvent.requestPermission;
      // play([[ms, [x,y,z] or 'shake', spinDegPerSec], ...]) at 60 Hz, in Android's sign convention
      window.play = async steps => {
        for (const [ms, a, rot = 0] of steps) for (let t = 0, i = 0; t < ms; t += 16, i++) {
          let v = a === 'shake' ? [(Math.floor(i / 5) % 2 ? 1 : -1) * 22, 7, 7] : a;
          if (ios) v = v.map(n => -n);
          dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: v[0], y: v[1], z: v[2] }, rotationRate: { alpha: rot, beta: 0, gamma: 0 }, interval: 16 }));
          await new Promise(r => setTimeout(r, 16));
        }
        return __phone.mood;
      };
    }, ios);
    await p.goto(url);
    return p;
  };
  const snap = async (p, n) => { if (shots) { await p.waitForTimeout(350); await p.screenshot({ path: `${shots}/${n}.png` }); } };
  const play = (p, s) => p.evaluate(s => play(s), s);
  const is = (got, want, what) => { assert.strictEqual(got, want, `${what}: expected ${want}, got ${got}`); console.log('ok  ', what); };

  for (const ios of [false, true]) {
    const os = ios ? 'iPhone' : 'Android';
    const fresh = async () => { const p = await open(ios); await p.click('#go'); await p.waitForTimeout(200); await play(p, [[300, REST]]); return p; };
    let p = await open(ios); if (!ios) await snap(p, '0-intro'); await p.close();
    p = await fresh(); if (!ios) await snap(p, '1-hello');
    is(await play(p, [[3300, REST]]), 'idle', `${os}: held normally stays idle`);
    is(await play(p, [[250, [0, 0.3, 0.2]]]), 'scream', `${os}: free fall screams`); if (!ios) await snap(p, '2-fall');
    is(await play(p, [[40, [5, 30, 20]], [200, REST]]), 'hurt', `${os}: hard landing hurts`); if (!ios) await snap(p, '3-impact');
    is(await p.evaluate(() => __phone.count.drops), 1, `${os}: drop counted once`); await p.close();
    p = await fresh(); is(await play(p, [[250, [0, 0.3, 0.2]], [400, [0, 8, 8]]]), 'shaken', `${os}: soft landing counts as caught`); await p.close();
    p = await fresh(); is(await play(p, [[600, 'shake']]), 'shaken', `${os}: shaking annoys it`);
    is(await play(p, [[1500, 'shake']]), 'sick', `${os}: more shaking makes it sick`); await p.waitForTimeout(500); if (!ios) await snap(p, '4-sick'); await p.close();
    p = await fresh(); is(await play(p, [[1300, REST, 500]]), 'dizzy', `${os}: spinning makes it dizzy`); if (!ios) await snap(p, '5-dizzy'); await p.close();
    p = await fresh(); is(await play(p, [[2200, [0, -G, 0]]]), 'upside', `${os}: upside down`); if (!ios && shots) await p.screenshot({ path: `${shots}/6-upside.png` }); await p.close();
    p = await fresh(); await play(p, [[2400, [0, 0, -G]], [900, [0, 0, G]]]);
    assert.match(await p.textContent('#line'), /in the dark for \d+ second/); console.log('ok  ', `${os}: remembers being face down`); await p.close();
    p = await fresh(); await play(p, [[5000, [0, 0, G]]]); is(await play(p, [[60, [0, 4, 11]]]), 'shaken', `${os}: notices being picked up`); await p.close();
  }

  // Compass. Real browsers report turning as alpha, which counts the other way round from a heading.
  for (const kind of ['Android', 'iPhone', 'relative']) {
    const p = await open(kind === 'iPhone');
    const face = async (from, to, ms, beta = 60) => { await p.evaluate(async ([kind, from, to, ms, beta]) => {
      for (let t = 0; t <= ms; t += 16) {
        const h = from + (to - from) * Math.min(1, t / Math.min(ms, 900)), skew = kind === 'Android' ? 0 : 77;
        const e = new DeviceOrientationEvent(kind === 'Android' ? 'deviceorientationabsolute' : 'deviceorientation', { alpha: ((skew - h) % 360 + 360) % 360, beta, gamma: 0, absolute: kind === 'Android' });
        if (kind === 'iPhone') { Object.defineProperty(e, 'webkitCompassHeading', { value: (h % 360 + 360) % 360 }); Object.defineProperty(e, 'webkitCompassAccuracy', { value: 10 }); }
        dispatchEvent(e); await new Promise(r => setTimeout(r, 16));
      }
    }, [kind, from, to, ms, beta]); };
    const line = () => p.textContent('#line'), mood = () => p.evaluate(() => __phone.mood);
    await p.click('#go'); await p.waitForTimeout(200); await face(0, 0, 3500);
    if (kind !== 'relative') { const h = await p.evaluate(() => __phone.head); assert.ok(Math.min(h, 360 - h) < 2, 'north is ' + h); }
    if (kind === 'Android') for (const beta of [5, 45, 88, 110]) { await face(90, 90, 700, beta); const h = await p.evaluate(() => __phone.head); assert.ok(Math.abs(h - 90) < 2, `tilt ${beta}: ${h}`); await face(0, 0, 500); }
    if (kind === 'Android') { await p.waitForTimeout(3500); await snap(p, '20-north'); }
    await face(0, 90, 2200);
    if (kind === 'relative') assert.doesNotMatch(await line(), /^(North|East|South|West)\b/); else assert.match(await line(), /^East\. /);
    console.log('ok  ', `${kind}: turning changes the scenery`); if (kind === 'Android') await snap(p, '21-east');
    await face(90, 90, 3000); await p.click('#plug'); is(await mood(), 'love', `${kind}: meets the charger`); if (kind === 'Android') { await p.waitForTimeout(600); await snap(p, '22-love'); }
    await face(90, 90, 3400); await face(90, 270, 2200); is(await mood(), 'sad', `${kind}: turned away from her`); if (kind === 'Android') { await face(270, 270, 3800); await face(270, 180, 7500); await snap(p, '23-south-pointing'); await face(180, 270, 6000); await snap(p, '24-west'); }
    await face(270, 270, 3800); await face(270, 90, 1900); is(await mood(), 'love', `${kind}: reunited`);
    await p.close();
  }

  // No sensors: touch only
  let p = await open(false); await p.click('#go'); await p.waitForTimeout(1500);
  const box = await p.locator('#actor').boundingBox(), x = box.x + box.width / 2, y = box.y + box.height * .62;
  await p.waitForTimeout(2000); await p.mouse.click(x, y); is(await p.evaluate(() => __phone.mood), 'shaken', 'Touch: poke');
  await p.waitForTimeout(1900); await p.mouse.click(box.x + box.width * .4, box.y + box.height * 170 / 440); is(await p.evaluate(() => __phone.mood), 'hurt', 'Touch: eye poke'); await snap(p, '7-eye');
  await p.waitForTimeout(2200); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 20, y - 240, { steps: 12 }); await snap(p, '8-carry');
  await p.mouse.up(); await p.waitForTimeout(60); is(await p.evaluate(() => __phone.mood), 'scream', 'Touch: let go and it screams');
  await p.waitForTimeout(900); is(await p.evaluate(() => __phone.mood), 'hurt', 'Touch: splat');
  await p.waitForTimeout(3800); await p.mouse.move(x, y); await p.mouse.down();
  for (let i = 0; i < 14; i++) await p.mouse.move(x + (i % 2 ? 80 : -80), y - 60, { steps: 4 });
  assert.ok(['shaken', 'sick'].includes(await p.evaluate(() => __phone.mood)) && await p.evaluate(() => __phone.count.shakes) > 0); console.log('ok   Touch: swinging it shakes it'); await p.mouse.up(); await p.close();

  p = await open(false); await p.click('#go'); await p.waitForTimeout(3600);
  await p.mouse.move(350, 200); await p.mouse.down(); await p.mouse.move(-40, 200, { steps: 15 }); await p.mouse.up(); await p.waitForTimeout(600);
  assert.ok(Math.abs(await p.evaluate(() => __phone.head) - 90) < 5); console.log('ok   Touch: swiping turns the scenery'); await p.close();

  p = await open(false); await p.click('#go'); await p.waitForTimeout(16500); is(await p.evaluate(() => __phone.mood), 'sad', 'Ignored: sulks'); await snap(p, '9-sad');
  await p.waitForTimeout(17500); is(await p.evaluate(() => __phone.mood), 'swoon', 'Ignored: swoons'); await snap(p, '10-swoon');
  await p.waitForTimeout(7000); is(await p.evaluate(() => __phone.mood), 'dead', 'Ignored: dies'); await p.waitForTimeout(1200); await snap(p, '11-dead');
  await p.locator('#actor').press('Enter'); is(await p.evaluate(() => __phone.mood), 'shaken', 'Revives when poked');
  for (const [w, h, n] of [[720, 800, 'pane'], [780, 360, 'landscape'], [360, 600, 'small']]) { await p.setViewportSize({ width: w, height: h }); await snap(p, '12-' + n); }

  await b.close(); assert.deepStrictEqual(errors, []); console.log('ok   no page errors');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
