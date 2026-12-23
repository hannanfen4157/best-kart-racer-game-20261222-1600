// Canvas 2D rendering: canyon, ribbon track with kerbs, karts, crates, HUD,
// minimap, countdown and the results board. Camera follows the player kart.
import { ITEMS, PALETTE, TOTAL_LAPS, VIEW_H, VIEW_W } from './config.js';
import { formatTime, ordinal } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function ribbonPath(ctx, track, laneA, laneB) {
  const { samples, count } = track;
  ctx.beginPath();
  for (let i = 0; i <= count; i++) {
    const s = samples[i % count];
    const x = s.x + s.nx * laneA;
    const y = s.y + s.ny * laneA;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let i = count; i >= 0; i--) {
    const s = samples[i % count];
    ctx.lineTo(s.x + s.nx * laneB, s.y + s.ny * laneB);
  }
  ctx.closePath();
}

function drawSceneryItem(ctx, item) {
  const { x, y, size, rot, tone } = item;
  ctx.save();
  ctx.translate(x, y);
  if (item.kind === 'mesa') {
    // Flat-topped red-rock mesa with strata bands and a long shadow.
    ctx.fillStyle = 'rgba(120,60,30,0.25)';
    ctx.beginPath();
    ctx.ellipse(size * 0.35, size * 0.28, size * 1.05, size * 0.42, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(rot);
    const w = size * 1.7;
    const h = size * 0.95;
    ctx.fillStyle = tone > 0.5 ? PALETTE.mesa : PALETTE.mesaDark;
    roundRect(ctx, -w / 2, -h / 2, w, h, size * 0.32);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,190,130,0.5)';
    roundRect(ctx, -w / 2 + 8, -h / 2 + 8, w - 16, h * 0.34, size * 0.24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,40,20,0.45)';
    ctx.lineWidth = 4;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 12, -h / 2 + (h / 4) * i);
      ctx.lineTo(w / 2 - 12, -h / 2 + (h / 4) * i + (tone - 0.5) * 14);
      ctx.stroke();
    }
  } else if (item.kind === 'cactus') {
    ctx.fillStyle = 'rgba(90,50,20,0.3)';
    ctx.beginPath();
    ctx.ellipse(size * 0.5, size * 0.35, size * 0.85, size * 0.3, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.cactus;
    const arm = (ax, ay, len, dir) => {
      roundRect(ctx, ax - 4, ay, 8, len * dir, 4);
      ctx.fill();
    };
    roundRect(ctx, -6, -size, 12, size * 1.5, 6);
    ctx.fill();
    arm(-16, -size * 0.45, size * 0.55, -1);
    roundRect(ctx, -20, -size * 0.45 - 4, 16, 8, 4);
    ctx.fill();
    arm(12, -size * 0.2, size * 0.45, -1);
    roundRect(ctx, 4, -size * 0.2 - 4, 16, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#ff8fb0';
    ctx.beginPath();
    ctx.arc(0, -size - 3, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'rock') {
    ctx.fillStyle = 'rgba(90,50,20,0.28)';
    ctx.beginPath();
    ctx.ellipse(size * 0.3, size * 0.35, size * 0.9, size * 0.35, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(rot);
    ctx.fillStyle = tone > 0.5 ? PALETTE.rock : '#75573f';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const r = size * (0.7 + 0.35 * Math.sin(i * 2.7 + tone * 9));
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r * 0.78;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,220,180,0.35)';
    ctx.beginPath();
    ctx.ellipse(-size * 0.25, -size * 0.25, size * 0.4, size * 0.22, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'scrub') {
    ctx.strokeStyle = PALETTE.scrub;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 7; i++) {
      const a = rot + i * 0.9;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(Math.cos(a) * size * 0.6, Math.sin(a) * size * 0.6 - 4, Math.cos(a) * size, Math.sin(a) * size - 7);
      ctx.stroke();
    }
  } else if (item.kind === 'bones') {
    ctx.strokeStyle = '#f7efdc';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(-size + i * size * 0.55, 0, size * 0.5, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-size * 1.2, 2);
    ctx.lineTo(size * 1.3, 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTrack(ctx, race) {
  const { track } = race;
  const hw = track.halfWidth;
  // Dusty shoulder, then kerbs (alternating blocks drawn as short ribbons),
  // then the asphalt itself.
  ribbonPath(ctx, track, hw + 26, -hw - 26);
  ctx.fillStyle = '#c98f4e';
  ctx.fill();
  const { samples, count } = track;
  for (let i = 0; i < count; i += 3) {
    ctx.fillStyle = Math.floor(i / 3) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
    for (const side of [1, -1]) {
      ctx.beginPath();
      for (let j = 0; j <= 3; j++) {
        const s = samples[(i + j) % count];
        const x = s.x + s.nx * side * (hw + 13);
        const y = s.y + s.ny * side * (hw + 13);
        if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let j = 3; j >= 0; j--) {
        const s = samples[(i + j) % count];
        ctx.lineTo(s.x + s.nx * side * hw, s.y + s.ny * side * hw);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  ribbonPath(ctx, track, hw, -hw);
  ctx.fillStyle = PALETTE.asphalt;
  ctx.fill();
  // Worn center dashes.
  ctx.strokeStyle = 'rgba(255,246,227,0.5)';
  ctx.lineWidth = 5;
  ctx.setLineDash([26, 34]);
  ctx.beginPath();
  for (let i = 0; i <= count; i++) {
    const s = samples[i % count];
    if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  // Checkered start/finish line.
  const s0 = samples[track.startIndex];
  const cols = 8;
  const rows = 2;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const lane = -hw + ((c + 0.5) / cols) * hw * 2;
      const along = (r - 0.5) * 15;
      const x = s0.x + s0.nx * lane + s0.tx * along;
      const y = s0.y + s0.ny * lane + s0.ty * along;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(s0.ty, s0.tx));
      ctx.fillStyle = (c + r) % 2 === 0 ? '#1d1d22' : '#f7f2e6';
      ctx.fillRect(-7.5, -hw / cols, 15, (hw * 2) / cols);
      ctx.restore();
    }
  }
  // Start gantry banner.
  const g1 = { x: s0.x + s0.nx * (hw + 30), y: s0.y + s0.ny * (hw + 30) };
  const g2 = { x: s0.x - s0.nx * (hw + 30), y: s0.y - s0.ny * (hw + 30) };
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(g1.x, g1.y);
  ctx.lineTo(g2.x, g2.y);
  ctx.stroke();
  ctx.save();
  ctx.translate(s0.x, s0.y);
  ctx.rotate(Math.atan2(s0.ny, s0.nx));
  roundRect(ctx, -105, -21, 210, 42, 10);
  ctx.fillStyle = PALETTE.ink;
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('☀ DUNE DASH 🏁', 0, 1);
  ctx.restore();
}

function drawCrate(ctx, crate, time) {
  if (!crate.ready) return;
  const bob = Math.sin(time * 3 + crate.bob) * 3;
  ctx.save();
  ctx.translate(crate.x, crate.y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 16 - bob, 17, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
  glow.addColorStop(0, 'rgba(255,210,63,0.75)');
  glow.addColorStop(1, 'rgba(255,210,63,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(Math.sin(time * 2 + crate.bob) * 0.14);
  roundRect(ctx, -16, -16, 32, 32, 7);
  ctx.fillStyle = '#ffb703';
  ctx.fill();
  ctx.strokeStyle = '#8a5a00';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#7a2d12';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 1);
  ctx.restore();
}

function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Shadow.
  ctx.fillStyle = 'rgba(60,30,10,0.35)';
  ctx.beginPath();
  ctx.ellipse(4, 7, 24, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(kart.angle);
  // Wheels.
  ctx.fillStyle = '#1d1d22';
  for (const [wx, wy] of [[13, -15], [13, 15], [-13, -16], [-13, 16]]) {
    roundRect(ctx, wx - 7, wy - 5, 14, 10, 3);
    ctx.fill();
  }
  // Body: nose cone, side pods, seat, spoiler.
  ctx.fillStyle = kart.body;
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.quadraticCurveTo(20, -11, 6, -12);
  ctx.lineTo(-14, -13);
  ctx.quadraticCurveTo(-20, 0, -14, 13);
  ctx.lineTo(6, 12);
  ctx.quadraticCurveTo(20, 11, 26, 0);
  ctx.fill();
  ctx.fillStyle = kart.trim;
  ctx.beginPath();
  ctx.moveTo(25, 0);
  ctx.quadraticCurveTo(14, -5, 2, -5);
  ctx.lineTo(2, 5);
  ctx.quadraticCurveTo(14, 5, 25, 0);
  ctx.fill();
  roundRect(ctx, -22, -17, 7, 34, 3); // spoiler
  ctx.fillStyle = kart.body;
  ctx.fill();
  ctx.fillStyle = kart.trim;
  ctx.fillRect(-22, -17, 7, 6);
  ctx.fillRect(-22, 11, 7, 6);
  // Driver: helmet + visor + shoulders.
  ctx.fillStyle = kart.trim;
  ctx.beginPath();
  ctx.ellipse(-4, 0, 10, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kart.body;
  ctx.beginPath();
  ctx.arc(-3, 0, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20242e';
  ctx.beginPath();
  ctx.ellipse(2.5, 0, 4.5, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.ellipse(0, -4, 3.4, 2.2, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Shield bubble + player marker + name tag.
  if (kart.shield > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.strokeStyle = 'rgba(63,191,90,0.9)';
    ctx.fillStyle = 'rgba(63,191,90,0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 30 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌵', 0, -30);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(kart.x, kart.y);
  if (kart.isPlayer) {
    const bounce = Math.sin(time * 5) * 3;
    ctx.fillStyle = PALETTE.gold;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -34 + bounce);
    ctx.lineTo(-9, -48 + bounce);
    ctx.lineTo(9, -48 + bounce);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = `${kart.place}. ${kart.name}`;
  const w = ctx.measureText(label).width + 12;
  roundRect(ctx, -w / 2, 24, w, 17, 8);
  ctx.fillStyle = kart.isPlayer ? 'rgba(255,210,63,0.92)' : 'rgba(43,26,16,0.66)';
  ctx.fill();
  ctx.fillStyle = kart.isPlayer ? PALETTE.ink : PALETTE.cream;
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 33);
  ctx.restore();
}

function drawMinimap(ctx, race) {
  const x = VIEW_W - 236;
  const y = VIEW_H - 196;
  const w = 216;
  const h = 176;
  panel(ctx, x, y, w, h);
  const { samples, count } = race.track;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const s of samples) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  const scale = Math.min((w - 28) / (maxX - minX), (h - 28) / (maxY - minY));
  const ox = x + w / 2 - ((minX + maxX) / 2) * scale;
  const oy = y + h / 2 - ((minY + maxY) / 2) * scale;
  ctx.beginPath();
  for (let i = 0; i <= count; i++) {
    const s = samples[i % count];
    const px = ox + s.x * scale;
    const py = oy + s.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,246,227,0.85)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = 4;
  ctx.stroke();
  const s0 = samples[race.track.startIndex];
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(ox + s0.x * scale - 4, oy + s0.y * scale - 4, 8, 8);
  for (const kart of race.karts) {
    ctx.beginPath();
    ctx.arc(ox + kart.x * scale, oy + kart.y * scale, kart.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = kart.body;
    ctx.fill();
    ctx.strokeStyle = kart.isPlayer ? PALETTE.gold : PALETTE.cream;
    ctx.lineWidth = kart.isPlayer ? 2.5 : 1.2;
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.cream;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('CANYON CIRCUIT', x + 14, y + 22);
}

function drawHud(ctx, race) {
  const p = race.player;
  ctx.textBaseline = 'alphabetic';
  // Top-left: title + lap + times.
  panel(ctx, 18, 16, 300, 118);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('☀ DUNE DASH GP', 36, 50);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(p.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 36, 90);
  ctx.font = '16px system-ui, sans-serif';
  const best = p.lapTimes.length ? Math.min(...p.lapTimes) : null;
  ctx.fillText(`TIME ${formatTime(race.time)}   BEST ${formatTime(best)}`, 36, 118);

  // Top-right: position.
  panel(ctx, VIEW_W - 218, 16, 200, 118);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.cream;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('POSITION', VIEW_W - 118, 46);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(ordinal(p.place), VIEW_W - 118, 106);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`of ${race.karts.length} karts`, VIEW_W - 118, 126);

  // Bottom-left: item slot (also the mouse button).
  panel(ctx, 18, VIEW_H - 128, 196, 110);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.cream;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('ITEM — SPACE / CLICK', 116, VIEW_H - 102);
  if (p.item) {
    const item = ITEMS[p.item];
    ctx.font = '44px system-ui, sans-serif';
    ctx.fillText(item.icon, 116, VIEW_H - 52);
    ctx.fillStyle = item.color;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(item.label, 116, VIEW_H - 30);
  } else {
    ctx.fillStyle = 'rgba(255,246,227,0.45)';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('— empty —', 116, VIEW_H - 58);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('grab a ? crate', 116, VIEW_H - 34);
  }
  if (p.shield > 0) {
    ctx.fillStyle = '#3fbf5a';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`🌵 shield ${p.shield.toFixed(0)}s`, 116, VIEW_H - 140);
  }

  // Bottom-center: speed.
  panel(ctx, VIEW_W / 2 - 104, VIEW_H - 92, 208, 74);
  ctx.textAlign = 'center';
  ctx.fillStyle = p.boost > 0 ? '#ff8a3c' : PALETTE.cream;
  ctx.font = 'bold 42px system-ui, sans-serif';
  ctx.fillText(`${Math.round(Math.abs(p.speed) * 0.42)}`, VIEW_W / 2 - 22, VIEW_H - 40);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('km/h', VIEW_W / 2 + 52, VIEW_H - 40);
  if (p.offTrack && race.phase === 'racing') {
    ctx.fillStyle = '#ffb703';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('⚠ DEEP SAND — SLOW!', VIEW_W / 2, VIEW_H - 104);
  }

  drawMinimap(ctx, race);

  // Center message banner.
  if (race.messageTimer > 0 && race.phase !== 'finished') {
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px system-ui, sans-serif';
    const w = ctx.measureText(race.message).width + 56;
    panel(ctx, VIEW_W / 2 - w / 2, 128, w, 64);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(race.message, VIEW_W / 2, 172);
  }

  // Controls hint, bottom edge.
  ctx.fillStyle = 'rgba(43,26,16,0.55)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD / arrows drive · SPACE or click uses item · P pause · R restart · M mute', VIEW_W / 2, VIEW_H - 6);
}

function drawCountdown(ctx, race) {
  const n = Math.ceil(race.countdown);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px system-ui, sans-serif';
  const title = '☀ DUNE DASH GRAND PRIX 🏁';
  const w = ctx.measureText(title).width + 64;
  panel(ctx, VIEW_W / 2 - w / 2, 92, w, 74);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(title, VIEW_W / 2, 142);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.cream;
  const sub = '3 laps · 8 karts · grab ? crates for chili, shield & tumbleweed';
  const sw = ctx.measureText(sub).width + 44;
  panel(ctx, VIEW_W / 2 - sw / 2, 178, sw, 42);
  ctx.fillText(sub, VIEW_W / 2, 206);
  // Big count number with a pop scale.
  const frac = race.countdown - Math.floor(race.countdown);
  const scale = 1 + frac * 0.35;
  ctx.translate(VIEW_W / 2, 330);
  ctx.scale(scale, scale);
  ctx.font = 'bold 150px system-ui, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = PALETTE.ink;
  ctx.strokeText(String(n), 0, 52);
  ctx.fillStyle = n === 1 ? '#3fbf5a' : PALETTE.gold;
  ctx.fillText(String(n), 0, 52);
  ctx.restore();
}

function drawResults(ctx, race) {
  ctx.fillStyle = 'rgba(30,16,8,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 560;
  const h = 520;
  const x = VIEW_W / 2 - w / 2;
  const y = VIEW_H / 2 - h / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  const p = race.player;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(p.place === 1 ? '🏆 YOU WIN!' : `🏁 ${ordinal(p.place)} PLACE`, VIEW_W / 2, y + 66);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = '19px system-ui, sans-serif';
  const best = p.lapTimes.length ? Math.min(...p.lapTimes) : null;
  ctx.fillText(`Your time ${formatTime(p.finishTime)} · best lap ${formatTime(best)} · laps ${p.lapTimes.map(formatTime).join(' / ')}`, VIEW_W / 2, y + 100);
  const standings = race.standings || [...race.karts].sort((a, b) => a.place - b.place);
  standings.forEach((kart, i) => {
    const rowY = y + 138 + i * 40;
    if (kart.isPlayer) {
      roundRect(ctx, x + 28, rowY - 27, w - 56, 36, 10);
      ctx.fillStyle = 'rgba(255,210,63,0.28)';
      ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.cream;
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(`${i + 1}.`, x + 52, rowY);
    ctx.beginPath();
    ctx.arc(x + 104, rowY - 7, 11, 0, Math.PI * 2);
    ctx.fillStyle = kart.body;
    ctx.fill();
    ctx.strokeStyle = kart.trim;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = kart.isPlayer ? PALETTE.gold : PALETTE.cream;
    ctx.fillText(kart.name, x + 128, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.cream;
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText(kart.finished ? formatTime(kart.finishTime) : `lap ${Math.min(kart.lap, TOTAL_LAPS)} · still racing`, x + w - 52, rowY);
  });
  // Restart button.
  roundRect(ctx, VIEW_W / 2 - 150, y + h - 72, 300, 52, 14);
  ctx.fillStyle = '#e63b2e';
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6e3';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('↻ RACE AGAIN (R)', VIEW_W / 2, y + h - 38);
}

export function render(ctx, race, viewTime) {
  const p = race.player;
  // Camera: follow the player, leaning a little into the direction of travel.
  const camX = p.x + Math.cos(p.angle) * Math.min(90, Math.abs(p.speed) * 0.22);
  const camY = p.y + Math.sin(p.angle) * Math.min(90, Math.abs(p.speed) * 0.22);

  // Sand base with soft dune shading bands fixed in world space.
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#f0cd8a');
  grad.addColorStop(1, PALETTE.sandDark);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  const zoom = 0.88;
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);
  // Dune ripples.
  ctx.strokeStyle = 'rgba(190,130,60,0.35)';
  ctx.lineWidth = 5;
  const left = camX - VIEW_W / 2 - 80;
  const right = camX + VIEW_W / 2 + 80;
  const top = camY - VIEW_H / 2 - 80;
  for (let row = 0; row < 9; row++) {
    const yy = Math.floor(top / 130) * 130 + row * 130;
    ctx.beginPath();
    for (let xx = left; xx <= right; xx += 40) {
      const yOff = Math.sin((xx + yy * 1.7) * 0.008) * 16;
      if (xx === left) ctx.moveTo(xx, yy + yOff); else ctx.lineTo(xx, yy + yOff);
    }
    ctx.stroke();
  }
  // Far mesas first, then track, then near dressing sorted by y.
  for (const item of race.scenery) if (item.kind === 'mesa') drawSceneryItem(ctx, item);
  drawTrack(ctx, race);
  for (const crate of race.crates) drawCrate(ctx, crate, viewTime);
  for (const h of race.hazards) {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.spin);
    ctx.strokeStyle = '#a97e35';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, 7 + i * 1.6, i * 0.8, i * 0.8 + 4.2);
      ctx.stroke();
    }
    ctx.restore();
  }
  for (const item of race.scenery) if (item.kind !== 'mesa') drawSceneryItem(ctx, item);
  for (const part of race.particles) {
    ctx.globalAlpha = Math.max(0, part.life / part.maxLife) * 0.85;
    ctx.fillStyle = part.color;
    ctx.beginPath();
    ctx.arc(part.x, part.y, part.size * (1.4 - part.life / part.maxLife), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const drawOrder = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of drawOrder) drawKart(ctx, kart, viewTime);
  ctx.restore();

  // Warm vignette.
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vig.addColorStop(0, 'rgba(120,50,10,0)');
  vig.addColorStop(1, 'rgba(120,50,10,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  drawHud(ctx, race);
  if (race.phase === 'countdown') drawCountdown(ctx, race);
  if (race.phase === 'finished') drawResults(ctx, race);
}
