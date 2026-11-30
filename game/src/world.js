// The vale's rules and state, with no drawing and no browser in them: the keeper's body, the gather
// plots that regrow, the structures raised on the ground, the day-night clock that promises when the
// dark comes, and the packs of creatures the clock and the light decide to move. The step that
// advances all of it lives in simulation.js; this file only builds and resets the world.
import { BEACON, CREATURE, DAY_SECONDS, FIELD, PLAYER } from './config.js';

export const EVENT_HURT = 1;
export const EVENT_FELL = 4;
export const EVENT_GATHERED = 8;
export const EVENT_BUILT = 16;
export const EVENT_CRAFTED = 32;
export const EVENT_EATEN = 64;
export const EVENT_KILL = 128;
export const EVENT_DAWN = 256;
export const EVENT_DUSK = 512;
export const EVENT_THREAT = 1024;
export const EVENT_STORM = 2048;
export const EVENT_NOISE = 4096;

export const STRUCT = { pyre: 'pyre', wardstone: 'wardstone' };
export const PLOT_KIND = { reed: 'reed', berry: 'berry', stone: 'stone' };

/** The day-night clock: a full cycle wraps at 1. Dawn ~0.0, noon ~0.25, dusk ~0.6, deep night ~0.9. */
export function dayPhase(clock) {
  const t = clock / DAY_SECONDS;
  return t - Math.floor(t);
}

/** 'day', 'dusk', 'night' or 'dawn' names what the clock means for safety. */
export function phaseOf(clock) {
  const p = dayPhase(clock);
  if (p < 0.5) return 'day';
  if (p < 0.6) return 'dusk';
  if (p < 0.9) return 'night';
  return 'dawn';
}

export function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** The lit structure whose ring covers (x, y), or null: the ground the dark will not walk. */
export function litAt(world, x, y) {
  for (const structure of world.structures) {
    if (structure.health <= 0) continue;
    const r = structure.kind === STRUCT.pyre ? structure.light : structure.ward;
    if (dist2(x, y, structure.x, structure.y) < r * r) return structure;
  }
  return null;
}

export function createWorld(random) {
  const keeper = {
    x: FIELD.width / 2,
    y: FIELD.height / 2 + 150,
    vx: 0,
    vy: 0,
    facing: -Math.PI / 2,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    invulnerable: 0,
    attackTimer: 0,
    pokeTimer: 0,
    sprinting: false,
    swing: 0,
    hurtFlash: 0,
    lamp: PLAYER.lampRadius,
  };

  const inventory = { reeds: 0, stones: 0, berries: 0, torches: 0, blades: 0, poultices: 1 };

  const plots = [];
  const structures = [];
  const creatures = [];
  const particles = [];
  const floating = [];

  const state = {
    clock: 18,
    phase: 'day',
    night: false,
    threat: 0,
    threatGlow: 0,
    storm: 0,
    score: 0,
    kills: 0,
    grazed: 0,
    gathered: 0,
    built: 0,
    crafted: 0,
    structuresBuilt: 0,
    nightWave: 0,
    message: 'The vale wakes green. Gather smoky reeds before the dark walks.',
    messageTimer: 7,
    beacon: { ...BEACON },
    won: false,
    lost: false,
  };

  function makeStructure(kind, x, yPad) {
    const y = yPad;
    if (kind === STRUCT.pyre) {
      return { kind, x, y, health: 120, maxHealth: 120, light: 210, ward: 0, wobble: random() * 6 };
    }
    return { kind, x, y, health: 260, maxHealth: 260, light: 0, ward: 222, wobble: random() * 6 };
  }

  function seedPlots(count) {
    plots.length = 0;
    for (let index = 0; index < count; index += 1) {
      const angle = random() * Math.PI * 2;
      const radius = 120 + random() * 460;
      const x = clamp(state.beacon.x + Math.cos(angle) * radius, 80, FIELD.width - 80);
      const y = clamp(state.beacon.y + Math.sin(angle) * radius * 0.9, 90, FIELD.height - 90);
      const roll = random();
      const kind = roll < 0.52 ? PLOT_KIND.reed : roll < 0.8 ? PLOT_KIND.berry : PLOT_KIND.stone;
      plots.push({ x, y, kind, grown: true, regrow: 0, sway: random() * Math.PI * 2, seed: random() });
    }
  }

  function spawnCreature(kind, x, y) {
    const spec = CREATURE[kind];
    creatures.push({
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      health: spec.health,
      radius: spec.radius,
      speed: spec.speed,
      contact: spec.contact,
      color: spec.color,
      points: spec.points,
      name: spec.name,
      wander: random() * Math.PI * 2,
      hit: 0,
      life: 0,
      glow: 0,
    });
  }

  function reset() {
    keeper.x = FIELD.width / 2;
    keeper.y = FIELD.height / 2 + 150;
    keeper.vx = 0;
    keeper.vy = 0;
    keeper.facing = -Math.PI / 2;
    keeper.health = PLAYER.maxHealth;
    keeper.hunger = PLAYER.maxHunger;
    keeper.invulnerable = 0;
    keeper.attackTimer = 0;
    keeper.pokeTimer = 0;
    keeper.sprinting = false;
    keeper.swing = 0;
    keeper.hurtFlash = 0;
    keeper.lamp = PLAYER.lampRadius;
    for (const key of Object.keys(inventory)) inventory[key] = 0;
    inventory.reeds = 3;
    inventory.poultices = 1;
    structures.length = 0;
    creatures.length = 0;
    particles.length = 0;
    floating.length = 0;
    state.clock = 18;
    state.phase = 'day';
    state.night = false;
    state.threat = 0;
    state.threatGlow = 0;
    state.storm = 0;
    state.score = 0;
    state.kills = 0;
    state.grazed = 0;
    state.gathered = 0;
    state.built = 0;
    state.crafted = 0;
    state.structuresBuilt = 0;
    state.nightWave = 0;
    state.won = false;
    state.lost = false;
    state.message = 'The vale wakes green. Gather smoky reeds before the dark walks.';
    state.messageTimer = 7;
    seedPlots(16);
    structures.push(makeStructure(STRUCT.wardstone, state.beacon.x - 60, state.beacon.y + 260));
  }

  function pushMessage(text) {
    state.message = text;
    state.messageTimer = Math.max(state.messageTimer, 4.2);
  }

  function float(text, x, y, colour) {
    floating.push({ text, x, y, life: 1, max: 1, colour });
  }

  function sparkle(x, y, colour, count) {
    for (let index = 0; index < count; index += 1) {
      const angle = random() * Math.PI * 2;
      const speed = 30 + random() * 90;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        life: 0.4 + random() * 0.6,
        max: 1,
        colour,
      });
    }
  }

  reset();

  return {
    state,
    keeper,
    inventory,
    plots,
    structures,
    creatures,
    particles,
    floating,
    random,
    reset,
    makeStructure,
    seedPlots,
    spawnCreature,
    float,
    sparkle,
    pushMessage,
  };
}
