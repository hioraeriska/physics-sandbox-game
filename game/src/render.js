// Canvas rendering for Wreckworks: sky, hills, ground and every part drawn
// from its live particles, so what you see is exactly what the physics does.
import { GROUND_Y } from './physics.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.shake = 0;
    this.dust = [];   // {x,y,vx,vy,life,size,color}
    this.flashes = []; // {x,y,r,life}
    this.clouds = [
      { x: 120, y: 90, s: 1.1 }, { x: 480, y: 60, s: 0.8 },
      { x: 820, y: 110, s: 1.3 }, { x: 1120, y: 70, s: 0.9 },
    ];
  }

  addDust(x, y, n, color = '#b09a7a') {
    for (let i = 0; i < n; i++) {
      this.dust.push({
        x, y,
        vx: (Math.random() - 0.5) * 4, vy: -Math.random() * 3 - 0.5,
        life: 1, size: 2 + Math.random() * 5, color,
      });
    }
    if (this.dust.length > 400) this.dust.splice(0, this.dust.length - 400);
  }

  addFlash(x, y, r = 70) { this.flashes.push({ x, y, r, life: 1 }); this.shake = Math.max(this.shake, 10); }

  draw(world, view) {
    const ctx = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    ctx.save();
    if (this.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.88;
    }
    this.drawSky(ctx, W, H);
    this.drawHills(ctx, W, H);
    this.drawPlatforms(ctx, world);
    this.drawGround(ctx, W, H);
    this.drawLinks(ctx, world);
    this.drawParticles(ctx, world);
    this.drawDust(ctx);
    this.drawFlashes(ctx);
    if (view.flagX) this.drawFlag(ctx, view.flagX, view.flagY);
    if (view.ghost) this.drawGhost(ctx, view.ghost);
    if (view.dragLine) this.drawDragLine(ctx, view.dragLine);
    ctx.restore();
  }

  drawSky(ctx, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#6fb1e8');
    g.addColorStop(0.55, '#a8d0f0');
    g.addColorStop(1, '#e8f3fb');
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    // sun
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(1140, 90, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,210,62,.25)';
    ctx.beginPath(); ctx.arc(1140, 90, 62, 0, Math.PI * 2); ctx.fill();
    // clouds drift slowly
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    for (const c of this.clouds) {
      c.x += 0.08; if (c.x > W + 120) c.x = -120;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 52 * c.s, 20 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 34 * c.s, c.y + 6, 36 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x - 36 * c.s, c.y + 7, 30 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawHills(ctx, W, H) {
    ctx.fillStyle = '#7fb069';
    ctx.beginPath();
    ctx.moveTo(-20, GROUND_Y);
    ctx.quadraticCurveTo(220, GROUND_Y - 90, 480, GROUND_Y);
    ctx.quadraticCurveTo(700, GROUND_Y - 60, 900, GROUND_Y);
    ctx.quadraticCurveTo(1120, GROUND_Y - 100, W + 20, GROUND_Y);
    ctx.lineTo(W + 20, GROUND_Y + 4); ctx.lineTo(-20, GROUND_Y + 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d9b4a';
    ctx.beginPath();
    ctx.moveTo(-20, GROUND_Y);
    ctx.quadraticCurveTo(320, GROUND_Y - 45, 640, GROUND_Y);
    ctx.quadraticCurveTo(980, GROUND_Y - 55, W + 20, GROUND_Y);
    ctx.lineTo(W + 20, GROUND_Y + 4); ctx.lineTo(-20, GROUND_Y + 4);
    ctx.closePath(); ctx.fill();
  }

  drawGround(ctx, W, H) {
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(-20, GROUND_Y, W + 40, H - GROUND_Y + 20);
    ctx.fillStyle = '#6f9e4f';
    ctx.fillRect(-20, GROUND_Y, W + 40, 14);
    ctx.fillStyle = 'rgba(0,0,0,.15)';
    for (let x = 30; x < W; x += 90) {
      ctx.fillRect(x, GROUND_Y + 26, 26, 5);
      ctx.fillRect(x + 40, GROUND_Y + 48, 18, 4);
    }
  }

  drawPlatforms(ctx, world) {
    for (const s of world.segments) {
      if (s.y1 === GROUND_Y && s.y2 === GROUND_Y) continue;
      ctx.strokeStyle = '#5a4632';
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
      ctx.strokeStyle = '#7fb069';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(s.x1, s.y1 - 5); ctx.lineTo(s.x2, s.y2 - 5); ctx.stroke();
    }
  }

  drawLinks(ctx, world) {
    for (const l of world.links) {
      const a = l.a, b = l.b;
      if (l.type === 'rope') {
        ctx.strokeStyle = '#d9c9a3';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      } else if (l.type === 'spring') {
        ctx.strokeStyle = '#37b06a';
        ctx.lineWidth = 3;
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const dx = b.x - a.x, dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len * 8, ny = dx / len * 8;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(a.x + dx * 0.25 + nx, a.y + dy * 0.25 + ny);
        ctx.lineTo(a.x + dx * 0.5 - nx, a.y + dy * 0.5 - ny);
        ctx.lineTo(a.x + dx * 0.75 + nx, a.y + dy * 0.75 + ny);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else if (l.color) {
        // beams / spokes: thick coloured bar with a darker edge
        ctx.strokeStyle = l.color;
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,.18)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(a.x, a.y + 2); ctx.lineTo(b.x, b.y + 2); ctx.stroke();
      }
    }
  }

  drawParticles(ctx, world) {
    for (const p of world.particles) {
      if (p.kind === 'core' || p.kind === 'rope' || p.kind === 'anchor') continue;
      if (p.kind === 'ball' || p.kind === 'bell' || p.kind === 'hub') {
        const r = p.r;
        const g = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.35, r * 0.15, p.x, p.y, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.25, p.color);
        g.addColorStop(1, shade(p.color, -40));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.3)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
        if (p.kind === 'bell') {
          ctx.fillStyle = '#8a6a00';
          ctx.beginPath(); ctx.arc(p.x, p.y + r * 0.55, 5, 0, Math.PI * 2); ctx.fill();
        }
        if (p.kind === 'hub') {
          ctx.fillStyle = '#2b3247';
          ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        // generic joint dot
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(3, p.r * 0.7), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(3, p.r * 0.7), 0, Math.PI * 2); ctx.stroke();
      }
    }
  }

  drawDust(ctx) {
    for (const d of this.dust) {
      ctx.globalAlpha = Math.max(0, d.life) * 0.8;
      ctx.fillStyle = d.color;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.size * d.life + 1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.dust = this.dust.filter((d) => {
      d.x += d.vx; d.y += d.vy; d.vy += 0.08; d.life -= 0.03;
      return d.life > 0;
    });
  }

  drawFlashes(ctx) {
    for (const f of this.flashes) {
      const g = ctx.createRadialGradient(f.x, f.y, 4, f.x, f.y, f.r * f.life + 10);
      g.addColorStop(0, `rgba(255,220,90,${0.85 * f.life})`);
      g.addColorStop(0.5, `rgba(255,120,40,${0.5 * f.life})`);
      g.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r * f.life + 10, 0, Math.PI * 2); ctx.fill();
    }
    this.flashes = this.flashes.filter((f) => (f.life -= 0.06) > 0);
  }

  drawFlag(ctx, x, y) {
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 110); ctx.stroke();
    ctx.fillStyle = '#37d67a';
    ctx.beginPath();
    ctx.moveTo(x, y - 110); ctx.lineTo(x + 52, y - 96); ctx.lineTo(x, y - 82);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1b2340';
    ctx.font = 'bold 15px Trebuchet MS, sans-serif';
    ctx.fillText('GOAL', x + 6, y - 88);
  }

  drawGhost(ctx, ghost) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#fff';
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2;
    if (ghost.shape === 'block') {
      ctx.strokeRect(ghost.x - 22, ghost.y - 22, 44, 44);
      ctx.fillStyle = 'rgba(255,255,255,.25)';
      ctx.fillRect(ghost.x - 22, ghost.y - 22, 44, 44);
    } else if (ghost.shape === 'plank') {
      ctx.beginPath(); ctx.arc(ghost.x, ghost.y, 75, 0, Math.PI * 2); ctx.stroke();
    } else if (ghost.shape === 'wheel' || ghost.shape === 'ball') {
      ctx.beginPath(); ctx.arc(ghost.x, ghost.y, ghost.shape === 'wheel' ? 26 : 16, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  drawDragLine(ctx, line) {
    ctx.save();
    ctx.strokeStyle = '#fff';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(line.x1, line.y1); ctx.lineTo(line.x2, line.y2); ctx.stroke();
    ctx.restore();
  }
}

// Darken/lighten a #rrggbb colour by an amount.
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}
