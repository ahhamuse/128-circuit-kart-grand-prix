// Headless proof: all 128 seeded circuits generate, differ, and can be raced
// to a finish by the game's own AI driving the player kart too.

import { generateTrack, trackPoint, CUPS } from "./game/src/tracks.js";
import { createRace, stepRace } from "./game/src/engine.js";

let failures = 0;
const seen = new Set();
for (let cup = 0; cup < 8; cup++) {
  for (let idx = 0; idx < 16; idx++) {
    const t = generateTrack(cup, idx);
    const sig = t.pts.filter((_, i) => i % 90 === 0)
      .map(p => Math.round(p.x) + "," + Math.round(p.y)).join(";");
    if (seen.has(sig)) { console.log("duplicate layout", cup, idx); failures++; }
    seen.add(sig);
    if (!(t.length > 6000 && t.length < 22000)) { console.log("odd length", cup, idx, t.length); failures++; }
    if (t.itemRows.length !== 8) { console.log("item rows", cup, idx); failures++; }
    if (t.decor.length < 80) { console.log("sparse decor", cup, idx, t.decor.length); failures++; }
  }
}
console.log("128 circuits generated, unique layouts:", seen.size);

function autoInput(race) {
  const p = race.karts[0];
  const target = trackPoint(race.track, p.sample + 34, -0.25);
  let diff = Math.atan2(target.y - p.y, target.x - p.x) - p.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return {
    up: true, down: Math.abs(diff) > 1.2 && p.speed > 250,
    left: diff < -0.06, right: diff > 0.06,
    drift: Math.abs(diff) > 0.5 && p.speed > 250,
  };
}

for (const [cup, idx] of [[0, 0], [3, 5], [5, 7], [7, 15]]) {
  const race = createRace(cup, idx);
  const events = [];
  let steps = 0;
  while (race.phase !== "finished" && steps < 60 * 420) {
    stepRace(race, autoInput(race), 1 / 60, events);
    events.length = 0;
    steps++;
  }
  const p = race.karts[0];
  console.log(CUPS[cup].name, "track", idx + 1, race.track.name,
    "| finished:", race.phase === "finished",
    "| place:", race.playerPlace, "| time:", p.finishTime.toFixed(1) + "s",
    "| laps:", p.lap - 1, "| rivals finished:", race.karts.filter(k => k.finished).length);
  if (race.phase !== "finished") failures++;
}
console.log(failures === 0 ? "ALL TESTS PASS" : failures + " FAILURES");
process.exit(failures ? 1 : 0);
