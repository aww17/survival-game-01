// Every tuning number in Emberfall Vale lives here: the logical field, the fixed simulation step,
// the day-night clock, and the stats and tuning of the player, the gather plots, the structures and
// the creatures. Keeping them together means the rules in world.js, creatures.js and craft.js read
// as behaviour rather than magic numbers.

/** The logical playfield; the renderer scales it to the window, so nothing below depends on pixels. */
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: the world is advanced in these ticks whatever the display rate. */
export const STEP = 1 / 60;

/** A full day-night cycle lasts this many seconds of play. Dusk falls late enough to gather first. */
export const DAY_SECONDS = 96;

/** The player: a small keeper who carries a wick-lamp. Hunger drains all day; the dark drains health at night. */
export const PLAYER = {
  radius: 13,
  speed: 205,
  sprint: 1.45,
  maxHealth: 100,
  maxHunger: 100,
  hungerDrain: 1.35,
  sprintDrain: 3.0,
  starveDamage: 5,
  lampRadius: 128,
  lampRadiusNight: 172,
  invulnerable: 1.0,
  attackCooldown: 0.34,
  attackRange: 68,
  attackArc: Math.PI * 0.95,
  pokeCooldown: 0.3,
};

/** Gathering plots: smoky reeds give fuel for light, ember-berries give a little hunger back. Both regrow. */
export const GATHER = {
  reed: { color: '#a9dccb', glow: '#d8fff0', regrow: 5.5 },
  berry: { color: '#dd6a5a', glow: '#ffb59c', regrow: 8.0 },
  stone: { color: '#c9c2b2', glow: '#efe7d4', regrow: 12.0 },
};

/** Recipes: a giving and a taking resource both appear, so a craft is always a choice. */
export const CRAFT = {
  torch: { reeds: 2, label: 'Ember Torch', desc: 'A wand of short light, spun on the go', key: 'Spot' },
  pyre: { reeds: 5, stones: 1, label: 'Warder Pyre', desc: 'A ring that holds the dark at bay', key: 'Built' },
  blade: { stones: 3, reeds: 1, label: 'Splinter Knife', desc: 'Strike the creeping things' },
  poultice: { reeds: 1, berries: 2, label: 'Warm Poultice', desc: 'Mend wounds and sate a little' },
  wardstone: { stones: 4, label: 'Gloam Wardstone', desc: 'Wards a ring against the Deep Gloam' },
};

/** The creatures that arrive as dusk falls, and the packs that cross at deepest night. */
export const CREATURE = {
  moth: { speed: 42, health: 2, contact: 6, radius: 12, color: '#d8c8e8', points: 1, name: 'Rime Moth' },
  stalker: { speed: 112, health: 3, contact: 16, radius: 16, color: '#8a3f73', points: 2, name: 'Gloam Stalker' },
  wisp: { speed: 74, health: 1, contact: 4, radius: 10, color: '#8fd3ff', points: 1, name: 'Wisp' },
  holler: { speed: 64, health: 6, contact: 22, radius: 22, color: '#3a2b3f', points: 4, name: 'Holler' },
};

export const PALETTE = {
  pale: '#cfd9c9',
  moss: '#5f7a5a',
  loam: '#3d4a3b',
  dusk: '#873f5a',
  night: '#141a33',
  ember: '#ffa552',
  emberDeep: '#e2632f',
  reed: '#a9dccb',
  stone: '#c9c2b2',
  berry: '#dd6a5a',
  ink: '#0d1117',
  text: '#f3efe3',
  muted: '#a7ad9b',
  skyDay: '#bfd3b4',
  skyDusk: '#c67a86',
  skyNight: '#1b2340',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the beacon sits, and how far its warm light reaches: the safe point at the centre of the vale. */
export const BEACON = { x: FIELD.width / 2, y: FIELD.height / 2, radius: 92, light: 150 };

/** Where the best score is kept between visits: this browser only. */
export const BEST_KEY = 'emberfall-vale.best';
