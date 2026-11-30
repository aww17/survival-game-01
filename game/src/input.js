// Keyboard and pointer input, held rather than replayed: a key is down or it is not, and the loop
// reads that each frame. One-shot presses (interact, build, eat density keys, start/restart,
// pause same press) are queued as edge flags the loop takes once, so a tap between frames is never
// lost and never counted twice. The pointer gives a walk-to target in field space.

const KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const EDGES = ['KeyE', 'Space', 'KeyF', 'KeyQ', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Enter', 'KeyP', 'Escape'];

export function createInput(canvas) {
  const held = new Set();
  const edges = new Set();
  let pointer = null;
  const view = { scale: 1, x: 0, y: 0 };

  function setView(next) {
    view.scale = next.scale;
    view.x = next.x;
    view.y = next.y;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (KEYS.includes(event.code)) event.preventDefault();
      return;
    }
    if (KEYS.includes(event.code) || EDGES.includes(event.code)) event.preventDefault();
    if (KEYS.includes(event.code)) held.add(event.code);
    if (EDGES.includes(event.code)) edges.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    edges.clear();
  });

  canvas.addEventListener('pointerdown', (event) => {
    edges.add('click');
    updatePointer(event);
  });
  canvas.addEventListener('pointermove', (event) => {
    updatePointer(event);
  });

  function updatePointer(event) {
    const rect = canvas.getBoundingClientRect();
    const px = (event.clientX - rect.left) * (canvas.width / rect.width);
    const py = (event.clientY - rect.top) * (canvas.height / rect.height);
    pointer = { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  return {
    setView,
    /** -1, 0 or 1 for horizontal steering: A or Left left, D or Right right. */
    axisX() {
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** -1, 0 or 1 for vertical steering: W or Up up, S or Down down. */
    axisY() {
      const up = held.has('KeyW') || held.has('ArrowUp');
      const down = held.has('KeyS') || held.has('ArrowDown');
      return (down ? 1 : 0) - (up ? 1 : 0);
    },
    sprinting() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    /** The pointer's field position this frame, or null before it has moved. */
    point() {
      return pointer;
    },
    /** Was this edge just pressed, and not yet taken? */
    peek(edge) {
      return edges.has(edge);
    },
    take(edge) {
      const present = edges.has(edge);
      edges.delete(edge);
      return present;
    },
    /** Clear all one-shot edges; the loop calls it after the world reads them. */
    flush() {
      edges.clear();
    },
  };
}
