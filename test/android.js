// Installs the app on a running emulator and moves its sensors for real. Run: node test/android.js (Node 22+)
const { execFileSync } = require('child_process'), fs = require('fs'), assert = require('assert');
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 5e7 });
const wait = ms => new Promise(r => setTimeout(r, ms)), PKG = 'com.dramaticphone.app';
const sensor = (n, v) => adb('emu', 'sensor', 'set', n, v);
const shot = n => fs.writeFileSync(`shot-${n}.png`, adb('exec-out', 'screencap', '-p'));
const ok = what => console.log(`::notice title=Emulator::ok ${what}`);

(async () => {
  adb('install', '-r', 'android/app/build/outputs/apk/debug/app-debug.apk');
  adb('shell', 'am', 'start', '-W', '-n', `${PKG}/.MainActivity`);
  let page;
  for (let i = 0; i < 30 && !page; i++) {
    await wait(1000);
    try {
      const pid = adb('shell', 'pidof', PKG).toString().trim();
      adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`);
      page = (await (await fetch('http://127.0.0.1:9333/json')).json()).find(p => p.url.includes('index.html'));
    } catch (e) { /* still starting */ }
  }
  assert.ok(page, 'the page never opened');
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pending = {};
  ws.onmessage = m => { const d = JSON.parse(m.data); pending[d.id]?.(d); };
  const js = async expression => {
    const d = await new Promise(r => { pending[++id] = r; ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true, userGesture: true } })); });
    if (d.result.exceptionDetails) throw Error(d.result.exceptionDetails.exception?.description);
    return d.result.result.value;
  };
  const until = async (expr, what, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(60)) if (await js(expr)) return ok(what); shot('fail'); throw Error(`${what}: mood ${await js('__phone.mood')}, line "${await js("document.getElementById('line').textContent")}"`); };

  await until('isSecureContext', 'secure page');
  await until("document.fonts.check('20px \"Abril Fatface\"') && [...document.fonts].some(f => f.family.includes('Abril') && f.status === 'loaded')", 'bundled fonts load offline');
  await wait(1500); shot('intro');
  sensor('acceleration', '0:7:7'); await js("document.getElementById('go').click()"); await wait(4500); shot('stage');
  await until("document.getElementById('hint').textContent.startsWith('Turn')", 'motion sensors reach the game');
  sensor('acceleration', '0:0:0'); await until("__phone.mood === 'scream'", 'free fall screams');
  sensor('acceleration', '0:30:25'); await until("__phone.mood === 'hurt'", 'landing hurts'); shot('hurt');
  sensor('acceleration', '0:7:7');
  sensor('magnetic-field', '0:20:-40'); await wait(1500);
  await until("document.getElementById('stage').classList.contains('north')", 'compass finds true north');
  await wait(3000); adb('shell', 'input', 'keyevent', 'KEYCODE_HOME'); await wait(3500);
  adb('shell', 'am', 'start', '-W', '-n', `${PKG}/.MainActivity`);
  await until("/^You left/.test(document.getElementById('line').textContent)", 'notices when you leave and return'); shot('return');
  process.exit(0);
})().catch(e => { console.log('::error title=Emulator::' + e.message.replace(/\n/g, ' ')); process.exit(1); });
