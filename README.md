# Dramatic Phone

Your phone is an actor, and it takes everything personally. Drop, shake, spin, tip over, poke or ignore it.

It also uses the compass. Turn around and the scenery turns with you: snow to the north, sunrise east, beach south, desert west. Point it at your charger, tap "My charger is this way", and it will point at its true love from then on. If the browser hides true north, the scenery still turns but the signs stay off.

It is one file, `index.html`, with no build step. Open it on a phone over **https** (browsers block motion sensors on plain http). Without sensors, tap, drag and swipe the scenery instead.

- Lines are in `LINES`, `WORLD` and `IDLE`; faces and poses are in `POSE`.
- Test: `node test/smoke.js` (needs Playwright). Add a folder name to save screenshots.
- If you drop it, drop it on a bed.

## Android app

`android/` wraps the same `index.html` in a small full-screen app that works offline. Every push builds an APK: open the latest "Android app" run under Actions and download `DramaticPhone-apk`. To build it yourself: `cd android && gradle assembleRelease` (needs the Android SDK).

The signing key in the repo is a throwaway so that updates install over each other. Make a private key before putting this on the Play Store.

# Sticks & Statues

A very serious war between badly drawn people. Mine gold, hire an army, steer any fighter with your own thumbs, and knock over the other statue. Twelve pages, a rival cup, endless nights, upgrades, inks and scribbles. It plays upright, sideways or on a computer, and saves in the browser.

Open `sticks-and-statues/index.html`. There is no build step and there are no image or sound files: everything you see and hear is made by code.

- `data.js` holds every number and every joke. `sim.js` is the rules, and also runs in Node. `draw.js` and `sound.js` are what you see and hear, `play.js` is the battle controls, `menus.js` is the rest.
- Test the rules: `node test/sticks-rules.js`. It also lets a bot play whole matches.
- Test the game: `node test/sticks.js` (needs Playwright). Add a folder name to save screenshots.
