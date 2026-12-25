// Every sound is made here, from tones and noise. They only answer a click or a key, and the button in the header turns them off.
let ac, out, noise, on = true;
try { on = localStorage.getItem("sound") !== "off"; } catch {}
export const isOn = () => on;
export function setOn(v) { on = v; try { localStorage.setItem("sound", v ? "on" : "off"); } catch {} if (out) out.gain.setTargetAtTime(v ? .5 : 0, ac.currentTime, .01); }

function wire(context) {
  ac = context;
  const limit = ac.createDynamicsCompressor();
  out = ac.createGain(); out.gain.value = .5; out.connect(limit); limit.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function ready() {
  if (!on) return false;
  if (!ac) {
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!Context) return false;
    wire(new Context());
  }
  if (ac.state === "suspended") ac.resume().catch(() => {});
  return true;
}
function level(at, peak, attack, length) {
  const g = ac.createGain();
  g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(.0001, at + length);
  g.connect(out); return g;
}
function tone(delay, from, to, peak, length, { type = "sine", attack = .004, bend = length } = {}) {
  const at = ac.currentTime + delay, o = ac.createOscillator();
  o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + bend);
  o.connect(level(at, peak, attack, length)); o.start(at); o.stop(at + length + .02);
}
function air(delay, from, to, peak, length, q = 1, attack = .004) {
  const at = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter();
  s.buffer = noise; f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + length);
  s.connect(f); f.connect(level(at, peak, attack, length)); s.start(at, Math.random() * .5, length + .02);
}
const thump = (delay, peak) => { tone(delay, 92, 38, peak, .24, { attack: .008 }); air(delay, 160, 70, peak * .4, .1); };
const drip = (delay, pitch, peak) => { tone(delay, 340 * pitch, 1250 * pitch, peak, .13, { bend: .055 }); tone(delay + .05, 900 * pitch, 1500 * pitch, peak * .35, .1, { bend: .04 }); };

const sounds = {
  beat() { thump(0, .9); thump(.17, .55); },
  tick() { air(0, 2600, 1500, .16, .02, 1.4, .001); tone(0, 420, 230, .1, .04); },
  // A heartbeat, a cell pulled through the vein, and a drop when it lands.
  draw(i = 0) { thump(0, .8); thump(.17, .5); air(.08, 240, 1500, .1, .5, 2, .22); drip(.56, 2 ** ([0, 3, 7, 10][i] / 12), .34); },
  release(i = 0) { drip(0, .55 * 2 ** ([0, 3, 7, 10][i] / 12), .22); air(.03, 1200, 200, .09, .4, 2, .05); },
  refuse() { tone(0, 130, 88, .22, .16, { type: "square" }); tone(.13, 104, 70, .22, .22, { type: "square" }); },
  type() { air(0, 3200, 2200, .06 + Math.random() * .04, .016, 1.2, .001); },
  copy() { drip(0, 1, .2); drip(.09, 1.5, .2); },
  beep() { tone(0, 980, 975, .15, .11); },
  flat() { tone(0, 980, 975, .15, .11); tone(.3, 760, 755, .13, 1.1, { attack: .01 }); },
  wall() { tone(0, 980, 975, .15, .11); thump(.28, .9); tone(.28, 190, 60, .2, .2, { type: "sawtooth" }); },
  garble() { for (let i = 0; i < 9; i++) { const f = 260 + Math.random() * 1900; tone(.05 + i * .045, f, f * (.5 + Math.random()), .07, .05, { type: i % 2 ? "square" : "sawtooth" }); } },
  partial() { tone(0, 980, 975, .15, .11); tone(.32, 980, 620, .13, .2); },
};
export function play(name, arg) { if (ready()) sounds[name](arg); }
