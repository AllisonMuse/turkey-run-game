// Gobble Run: every tunable number, zone, upgrade and achievement in one place.
// The world, the renderer and the menus all read from here, so tuning never
// means hunting through the game logic.
export const VIEW = { width: 1280, height: 720 };
export const GROUND_Y = 620;
export const STEP = 1 / 60;
export const BEST_KEY = 'gobble-run-best-v1';
export const ACH_KEY = 'gobble-run-achievements-v1';

// A metre of running is 40 scrolled pixels; the campaign is six 400 m zones.
export const PX_PER_M = 40;
export const ZONE_LENGTH_M = 400;

export const PLAYER = {
  width: 64,
  height: 76,
  duckHeight: 44,
  minX: 70,
  maxX: 600,
  moveSpeed: 400,
  jumpVelocity: 1060,
  gravity: 2500,
  startX: 220,
};

export const RUN = {
  lives: 3,
  maxLives: 4,
  farmerStart: 30,
  farmerCaughtAt: 100,
  farmerHitGain: 16,
  farmerStumbleGain: 7,
  farmerCalmPerSecond: 1.6,
  farmerCornCalm: 0.6,
  farmerHideCalmPerSecond: 7,
  invulnerableSeconds: 2,
  cornScore: 10,
  seedScore: 5,
  featherScore: 50,
  zoneClearBonus: 250,
};

// One zone: its look, its speed, its own hazards and the line the game shows
// when the turkey runs into it. Speed is the scroll speed in pixels a second.
export const ZONES = [
  {
    id: 'barnyard',
    name: 'The Barnyard',
    tagline: 'Dawn breaks. The farmer is coming — run, Pip!',
    baseSpeed: 300,
    sky: ['#ffd9a0', '#ffb36b'],
    ground: '#b5773a',
    grass: '#7fae4e',
    hazards: ['fence', 'haybale', 'pumpkin'],
    intro: 'Jump the fences. Mind the rolling pumpkins.',
  },
  {
    id: 'cornfield',
    name: 'The Cornfield',
    tagline: 'Tall corn, tall tales. Duck down and hide.',
    baseSpeed: 340,
    sky: ['#ffe9b0', '#ffc46b'],
    ground: '#8a5a2e',
    grass: '#5d8a3c',
    hazards: ['stalk', 'scarecrow', 'dog'],
    intro: 'Duck in the corn to hide from the farmer.',
  },
  {
    id: 'riverbank',
    name: 'The Riverbank',
    tagline: 'The river is cold and the stones are slick.',
    baseSpeed: 380,
    sky: ['#cfeaff', '#8ec8ee'],
    ground: '#6b7f5e',
    grass: '#4f7d5a',
    hazards: ['gap', 'log', 'stone'],
    intro: 'Hop the stones. Falling in costs a heart.',
  },
  {
    id: 'pineforest',
    name: 'The Pine Forest',
    tagline: 'Something rustles above the pines…',
    baseSpeed: 420,
    sky: ['#d8e8c8', '#9dbb8a'],
    ground: '#5d4a33',
    grass: '#3f6b3a',
    hazards: ['branch', 'pinecone', 'dog'],
    intro: 'Duck the low branches. Dodge the pinecones.',
  },
  {
    id: 'highway',
    name: 'The Highway',
    tagline: 'Steel river, no mercy. Time your crossing.',
    baseSpeed: 440,
    sky: ['#e8d8c0', '#c9a87e'],
    ground: '#4a4a52',
    grass: '#6b6b4a',
    hazards: ['car', 'truck', 'cone'],
    intro: 'Cars and trucks — cross between them, never under.',
  },
  {
    id: 'kitchen',
    name: 'The Farmhouse Kitchen',
    tagline: 'The oven glows. The knives fly. Almost free!',
    baseSpeed: 520,
    sky: ['#ffd0a8', '#e89a6b'],
    ground: '#7a4a30',
    grass: '#8a5a3a',
    hazards: ['knife', 'oven', 'pot'],
    intro: 'Jump the oven vents. The knives are coming fast.',
  },
];

// Upgrades sold in the shop between zones. Corn is the currency.
export const UPGRADES = [
  { id: 'boots', name: 'Sturdy Boots', desc: 'Steer 12% faster — dodge quicker', baseCost: 25, maxLevel: 3, costStep: 20 },
  { id: 'cushion', name: 'Feather Cushion', desc: '+1 max heart (heals 1 now)', baseCost: 30, maxLevel: 2, costStep: 30 },
  { id: 'magnet', name: 'Corn Magnet', desc: 'Corn and seeds fly to you', baseCost: 20, maxLevel: 3, costStep: 15 },
  { id: 'wax', name: 'Wing Wax', desc: 'Wings last twice as long', baseCost: 20, maxLevel: 2, costStep: 20 },
  { id: 'repellent', name: 'Farmer Repellent', desc: 'The farmer gains ground half as fast', baseCost: 35, maxLevel: 2, costStep: 25 },
];

export function upgradeCost(upgrade, level) {
  return upgrade.baseCost + upgrade.costStep * level;
}

// Twelve feats for the turkey to earn. `check` names the stat the world tracks.
export const ACHIEVEMENTS = [
  { id: 'first-flight', name: 'First Flight', desc: 'Jump for the first time', stat: 'jumps', goal: 1 },
  { id: 'corn-hoarder', name: 'Corn Hoarder', desc: 'Gather 50 corn in one run', stat: 'cornRun', goal: 50 },
  { id: 'golden-touch', name: 'Golden Touch', desc: 'Catch a golden feather', stat: 'feathers', goal: 1 },
  { id: 'untouchable', name: 'Untouchable', desc: 'Clear a zone without a single hit', stat: 'cleanZones', goal: 1 },
  { id: 'dog-dodger', name: 'Dog Dodger', desc: 'Leap clean over Biscuit 3 times', stat: 'dogJumps', goal: 3 },
  { id: 'knife-juggler', name: 'Knife Juggler', desc: 'Dodge 10 carving knives', stat: 'knivesDodged', goal: 10 },
  { id: 'hiding-pro', name: 'Hiding Pro', desc: 'Hide in the corn for 5 seconds', stat: 'hideSeconds', goal: 5 },
  { id: 'winged-wonder', name: 'Winged Wonder', desc: 'Use speed wings 3 times', stat: 'wingsUsed', goal: 3 },
  { id: 'marathon', name: 'Marathon', desc: 'Run 1,000 m in one endless run', stat: 'endlessBestM', goal: 1000 },
  { id: 'freedom', name: 'Freedom!', desc: 'Escape the farmhouse kitchen', stat: 'escapes', goal: 1 },
  { id: 'comeback-kid', name: 'Comeback Kid', desc: 'Reach the kitchen with 1 heart left', stat: 'comebacks', goal: 1 },
  { id: 'high-roller', name: 'High Roller', desc: 'Score 5,000 points in one run', stat: 'score', goal: 5000 },
];

export const PALETTE = {
  turkeyBody: '#8a5a2b',
  turkeyDark: '#6b421e',
  turkeyLight: '#c98f4e',
  feather: '#d9a05b',
  beak: '#e8a13a',
  wattle: '#d43d2a',
  farmerHat: '#7a5a2e',
  farmerShirt: '#4a7a9e',
  farmerOveralls: '#3a5a8a',
  dog: '#a8763e',
  corn: '#ffd94a',
  seed: '#e8b06a',
  gold: '#ffcf3d',
  heart: '#e83a4e',
  danger: '#d43d2a',
  cream: '#fff6e0',
  ink: '#2e2118',
};
