// Keyboard and mouse input for Comet Cup Soccer.
// Tracks held keys by their code (WASD and arrows move, Shift sprints,
// Space shoots, X or K passes, Enter starts, R restarts, M mutes).
// Mouse clicks are reported in logical canvas coordinates so a click can
// aim a pass at a spot on the pitch.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
    this._pressed = new Set();
    this.canvas = canvas;

    window.addEventListener('keydown', (ev) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.code)) {
        ev.preventDefault();
      }
      if (!ev.repeat) this._pressed.add(ev.code);
      this.keys.add(ev.code);
    });
    window.addEventListener('keyup', (ev) => this.keys.delete(ev.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointerdown', (ev) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      this.mouse.x = (ev.clientX - rect.left) * scaleX;
      this.mouse.y = (ev.clientY - rect.top) * scaleY;
      this.mouse.clicked = true;
      this.mouse.clickX = this.mouse.x;
      this.mouse.clickY = this.mouse.y;
    });
  }

  /** True only on the frame the key went down. */
  pressed(code) {
    return this._pressed.has(code);
  }

  /** Movement vector from WASD or arrow keys, normalised. */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  get sprinting() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  /** Consume the click so it fires once. Returns the click point or null. */
  takeClick() {
    if (!this.mouse.clicked) return null;
    this.mouse.clicked = false;
    return { x: this.mouse.clickX, y: this.mouse.clickY };
  }

  /** Clear per-frame edge state after the game has read it. */
  endFrame() {
    this._pressed.clear();
  }
}
