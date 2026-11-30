// Crafting, building and using what is gathered. Every recipe spends one stack to make another, so a
// full inventory is always a choice; building places a light or a ward ring on the ground; a poultice
// trades berries and reeds for health and a little hunger back steps from starvation. Pure functions on
// the world's records, so the renderer can show exactly what is possible before a key is pressed.
import { CRAFT, PLAYER } from './config.js';
import { STRUCT } from './world.js';

/** Keys the inventory must hold for a recipe, as [{ item, need }]. */
export function recipeCost(name) {
  const recipe = CRAFT[name];
  const cost = [];
  if (recipe.reeds) cost.push({ item: 'reeds', need: recipe.reeds });
  if (recipe.stones) cost.push({ item: 'stones', need: recipe.stones });
  if (recipe.berries) cost.push({ item: 'berries', need: recipe.berries });
  return cost;
}

/** Can the inventory pay this recipe's cost right now? */
export function canCraft(inventory, name) {
  return recipeCost(name).every((line) => (inventory[line.item] ?? 0) >= line.need);
}

/** Spend the cost and add the result to the inventory; returns true only if it could pay. */
export function craft(world, name) {
  const inventory = world.inventory;
  if (!canCraft(inventory, name)) return false;
  for (const line of recipeCost(name)) inventory[line.item] -= line.need;
  if (name === 'torch') inventory.torches += 1;
  else if (name === 'blade') inventory.blades += 1;
  else if (name === 'poultice') inventory.poultices += 1;
  world.state.crafted += 1;
  return true;
}

/** Eat a poultice: mend health and sate hunger. Spends one item to save two resources. */
export function applyPoultice(world) {
  const inventory = world.inventory;
  if (inventory.poultices <= 0) return false;
  inventory.poultices -= 1;
  const keeper = world.keeper;
  keeper.health = Math.min(PLAYER.maxHealth, keeper.health + 34);
  keeper.hunger = Math.min(PLAYER.maxHunger, keeper.hunger + 18);
  world.float('+mend', keeper.x, keeper.y - 22, '#9fe7a4');
  world.sparkle(keeper.x, keeper.y, '#9fe7a4', 10);
  return true;
}

/** Build a pyre (light ring) or wardstone (shelter ring) just in front of the keeper. */
export function placeStructure(world, name) {
  const recipe = CRAFT[name];
  if (recipe === undefined || !canCraft(world.inventory, name)) return false;
  for (const line of recipeCost(name)) world.inventory[line.item] -= line.need;
  const keeper = world.keeper;
  const x = keeper.x + Math.cos(keeper.facing) * 30;
  const y = keeper.y + Math.sin(keeper.facing) * 30;
  const kind = name === 'pyre' ? STRUCT.pyre : STRUCT.wardstone;
  world.structures.push(world.makeStructure(kind, x, y));
  world.state.built += 1;
  world.state.structuresBuilt += 1;
  world.float(name === 'pyre' ? 'pyre lit' : 'ward raised', x, y - 26, '#ffb072');
  world.sparkle(x, y, name === 'pyre' ? '#ffb072' : '#bfe3ff', 18);
  return true;
}

/** A weapon blow: hits creatures inside the arc in front of the keeper. Returns the kills this tick. */
export function resolveAttack(world) {
  const keeper = world.keeper;
  const range = PLAYER.attackRange;
  const half = PLAYER.attackArc / 2;
  const damage = world.inventory.blades > 0 ? 3 : 2;
  const killed = [];
  for (const creature of world.creatures) {
    if (creature.health <= 0) continue;
    const dx = creature.x - keeper.x;
    const dy = creature.y - keeper.y;
    const d = Math.hypot(dx, dy);
    if (d > range + creature.radius) continue;
    let angle = Math.atan2(dy, dx) - keeper.facing;
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    if (Math.abs(angle) > half) continue;
    creature.health -= damage;
    creature.hit = 0.25;
    if (creature.health <= 0) {
      creature.health = 0;
      killed.push(creature);
    }
  }
  return killed;
}
