// Canvas rendering: themed circuits, detailed karts, HUD, minimap and menus.

import { CUPS, generateTrack, trackName } from "./tracks.js";
import { ITEMS, fmtTime } from "./engine.js";

export const W = 1280, H = 800;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = "center", weight = 800) {
  ctx.font = weight + " " + size + "px 'Trebuchet MS', system-ui, sans-serif";
  ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function outlined(ctx, s, x, y, size, color, align = "center") {
  ctx.font = "900 " + size + "px 'Trebuchet MS', system-ui, sans-serif";
  ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.lineWidth = size / 6; ctx.strokeStyle = "rgba(10,14,30,.85)";
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

// ---------- scenery ----------
function drawDecor(ctx, kind, d, theme) {
  const s = d.s;
  ctx.save(); ctx.translate(d.x, d.y); ctx.scale(s, s);
  if (kind === "tree" || kind === "pine") {
    ctx.fillStyle = "rgba(0,0,0,.18)";
    ctx.beginPath(); ctx.ellipse(6, 8, 26, 12, 0, 0, 7); ctx.fill();
    ctx.fillStyle = kind === "pine" ? "#2e6b7a" : "#2e7d32";
    for (const [ox, oy, r] of [[0, -6, 24], [-14, 6, 17], [14, 6, 17]]) {
      ctx.beginPath(); ctx.arc(ox, oy, r, 0, 7); ctx.fill();
    }
    ctx.fillStyle = kind === "pine" ? "#eaf7ff" : "#43a047";
    ctx.beginPath(); ctx.arc(-6, -14, 13, 0, 7); ctx.fill();
    if (kind === "tree" && d.v > 0.6) {
      ctx.fillStyle = "#e63b3b";
      for (const [ox, oy] of [[-10, 0], [8, -8], [2, 10]]) {
        ctx.beginPath(); ctx.arc(ox, oy, 3.4, 0, 7); ctx.fill();
      }
    }
  } else if (kind === "cactus") {
    ctx.fillStyle = "#3d8b4f";
    rr(ctx, -6, -26, 12, 44, 6); ctx.fill();
    rr(ctx, -20, -14, 9, 20, 4); ctx.fill();
    rr(ctx, 11, -20, 9, 24, 4); ctx.fill();
    ctx.fillStyle = "#ff8ac2";
    ctx.beginPath(); ctx.arc(0, -28, 5, 0, 7); ctx.fill();
  } else if (kind === "rock" || kind === "mesa") {
    ctx.fillStyle = kind === "mesa" ? "#a8643c" : "#5a4a48";
    ctx.beginPath();
    ctx.moveTo(-26, 14); ctx.lineTo(-16, -14); ctx.lineTo(8, -22);
    ctx.lineTo(26, -6); ctx.lineTo(20, 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.16)";
    ctx.beginPath();
    ctx.moveTo(-16, -14); ctx.lineTo(8, -22); ctx.lineTo(14, -8); ctx.lineTo(-6, -2);
    ctx.closePath(); ctx.fill();
    if (kind === "rock" && d.v > 0.55) {
      ctx.fillStyle = "#ff7a3c";
      ctx.beginPath(); ctx.arc(2, -4, 4.5, 0, 7); ctx.fill();
    }
  } else if (kind === "buoy") {
    ctx.fillStyle = "#e63b3b";
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, 7); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(0, 0, 13, 0.4, 1.6); ctx.lineTo(0, 0); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 13, 3.5, 4.7); ctx.lineTo(0, 0); ctx.fill();
  } else if (kind === "lamp") {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 46);
    glow.addColorStop(0, "rgba(55,224,212,.5)");
    glow.addColorStop(1, "rgba(55,224,212,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 46, 0, 7); ctx.fill();
    ctx.fillStyle = "#37e0d4";
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, 7); ctx.fill();
  } else if (kind === "crystal") {
    ctx.fillStyle = "rgba(138,255,209,.85)";
    ctx.beginPath();
    ctx.moveTo(0, -30); ctx.lineTo(11, 8); ctx.lineTo(0, 16); ctx.lineTo(-11, 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(122,92,255,.8)";
    ctx.beginPath();
    ctx.moveTo(14, -16); ctx.lineTo(21, 10); ctx.lineTo(8, 14);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// ---------- track ----------
function strokePath(ctx, track, width, style, dash = null) {
  ctx.beginPath();
  track.pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath();
  ctx.lineWidth = width; ctx.strokeStyle = style;
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.setLineDash(dash || []);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawTrack(ctx, track, cam) {
  const th = track.theme;
  ctx.fillStyle = th.ground;
  ctx.fillRect(cam.x - W, cam.y - H, W * 2.4, H * 2.4);
  // mowed stripes / ground texture
  ctx.save();
  ctx.fillStyle = th.ground2;
  const stripe = 190;
  const x0 = Math.floor((cam.x - W) / stripe) * stripe;
  for (let x = x0; x < cam.x + W; x += stripe * 2) {
    ctx.fillRect(x, cam.y - H, stripe, H * 2.4);
  }
  ctx.restore();

  for (const d of track.decor) {
    if (Math.abs(d.x - cam.x) < W * 0.85 && Math.abs(d.y - cam.y) < H * 0.85) {
      drawDecor(ctx, th.decor, d, th);
    }
  }
  // kerbs, edge, asphalt, centre dashes
  strokePath(ctx, track, track.width + 26, th.kerbB);
  ctx.save();
  ctx.beginPath();
  track.pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath();
  ctx.lineWidth = track.width + 26; ctx.strokeStyle = th.kerbA;
  ctx.setLineDash([46, 46]); ctx.lineDashOffset = 23;
  ctx.stroke(); ctx.restore();
  strokePath(ctx, track, track.width + 8, th.edge);
  strokePath(ctx, track, track.width, th.road);
  strokePath(ctx, track, 5, "rgba(255,255,255,.55)", [34, 40]);

  // boost pads
  for (const pad of track._pads || []) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    ctx.fillStyle = "#ff9f1c";
    rr(ctx, -30, -26, 60, 52, 10); ctx.fill();
    ctx.fillStyle = "#ffe45e";
    for (const ox of [-16, 4]) {
      ctx.beginPath();
      ctx.moveTo(ox, -16); ctx.lineTo(ox + 16, 0); ctx.lineTo(ox, 16);
      ctx.lineTo(ox + 7, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // start / finish checker line + gantry banner
  const s = track.pts[0];
  const nx = -s.ty, ny = s.tx;
  const half = track.width / 2;
  const cells = 10, cw = track.width / cells;
  for (let rI = 0; rI < 2; rI++) {
    for (let cI = 0; cI < cells; cI++) {
      ctx.fillStyle = (rI + cI) % 2 ? "#14161f" : "#f7f7f7";
      const cx = s.x + nx * (-half + cw * (cI + 0.5)) + s.tx * (rI - 0.5) * cw;
      const cy = s.y + ny * (-half + cw * (cI + 0.5)) + s.ty * (rI - 0.5) * cw;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.atan2(s.ty, s.tx));
      ctx.fillRect(-cw / 2, -cw / 2, cw, cw);
      ctx.restore();
    }
  }
  for (const side of [-1, 1]) {
    const gx = s.x + nx * side * (half + 34), gy = s.y + ny * side * (half + 34);
    ctx.fillStyle = th.accent;
    ctx.beginPath(); ctx.arc(gx, gy, 17, 0, 7); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(gx, gy, 10, 0, 7); ctx.fill();
    text(ctx, "🏁", gx, gy + 1, 15, "#14161f");
  }
}

// ---------- karts ----------
export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.rotate(kart.angle);
  // shadow
  ctx.fillStyle = "rgba(0,0,0,.28)";
  ctx.beginPath(); ctx.ellipse(3, 6, 30, 19, 0, 0, 7); ctx.fill();
  // wheels
  ctx.fillStyle = "#191b22";
  for (const [wx, wy] of [[16, -17], [16, 17], [-17, -18], [-17, 18]]) {
    rr(ctx, wx - 8, wy - 5.5, 16, 11, 4); ctx.fill();
  }
  ctx.fillStyle = "#c9ced9";
  for (const [wx, wy] of [[16, -17], [16, 17], [-17, -18], [-17, 18]]) {
    ctx.beginPath(); ctx.arc(wx, wy, 3.4, 0, 7); ctx.fill();
  }
  // body
  ctx.fillStyle = kart.color;
  rr(ctx, -26, -15, 52, 30, 11); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.35)";
  rr(ctx, 6, -13, 18, 26, 8); ctx.fill();
  // nose stripe + spoiler
  ctx.fillStyle = "#ffffff";
  rr(ctx, 14, -4.5, 13, 9, 4); ctx.fill();
  ctx.fillStyle = kart.color;
  rr(ctx, -31, -19, 9, 38, 3); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,.25)";
  rr(ctx, -31, -19, 9, 7, 3); ctx.fill();
  rr(ctx, -31, 12, 9, 7, 3); ctx.fill();
  // seat + driver
  ctx.fillStyle = "#23262f";
  rr(ctx, -16, -11, 24, 22, 8); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.arc(-4, 0, 10.5, 0, 7); ctx.fill();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-2, 0, 9.5, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(20,26,44,.9)";
  ctx.beginPath(); ctx.arc(3.5, 0, 6.2, -1.15, 1.15); ctx.lineTo(3.5, 0); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(-5, -3.5, 3, 0, 7); ctx.fill();
  ctx.restore();

  if (kart.shield > 0) {
    ctx.save();
    ctx.strokeStyle = "rgba(120,220,255,.9)"; ctx.lineWidth = 3;
    ctx.fillStyle = "rgba(120,220,255,.16)";
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 40 + Math.sin(time * 6) * 2.5, 0, 7);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (!kart.isPlayer) {
    ctx.font = "800 14px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(10,14,30,.75)";
    ctx.strokeText(kart.name, kart.x, kart.y - 34);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(kart.name, kart.x, kart.y - 34);
  }
  if (kart.isPlayer) {
    const bob = Math.sin(time * 5) * 3;
    ctx.fillStyle = "#ffd23c";
    ctx.strokeStyle = "rgba(10,14,30,.8)"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(kart.x, kart.y - 44 + bob);
    ctx.lineTo(kart.x - 11, kart.y - 62 + bob);
    ctx.lineTo(kart.x + 11, kart.y - 62 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

export function drawRace(ctx, race, cam) {
  const { track } = race;
  ctx.save();
  ctx.translate(W / 2 - cam.x, H / 2 - cam.y);
  track._pads = race.pads;
  drawTrack(ctx, track, cam);

  for (const peel of race.peels) {
    text(ctx, "🍌", peel.x, peel.y, 30, "#fff");
  }
  for (const box of race.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(race.time * 3.2 + box.phase) * 4;
    ctx.save(); ctx.translate(box.x, box.y + bob);
    ctx.rotate(Math.sin(race.time * 2 + box.phase) * 0.14);
    const g = ctx.createLinearGradient(-17, -17, 17, 17);
    g.addColorStop(0, "#7ee8fa"); g.addColorStop(0.5, "#d16bff"); g.addColorStop(1, "#ffd23c");
    ctx.fillStyle = g;
    rr(ctx, -17, -17, 34, 34, 8); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 2.5;
    rr(ctx, -17, -17, 34, 34, 8); ctx.stroke();
    text(ctx, "?", 0, 1, 26, "#ffffff");
    ctx.restore();
  }
  for (const p of race.particles) {
    if (p.kind === "flame") {
      ctx.fillStyle = "rgba(255,140,40," + (p.life * 1.6) + ")";
      ctx.beginPath(); ctx.arc(p.x, p.y, 9 * p.life + 3, 0, 7); ctx.fill();
    } else if (p.kind === "spark") {
      ctx.fillStyle = "rgba(255,210,90," + (p.life * 2.2) + ")";
      ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = "rgba(240,240,240," + (p.life * 0.8) + ")";
      ctx.beginPath(); ctx.arc(p.x, p.y, 12 - p.life * 8, 0, 7); ctx.fill();
    }
  }
  const order = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of order) drawKart(ctx, kart, race.time);
  for (const c of race.comets) {
    text(ctx, "☄️", c.x, c.y, 34, "#fff");
  }
  ctx.restore();
  drawHud(ctx, race);
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = "rgba(13,17,34," + alpha + ")";
  rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, h, 14); ctx.stroke();
}

function ordinal(n) {
  return n + (["th", "st", "nd", "rd"][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || "th");
}

export function drawHud(ctx, race) {
  const player = race.karts[0];
  // position + lap, top-left
  panel(ctx, 22, 20, 238, 104);
  outlined(ctx, ordinal(race.playerPlace), 96, 62, 58, "#ffd23c");
  text(ctx, "/ 12", 196, 70, 26, "#cdd6f4", "left");
  text(ctx, "LAP " + Math.max(1, Math.min(player.lap, race.laps)) + " / " + race.laps, 141, 104, 24, "#ffffff");
  // item slot, top-centre-left
  panel(ctx, 278, 20, 104, 104);
  if (player.roulette > 0) {
    const icons = ["🍓", "🫧", "☄️", "🍌"];
    text(ctx, icons[Math.floor(race.time * 14) % 4], 330, 66, 46, "#fff");
  } else if (player.item) {
    text(ctx, ITEMS[player.item].icon, 330, 62, 42, "#fff");
    text(ctx, ITEMS[player.item].label.split(" ")[0], 330, 102, 15, "#cdd6f4");
  } else {
    text(ctx, "—", 330, 66, 36, "#5a6486");
    text(ctx, "ITEM", 330, 102, 15, "#8a94b8");
  }
  // track name + timer, top-right
  panel(ctx, W - 342, 20, 320, 104);
  text(ctx, race.track.theme.icon + " " + race.track.name, W - 182, 50, 24, "#ffffff");
  text(ctx, CUPS[race.track.cup].name + " · Track " + (race.track.idx + 1) + " of 128",
    W - 182, 78, 17, "#aab6dd");
  text(ctx, "⏱ " + fmtTime(race.time) + "   best " + fmtTime(player.bestLap),
    W - 182, 104, 18, "#ffd23c");
  // speed, bottom-right
  const kmh = Math.round(Math.abs(player.speed) * 0.62);
  panel(ctx, W - 216, H - 118, 194, 96);
  outlined(ctx, String(kmh), W - 104, H - 84, 52, player.boost > 0 ? "#ff9f1c" : "#ffffff", "right");
  text(ctx, "km/h", W - 96, H - 70, 20, "#aab6dd", "left");
  if (player.boost > 0) text(ctx, "TURBO!", W - 119, H - 40, 19, "#ff9f1c");
  else if (player.offroad) text(ctx, "OFF-ROAD", W - 119, H - 40, 17, "#ff8a8a");
  // standings mini-list, left
  panel(ctx, 22, 140, 168, 12 * 25 + 18, 0.55);
  (race.standings || race.karts).forEach((k, i) => {
    const y = 162 + i * 25;
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(44, y, 8, 0, 7); ctx.fill();
    text(ctx, (i + 1) + ". " + k.name, 60, y, 17,
      k.isPlayer ? "#ffd23c" : "#e6ebff", "left", k.isPlayer ? 900 : 700);
  });
  // minimap, bottom-left
  drawMinimap(ctx, race, 22, H - 238, 216, 216);
  // centre messages
  if (race.phase === "countdown") {
    const n = Math.ceil(race.count);
    outlined(ctx, n > 0 ? String(n) : "GO!", W / 2 + 370, 215, 120, "#ffd23c");
    text(ctx, race.track.name + " — " + race.laps + " laps, 12 karts, first across the line wins",
      W / 2, 292, 24, "#ffffff");
  } else if (race.messageTimer > 0 && race.message) {
    outlined(ctx, race.message, W / 2, 190, 64, "#ffd23c");
  }
  if (race.phase === "finished") {
    panel(ctx, W / 2 - 330, 150, 660, 150, 0.85);
    outlined(ctx, "🏁 FINISHED " + ordinal(race.playerPlace) + "!", W / 2, 205, 56, "#ffd23c");
    text(ctx, "Time " + fmtTime(player.finishTime) + " · best lap " + fmtTime(player.bestLap),
      W / 2, 262, 26, "#ffffff");
  }
}

export function drawMinimap(ctx, race, x, y, w, h) {
  const { track } = race;
  panel(ctx, x, y, w, h, 0.6);
  const b = track.bounds;
  const scale = Math.min((w - 28) / (b.maxX - b.minX), (h - 28) / (b.maxY - b.minY));
  const ox = x + w / 2 - ((b.minX + b.maxX) / 2) * scale;
  const oy = y + h / 2 - ((b.minY + b.maxY) / 2) * scale;
  ctx.beginPath();
  track.pts.forEach((p, i) => {
    const px = ox + p.x * scale, py = oy + p.y * scale;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.lineWidth = 7; ctx.strokeStyle = "rgba(255,255,255,.85)";
  ctx.lineJoin = "round"; ctx.stroke();
  ctx.lineWidth = 4; ctx.strokeStyle = track.theme.accent; ctx.stroke();
  for (const k of race.karts) {
    ctx.fillStyle = k.color;
    ctx.strokeStyle = k.isPlayer ? "#ffd23c" : "rgba(0,0,0,.5)";
    ctx.lineWidth = k.isPlayer ? 2.5 : 1;
    ctx.beginPath();
    ctx.arc(ox + k.x * scale, oy + k.y * scale, k.isPlayer ? 6 : 4.2, 0, 7);
    ctx.fill(); ctx.stroke();
  }
}

// ---------- menus ----------
const thumbCache = new Map();
function thumb(ctx, cup, idx, x, y, w, h) {
  const key = cup + "-" + idx;
  if (!thumbCache.has(key)) thumbCache.set(key, generateTrack(cup, idx));
  const track = thumbCache.get(key);
  const b = track.bounds;
  const scale = Math.min((w - 14) / (b.maxX - b.minX), (h - 14) / (b.maxY - b.minY));
  const ox = x + w / 2 - ((b.minX + b.maxX) / 2) * scale;
  const oy = y + h / 2 - ((b.minY + b.maxY) / 2) * scale;
  ctx.beginPath();
  track.pts.forEach((p, i) => {
    const px = ox + p.x * scale, py = oy + p.y * scale;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.lineWidth = 6; ctx.strokeStyle = "rgba(255,255,255,.9)";
  ctx.lineJoin = "round"; ctx.stroke();
  ctx.lineWidth = 3.5; ctx.strokeStyle = track.theme.accent; ctx.stroke();
  const s = track.pts[0];
  ctx.fillStyle = "#ffd23c";
  ctx.beginPath(); ctx.arc(ox + s.x * scale, oy + s.y * scale, 3.6, 0, 7); ctx.fill();
}

export function drawMenu(ctx, state, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#1b2450"); g.addColorStop(0.55, "#27407c"); g.addColorStop(1, "#173a5e");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // confetti dots
  for (let i = 0; i < 90; i++) {
    const x = (i * 173.3) % W, y = (i * 97.7 + time * (12 + (i % 5) * 6)) % H;
    ctx.fillStyle = ["#ffd23c", "#ff6b9d", "#37e0d4", "#8affd1"][i % 4] + "55";
    ctx.beginPath(); ctx.arc(x, y, 3 + (i % 3), 0, 7); ctx.fill();
  }
  outlined(ctx, "128-CIRCUIT", W / 2, 74, 76, "#ffd23c");
  outlined(ctx, "KART GRAND PRIX", W / 2, 142, 76, "#ffffff");
  text(ctx, "8 cups × 16 seeded circuits = 128 tracks · 12 karts · 3 laps · items, drifts & homing comets",
    W / 2, 196, 22, "#cdd6f4");

  // cup tabs
  CUPS.forEach((cup, i) => {
    const x = 70 + i * 145, y = 226;
    const active = state.cup === i;
    ctx.fillStyle = active ? "#ffd23c" : "rgba(255,255,255,.12)";
    rr(ctx, x, y, 132, 58, 14); ctx.fill();
    if (active) { ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; rr(ctx, x, y, 132, 58, 14); ctx.stroke(); }
    text(ctx, cup.icon, x + 66, y + 19, 24, "#fff");
    text(ctx, cup.name.replace(" Cup", ""), x + 66, y + 43, 17, active ? "#3a2c00" : "#e6ebff");
  });

  // 16 track cards for the selected cup
  for (let i = 0; i < 16; i++) {
    const col = i % 8, row = Math.floor(i / 8);
    const x = 70 + col * 145, y = 306 + row * 158;
    const sel = state.trackIdx === i;
    ctx.fillStyle = sel ? "rgba(255,210,60,.22)" : "rgba(255,255,255,.09)";
    rr(ctx, x, y, 132, 144, 14); ctx.fill();
    ctx.strokeStyle = sel ? "#ffd23c" : "rgba(255,255,255,.22)";
    ctx.lineWidth = sel ? 3.5 : 1.5;
    rr(ctx, x, y, 132, 144, 14); ctx.stroke();
    ctx.fillStyle = CUPS[state.cup].ground;
    rr(ctx, x + 7, y + 7, 118, 84, 10); ctx.fill();
    thumb(ctx, state.cup, i, x + 7, y + 7, 118, 84);
    const nm = trackName(state.cup, i);
    text(ctx, nm, x + 66, y + 108, nm.length > 15 ? 13 : 15.5, "#ffffff");
    text(ctx, "Track " + (state.cup * 16 + i + 1) + " / 128", x + 66, y + 130, 14, "#aab6dd");
  }

  // action buttons
  const pulse = 1 + Math.sin(time * 4) * 0.015;
  ctx.save(); ctx.translate(W / 2 - 265, 688); ctx.scale(pulse, pulse);
  ctx.fillStyle = "#e63b3b"; rr(ctx, -215, -34, 430, 68, 18); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; rr(ctx, -215, -34, 430, 68, 18); ctx.stroke();
  text(ctx, "🏁  RACE THIS TRACK", 0, 2, 30, "#ffffff");
  ctx.restore();
  ctx.fillStyle = "#2e9be6"; rr(ctx, W / 2 + 60, 654, 430, 68, 18); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; rr(ctx, W / 2 + 60, 654, 430, 68, 18); ctx.stroke();
  text(ctx, "🏆  GRAND PRIX (4 RACES)", W / 2 + 275, 690, 28, "#ffffff");
  text(ctx, "Click a cup and a circuit, then race. Keyboard: arrows/WASD + Shift drift + Space item.",
    W / 2, 762, 18, "#8a94b8");
}

export function drawResults(ctx, race, gp) {
  ctx.fillStyle = "rgba(10,14,30,.55)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 340, 92, 680, 560, 0.94);
  outlined(ctx, gp ? "🏆 GRAND PRIX" : "🏁 RACE RESULTS", W / 2, 142, 44, "#ffd23c");
  text(ctx, race.track.name + " · " + CUPS[race.track.cup].name, W / 2, 182, 20, "#aab6dd");
  const rows = gp ? gp.table : (race.standings || race.karts).map(k => ({
    name: k.name, color: k.color, isPlayer: k.isPlayer,
    detail: k.finished ? fmtTime(k.finishTime) : "DNF",
  }));
  rows.forEach((r, i) => {
    const y = 224 + i * 33;
    if (r.isPlayer) {
      ctx.fillStyle = "rgba(255,210,60,.18)";
      rr(ctx, W / 2 - 310, y - 15, 620, 30, 8); ctx.fill();
    }
    text(ctx, ordinal(i + 1), W / 2 - 268, y, 21, i === 0 ? "#ffd23c" : "#e6ebff", "right");
    ctx.fillStyle = r.color;
    ctx.beginPath(); ctx.arc(W / 2 - 228, y, 10, 0, 7); ctx.fill();
    text(ctx, r.name, W / 2 - 206, y, 21, r.isPlayer ? "#ffd23c" : "#ffffff", "left",
      r.isPlayer ? 900 : 700);
    text(ctx, r.detail, W / 2 + 290, y, 20, "#cdd6f4", "right");
  });
  const label = gp && gp.next ? "▶  NEXT RACE: " + gp.next : "↩  BACK TO 128 CIRCUITS";
  ctx.fillStyle = "#e63b3b"; rr(ctx, W / 2 - 260, 662, 520, 62, 16); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; rr(ctx, W / 2 - 260, 662, 520, 62, 16); ctx.stroke();
  text(ctx, label, W / 2, 694, 26, "#ffffff");
}
