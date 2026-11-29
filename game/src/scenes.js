// Preset scenes: each one is a ready-made playground with a goal.
// Scenes are rebuilt from scratch every time, so Reset is always one click.
import { GROUND_Y, makeParticle, makeLink } from './physics.js';
import { makeBlock, makePlank, makeBall, makeRope, makeCart, makeBell, makeTower, PALETTE } from './parts.js';

function platform(world, x1, y1, x2, y2) {
  world.addSegment(x1, y1, x2, y2, 0.95);
  return { x1, y1, x2, y2 };
}

export const SCENES = [
  {
    id: 'tower-yard',
    name: 'Tower Yard',
    blurb: 'Topple the tower — every block below half height scores!',
    build(world) {
      const parts = [];
      parts.push(...makeTower(world, 880, GROUND_Y, 5));
      parts.push(makeCart(world, 300, GROUND_Y - 30));
      parts.push(makeBall(world, 150, GROUND_Y - 60, 18, PALETTE.red));
      parts.push(makeBall(world, 200, GROUND_Y - 100, 14, PALETTE.blue));
      parts.push(makePlank(world, 620, GROUND_Y - 90, 170, 0.12));
      parts.push(makeBlock(world, 620, GROUND_Y - 130, 40, PALETTE.green));
      platform(world, 1020, 470, 1220, 470);
      parts.push(makeBlock(world, 1120, 440, 40, PALETTE.purple));
      return { parts, platforms: [{ x1: 1020, y1: 470, x2: 1220, y2: 470 }] };
    },
    goal: { id: 'topple', name: 'Topple the Tower', hint: 'Knock the tower down below half its height' },
  },
  {
    id: 'bridge-gap',
    name: 'Bridge Gap',
    blurb: 'Drive the cart across the gap — build the bridge first!',
    build(world) {
      const parts = [];
      platform(world, 60, 560, 520, 560);
      platform(world, 760, 560, 1220, 560);
      parts.push(makeCart(world, 220, 530));
      parts.push(makeBlock(world, 150, 520, 44, PALETTE.wood));
      parts.push(makePlank(world, 380, 500, 130, 0));
      parts.push(makePlank(world, 420, 460, 130, 0.2));
      parts.push(makeBall(world, 900, 500, 16, PALETTE.yellow));
      parts.push(makeBlock(world, 1000, 520, 44, PALETTE.green));
      parts.push(makeBlock(world, 1050, 520, 44, PALETTE.red));
      return { parts, platforms: [
        { x1: 60, y1: 560, x2: 520, y2: 560 },
        { x1: 760, y1: 560, x2: 1220, y2: 560 },
      ], flagX: 1150, flagY: 560 };
    },
    goal: { id: 'cross', name: 'Cross the Gap', hint: 'Get the cart onto the far platform' },
  },
  {
    id: 'wrecking-ball',
    name: 'Wrecking Ball',
    blurb: 'Swing the wrecking ball into the pyramid — and ring the bell!',
    build(world) {
      const parts = [];
      // Crane: a mast on the left, a long jib, and a wrecking ball on a rope
      // hung from the jib's end — clear of the mast, so the ball swings
      // freely through the pyramid. The rope (480 long) hangs the ball at
      // pyramid height.
      world.addSegment(300, GROUND_Y, 300, 140, 0.9);
      world.addSegment(300, 140, 700, 140, 0.9);
      const anchor = world.addParticle(makeParticle(700, 140, 6, { fixed: true, color: '#444', kind: 'anchor' }));
      const ball = makeBall(world, 361, 479, 30, '#2b3247');
      ball.main.invMass = 0.45; // heavy steel: hits hard enough to snap links
      const pts = [anchor];
      for (let i = 1; i <= 14; i++) {
        const t = i / 15;
        pts.push(world.addParticle(makeParticle(
          700 + (361 - 700) * t, 140 + (479 - 140) * t + Math.sin(t * Math.PI) * 8,
          3, { color: '#e8dcc0', kind: 'rope' })));
      }
      const ropeLinks = [];
      for (let i = 0; i < pts.length - 1; i++) {
        ropeLinks.push(world.addLink(makeLink(pts[i], pts[i + 1], { type: 'rope', stiffness: 1, breakAt: 0.9 })));
      }
      ropeLinks.push(world.addLink(makeLink(pts[pts.length - 1], ball.main, { stiffness: 1, breakAt: 0.9 })));
      parts.push({ kind: 'crane', particles: [...pts.slice(1), ball.main], links: ropeLinks, ball });
      // pyramid of blocks to smash (first row sits exactly on the ground)
      let y = GROUND_Y - 29;
      const cols = [PALETTE.red, PALETTE.yellow, PALETTE.blue];
      for (let row = 0; row < 4; row++) {
        const n = 4 - row;
        for (let i = 0; i < n; i++) {
          parts.push(makeBlock(world, 820 + (i - (n - 1) / 2) * 60, y, 44, cols[(row + i) % 3]));
        }
        y -= 48;
      }
      parts.push(makeBell(world, 1120, 330));
      parts.push(makeCart(world, 180, GROUND_Y - 30));
      return { parts, platforms: [], craneBall: ball.main };
    },
    goal: { id: 'ring', name: 'Ring the Bell', hint: 'Smash the pyramid, then hit the golden bell' },
  },
];

export function buildScene(world, sceneId) {
  const scene = SCENES.find((s) => s.id === sceneId) || SCENES[0];
  const built = scene.build(world);
  return { scene, ...built };
}
