// Race simulation: 12 karts (you + 11 rivals), 3 laps, item boxes, boost pads,
// drifting, off-road slowdown, homing comets, slick peels and shields.

import { generateTrack, trackPoint, nearestSample, mulberry32 } from "./tracks.js";

export const RACERS = [
  { name: "YOU",    color: "#e63b3b", helmet: "#ffd23c" },
  { name: "Pip",    color: "#2e9be6", helmet: "#ffffff" },
  { name: "Momo",   color: "#ff8ac2", helmet: "#7a2e5e" },
  { name: "Bruno",  color: "#7a4a2b", helmet: "#f2c14e" },
  { name: "Ziggy",  color: "#37c978", helmet: "#123c24" },
  { name: "Luna",   color: "#8a5cff", helmet: "#e8e0ff" },
  { name: "Kiko",   color: "#ffb02e", helmet: "#5e3a00" },
  { name: "Rex",    color: "#3c4654", helmet: "#e63b3b" },
  { name: "Fern",   color: "#2eb8a6", helmet: "#0c3d36" },
  { name: "Otto",   color: "#f2f2f2", helmet: "#2e9be6" },
  { name: "Vega",   color: "#24304d", helmet: "#37e0d4" },
  { name: "Suki",   color: "#ff6b4a", helmet: "#fff3e0" },
];

export const ITEMS = {
  turbo:  { icon: "🍓", label: "Turbo Berry" },
  triple: { icon: "🍓🍓", label: "Triple Berry" },
  shield: { icon: "🫧", label: "Bubble Shield" },
  comet:  { icon: "☄️", label: "Homing Comet" },
  peel:   { icon: "🍌", label: "Slick Peel" },
};

const LAPS = 3;

export function createRace(cup, idx) {
  const track = generateTrack(cup, idx);
  const rand = mulberry32(555 + cup * 31 + idx);
  const karts = RACERS.map((r, i) => {
    // starting grid: two columns behind the start line, player starts 6th
    const order = [5, 0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11][i];
    const row = Math.floor(order / 2), col = order % 2;
    const at = track.samples - 14 - row * 16;
    const p = trackPoint(track, at, col === 0 ? -0.45 : 0.45);
    return {
      ...r, id: i, isPlayer: i === 0,
      x: p.x, y: p.y, angle: Math.atan2(p.ty, p.tx), speed: 0,
      sample: ((at % track.samples) + track.samples) % track.samples,
      lap: 0, progress: -row * 40 - col * 8, finished: false, finishTime: 0,
      skill: 0.88 + rand() * 0.12, lane: (rand() - 0.5) * 1.1,
      item: null, roulette: 0, boost: 0, shield: 0, spin: 0, drift: 0,
      aiItemTimer: 2 + rand() * 5, wobble: rand() * Math.PI * 2,
      bestLap: 0, lapStart: 0, place: order + 1,
    };
  });
  const boxes = [];
  for (const at of track.itemRows) {
    for (const side of [-0.72, -0.24, 0.24, 0.72]) {
      const p = trackPoint(track, at, side);
      boxes.push({ x: p.x, y: p.y, at, side, active: true, timer: 0, phase: rand() * 6.28 });
    }
  }
  const pads = track.pads.map(pad => {
    const p = trackPoint(track, pad.at, pad.side);
    return { x: p.x, y: p.y, angle: Math.atan2(p.ty, p.tx) };
  });
  return {
    track, karts, boxes, pads, peels: [], comets: [], particles: [],
    phase: "countdown", count: 3.999, time: 0, laps: LAPS,
    message: "", messageTimer: 0, playerPlace: 6,
    standings: [...karts].sort((a, b) => a.place - b.place),
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function rollItem(race, kart) {
  const place = kart.place;
  const r = Math.random();
  if (place >= 9) return r < 0.45 ? "triple" : r < 0.75 ? "comet" : "turbo";
  if (place >= 5) return r < 0.35 ? "turbo" : r < 0.6 ? "comet" : r < 0.8 ? "shield" : "peel";
  return r < 0.3 ? "peel" : r < 0.55 ? "shield" : r < 0.85 ? "turbo" : "comet";
}

export function useItem(race, kart, events) {
  if (!kart.item || kart.spin > 0) return;
  const item = kart.item;
  kart.item = null;
  if (item === "turbo") { kart.boost = Math.max(kart.boost, 1.15); events.push({ type: "boost", kart }); }
  if (item === "triple") { kart.boost = Math.max(kart.boost, 2.6); events.push({ type: "boost", kart }); }
  if (item === "shield") { kart.shield = 9; events.push({ type: "shield", kart }); }
  if (item === "peel") {
    race.peels.push({
      x: kart.x - Math.cos(kart.angle) * 34, y: kart.y - Math.sin(kart.angle) * 34,
      owner: kart.id, age: 0,
    });
    events.push({ type: "peel", kart });
  }
  if (item === "comet") {
    const ahead = race.karts.filter(k => !k.finished && k.progress > kart.progress + 30)
      .sort((a, b) => a.progress - b.progress)[0];
    race.comets.push({
      x: kart.x + Math.cos(kart.angle) * 30, y: kart.y + Math.sin(kart.angle) * 30,
      angle: kart.angle, speed: 520, target: ahead ? ahead.id : -1, owner: kart.id, life: 6,
    });
    events.push({ type: "comet", kart });
  }
}

function hitKart(race, kart, events) {
  if (kart.shield > 0) { kart.shield = 0; events.push({ type: "shieldpop", kart }); return; }
  if (kart.spin <= 0) {
    kart.spin = 1.25; kart.speed *= 0.25;
    events.push({ type: "spin", kart });
  }
}

export function stepRace(race, input, dt, events) {
  const { track, karts } = race;
  if (race.phase === "countdown") {
    race.count -= dt;
    if (race.count <= 0) { race.phase = "racing"; race.message = "GO!"; race.messageTimer = 0.9; events.push({ type: "go" }); }
    return;
  }
  race.time += dt;
  if (race.messageTimer > 0) race.messageTimer -= dt;

  const player = karts[0];
  for (const kart of karts) {
    const near = nearestSample(track, kart.x, kart.y, kart.sample);
    const prevSample = kart.sample;
    kart.sample = near.i;
    const offroad = near.dist > track.width / 2;
    // lap counting via start-line crossing in the forward direction
    if (prevSample > track.samples * 0.85 && near.i < track.samples * 0.15) {
      kart.lap++;
      const lapTime = race.time - kart.lapStart;
      if (kart.lap >= 2 && (!kart.bestLap || lapTime < kart.bestLap)) kart.bestLap = lapTime;
      kart.lapStart = race.time;
      if (kart.isPlayer && kart.lap >= 2) {
        if (kart.lap === race.laps) { race.message = "FINAL LAP!"; race.messageTimer = 1.6; events.push({ type: "lap" }); }
        else if (kart.lap < race.laps) { race.message = "LAP " + kart.lap; race.messageTimer = 1.2; events.push({ type: "lap" }); }
      }
      if (kart.lap > race.laps && !kart.finished) {
        kart.finished = true; kart.finishTime = race.time;
        if (kart.isPlayer) { race.phase = "finished"; events.push({ type: "finish" }); }
      }
    }
    const centre = track.pts[near.i];
    kart.progress = (kart.lap - 1) * track.length + centre.arc;

    let steer = 0, throttle = 0, braking = false, drifting = false;
    if (kart.isPlayer && !kart.finished) {
      steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      throttle = input.up ? 1 : 0;
      braking = !!input.down;
      drifting = !!input.drift && Math.abs(steer) > 0 && kart.speed > 170;
    } else {
      // AI: chase a point ahead on the spline, offset to its lane
      kart.wobble += dt * 0.35;
      const lookAhead = 22 + kart.speed * 0.045;
      const target = trackPoint(track, near.i + lookAhead,
        Math.max(-0.62, Math.min(0.62, kart.lane * 0.7 + Math.sin(kart.wobble) * 0.25)));
      const want = Math.atan2(target.y - kart.y, target.x - kart.x);
      const diff = wrapAngle(want - kart.angle);
      steer = Math.max(-1, Math.min(1, diff * 2.6));
      // brake for the sharpest bend in the next stretch, like a driver would
      let aheadCurve = 0;
      for (let k = 8; k <= 52; k += 4) {
        aheadCurve = Math.max(aheadCurve, track.pts[(near.i + k) % track.samples].curve);
      }
      const cornerSpeed = Math.max(185, 385 - aheadCurve * 330) * (0.92 + kart.skill * 0.12);
      throttle = kart.speed < cornerSpeed ? 1 : 0;
      braking = kart.speed > cornerSpeed + 42 || (Math.abs(diff) > 1.15 && kart.speed > 240);
      drifting = Math.abs(diff) > 0.55 && kart.speed > 250;
      if (kart.item) {
        kart.aiItemTimer -= dt;
        if (kart.aiItemTimer <= 0) { useItem(race, kart, events); kart.aiItemTimer = 3 + Math.random() * 6; }
      }
    }

    if (kart.roulette > 0) {
      kart.roulette -= dt;
      if (kart.roulette <= 0) { kart.item = rollItem(race, kart); if (kart.isPlayer) events.push({ type: "itemready" }); }
    }
    kart.boost = Math.max(0, kart.boost - dt);
    kart.shield = Math.max(0, kart.shield - dt);

    const baseTop = kart.isPlayer ? 372 : 352 * kart.skill;
    // gentle rubber-banding keeps the pack honest but beatable
    let top = baseTop;
    if (!kart.isPlayer) {
      const gap = player.progress - kart.progress;
      top *= 1 + Math.max(-0.055, Math.min(0.075, gap / 9000));
    }
    if (kart.boost > 0) top = 520;
    if (offroad && kart.boost <= 0) top = Math.min(top, 168);

    if (kart.spin > 0) {
      kart.spin -= dt;
      kart.angle += dt * 9;
      kart.speed = Math.max(0, kart.speed - 320 * dt);
    } else {
      const turnRate = (drifting ? 2.55 : 1.95) * Math.min(1, Math.abs(kart.speed) / 130 + 0.12);
      kart.angle += steer * turnRate * dt * (kart.speed < 0 ? -1 : 1);
      if (throttle && kart.speed < top) kart.speed += (kart.boost > 0 ? 430 : 255) * dt;
      if (braking) kart.speed -= (kart.speed > 12 ? 380 : 150) * dt;
      kart.drift = drifting ? Math.min(1, kart.drift + dt * 3) : Math.max(0, kart.drift - dt * 4);
      if (drifting) kart.speed -= 26 * dt;
    }
    // drag toward top speed
    if (kart.speed > top) kart.speed = Math.max(top, kart.speed - 520 * dt);
    if (!throttle && kart.boost <= 0) kart.speed -= kart.speed * 0.55 * dt + 14 * dt;
    kart.speed = Math.max(-95, kart.speed);
    kart.x += Math.cos(kart.angle) * kart.speed * dt;
    kart.y += Math.sin(kart.angle) * kart.speed * dt;
    kart.offroad = offroad;

    // item boxes
    if (!kart.item && kart.roulette <= 0 && !kart.finished) {
      for (const box of race.boxes) {
        if (!box.active) continue;
        const dx = box.x - kart.x, dy = box.y - kart.y;
        if (dx * dx + dy * dy < 34 * 34) {
          box.active = false; box.timer = 6;
          kart.roulette = kart.isPlayer ? 0.85 : 0.4;
          if (kart.isPlayer) events.push({ type: "pickup" });
          break;
        }
      }
    }
    // boost pads
    for (const pad of race.pads) {
      const dx = pad.x - kart.x, dy = pad.y - kart.y;
      if (dx * dx + dy * dy < 44 * 44 && kart.boost < 0.55) {
        kart.boost = 0.85;
        if (kart.isPlayer) events.push({ type: "pad" });
      }
    }
    // peels
    for (let i = race.peels.length - 1; i >= 0; i--) {
      const peel = race.peels[i];
      if (peel.owner === kart.id && peel.age < 1.2) continue;
      const dx = peel.x - kart.x, dy = peel.y - kart.y;
      if (dx * dx + dy * dy < 30 * 30) { race.peels.splice(i, 1); hitKart(race, kart, events); }
    }
    // drift smoke + boost flames
    if ((kart.drift > 0.4 && kart.speed > 180) || kart.boost > 0) {
      race.particles.push({
        x: kart.x - Math.cos(kart.angle) * 22, y: kart.y - Math.sin(kart.angle) * 22,
        vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40,
        life: 0.5, kind: kart.boost > 0 ? "flame" : "smoke",
      });
    }
  }

  // kart-vs-kart nudges
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 38 * 38 && d2 > 0.01) {
        const d = Math.sqrt(d2), push = (38 - d) / 2;
        a.x -= (dx / d) * push; a.y -= (dy / d) * push;
        b.x += (dx / d) * push; b.y += (dy / d) * push;
        if (a.isPlayer || b.isPlayer) events.push({ type: "bump" });
      }
    }
  }

  // comets home in
  for (let i = race.comets.length - 1; i >= 0; i--) {
    const c = race.comets[i];
    c.life -= dt;
    const target = karts[c.target];
    if (target && !target.finished) {
      const want = Math.atan2(target.y - c.y, target.x - c.x);
      c.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, wrapAngle(want - c.angle)));
      const dx = target.x - c.x, dy = target.y - c.y;
      if (dx * dx + dy * dy < 36 * 36) {
        hitKart(race, target, events);
        race.comets.splice(i, 1);
        continue;
      }
    }
    c.x += Math.cos(c.angle) * c.speed * dt;
    c.y += Math.sin(c.angle) * c.speed * dt;
    race.particles.push({ x: c.x, y: c.y, vx: 0, vy: 0, life: 0.35, kind: "spark" });
    if (c.life <= 0) race.comets.splice(i, 1);
  }

  for (const box of race.boxes) {
    if (!box.active) { box.timer -= dt; if (box.timer <= 0) box.active = true; }
  }
  for (const peel of race.peels) peel.age += dt;
  race.particles = race.particles.filter(p => (p.life -= dt) > 0);
  for (const p of race.particles) { p.x += p.vx * dt; p.y += p.vy * dt; }

  // standings
  const sorted = [...karts].sort((a, b) =>
    (b.finished - a.finished) || (a.finished && b.finished
      ? a.finishTime - b.finishTime : b.progress - a.progress));
  sorted.forEach((k, i) => { k.place = i + 1; });
  race.playerPlace = player.place;
  race.standings = sorted;
}

export function fmtTime(t) {
  if (!t) return "--:--.-";
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
}
