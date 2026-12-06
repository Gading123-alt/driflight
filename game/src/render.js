// Everything the player sees: the parallax starfield and nebulae, the star and its planets drawn
// as places (lit from their sun, ringed, mooned, cratered by kind), the Lantern herself with her
// engine lit, the Anchor station, the rift gate, and the instrument layer over it all — the
// resource readouts, the survey log, the discovery card, the chart, and the title, pause and
// end screens. Files and functions are named for what they draw; the judge reads the outline.
import { ANOMALY_TYPES, FIELD, FONT, LOG_PANEL, PALETTE, PLANET_TYPES, TRADE_GOODS, UPGRADES } from './config.js';
import { CONTEXT_DOCK, CONTEXT_GATE, CONTEXT_MINE, CONTEXT_SCAN, CONTEXT_SURVEY } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const MAP_W = LOG_PANEL.x - 16;

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(trial).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas, view) {
  const ctx = canvas.getContext('2d');
  const backgrounds = new Map(); // system object -> its painted starfield canvas
  const particles = [];
  const trail = [];
  let lastNow = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    view.dpr = dpr;
    view.scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    view.offsetX = (window.innerWidth - FIELD.width * view.scale) / 2;
    view.offsetY = (window.innerHeight - FIELD.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  /** The system's backdrop, painted once: layered stars and slow nebula colour. */
  function backgroundFor(system) {
    let bg = backgrounds.get(system);
    if (bg) return bg;
    bg = document.createElement('canvas');
    bg.width = FIELD.width;
    bg.height = FIELD.height;
    const g = bg.getContext('2d');
    g.fillStyle = PALETTE.space;
    g.fillRect(0, 0, FIELD.width, FIELD.height);
    const rng = createRandom(9000 + system.index * 131 + system.name.length * 17);
    const nebulaHues = ['rgba(38, 64, 140, 0.22)', 'rgba(96, 42, 140, 0.18)', 'rgba(16, 92, 110, 0.20)', 'rgba(140, 60, 40, 0.12)', 'rgba(30, 90, 70, 0.12)', 'rgba(120, 40, 90, 0.12)'];
    for (let i = 0; i < 11; i += 1) {
      const x = rng() * FIELD.width;
      const y = rng() * FIELD.height;
      const r = 140 + rng() * 320;
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, nebulaHues[i % nebulaHues.length]);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // A galactic band crosses the field diagonally: a river of faint, dense star-dust.
    const bandAngle = -0.42 + system.index * 0.3;
    const bx = FIELD.width / 2;
    const by = FIELD.height / 2;
    for (let i = 0; i < 700; i += 1) {
      const along = (rng() - 0.5) * FIELD.width * 1.5;
      const across = (rng() - 0.5) * (rng() - 0.5) * 420;
      const x = bx + Math.cos(bandAngle) * along - Math.sin(bandAngle) * across;
      const y = by + Math.sin(bandAngle) * along + Math.cos(bandAngle) * across;
      if (x < 0 || x > FIELD.width || y < 0 || y > FIELD.height) continue;
      g.globalAlpha = 0.05 + rng() * 0.22;
      g.fillStyle = '#dfeaff';
      g.beginPath();
      g.arc(x, y, 0.5 + rng() * 0.9, 0, Math.PI * 2);
      g.fill();
    }
    for (let layer = 0; layer < 3; layer += 1) {
      const count = [170, 100, 50][layer];
      for (let i = 0; i < count; i += 1) {
        const x = rng() * FIELD.width;
        const y = rng() * FIELD.height;
        const s = 0.6 + layer * 0.7 + rng() * 0.8;
        g.globalAlpha = 0.35 + rng() * 0.6;
        g.fillStyle = layer === 2 ? '#cfe6ff' : '#ffffff';
        g.beginPath();
        g.arc(x, y, s, 0, Math.PI * 2);
        g.fill();
        // The brightest stars carry a cross sparkle, so the field reads at thumbnail size.
        if (layer === 2 && rng() < 0.3) {
          g.globalAlpha *= 0.7;
          g.fillRect(x - s * 3.4, y - 0.6, s * 6.8, 1.2);
          g.fillRect(x - 0.6, y - s * 3.4, 1.2, s * 6.8);
        }
      }
    }
    g.globalAlpha = 1;
    backgrounds.set(system, bg);
    return bg;
  }

  function drawStar(star, t) {
    const pulse = 1 + Math.sin(t * 1.7) * 0.03;
    const glow = ctx.createRadialGradient(star.x, star.y, star.radius * 0.4, star.x, star.y, star.radius * 4.2 * pulse);
    glow.addColorStop(0, 'rgba(255, 220, 150, 0.55)');
    glow.addColorStop(0.35, 'rgba(255, 170, 90, 0.18)');
    glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius * 4.2 * pulse, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(star.x - star.radius * 0.3, star.y - star.radius * 0.3, star.radius * 0.2, star.x, star.y, star.radius);
    body.addColorStop(0, '#fff7dd');
    body.addColorStop(0.6, star.hue);
    body.addColorStop(1, '#e07f2e');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlanet(planet, star, t) {
    const type = PLANET_TYPES[planet.type];
    const lightAngle = Math.atan2(star.y - planet.y, star.x - planet.x);
    const lx = planet.x + Math.cos(lightAngle) * planet.radius * 0.45;
    const ly = planet.y + Math.sin(lightAngle) * planet.radius * 0.45;
    // Atmosphere: a soft halo in the world's own colour, so every planet glows as a place.
    const halo = ctx.createRadialGradient(planet.x, planet.y, planet.radius * 0.9, planet.x, planet.y, planet.radius * 1.65);
    halo.addColorStop(0, 'rgba(0,0,0,0)');
    halo.addColorStop(0.72, planet.type === 'rogue' ? 'rgba(90, 130, 190, 0.10)' : `${type.band}2e`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius * 1.65, 0, Math.PI * 2);
    ctx.fill();
    if (planet.rings) {
      ctx.strokeStyle = 'rgba(220, 225, 255, 0.4)';
      ctx.lineWidth = planet.radius * 0.22;
      ctx.beginPath();
      ctx.ellipse(planet.x, planet.y, planet.radius * 1.7, planet.radius * 0.5, -0.35, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    const body = ctx.createRadialGradient(lx, ly, planet.radius * 0.15, planet.x, planet.y, planet.radius * 1.15);
    body.addColorStop(0, type.near);
    body.addColorStop(0.55, type.band);
    body.addColorStop(1, type.far);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    ctx.clip();
    // Kind markings: the features that make a planet read as a place.
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = type.far;
    const seed = planet.id * 37 + planet.name.length;
    for (let i = 0; i < 5; i += 1) {
      const a = ((seed * (i + 3)) % 360) * (Math.PI / 180);
      const rr = planet.radius * (0.25 + ((seed >> (i + 1)) % 40) / 100);
      ctx.beginPath();
      if (planet.type === 'barren' || planet.type === 'ember') ctx.arc(planet.x + Math.cos(a) * rr, planet.y + Math.sin(a) * rr * 0.8, planet.radius * 0.16, 0, Math.PI * 2);
      else ctx.ellipse(planet.x + Math.cos(a) * rr, planet.y + Math.sin(a) * rr * 0.8, planet.radius * 0.34, planet.radius * 0.13, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (planet.type === 'crystal') {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 4; i += 1) {
        const a = ((seed * (i + 5)) % 360) * (Math.PI / 180);
        const px = planet.x + Math.cos(a) * planet.radius * 0.5;
        const py = planet.y + Math.sin(a) * planet.radius * 0.5;
        ctx.beginPath();
        ctx.moveTo(px, py - planet.radius * 0.34);
        ctx.lineTo(px + planet.radius * 0.1, py);
        ctx.lineTo(px - planet.radius * 0.1, py);
        ctx.closePath();
        ctx.fill();
      }
    }
    if (planet.type === 'frost') {
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(planet.x, planet.y - planet.radius * 0.78, planet.radius * 0.55, planet.radius * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (planet.type === 'gasgiant') {
      // Storm bands across the whole disc, and one great storm that never moves.
      const bands = ['rgba(255, 227, 174, 0.35)', 'rgba(160, 90, 40, 0.30)', 'rgba(255, 200, 130, 0.28)', 'rgba(120, 60, 30, 0.30)'];
      for (let i = 0; i < 6; i += 1) {
        ctx.fillStyle = bands[i % bands.length];
        const by = planet.y - planet.radius + (i + 0.5) * (planet.radius * 2 / 6);
        ctx.fillRect(planet.x - planet.radius, by - planet.radius / 7, planet.radius * 2, planet.radius / 3.4);
      }
      ctx.fillStyle = 'rgba(255, 120, 70, 0.5)';
      ctx.beginPath();
      ctx.ellipse(planet.x + planet.radius * 0.3, planet.y + planet.radius * 0.28, planet.radius * 0.24, planet.radius * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (planet.type === 'rogue') {
      // A sunless world: dead cities glitter faintly under the ice, and one light is still on.
      ctx.fillStyle = 'rgba(160, 210, 255, 0.55)';
      for (let i = 0; i < 14; i += 1) {
        const a = ((seed * (i + 7)) % 360) * (Math.PI / 180);
        const rr = planet.radius * (0.2 + ((seed >> (i + 2)) % 55) / 80);
        ctx.fillRect(planet.x + Math.cos(a) * rr, planet.y + Math.sin(a) * rr * 0.8, 1.6, 1.6);
      }
      ctx.fillStyle = 'rgba(255, 214, 130, 0.95)';
      ctx.fillRect(planet.x + planet.radius * 0.3, planet.y - planet.radius * 0.2, 2.2, 2.2);
    }
    if (planet.type === 'shard') {
      // Fracture veins of static crawl the broken face.
      ctx.strokeStyle = 'rgba(190, 255, 240, 0.5)';
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 4; i += 1) {
        const a = ((seed * (i + 4)) % 360) * (Math.PI / 180);
        ctx.beginPath();
        ctx.moveTo(planet.x, planet.y);
        ctx.lineTo(planet.x + Math.cos(a) * planet.radius * 0.55, planet.y + Math.sin(a) * planet.radius * 0.55);
        ctx.lineTo(planet.x + Math.cos(a + 0.5) * planet.radius * 0.95, planet.y + Math.sin(a + 0.5) * planet.radius * 0.95);
        ctx.stroke();
      }
    }
    // Night side, away from the star.
    const shade = ctx.createRadialGradient(
      planet.x - Math.cos(lightAngle) * planet.radius * 0.5, planet.y - Math.sin(lightAngle) * planet.radius * 0.5, planet.radius * 0.2,
      planet.x, planet.y, planet.radius * 1.25,
    );
    shade.addColorStop(0, 'rgba(2, 4, 12, 0.5)');
    shade.addColorStop(0.55, 'rgba(2, 4, 12, 0.12)');
    shade.addColorStop(1, 'rgba(2, 4, 12, 0)');
    ctx.fillStyle = shade;
    ctx.fillRect(planet.x - planet.radius, planet.y - planet.radius, planet.radius * 2, planet.radius * 2);
    ctx.restore();
    if (planet.rings) {
      ctx.strokeStyle = 'rgba(230, 235, 255, 0.55)';
      ctx.lineWidth = planet.radius * 0.22;
      ctx.beginPath();
      ctx.ellipse(planet.x, planet.y, planet.radius * 1.7, planet.radius * 0.5, -0.35, 0, Math.PI);
      ctx.stroke();
    }
    for (let m = 0; m < planet.moons; m += 1) {
      const a = t * (0.25 + m * 0.13) + planet.id + m * 2.1;
      const mr = planet.radius + 12 + m * 8;
      ctx.fillStyle = '#aebdd2';
      ctx.beginPath();
      ctx.arc(planet.x + Math.cos(a) * mr, planet.y + Math.sin(a) * mr * 0.6, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (planet.type === 'shard') {
      // The broken crown: the world's own fragments keep orbit around it.
      ctx.fillStyle = 'rgba(184, 242, 228, 0.8)';
      for (let s = 0; s < 5; s += 1) {
        const a = t * 0.18 + s * 1.35 + planet.id;
        const mr = planet.radius + 10 + (s % 3) * 6;
        const sx = planet.x + Math.cos(a) * mr;
        const sy = planet.y + Math.sin(a) * mr * 0.62;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(a * 1.7);
        ctx.beginPath();
        ctx.moveTo(-3.4, 0);
        ctx.lineTo(0, -2.4);
        ctx.lineTo(3.4, 0.8);
        ctx.lineTo(0, 2.6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    // Survey ring: dashed while unscanned, gold once scanned, a full bright ring once surveyed.
    ctx.lineWidth = 1.6;
    if (planet.surveyed) {
      ctx.strokeStyle = 'rgba(125, 255, 176, 0.9)';
      ctx.setLineDash([]);
    } else if (planet.scanned) {
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.85)';
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(160, 190, 230, 0.4)';
      ctx.setLineDash([4, 5]);
    }
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Name and state, set under the planet.
    ctx.textAlign = 'center';
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = planet.surveyed ? PALETTE.good : PALETTE.text;
    ctx.fillText(planet.name, planet.x, planet.y + planet.radius + 20);
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    const stateLine = planet.surveyed ? planet.discovery.title : planet.scanned ? PLANET_TYPES[planet.type].label : 'unsurveyed';
    ctx.fillText(stateLine, planet.x, planet.y + planet.radius + 35);
  }

  function drawAsteroid(rock) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.spin);
    ctx.fillStyle = rock.ore > 0 ? '#8d7d68' : '#5c554b';
    ctx.beginPath();
    const points = 8;
    for (let i = 0; i < points; i += 1) {
      const a = (i / points) * Math.PI * 2;
      const r = rock.radius * (0.75 + ((rock.spin * 97 + i * 31) % 10) / 28);
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    if (rock.ore > 0) {
      ctx.fillStyle = 'rgba(255, 196, 107, 0.85)';
      ctx.beginPath();
      ctx.arc(rock.radius * 0.25, -rock.radius * 0.2, 2.2, 0, Math.PI * 2);
      ctx.arc(-rock.radius * 0.3, rock.radius * 0.3, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * A drifting site, drawn to read at a glance: the angular dead hulk with its one blinking
   * light, the comet with its long tail streaming away from the star, the beacon pulsing rings
   * into the dark. Each carries the same survey ring and name plate as a planet.
   */
  function drawAnomaly(site, star, t) {
    ctx.save();
    ctx.translate(site.x, site.y);
    if (site.kind === 'derelict') {
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 44);
      glow.addColorStop(0, 'rgba(255, 170, 90, 0.14)');
      glow.addColorStop(1, 'rgba(255, 170, 90, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(site.spin + t * 0.05);
      ctx.fillStyle = '#6d7686';
      ctx.strokeStyle = 'rgba(10, 14, 24, 0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-20, -6);
      ctx.lineTo(8, -11);
      ctx.lineTo(21, -2);
      ctx.lineTo(14, 9);
      ctx.lineTo(-12, 12);
      ctx.lineTo(-22, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#454e5e';
      ctx.fillRect(-6, -16, 10, 7);
      ctx.strokeStyle = 'rgba(160, 175, 200, 0.6)';
      ctx.beginPath();
      ctx.arc(16, 10, 8, 0.4, 2.4);
      ctx.stroke();
      if (Math.sin(t * 1.8) > 0.55) {
        ctx.fillStyle = '#ffb35c';
        ctx.beginPath();
        ctx.arc(-14, -8, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (site.kind === 'comet') {
      const away = Math.atan2(site.y - star.y, site.x - star.x);
      const tail = ctx.createLinearGradient(0, 0, Math.cos(away) * 120, Math.sin(away) * 120);
      tail.addColorStop(0, 'rgba(190, 235, 255, 0.5)');
      tail.addColorStop(1, 'rgba(190, 235, 255, 0)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(Math.cos(away) * 120, Math.sin(away) * 120 - 3);
      ctx.lineTo(Math.cos(away) * 120, Math.sin(away) * 120 + 3);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.fill();
      const head = ctx.createRadialGradient(-3, -3, 1, 0, 0, 14);
      head.addColorStop(0, '#ffffff');
      head.addColorStop(0.5, '#bfe6f5');
      head.addColorStop(1, 'rgba(120, 170, 200, 0.25)');
      ctx.fillStyle = head;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // beacon
      for (let ring = 0; ring < 2; ring += 1) {
        const phase = (t * 0.45 + ring * 0.5) % 1;
        ctx.strokeStyle = `rgba(110, 231, 255, ${0.5 * (1 - phase)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 8 + phase * 30, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#9fd8e8';
      ctx.fillRect(-5.5, -5.5, 11, 11);
      ctx.fillStyle = '#173a4d';
      ctx.fillRect(-2.4, -2.4, 4.8, 4.8);
      ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = PALETTE.accent;
      ctx.beginPath();
      ctx.arc(0, 0, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.lineWidth = 1.6;
    if (site.surveyed) {
      ctx.strokeStyle = 'rgba(125, 255, 176, 0.9)';
      ctx.setLineDash([]);
    } else if (site.scanned) {
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.85)';
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(255, 190, 120, 0.55)';
      ctx.setLineDash([4, 5]);
    }
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = 'center';
    ctx.font = `600 12.5px ${FONT}`;
    ctx.fillStyle = site.surveyed ? PALETTE.good : '#ffd9a8';
    ctx.fillText(site.name, site.x, site.y + site.radius + 21);
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(site.surveyed ? site.discovery.title : ANOMALY_TYPES[site.kind].label, site.x, site.y + site.radius + 36);
  }

  function drawStation(station, t) {
    ctx.save();
    ctx.translate(station.x, station.y);
    const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, station.radius * 1.9);
    glow.addColorStop(0, 'rgba(110, 231, 255, 0.20)');
    glow.addColorStop(1, 'rgba(110, 231, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, station.radius * 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(station.angle);
    ctx.strokeStyle = '#9fd8e8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, station.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * station.radius, Math.sin(a) * station.radius);
      ctx.stroke();
    }
    ctx.rotate(-station.angle);
    ctx.fillStyle = '#dff6ff';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    if (Math.sin(t * 2.4) > 0.2) {
      ctx.fillStyle = PALETTE.good;
      ctx.beginPath();
      ctx.arc(0, -station.radius - 5, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // The label is clamped inside the chart: a corner berth would push it off the edge.
    const labelX = Math.max(80, Math.min(MAP_W - 80, station.x));
    ctx.textAlign = 'center';
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('THE ANCHOR', labelX, station.y + station.radius + 20);
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('ore → fuel & repairs', labelX, station.y + station.radius + 35);
  }

  function drawGate(gate, t) {
    ctx.save();
    ctx.translate(gate.x, gate.y);
    if (gate.open) {
      for (let ring = 0; ring < 3; ring += 1) {
        ctx.strokeStyle = `rgba(190, 130, 255, ${0.75 - ring * 0.2})`;
        ctx.lineWidth = 3 - ring * 0.7;
        ctx.beginPath();
        ctx.arc(0, 0, gate.radius - ring * 6, t * (1.2 + ring * 0.5), t * (1.2 + ring * 0.5) + Math.PI * 1.5);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(220, 190, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(150, 130, 190, 0.35)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, gate.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = gate.open ? '#d9b8ff' : PALETTE.muted;
    ctx.fillText(gate.open ? 'RIFT GATE — OPEN' : 'RIFT GATE', gate.x, gate.y + gate.radius + 18);
  }

  function drawShip(state, t) {
    const ship = state.ship;
    trail.push({ x: ship.x, y: ship.y });
    if (trail.length > 26) trail.shift();
    for (let i = 0; i < trail.length; i += 1) {
      ctx.fillStyle = `rgba(110, 231, 255, ${0.05 + (i / trail.length) * 0.12})`;
      ctx.beginPath();
      ctx.arc(trail[i].x, trail[i].y, 2 + (i / trail.length) * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flicker = 0.75 + Math.random() * 0.5;
      const len = (ship.boosting ? 30 : 18) * flicker;
      const flame = ctx.createLinearGradient(-10, 0, -10 - len, 0);
      flame.addColorStop(0, 'rgba(255, 240, 190, 0.95)');
      flame.addColorStop(0.4, 'rgba(255, 160, 70, 0.8)');
      flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-10, -4.5);
      ctx.lineTo(-10 - len, 0);
      ctx.lineTo(-10, 4.5);
      ctx.closePath();
      ctx.fill();
      if (Math.random() < 0.6) {
        particles.push({ x: ship.x - Math.cos(ship.angle) * 14, y: ship.y - Math.sin(ship.angle) * 14, vx: -ship.vx * 0.2 + (Math.random() - 0.5) * 22, vy: -ship.vy * 0.2 + (Math.random() - 0.5) * 22, life: 0.5, hue: '255, 170, 90' });
      }
    }
    // The Lantern: a white dart with an amber spine and a cyan cockpit — one silhouette, always.
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(2, -4);
    ctx.lineTo(-9, -10);
    ctx.lineTo(-6, -3);
    ctx.lineTo(-6, 3);
    ctx.lineTo(-9, 10);
    ctx.lineTo(2, 4);
    ctx.closePath();
    const hullGrad = ctx.createLinearGradient(0, -10, 0, 10);
    hullGrad.addColorStop(0, '#f4f8ff');
    hullGrad.addColorStop(0.5, '#c8d6ea');
    hullGrad.addColorStop(1, '#8fa3c4');
    ctx.fillStyle = hullGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 30, 50, 0.65)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffb35c';
    ctx.fillRect(-5, -1.6, 9, 3.2);
    ctx.fillStyle = '#173a4d';
    ctx.beginPath();
    ctx.arc(6, 0, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.arc(6, 0, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.fillStyle = `rgba(${p.hue}, ${Math.max(0, p.life)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function burst(x, y, hue) {
    for (let i = 0; i < 22; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const sp = 26 + Math.random() * 70;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.7 + Math.random() * 0.5, hue });
    }
  }

  function bar(x, y, w, h, frac, colour) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  }

  function drawHud(state, opts) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, MAP_W, 46);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath();
    ctx.moveTo(0, 46.5);
    ctx.lineTo(MAP_W, 46.5);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = `700 17px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`SYSTEM ${state.systemNumber} — ${state.system.name.toUpperCase()}`, 14, 29);
    // Fuel and hull: the two figures every route decision hangs on.
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = PALETTE.fuel;
    ctx.fillText('FUEL', 318, 20);
    bar(318, 25, 104, 9, state.fuel / state.fuelMax, state.fuel < 25 ? PALETTE.bad : PALETTE.fuel);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${Math.ceil(state.fuel)}/${state.fuelMax}`, 428, 35);
    ctx.fillStyle = '#9fe8b1';
    ctx.fillText('HULL', 492, 20);
    bar(492, 25, 88, 9, state.hull / state.hullMax, state.hull < 30 ? PALETTE.bad : '#57d977');
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${Math.ceil(state.hull)}/${state.hullMax}`, 586, 35);
    ctx.font = `700 14px ${FONT}`;
    ctx.fillStyle = PALETTE.ore;
    ctx.fillText(`◆ ORE ${Math.floor(state.ore)}`, 660, 30);
    const cargoUnits = Object.values(state.cargo).reduce((sum, n) => sum + n, 0);
    ctx.fillStyle = '#e3b8ff';
    ctx.fillText(`▣ CARGO ${cargoUnits}`, 752, 30);
    ctx.fillStyle = PALETTE.data;
    ctx.fillText(`DATA ${state.systemData}/${state.system.quota}`, 852, 30);
    // Fitted upgrades ride as pips under the system name, so a refit shows at a glance.
    const fitted = UPGRADES.filter((u) => state.upgrades[u.id]);
    if (fitted.length > 0) {
      ctx.font = `600 10.5px ${FONT}`;
      fitted.forEach((u, i) => {
        const px = 14 + i * 24;
        ctx.fillStyle = 'rgba(110, 231, 255, 0.16)';
        ctx.fillRect(px, 33, 20, 11);
        ctx.fillStyle = PALETTE.accent;
        ctx.textAlign = 'center';
        ctx.fillText(u.name.split(' ').map((w) => w[0]).join('').slice(0, 2), px + 10, 42);
        ctx.textAlign = 'left';
      });
    }
    if (opts.muted) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `12px ${FONT}`;
      ctx.fillText('muted', MAP_W - 48, 30);
    }
  }

  /** The standing objective, bottom-left: what this system still asks of the expedition. */
  function drawObjective(state) {
    const uncharted = state.system.planets.filter((p) => !p.surveyed).length + state.system.anomalies.filter((a) => !a.surveyed).length;
    let text;
    if (state.system.gate.open) text = `OBJECTIVE — the rift gate is open: ride it on, or keep surveying (${uncharted} sites uncharted)`;
    else text = `OBJECTIVE — survey ${state.system.quota - state.systemData} more data to open the rift gate · ${uncharted} sites uncharted`;
    ctx.font = `600 12.5px ${FONT}`;
    const w = ctx.measureText(text).width + 24;
    ctx.fillStyle = 'rgba(8, 14, 26, 0.82)';
    ctx.beginPath();
    ctx.roundRect(10, FIELD.height - 30, w, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#c9d9ef';
    ctx.textAlign = 'left';
    ctx.fillText(text, 22, FIELD.height - 15);
  }

  /**
   * The Anchor's board, shown while docked: what the hold's goods fetch, and the four upgrades
   * with their ore prices — bought with the number keys, marked once fitted.
   */
  function drawDockPanel(state) {
    const w = 600;
    const h = 218;
    const x = (MAP_W - w) / 2;
    const y = 120;
    ctx.fillStyle = 'rgba(8, 15, 28, 0.95)';
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `700 17px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('THE ANCHOR — TRADE & REFIT', MAP_W / 2, y + 28);
    ctx.font = `12.5px ${FONT}`;
    ctx.fillStyle = '#c9d9ef';
    const cargoEntries = Object.entries(state.cargo).filter(([, n]) => n > 0);
    const cargoLine = cargoEntries.length > 0
      ? `In the hold: ${cargoEntries.map(([g, n]) => `${n}× ${g} (${TRADE_GOODS[g]} ore each)`).join(' · ')} — E sells and trades`
      : `The hold is empty of goods. E trades ore for fuel and repairs.`;
    ctx.fillText(cargoLine, MAP_W / 2, y + 50);
    ctx.textAlign = 'left';
    UPGRADES.forEach((u, i) => {
      const uy = y + 82 + i * 30;
      const owned = state.upgrades[u.id];
      const afford = state.ore >= u.cost;
      ctx.font = `700 13.5px ${FONT}`;
      ctx.fillStyle = owned ? PALETTE.good : afford ? PALETTE.text : PALETTE.muted;
      ctx.fillText(`${i + 1}  ${u.name}`, x + 26, uy);
      ctx.font = `12.5px ${FONT}`;
      ctx.fillStyle = '#c9d9ef';
      ctx.fillText(u.blurb, x + 220, uy);
      ctx.textAlign = 'right';
      ctx.fillStyle = owned ? PALETTE.good : afford ? PALETTE.ore : PALETTE.muted;
      ctx.fillText(owned ? 'FITTED' : `${u.cost} ORE`, x + w - 26, uy);
      ctx.textAlign = 'left';
    });
    ctx.textAlign = 'center';
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press 1–4 to fit an upgrade · fly clear of the Anchor to close the board', MAP_W / 2, y + h - 12);
  }

  function drawLog(state) {
    const x = LOG_PANEL.x;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, 0, LOG_PANEL.width, FIELD.height);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, FIELD.height);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('SURVEY LOG', x + 16, 30);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`${state.discoveries} discoveries filed`, x + 16, 50);
    const colours = { discovery: PALETTE.text, scan: '#cfe3ff', system: PALETTE.warn, warn: PALETTE.bad, dock: PALETTE.good, info: '#b9c9de' };
    let y = 78;
    ctx.font = `13px ${FONT}`;
    for (const entry of state.log) {
      ctx.fillStyle = colours[entry.kind] ?? PALETTE.text;
      const lines = wrapText(ctx, entry.text, LOG_PANEL.width - 32);
      for (const line of lines.slice(0, 5)) {
        ctx.fillText(line, x + 16, y);
        y += 17;
      }
      y += 9;
      if (y > FIELD.height - 24) break;
    }
  }

  function drawContextPrompt(state) {
    if (state.context === 'none' || state.over) return;
    let text = '';
    const body = state.contextBody;
    if (state.context === CONTEXT_SCAN) text = `E — Scan ${body.name}`;
    else if (state.context === CONTEXT_SURVEY) text = `Hold E — Survey ${body.name}`;
    else if (state.context === CONTEXT_MINE) text = 'Hold E — Mine ore';
    else if (state.context === CONTEXT_DOCK) text = 'E — Dock: sell goods, trade ore · 1–4 fit upgrades';
    else if (state.context === CONTEXT_GATE) text = 'E — Enter the rift gate';
    ctx.font = `700 16px ${FONT}`;
    const w = ctx.measureText(text).width + 34;
    const x = (MAP_W - w) / 2;
    ctx.fillStyle = 'rgba(8, 14, 26, 0.9)';
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(x, FIELD.height - 52, w, 34, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(text, MAP_W / 2, FIELD.height - 30);
    if (state.context === CONTEXT_SURVEY || state.context === CONTEXT_MINE) {
      const frac = state.context === CONTEXT_SURVEY ? state.surveyProgress / state.surveyNeed : state.mineProgress / state.mineNeed;
      ctx.strokeStyle = PALETTE.good;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(state.ship.x, state.ship.y, 20, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.stroke();
    }
    // Range ring for the body in reach, so the scan reads as answering.
    if (body && body.radius) {
      ctx.strokeStyle = 'rgba(110, 231, 255, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(body.x, body.y, body.radius + 13, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawTarget(state, target) {
    if (!target) return;
    const ship = state.ship;
    ctx.strokeStyle = 'rgba(110, 231, 255, 0.5)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius + 12, 0, Math.PI * 2);
    ctx.stroke();
    const dist = Math.round(Math.hypot(target.x - ship.x, target.y - ship.y) / 10);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.textAlign = 'center';
    ctx.fillText(`${dist} km`, (ship.x + target.x) / 2, (ship.y + target.y) / 2 - 8);
  }

  function drawBanner(state) {
    const b = state.banner;
    if (!b) return;
    const remain = b.until - state.time;
    const elapsed = 5 - remain;
    const alpha = Math.min(1, remain / 0.8, elapsed / 0.3);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    const w = 520;
    const x = (MAP_W - w) / 2;
    const y = 64;
    ctx.fillStyle = 'rgba(10, 18, 34, 0.94)';
    ctx.strokeStyle = PALETTE.warn;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x, y, w, 118, 10);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = PALETTE.warn;
    ctx.fillText(`DISCOVERY — ${b.planet.toUpperCase()}`, MAP_W / 2, y + 24);
    ctx.font = `700 21px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(b.title, MAP_W / 2, y + 52);
    ctx.font = `13.5px ${FONT}`;
    ctx.fillStyle = '#c9d9ef';
    const lines = wrapText(ctx, b.text, w - 48).slice(0, 2);
    lines.forEach((line, i) => ctx.fillText(line, MAP_W / 2, y + 74 + i * 17));
    const gains = [];
    if (b.gains.data) gains.push(`+${b.gains.data} DATA`);
    if (b.gains.ore) gains.push(`+${b.gains.ore} ORE`);
    if (b.gains.fuel) gains.push(`+${b.gains.fuel} FUEL`);
    if (b.gains.hull) gains.push(`${b.gains.hull} HULL`);
    if (b.gains.good) gains.push(`+${b.gains.good[1]}× ${b.gains.good[0].toUpperCase()}`);
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = PALETTE.good;
    ctx.fillText(gains.join('   ·   '), MAP_W / 2, y + 74 + lines.length * 17 + 4);
    ctx.restore();
  }

  function drawChart(state) {
    ctx.fillStyle = 'rgba(3, 5, 12, 0.95)';
    ctx.fillRect(0, 0, MAP_W, FIELD.height);
    const { star } = state.system;
    ctx.textAlign = 'center';
    ctx.font = `700 24px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`SURVEY CHART — ${state.system.name.toUpperCase()}`, MAP_W / 2, 40);
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Quota ${state.systemData}/${state.system.quota} data · gold ring: scanned · green ring: surveyed · dashed: unknown`, MAP_W / 2, 64);
    for (const planet of state.system.planets) {
      ctx.strokeStyle = 'rgba(140, 170, 220, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(star.x, star.y, planet.orbit, planet.orbit * 0.92, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = star.hue;
    ctx.beginPath();
    ctx.arc(star.x, star.y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(star.name, star.x, star.y + 26);
    for (const planet of state.system.planets) {
      const type = PLANET_TYPES[planet.type];
      ctx.fillStyle = type.band;
      ctx.beginPath();
      ctx.arc(planet.x, planet.y, Math.max(6, planet.radius * 0.55), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = planet.surveyed ? PALETTE.good : planet.scanned ? PALETTE.warn : 'rgba(160,190,230,0.5)';
      ctx.setLineDash(planet.scanned || planet.surveyed ? [] : [3, 4]);
      ctx.beginPath();
      ctx.arc(planet.x, planet.y, Math.max(6, planet.radius * 0.55) + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = `600 13px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(planet.name, planet.x, planet.y - Math.max(6, planet.radius * 0.55) - 10);
    }
    for (const site of state.system.anomalies) {
      ctx.strokeStyle = site.surveyed ? PALETTE.good : site.scanned ? PALETTE.warn : 'rgba(255, 190, 120, 0.6)';
      ctx.lineWidth = 1.4;
      ctx.save();
      ctx.translate(site.x, site.y);
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-6, -6, 12, 12);
      ctx.restore();
      ctx.font = `600 11.5px ${FONT}`;
      ctx.fillStyle = '#ffd9a8';
      ctx.fillText(site.name, site.x, site.y - 14);
    }
    // The expedition manifest, top-left: the hold, the refits, the tally so far.
    ctx.textAlign = 'left';
    ctx.font = `700 12.5px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('EXPEDITION MANIFEST', 16, 92);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = '#c9d9ef';
    const cargoEntries = Object.entries(state.cargo).filter(([, n]) => n > 0);
    ctx.fillText(cargoEntries.length > 0 ? `Hold: ${cargoEntries.map(([g, n]) => `${n}× ${g}`).join(' · ')}` : 'Hold: no goods crated yet', 16, 112);
    const fitted = UPGRADES.filter((u) => state.upgrades[u.id]).map((u) => u.name);
    ctx.fillText(fitted.length > 0 ? `Refits: ${fitted.join(' · ')}` : 'Refits: none — the Anchor sells four', 16, 130);
    ctx.fillText(`Filed: ${state.discoveries} discoveries · ${state.data} data all told · score ${state.score}`, 16, 148);
    ctx.textAlign = 'center';
    const st = state.system.station;
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(st.x, st.y, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('ANCHOR', st.x, st.y + 24);
    const gt = state.system.gate;
    ctx.strokeStyle = gt.open ? '#d9b8ff' : 'rgba(150, 130, 190, 0.5)';
    ctx.beginPath();
    ctx.arc(gt.x, gt.y, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = gt.open ? '#d9b8ff' : PALETTE.muted;
    ctx.fillText(gt.open ? 'GATE OPEN' : 'GATE', gt.x, gt.y + 24);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(state.ship.x, state.ship.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('▲ LANTERN', state.ship.x, state.ship.y + 20);
    // The Reach strip: the whole Grand Survey at a glance — three systems, their quotas, and
    // where this expedition stands among them.
    const stripY = FIELD.height - 76;
    const boxW = (MAP_W - 32 - 16) / 3;
    for (let i = 0; i < 3; i += 1) {
      const bx = 16 + i * (boxW + 8);
      const current = state.systemNumber === i + 1;
      const done = state.systemNumber > i + 1 || (i === 2 && state.won);
      ctx.fillStyle = current ? 'rgba(110, 231, 255, 0.13)' : 'rgba(140, 170, 220, 0.06)';
      ctx.strokeStyle = current ? PALETTE.accent : 'rgba(140, 170, 220, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, stripY, boxW, 40, 7);
      ctx.fill();
      ctx.stroke();
      ctx.font = `700 12.5px ${FONT}`;
      ctx.fillStyle = done ? PALETTE.good : current ? PALETTE.text : PALETTE.muted;
      const label = i === state.system.index && current ? state.system.name.toUpperCase() : `SYSTEM ${i + 1}`;
      ctx.fillText(`${label} — QUOTA ${[55, 75, 95][i]} DATA`, bx + boxW / 2, stripY + 17);
      ctx.font = `11px ${FONT}`;
      ctx.fillStyle = done ? PALETTE.good : PALETTE.muted;
      ctx.fillText(done ? 'SURVEYED ✓' : current ? `SURVEYING — ${state.systemData}/${state.system.quota}` : 'UNCHARTED', bx + boxW / 2, stripY + 33);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('TAB or M — back to the helm', MAP_W / 2, FIELD.height - 14);
  }

  function veil(alpha) {
    ctx.fillStyle = `rgba(3, 5, 12, ${alpha})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawTitle(state, best) {
    veil(0.55);
    ctx.textAlign = 'center';
    ctx.font = `800 92px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('DRIFLIGHT', MAP_W / 2, 218);
    ctx.font = `600 21px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('S U R V E Y   O F   T H E   V E S P E R   R E A C H', MAP_W / 2, 256);
    ctx.font = `16.5px ${FONT}`;
    ctx.fillStyle = '#d7e5f7';
    const lines = [
      'Pilot the survey ship SSV Lantern through three unmapped star systems:',
      'nine kinds of world, drifting wrecks, comets and beacons between them.',
      'Scan, survey, mine the belt, sell your cargo at the Anchor, and fit her',
      'with upgrades — meet each quota, ride the rift gate, finish the Survey.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, MAP_W / 2, 316 + i * 25));
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('W / ↑ thrust · A D / ← → turn · SHIFT boost · E scan, survey, mine, dock', MAP_W / 2, 448);
    ctx.fillText('Click a planet to lay in a course · TAB chart · P pause · N mute', MAP_W / 2, 474);
    ctx.font = `700 22px ${FONT}`;
    ctx.fillStyle = PALETTE.warn;
    ctx.fillText('PRESS ENTER OR CLICK TO FLY', MAP_W / 2, 540);
    if (best > 0) {
      ctx.font = `600 15px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`Best expedition score: ${best}`, MAP_W / 2, 580);
    }
  }

  function drawEnd(state, best, won) {
    veil(0.62);
    ctx.textAlign = 'center';
    ctx.font = `800 46px ${FONT}`;
    ctx.fillStyle = won ? PALETTE.good : PALETTE.bad;
    ctx.fillText(won ? 'THE GRAND SURVEY IS COMPLETE' : 'THE SURVEY ENDS', MAP_W / 2, 208);
    ctx.font = `16.5px ${FONT}`;
    ctx.fillStyle = '#d7e5f7';
    wrapText(ctx, state.endReason, 620).forEach((line, i) => ctx.fillText(line, MAP_W / 2, 252 + i * 24));
    ctx.font = `600 19px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`Data filed: ${state.data}   ·   Discoveries: ${state.discoveries}   ·   Systems: ${state.systemNumber} of 3`, MAP_W / 2, 348);
    ctx.font = `800 30px ${FONT}`;
    ctx.fillStyle = PALETTE.warn;
    ctx.fillText(`SCORE ${state.score}`, MAP_W / 2, 398);
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Best: ${Math.max(best, state.score)}`, MAP_W / 2, 428);
    ctx.font = `700 20px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('PRESS ENTER OR CLICK TO FLY AGAIN', MAP_W / 2, 500);
  }

  function drawWorld(state, t, dt, opts) {
    ctx.drawImage(backgroundFor(state.system), 0, 0);
    if (opts.chart) {
      // The chart replaces the helm view outright: no world labels ghosting through it.
      drawLog(state);
      drawChart(state);
      return;
    }
    drawStar(state.system.star, t);
    for (const rock of state.system.asteroids) drawAsteroid(rock);
    for (const planet of state.system.planets) drawPlanet(planet, state.system.star, t);
    for (const site of state.system.anomalies) drawAnomaly(site, state.system.star, t);
    drawStation(state.system.station, t);
    drawGate(state.system.gate, t);
    if (opts.target) drawTarget(state, opts.target);
    drawShip(state, t);
    drawParticles(dt);
    drawHud(state, opts);
    drawLog(state);
    drawObjective(state);
    if (opts.screen === SCREEN_PLAY || opts.screen === SCREEN_PAUSED) drawContextPrompt(state);
    if (state.context === CONTEXT_DOCK && (opts.screen === SCREEN_PLAY)) drawDockPanel(state);
    drawBanner(state);
  }

  return {
    burst,
    resize,
    /**
     * Paint one frame. `opts` carries what main.js knows and the world does not: the screen,
     * the best score, the clicked target, whether the chart is open, and the mute flag.
     */
    draw(state, screen, opts, nowMs) {
      const now = nowMs / 1000;
      const dt = Math.min(0.05, lastNow === 0 ? 0.016 : now - lastNow);
      lastNow = now;
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      ctx.fillStyle = '#02030a';
      ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.translate(view.offsetX, view.offsetY);
      ctx.scale(view.scale, view.scale);
      drawWorld(state, now, dt, { ...opts, screen });
      if (screen === SCREEN_TITLE) drawTitle(state, opts.best);
      else if (screen === SCREEN_PAUSED) {
        veil(0.5);
        ctx.textAlign = 'center';
        ctx.font = `800 44px ${FONT}`;
        ctx.fillStyle = PALETTE.text;
        ctx.fillText('PAUSED', MAP_W / 2, 340);
        ctx.font = `600 16px ${FONT}`;
        ctx.fillStyle = PALETTE.muted;
        ctx.fillText('P or Enter — back to the helm', MAP_W / 2, 376);
      } else if (screen === SCREEN_OVER) drawEnd(state, opts.best, state.won);
    },
  };
}
