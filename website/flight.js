// The flight through the vein, behind the whole first page. The pointer steers, and scrolling dives deeper.
import { CELLS, path, vein } from "./vein.js";
const rnd = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const mix = (a, b, k) => a + (b - a) * k, norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Starts it, or throws if this computer can't draw it. `tooSlow` is called if it turns out to be too much. */
export function flight(canvas, names, still, tooSlow) {
  const scene = vein(canvas);
  if (/swiftshader|llvmpipe|software/i.test(scene.renderer)) throw new Error("there is no graphics card");
  const over = Object.assign(document.createElement("canvas"), { className: "names" }), g = over.getContext("2d"); over.ariaHidden = "true"; canvas.after(over);
  const COUNT = 38, GAP = .56, SMALLEST = .3;
  let w = 0, h = 0, quality = .62, z = 6, tau = 0, rush = 0, beat = 0, dead = 0, killed = 0, x = 0, y = 0, sx = 0, sy = 0, scrolled = scrollY, last = 0, frame = 0, times = [], shown = [], stopped = false;
  const size = () => { w = innerWidth; h = innerHeight; canvas.width = Math.max(200, Math.round(w * quality)); canvas.height = Math.max(200, Math.round(h * quality)); scene.resize(); const d = Math.min(devicePixelRatio || 1, 2); over.width = w * d; over.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); };
  function draw(now) {
    const eye = [...path(z), z], ahead = path(z + 3.2), deep = Math.min(1, scrollY / (h * .8));
    eye[0] += sx * .55; eye[1] -= sy * .45;
    const front = norm([ahead[0] - path(z)[0] + sx * .75, ahead[1] - path(z)[1] - sy * .6, 3.2]), roll = Math.sin(tau * .2) * .12 - sx * .16 + scrollY * .00025;
    const side = norm(cross([0, 1, 0], front)), up = cross(front, side), c = Math.cos(roll), s = Math.sin(roll), right = side.map((v, i) => v * c + up[i] * s), top = up.map((v, i) => v * c - side[i] * s);
    const cells = new Float32Array(CELLS * 4), spins = new Float32Array(CELLS * 4), first = Math.floor((z - .4) / GAP), zoom = .92 - rush * .26 - beat * .02;
    shown = [];
    for (let k = 0; k < COUNT; k++) {
      const i = first + k, a = rnd(i, 1) * 6.2832 + tau * .1, at = i * GAP + rnd(i, 2) * .5, mid = path(at), r = mix(1.1, 2.5, Math.sqrt(rnd(i, 3))), big = mix(.26, .6, rnd(i, 4) ** 1.6), p = [mid[0] + Math.cos(a) * r, mid[1] + Math.sin(a) * r, at];
      cells.set([...p, big], k * 4); spins.set([...norm([rnd(i, 5) - .5, rnd(i, 6) - .5, rnd(i, 7) - .5]), rnd(i, 8) * 6 + tau * mix(.5, 1.7, rnd(i, 9))], k * 4);
      const d = p.map((v, j) => v - eye[j]), far = d[0] * front[0] + d[1] * front[1] + d[2] * front[2]; if (far < .9 || far > 9) continue;
      const u = (d[0] * right[0] + d[1] * right[1] + d[2] * right[2]) / far * zoom, v = (d[0] * top[0] + d[1] * top[1] + d[2] * top[2]) / far * zoom, bend = 1 - .1 * (u * u + v * v);
      shown.push({ x: w / 2 + u * bend * h, y: h / 2 - v * bend * h, far, name: i % 2 ? null : names[(i / 2) % names.length] });
    }
    const moment = { eye, view: new Float32Array([...right, ...top, ...front]), zoom, heart: beat, dead, light: mix(.38, .1, deep) * (1 + beat * .35 * (1 - deep)), focus: 4, blur: 0, cells, spins, words: [] };
    // Two samples smooth the edges, where the computer has the time for it.
    scene.draw(quality > .6 || still ? [moment, moment] : [moment], still ? 0 : Math.floor(now / 40) % 97, { split: rush * .012 + dead * .004 });
    g.clearRect(0, 0, w, h);
    if (deep < .6 && w > 700) for (const l of shown) if (l.name) { // Never over the words on the left.
      if (l.x < w * .53 && l.y > h * .16 && l.y < h * .9) continue;
      g.globalAlpha = Math.min(1, (9 - l.far) / 3, (l.far - .9) * 2) * .85 * (1 - deep / .6); g.font = `600 ${Math.min(26, 62 / l.far)}px 'Spline Sans Mono', monospace`; g.textAlign = "center"; g.fillStyle = "#ffe0de"; g.shadowColor = "#1a0206"; g.shadowBlur = 8; g.fillText(l.name, l.x, l.y);
    }
  }
  /** Draws fewer pixels on a computer that can't keep up, and gives up if that isn't enough. */
  const judge = (ms) => {
    if (ms > 250) return; times.push(ms); if (times.length < 45) return;
    const usual = times.sort((a, b) => a - b)[30]; times = []; if (usual < 23) return;
    if (quality > SMALLEST) { quality = Math.max(SMALLEST, quality * .75); size(); } else if (usual > 40) { stopped = true; over.remove(); tooSlow(); }
  };
  const tick = (now) => {
    frame = 0; if (stopped || document.hidden) return;
    const ms = now - last, dt = Math.min(.05, ms / 1000); last = now; judge(ms); if (stopped) return;
    const moved = scrollY - scrolled; scrolled = scrollY; z = Math.max(1, z + dt * (1.15 + rush * 13) + moved * .006); tau += dt * (1 + rush * 2);
    rush *= Math.exp(-dt * 2.4); beat *= Math.exp(-dt * 5.5); dead += ((now < killed ? 1 : 0) - dead) * Math.min(1, dt * 6); sx += (x - sx) * Math.min(1, dt * 3.5); sy += (y - sy) * Math.min(1, dt * 3.5);
    draw(now); go();
  };
  const go = () => { if (!still && !frame && !stopped) frame = requestAnimationFrame(tick); };
  addEventListener("resize", () => { if (stopped) return; size(); draw(0); });
  addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; x = e.clientX / innerWidth * 2 - 1; y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  document.addEventListener("visibilitychange", () => { last = performance.now(); times = []; go(); });
  if (still) addEventListener("scroll", () => draw(0), { passive: true });
  size(); draw(0); document.fonts?.ready.then(() => draw(0)); last = performance.now(); go();
  return {
    pulse() { if (still) return; rush = 1; beat = 1; setTimeout(() => { beat = Math.max(beat, .7); }, 170); },
    beat() { if (!still) beat = 1; },
    /** The colour leaves the vein, for so many seconds. */
    kill(seconds) { killed = performance.now() + seconds * 1000; if (still) return; beat = .6; },
    revive() { killed = 0; if (!still) beat = 1; },
    from() { const near = shown.filter((c) => c.x > w * .3 && c.x < w * .62 && c.y > 60 && c.y < h - 60).sort((a, b) => a.far - b.far)[0]; return near ?? { x: w * .5, y: h * .5 }; },
  };
}
