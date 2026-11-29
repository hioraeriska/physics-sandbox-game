// Part factories: every buildable piece in Wreckworks is a small cluster of
// particles and links, so everything bends, sags and breaks the same way.
import { makeParticle, makeLink } from './physics.js';

const PALETTE = {
  wood: '#c98a3d', woodDark: '#a86f2c',
  steel: '#7d8aa5', steelDark: '#5a6880',
  red: '#e05252', blue: '#4a90d9', yellow: '#f2b705',
  green: '#37b06a', purple: '#9b6dd6', pink: '#e06ba8',
};

function join(world, pts, closed, opts) {
  const links = [];
  for (let i = 0; i < pts.length - 1; i++) {
    links.push(world.addLink(makeLink(pts[i], pts[i + 1], opts)));
  }
  if (closed && pts.length > 2) {
    links.push(world.addLink(makeLink(pts[pts.length - 1], pts[0], opts)));
  }
  return links;
}

// A chunky crate block. Eight perimeter particles (corners + edge midpoints)
// give it flat contact faces, so stacked blocks grip instead of wedging
// each other apart like marbles; cross braces make it stiff but breakable.
export function makeBlock(world, cx, cy, size = 44, color = PALETTE.wood) {
  const h = size / 2;
  const ring = [
    world.addParticle(makeParticle(cx - h, cy - h, 6, { color })),
    world.addParticle(makeParticle(cx, cy - h, 5, { color })),
    world.addParticle(makeParticle(cx + h, cy - h, 6, { color })),
    world.addParticle(makeParticle(cx + h, cy, 5, { color })),
    world.addParticle(makeParticle(cx + h, cy + h, 6, { color })),
    world.addParticle(makeParticle(cx, cy + h, 5, { color })),
    world.addParticle(makeParticle(cx - h, cy + h, 6, { color })),
    world.addParticle(makeParticle(cx - h, cy, 5, { color })),
  ];
  const center = world.addParticle(makeParticle(cx, cy, 5, { color, kind: 'core' }));
  const links = join(world, ring, true, { stiffness: 1, breakAt: 0.35, color });
  for (const p of ring) {
    links.push(world.addLink(makeLink(center, p, { stiffness: 1, breakAt: 0.45, color })));
  }
  return { kind: 'block', particles: [...ring, center], links, color, size, cx, cy };
}

// A long beam. Two rails with rungs: strong along its length, snaps in the middle.
export function makePlank(world, x, y, length = 150, angle = 0, color = PALETTE.woodDark) {
  const dx = Math.cos(angle) * length / 2, dy = Math.sin(angle) * length / 2;
  const nx = Math.cos(angle + Math.PI / 2) * 5, ny = Math.sin(angle + Math.PI / 2) * 5;
  const a = world.addParticle(makeParticle(x - dx + nx, y - dy + ny, 5, { color }));
  const b = world.addParticle(makeParticle(x + dx + nx, y + dy + ny, 5, { color }));
  const c = world.addParticle(makeParticle(x + dx - nx, y + dy - ny, 5, { color }));
  const d = world.addParticle(makeParticle(x - dx - nx, y - dy - ny, 5, { color }));
  const mid = world.addParticle(makeParticle(x, y, 4, { color, kind: 'core' }));
  const links = [
    world.addLink(makeLink(a, b, { stiffness: 1, breakAt: 0.28, color })),
    world.addLink(makeLink(c, d, { stiffness: 1, breakAt: 0.28, color })),
    world.addLink(makeLink(a, d, { stiffness: 1, breakAt: 0.4, color })),
    world.addLink(makeLink(b, c, { stiffness: 1, breakAt: 0.4, color })),
    world.addLink(makeLink(a, c, { stiffness: 1, breakAt: 0.35, color })),
    world.addLink(makeLink(mid, a, { stiffness: 1, breakAt: 0.5, color })),
    world.addLink(makeLink(mid, b, { stiffness: 1, breakAt: 0.5, color })),
  ];
  return { kind: 'plank', particles: [a, b, c, d, mid], links, color, length, angle, x, y };
}

// A spoked wheel that can roll and be motor-driven.
export function makeWheel(world, cx, cy, radius = 26, color = '#333a4d') {
  const hub = world.addParticle(makeParticle(cx, cy, 8, { color: PALETTE.yellow, kind: 'hub' }));
  const rim = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    rim.push(world.addParticle(makeParticle(
      cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, 6,
      { color, friction: 0.9, bounce: 0.1 })));
  }
  const links = join(world, rim, true, { stiffness: 1, breakAt: 0.5, color });
  for (const r of rim) links.push(world.addLink(makeLink(hub, r, { stiffness: 1, breakAt: 0.6, color })));
  return { kind: 'wheel', hub, rim, particles: [hub, ...rim], links, color, radius, cx, cy };
}

// A bouncy ball, heavy for its size — great for knocking things over.
export function makeBall(world, x, y, radius = 16, color = PALETTE.red) {
  const p = world.addParticle(makeParticle(x, y, radius, {
    color, bounce: 0.55, friction: 0.95, invMass: 0.7, kind: 'ball',
  }));
  return { kind: 'ball', particles: [p], links: [], color, radius, x, y, main: p };
}

// A rope between two points: sags, swings, only pulls.
export function makeRope(world, x1, y1, x2, y2, color = '#e8dcc0') {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.max(3, Math.round(dist / 18));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const sag = Math.sin(t * Math.PI) * Math.min(26, dist * 0.12);
    pts.push(world.addParticle(makeParticle(
      x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + sag, 3, { color, kind: 'rope' })));
  }
  const links = [];
  for (let i = 0; i < pts.length - 1; i++) {
    links.push(world.addLink(makeLink(pts[i], pts[i + 1], { type: 'rope', stiffness: 1, breakAt: 0.9, color })));
  }
  return { kind: 'rope', particles: pts, links, color, x1, y1, x2, y2 };
}

// A springy connector that stretches and pulls back.
export function makeSpring(world, x1, y1, x2, y2, color = PALETTE.green) {
  const a = world.addParticle(makeParticle(x1, y1, 5, { color }));
  const b = world.addParticle(makeParticle(x2, y2, 5, { color }));
  const rest = Math.hypot(x2 - x1, y2 - y1) * 0.7;
  const link = world.addLink(makeLink(a, b, { type: 'spring', rest, stiffness: 1, breakAt: 1.6, color }));
  return { kind: 'spring', particles: [a, b], links: [link], color, x1, y1, x2, y2 };
}

// The drivable crash cart: a plank chassis on two motor wheels.
export function makeCart(world, x, y) {
  const chassis = makePlank(world, x, y - 18, 110, 0, PALETTE.blue);
  const w1 = makeWheel(world, x - 38, y + 8, 24, '#2b3247');
  const w2 = makeWheel(world, x + 38, y + 8, 24, '#2b3247');
  const links = [
    world.addLink(makeLink(chassis.particles[0], w1.hub, { stiffness: 0.8, breakAt: 0.5 })),
    world.addLink(makeLink(chassis.particles[1], w2.hub, { stiffness: 0.8, breakAt: 0.5 })),
  ];
  return {
    kind: 'cart', particles: [...chassis.particles, ...w1.particles, ...w2.particles],
    links: [...chassis.links, ...w1.links, ...w2.links, ...links],
    wheels: [w1, w2], chassis, hub: chassis.particles[4], x, y,
  };
}

// A hanging bell: ring it by hitting it with anything heavy. The rope is
// built from the fixed anchor particle itself, so there is no degenerate
// zero-length weld link (one broke the bell free at spawn).
export function makeBell(world, x, y) {
  const anchor = world.addParticle(makeParticle(x, y - 70, 4, { fixed: true, color: '#666', kind: 'anchor' }));
  const bell = world.addParticle(makeParticle(x, y, 20, {
    color: PALETTE.yellow, bounce: 0.4, invMass: 0.6, kind: 'bell',
  }));
  const pts = [anchor];
  for (let i = 1; i <= 3; i++) {
    const t = i / 4;
    pts.push(world.addParticle(makeParticle(
      x + Math.sin(t * Math.PI) * 4, y - 70 + t * 52, 3, { color: '#e8dcc0', kind: 'rope' })));
  }
  const links = [];
  for (let i = 0; i < pts.length - 1; i++) {
    links.push(world.addLink(makeLink(pts[i], pts[i + 1], { type: 'rope', stiffness: 1, breakAt: 0.9 })));
  }
  links.push(world.addLink(makeLink(pts[pts.length - 1], bell, { stiffness: 1, breakAt: 0.9 })));
  return { kind: 'bell', particles: [anchor, bell, ...pts.slice(1)], links, bell, x, y };
}

// A stackable tower of blocks in a running-bond (brick-wall) pattern.
// Alternate floors are offset by half a block, so every upper block
// straddles the gap between two lower ones. Adjacent floors are WELDED
// together (links between their touching faces): loose verlet blocks
// "breathe" against each other and ratchet a tall stack apart on their
// own, but welded the tower stands as one structure until a real hit
// snaps its welds — which is exactly the demolition the player wants.
export function makeTower(world, x, groundY, floors = 5) {
  const parts = [];
  let y = groundY - 29;
  for (let f = 0; f < floors; f++) {
    const color = [PALETTE.red, PALETTE.yellow, PALETTE.blue, PALETTE.green, PALETTE.purple][f % 5];
    if (f % 2 === 0) {
      parts.push(makeBlock(world, x - 30, y, 44, color));
      parts.push(makeBlock(world, x + 30, y, 44, color));
    } else {
      parts.push(makeBlock(world, x - 60, y, 44, color));
      parts.push(makeBlock(world, x, y, 44, color));
      parts.push(makeBlock(world, x + 60, y, 44, color));
    }
    y -= 48;
  }
  // Weld every upper block to each block directly beneath it (faces that
  // touch). ring order: [TL, TM, TR, RM, BR, BM, BL, LM]; index 5 =
  // bottom-mid, 1 = top-mid, 4/6 = bottom corners, 0/2 = top corners.
  const blocks = parts.filter((p) => p.kind === 'block');
  const weld = (upper, lower) => {
    const u = upper.particles, l = lower.particles;
    for (const [a, b] of [[u[5], l[1]], [u[6], l[0]], [u[4], l[2]]]) {
      world.addLink(makeLink(a, b, { stiffness: 1, breakAt: 0.5 }));
    }
  };
  for (const upper of blocks) {
    for (const lower of blocks) {
      if (Math.abs(lower.cy - upper.cy - 48) < 1 && Math.abs(lower.cx - upper.cx) <= 60) {
        weld(upper, lower);
      }
    }
  }
  const topY = y + 48; // center of the highest floor
  const roofY = topY - 32; // plank bottom particles sit exactly on the top blocks
  const roof = makePlank(world, x, roofY, 170, 0, PALETTE.woodDark);
  const cap = makeBlock(world, x, roofY - 5 - 22, 40, PALETTE.yellow);
  parts.push(roof, cap);
  // Weld the roof plank to the top floor (bottom particles to block tops)
  // and the cap block to the plank's middle.
  const topFloor = blocks.filter((b) => Math.abs(b.cy - topY) < 1);
  const byX = [...topFloor].sort((a, b) => a.cx - b.cx);
  if (byX.length >= 2) {
    world.addLink(makeLink(roof.particles[0], byX[0].particles[1], { stiffness: 1, breakAt: 0.5 }));
    world.addLink(makeLink(roof.particles[1], byX[byX.length - 1].particles[1], { stiffness: 1, breakAt: 0.5 }));
  }
  if (byX.length >= 3) {
    world.addLink(makeLink(roof.particles[4], byX[1].particles[1], { stiffness: 1, breakAt: 0.5 }));
  }
  world.addLink(makeLink(cap.particles[5], roof.particles[4], { stiffness: 1, breakAt: 0.5 }));
  return parts;
}

export { PALETTE };
