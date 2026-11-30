// The creatures of the vale and their minds: what walks in when the dark falls, how each one chooses
// to move, how light and warded ground turn them, and what remains when a blow lands. A moth drifts to
// the nearest lamp, a stalker hunts the keeper straight, a wisp circles and lures, a holler lumbers and
// shrugs off more harm. Nothing here draws; render.js reads the same records.
import { FIELD } from './config.js';
import { clamp, dist2, litAt, phaseOf } from './world.js';

const PACK_OF_DUSK = ['moth', 'moth', 'wisp', 'stalker'];
const PACK_OF_DEEP = ['stalker', 'stalker', 'holler', 'moth', 'wisp', 'wisp'];

function edgePoint(random, side) {
  const m = 26;
  if (side === 0) return { x: m + random() * (FIELD.width - m * 2), y: -m };
  if (side === 1) return { x: FIELD.width + m, y: m + random() * (FIELD.height - m * 2) };
  if (side === 2) return { x: m + random() * (FIELD.width - m * 2), y: FIELD.height + m };
  return { x: -m, y: m + random() * (FIELD.height - m * 2) };
}

/** Walk in a pack just as dusk ends, and a larger one at deep night. simulation.js calls this once per wave. */
export function spawnNightPack(world) {
  const kinds = world.state.nightWave >= 1 ? PACK_OF_DEEP : PACK_OF_DUSK;
  for (const kind of kinds) {
    const side = Math.floor(world.random() * 4);
    const point = edgePoint(world.random, side);
    world.spawnCreature(kind, point.x, point.y);
  }
  return kinds.length;
}

/** Turn a creature's heading toward a point by at most `turn` radians this tick. */
function approach(creature, targetX, targetY, turn) {
  const wanted = Math.atan2(targetY - creature.y, targetX - creature.x);
  let delta = wanted - creature.wander;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  creature.wander += clamp(delta, -turn, turn);
}

/** Step every creature one tick: choose a heading by kind and light, then move it; fire slows the dark. */
export function moveCreatures(world, dt) {
  const keeper = world.keeper;
  const night = phaseOf(world.state.clock) === 'night' || phaseOf(world.state.clock) === 'dusk';
  for (const creature of world.creatures) {
    creature.life += dt;
    creature.hit = Math.max(0, creature.hit - dt);
    creature.glow = Math.max(0, creature.glow - dt);
    const toKeeper = dist2(creature.x, creature.y, keeper.x, keeper.y);
    const lit = litAt(world, creature.x, creature.y);
    if (creature.kind === 'moth' || creature.kind === 'wisp') {
      let targetX = keeper.x;
      let targetY = keeper.y;
      let best = toKeeper;
      for (const structure of world.structures) {
        if (structure.health <= 0 || structure.light <= 0) continue;
        const d = dist2(creature.x, creature.y, structure.x, structure.y);
        if (d < best) {
          best = d;
          targetX = structure.x;
          targetY = structure.y;
        }
      }
      approach(creature, targetX, targetY + Math.sin(creature.life * 3) * 18, 2.4 * dt);
    } else if (creature.kind === 'stalker') {
      if (!lit) approach(creature, keeper.x, keeper.y, 3.2 * dt);
    } else if (lit && lit.kind === 'pyre') {
      approach(creature, creature.x - 40, creature.y - 40, 1.6 * dt);
    } else {
      approach(creature, keeper.x, keeper.y, 1.4 * dt);
    }
    let speed = creature.speed;
    if (lit) speed *= creature.kind === 'holler' ? 0.55 : 0.3;
    creature.vx = Math.cos(creature.wander) * speed;
    creature.vy = Math.sin(creature.wander) * speed;
    creature.x += creature.vx * dt;
    creature.y += creature.vy * dt;
    creature.x = clamp(creature.x, -40, FIELD.width + 40);
    creature.y = clamp(creature.y, -40, FIELD.height + 40);
  }
}
