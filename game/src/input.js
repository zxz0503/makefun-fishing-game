// Keyboard and mouse, unified: holding SPACE or the mouse button is
// "the action" (charge, strike, reel), number keys pick a spot, and
// clicks are reported in canvas coordinates for the shop buttons.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = false;       // action currently held down
    this.pressedEdge = false; // went down since last frame
    this.releasedEdge = false;
    this.keys = [];          // discrete key presses since last frame
    this.clicks = [];        // {x, y} in canvas pixels
    this.pointer = { x: 0, y: 0 };
    this.onFirstGesture = null;

    const gesture = () => {
      if (this.onFirstGesture) {
        const cb = this.onFirstGesture;
        this.onFirstGesture = null;
        cb();
      }
    };

    window.addEventListener("keydown", (event) => {
      if (event.repeat) return;
      if (event.key.startsWith("Arrow")) event.preventDefault();
      gesture();
      if (event.code === "Space") {
        event.preventDefault();
        this.press();
      } else {
        this.keys.push(event.key.toLowerCase());
      }
    });
    window.addEventListener("keyup", (event) => {
      if (event.code === "Space") {
        event.preventDefault();
        this.release();
      }
    });
    canvas.addEventListener("pointerdown", (event) => {
      gesture();
      const pos = this.toCanvas(event);
      this.pointer = pos;
      this.clicks.push(pos);
      this.press();
    });
    window.addEventListener("pointerup", () => this.release());
    canvas.addEventListener("pointermove", (event) => {
      this.pointer = this.toCanvas(event);
    });
    canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  }

  toCanvas(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (this.canvas.width / rect.width),
      y: (event.clientY - rect.top) * (this.canvas.height / rect.height),
    };
  }

  press() {
    if (!this.held) this.pressedEdge = true;
    this.held = true;
  }

  release() {
    if (this.held) this.releasedEdge = true;
    this.held = false;
  }

  /** Call once per frame after the game has read the edges. */
  endFrame() {
    this.pressedEdge = false;
    this.releasedEdge = false;
    this.keys.length = 0;
    this.clicks.length = 0;
  }

  keyPressed(key) {
    return this.keys.includes(key);
  }
}
