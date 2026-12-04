// Drawing only: the sector, the skiff, the HUD, the log panel, the minimap and
// the title, pause and report screens, all on one canvas. Nothing here changes
// game state. Text is drawn large and high-contrast so every screenshot reads
// at a glance when shrunk to a contact sheet.
import { FONT, FONT_MONO, PALETTE, SECTOR, VIEW } from './config.js';
import { recentEntries } from './discoveries.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_END = 'end';

/** Screen-space rectangles the loop uses for click targets. */
export function startButtonRect() { return { x: 500, y: 528, w: 280, h: 56 }; }
export function scanButtonRect() { return { x: 1010, y: 646, w: 210, h: 48 }; }
export function restartButtonRect() { return { x: 500, y: 566, w: 280, h: 52 }; }

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.restore();
}

function label(ctx, text, x, y, size, colour, align = 'left', weight = 600) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(4, 8, 18, 0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(trial).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  function drawStars(view, time) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, PALETTE.spaceFar);
    grad.addColorStop(1, PALETTE.space);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const star of view.sector.stars) {
      const depth = star.layer === 1 ? 0.25 : star.layer === 2 ? 0.5 : 1;
      const sx = (star.x - view.camX * depth) * view.zoom + VIEW.width / 2 - 0;
      const sy = (star.y - view.camY * depth) * view.zoom + VIEW.height / 2;
      const wx = ((sx % (VIEW.width + 40)) + VIEW.width + 40) % (VIEW.width + 40) - 20;
      const wy = ((sy % (VIEW.height + 40)) + VIEW.height + 40) % (VIEW.height + 40) - 20;
      const tw = 0.6 + 0.4 * Math.sin(time * 1.7 + star.twinkle);
      ctx.globalAlpha = tw * (0.5 + depth * 0.5);
      ctx.fillStyle = '#dbeafe';
      ctx.fillRect(wx, wy, star.size * depth + 0.6, star.size * depth + 0.6);
    }
    ctx.globalAlpha = 1;
  }

  function toScreen(view, x, y) {
    return {
      x: (x - view.camX) * view.zoom + VIEW.width / 2,
      y: (y - view.camY) * view.zoom + VIEW.height / 2,
    };
  }

  function drawNebulae(view) {
    for (const nebula of view.sector.nebulae) {
      const p = toScreen(view, nebula.x, nebula.y);
      const r = nebula.radius * view.zoom;
      const grad = ctx.createRadialGradient(p.x, p.y, r * 0.1, p.x, p.y, r);
      grad.addColorStop(0, `${nebula.colour}99`);
      grad.addColorStop(1, `${nebula.colour}00`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawStar(view) {
    const star = view.sector.star;
    const p = toScreen(view, star.x, star.y);
    const r = star.radius * view.zoom;
    const glow = ctx.createRadialGradient(p.x, p.y, r * 0.2, p.x, p.y, r * 2.1);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
    glow.addColorStop(0.4, 'rgba(249, 115, 22, 0.22)');
    glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff7cc';
    ctx.beginPath();
    ctx.arc(p.x - r * 0.25, p.y - r * 0.25, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, 'VEYRA', p.x, p.y + r + 20, 15, PALETTE.gold, 'center');
  }

  function drawPlanetMarkings(p, target, r, time) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    const bands = 4;
    for (let i = 0; i < bands; i += 1) {
      const yy = p.y - r + ((i + 0.5) / bands) * r * 2;
      ctx.fillRect(p.x - r, yy - r * 0.08, r * 2, r * 0.16);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    let seed = target.seed;
    const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 7; i += 1) {
      const cx = p.x + (rand() - 0.5) * r * 1.5;
      const cy = p.y + (rand() - 0.5) * r * 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 2 + rand() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Night side shading, drifting slowly with time.
    const shade = ctx.createLinearGradient(p.x - r, p.y, p.x + r, p.y);
    shade.addColorStop(0, 'rgba(0,0,0,0.34)');
    shade.addColorStop(0.55, 'rgba(0,0,0,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    ctx.restore();
    if (target.kind === 'gas giant' || target.id === 'glimmer') {
      ctx.save();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 1.55, r * 0.42, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (target.kind === 'comet') {
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x - r, p.y + r * 0.4);
      ctx.lineTo(p.x - r * 3.4, p.y + r * 1.5);
      ctx.stroke();
      ctx.restore();
    }
    void time;
  }

  function drawBodies(view, state) {
    for (const target of view.sector.bodies) {
      const p = toScreen(view, target.x, target.y);
      const r = Math.max(10, target.radius * view.zoom * 0.92);
      if (p.x < -260 || p.x > VIEW.width + 260 || p.y < -260 || p.y > VIEW.height + 260) continue;
      if (!target.scanned) {
        ctx.save();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
        ctx.setLineDash([4, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r + 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = target.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      drawPlanetMarkings(p, target, r, view.time);
      ctx.strokeStyle = target.scanned ? 'rgba(94, 234, 212, 0.9)' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = target.scanned ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.stroke();
      if (target.scanned) {
        ctx.fillStyle = '#5eead4';
        ctx.font = `700 13px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('✓', p.x, p.y - r - 26);
      }
      const dist = Math.round(Math.hypot(target.x - state.ship.x, target.y - state.ship.y));
      // Labels only when the body's centre is well inside the view: a label
      // centred near the edge would leave a stray fragment in the corner.
      if (p.x < 130 || p.x > VIEW.width - 130 || p.y < 30 || p.y > VIEW.height - 30) continue;
      label(ctx, target.name.toUpperCase(), p.x, p.y - r - 12, 14, '#ffffff', 'center');
      label(ctx, `${target.kind} · ${dist} km`, p.x, p.y + r + 14, 12, PALETTE.muted, 'center', 500);
    }
  }

  function drawStations(view) {
    for (const station of view.sector.stations) {
      const p = toScreen(view, station.x, station.y);
      const r = station.radius * view.zoom * 0.8;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.strokeStyle = '#f2c94c';
      ctx.lineWidth = 3;
      ctx.strokeRect(-r, -r * 0.45, r * 2, r * 0.9);
      ctx.strokeRect(-r * 0.45, -r, r * 0.9, r * 2);
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (p.x < 130 || p.x > VIEW.width - 130 || p.y < 30 || p.y > VIEW.height - 30) continue;
      label(ctx, station.name.toUpperCase(), p.x, p.y - r - 14, 14, PALETTE.gold, 'center');
      label(ctx, station.home ? 'home · refuel + repair' : 'refuel + repair', p.x, p.y + r + 14, 12, PALETTE.muted, 'center', 500);
    }
  }

  function drawBelts(view) {
    for (const belt of view.sector.belts) {
      for (const rock of belt.rocks) {
        const p = toScreen(view, rock.x, rock.y);
        if (p.x < -30 || p.x > VIEW.width + 30 || p.y < -30 || p.y > VIEW.height + 30) continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(rock.spin);
        ctx.fillStyle = '#78716c';
        ctx.beginPath();
        ctx.moveTo(-rock.radius * 0.7, -rock.radius * 0.4);
        ctx.lineTo(rock.radius * 0.5, -rock.radius * 0.7);
        ctx.lineTo(rock.radius * 0.8, rock.radius * 0.3);
        ctx.lineTo(0, rock.radius * 0.7);
        ctx.lineTo(-rock.radius * 0.8, rock.radius * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawShip(view, state) {
    const ship = state.ship;
    const p = toScreen(view, ship.x, ship.y);
    for (const dot of state.trail) {
      const tp = toScreen(view, dot.x, dot.y);
      ctx.globalAlpha = Math.max(0, dot.life) * 0.5;
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ship.angle);
    ctx.scale(1.3, 1.3);
    if (ship.thrusting) {
      const flick = 16 + Math.sin(view.time * 40) * 5;
      ctx.fillStyle = PALETTE.flame;
      ctx.beginPath();
      ctx.moveTo(-14, -5);
      ctx.lineTo(-14 - flick, 0);
      ctx.lineTo(-14, 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(-14, -3);
      ctx.lineTo(-14 - flick * 0.55, 0);
      ctx.lineTo(-14, 3);
      ctx.closePath();
      ctx.fill();
    }
    // A dart silhouette the eye knows at once: long nose, swept wings, twin fins.
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-6, -8);
    ctx.lineTo(-14, -15);
    ctx.lineTo(-11, -4);
    ctx.lineTo(-14, 0);
    ctx.lineTo(-11, 4);
    ctx.lineTo(-14, 15);
    ctx.lineTo(-6, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(6, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (state.scan) {
      const target = state.scan.target;
      const tp = toScreen(view, target.x, target.y);
      ctx.save();
      ctx.strokeStyle = PALETTE.scan;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, target.radius * view.zoom * 0.92 + 16, 0, Math.PI * 2 * state.scan.progress);
      ctx.stroke();
      ctx.restore();
      label(ctx, `SCANNING… ${Math.round(state.scan.progress * 100)}%`, tp.x, tp.y - target.radius - 34, 14, PALETTE.scan, 'center');
    }
    if (state.waypoint) {
      const wp = toScreen(view, state.waypoint.x, state.waypoint.y);
      ctx.save();
      ctx.strokeStyle = PALETTE.waypoint;
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(wp.x, wp.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = PALETTE.waypoint;
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function bar(ctx, x, y, w, h, fraction, colour, labelText, valueText) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x, y, w, h, 5);
    ctx.fill();
    ctx.fillStyle = colour;
    const fw = Math.max(0, Math.min(1, fraction)) * (w - 4);
    if (fw > 0) { roundRect(ctx, x + 2, y + 2, fw, h - 4, 3); ctx.fill(); }
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 12px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, x + 8, y + h / 2 + 0.5);
    ctx.textAlign = 'right';
    ctx.fillText(valueText, x + w - 8, y + h / 2 + 0.5);
  }

  function drawHud(view, state, best) {
    panel(ctx, 12, 10, 1256, 58, 0.88);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 20px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('VEIL SURVEY', 28, 30);
    ctx.font = `500 12px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('STARLIGHT CHARTER', 28, 52);
    ctx.fillStyle = PALETTE.data;
    ctx.font = `800 26px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(`DATA ${Math.round(state.data)}`, 250, 32);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 12px ${FONT_MONO}`;
    ctx.fillText(`SALVAGE ${state.salvage}`, 250, 54);
    bar(ctx, 470, 20, 190, 20, state.fuel / 100, PALETTE.fuel, 'FUEL', `${Math.round(state.fuel)}%`);
    bar(ctx, 470, 44, 190, 16, state.hull / 100, PALETTE.hull, 'HULL', `${Math.round(state.hull)}%`);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 16px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(`CHARTED ${state.scannedCount}/14`, 690, 30);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 13px ${FONT_MONO}`;
    const sol = 1 + Math.floor(state.elapsed / 45);
    ctx.fillText(`SOL ${sol} · BEST ${Math.round(best)}`, 690, 52);
    const near = view.nearBody;
    ctx.textAlign = 'right';
    ctx.fillStyle = near ? PALETTE.scan : PALETTE.muted;
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(near ? `IN RANGE: ${near.name.toUpperCase()} — press E / SCAN` : 'FLY TO A RINGED WORLD TO SCAN IT', 1252, 39);
  }

  function drawLog(view, state) {
    panel(ctx, 12, 496, 372, 172, 0.86);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('DISCOVERY LOG', 26, 514);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 11px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText('WHAT WAS FOUND', 370, 514);
    const entries = recentEntries(state.log, 5);
    ctx.textAlign = 'left';
    entries.forEach((entry, i) => {
      const y = 540 + i * 24;
      ctx.fillStyle = entry.kind === 'find' ? '#5eead4' : entry.kind === 'warn' ? '#f87171' : '#93a3bd';
      ctx.beginPath();
      ctx.arc(26, y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `500 11px ${FONT_MONO}`;
      ctx.fillText(`SOL ${entry.sol}`, 38, y);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `500 12px ${FONT}`;
      const maxChars = 52;
      const text = entry.text.length > maxChars ? `${entry.text.slice(0, maxChars - 1)}…` : entry.text;
      ctx.fillText(text, 92, y);
    });
  }

  function drawMinimap(view, state) {
    const mx = 1052; const my = 498; const mw = 216; const mh = 134;
    panel(ctx, mx, my, mw, mh, 0.86);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SECTOR CHART', mx + 12, my + 16);
    const sx = (x) => mx + 12 + (x / SECTOR.width) * (mw - 24);
    const sy = (y) => my + 30 + (y / SECTOR.height) * (mh - 42);
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(sx(view.sector.star.x), sy(view.sector.star.y), 6, 0, Math.PI * 2);
    ctx.fill();
    for (const target of view.sector.bodies) {
      ctx.fillStyle = target.scanned ? '#5eead4' : target.colour;
      ctx.beginPath();
      ctx.arc(sx(target.x), sy(target.y), target.scanned ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const station of view.sector.stations) {
      ctx.strokeStyle = '#f2c94c';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx(station.x) - 4, sy(station.y) - 4, 8, 8);
    }
    const ship = state.ship;
    ctx.fillStyle = '#ffffff';
    ctx.save();
    ctx.translate(sx(ship.x), sy(ship.y));
    ctx.rotate(ship.angle);
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.strokeRect(sx(view.camX - VIEW.width / 2 / view.zoom), sy(view.camY - VIEW.height / 2 / view.zoom),
      (VIEW.width / view.zoom / SECTOR.width) * (mw - 24), (VIEW.height / view.zoom / SECTOR.height) * (mh - 42));
  }

  function drawScanButton(view, state) {
    const r = scanButtonRect();
    const enabled = Boolean(view.nearBody && !view.nearBody.scanned && !state.scan);
    ctx.save();
    ctx.globalAlpha = enabled || state.scan ? 1 : 0.45;
    ctx.fillStyle = state.scan ? '#0c4a6e' : '#0369a1';
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.scan;
    ctx.lineWidth = 2;
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.scan ? 'SCANNING…' : 'SCAN  [E]', r.x + r.w / 2, r.y + r.h / 2);
    ctx.restore();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('or click a world, then SCAN', r.x + r.w / 2, r.y + r.h + 14);
    void view;
  }

  function drawCard(state) {
    if (!state.card) return;
    const x = 872; const y = 96; const w = 396;
    ctx.font = `500 14px ${FONT}`;
    const noteLines = wrapText(ctx, state.card.note, w - 44);
    ctx.font = `500 12px ${FONT}`;
    const hintLines = wrapText(ctx, state.card.hint, w - 44);
    const h = 138 + noteLines.length * 20 + hintLines.length * 17;
    panel(ctx, x, y, w, h, 0.94);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 10);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('✦ DISCOVERY', x + 20, y + 26);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 21px ${FONT}`;
    ctx.fillText(state.card.title, x + 20, y + 54);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 13px ${FONT}`;
    ctx.fillText(state.card.kind, x + 20, y + 78);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `500 14px ${FONT}`;
    noteLines.forEach((line, i) => ctx.fillText(line, x + 20, y + 102 + i * 20));
    ctx.fillStyle = PALETTE.data;
    ctx.font = `700 14px ${FONT_MONO}`;
    ctx.fillText(state.card.rewards, x + 20, y + 108 + noteLines.length * 20);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 12px ${FONT}`;
    hintLines.forEach((line, i) => ctx.fillText(line, x + 20, y + h - hintLines.length * 17 + 6 + i * 17));
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(4, 8, 18, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `600 17px ${FONT_MONO}`;
    ctx.fillText('S T A R L I G H T   C H A R T E R   ·   E X P E D I T I O N   7', VIEW.width / 2, 118);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 76px ${FONT}`;
    ctx.fillText('VEIL SURVEY', VIEW.width / 2, 182);
    ctx.fillStyle = PALETTE.data;
    ctx.font = `500 20px ${FONT}`;
    ctx.fillText('Chart fourteen strange sites. Mind your fuel. Trust the log.', VIEW.width / 2, 232);
    panel(ctx, 330, 268, 620, 168, 0.9);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `500 16px ${FONT}`;
    ctx.textAlign = 'left';
    const lines = [
      'WASD / arrow keys — thrust. Drift is real: cut thrust early.',
      'Click a world to set a course, then fly inside its scan ring.',
      'Press E or SCAN — a scan costs a little fuel and fills the log.',
      'Refuel at Lantern Station, Wayfarer Rest, or by scooping Brumal’s rings.',
      'Rocks hurt. The star pulls. The Veil rewards going further.',
    ];
    lines.forEach((line, i) => {
      ctx.fillText(`•  ${line}`, 356, 296 + i * 28);
    });
    const r = startButtonRect();
    ctx.fillStyle = '#0369a1';
    roundRect(ctx, r.x, r.y, r.w, r.h, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.scan;
    ctx.lineWidth = 2;
    roundRect(ctx, r.x, r.y, r.w, r.h, 14);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('BEGIN THE SURVEY', r.x + r.w / 2, r.y + r.h / 2);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 13px ${FONT}`;
    ctx.fillText(`Best survey so far: ${Math.round(best)} data  ·  Sound: M to mute`, VIEW.width / 2, 620);
    void state;
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4, 8, 18, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 52px ${FONT}`;
    ctx.fillText('PAUSED', VIEW.width / 2, 320);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 17px ${FONT}`;
    ctx.fillText('Press P or click to keep flying. R restarts the survey.', VIEW.width / 2, 366);
  }

  function rankFor(state) {
    if (state.ended === 'charted') {
      if (state.elapsed < 300) return 'MASTER CARTOGRAPHER';
      if (state.elapsed < 480) return 'CHARTER PILOT, FIRST CLASS';
      return 'CHARTER PILOT';
    }
    if (state.scannedCount >= 10) return 'SEASONED SURVEYOR';
    if (state.scannedCount >= 6) return 'PROMISING SURVEYOR';
    return 'NOVICE SURVEYOR';
  }

  function drawEnd(state, best) {
    ctx.fillStyle = 'rgba(4, 8, 18, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(ctx, 300, 96, 680, 440, 0.95);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const title = state.ended === 'charted' ? 'SECTOR CHARTED' : state.ended === 'lost' ? 'HULL LOST' : 'ADRIFT';
    ctx.fillStyle = state.ended === 'charted' ? PALETTE.gold : PALETTE.danger;
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText(title, VIEW.width / 2, 146);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `500 16px ${FONT}`;
    const reasonLines = wrapText(ctx, state.endReason, 600);
    reasonLines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 186 + i * 24));
    const rows = [
      ['SITES CHARTED', `${state.scannedCount} / 14`],
      ['SURVEY DATA', `${Math.round(state.data)}`],
      ['SALVAGE', `${state.salvage}`],
      ['FUEL REMAINING', `${Math.round(state.fuel)}%`],
      ['MISSION TIME', `${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}`],
      ['RANK', rankFor(state)],
    ];
    rows.forEach(([k, v], i) => {
      const y = 252 + i * 34;
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 14px ${FONT_MONO}`;
      ctx.textAlign = 'left';
      ctx.fillText(k, 360, y);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 17px ${FONT_MONO}`;
      ctx.textAlign = 'right';
      ctx.fillText(v, 920, y);
    });
    const r = restartButtonRect();
    ctx.fillStyle = '#0369a1';
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.scan;
    ctx.lineWidth = 2;
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SURVEY AGAIN  [R]', r.x + r.w / 2, r.y + r.h / 2);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 13px ${FONT}`;
    ctx.fillText(`Best survey: ${Math.round(best)} data`, VIEW.width / 2, 640);
    void best;
  }

  function draw(state, screen, view) {
    // Shake is a function of the view clock, never Math.random: the same frame
    // paints the same way twice, so a screenshot never ghosts.
    const shakeX = state.shake > 0 ? Math.sin(view.time * 91) * state.shake * 6 : 0;
    const shakeY = state.shake > 0 ? Math.cos(view.time * 83) * state.shake * 6 : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    const fullView = { ...view, sector: state.sector, time: view.time };
    drawStars(fullView, view.time);
    drawNebulae(fullView);
    drawStar(fullView);
    drawBelts(fullView);
    drawStations(fullView);
    drawBodies(fullView, state);
    drawShip(fullView, state);
    ctx.restore();
    if (screen === SCREEN_TITLE) {
      drawTitle(state, view.best);
      return;
    }
    drawHud(fullView, state, view.best);
    if (screen === SCREEN_PLAY) {
      drawLog(fullView, state);
      drawMinimap(fullView, state);
      drawScanButton(fullView, state);
      drawCard(state);
      return;
    }
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_END) drawEnd(state, view.best);
  }

  return { draw };
}
