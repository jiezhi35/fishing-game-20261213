// Screenshot staging: ?shot=<name> puts the real game into a real state —
// same renderer, same fish, same HUD — so the entry's screenshots are
// captures of play, not mock-ups. Only used when the URL asks for it.

export function stageShot(g, name, deps) {
  const { SPECIES, SPOTS, WEATHERS, spawnAmbient, save } = deps;
  g.frozen = true; // hold the staged moment; the water still shimmers
  const byId = (id) => SPECIES.find((s) => s.id === id);
  g.day = 3;
  g.quest = { species: byId('perch'), need: 3, got: 2, bonus: 65 };
  save.coins = 214;
  save.collection = {
    minnow: { count: 6, bestKg: 0.3 }, perch: { count: 4, bestKg: 0.9 },
    dace: { count: 3, bestKg: 0.6 }, bass: { count: 2, bestKg: 2.4 },
    trout: { count: 1, bestKg: 1.8 }, carp: { count: 1, bestKg: 6.2 },
    catfish: { count: 1, bestKg: 4.1 }, koi: { count: 1, bestKg: 3.3 },
  };
  save.bestKg = 6.2; save.karma = 4;
  g.today = [
    { id: 'perch', name: 'Sun Perch', kg: 0.82, cm: 31, value: 14, rarity: 1, at: '07:12', spot: 'Pier Shallows' },
    { id: 'bass', name: 'Harbour Bass', kg: 2.4, cm: 52, value: 38, rarity: 2, at: '08:03', spot: 'Reed Cove' },
    { id: 'carp', name: 'Golden Carp', kg: 6.2, cm: 74, value: 96, rarity: 3, at: '11:47', spot: 'Pier Shallows' },
  ];

  if (name === 'fight') {
    // Golden-hour fight: a pike surging at mid-water, tension in the green.
    g.clock = 17 * 60 + 42;
    g.weather = WEATHERS[0];
    g.spot = SPOTS[1];
    g.rodId = 'cane'; g.lineId = 'braid'; g.baitId = 'spoon';
    spawnAmbient();
    g.phase = 'fight';
    g.tension = 0.64;
    g.reeling = true;
    g.hook = { x: 820, y: 470 };
    g.bobber = { x: 820, y: 322, dip: 10, depthFrac: 0.6 };
    g.fight = {
      fish: { sp: byId('pike'), kg: 4.8, cm: 88, value: 92 },
      dist: 19, maxDist: 52, stamina: 0.78, runDir: 1, runT: 1.4,
      surge: 0.72, surgeT: 2, slackT: 0, strainT: 0, x: 836, y: 452, thrash: 0.7,
    };
    g.message = 'Hooked! Something heavy — hold to reel, ease off on the surge.';
    g.messageT = 99;
  } else if (name === 'bite') {
    // Dusk at the lantern rocks: bobber plunged, koi at the glow jig.
    g.clock = 19 * 60 + 36;
    g.weather = WEATHERS[1];
    g.spot = SPOTS[3];
    g.rodId = 'carbon'; g.lineId = 'braid'; g.baitId = 'glow';
    spawnAmbient();
    g.phase = 'bite';
    g.biteT = 0.8;
    g.bobber = { x: 884, y: 336, dip: 16, depthFrac: 0.62 };
    g.hook = { x: 884, y: 486 };
    g.candidate = { sp: byId('koi'), kg: 3.3, cm: 61, value: 168 };
    g.approach = { sp: byId('koi'), x: 846, y: 482, len: 118, phase: 1.2 };
    g.message = 'It plunges — HOOK IT! (Space / click)';
    g.messageT = 99;
  } else if (name === 'caught') {
    g.clock = 18 * 60 + 5;
    g.weather = WEATHERS[2];
    g.spot = SPOTS[1];
    spawnAmbient();
    g.phase = 'caught';
    g.caughtFish = { sp: byId('koi'), kg: 3.3, cm: 61, value: 168 };
  } else if (name === 'log') {
    g.clock = 12 * 60 + 20;
    g.weather = WEATHERS[0];
    g.spot = SPOTS[0];
    spawnAmbient();
    g.prevPhase = 'idle';
    g.phase = 'log';
  } else { // title
    g.clock = 17 * 60 + 20;
    g.spot = SPOTS[1];
    spawnAmbient();
    g.phase = 'title';
  }
}
