// Drawing only: the vale's state and screen in, pixels out. The 1280x720 field is scaled to fit the
// window and centred. Every pixel of the field is top-down ground seen from above: a mossy loam vale
// with soft blotches and grass strokes spread evenly across it, tinted by the turning day so it reads
// noon-green, then warm dusk, then a dark cold blue-green night, then a muted dawn. Mist drifts low over
// that ground, a lonely beacon at the middle throws warm wind-light, and the keeper's wick-lamp is
// carried by hand. The whole HUD is drawn in the world's own palette and shapes, so the readouts and the
// vale read as one picture. No animation is stored: every frame is painted from the world the simulation
// handed over.
import { FIELD, FONT, PALETTE, PLAYER } from './config.js';
import { dayPhase } from './world.js';

// The vale's own ground colours, one per stretch of the day. The beacon's light and the gathered things
// sit on top of these; the ground only changes its tint as the day turns.
const GROUND = {
  day: { base: '#4d6350', lit: '#6d8a66', dark: '#33422f' },
  dusk: { base: '#6a5648', lit: '#8f7360', dark: '#45362f' },
  night: { base: '#1b2a31', lit: '#2b4147', dark: '#111c24' },
  dawn: { base: '#4b5d58', lit: '#6b8179', dark: '#34433f' },
};

const TAU = Math.PI * 2;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(lerp((pa >> 16) & 255, (pb >> 16) & 255, t));
  const g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, t));
  const bl = Math.round(lerp(pa & 255, pb & 255, t));
  return `rgb(${r},${g},${bl})`;
}

// The day phase drives how the ground is tinted: base, lit and dark are all soil colours, and the
// darkness/light weights running beside them time the night veil and the warm fire-light over the soil.
function groundTone(clock) {
  const p = dayPhase(clock);
  let from = GROUND.day;
  let to = GROUND.day;
  let t = 0;
  if (p < 0.08) {
    from = GROUND.dawn;
    to = GROUND.day;
    t = p / 0.08;
  } else if (p >= 0.5 && p < 0.6) {
    from = GROUND.day;
    to = GROUND.dusk;
    t = (p - 0.5) / 0.1;
  } else if (p >= 0.6 && p < 0.7) {
    from = GROUND.dusk;
    to = GROUND.night;
    t = (p - 0.6) / 0.1;
  } else if (p >= 0.7 && p < 0.9) {
    from = GROUND.night;
    to = GROUND.night;
    t = 0;
  } else if (p >= 0.9) {
    from = GROUND.night;
    to = GROUND.dawn;
    t = (p - 0.9) / 0.1;
  }
  return {
    base: mixHex(from.base, to.base, t),
    lit: mixHex(from.lit, to.lit, t),
    dark: mixHex(from.dark, to.dark, t),
    darkness: p < 0.5 ? 0 : p < 0.6 ? (p - 0.5) / 0.1 : p < 0.9 ? 1 : 1 - (p - 0.9) / 0.1,
    light: p < 0.5 ? 1 : p < 0.6 ? 1 - (p - 0.5) / 0.1 : p < 0.9 ? 0 : (p - 0.9) / 0.1,
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Emberfall Vale needs a 2D canvas');

  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    return { scale: view.scale, x: view.x, y: view.y };
  }

  function glow(x, y, radius, inner, outer, strength) {
    const g = context.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, inner);
    g.addColorStop(0.55, outer);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    context.save();
    context.globalCompositeOperation = 'lighter';
    context.globalAlpha = strength;
    context.fillStyle = g;
    context.beginPath();
    context.arc(x, y, radius, 0, TAU);
    context.fill();
    context.restore();
  }

  function text(value, x, y, size, colour, align, weight) {
    context.font = `${weight || 600} ${size}px ${FONT}`;
    context.fillStyle = colour;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function rounded(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.lineTo(x + w - r, y);
    context.quadraticCurveTo(x + w, y, x + w, y + r);
    context.lineTo(x + w, y + h - r);
    context.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    context.lineTo(x + r, y + h);
    context.quadraticCurveTo(x, y + h, x, y + h - r);
    context.lineTo(x, y + r);
    context.quadraticCurveTo(x, y, x + r, y);
    context.closePath();
  }

  function panel(x, y, w, h, alpha) {
    context.fillStyle = `rgba(15,19,25,${alpha})`;
    rounded(x, y, w, h, 12);
    context.fill();
    context.strokeStyle = 'rgba(255,225,180,0.22)';
    context.lineWidth = 2;
    rounded(x, y, w, h, 12);
    context.stroke();
  }

  function bar(x, y, w, h, frac, fill, back) {
    context.fillStyle = back;
    context.fillRect(x, y, w, h);
    context.fillStyle = fill;
    context.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  }

  // A varnished, deterministic hash: same cell always gets the same blotch, so the ground never crawls.
  function cellNoise(cx, cy) {
    const n = Math.sin(cx * 127.1 + cy * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }

  // The whole ground, top-down and edge to edge: the base loam, then a lattice of soft darker and
  // lighter patches scattered evenly over all 1280x720, then grass strokes everywhere too, then drifting
  // spores that sit just above the soil. Every shape is flat under the eye, so the field reads as one
  // unbroken floor of the vale wherever the eye falls.
  function drawMoors(tone, clock) {
    context.fillStyle = tone.base;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    const cell = 74;
    const cols = Math.ceil(FIELD.width / cell) + 1;
    const rows = Math.ceil(FIELD.height / cell) + 1;
    for (let gy = -1; gy < rows; gy += 1) {
      for (let gx = -1; gx < cols; gx += 1) {
        const h = cellNoise(gx + 0.5, gy + 0.5);
        const px = gx * cell + cell * 0.5 + (h - 0.5) * cell;
        const py = gy * cell + cell * 0.5 + (cellNoise(gy + 0.5, gx + 3.3) - 0.5) * cell;
        const rad = cell * (0.32 + h * 0.5);
        context.fillStyle = h > 0.52 ? tone.lit : tone.dark;
        context.globalAlpha = 0.06 + Math.abs(h - 0.5) * 0.14;
        context.beginPath();
        context.arc(px, py, rad, 0, TAU);
        context.fill();
      }
    }
    context.globalAlpha = 1;

    context.strokeStyle = 'rgba(220,235,205,0.08)';
    context.lineWidth = 2;
    for (let index = 0; index < 170; index += 1) {
      const gx = ((index * 149) % 1279) + (index % 7) * 3;
      const gy = ((index * 211) % 716) + 2;
      context.beginPath();
      context.moveTo(gx, gy);
      context.lineTo(gx - 4, gy - 9);
      context.moveTo(gx, gy);
      context.lineTo(gx + 5, gy - 7);
      context.stroke();
    }

    for (let index = 0; index < 42; index += 1) {
      const t = clock * 0.12 + index * 0.137;
      const mx = (Math.sin(t) * 0.5 + 0.5) * FIELD.width;
      const my = (Math.cos(t * 0.7 + clock + index) * 0.5 + 0.5) * FIELD.height;
      context.fillStyle = `rgba(255,240,200,${0.05 + 0.06 * tone.light})`;
      context.beginPath();
      context.arc(mx, my, 1.5 + (index % 3), 0, TAU);
      context.fill();
    }
  }

  function drawPlots(clock, plots) {
    for (const plot of plots) {
      if (!plot.grown) {
        context.fillStyle = 'rgba(28,34,28,0.55)';
        context.beginPath();
        context.arc(plot.x, plot.y, 9, 0, TAU);
        context.fill();
        continue;
      }
      const s = Math.sin(plot.sway + clock * 2) * 3;
      if (plot.kind === 'reed') {
        context.strokeStyle = PALETTE.reed;
        context.lineWidth = 3;
        for (let blade = -1; blade <= 1; blade += 1) {
          context.beginPath();
          context.moveTo(plot.x + blade * 5, plot.y + 10);
          context.quadraticCurveTo(plot.x + blade * 12 + s, plot.y - 14, plot.x + blade * 20 + s * 2, plot.y - 30);
          context.stroke();
        }
        context.fillStyle = 'rgba(216,255,240,0.4)';
        context.beginPath();
        context.ellipse(plot.x, plot.y + 8, 18, 6, 0, 0, TAU);
        context.fill();
      } else if (plot.kind === 'berry') {
        context.strokeStyle = '#4c6b4f';
        context.lineWidth = 3;
        context.beginPath();
        context.arc(plot.x, plot.y, 14, 0, TAU);
        context.stroke();
        for (let berry = 0; berry < 5; berry += 1) {
          const bx = plot.x + Math.cos(berry * 2.1 + plot.seed) * 11;
          const by = plot.y + Math.sin(berry * 1.7 + plot.seed) * 10;
          context.fillStyle = PALETTE.berry;
          context.beginPath();
          context.arc(bx + s * 0.3, by, 4, 0, TAU);
          context.fill();
        }
      } else {
        context.fillStyle = PALETTE.stone;
        context.beginPath();
        context.ellipse(plot.x, plot.y, 13, 9, plot.seed * 6, 0, TAU);
        context.fill();
        context.fillStyle = '#9b9480';
        context.beginPath();
        context.ellipse(plot.x + 3, plot.y + 2, 8, 5, plot.seed * 6, 0, TAU);
        context.fill();
      }
    }
  }

  function drawBeacon(state, clock) {
    const x = state.beacon.x;
    const y = state.beacon.y;
    glow(x, y, 230, 'rgba(255,170,90,0.44)', 'rgba(255,120,50,0.1)', 0.9);
    context.fillStyle = '#5a5449';
    context.beginPath();
    context.ellipse(x, y + 12, 46, 18, 0, 0, TAU);
    context.fill();
    context.fillStyle = '#6e675a';
    context.beginPath();
    context.ellipse(x, y + 8, 40, 15, 0, 0, TAU);
    context.fill();
    const flick = Math.sin(clock * 9) * 3 + Math.sin(clock * 5.3) * 2;
    for (const tongue of [-1, 0, 1]) {
      context.fillStyle = tongue === 0 ? 'rgba(255,236,170,0.95)' : 'rgba(255,150,70,0.8)';
      context.beginPath();
      context.moveTo(x + tongue * 9, y + 6);
      context.quadraticCurveTo(x + tongue * 16 + flick, y - 26, x + tongue * 10, y - 48 - Math.abs(tongue) * 8);
      context.quadraticCurveTo(x + tongue * 4 - flick, y - 24, x + tongue * 5, y + 6);
      context.fill();
    }
    context.fillStyle = 'rgba(255,244,200,0.9)';
    context.beginPath();
    context.ellipse(x, y - 18, 8, 14, 0, 0, TAU);
    context.fill();
  }

  function drawStructures(structures, clock) {
    for (const structure of structures) {
      const pulse = 0.6 + Math.sin(clock * 5 + structure.wobble) * 0.12;
      if (structure.kind === 'pyre') {
        glow(structure.x, structure.y, structure.light, 'rgba(255,180,95,0.5)', 'rgba(255,140,60,0.14)', 0.7);
        context.fillStyle = 'rgba(0,0,0,0.24)';
        context.beginPath();
        context.ellipse(structure.x, structure.y + 14, 26, 10, 0, 0, TAU);
        context.fill();
        context.fillStyle = '#3d4038';
        for (let log = 0; log < 4; log += 1) {
          context.beginPath();
          context.ellipse(structure.x + Math.cos(log * 1.6) * 12, structure.y + 6 + Math.sin(log * 1.6) * 7, 12, 5, log, 0, TAU);
          context.fill();
        }
        const h = 22 + pulse * 12;
        context.fillStyle = 'rgba(255,190,90,0.92)';
        context.beginPath();
        context.moveTo(structure.x - 6, structure.y + 2);
        context.quadraticCurveTo(structure.x, structure.y - h, structure.x + 6, structure.y + 2);
        context.fill();
        context.fillStyle = 'rgba(255,244,200,0.9)';
        context.beginPath();
        context.moveTo(structure.x - 3, structure.y);
        context.quadraticCurveTo(structure.x + 1, structure.y - h * 0.6, structure.x + 3, structure.y);
        context.fill();
      } else {
        context.save();
        context.strokeStyle = `rgba(190,225,255,${0.22 + pulse * 0.16})`;
        context.lineWidth = 3;
        context.setLineDash([10, 12]);
        context.beginPath();
        context.arc(structure.x, structure.y, structure.ward, 0, TAU);
        context.stroke();
        context.restore();
        context.fillStyle = 'rgba(0,0,0,0.24)';
        context.beginPath();
        context.ellipse(structure.x + 1, structure.y + 8, 15, 6, 0, 0, TAU);
        context.fill();
        context.fillStyle = '#8f9aa8';
        context.beginPath();
        context.moveTo(structure.x - 12, structure.y + 6);
        context.lineTo(structure.x - 4, structure.y - 34);
        context.lineTo(structure.x + 9, structure.y - 30);
        context.lineTo(structure.x + 13, structure.y + 6);
        context.closePath();
        context.fill();
        context.fillStyle = '#b7d4ec';
        context.beginPath();
        context.arc(structure.x + 1, structure.y - 20, 4, 0, TAU);
        context.fill();
      }
    }
  }

  function flashing(hit, base) {
    return hit ? '#ffd9e6' : base;
  }

  function drawCreatures(creatures, clock) {
    for (const creature of creatures) {
      const bob = Math.sin(clock * 4 + creature.wander) * 2;
      const x = creature.x;
      const y = creature.y + bob;
      const flash = creature.hit > 0;
      if (creature.kind === 'moth') {
        context.fillStyle = 'rgba(216,200,232,0.85)';
        for (const side of [-1, 1]) {
          context.beginPath();
          context.ellipse(x + side * 9, y - 2, 9, 6, side * 0.6 + Math.sin(clock * 18) * 0.2, 0, TAU);
          context.fill();
        }
        context.fillStyle = flashing(flash, '#5c5470');
        context.beginPath();
        context.arc(x, y, 4, 0, TAU);
        context.fill();
      } else if (creature.kind === 'stalker') {
        context.fillStyle = flash ? '#f4b0c9' : '#5c2450';
        context.beginPath();
        context.ellipse(x, y + 6, 13, 15, 0, 0, TAU);
        context.fill();
        context.fillStyle = flash ? '#f4b0c9' : '#7a2f62';
        context.beginPath();
        context.moveTo(x - 13, y - 6);
        context.quadraticCurveTo(x, y - 30, x + 13, y - 6);
        context.fill();
        context.fillStyle = '#ffd66b';
        context.beginPath();
        context.arc(x - 5, y + 1, 2.4, 0, TAU);
        context.arc(x + 5, y + 1, 2.4, 0, TAU);
        context.fill();
      } else if (creature.kind === 'wisp') {
        glow(x, y, 34, 'rgba(143,211,255,0.55)', 'rgba(143,211,255,0.1)', 0.7);
        context.fillStyle = 'rgba(190,238,255,0.95)';
        context.beginPath();
        context.arc(x, y + Math.sin(clock * 5 + creature.wander) * 3, 7, 0, TAU);
        context.fill();
      } else {
        context.fillStyle = flash ? '#6a4f73' : '#2e2237';
        context.beginPath();
        context.ellipse(x, y + 4, 22, 20, 0, 0, TAU);
        context.fill();
        context.beginPath();
        context.moveTo(x - 22, y + 10);
        context.quadraticCurveTo(x - 38, y - 20, x - 10, y - 18);
        context.fill();
        context.beginPath();
        context.moveTo(x + 22, y + 10);
        context.quadraticCurveTo(x + 38, y - 20, x + 10, y - 18);
        context.fill();
        for (let eye = 0; eye < 5; eye += 1) {
          context.fillStyle = 'rgba(255,150,90,0.9)';
          context.beginPath();
          context.arc(x - 14 + eye * 7, y - 8 + Math.sin(eye * 2 + clock * 2) * 4, 2, 0, TAU);
          context.fill();
        }
      }
    }
  }

  function drawParticles(particles, floating) {
    for (const particle of particles) {
      context.globalAlpha = Math.max(0, Math.min(1, particle.life));
      context.fillStyle = particle.colour;
      context.beginPath();
      context.arc(particle.x, particle.y, 3, 0, TAU);
      context.fill();
    }
    context.globalAlpha = 1;
    context.font = `600 15px ${FONT}`;
    context.textAlign = 'center';
    for (const float of floating) {
      context.globalAlpha = Math.min(1, float.life * 1.4);
      context.fillStyle = float.colour;
      context.fillText(float.text, float.x, float.y - (1 - float.life) * 26);
    }
    context.globalAlpha = 1;
    context.textAlign = 'left';
  }

  function drawKeeper(keeper, clock) {
    const x = keeper.x;
    const y = keeper.y;
    glow(x, y, keeper.lamp, 'rgba(255,190,110,0.34)', 'rgba(255,150,70,0.1)', 0.85);
    context.fillStyle = 'rgba(0,0,0,0.28)';
    context.beginPath();
    context.ellipse(x, y + 12, 13, 6, 0, 0, TAU);
    context.fill();
    const hurt = keeper.hurtFlash > 0.05;
    context.fillStyle = hurt ? '#f2d0c4' : '#4a5a6a';
    context.beginPath();
    context.moveTo(x - 12, y + 12);
    context.quadraticCurveTo(x - 14, y - 8, x, y - 12);
    context.quadraticCurveTo(x + 14, y - 8, x + 12, y + 12);
    context.closePath();
    context.fill();
    context.fillStyle = hurt ? '#ffe6dd' : '#c9b79a';
    context.beginPath();
    context.arc(x, y - 16, 8, 0, TAU);
    context.fill();
    context.fillStyle = '#3d4a58';
    context.beginPath();
    context.arc(x, y - 18, 9, Math.PI, TAU);
    context.fill();
    const lx = x + Math.cos(keeper.facing) * 14;
    const ly = y + Math.sin(keeper.facing) * 14 - 4;
    glow(lx, ly, 30, 'rgba(255,225,150,0.4)', 'rgba(255,180,90,0.2)', 0.9);
    context.fillStyle = '#ffe9a8';
    context.beginPath();
    context.arc(lx, ly, 4 + Math.sin(clock * 10) * 0.7, 0, TAU);
    context.fill();
    if (keeper.swing > 0.02) {
      context.save();
      context.translate(x, y);
      context.rotate(keeper.facing);
      context.strokeStyle = `rgba(255,225,170,${keeper.swing * 0.9})`;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(0, 0, PLAYER.attackRange * 0.9, -0.5, 0.5);
      context.stroke();
      context.restore();
    }
  }

  function drawHud(state, keeper, inventory) {
    // beacon clock: top-left
    panel(16, 14, 252, 74, 0.62);
    text('The Wick Beacon', 30, 38, 15, PALETTE.text, 'left', 700);
    const p = dayPhase(state.clock);
    bar(30, 48, 214, 8, 1 - p, '#c9a86a', '#2a3550');
    const sunX = 30 + (1 - p) * 214;
    context.fillStyle = state.night ? '#bcd2ff' : '#ffd27a';
    context.beginPath();
    context.arc(sunX, 52, 6, 0, TAU);
    context.fill();
    text(state.night ? 'the Gloam holds' : 'the light holds', 30, 78, 13, PALETTE.muted, 'left', 500);

    // health and hunger
    panel(16, 100, 252, 88, 0.62);
    text('Health', 30, 126, 14, PALETTE.text, 'left', 600);
    bar(96, 114, 158, 11, keeper.health / PLAYER.maxHealth, keeper.health > 35 ? '#e0626a' : '#a83a3f', '#2a2530');
    text('Hunger', 30, 158, 14, PALETTE.text, 'left', 600);
    bar(96, 146, 158, 11, keeper.hunger / PLAYER.maxHunger, '#e0a24a', '#2a2530');
    text(`${Math.round(keeper.health)}`, 236, 126, 12, PALETTE.muted, 'left', 600);
    text(`${Math.round(keeper.hunger)}`, 236, 158, 12, PALETTE.muted, 'left', 600);

    // inventory row bottom-left
    panel(16, FIELD.height - 96, 530, 82, 0.62);
    const slots = [
      ['reed', inventory.reeds, PALETTE.reed],
      ['stone', inventory.stones, PALETTE.stone],
      ['berry', inventory.berries, PALETTE.berry],
      ['ember', inventory.torches, '#ffe29a'],
      ['knife', inventory.blades, '#c8d4e0'],
      ['warm', inventory.poultices, '#ffb98a'],
    ];
    slots.forEach((slot, index) => {
      const sx = 32 + index * 86;
      context.fillStyle = 'rgba(255,255,255,0.06)';
      context.fillRect(sx, FIELD.height - 78, 70, 48);
      context.fillStyle = slot[2];
      context.beginPath();
      context.arc(sx + 20, FIELD.height - 56, 9, 0, TAU);
      context.fill();
      text(String(slot[1]), sx + 38, FIELD.height - 48, 16, PALETTE.text, 'left', 700);
      text(slot[0], sx + 6, FIELD.height - 34, 12, PALETTE.muted, 'left', 500);
    });

    // threat meter and message bottom-right
    panel(FIELD.width - 396, FIELD.height - 96, 380, 82, 0.62);
    text('The Gloam', FIELD.width - 380, FIELD.height - 68, 14, PALETTE.text, 'left', 700);
    bar(FIELD.width - 280, FIELD.height - 78, 244, 10, state.threat, '#a4477f', '#2a2530');
    const shortMsg = state.message.length > 64 ? `${state.message.slice(0, 62)}...` : state.message;
    text(shortMsg, FIELD.width - 380, FIELD.height - 38, 12, PALETTE.muted, 'left', 500);
  }

  function drawOverlay(world, screen) {
    const state = world.state;
    if (screen === 'play') return;
    context.fillStyle = 'rgba(8,11,16,0.62)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.textAlign = 'center';
    if (screen === 'title') {
      text('Emberfall Vale', FIELD.width / 2, FIELD.height / 2 - 150, 76, PALETTE.ember, 'center', 800);
      text('the last wick-keeper', FIELD.width / 2, FIELD.height / 2 - 96, 26, PALETTE.muted, 'center', 500);
      const lines = [
        'One day of light. Gather the smoky reeds and pale stones the vale gives,',
        'build your fire-rings, and stand your ground when the Gloam walks in at dusk.',
        '',
        'WASD / arrows  move     Shift  sprint (burns hunger)     E  gather',
        'Click / Space  strike    F  light a Warder Pyre   G  raise a Wardstone',
        '1 torch   2 knife   3 poultice   4 wardstone   Space  eat   P  pause',
        '',
        'Press Space or click to light the wick.',
      ];
      lines.forEach((line, index) => {
        text(line, FIELD.width / 2, FIELD.height / 2 - 40 + index * 30, 17, index === lines.length - 1 ? PALETTE.ember : PALETTE.text, 'center', 500);
      });
    } else if (screen === 'paused') {
      text('Paused', FIELD.width / 2, FIELD.height / 2 - 20, 60, PALETTE.text, 'center', 800);
      text('the dark waits, patient', FIELD.width / 2, FIELD.height / 2 + 30, 22, PALETTE.muted, 'center', 500);
      text('Press P or Space to go on', FIELD.width / 2, FIELD.height / 2 + 72, 18, PALETTE.ember, 'center', 600);
    } else if (screen === 'fallen') {
      text('The lamp is out', FIELD.width / 2, FIELD.height / 2 - 60, 60, PALETTE.emberDeep, 'center', 800);
      text('you endured the vale', FIELD.width / 2, FIELD.height / 2 - 8, 24, PALETTE.muted, 'center', 500);
      text('Score ' + state.score + '   Kills ' + state.kills + '   Built ' + state.structuresBuilt, FIELD.width / 2, FIELD.height / 2 + 40, 22, PALETTE.text, 'center', 600);
      text('Press Space or click to try again', FIELD.width / 2, FIELD.height / 2 + 92, 18, PALETTE.ember, 'center', 600);
    }
    context.textAlign = 'left';
  }

  // The whole frame, top-down: the ground under everything, then the plots, fires, the dark's creatures,
  // the keeper and motes, the night veil over the soil, then the HUD.
  function draw(world, screen) {
    const state = world.state;
    const clock = state.clock;
    const tone = groundTone(clock);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#0b0f14';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    drawMoors(tone, clock);

    // the night's blue veil, fading over the vale; a wardstone or pyre punches it full
    if (tone.darkness > 0.02) {
      context.fillStyle = `rgba(16,22,48,${tone.darkness * 0.62})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      context.save();
      context.globalCompositeOperation = 'destination-out';
      const holes = [];
      for (const structure of world.structures) {
        if (structure.health > 0) holes.push({ x: structure.x, y: structure.y, r: structure.kind === 'pyre' ? structure.light : structure.ward });
      }
      holes.push({ x: state.beacon.x, y: state.beacon.y, r: 230 });
      holes.push({ x: world.keeper.x, y: world.keeper.y, r: world.keeper.lamp * 1.1 });
      for (const hole of holes) {
        const g = context.createRadialGradient(hole.x, hole.y, 0, hole.x, hole.y, hole.r);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(0.62, 'rgba(0,0,0,0.85)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        context.fillStyle = g;
        context.beginPath();
        context.arc(hole.x, hole.y, hole.r, 0, TAU);
        context.fill();
      }
      context.restore();
    }

    drawPlots(clock, world.plots);
    drawBeacon(state, clock);
    drawStructures(world.structures, clock);
    drawCreatures(world.creatures, clock);
    drawKeeper(world.keeper, clock);
    drawParticles(world.particles, world.floating);
    // a soft vignette, so the eye rests on the middle of the vale (under the HUD, which must stay crisp)
    const vg = context.createRadialGradient(FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.36, FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.9);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.42)');
    context.fillStyle = vg;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    drawHud(state, world.keeper, world.inventory);

    if (screen) drawOverlay(world, screen);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, resize, view };
}
