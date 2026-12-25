// Sticks & Statues: every number and every joke. No logic here.
(() => {
  const SS = globalThis.SS || (globalThis.SS = {});

  // hp, dmg, every (seconds per attack), range and speed are in world units; a stick is about 74 units tall.
  // line: 0 front, 1 middle, 2 support, 3 back row.
  SS.UNITS = {
    digger: { name: 'Digger', cost: 100, pop: 1, train: 3.5, hp: 70, dmg: 6, every: .95, range: 28, speed: 66, line: 9, job: 'Mines gold. Pays for everything else.', special: null,
      say: ['Dig it.', 'My back.', 'Is it lunch?', 'Shiny.'] },
    slicer: { name: 'Slicer', cost: 120, pop: 1, train: 3.8, hp: 98, dmg: 14, every: .92, range: 32, speed: 94, line: 1, job: 'Cheap and fast. Leaps at people.', special: 'Leap', cd: 4,
      say: ['Snip snip.', 'Pointy end first.', 'Who wants a trim?', 'Wheee!'] },
    archer: { name: 'Archer', cost: 250, pop: 2, train: 6, hp: 60, dmg: 15, every: 1.7, range: 430, speed: 74, line: 3, job: 'Long range. Headshots hurt a lot more.', special: 'Volley', cd: 8,
      say: ['Lining it up.', 'Heads up.', 'Hold still.', 'Did you see that?'] },
    shield: { name: 'Shieldon', cost: 380, pop: 3, train: 8, hp: 340, dmg: 17, every: 1.3, range: 48, speed: 57, line: 0, job: 'Walks in front. Arrows bounce off.', special: 'Throw spear', cd: 6,
      say: ['Behind me.', 'Is that all?', 'Clang.', 'I had this shield ironed.'] },
    patch: { name: 'Patch', cost: 420, pop: 3, train: 8, hp: 95, dmg: 24, every: 1.5, range: 240, speed: 68, line: 2, job: 'Heals whoever needs it most.', special: 'Big heal', cd: 12,
      say: ['Walk it off.', 'Say ah.', 'It is only ink.', 'You again?'] },
    hexer: { name: 'Hexer', cost: 750, pop: 5, train: 13, hp: 125, dmg: 38, every: 3.1, range: 340, speed: 52, line: 2, blast: 78, stun: .9, job: 'Blows up crowds and stuns them.', special: 'Scribblings', cd: 14,
      say: ['Abra-ka-blam.', 'Mind the hat.', 'Oops. On purpose.', 'Science!'] },
    lump: { name: 'Lump', cost: 1000, pop: 7, train: 15, hp: 1050, dmg: 56, every: 2.2, range: 62, speed: 40, line: 0, cleave: 5, big: 1.95, job: 'Enormous. Hits five at once.', special: 'Stomp', cd: 10,
      say: ['Lump hungry.', 'Small.', 'Lump help?', 'Sorry. Not sorry.'] },
    // not for hire
    scribble: { name: 'Scribbling', pop: 0, hp: 46, dmg: 8, every: .8, range: 26, speed: 96, line: 1, big: .62, free: true },
    knight: { name: 'Sir Gilded', pop: 0, hp: 1300, dmg: 46, every: 1.1, range: 52, speed: 70, line: 0, big: 1.2, free: true, special: 'Throw spear', cd: 5, say: ['For the statue!', 'Do keep up.'] },
    smudge: { name: 'Smudge', pop: 0, hp: 74, dmg: 11, every: 1.2, range: 28, speed: 36, line: 1, free: true, undead: true },
    runner: { name: 'Runner', pop: 0, hp: 52, dmg: 10, every: .7, range: 28, speed: 128, line: 1, free: true, undead: true },
    spitter: { name: 'Spitter', pop: 0, hp: 62, dmg: 7, every: 2, range: 270, speed: 38, line: 3, free: true, undead: true },
    husk: { name: 'Husk', pop: 0, hp: 300, dmg: 14, every: 1.4, range: 34, speed: 32, line: 0, free: true, undead: true },
    blot: { name: 'Blot', pop: 0, hp: 820, dmg: 42, every: 2.4, range: 60, speed: 27, line: 0, cleave: 4, big: 1.8, free: true, undead: true },
    eraser: { name: 'The Eraser', pop: 0, hp: 5600, dmg: 60, every: 2.6, range: 120, speed: 30, line: 0, cleave: 99, big: 2.6, free: true, undead: true, boss: true },
  };
  SS.HIRE = ['digger', 'slicer', 'archer', 'shield', 'patch', 'hexer', 'lump'];

  // Upgrades: three levels each, one point per level, refundable at any time.
  SS.UPS = {
    pick: { unit: 'digger', name: 'Pickaxe', each: 'digs 22% faster' },
    bag: { unit: 'digger', name: 'Bag', each: 'carries 25% more' },
    blade: { unit: 'slicer', name: 'Blade', each: '+18% damage' },
    cap: { unit: 'slicer', name: 'Helmet', each: '+20% health' },
    bow: { unit: 'archer', name: 'Bow', each: '+18% damage' },
    boots: { unit: 'archer', name: 'Boots', each: '+8% range, +10% speed' },
    spear: { unit: 'shield', name: 'Spear', each: '+20% damage' },
    plate: { unit: 'shield', name: 'Shield', each: '+18% health' },
    kit: { unit: 'patch', name: 'First aid', each: '+22% healing' },
    hat: { unit: 'hexer', name: 'Hat', each: '+15% damage, +10% blast' },
    club: { unit: 'lump', name: 'Club', each: '+18% damage' },
    belly: { unit: 'lump', name: 'Belly', each: '+18% health' },
    stone: { unit: 'statue', name: 'Harder stone', each: '+25% statue health' },
    crown: { unit: 'statue', name: 'Crown', each: '+1.5 gold a second' },
    tower: { unit: 'statue', name: 'Watchtower', each: '+1 tower archer' },
  };
  SS.UPMAX = 3;

  // Inks: buy a bottle once, pour it into any kind of unit.
  SS.INKS = {
    plain: { name: 'Plain ink', price: 0, color: null, does: 'Does the job.' },
    neon: { name: 'Highlighter', price: 120, color: '#e8ff3a', does: 'Costs 12% less and trains 35% faster.' },
    frost: { name: 'Frost ink', price: 220, color: '#63e6ff', does: 'Hits slow the target by 40%.' },
    vine: { name: 'Vine ink', price: 260, color: '#6ee05a', does: 'Heals for 18% of the damage it deals.' },
    ember: { name: 'Ember ink', price: 320, color: '#ff8a2b', does: 'Hits burn. Attackers take 20% back.' },
    zap: { name: 'Static ink', price: 400, color: '#b98cff', does: 'Every fourth hit zaps up to four enemies.' },
    ghost: { name: 'Ghost ink', price: 480, color: '#ffffff', does: 'Gets back up once, as a friendly Smudge.' },
  };

  // Scribbles: bring three, reuse them whenever they recharge.
  SS.SPELLS = {
    rain: { name: 'Arrow rain', cd: 50, price: 0, does: 'Arrows pour onto the thickest crowd of enemies.' },
    heal: { name: 'Plasters', cd: 60, price: 0, does: 'Heals your whole army by half.' },
    rage: { name: 'Fizzy drinks', cd: 60, price: 0, does: 'Your army attacks 60% faster for 10 seconds.' },
    gold: { name: 'Found a coin', cd: 75, price: 150, does: '400 gold, right now.' },
    freeze: { name: 'Correction fluid', cd: 65, price: 200, does: 'Slows every enemy by 60% for 7 seconds.' },
    bolt: { name: 'Zigzag', cd: 70, price: 280, does: 'Lightning hits the six toughest enemies.' },
    knight: { name: 'Sir Gilded', cd: 120, price: 400, does: 'A golden knight joins until he falls.' },
  };

  SS.DIFFS = [
    { id: 'pencil', name: 'Pencil', note: 'Forgiving', guard: 0, tower: 0, stat: .8, income: .72, drops: 1 },
    { id: 'pen', name: 'Pen', note: 'Fair', guard: 1, tower: 1, stat: 1, income: 1, drops: 1.5 },
    { id: 'marker', name: 'Permanent marker', note: 'No mercy', guard: 3, tower: 2, stat: 1.14, income: 1.14, drops: 2.2 },
  ];

  // Enemy brains. eco: diggers wanted, first/every: seconds between attacks, nerve: attacks when this much stronger.
  const brain = (mix, o = {}) => ({ mix, eco: 6, first: 80, every: 45, nerve: 1.15, ...o });
  SS.LEVELS = [
    { id: 'p1', name: 'Page One', scene: 'meadow', width: 2000, line: 'Every war starts somewhere. This one starts next to a sandwich stain.', goal: 'Knock down the red statue.',
      foe: { gold: 100, diggers: 1, statue: .5, tier: -1, income: .7, brain: brain({ slicer: 1 }, { eco: 3, first: 75, every: 40, nerve: 1.6 }) }, gives: { unit: 'archer' }, teach: true },
    { id: 'p2', name: 'Pointy Weather', scene: 'dusk', width: 1900, line: 'It is an ambush. Help is on the way. Help is also on the bus.', goal: 'Hold out until sunset.', survive: 95, you: { gold: 500 },
      waves: [[4, { slicer: 2 }], [18, { slicer: 3 }], [34, { slicer: 4, archer: 1 }], [50, { slicer: 6 }], [66, { slicer: 6, archer: 1 }], [79, { slicer: 7 }]], gives: { unit: 'shield' } },
    { id: 'p3', name: 'Arrow Dynamics', scene: 'autumn', width: 2300, line: 'They brought bows. You brought confidence. Bring a Shieldon too.', goal: 'Knock down the red statue.',
      foe: { gold: 300, diggers: 2, tier: 0, statue: .75, income: 1.15, brain: brain({ archer: 3, slicer: 1 }, { eco: 5, first: 95 }) }, gives: { spells: true } },
    { id: 'p4', name: 'Wall Street', scene: 'desert', width: 2400, line: 'Someone built a wall. Nobody asked for a wall.', goal: 'Break through and knock down the statue.', walls: [.5],
      foe: { gold: 350, diggers: 2, tier: 0, statue: .8, income: 1.2, brain: brain({ slicer: 2, archer: 2, shield: 1 }, { eco: 6, first: 110 }) }, gives: { unit: 'patch' } },
    { id: 'p5', name: 'Gold Fever', scene: 'canyon', width: 2300, line: 'All the gold is in the middle. So is everybody else.', goal: 'Knock down the red statue.', gold: 'center', you: { diggers: 4 },
      foe: { gold: 300, diggers: 4, tier: 0, statue: .85, income: 1.15, brain: brain({ slicer: 3, shield: 1, archer: 1 }, { eco: 7, first: 60, every: 35 }) }, gives: { drops: 120 } },
    { id: 'p6', name: 'Night Shift', scene: 'night', width: 2000, line: 'Somebody rubbed these ones out. They did not take the hint.', goal: 'Hold out until dawn.', survive: 130, tough: 1.35, you: { gold: 650, diggers: 3 },
      waves: [[5, { smudge: 6 }], [20, { smudge: 7, runner: 2 }], [36, { smudge: 8, spitter: 2 }], [50, { runner: 8, smudge: 8 }], [66, { husk: 4, smudge: 10 }], [82, { spitter: 6, runner: 7, smudge: 10 }], [98, { blot: 3, smudge: 12 }], [112, { runner: 10, husk: 3 }]], gives: { endless: true } },
    { id: 'p7', name: 'Spell Check', scene: 'swamp', width: 2400, line: 'Wizards. If your sticks stand close together, they will regret it together.', goal: 'Knock down the red statue.',
      foe: { gold: 500, diggers: 3, tier: 1, statue: .95, income: .95, brain: brain({ hexer: 1.2, slicer: 2, archer: 1 }, { eco: 6, first: 105 }) }, gives: { unit: 'hexer' } },
    { id: 'p8', name: 'Broke', scene: 'snow', width: 2000, line: 'Hardly any gold, no diggers, no refunds. Spend it well.', goal: 'Knock down the red statue.', gold: 'none', fast: 2.2, you: { gold: 4200, diggers: 0, noDigger: true },
      foe: { gold: 4400, diggers: 0, tier: 1, statue: .9, income: .6, noEco: true, brain: brain({ slicer: 2, archer: 2, shield: 2, hexer: .5 }, { eco: 0, first: 28, every: 25 }) }, gives: { drops: 160 } },
    { id: 'p9', name: 'Lumps in the Road', scene: 'hills', width: 2500, line: 'They are not hills. Hills do not carry clubs.', goal: 'Knock down the red statue.',
      foe: { gold: 700, diggers: 3, tier: 1, statue: 1, income: 1.45, brain: brain({ lump: 1.4, slicer: 1, archer: 1 }, { eco: 7, first: 120, every: 60 }) }, gives: { unit: 'lump' } },
    { id: 'p10', name: 'Rush Hour', scene: 'storm', width: 2100, line: 'They left early to beat the traffic. You are the traffic.', goal: 'Knock down the red statue.', you: { gold: 700 },
      foe: { gold: 600, diggers: 3, tier: 1, statue: .95, income: 1.45, start: { slicer: 3 }, brain: brain({ slicer: 4, shield: 1.4, patch: .5 }, { eco: 6, first: 8, every: 16, nerve: .8 }) }, gives: { drops: 200 } },
    { id: 'p11', name: "Everybody's Here", scene: 'sunset', width: 2600, line: 'Nobody was turned away at the door. There was no door.', goal: 'Knock down the red statue.', you: { gold: 900, diggers: 4, start: { slicer: 2, archer: 1, shield: 1 } },
      foe: { gold: 900, diggers: 4, tier: 2, statue: 1.15, income: 1.25, start: { slicer: 2, archer: 1, shield: 1 }, brain: brain({ slicer: 2, archer: 2, shield: 2, patch: .6, hexer: .8, lump: .8 }, { eco: 8, first: 75 }) }, gives: { drops: 250 } },
    { id: 'p12', name: 'Rubbed Out', scene: 'blank', width: 2300, line: 'The last page. Something has been wiping out the others.', goal: 'Knock down the statue. Then deal with what comes next.', boss: true, you: { gold: 900, diggers: 4 },
      foe: { gold: 600, diggers: 3, tier: 1, statue: .8, income: 1.35, brain: brain({ slicer: 2, archer: 2, shield: 1.5, hexer: .7 }, { eco: 6, first: 90 }) }, gives: { drops: 400 } },
  ];

  SS.RULES = {
    classic: { name: 'Classic', does: 'No tricks.' },
    rush: { name: 'Gold rush', does: 'All the gold is in the middle. Everyone starts with six diggers.', gold: 'center', diggers: 6 },
    walls: { name: 'Walled in', does: 'A wall splits the page.', walls: [.5] },
    blitz: { name: 'Blitz', does: '3000 gold each and very fast training.', gold0: 3000, fast: 2.5 },
    rich: { name: 'Payday', does: 'Everyone earns twice as much.', income: 2 },
  };

  SS.RIVALS = [
    { id: 'intern', name: 'The Intern', color: '#ff6f91', look: 'tie', line: 'First day. Is there a manual?', win: 'Wait, I won? Can I put this on my CV?', lose: 'I will circle back to this.', power: 0,
      tier: 0, income: .8, brain: brain({ slicer: 1 }, { eco: 3, first: 14, every: 18, nerve: .6 }), note: 'Attacks at once and forgets to hire diggers.' },
    { id: 'barry', name: 'Barry from Accounts', color: '#4f86ff', look: 'glasses', line: 'I have a spreadsheet for this.', win: 'That is what we call a return on investment.', lose: 'This was not in the budget.', power: 1,
      tier: 0, income: 1.05, brain: brain({ shield: 1, lump: 1, archer: 1 }, { eco: 10, first: 170, every: 70, nerve: 1.3 }), note: 'Slow start, enormous finish. Hit him early.' },
    { id: 'longbow', name: 'Madame Longbow', color: '#c04df0', look: 'plume', line: 'Stand still, darling. Chin up.', win: 'Lovely posture. Shame.', lose: 'The wind was wrong.', power: 2,
      tier: 1, income: 1, brain: brain({ archer: 4, shield: 1 }, { eco: 6, first: 100 }), note: 'A forest of archers. Shieldons walk through it.' },
    { id: 'cardigan', name: 'Captain Cardigan', color: '#e0912f', look: 'beard', line: 'No rush. I brought a flask.', win: 'Told you. No rush.', lose: 'Well. Back to the garden.', power: 3,
      tier: 1, income: 1.05, tower: 3, brain: brain({ shield: 3, patch: 1, archer: 1.5 }, { eco: 8, first: 200, every: 90, nerve: 1.6 }), note: 'Hides behind shields and tower archers.' },
    { id: 'toast', name: 'DJ Toast', color: '#ffcf33', look: 'phones', line: 'This one goes out to everyone standing close together.', win: 'And that was the drop.', lose: 'Technical difficulties.', power: 4,
      tier: 1, income: 1.1, brain: brain({ hexer: 2, slicer: 2 }, { eco: 7, first: 110 }), note: 'Hexers. Lots of them. Spread out or strike fast.' },
    { id: 'whistle', name: 'Coach Whistle', color: '#35b36b', look: 'cap', line: 'Knees up! Statues down!', win: 'Hit the showers.', lose: 'We go again on Monday.', power: 5,
      tier: 2, income: 1.1, brain: brain({ slicer: 2, archer: 2, shield: 2, patch: 1 }, { eco: 8, first: 85, every: 40 }), note: 'A proper team with proper timing.' },
    { id: 'moth', name: 'Doctor Moth', color: '#7f8cff', look: 'moth', line: 'I keep the lamp on for them.', win: 'They like you. They want you to stay.', lose: 'Who turned off the light?', power: 6,
      tier: 2, income: 1.1, smudges: 22, brain: brain({ hexer: 1, patch: .8, shield: 1.5, slicer: 1 }, { eco: 7, first: 100 }), note: 'Sends Smudges for free every few seconds.' },
    { id: 'granlump', name: 'Grand Lump', color: '#ff4b3a', look: 'crown', line: 'LUMP PLAY NOW.', win: 'LUMP WIN. LUMP NAP.', lose: 'LUMP TELL MOTHER.', power: 7,
      tier: 2, income: 1.25, brain: brain({ lump: 3, slicer: 1, patch: .5 }, { eco: 9, first: 120, every: 55 }), note: 'Big, bigger, and the one behind them.' },
  ];

  // Endless nights: pick one card at dawn.
  SS.CARDS = {
    dmg: { name: 'Sharper lines', does: 'Your army hits 12% harder.' },
    hp: { name: 'Thicker ink', does: 'Your army has 14% more health.' },
    income: { name: 'Pocket money', does: '+2 gold a second.' },
    cheap: { name: 'Bulk discount', does: 'Everything costs 10% less.' },
    tower: { name: 'Better view', does: '+1 archer on the tower.' },
    stone: { name: 'Glue', does: 'Repairs the statue by 60% and adds 15% health.' },
    pop: { name: 'Another page', does: 'Room for 8 more.' },
    haste: { name: 'Speed reading', does: 'Trains 25% faster.' },
    spells: { name: 'Short pencils', does: 'Scribbles recharge 20% faster.' },
    heads: { name: 'Chin height', does: 'Your archers land more headshots.' },
    thorns: { name: 'Paper cuts', does: 'Attackers take 15% of their damage back.' },
    squad: { name: 'New recruits', does: 'Three Slicers and an Archer join for free.' },
    guard: { name: 'Two big friends', does: 'Two Shieldons join for free.' },
    lump: { name: 'Adopt a Lump', does: 'A Lump joins for free.' },
    wall: { name: 'Draw a wall', does: 'A sturdy wall. Your side walks right through it.' },
  };

  SS.LINES = {
    win: ['The red statue is now red gravel.', 'Somebody will have to sweep that up.', 'History is written by whoever still has a pencil.', 'Put it on the fridge.', 'They were standing right next to it, too.'],
    held: ['Nobody got past. Well, nobody important.', 'You can put the pencil down now.', 'They have gone home to think about it.'],
    lose: ['Your statue has decided to lie down.', 'They had more sticks. Or pointier ones.', 'It looked better on paper.', 'Good news: this was only a first draft.'],
    pause: ['Everyone is holding very still.', 'The war is on a snack break.', 'Nobody move. Someone is at the door.', 'A Lump is using this time to sit down.'],
  };
  // Shown the first time you steer each kind of unit.
  SS.HOWTO = {
    digger: 'Stand next to gold and dig. Walk to your statue to drop it off.',
    slicer: 'Hold the sword to keep swinging. The star is a leaping strike.',
    archer: 'Pull the bow button back and let go, like a slingshot. Aim for heads.',
    shield: 'Hold the shield to block. The star throws your spear.',
    patch: 'The cross heals whoever nearby is hurt the most.',
    hexer: 'Press to blast the thickest crowd in reach. The star draws three helpers.',
    lump: 'Press and stand back. The star shakes the ground.',
    knight: 'He was expensive. Put him in front.',
    scribble: 'He will last about twenty seconds. Make them count.',
  };
  SS.TIPS = [
    'Tap any of your sticks to steer it yourself. It hits twice as hard.',
    'Two diggers fit on each lump of gold. Any more just stand there and watch.',
    'Retreat hides your army behind the statue, heals it, and puts archers on the tower. Lumps do not fit, so they rest in front.',
    'Arrows barely scratch a statue. Send swords.',
    'Hits from behind do half again as much damage.',
    'At half health a statue calls for help. Be ready for it.',
    'Hexers love a crowd. Try not to be one.',
    'You can move upgrade points around for free, before every fight.',
    'Steering an Archer? Pull the bow button back like a slingshot to shoot over the front row.',
    'A Lump hits five at once. Do not queue up for it.',
    'Pinch the battlefield to see more of it.',
  ];
})();
