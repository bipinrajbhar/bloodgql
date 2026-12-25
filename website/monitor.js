// A heart monitor for one request. Each kind of answer has its own line.
const spike = (x, at, wide, tall) => tall * Math.exp(-(((x - at) / wide) ** 2));
const beat = (x) => spike(x, .22, .028, .12) + spike(x, .375, .011, -.14) + spike(x, .4, .012, 1) + spike(x, .43, .013, -.3) + spike(x, .62, .045, .24);
const noise = (n) => { const s = Math.sin(n * 127.1) * 43758.5; return (s - Math.floor(s)) * 2 - 1; };
const BEATS = 4;
const lines = {
  ok: (x) => beat((x * BEATS) % 1),
  network: (x) => (x < .42 ? beat((x * BEATS) % 1) : 0),
  status: (x) => { const b = Math.floor(x * BEATS), p = (x * BEATS) % 1; return b < 2 ? beat(p) : p > .36 && p < .74 ? .78 : 0; },
  json: (x) => { const b = x * BEATS; return b < 1.3 ? beat(b % 1) : noise(Math.floor(x * 190)) * (.25 + .6 * Math.abs(noise(Math.floor(x * 23)))); },
  graphql: (x) => { const b = Math.floor(x * BEATS); return beat((x * BEATS) % 1) * (b % 2 ? .24 : 1); },
};
export function monitor(canvas, still) {
  const g = canvas.getContext("2d"), SWEEP = 4200;
  let kind = "ok", began = performance.now(), frame = 0, seen = false, w = 0, h = 0, scale = 1;
  const draw = (now) => {
    if (!w) return;
    const head = still ? .999 : ((now - began) % SWEEP) / SWEEP, first = now - began < SWEEP;
    g.setTransform(scale, 0, 0, scale, 0, 0); g.clearRect(0, 0, w, h);
    g.strokeStyle = "rgba(255,90,110,.11)"; g.lineWidth = 1; g.beginPath();
    for (let x = .5; x < w; x += 28) { g.moveTo(x, 0); g.lineTo(x, h); } for (let y = .5; y < h; y += 28) { g.moveTo(0, y); g.lineTo(w, y); } g.stroke();
    const y = (x) => h * .64 - lines[kind](x) * h * .46, colour = kind === "ok" ? "255,190,70" : "255,64,88";
    g.lineJoin = "round";
    const stroke = (from, to, alpha) => {
      if (to <= from) return;
      g.beginPath();
      for (let p = from * w; p <= to * w; p += .75) g.lineTo(p, y(Math.min(.9999, p / w)));
      g.strokeStyle = `rgba(${colour},${alpha * .2})`; g.lineWidth = 9; g.stroke(); g.strokeStyle = `rgba(${colour},${alpha})`; g.lineWidth = 2.2; g.stroke();
    };
    if (!first && !still) stroke(Math.min(1, head + .05), 1, .28);
    stroke(0, head, 1);
    if (!still) { g.fillStyle = "#fff"; g.shadowColor = `rgb(${colour})`; g.shadowBlur = 18; g.beginPath(); g.arc(head * w, y(head), 4.5, 0, 7); g.fill(); g.shadowBlur = 0; }
  };
  const tick = (now) => { frame = 0; if (!seen || document.hidden) return; draw(now); go(); };
  const go = () => { if (!still && !frame) frame = requestAnimationFrame(tick); };
  new ResizeObserver(() => { const b = canvas.getBoundingClientRect(); scale = Math.min(devicePixelRatio || 1, 2); w = b.width; h = b.height; canvas.width = w * scale; canvas.height = h * scale; draw(performance.now()); }).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) go(); }).observe(canvas);
  document.addEventListener("visibilitychange", go);
  return { show(k) { kind = k; began = performance.now(); if (still) draw(began); } };
}
