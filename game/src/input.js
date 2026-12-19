// Keyboard + mouse steering. Mouse: hold and drag to bank/pitch like a yoke.
export function createInput(canvas, hooks) {
  const keys = new Set();
  let mouse = null;
  const state = { roll: 0, pitch: 0, throttle: 0, dropQueued: false };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code.startsWith('Control')) e.preventDefault(); // throttle down, not a browser shortcut
    if (!e.repeat) {
      if (e.code === 'Space') state.dropQueued = true;
      if (e.code === 'Enter') hooks.onConfirm();
      if (e.code === 'KeyP' || e.code === 'Escape') hooks.onPause();
      if (e.code === 'KeyC') hooks.onCamera();
      if (e.code === 'KeyM') hooks.onMute();
      if (e.code === 'KeyR') hooks.onRestart();
    }
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('pointerdown', (e) => { mouse = { x: e.clientX, y: e.clientY }; hooks.onConfirm(); });
  window.addEventListener('pointermove', (e) => { if (mouse) { mouse.dx = e.clientX - mouse.x; mouse.dy = e.clientY - mouse.y; } });
  window.addEventListener('pointerup', () => { mouse = null; });

  function read() {
    let roll = 0, pitch = 0, throttle = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) pitch += 0.85;   // pull up
    if (keys.has('ArrowDown') || keys.has('KeyS')) pitch -= 0.85; // push down
    if (keys.has('ShiftLeft') || keys.has('ShiftRight')) throttle += 1;
    if (keys.has('ControlLeft') || keys.has('ControlRight')) throttle -= 1;
    if (mouse && mouse.dx !== undefined) {
      roll += Math.max(-1, Math.min(1, mouse.dx / 160));
      pitch += Math.max(-1, Math.min(1, -mouse.dy / 160));
    }
    const drop = state.dropQueued;
    state.dropQueued = false;
    return { roll: Math.max(-1, Math.min(1, roll)), pitch: Math.max(-1, Math.min(1, pitch)), throttle, drop };
  }
  return { read };
}
