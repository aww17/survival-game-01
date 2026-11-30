// One fixed tick of the vale: the keeper moves and the beacon drains, plots regrow, the day-night clock turns
// and decides when the dark walks, creatures are moved and their contacts answered, and every light and ward
// is fed. It returns the event bits for the tick so main.js can make noise and change screens, while the world
// itself never learns that a screen exists.
import { BEACON, DAY_SECONDS, FIELD, PLAYER } from './config.js';
import { spawnNightPack, moveCreatures } from './creatures.js';
import { placeStructure, resolveAttack, applyPoultice, craft } from './craft.js';
import {
  EVENT_BUILT, EVENT_CRAFTED, EVENT_DAWN, EVENT_DUSK, EVENT_EATEN, EVENT_FELL, EVENT_GATHERED,
  EVENT_HURT, EVENT_KILL, EVENT_THREAT, STRUCT, dist2, litAt, phaseOf, dayPhase,
} from './world.js';

const DEEP_AT = 0.82;

export function createSimulation(world) {
  const keeper = world.keeper;
  const state = world.state;
  const inventory = world.inventory;
  let lastPhase = 'day';
  
  function atBeacon(x, y) {
    return Math.hypot(x - BEACON.x, y - BEACON.y) < BEACON.radius;
  }

  function hurt(amount) {
    if (keeper.invulnerable > 0) return 0;
    keeper.health = Math.max(0, keeper.health - amount);
    keeper.invulnerable = PLAYER.invulnerable;
    keeper.hurtFlash = 1;
    return EVENT_HURT;
  }

  function gatherNear() {
    let reach = 56 * 56;
    let best = null;
    for (const plot of world.plots) {
      if (!plot.grown) continue;
      const d = dist2(keeper.x, keeper.y, plot.x, plot.y);
      if (d < reach) {
        reach = d;
        best = plot;
      }
    }
    if (best === null) return 0;
    best.grown = false;
    best.regrow = best.kind === 'reed' ? 5.5 : best.kind === 'berry' ? 8.0 : 12.0;
    state.gathered += 1;
    state.score += 1;
    state.threatGlow = 0.5;
    if (best.kind === 'stone') {
      inventory.stones += 1;
      world.float('+stone', best.x, best.y - 8, '#d9d2bf');
    } else if (best.kind === 'berry') {
      inventory.reeds += 1;
      inventory.berries += 1;
      world.float('+reed +berry', best.x, best.y - 8, '#f0a07f');
    } else {
      inventory.reeds += 1;
      world.float('+reed', best.x, best.y - 8, '#a9dccb');
    }
    world.sparkle(best.x, best.y, best.kind === 'stone' ? '#d9d2bf' : '#d8fff0', 8);
    return EVENT_GATHERED;
  }

  /** Feed every lit structure: the keeper's lamp (or torches) keeps fire alive; unfed fire dims and dies. */
  function feedLights(dt) {
    const nearBeacon = atBeacon(keeper.x, keeper.y);
    for (const structure of world.structures) {
      if (structure.health <= 0) continue;
      const keeperReach = structure.kind === STRUCT.pyre ? 90 : 80;
      const inReach = dist2(keeper.x, keeper.y, structure.x, structure.y) < keeperReach * keeperReach;
      let feeding = inReach || nearBeacon ? 1 : 0;
      if (state.phase === 'night' || state.phase === 'dusk') feeding *= 0.7;
      structure.health = Math.max(0, structure.health - dt * (1.6 - feeding * 1.5));
      if (structure.kind === STRUCT.pyre) {
        structure.light = structure.health > 0 ? 120 + structure.health * 0.9 : 0;
      } else {
        structure.ward = structure.health > 0 ? 120 + structure.health * 0.6 : 0;
      }
    }
    for (let index = world.structures.length - 1; index >= 0; index -= 1) {
      if (world.structures[index].health <= 0) {
        world.float('a light goes out', world.structures[index].x, world.structures[index].y - 18, '#8a8a8a');
        world.structures.splice(index, 1);
      }
    }
  }


  function updateClock(dt, events) {
    state.clock += dt;
    const phase = phaseOf(state.clock);
    state.phase = phase;
    if (phase === 'night' && lastPhase !== 'night') {
      state.night = true;
      state.threatGlow = 1;
      state.nightWave = 1;
      spawnNightPack(world);
      world.pushMessage('The Gloam walks. Stand in fire, or run with your lamp.');
      events |= EVENT_DUSK;
    } else if (phase === 'night' && state.nightWave === 1 && dayPhase(state.clock) > DEEP_AT) {
      state.nightWave = 2;
      spawnNightPack(world);
      events |= EVENT_THREAT;
    } else if (phase === 'dawn' && lastPhase === 'night') {
      state.night = false;
      world.creatures.length = 0;
      keeper.health = Math.min(PLAYER.maxHealth, keeper.health + 8);
      world.pushMessage('Dawn. The things of the dark smoke away.');
      events |= EVENT_DAWN;
    }
    lastPhase = phase;
  }

  function resolveContacts(dt, events) {
    for (const creature of world.creatures) {
      if (creature.health <= 0 || creature.hit > 0) continue;
      const d = Math.hypot(creature.x - keeper.x, creature.y - keeper.y);
      if (d < creature.radius + PLAYER.radius) {
        if (litAt(world, creature.x, creature.y)) {
          world.float('turned by fire', creature.x, creature.y - 14, '#ffcf9e');
          creature.hit = 0.6;
          world.sparkle(creature.x, creature.y, '#ffcf9e', 6);
          continue;
        }
        events |= hurt(creature.contact);
        keeper.hunger = Math.max(0, keeper.hunger - 1.5);
      }
    }
  }

  function cleanupDead() {
    for (let index = world.creatures.length - 1; index >= 0; index -= 1) {
      const creature = world.creatures[index];
      if (creature.health > 0) continue;
      state.kills += 1;
      state.score += creature.points;
      world.float('+' + creature.points, creature.x, creature.y - 10, '#ffb072');
      world.sparkle(creature.x, creature.y, creature.color, 12);
      world.creatures.splice(index, 1);
    }
  }

  /**
   * Advance the whole vale one fixed tick: dirX/dirY steering, sprint, and `pressed`, the one-shot
   * edges (gather, buildPyre, buildWardstone, craftTorch, craftBlade, craftPoultice, craftWardstone).
   */
  function step(dt, command) {
    let events = 0;
    const { dirX, dirY, sprint, pressed } = command;

    if (!state.lost) {
      const speed = PLAYER.speed * (sprint ? PLAYER.sprint : 1);
      keeper.vx = dirX * speed;
      keeper.vy = dirY * speed;
      if (dirX !== 0 || dirY !== 0) keeper.facing = Math.atan2(dirY, dirX);
      keeper.x = Math.max(26, Math.min(FIELD.width - 26, keeper.x + keeper.vx * dt));
      keeper.y = Math.max(26, Math.min(FIELD.height - 26, keeper.y + keeper.vy * dt));
      keeper.sprinting = sprint;
    } else {
      keeper.vx = 0;
      keeper.vy = 0;
    }

    keeper.invulnerable = Math.max(0, keeper.invulnerable - dt);
    keeper.attackTimer = Math.max(0, keeper.attackTimer - dt);
    keeper.pokeTimer = Math.max(0, keeper.pokeTimer - dt);
    keeper.swing = Math.max(0, keeper.swing - dt * 3);
    keeper.hurtFlash = Math.max(0, keeper.hurtFlash - dt * 2);
    if (state.messageTimer > 0) state.messageTimer = Math.max(0, state.messageTimer - dt);

    const nearBeacon = atBeacon(keeper.x, keeper.y);
    const drain = (PLAYER.hungerDrain + (keeper.sprinting && (dirX !== 0 || dirY !== 0) ? PLAYER.sprintDrain : 0)) * (nearBeacon ? 0.35 : 1);
    keeper.hunger = Math.max(0, keeper.hunger - drain * dt);

    for (const plot of world.plots) {
      if (plot.grown) continue;
      plot.regrow -= dt;
      if (plot.regrow <= 0) plot.grown = true;
    }

    if (command.gatherOnly || (pressed && pressed.has('gather')) || command.gather) events |= gatherNear();
    if (pressed && pressed.has('buildPyre') && !state.lost) {
      if (placeStructure(world, 'pyre')) events |= EVENT_BUILT;
      else world.pushMessage('Not enough smoky reeds and pale stones for a pyre.');
    }
    if (pressed && pressed.has('buildWardstone') && !state.lost) {
      if (placeStructure(world, 'wardstone')) events |= EVENT_BUILT;
      else world.pushMessage('Not enough smoky reeds, pale stones or dust for a wardstone.');
    }
    if (pressed && pressed.has('craftTorch') && !state.lost) events |= craftRecipe('torch');
    if (pressed && pressed.has('craftBlade') && !state.lost) events |= craftRecipe('blade');
    if (pressed && pressed.has('craftPoultice') && !state.lost) events |= craftRecipe('poultice');
    if (pressed && pressed.has('craftWardstone') && !state.lost) events |= craftRecipe('wardstone');
    if (command.eat && !state.lost) {
      if (applyPoultice(world)) events |= EVENT_EATEN;
    }
    if (command.attack && !state.lost) {
      keeper.swing = 1;
      const killed = resolveAttack(world);
      for (const creature of killed) {
        creature.hit = 0.25;
      }
      if (killed.length > 0) events |= EVENT_KILL;
    }

    updateClock(dt, events);
    feedLights(dt);
    moveCreatures(world, dt);
    resolveContacts(dt, events);
    cleanupDead();

    state.threatGlow = Math.max(0, state.threatGlow - dt * 1.1);
    state.threat = Math.min(1, world.creatures.length / 4);
    keeper.lamp = nearBeacon ? PLAYER.lampRadiusNight : (state.night ? PLAYER.lampRadiusNight : PLAYER.lampRadius);
    if (keeper.health <= 0 && !state.lost) {
      state.lost = true;
      events |= EVENT_FELL;
    }
    return events;
  }

  function craftRecipe(name) {
    if (craft(world, name)) return EVENT_CRAFTED;
    return 0;
  }

  function resetSim() {
    lastPhase = 'day';
  }

  return { step, resetSim, craft: (name) => (craft(world, name) ? EVENT_CRAFTED : 0), gather: gatherNear };
}

