// Mouse + keyboard input for Wreckworks.
// Tools place parts, grab drags them, and A/D (or arrow keys) drive the cart.
import { makeBlock, makePlank, makeWheel, makeBall, makeRope, makeSpring } from './parts.js';

export const TOOLS = [
  { id: 'grab', icon: '✋', name: 'Grab', key: '1', hint: 'Drag any part around. Fling it!' },
  { id: 'block', icon: '🧱', name: 'Block', key: '2', hint: 'Click to drop a wooden block.' },
  { id: 'plank', icon: '📏', name: 'Plank', key: '3', hint: 'Click to lay a beam. Great for bridges.' },
  { id: 'wheel', icon: '⚙️', name: 'Wheel', key: '4', hint: 'Click to drop a rolling wheel.' },
  { id: 'ball', icon: '🔴', name: 'Ball', key: '5', hint: 'Click to drop a heavy bouncy ball.' },
  { id: 'rope', icon: '🪢', name: 'Rope', key: '6', hint: 'Drag from one point to another to tie a rope.' },
  { id: 'spring', icon: '🌀', name: 'Spring', key: '7', hint: 'Drag between two points to add a spring.' },
  { id: 'bomb', icon: '💣', name: 'Bomb', key: '8', hint: 'Click to detonate a blast. Chaos guaranteed.' },
  { id: 'erase', icon: '🧽', name: 'Erase', key: '9', hint: 'Click a part to remove it.' },
];

export class InputController {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    this.mouse = { x: 0, y: 0, down: false };
    this.dragStart = null;
    this.grabbed = null;      // particle being dragged
    this.grabOffset = { x: 0, y: 0 };
    this.keys = new Set();
    this.attach();
  }

  toWorld(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (this.canvas.width / rect.width),
      y: (e.clientY - rect.top) * (this.canvas.height / rect.height),
    };
  }

  attach() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      this.game.sound.ensure();
      const p = this.toWorld(e);
      this.mouse = { ...p, down: true };
      this.dragStart = p;
      c.setPointerCapture(e.pointerId);
      this.onDown(p);
    });
    c.addEventListener('pointermove', (e) => {
      const p = this.toWorld(e);
      this.mouse = { ...p, down: this.mouse.down };
      this.onMove(p);
    });
    const up = (e) => {
      const p = this.toWorld(e);
      this.mouse = { ...p, down: false };
      this.onUp(p);
      this.dragStart = null;
      this.grabbed = null;
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      this.keys.add(e.key.toLowerCase());
      const tool = TOOLS.find((t) => t.key === e.key);
      if (tool) this.game.selectTool(tool.id);
      if (e.key === ' ') { e.preventDefault(); this.game.togglePause(); }
      if (e.key.toLowerCase() === 'r') this.game.resetScene();
      if (e.key.toLowerCase() === 'c') this.game.clearPlayerParts();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
  }

  driveDir() {
    let d = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) d -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) d += 1;
    return d;
  }

  nearestParticle(p, maxDist = 40) {
    let best = null, bestD = maxDist;
    for (const q of this.game.world.particles) {
      if (q.fixed) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bestD) { bestD = d; best = q; }
    }
    return best;
  }

  onDown(p) {
    const tool = this.game.tool;
    if (tool === 'grab') {
      const q = this.nearestParticle(p, 60);
      if (q) { this.grabbed = q; this.grabOffset = { x: q.x - p.x, y: q.y - p.y }; }
    } else if (tool === 'erase') {
      this.game.eraseAt(p);
    } else if (tool === 'bomb') {
      this.game.detonate(p.x, p.y);
    } else if (tool === 'block') {
      this.game.addPart(makeBlock(this.game.world, p.x, p.y));
      this.game.sound.pop();
    } else if (tool === 'plank') {
      this.game.addPart(makePlank(this.game.world, p.x, p.y));
      this.game.sound.pop();
    } else if (tool === 'wheel') {
      this.game.addPart(makeWheel(this.game.world, p.x, p.y));
      this.game.sound.pop();
    } else if (tool === 'ball') {
      this.game.addPart(makeBall(this.game.world, p.x, p.y));
      this.game.sound.pop();
    }
    // rope / spring wait for pointerup (they need a drag)
  }

  onMove(p) {
    if (this.grabbed) {
      const q = this.grabbed;
      const tx = p.x + this.grabOffset.x, ty = p.y + this.grabOffset.y;
      // spring the particle toward the cursor: flingable, never teleporting
      q.px += (tx - q.x) * 0.4;
      q.py += (ty - q.y) * 0.4;
      q.x += (tx - q.x) * 0.4;
      q.y += (ty - q.y) * 0.4;
    }
  }

  onUp(p) {
    const tool = this.game.tool;
    if (!this.dragStart) return;
    const dist = Math.hypot(p.x - this.dragStart.x, p.y - this.dragStart.y);
    if (tool === 'rope' && dist > 30) {
      this.game.addPart(makeRope(this.game.world, this.dragStart.x, this.dragStart.y, p.x, p.y));
      this.game.sound.pop();
    } else if (tool === 'spring' && dist > 30) {
      this.game.addPart(makeSpring(this.game.world, this.dragStart.x, this.dragStart.y, p.x, p.y));
      this.game.sound.pop();
    }
  }
}
