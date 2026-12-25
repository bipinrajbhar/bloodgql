// What the pages do. They can be read without any of it.
import { isOn, play, setOn } from "./sound.js";
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, from = document) => from.querySelector(s), $$ = (s, from = document) => [...from.querySelectorAll(s)];
document.documentElement.classList.remove("js-off");

const sound = $("#sound");
const label = () => { sound.setAttribute("aria-pressed", isOn()); };
sound.addEventListener("click", () => { setOn(!isOn()); label(); play("draw"); });
label();

for (const tabs of $$("[role=tablist]")) {
  const all = $$("[role=tab]", tabs);
  const pick = (tab, by) => {
    for (const t of all) {
      const on = t === tab;
      t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1;
      $("#" + t.getAttribute("aria-controls")).style.display = on ? "block" : "none";
    }
    if (by) tabs.dispatchEvent(new CustomEvent("picked", { detail: tab }));
  };
  tabs.addEventListener("click", (e) => { const t = e.target.closest("[role=tab]"); if (t) pick(t, true); });
  tabs.addEventListener("keydown", (e) => {
    const i = all.indexOf(document.activeElement), n = all.length;
    const to = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); pick(all[to], true); all[to].focus(); }
  });
  pick(all[0]);
}
$("#files")?.addEventListener("picked", () => play("tick"));

// The vein behind the first page: in 3D where that runs well, and as a flat stream elsewhere.
let flow;
const canvas = $(".vein");
if (canvas) {
  const names = JSON.parse($("#names").textContent), { stream } = await import("./stream.js");
  const flat = () => { const c = canvas.cloneNode(); canvas.replaceWith(c); document.documentElement.classList.remove("deep"); flow = { beat() {}, kill() {}, revive() {}, ...stream(c, names, still) }; };
  document.documentElement.classList.add("deep");
  try { const { flight } = await import("./flight.js"); flow = flight(canvas, names, still, flat); } catch { flat(); }
  // Press anywhere on the first screen that isn't a control, and the heart beats.
  canvas.parentElement.addEventListener("pointerdown", (e) => { if (!e.target.closest("a, button, .form")) { flow.pulse(); play("beat"); } });
}

const picker = $("#picker");
if (picker) {
  const { makeCells } = await import("./stream.js");
  const gold = makeCells(true)[2].toDataURL();
  const structs = JSON.parse($("#structs").textContent), buttons = $$(".field", picker), out = $("#struct"), say = $("#say");
  const bits = () => buttons.reduce((n, b, i) => n | (b.getAttribute("aria-pressed") === "true" ? 1 << i : 0), 0);
  // A cell goes from one place to another in a bow, spinning.
  const fly = (from, to, back) => {
    if (still) return;
    const c = Object.assign(document.createElement("img"), { src: gold, alt: "", className: "cell" });
    document.body.append(c);
    const at = (p, s, r) => `translate(${p.x + scrollX - 32}px, ${p.y + scrollY - 32}px) scale(${s}) rotate(${r}deg)`;
    const mid = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 70 };
    c.animate([{ transform: at(from, back ? .3 : .9, 0), opacity: 0 }, { opacity: 1, offset: .15 }, { transform: at(mid, 1.35, 200), offset: .5 }, { opacity: 1, offset: .85 }, { transform: at(to, back ? .8 : .3, 420), opacity: 0 }], { duration: 620, easing: "cubic-bezier(.4,0,.5,1)" }).finished.finally(() => c.remove());
  };
  const place = (el) => { const b = el.getBoundingClientRect(); return { x: b.left + Math.min(b.width, 190) / 2, y: b.top + b.height / 2 }; };
  picker.addEventListener("click", (e) => {
    const b = e.target.closest(".field");
    if (!b) return;
    const i = buttons.indexOf(b), on = b.getAttribute("aria-pressed") !== "true";
    const line = () => [...out.children].find((l) => l.textContent.includes(` ${b.dataset.name}:`)) ?? out;
    if (!on && bits() === 1 << i) { say.textContent = "A query has to ask for at least one field."; play("refuse"); flow.kill(.9); if (!still) $(".form").animate([{ translate: "0" }, { translate: "-7px" }, { translate: "6px" }, { translate: "-3px" }, { translate: "0" }], 260); return; }
    b.setAttribute("aria-pressed", on);
    if (!on) fly(place(line()), flow.from(), true);
    const before = new Set([...out.children].map((l) => l.textContent));
    out.innerHTML = structs[bits()].split("\n").map((l) => `<span>${l}\n</span>`).join("");
    for (const l of out.children) if (l.textContent.trim() && !before.has(l.textContent)) l.classList.add("new");
    flow.pulse(); play(on ? "draw" : "release", i);
    if (on) fly(flow.from(), place(line()), false);
    say.textContent = `${b.dataset.name} is ${on ? "now in" : "no longer in"} the type.`;
  });
}

const screen = $("#screen");
if (screen) {
  const { monitor } = await import("./monitor.js");
  const m = monitor(screen, still), says = { ok: "beep", network: "flat", status: "wall", json: "garble", graphql: "partial" };
  $("#kinds").addEventListener("picked", (e) => { const k = e.detail.dataset.kind; m.show(k); play(says[k]); if (k === "ok") flow.revive(); else flow.kill(k === "network" ? 5 : 2.6); });
}

// Run a mistake: its message is typed out again.
for (const b of $$(".again")) b.addEventListener("click", () => {
  const code = $("pre code", b.closest(".row").lastElementChild), full = code.dataset.full ??= code.innerHTML;
  clearInterval(b.timer); play("refuse"); flow?.kill(1.6);
  if (still) return;
  const lines = full.split("\n"), box = code.parentElement; box.style.minHeight = box.offsetHeight + "px";
  let n = 0; code.innerHTML = "";
  b.timer = setInterval(() => { code.innerHTML = lines.slice(0, ++n).join("\n"); play("type"); if (n >= lines.length) { clearInterval(b.timer); box.style.minHeight = ""; } }, 95);
});

document.addEventListener("click", async (e) => {
  const b = e.target.closest(".copy");
  if (!b) return;
  try { await navigator.clipboard.writeText($("code", b.parentElement).textContent); b.textContent = "Copied"; play("copy"); }
  catch { b.textContent = "Failed"; play("refuse"); }
  setTimeout(() => { b.textContent = "Copy"; }, 1500);
});
