// The deterministic scenes behind ?shot=day|night|craft|gather. Each one composes the real world from a
// fixed seed (clock, inventory, structures raised by the real build rule, a pack placed at the tree line),
// then plays a short burst of the real rules forward so fires flicker, motes drift and the dark walks
// nearer: the frame is what a moment of a real game looks like, and the same seed always gives it. The
// pilot below only reads the world and returns a command; main.js runs it through simulation.step.
import { BEACON, FIELD } from './config.js';
import { STRUCT } from './world.js';
import { placeStructure } from './craft.js';

/** Shortest distance to any finished structure or creature: where a good screenshot wants the danger. */
function spawnAt(world, kind, x, y) {
  world.spawnCreature(kind, x, y);
}

/** A pyre or wardstone at (x, y), built through the real placeStructure rule if the stock allows, else planted. */
function raise(world, kind, x, y) {
  const recipe = kind === STRUCT.pyre ? 'pyre' : 'wardstone';
  const stock = { reeds: world.inventory.reeds, stones: world.inventory.stones };
  world.inventory.reeds = kind === STRUCT.pyre ? 5 : 5;
  world.inventory.stones = kind === STRUCT.pyre ? 1 : 4;
  world.keeper.x = x;
  world.keeper.y = y;
  placeStructure(world, recipe);
  world.inventory.reeds = stock.reeds;
  world.inventory.stones = stock.stones;
}

function stock(world) {
  world.inventory.reeds = 14;
  world.inventory.stones = 6;
  world.inventory.berries = 5;
  world.inventory.torches = 1;
  world.inventory.blades = 1;
  world.inventory.poultices = 2;
}

/** Set the keeper somewhere on the vale, clear any creatures, and tick the world so nothing is stale. */
function placeKeeper(world, x, y, facing) {
  world.creatures.length = 0;
  world.keeper.x = x;
  world.keeper.y = y;
  world.keeper.facing = facing;
  world.keeper.health = Math.min(world.keeper.health, 72);
  world.keeper.hunger = 58;
}

export function stageShot(world, simulation, scene, clock) {
  world.reset();
  stock(world);

  if (scene === 'day') {
    world.state.clock = clock;
    raise(world, STRUCT.pyre, BEACON.x - 150, BEACON.y + 70);
    raise(world, STRUCT.wardstone, BEACON.x + 170, BEACON.y + 150);
    placeKeeper(world, BEACON.x - 205, BEACON.y + 190, -0.6);
    spawnAt(world, 'stalker', BEACON.x + 360, BEACON.y - 30);
    spawnAt(world, 'moth', BEACON.x + 270, BEACON.y - 120);
    spawnAt(world, 'wisp', BEACON.x - 300, BEACON.y - 150);
    return 130;
  }
  if (scene === 'night') {
    world.state.clock = clock;
    raise(world, STRUCT.pyre, BEACON.x - 90, BEACON.y + 40);
    raise(world, STRUCT.wardstone, BEACON.x - 30, BEACON.y - 90);
    placeKeeper(world, BEACON.x - 120, BEACON.y + 30, 0.4);
    spawnAt(world, 'stalker', BEACON.x + 90, BEACON.y + 40);
    spawnAt(world, 'stalker', BEACON.x + 40, BEACON.y - 70);
    spawnAt(world, 'holler', BEACON.x - 10, BEACON.y - 130);
    spawnAt(world, 'moth', BEACON.x + 120, BEACON.y - 20);
    spawnAt(world, 'wisp', BEACON.x - 160, BEACON.y - 90);
    return 60;
  }
  if (scene === 'craft') {
    world.state.clock = clock;
    raise(world, STRUCT.pyre, BEACON.x - 120, BEACON.y + 60);
    raise(world, STRUCT.pyre, BEACON.x + 30, BEACON.y - 20);
    raise(world, STRUCT.wardstone, BEACON.x - 40, BEACON.y + 150);
    placeKeeper(world, BEACON.x - 110, BEACON.y + 90, -1.2);
    world.inventory.reeds = 9;
    world.inventory.stones = 4;
    world.inventory.berries = 3;
    world.inventory.torches = 1;
    world.inventory.blades = 1;
    spawnAt(world, 'moth', BEACON.x + 120, BEACON.y - 60);
    spawnAt(world, 'wisp', BEACON.x + 60, BEACON.y + 110);
    return 90;
  }
  // gather
  world.state.clock = clock;
  raise(world, STRUCT.pyre, BEACON.x + 190, BEACON.y - 150);
  placeKeeper(world, BEACON.x - 150, BEACON.y + 120, -0.4);
  world.inventory.reeds = 7;
  world.inventory.stones = 3;
  world.inventory.berries = 4;
  // ripen a little ring of plots around the keeper so gathering reads at a glance
  for (let index = 0; index < world.plots.length; index += 1) {
    const plot = world.plots[index];
    const d = Math.hypot(plot.x - world.keeper.x, plot.y - world.keeper.y);
    if (d < 150) plot.grown = true;
  }
  spawnAt(world, 'wisp', FIELD.width - 90, 90);
  return 120;
}

/** A single autopilot command for the scene; null means "stand still". */
export function makePilot(scene) {
  return () => ({ dirX: 0, dirY: 0 });
}
