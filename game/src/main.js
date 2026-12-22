// Game shell: menus, input, race loop, Grand Prix points and screenshot scenes.

import { createRace, stepRace, useItem } from "./engine.js";
import { drawRace, drawMenu, drawResults, W, H } from "./render.js";
import { trackName } from "./tracks.js";
import { ensureAudio, engineSound, sfx, setMuted, isMuted } from "./audio.js";

const canvas = document.getElementById("cv");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const shot = params.get("shot");

const state = {
  screen: "menu", cup: 0, trackIdx: 0,
  race: null, paused: false, gp: null, resultsAt: 0,
};
const input = { up: false, down: false, left: false, right: false, drift: false };
let lastCount = 4;

const POINTS = [15, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];

function startRace(cup, idx) {
  state.race = createRace(cup, idx);
  state.screen = "race";
  state.paused = false;
  lastCount = 4;
}

function startGrandPrix(cup) {
  state.gp = {
    cup, raceNo: 0,
    scores: new Map(), // kart id -> points
    names: new Map(),
  };
  startRace(cup, 0);
}

function finishToResults() {
  const race = state.race;
  if (state.gp) {
    for (const k of race.standings) {
      state.gp.scores.set(k.id, (state.gp.scores.get(k.id) || 0) + POINTS[k.place - 1]);
      state.gp.names.set(k.id, k);
    }
    state.gp.raceNo++;
  }
  state.screen = "results";
  state.resultsAt = performance.now();
  sfx.fanfare();
}

function gpView() {
  if (!state.gp) return null;
  const table = [...state.gp.scores.entries()]
    .map(([id, pts]) => {
      const k = state.gp.names.get(id);
      return { name: k.name, color: k.color, isPlayer: k.isPlayer, detail: pts + " pts", pts };
    })
    .sort((a, b) => b.pts - a.pts);
  const next = state.gp.raceNo < 4
    ? trackName(state.gp.cup, state.gp.raceNo) + " (" + (state.gp.raceNo + 1) + "/4)"
    : null;
  return { table, next };
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === "pickup") sfx.pickup();
    else if (e.type === "itemready") sfx.pickup();
    else if (e.type === "boost" && e.kart.isPlayer) sfx.boost();
    else if (e.type === "pad") sfx.boost();
    else if (e.type === "shield" && e.kart.isPlayer) sfx.shield();
    else if (e.type === "comet") sfx.comet();
    else if (e.type === "spin" && e.kart.isPlayer) sfx.spin();
    else if (e.type === "bump") sfx.bump();
    else if (e.type === "lap") sfx.lap();
    else if (e.type === "go") sfx.count(true);
  }
}

function cameraFor(race) {
  const p = race.karts[0];
  return {
    x: p.x + Math.cos(p.angle) * Math.min(120, Math.abs(p.speed) * 0.32),
    y: p.y + Math.sin(p.angle) * Math.min(120, Math.abs(p.speed) * 0.32),
  };
}

// ---------- input ----------
const KEYMAP = {
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  ShiftLeft: "drift", ShiftRight: "drift",
};
addEventListener("keydown", e => {
  ensureAudio();
  if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.code === "Space" || e.code === "KeyE") {
    e.preventDefault();
    if (state.screen === "race" && state.race && !state.paused) {
      const events = [];
      useItem(state.race, state.race.karts[0], events);
      handleEvents(events);
    }
  }
  if (e.code === "KeyP" && state.screen === "race") state.paused = !state.paused;
  if (e.code === "KeyM") setMuted(!isMuted());
  if (e.code === "Escape" && state.screen === "race") {
    state.screen = "menu"; state.gp = null; engineSound(0, false);
  }
  if (e.code === "Enter" && state.screen === "menu") startRace(state.cup, state.trackIdx);
});
addEventListener("keyup", e => {
  if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
});

canvas.addEventListener("pointerdown", e => {
  ensureAudio();
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (W / rect.width);
  const y = (e.clientY - rect.top) * (H / rect.height);
  if (state.screen === "menu") {
    for (let i = 0; i < 8; i++) {
      const tx = 70 + i * 145;
      if (x >= tx && x <= tx + 132 && y >= 226 && y <= 284) {
        state.cup = i; sfx.click(); return;
      }
    }
    for (let i = 0; i < 16; i++) {
      const tx = 70 + (i % 8) * 145, ty = 306 + Math.floor(i / 8) * 158;
      if (x >= tx && x <= tx + 132 && y >= ty && y <= ty + 144) {
        state.trackIdx = i; sfx.click(); return;
      }
    }
    if (y >= 654 && y <= 722 && x >= W / 2 - 480 && x <= W / 2 - 50) {
      startRace(state.cup, state.trackIdx); return;
    }
    if (y >= 654 && y <= 722 && x >= W / 2 + 60 && x <= W / 2 + 490) {
      startGrandPrix(state.cup); return;
    }
  } else if (state.screen === "results") {
    if (y >= 662 && y <= 724 && x >= W / 2 - 260 && x <= W / 2 + 260) {
      if (state.gp && state.gp.raceNo < 4) {
        startRace(state.gp.cup, state.gp.raceNo);
      } else {
        state.gp = null; state.screen = "menu";
      }
    }
  } else if (state.screen === "race" && state.race) {
    const events = [];
    useItem(state.race, state.race.karts[0], events);
    handleEvents(events);
  }
});

// ---------- screenshot scenes (deterministic, real simulation) ----------
function simulate(race, seconds, drivePlayer) {
  const events = [];
  const dt = 1 / 60;
  const steps = Math.floor(seconds / dt);
  for (let i = 0; i < steps; i++) {
    const p = race.karts[0];
    const auto = { up: true, down: false, left: false, right: false, drift: false };
    if (drivePlayer) {
      // steer the player kart along the centreline like an AI would
      const { trackPoint } = simulate._tp;
      const target = trackPoint(race.track, p.sample + 34, -0.25);
      let diff = Math.atan2(target.y - p.y, target.x - p.x) - p.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      auto.left = diff < -0.06; auto.right = diff > 0.06;
      auto.drift = Math.abs(diff) > 0.5 && p.speed > 250;
    }
    stepRace(race, auto, dt, events);
    events.length = 0;
  }
}

async function shotScene(name) {
  const { trackPoint } = await import("./tracks.js");
  simulate._tp = { trackPoint };
  if (name === "menu") {
    state.cup = 5; state.trackIdx = 3;
    drawMenu(ctx, state, 1.2);
    return;
  }
  if (name === "grid") {
    const race = createRace(0, 2);
    race.count = 2.4;
    state.race = race;
    const p = race.karts[0];
    drawRace(ctx, race, {
      x: p.x + Math.cos(p.angle) * 150,
      y: p.y + Math.sin(p.angle) * 150,
    });
    return;
  }
  if (name === "neon") {
    const race = createRace(5, 7);
    simulate(race, 13.5, true);
    race.karts[0].item = "comet";
    race.message = ""; race.messageTimer = 0;
    drawRace(ctx, race, cameraFor(race));
    return;
  }
  // cover: early-race pack action on a meadow circuit, item in hand, boosting
  const race = createRace(0, 0);
  simulate(race, 19, true);
  race.karts[0].item = "turbo";
  race.karts[0].boost = 0.8;
  race.message = ""; race.messageTimer = 0;
  drawRace(ctx, race, cameraFor(race));
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.screen === "menu") {
    drawMenu(ctx, state, now / 1000);
    engineSound(0, false);
  } else if (state.screen === "race" && state.race) {
    const race = state.race;
    if (!state.paused) {
      const events = [];
      if (race.phase === "countdown") {
        const n = Math.ceil(race.count);
        if (n !== lastCount && n >= 1 && n <= 3) { sfx.count(false); lastCount = n; }
      }
      stepRace(race, input, dt, events);
      handleEvents(events);
      if (race.phase === "finished") {
        race.finishWait = (race.finishWait || 0) + dt;
        if (race.finishWait > 2.6) finishToResults();
      }
    }
    drawRace(ctx, race, cameraFor(race));
    if (state.paused) {
      ctx.fillStyle = "rgba(10,14,30,.55)"; ctx.fillRect(0, 0, W, H);
      ctx.font = "900 64px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center"; ctx.fillStyle = "#ffffff";
      ctx.fillText("PAUSED", W / 2, H / 2);
      ctx.font = "700 22px 'Trebuchet MS', sans-serif";
      ctx.fillText("P resume · Esc back to circuits", W / 2, H / 2 + 52);
    }
    const p = race.karts[0];
    engineSound(Math.abs(p.speed) / 520, race.phase === "racing");
  } else if (state.screen === "results" && state.race) {
    drawRace(ctx, state.race, cameraFor(state.race));
    drawResults(ctx, state.race, gpView());
    engineSound(0, false);
  }
  requestAnimationFrame(frame);
}

if (shot) {
  shotScene(shot).then(() => { document.title = "shot-ready"; });
} else {
  requestAnimationFrame(frame);
}
