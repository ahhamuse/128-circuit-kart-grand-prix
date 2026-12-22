// Seeded track factory: 8 cups x 16 circuits = 128 distinct, fully drivable tracks.
// Every circuit is a closed Catmull-Rom spline through seeded control points, so the
// same cup/track number always produces the same layout, item rows and scenery.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CUPS = [
  { name: "Meadow Cup",    icon: "🌼", ground: "#79c25f", ground2: "#6ab253", road: "#5b5f6b", edge: "#e8e4d8", kerbA: "#d94f4f", kerbB: "#f4f1e6", decor: "tree",   sky: "#bfe8ff", accent: "#2e8b3a" },
  { name: "Dune Cup",      icon: "🌵", ground: "#e6c98a", ground2: "#dcbd76", road: "#8a7a63", edge: "#f2e3bb", kerbA: "#c96f2e", kerbB: "#f7ecd2", decor: "cactus", sky: "#ffe9c4", accent: "#b96a1e" },
  { name: "Harbor Cup",    icon: "⚓", ground: "#7fb8a4", ground2: "#6fae97", road: "#4e5a66", edge: "#dceef2", kerbA: "#2e7fb8", kerbB: "#eef6f8", decor: "buoy",   sky: "#cdeffb", accent: "#1d6f9e" },
  { name: "Ember Cup",     icon: "🌋", ground: "#4a3a38", ground2: "#41322f", road: "#2e2a30", edge: "#ffb37a", kerbA: "#e4572e", kerbB: "#3a3438", decor: "rock",   sky: "#5a3a3a", accent: "#ff7a3c" },
  { name: "Frost Cup",     icon: "❄️", ground: "#e8f2f8", ground2: "#d9e9f4", road: "#7d94a8", edge: "#ffffff", kerbA: "#4f9fd9", kerbB: "#ffffff", decor: "pine",   sky: "#eaf7ff", accent: "#2e7fb8" },
  { name: "Neon Cup",      icon: "🌆", ground: "#232742", ground2: "#1d2138", road: "#31365a", edge: "#37e0d4", kerbA: "#ff4fa3", kerbB: "#2a2f52", decor: "lamp",   sky: "#171b33", accent: "#ff4fa3" },
  { name: "Canyon Cup",    icon: "🏜️", ground: "#c98a5a", ground2: "#bb7c4e", road: "#6e5847", edge: "#f0d3ae", kerbA: "#a83e2a", kerbB: "#f3e2c8", decor: "mesa",   sky: "#ffd9b0", accent: "#9e4526" },
  { name: "Aurora Cup",    icon: "🌌", ground: "#2c4a52", ground2: "#26424a", road: "#3d4a5e", edge: "#8affd1", kerbA: "#7a5cff", kerbB: "#e8fff6", decor: "crystal",sky: "#12283a", accent: "#37d99a" },
];

const NAME_A = ["Sunny", "Twisty", "Golden", "Whispering", "Turbo", "Velvet", "Copper", "Misty",
  "Breezy", "Hidden", "Rolling", "Sparkling", "Amber", "Velvet", "Cedar", "Coral"];
const NAME_B = ["Loop", "Circuit", "Speedway", "Ring", "Grand Prix", "Dash", "Bend", "Mile",
  "Spiral", "Raceway", "Curve", "Run", "Sprint", "Trail", "Oval", "Chase"];

export function trackName(cup, idx) {
  const r = mulberry32(9000 + cup * 131 + idx * 17);
  return NAME_A[Math.floor(r() * NAME_A.length)] + " " + NAME_B[Math.floor(r() * NAME_B.length)];
}

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

export function generateTrack(cup, idx) {
  const theme = CUPS[cup];
  const rand = mulberry32(1234567 + cup * 100003 + idx * 7919);
  const nCtrl = 9 + Math.floor(rand() * 5);            // 9..13 corners
  const baseR = 1650 + rand() * 850;                   // overall size (~35s laps)
  const squash = 0.72 + rand() * 0.5;
  const ctrl = [];
  for (let i = 0; i < nCtrl; i++) {
    const a = (i / nCtrl) * Math.PI * 2;
    const r = baseR * (0.62 + rand() * 0.62);
    ctrl.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * squash });
  }
  const SAMPLES = 720;
  const pts = [];
  for (let i = 0; i < SAMPLES; i++) {
    const u = (i / SAMPLES) * nCtrl;
    const seg = Math.floor(u) % nCtrl;
    const t = u - Math.floor(u);
    const p = catmull(
      ctrl[(seg - 1 + nCtrl) % nCtrl], ctrl[seg],
      ctrl[(seg + 1) % nCtrl], ctrl[(seg + 2) % nCtrl], t);
    pts.push(p);
  }
  // normalise every circuit to a similar lap length (seeded 10.5k..12.5k px)
  let rough = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const a = pts[i], b = pts[(i + 1) % SAMPLES];
    rough += Math.hypot(b.x - a.x, b.y - a.y);
  }
  const target = 10500 + rand() * 2000;
  const scaleF = target / rough;
  for (const p of pts) { p.x *= scaleF; p.y *= scaleF; }
  // arc lengths + tangents + curvature
  let length = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const a = pts[i], b = pts[(i + 1) % SAMPLES];
    a.seg = Math.hypot(b.x - a.x, b.y - a.y);
    a.arc = length;
    length += a.seg;
    a.tx = (b.x - a.x) / (a.seg || 1);
    a.ty = (b.y - a.y) / (a.seg || 1);
  }
  for (let i = 0; i < SAMPLES; i++) {
    const a = pts[(i - 6 + SAMPLES) % SAMPLES], b = pts[(i + 6) % SAMPLES];
    pts[i].curve = Math.abs(Math.atan2(b.ty, b.tx) - Math.atan2(a.ty, a.tx));
    if (pts[i].curve > Math.PI) pts[i].curve = Math.PI * 2 - pts[i].curve;
  }
  const width = 168 - cup * 2 - (idx % 4) * 4;
  // item box rows: 8 rows around the lap, 4 boxes across
  const itemRows = [];
  for (let rI = 0; rI < 8; rI++) {
    const at = Math.floor(((rI + 0.55) / 8) * SAMPLES + rand() * 20) % SAMPLES;
    itemRows.push(at);
  }
  // boost pads on straighter stretches
  const pads = [];
  for (let i = 0; i < SAMPLES && pads.length < 6; i += 37) {
    if (pts[i].curve < 0.10 && rand() < 0.75) {
      pads.push({ at: i, side: (rand() - 0.5) * 0.9 });
    }
  }
  // scenery: seeded, kept off the road
  const decor = [];
  let guard = 0;
  while (decor.length < 780 && guard++ < 12000) {
    const x = (rand() - 0.5) * 7600;
    const y = (rand() - 0.5) * 7600 * squash;
    let ok = true;
    for (let i = 0; i < SAMPLES; i += 6) {
      const dx = pts[i].x - x, dy = pts[i].y - y;
      if (dx * dx + dy * dy < (width * 0.95) * (width * 0.95)) { ok = false; break; }
    }
    if (ok) decor.push({ x, y, s: 0.7 + rand() * 1.1, v: rand() });
  }
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  return {
    cup, idx, theme, name: trackName(cup, idx),
    pts, samples: SAMPLES, length, width, itemRows, pads, decor,
    bounds: { minX, maxX, minY, maxY }, corners: nCtrl,
  };
}

// Point on the centreline at sample index i, offset sideways by `side` (-1..1 of half width).
export function trackPoint(track, i, side = 0) {
  const n = track.samples;
  const p = track.pts[((Math.round(i) % n) + n) % n];
  const nx = -p.ty, ny = p.tx;
  const off = side * (track.width / 2 - 26);
  return { x: p.x + nx * off, y: p.y + ny * off, tx: p.tx, ty: p.ty, curve: p.curve };
}

// Nearest centreline sample near a hint index (windowed search keeps it cheap + stable).
export function nearestSample(track, x, y, hint) {
  const n = track.samples;
  let best = hint, bestD = Infinity;
  for (let k = -10; k <= 16; k++) {
    const i = (((hint + k) % n) + n) % n;
    const p = track.pts[i];
    const dx = p.x - x, dy = p.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { i: best, dist: Math.sqrt(bestD) };
}
