// Canvas rendering: the sector, the skiff, and every HUD panel, all drawn
// on one canvas so a screenshot always shows the whole game.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, STAR, SCAN_RING, COLORS, STATION_RANGE } from './config.js';
import { SURVEY_SITES, STATIONS, BELTS, NEBULAE } from './sector.js';
import { nearestUncharted, nearestStation, siteInScanRange, missionRank } from './world.js';

export const SCAN_BUTTON = { x: 1062, y: 612, w: 186, h: 54 };
export const START_BUTTON = { x: 540, y: 556, w: 200, h: 56 };
export const RESTART_BUTTON = { x: 540, y: 556, w: 200, h: 56 };

export function worldToScreen(world, wx, wy) {
  const { zoom } = world.camera;
  return { x: (wx - world.camera.x) * zoom + VIEW_W / 2, y: (wy - world.camera.y) * zoom + VIEW_H / 2 };
}
export function screenToWorld(world, sx, sy) {
  const { zoom } = world.camera;
  return { x: (sx - VIEW_W / 2) / zoom + world.camera.x, y: (sy - VIEW_H / 2) / zoom + world.camera.y };
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.panel;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label, valueText) {
  ctx.fillStyle = '#101a2e';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = color;
  const fw = Math.max(0, Math.min(1, frac)) * w;
  if (fw > 0) {
    ctx.beginPath();
    ctx.roundRect(x, y, fw, h, 5);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 6);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y - 6);
}

function wrapText(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function label(ctx, text, x, y, size = 13, color = COLORS.text) {
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(3,6,14,0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawBody(ctx, world, site, sx, sy, zoom, time, showLabels = true) {
  const r = Math.max(6, site.radius * zoom);
  const pulse = 1 + Math.sin(time * 2 + site.x) * 0.05;
  ctx.save();
  ctx.translate(sx, sy);
  if (site.kind === 'Gas giant') {
    ctx.save();
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(232,169,78,0.55)';
    ctx.lineWidth = Math.max(2, 7 * zoom);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.55, r * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232,169,78,0.3)';
    ctx.lineWidth = Math.max(1, 3 * zoom);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.8, r * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.15, 0, 0, r);
  grad.addColorStop(0, site.color);
  grad.addColorStop(1, site.color2);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  if (site.kind === 'Gas giant') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let i = -2; i <= 2; i += 1) ctx.fillRect(-r, i * r * 0.38, r * 2, r * 0.14);
    ctx.restore();
  }
  if (site.kind === 'Cratered moon' || site.kind === 'Ice planet') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    const spots = [[-0.3, -0.2, 0.22], [0.35, 0.15, 0.18], [0.05, 0.45, 0.14], [-0.45, 0.4, 0.12]];
    for (const [ox, oy, orr] of spots) {
      ctx.beginPath();
      ctx.arc(ox * r, oy * r, orr * r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (site.kind === 'Derelict wreck') {
    ctx.rotate(0.6);
    ctx.fillStyle = '#3a2c22';
    ctx.fillRect(-r * 1.15, -r * 0.28, r * 2.3, r * 0.56);
    ctx.fillStyle = site.color;
    ctx.fillRect(-r * 0.7, -r * 0.42, r * 0.9, r * 0.2);
    ctx.strokeStyle = 'rgba(255,209,102,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r * 0.7, 0);
    ctx.lineTo(r * 1.3, -r * 0.5);
    ctx.stroke();
  }
  if (site.kind.includes('anomaly') || site.kind === 'Signal anomaly' || site.kind === 'Veil anomaly' || site.kind === 'Binary anomaly' || site.kind === 'Silent beacon') {
    ctx.strokeStyle = site.color;
    ctx.globalAlpha = 0.5 + Math.sin(time * 3) * 0.2;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * pulse * 1.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2.5, r * 0.22), 0, Math.PI * 2);
    ctx.fill();
  }
  if (world.charted.has(site.id)) {
    ctx.strokeStyle = COLORS.good;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 7, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  if (!showLabels) return;
  label(ctx, world.charted.has(site.id) ? `${site.name} ✓` : site.name, sx, sy - r - 12, 13);
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.dim;
  const dist = Math.round(Math.hypot(site.x - world.ship.x, site.y - world.ship.y));
  ctx.fillText(world.charted.has(site.id) ? site.kind : `${site.kind} · ${dist} away`, sx, sy + r + 18);
}

function drawShip(ctx, world, sx, sy, time) {
  const ship = world.ship;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 5 + Math.random() * 4;
    const grad = ctx.createLinearGradient(-14, 0, -14 - flick - 10, 0);
    grad.addColorStop(0, '#ffd166');
    grad.addColorStop(1, 'rgba(255,107,53,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-12, 5);
    ctx.lineTo(-14 - flick, 0);
    ctx.lineTo(-12, -5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#dbe7ff';
  ctx.strokeStyle = '#7d94b8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(21, 0);
  ctx.lineTo(-12, 12);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3d5a80';
  ctx.beginPath();
  ctx.ellipse(4, 0, 6, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(-9, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Scan progress ring around the ship
  if (world.scan) {
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy, 30, -Math.PI / 2, -Math.PI / 2 + world.scan.progress * Math.PI * 2);
    ctx.stroke();
    label(ctx, 'SCANNING…', sx, sy - 42, 12, COLORS.accent);
  }
}

function drawMinimap(ctx, world) {
  const mx = 1030, my = 14, mw = 234, mh = 158;
  panel(ctx, mx, my, mw, mh);
  ctx.fillStyle = '#05070f';
  ctx.fillRect(mx + 8, my + 22, mw - 16, mh - 30);
  const sx = (wx) => mx + 8 + (wx / WORLD_W) * (mw - 16);
  const sy = (wy) => my + 22 + (wy / WORLD_H) * (mh - 30);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(sx(STAR.x), sy(STAR.y), 5, 0, Math.PI * 2);
  ctx.fill();
  for (const site of SURVEY_SITES) {
    ctx.fillStyle = world.charted.has(site.id) ? COLORS.good : site.color;
    ctx.beginPath();
    ctx.arc(sx(site.x), sy(site.y), 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const st of STATIONS) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sx(st.x) - 3, sy(st.y) - 3, 6, 6);
  }
  // Viewport rectangle
  const vw = (VIEW_W / world.camera.zoom / WORLD_W) * (mw - 16);
  const vh = (VIEW_H / world.camera.zoom / WORLD_H) * (mh - 30);
  ctx.strokeStyle = 'rgba(232,241,255,0.6)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx(world.camera.x) - vw / 2, sy(world.camera.y) - vh / 2, vw, vh);
  // Ship
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(sx(world.ship.x), sy(world.ship.y));
  ctx.rotate(world.ship.angle);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, 3.6);
  ctx.lineTo(-4, -3.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', mx + 10, my + 16);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${world.charted.size}/14 charted`, mx + mw - 10, my + 16);
}

function drawHud(ctx, world, time) {
  panel(ctx, 16, 14, 560, 92);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('VEIL SURVEY', 30, 38);
  ctx.fillStyle = COLORS.accent;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('SKIFF KITE', 30, 56);
  bar(ctx, 168, 46, 180, 12, world.fuel / 100, world.fuel < 25 ? COLORS.bad : COLORS.accent, 'FUEL', `${Math.ceil(world.fuel)}`);
  bar(ctx, 168, 82, 180, 12, world.hull / 100, world.hull < 30 ? COLORS.bad : COLORS.good, 'HULL', `${Math.ceil(world.hull)}`);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`DATA  ${world.data}`, 372, 46);
  ctx.fillText(`SALVAGE  ${world.salvage}`, 372, 70);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`SITES  ${world.charted.size}/14`, 372, 92);
  const mins = Math.floor(world.elapsed / 60);
  const secs = Math.floor(world.elapsed % 60).toString().padStart(2, '0');
  ctx.textAlign = 'right';
  ctx.fillText(`TIME ${mins}:${secs}`, 562, 38);
  if (world.scoopActive) {
    ctx.fillStyle = COLORS.accent;
    ctx.fillText('SCOOPING FUEL ◆', 562, 92);
  } else if (world.refuelActive) {
    ctx.fillStyle = COLORS.good;
    ctx.fillText('DOCKED — REFUELLING ◆', 562, 92);
  }
  if (world.messageTimer > 0 && world.message) {
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.message, VIEW_W / 2, 128);
  }
  if (world.fuel <= 0 && world.mode === 'play') {
    ctx.fillStyle = COLORS.bad;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`ADRIFT — ${Math.max(0, 4 - world.driftTimer).toFixed(1)}s until the survey ends`, VIEW_W / 2, 150);
  }
  drawMinimap(ctx, world);

  // Discovery log, always visible
  panel(ctx, 16, 468, 470, 238);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', 30, 490);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('latest first', 472, 490);
  ctx.font = '13px system-ui, sans-serif';
  let y = 514;
  const recent = world.log.slice(-4).reverse();
  for (const entry of recent) {
    ctx.fillStyle = entry.startsWith('CHARTED') ? COLORS.good : COLORS.text;
    ctx.textAlign = 'left';
    const lines = wrapText(ctx, entry, 440).slice(0, 2);
    for (const line of lines) {
      ctx.fillText(line, 30, y);
      y += 18;
    }
    y += 6;
    if (y > 690) break;
  }
  if (recent.length === 0) {
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('No discoveries yet.', 30, 514);
  }

  // Controls + scan button
  panel(ctx, 862, 468, 402, 238);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FLY THE KITE', 876, 490);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '13px system-ui, sans-serif';
  const controls = [
    'WASD / arrows — thrust (drifts)',
    'Click a body — set course',
    'E or SCAN — scan in the ring',
    'Wheel — zoom · P pause · M mute · R restart',
  ];
  let cy = 514;
  for (const line of controls) { ctx.fillText(line, 876, cy); cy += 20; }
  const { site, dist } = nearestUncharted(world, world.ship.x, world.ship.y);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 13px system-ui, sans-serif';
  if (site) ctx.fillText(`NEXT: ${site.name} — ${Math.round(dist)} away`, 876, cy + 2);
  // Scan button
  const inRange = site && siteInScanRange(world, site) && !world.charted.has(site.id);
  ctx.fillStyle = inRange ? COLORS.accent : '#2a3a55';
  ctx.strokeStyle = inRange ? '#ffe29a' : COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(SCAN_BUTTON.x, SCAN_BUTTON.y, SCAN_BUTTON.w, SCAN_BUTTON.h, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = inRange ? '#1a1206' : COLORS.dim;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(world.scan ? 'SCANNING…' : '◉  SCAN  [E]', SCAN_BUTTON.x + SCAN_BUTTON.w / 2, SCAN_BUTTON.y + 35);
}

function drawDiscoveryCard(ctx, world) {
  const site = world.card;
  if (!site) return;
  const x = 806, y = 196, w = 458, h = 258;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = site.color;
  ctx.fillRect(x, y, 6, h);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('★  DISCOVERY CHARTED', x + 20, y + 28);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(site.name, x + 20, y + 60);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(site.kind, x + 20, y + 82);
  ctx.fillStyle = COLORS.text;
  ctx.font = '14px system-ui, sans-serif';
  const lines = wrapText(ctx, site.finding, w - 40);
  let ly = y + 110;
  for (const line of lines.slice(0, 3)) { ctx.fillText(line, x + 20, ly); ly += 20; }
  ctx.fillStyle = COLORS.good;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`+${site.data} DATA   +${site.salvage} SALVAGE`, x + 20, y + h - 48);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '13px system-ui, sans-serif';
  const hintLines = wrapText(ctx, `Next — ${site.hint}`, w - 40);
  for (const line of hintLines.slice(0, 2)) { ctx.fillText(line, x + 20, y + h - 24); break; }
}

function drawScene(ctx, world, time, showLabels = true) {
  const { zoom } = world.camera;
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Parallax starfield
  world.sector.stars.forEach((layerStars, layer) => {
    const par = layer === 0 ? 0.25 : 0.5;
    ctx.fillStyle = layer === 0 ? 'rgba(180,200,235,0.55)' : 'rgba(232,241,255,0.9)';
    for (const s of layerStars) {
      const p = worldToScreen({ camera: { x: world.camera.x * par + 1400 * (1 - par), y: world.camera.y * par + 950 * (1 - par), zoom: 1 } }, s.x, s.y);
      if (p.x < -4 || p.x > VIEW_W + 4 || p.y < -4 || p.y > VIEW_H + 4) continue;
      const tw = 0.7 + Math.sin(time * 1.5 + s.tw) * 0.3;
      ctx.globalAlpha = tw;
      ctx.fillRect(p.x, p.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;
  });
  // Nebulae
  for (const neb of NEBULAE) {
    const p = worldToScreen(world, neb.x, neb.y);
    const rx = neb.rx * zoom;
    const ry = neb.ry * zoom;
    if (p.x < -rx || p.x > VIEW_W + rx || p.y < -ry || p.y > VIEW_H + ry) continue;
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(rx, ry));
    grad.addColorStop(0, `rgba(${neb.color},0.20)`);
    grad.addColorStop(1, `rgba(${neb.color},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Belt guide rings + rocks
  ctx.strokeStyle = 'rgba(160,170,190,0.16)';
  ctx.lineWidth = 1;
  for (const belt of BELTS) {
    const p = worldToScreen(world, belt.x, belt.y);
    ctx.beginPath();
    ctx.arc(p.x, p.y, belt.radius * zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#8d99ae';
  for (const rock of world.sector.rocks) {
    const p = worldToScreen(world, rock.x, rock.y);
    const r = Math.max(1.5, rock.r * zoom);
    if (p.x < -20 || p.x > VIEW_W + 20 || p.y < -20 || p.y > VIEW_H + 20) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(rock.rot + time * rock.spin * 0.2);
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(r * 0.3, r * 0.85);
    ctx.lineTo(-r * 0.8, r * 0.5);
    ctx.lineTo(-r * 0.6, -r * 0.7);
    ctx.lineTo(r * 0.5, -r * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Star
  const starP = worldToScreen(world, STAR.x, STAR.y);
  const starR = STAR.radius * zoom;
  const glow = ctx.createRadialGradient(starP.x, starP.y, 0, starP.x, starP.y, starR * 2.2);
  glow.addColorStop(0, 'rgba(255,214,120,0.85)');
  glow.addColorStop(0.35, 'rgba(255,160,60,0.35)');
  glow.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(starP.x, starP.y, starR * 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(starP.x, starP.y, starR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff7dd';
  ctx.beginPath();
  ctx.arc(starP.x, starP.y, starR * 0.72, 0, Math.PI * 2);
  ctx.fill();
  if (showLabels) label(ctx, 'Veil Star — keep clear, it burns', starP.x, starP.y - starR - 12, 12, COLORS.warn);
  // Stations
  for (const st of STATIONS) {
    const p = worldToScreen(world, st.x, st.y);
    const r = Math.max(10, st.radius * zoom);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = '#e8f1ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#16233d';
    ctx.fill();
    ctx.fillStyle = Math.sin(time * 4) > 0 ? COLORS.good : '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(123,241,168,0.45)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, STATION_RANGE * zoom, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (showLabels) label(ctx, `${st.name} — REFUEL`, p.x, p.y - r - 12, 13, COLORS.good);
  }
  // Scan rings for the nearest uncharted site
  const { site: nearSite } = nearestUncharted(world, world.ship.x, world.ship.y);
  if (nearSite && showLabels) {
    const p = worldToScreen(world, nearSite.x, nearSite.y);
    ctx.strokeStyle = 'rgba(255,209,102,0.55)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, (nearSite.radius + SCAN_RING) * zoom, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Sites
  for (const site of SURVEY_SITES) {
    const p = worldToScreen(world, site.x, site.y);
    const r = site.radius * zoom;
    if (p.x < -r - 120 || p.x > VIEW_W + r + 120 || p.y < -r - 60 || p.y > VIEW_H + r + 60) continue;
    drawBody(ctx, world, site, p.x, p.y, zoom, time, showLabels);
  }
  // Waypoint
  if (world.waypoint) {
    const p = worldToScreen(world, world.waypoint.x, world.waypoint.y);
    const shipP = worldToScreen(world, world.ship.x, world.ship.y);
    ctx.strokeStyle = COLORS.accent;
    ctx.setLineDash([5, 7]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(shipP.x, shipP.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(p.x - 9, p.y - 9);
    ctx.lineTo(p.x + 9, p.y + 9);
    ctx.moveTo(p.x + 9, p.y - 9);
    ctx.lineTo(p.x - 9, p.y + 9);
    ctx.stroke();
    if (world.targetSite) label(ctx, `COURSE: ${world.targetSite.name}`, p.x, p.y - 18, 12, COLORS.accent);
  }
  // Ship
  const shipP = worldToScreen(world, world.ship.x, world.ship.y);
  drawShip(ctx, world, shipP.x, shipP.y, time);
  // Heat flash
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255,80,60,${world.flash * 0.18})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

export function renderWorld(ctx, world, time) {
  drawScene(ctx, world, time);
  if (world.mode === 'play' || world.mode === 'paused') {
    drawHud(ctx, world, time);
    drawDiscoveryCard(ctx, world);
  }
  if (world.mode === 'paused') {
    ctx.fillStyle = 'rgba(3,6,14,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_W / 2, 330);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('Press P or click to keep flying', VIEW_W / 2, 366);
  }
}

export function renderTitle(ctx, world, time) {
  const savedCamera = { ...world.camera };
  world.camera = { x: 2800, y: 1900, zoom: 0.21 };
  drawScene(ctx, world, time, false);
  world.camera = savedCamera;
  ctx.fillStyle = 'rgba(3,6,14,0.68)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('A SURVEY IN FOURTEEN STOPS', VIEW_W / 2, 132);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 74px system-ui, sans-serif';
  ctx.fillText('VEIL SURVEY', VIEW_W / 2, 208);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText('Fly the skiff Kite across a star sector. Chart fourteen strange sites,', VIEW_W / 2, 252);
  ctx.fillText('mind your fuel and hull, and bring the log home.', VIEW_W / 2, 280);
  panel(ctx, 330, 316, 620, 168);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BRIEFING', 354, 342);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px system-ui, sans-serif';
  const lines = [
    'Thrust with WASD or arrow keys — the Kite drifts, so plan each burn.',
    'Click a planet to set a course. Press E (or SCAN) inside its ring to chart it.',
    'Refuel at Port Lumen and Haven Relay, or skim the rings of Varn.',
    'Asteroid belts bite. The Veil Star burns. Fourteen sites await.',
  ];
  let y = 368;
  for (const line of lines) { ctx.fillText(line, 354, y); y += 28; }
  ctx.fillStyle = COLORS.accent;
  ctx.beginPath();
  ctx.roundRect(START_BUTTON.x, START_BUTTON.y, START_BUTTON.w, START_BUTTON.h, 10);
  ctx.fill();
  ctx.fillStyle = '#1a1206';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▶  LAUNCH  [Space]', START_BUTTON.x + START_BUTTON.w / 2, START_BUTTON.y + 36);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Keyboard + mouse · sound on · M mutes', VIEW_W / 2, 648);
}

export function renderReport(ctx, world) {
  drawScene(ctx, world, 1);
  ctx.fillStyle = 'rgba(3,6,14,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 330, 96, 620, 528);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MISSION REPORT — SKIFF KITE', VIEW_W / 2, 132);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(world.endTitle || 'SURVEY COMPLETE', VIEW_W / 2, 178);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px system-ui, sans-serif';
  const reasonText = {
    complete: 'Every site in the Veil sector is charted. The log is full.',
    burned: 'The Kite flew too close to the Veil Star.',
    wrecked: 'The hull gave out among the asteroids.',
    adrift: 'Fuel ran out far from any station or ring.',
  }[world.endReason] || '';
  ctx.fillText(reasonText, VIEW_W / 2, 206);
  const mins = Math.floor(world.elapsed / 60);
  const secs = Math.floor(world.elapsed % 60).toString().padStart(2, '0');
  const rows = [
    ['Sites charted', `${world.charted.size} / 14`],
    ['Survey data', `${world.data}`],
    ['Salvage recovered', `${world.salvage}`],
    ['Fuel remaining', `${Math.ceil(world.fuel)}`],
    ['Hull remaining', `${Math.ceil(world.hull)}`],
    ['Mission time', `${mins}:${secs}`],
  ];
  ctx.textAlign = 'left';
  let y = 254;
  for (const [k, v] of rows) {
    ctx.fillStyle = COLORS.dim;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(k, 400, y);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(v, 880, y);
    ctx.textAlign = 'left';
    y += 34;
  }
  ctx.fillStyle = COLORS.good;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(missionRank(world), VIEW_W / 2, 478);
  ctx.fillStyle = COLORS.accent;
  ctx.beginPath();
  ctx.roundRect(RESTART_BUTTON.x, RESTART_BUTTON.y, RESTART_BUTTON.w, RESTART_BUTTON.h, 10);
  ctx.fill();
  ctx.fillStyle = '#1a1206';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('FLY AGAIN  [R]', RESTART_BUTTON.x + RESTART_BUTTON.w / 2, RESTART_BUTTON.y + 35);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('The sector resets with the same fourteen sites.', VIEW_W / 2, 648 - 8);
}
