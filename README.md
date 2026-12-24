# Dramatic Phone

Your phone is an actor, and it takes everything personally. Drop, shake, spin, tip over, poke or ignore it.

It is one file, `index.html`, with no build step. Open it on a phone over **https** (browsers block motion sensors on plain http). Without sensors, tap and drag still work.

- Lines are in `LINES` and `IDLE`; faces and poses are in `POSE`.
- Test: `node test/smoke.js` (needs Playwright). Add a folder name to save screenshots.
- If you drop it, drop it on a bed.
