// Lantern Tide — data tables: species, spots, gear, baits, weather.
// Everything the balance of the game hangs on lives here, so the rules in
// main.js stay readable and a new fish is one row, not new code.

export const VIEW = { w: 1280, h: 720, waterY: 318, bedY: 688 };

export const DAY = { start: 6 * 60, end: 22 * 60, minutesPerSecond: 1.6 };

// rarity: 1 common … 5 legendary. size in kg [min,max]; depth 0 surface … 1 bed.
// spots: which spots it haunts; hours: [from,to] peak window; bait: favourites.
export const SPECIES = [
  { id: 'minnow', name: 'Reed Minnow', rarity: 1, kg: [0.05, 0.3], depth: 0.18, spots: ['shallows', 'cove'], hours: [6, 20], bait: ['worm', 'crumb'], fight: 0.25, price: 4, body: '#b8c9a3', belly: '#eef3d8', fin: '#8aa873', pattern: 'stripe', shape: 'slim' },
  { id: 'perch', name: 'Sun Perch', rarity: 1, kg: [0.2, 0.9], depth: 0.35, spots: ['shallows', 'cove', 'rocks'], hours: [7, 18], bait: ['worm', 'shrimp'], fight: 0.4, price: 9, body: '#e8a33d', belly: '#f7dc9a', fin: '#c96f2e', pattern: 'bars', shape: 'deep' },
  { id: 'dace', name: 'Silver Dace', rarity: 1, kg: [0.15, 0.7], depth: 0.28, spots: ['shallows', 'channel'], hours: [6, 21], bait: ['crumb', 'fly'], fight: 0.45, price: 8, body: '#c7d6dd', belly: '#f4f8f9', fin: '#8fb0ba', pattern: 'shine', shape: 'slim' },
  { id: 'bass', name: 'Harbour Bass', rarity: 2, kg: [0.6, 2.6], depth: 0.45, spots: ['cove', 'rocks', 'channel'], hours: [6, 10], bait: ['shrimp', 'spoon'], fight: 0.75, price: 22, body: '#5d7d5a', belly: '#d9e4c3', fin: '#3e5a3c', pattern: 'stripe', shape: 'deep' },
  { id: 'trout', name: 'Ember Trout', rarity: 2, kg: [0.5, 2.2], depth: 0.4, spots: ['cove', 'channel'], hours: [16, 21], bait: ['fly', 'spoon'], fight: 0.85, price: 26, body: '#7a8b6f', belly: '#f2d7b6', fin: '#b85c38', pattern: 'spots', shape: 'slim' },
  { id: 'catfish', name: 'Mud Catfish', rarity: 2, kg: [1.2, 5.5], depth: 0.9, spots: ['shallows', 'channel'], hours: [18, 22], bait: ['worm', 'shrimp'], fight: 0.9, price: 30, body: '#5a5e6e', belly: '#b9bcc4', fin: '#3c404e', pattern: 'plain', shape: 'cat' },
  { id: 'pike', name: 'Reed Pike', rarity: 3, kg: [1.5, 6.5], depth: 0.5, spots: ['cove', 'rocks'], hours: [6, 9], bait: ['spoon', 'shrimp'], fight: 1.25, price: 55, body: '#6b7f4e', belly: '#e3e8c8', fin: '#4a5c33', pattern: 'spots', shape: 'pike' },
  { id: 'carp', name: 'Golden Carp', rarity: 3, kg: [2, 9], depth: 0.75, spots: ['shallows', 'cove'], hours: [10, 17], bait: ['crumb', 'worm'], fight: 1.1, price: 70, body: '#d99a2b', belly: '#f6df9e', fin: '#b8771c', pattern: 'scales', shape: 'deep' },
  { id: 'eel', name: 'Deep Eel', rarity: 3, kg: [0.8, 3.4], depth: 0.95, spots: ['channel', 'rocks'], hours: [19, 22], bait: ['shrimp', 'glow'], fight: 1.35, price: 65, body: '#3e5a5e', belly: '#9fc4bd', fin: '#27403f', pattern: 'plain', shape: 'eel' },
  { id: 'koi', name: 'Lantern Koi', rarity: 4, kg: [1.5, 5], depth: 0.55, spots: ['cove', 'rocks'], hours: [18, 22], bait: ['glow', 'crumb'], fight: 1.2, price: 160, body: '#f3ede0', belly: '#fffaf0', fin: '#e2603c', pattern: 'patches', shape: 'deep' },
  { id: 'moonfish', name: 'Moonfish', rarity: 4, kg: [0.7, 2.4], depth: 0.3, spots: ['channel', 'rocks'], hours: [20, 22], bait: ['glow', 'fly'], fight: 1.45, price: 190, body: '#aebfe8', belly: '#eef2ff', fin: '#7d93d6', pattern: 'shine', shape: 'round' },
  { id: 'sturgeon', name: 'Old Sturgeon', rarity: 5, kg: [8, 28], depth: 0.92, spots: ['channel'], hours: [6, 22], bait: ['shrimp', 'glow'], fight: 2.1, price: 420, body: '#6e6a5e', belly: '#cfc9b4', fin: '#4c483e', pattern: 'plates', shape: 'pike' },
  { id: 'ghost', name: 'Ghost Koi', rarity: 5, kg: [2, 6], depth: 0.6, spots: ['rocks'], hours: [20, 22], bait: ['glow'], fight: 1.7, price: 520, body: '#eef6f2', belly: '#ffffff', fin: '#bfe3da', pattern: 'patches', shape: 'deep', glow: true },
];

export const SPOTS = [
  { id: 'shallows', name: 'Pier Shallows', key: '1', depth: 0.55, snag: 0.02, blurb: 'Warm, easy water off the boards. Small fish, quick bites.', sky: 0 },
  { id: 'cove', name: 'Reed Cove', key: '2', depth: 0.75, snag: 0.08, blurb: 'Reeds hide ambush fish. Dawn and dusk are kind here.', sky: 1 },
  { id: 'channel', name: 'Deep Channel', key: '3', depth: 1, snag: 0.05, blurb: 'Cold and deep. Heavy things move along the bed.', sky: 2 },
  { id: 'rocks', name: 'Lantern Rocks', key: '4', depth: 0.85, snag: 0.14, blurb: 'Snaggy stone, lantern light, strange night fish.', sky: 3 },
];

export const RODS = [
  { id: 'twig', name: 'Twig Rod', price: 0, cast: 0.72, control: 0.8, blurb: 'A bent branch and hope.' },
  { id: 'cane', name: 'Cane Rod', price: 90, cast: 0.88, control: 1, blurb: 'Longer casts, calmer hands.' },
  { id: 'carbon', name: 'Carbon Rod', price: 260, cast: 1, control: 1.22, blurb: 'Feather light, reads every run.' },
  { id: 'tidecaller', name: 'Tidecaller', price: 640, cast: 1.12, control: 1.45, blurb: 'The pier keeper swears it hums at dusk.' },
];

export const LINES = [
  { id: 'thread', name: 'Cotton Thread', price: 0, strength: 0.75, blurb: 'Snaps if you bully it.' },
  { id: 'braid', name: 'Braided Line', price: 70, strength: 1, blurb: 'Forgives a hard pull.' },
  { id: 'silk', name: 'Spider Silk', price: 220, strength: 1.3, blurb: 'Thin as breath, strong as wire.' },
];

export const BAITS = [
  { id: 'worm', name: 'Worm', price: 0, blurb: 'Honest. Everything nibbles.' },
  { id: 'crumb', name: 'Honey Crumb', price: 40, blurb: 'Carp and koi drift up for it.' },
  { id: 'shrimp', name: 'River Shrimp', price: 90, blurb: 'Bass, catfish and worse.' },
  { id: 'fly', name: 'Ember Fly', price: 140, blurb: 'Trout rise at last light.' },
  { id: 'spoon', name: 'Brass Spoon', price: 200, blurb: 'Flash for pike and bass. Jig it with taps.' },
  { id: 'glow', name: 'Glow Jig', price: 320, blurb: 'A small green moon. Night fish answer.' },
];

export const WEATHERS = [
  { id: 'sun', name: 'Clear', bite: 1, blurb: 'Flat light, honest fish.' },
  { id: 'cloud', name: 'Overcast', bite: 1.25, blurb: 'Fish feed boldly under grey.' },
  { id: 'rain', name: 'Soft Rain', bite: 1.45, blurb: 'Rings on the water hide your line.' },
  { id: 'wind', name: 'Crosswind', bite: 0.8, blurb: 'Casts drift. Watch the bobber, not the sky.' },
];

export const RARITY_NAMES = ['', 'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
export const RARITY_COLORS = ['', '#b9c6b4', '#7fc98a', '#5db4e8', '#c792ea', '#ffc857'];
