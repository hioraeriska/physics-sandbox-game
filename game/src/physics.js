// Wreckworks physics: a small verlet particle engine.
// Parts are built from particles joined by breakable links, so towers,
// bridges, wheels and ropes all bend, sag and snap the same way.

export const GROUND_Y = 660;

export function makeParticle(x, y, radius, opts = {}) {
  return {
    x, y, px: x, py: y,
    r: radius,
    invMass: opts.fixed ? 0 : (opts.invMass ?? 1),
    fixed: !!opts.fixed,
    friction: opts.friction ?? 0.98,
    bounce: opts.bounce ?? 0.25,
    color: opts.color ?? '#888888',
    kind: opts.kind ?? 'dot',
    id: 0,
  };
}

export function makeLink(a, b, opts = {}) {
  const dx = b.x - a.x, dy = b.y - a.y;
  return {
    a, b,
    rest: opts.rest ?? Math.hypot(dx, dy),
    stiffness: opts.stiffness ?? 1,
    breakAt: opts.breakAt ?? Infinity, // max strain before it snaps
    type: opts.type ?? 'rod',           // rod | rope | spring
    color: opts.color ?? null,
    id: 0,
  };
}

export class PhysicsWorld {
  constructor() {
    this.particles = [];
    this.links = [];
    this.segments = [];   // static line colliders {x1,y1,x2,y2,friction}
    this.gravity = 1.0;
    this.airDrag = 0.999;
    this.brokenCount = 0;
    this.onBreak = null;  // (x, y, link) => void
    this.onImpact = null; // (x, y, strength) => void
    this._nextId = 1;
    this.addSegment(-200, GROUND_Y, 2000, GROUND_Y, 0.9);
  }

  addSegment(x1, y1, x2, y2, friction = 0.9) {
    const s = { x1, y1, x2, y2, friction };
    this.segments.push(s);
    return s;
  }

  addParticle(p) { p.id = this._nextId++; this.particles.push(p); return p; }
  addLink(l) { l.id = this._nextId++; this.links.push(l); return l; }

  removeParticle(p) {
    this.links = this.links.filter((l) => l.a !== p && l.b !== p);
    this.particles = this.particles.filter((q) => q !== p);
  }

  // A radial blast: pushes particles away, snaps weak links near the core.
  explode(x, y, radius, power) {
    for (const p of this.particles) {
      if (p.invMass === 0) continue;
      const dx = p.x - x, dy = p.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < radius) {
        const f = (1 - d / radius) * power;
        p.px -= (dx / d) * f;
        p.py -= (dy / d) * f - f * 0.35;
      }
    }
    for (const l of [...this.links]) {
      const mx = (l.a.x + l.b.x) / 2, my = (l.a.y + l.b.y) / 2;
      if (Math.hypot(mx - x, my - y) < radius * 0.7 && l.breakAt < 10) this.breakLink(l);
    }
  }

  breakLink(l) {
    const i = this.links.indexOf(l);
    if (i < 0) return;
    this.links.splice(i, 1);
    this.brokenCount++;
    if (this.onBreak) this.onBreak((l.a.x + l.b.x) / 2, (l.a.y + l.b.y) / 2, l);
  }

  // A hard hit snaps one weak structural link attached to the particle:
  // this is what makes a wrecking ball actually wreck things. Welds and
  // ropes (breakAt 0.9+) never snap this way; resting structures never hit
  // hard enough to trigger it.
  breakWeakLink(p) {
    const attached = this.links.filter((l) => (l.a === p || l.b === p) && l.breakAt <= 0.5);
    if (attached.length === 0) return;
    this.breakLink(attached[Math.floor(Math.random() * attached.length)]);
  }

  // Drive every wheel in `wheels` (each {hub, rim:[p...], dir}) with a
  // tangential push so the cart rolls. dir: -1 left, +1 right.
  driveWheels(wheels, dir, power) {
    for (const w of wheels) {
      for (const rim of w.rim) {
        const dx = rim.x - w.hub.x, dy = rim.y - w.hub.y;
        const len = Math.hypot(dx, dy) || 1;
        // tangent, scaled so the wheel rolls instead of spinning in place
        rim.px += (-dy / len) * dir * power;
        rim.py += (dx / len) * dir * power;
      }
    }
  }

  step(substeps = 2) {
    // Interleave solving with collision each substep: a particle the ground
    // clamps and a link pulls back must never fight across a whole frame,
    // or their corrections feed each other and the velocity explodes.
    for (let s = 0; s < substeps; s++) {
      this.integrate(1 / substeps);
      for (let i = 0; i < 4; i++) this.solveLinksOnce(false);
      this.solveLinksOnce(true);
      this.collide();
    }
  }

  integrate(dt) {
    for (const p of this.particles) {
      if (p.invMass === 0) continue;
      const vx = (p.x - p.px) * this.airDrag;
      const vy = (p.y - p.py) * this.airDrag;
      // Pre-solve velocity: what collide() uses to judge an impact. The
      // solver's own corrections must never count as impact speed, or a
      // settling stack reads as a smash and shakes itself apart.
      p.ivx = vx; p.ivy = vy;
      p.px = p.x; p.py = p.y;
      p.x += vx;
      p.y += vy + this.gravity * dt * dt;
    }
  }

  // Settle every constraint (several passes let an impact spread through a
  // body instead of snapping its first link). With breakPass, break only
  // the links still overstretched once everything has settled.
  solveLinksOnce(breakPass) {
    for (const l of [...this.links]) {
      const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const strain = Math.abs(dist - l.rest) / l.rest;
      if (breakPass) {
        if (strain > l.breakAt) this.breakLink(l);
        continue;
      }
      if (l.type === 'rope' && dist <= l.rest) continue; // ropes only pull
      const diff = (dist - l.rest) / dist;
      const w1 = l.a.invMass, w2 = l.b.invMass, wSum = w1 + w2;
      if (wSum === 0) continue;
      const k = l.stiffness * (l.type === 'spring' ? 0.35 : 1);
      const ox = dx * diff * k, oy = dy * diff * k;
      l.a.x += ox * (w1 / wSum); l.a.y += oy * (w1 / wSum);
      l.b.x -= ox * (w2 / wSum); l.b.y -= oy * (w2 / wSum);
    }
  }

  collide() {
    const ps = this.particles;
    // particle vs particle (circle collision)
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = (min - d) / d;
        const w1 = a.invMass, w2 = b.invMass, wSum = w1 + w2;
        if (wSum === 0) continue;
        const impact = Math.abs((a.ivx ?? 0) - (b.ivx ?? 0)) + Math.abs((a.ivy ?? 0) - (b.ivy ?? 0));
        a.x -= dx * push * (w1 / wSum); a.y -= dy * push * (w1 / wSum);
        b.x += dx * push * (w2 / wSum); b.y += dy * push * (w2 / wSum);
        // Tangential friction: stacked blocks grip instead of sliding apart
        // like marbles, so pyramids and towers hold their shape.
        const rvx = (a.x - a.px) - (b.x - b.px), rvy = (a.y - a.py) - (b.y - b.py);
        const nx = dx / d, ny = dy / d;
        const tx = -ny, ty = nx;
        const tv = rvx * tx + rvy * ty;
        const f = tv * 0.3;
        a.px += tx * f * (w1 / wSum); a.py += ty * f * (w1 / wSum);
        b.px -= tx * f * (w2 / wSum); b.py -= ty * f * (w2 / wSum);
        // Normal damping: resting contacts stop ringing. Without it a stack
        // of blocks amplifies its own settling jitter into fake "impacts"
        // that snap links for no reason.
        const vn = rvx * nx + rvy * ny;
        if (vn > 0) {
          const damp = vn * 0.6;
          a.px += nx * damp * (w1 / wSum); a.py += ny * damp * (w1 / wSum);
          b.px -= nx * damp * (w2 / wSum); b.py -= ny * damp * (w2 / wSum);
        }
        // Sleep: two slow particles in contact stop dead. A verlet stack
        // "breathes" — each contact correction becomes a little velocity,
        // and the velocities ratchet the blocks sideways until the stack
        // walks apart. Zeroing slow contact velocities breaks the ratchet.
        const spA = Math.hypot(a.x - a.px, a.y - a.py);
        const spB = Math.hypot(b.x - b.px, b.y - b.py);
        if (spA < 2.5 && spB < 2.5) {
          a.px = a.x; a.py = a.y;
          b.px = b.x; b.py = b.y;
        }
        if (impact > 3.2 && this.onImpact) this.onImpact((a.x + b.x) / 2, (a.y + b.y) / 2, impact);
        // Only a heavy ball smashes links. Generic impacts stay out of it:
        // a settling stack rings hard enough to read as "impacts", and
        // letting those snap links shakes the stack apart for no reason.
        const heavy = a.kind === 'ball' || b.kind === 'ball';
        if (heavy && impact > 6) { this.breakWeakLink(a); this.breakWeakLink(b); }
      }
    }
    // particle vs static segments + ground
    for (const p of ps) {
      for (const s of this.segments) this.collideSegment(p, s);
      if (p.y + p.r > GROUND_Y) {
        const vy = p.y - p.py;
        p.y = GROUND_Y - p.r;
        p.py = p.y + vy * p.bounce;
        p.px += (p.x - p.px) * (1 - 0.12);
        if (Math.abs(vy) > 4 && this.onImpact) this.onImpact(p.x, GROUND_Y, Math.abs(vy));
      }
      if (p.x < p.r) { p.x = p.r; }
      if (p.x > 1280 - p.r) { p.x = 1280 - p.r; }
      if (p.y < p.r) { p.y = p.r; p.py = p.y; }
    }
  }

  collideSegment(p, s) {
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = s.x1 + dx * t, cy = s.y1 + dy * t;
    const ox = p.x - cx, oy = p.y - cy;
    const d = Math.hypot(ox, oy);
    if (d >= p.r || d === 0) return;
    const push = (p.r - d) / d;
    p.x += ox * push; p.y += oy * push;
    // friction along the segment
    p.px += (p.x - p.px) * (1 - s.friction) * 0.2;
  }

  // Kinetic energy proxy, used to spot "something is moving".
  energy() {
    let e = 0;
    for (const p of this.particles) {
      const vx = p.x - p.px, vy = p.y - p.py;
      e += (vx * vx + vy * vy) * (p.invMass === 0 ? 0 : 1);
    }
    return e;
  }
}
