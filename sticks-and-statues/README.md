# Sticks & Statues

A very serious war between badly drawn people. Mine gold, hire an army, steer any fighter with your own thumbs, and knock over the other statue. Twelve pages, a rival cup, endless nights, upgrades, inks and scribbles. It plays upright, sideways or on a computer, and saves in the browser.

Open `index.html`. There is no build step and there are no image or sound files: everything you see and hear is made by code.

- `data.js` holds every number and every joke.
- `sim.js` is the rules. It knows nothing about screens, so it also runs in Node.
- `draw.js` and `sound.js` are what you see and hear, `play.js` is the battle controls, `menus.js` is the rest.
- Test the rules: `node test/rules.js`. It also lets a bot play whole matches.
- Test the game: `node test/touch.js` (needs Playwright). Add a folder name to save screenshots.
