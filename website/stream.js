// The bloodstream behind the first screen. Each cell is a real shape, lit once per angle and then drawn many times.
const SIZE = 112, TILTS = 14;

// Half the thickness of a red blood cell at a distance r from its middle (Evans and Fung, 1972), a little fuller.
const half = (r2) => Math.sqrt(1 - r2) * (.13 + 1.0 * r2 - .56 * r2 * r2) * 1.12;

function cell(tilt, gold) {
  const c = document.createElement("canvas"); c.width = c.height = SIZE;
  const g = c.getContext("2d"), img = g.createImageData(SIZE, SIZE), cos = Math.cos(tilt), sin = Math.sin(tilt);
  const inside = (x, y, z) => { const v = y * cos - z * sin, w = y * sin + z * cos, r2 = x * x + v * v; return r2 < 1 && Math.abs(w) < half(r2); };
  const depth = new Float32Array(SIZE * SIZE).fill(NaN);
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    const x = (i + .5) / SIZE * 2.16 - 1.08, y = (j + .5) / SIZE * 2.16 - 1.08;
    if (x * x + y * y > 1.02) continue;
    let z = 1.05;
    while (z > -1.05 && !inside(x, y, z)) z -= .035;
    if (z <= -1.05) continue;
    let lo = z, hi = z + .035;
    for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; if (inside(x, y, m)) lo = m; else hi = m; }
    depth[j * SIZE + i] = lo;
  }
  const step = 2.16 / SIZE;
  for (let j = 1; j < SIZE - 1; j++) for (let i = 1; i < SIZE - 1; i++) {
    const at = j * SIZE + i, z = depth[at];
    if (z !== z) continue;
    const near = (o) => (depth[at + o] === depth[at + o] ? depth[at + o] : z - .12);
    let nx = near(-1) - near(1), ny = near(-SIZE) - near(SIZE), nz = 2 * step;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const lit = Math.max(0, nx * -.45 + ny * -.68 + nz * .58), rim = (1 - nz) ** 2.4, shine = Math.max(0, nx * -.27 + ny * -.41 + nz * .87) ** 34;
    const base = gold ? [255, 178, 48] : [214, 14, 38], edge = gold ? [255, 232, 160] : [255, 74, 66];
    const o = at * 4, k = .13 + .87 * lit;
    for (let ch = 0; ch < 3; ch++) img.data[o + ch] = Math.min(255, base[ch] * k + edge[ch] * rim * .42 + 235 * shine * .55);
    const edges = [1, -1, SIZE, -SIZE].filter((d) => depth[at + d] !== depth[at + d]).length;
    img.data[o + 3] = 255 - edges * 70;
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function makeCells(gold) { return Array.from({ length: TILTS }, (_, i) => cell(i / (TILTS - 1) * Math.PI / 2, gold)); }

export function stream(canvas, names, still) {
  const g = canvas.getContext("2d"), red = makeCells(false);
  let w = 0, h = 0, scale = 1, cells = [], rush = 0, last = 0, frame = 0, seen = true;
  const mouse = { x: -1e4, y: -1e4 };
  const rnd = (a, b) => a + Math.random() * (b - a);
  // The vein: a slow wave that narrows on the way through.
  const middle = (x) => h * (.52 + .17 * Math.sin(x / w * 4.4 + .5)), width = (x) => h * (.36 + .1 * Math.cos(x / w * 5));
  const fill = () => {
    const count = Math.round(Math.min(210, Math.max(70, w * h / 5200)));
    cells = Array.from({ length: count }, (_, i) => {
      const z = i / count;
      return { z, x: rnd(-80, w + 80), lane: rnd(-1, 1) * (z > .9 ? 1 : .85), size: 20 + 92 * z ** 2.1, spin: rnd(0, 6.3), turn: rnd(-.5, .5), tilt: rnd(0, 6.3), roll: rnd(.25, .9), dx: 0, dy: 0, name: null };
    });
    const labelled = cells.filter((c) => c.z > .5 && c.z < .88).sort(() => Math.random() - .5).slice(0, w < 700 ? 6 : 13);
    labelled.forEach((c, i) => { c.name = names[i % names.length]; });
  };
  const size = () => {
    const box = canvas.getBoundingClientRect();
    if (!box.width) return;
    scale = Math.min(devicePixelRatio || 1, 2); w = box.width; h = box.height;
    canvas.width = w * scale; canvas.height = h * scale; fill(); draw(0);
  };
  function draw(dt) {
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.globalAlpha = 1; g.fillStyle = "#16030a"; g.fillRect(0, 0, w, h);
    const glow = g.createRadialGradient(w * .6, h * .5, 0, w * .6, h * .5, w * .62);
    glow.addColorStop(0, `rgba(150,10,34,${.62 + rush * .25})`); glow.addColorStop(.55, "rgba(84,6,24,.5)"); glow.addColorStop(1, "rgba(22,3,10,0)");
    g.fillStyle = glow; g.fillRect(0, 0, w, h);
    g.font = "500 13px 'Spline Sans Mono', monospace"; g.textBaseline = "middle";
    for (const c of cells) {
      c.x += dt * (26 + 120 * c.z ** 1.6) * (1 - .45 * c.lane * c.lane) * (1 + rush * 5);
      c.spin += dt * c.turn * (1 + rush * 3); c.tilt += dt * c.roll * (1 + rush * 3);
      if (c.x > w + 130) { c.x = -130; c.lane = rnd(-1, 1); }
      const y0 = middle(c.x) + c.lane * width(c.x), away = Math.hypot(c.x - mouse.x, y0 - mouse.y);
      const push = away < 170 ? (1 - away / 170) ** 2 * 80 * (.3 + c.z) : 0;
      c.dx += ((c.x - mouse.x) / (away || 1) * push - c.dx) * Math.min(1, dt * 7); c.dy += ((y0 - mouse.y) / (away || 1) * push - c.dy) * Math.min(1, dt * 7);
      const x = c.x + c.dx, y = y0 + c.dy, s = c.size, a = Math.abs(((c.tilt / Math.PI) % 2) - 1);
      g.save(); g.translate(x, y); g.rotate(c.spin); g.globalAlpha = c.z > .93 ? .5 : .28 + .72 * Math.min(1, c.z * 1.35);
      g.drawImage(red[Math.round(a * (TILTS - 1))], -s / 2, -s / 2, s, s); g.restore();
      c.at = [x, y, s];
    }
    // Names go on top of the cells, but never behind the text on the left.
    if (w > 700) for (const c of cells) if (c.name) {
      const [x, y, s] = c.at, text = x > w * .04 && x < w * .5 && y > h * .16 && y < h * .82;
      c.show = (c.show ?? 0) + ((text ? 0 : .85) - (c.show ?? 0)) * Math.min(1, dt * 5 || 1);
      g.globalAlpha = c.show; g.fillStyle = "#ffd3d8"; g.fillText(c.name, x + s * .5 + 6, y);
    }
    g.globalAlpha = 1;
  }
  const tick = (now) => {
    frame = 0;
    if (!seen || document.hidden) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now; rush *= Math.exp(-dt * 2.6); draw(dt); go();
  };
  const go = () => { if (!still && !frame) frame = requestAnimationFrame(tick); };
  new ResizeObserver(size).observe(canvas); size();
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = performance.now(); go(); }).observe(canvas);
  document.addEventListener("visibilitychange", () => { last = performance.now(); go(); });
  const area = canvas.parentElement;
  area.addEventListener("pointermove", (e) => { const b = canvas.getBoundingClientRect(); mouse.x = e.clientX - b.left; mouse.y = e.clientY - b.top; });
  area.addEventListener("pointerleave", () => { mouse.x = mouse.y = -1e4; });
  document.fonts?.ready.then(() => draw(0));
  return { pulse() { if (still) return; rush = 1; }, from() { const c = cells.filter((c) => c.z > .45 && c.z < .85 && c.x > w * .3 && c.x < w * .62)[0]; const b = canvas.getBoundingClientRect(); return { x: b.left + (c ? c.x : w * .45), y: b.top + (c ? middle(c.x) + c.lane * width(c.x) : h * .5) }; } };
}
