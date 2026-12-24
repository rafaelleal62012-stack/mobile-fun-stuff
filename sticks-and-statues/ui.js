// Icons and a few helpers shared by the battle screen and the menus.
(() => {
  const SS = globalThis.SS || (globalThis.SS = {});
  // 24 x 24, drawn with one pen.
  const ICONS = {
    attack: '<path fill="#fff" d="M20.5 3.5 19.5 9l-8.3 8.3-4.5-4.5L15 4.5z"/><path d="m4.5 11.5 8 8M8 16l-4.5 4.5M18 6l-7 7"/>',
    defend: '<path d="M12 3l7.5 2.5v6c0 4.5-3.2 7.8-7.5 9.5-4.3-1.7-7.5-5-7.5-9.5v-6zM12 7v10"/>',
    home: '<path d="M3.5 11.5 12 4l8.5 7.5M6 10v10h12V10M10 20v-5.5h4V20"/>',
    coin: '<path fill="#ffd23d" d="M6.5 20.5 4.5 11 12 3l7.5 8-2 9.5zM4.5 11l7.5 2 7.5-2M12 13v7.5"/>',
    head: '<circle cx="12" cy="6" r="3.4" fill="currentColor"/><path d="M12 9.5V15M6.5 11.5h11M12 15l-4.5 6M12 15l4.5 6"/>',
    pause: '<path d="M8.5 5v14M15.5 5v14" stroke-width="4"/>',
    play: '<path fill="currentColor" d="M7 4.5v15l12-7.5z"/>',
    gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.8"/><circle cx="8" cy="17" r="2.8"/>',
    crown: '<path fill="currentColor" d="M5 19 3.5 8l5 4.5L12 5l3.5 7.5 5-4.5L19 19z"/>',
    drop: '<path fill="#2468e6" d="M12 3c3.5 4.6 6.2 7.8 6.2 11.2a6.2 6.2 0 0 1-12.4 0C5.8 10.8 8.5 7.6 12 3z"/>',
    star: '<path fill="#ffd23d" d="m12 3 2.7 5.8 6.3.7-4.7 4.3 1.3 6.2-5.6-3.1L6.4 20l1.3-6.2L3 9.5l6.3-.7z"/>',
    lock: '<path fill="#fff" d="M5.5 11h13v9.5h-13z"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 14.5v2.5"/>',
    next: '<path d="m5 5 7 7-7 7M13 5l7 7-7 7"/>', back: '<path d="m14.5 4.5-7.5 7.5 7.5 7.5"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>', again: '<path d="M19 12a7 7 0 1 1-2.5-5.4M17.5 2.5v4.5H13"/>', check: '<path d="m4.5 12.5 5 5.5L19.5 6"/>',
    sound: '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>', music: '<path d="M9 18V5.5L19 3.5V16"/><circle cx="6.5" cy="18" r="2.6" fill="currentColor"/><circle cx="16.5" cy="16" r="2.6" fill="currentColor"/>', shake: '<rect x="8" y="4" width="8" height="16" rx="2"/><path d="M4 8v8M20 8v8"/>',
    bow: '<g transform="rotate(-28 12 12)"><path d="M9 2.5c7 2.5 8.5 7 8.5 9.5s-1.5 7-8.5 9.5V2.5"/><path d="M2 12h20M18.5 8.5 22 12l-3.5 3.5"/></g>', heal: '<path fill="#ef6a5a" d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z"/>', dig: '<path d="M4 8.5C8 4 16 4 20 8.5M12 5.5V21"/>', blast: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.9 2.9M15.5 15.5l2.9 2.9M18.4 5.6l-2.9 2.9M8.5 15.5l-2.9 2.9"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>', club: '<path d="m4 20 7-7M10 14c-1-1 0-3 2-5l4.5-4.5c1.5-1.5 4.5 1.5 3 3L15 12c-2 2-4 3-5 2z"/>',
    // scribbles
    rain: '<path d="M7 3v9M4.5 9.5 7 12.3l2.5-2.8M17 3v9M14.5 9.5l2.5 2.8 2.5-2.8M12 10v10M9.5 17.5l2.5 2.8 2.5-2.8"/>',
    plaster: '<g transform="rotate(-40 12 12)"><rect x="2.5" y="7.8" width="19" height="8.4" rx="4.2" fill="#f0c79a"/><path d="M8.5 8v8M15.5 8v8"/></g>',
    rage: '<path fill="#ff8f7a" d="M7.5 7h9l1 2v10l-1 2h-9l-1-2V9z"/><path d="M6.5 11h11M11 7l1.5-4H16"/>',
    gold: '<circle cx="12" cy="12" r="8" fill="#ffd23d"/><path d="M12 8v8M9.5 10l2.5-2"/>',
    freeze: '<path fill="#e8f3ff" d="M7 11.5h10V21H7z"/><path d="M9.5 11.5V8h5v3.5M12 8V3M9.5 16h5"/>',
    bolt: '<path fill="#ffd23d" d="M13.5 2.5 5 13.5h6L9.5 21.5l9-12h-6.3z"/>',
    knight: '<path fill="#ffd23d" d="M6 11.5a6 6 0 0 1 12 0V20h-4v-6h-4v6H6z"/><path d="M12 5.5c0-2-1.5-3-4-3"/>',
    // dawn cards
    tag: '<path d="M4 4h8l8.5 8.5-8 8L4 12z"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/>', tower: '<path d="M7 21V9M17 21V9M4.5 9h15V4h-3v2h-3V4h-3v2h-3V4h-3zM7 15h10"/>', stone: '<path d="M4 20.5h16M7 20.5V17h10v3.5M12 17v-6M9 14l3-2.5 3 2.5"/><circle cx="12" cy="6.5" r="3"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.3l3.5 2"/>', target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 1.5v5M12 17.5v5M1.5 12h5M17.5 12h5"/>', thorn: '<path d="M4 20 20 4M8 16l-4.5-3M8 16l3 4.5M13 11l-4.5-3M13 11l3 4.5"/>', wall: '<path d="M4 21V8l2.5-4L9 8v13M9 21V8l3-4 3 4v13M15 21V8l2.5-4L20 8v13M4 21h16M4 13h16"/>', page: '<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7"/>',
  };
  const SPELLICON = { heal: 'plaster' }, CARDICON = { dmg: 'attack', hp: 'drop', income: 'coin', cheap: 'tag', tower: 'tower', stone: 'stone', pop: 'page', haste: 'clock', spells: 'bolt', heads: 'target', thorns: 'thorn', wall: 'wall' };
  const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k] || ''}</svg>`;

  /** el('button', { class: 'btn', onclick: f }, 'Text', otherNode) */
  const el = (tag, o = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(o)) { if (v === null || v === undefined || v === false) continue; if (k === 'html') n.innerHTML = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k in { hidden: 1, disabled: 1 }) n[k] = v; else n.setAttribute(k, v === true ? '' : v); }
    n.append(...kids.flat(3).filter(x => x !== null && x !== undefined && x !== false)); return n;
  };
  /** A drawing of a unit, ready to drop into the page. */
  const face = (type, w, h, o = {}) => { const c = el('canvas', { class: 'face', 'aria-hidden': 'true' }); c.style.width = w + 'px'; c.style.height = h + 'px'; SS.View.portrait(c, type, { w, h, ...o }); return c; };
  const time = s => { s = Math.max(0, Math.ceil(s)); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; };
  const pickOne = a => a[Math.random() * a.length | 0];
  SS.ui = { $: s => document.querySelector(s), el, icon, face, time, pickOne, spellIcon: k => icon(SPELLICON[k] || k), cardIcon: k => icon(CARDICON[k] || 'star') };
})();
