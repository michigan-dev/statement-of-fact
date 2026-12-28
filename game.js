"use strict";
const LAUNCH = [2026, 11, 27], SECONDS = 25, FULL_BONUS = 5, KEY = "statement-of-fact";
const PLAN = [["easy", 5], ["medium", 3], ["hard", 2]];
const LEVEL = { easy: "Cruising", medium: "Steep grade", hard: "History pass" };
const $ = s => document.querySelector(s), app = $("#app");

/* ---------- daily set: same ten questions for everyone on a given date ---------- */
function dayNumber(d = new Date()) {
  return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(...LAUNCH)) / 864e5);
}
function rng(seed) {
  return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function shuffle(list, r) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function dailySet(day) {
  return PLAN.flatMap(([level, n], tier) => {
    const pool = QUESTIONS[level], days = Math.floor(pool.length / n);
    const cycle = Math.floor(day / days), slot = ((day % days) + days) % days;
    return shuffle(pool, rng(1000 * (tier + 1) + cycle)).slice(slot * n, slot * n + n).map((q, i) => ({
      level, states: q[0], answer: q[1], fact: q[3],
      options: shuffle([q[1], ...q[2]], rng(day * 100 + tier * 10 + i + 7))
    }));
  });
}

/* ---------- saved state ---------- */
let save = { games: {}, sound: true };
try { save = Object.assign(save, JSON.parse(localStorage.getItem(KEY))); } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };

const today = Math.max(0, dayNumber()), set = dailySet(today);
let game = save.games[today], timer = 0;
const total = g => g.answers.reduce((s, a) => s + a.miles, 0);
const done = g => g && g.answers.length === set.length;
const fmt = n => n.toLocaleString("en-US");

function streak() {
  let n = 0, d = done(save.games[today]) ? today : today - 1;
  while (save.games[d] && save.games[d].answers.length === 10) { n++; d--; }
  return n;
}

/* ---------- helpers ---------- */
function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e;
}
function names(codes) {
  const n = codes.map(c => STATES[c][0]);
  return n.length < 3 ? n.join(" and ") : n.slice(0, -1).join(", ") + " and " + n.at(-1);
}
function stem(q) {
  return [el("b", { textContent: names(q.states) }), q.states.length > 1 ? " are the only states where:" : " is the only state where:"];
}
function map(codes) {
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 975 610"); svg.setAttribute("aria-hidden", "true");
  const add = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); svg.append(e); };
  const all = Object.keys(STATES);
  for (const c of [...all.filter(c => !codes.includes(c)), ...codes]) add("path", { d: STATES[c][1], class: codes.includes(c) ? "on" : "" });
  for (const c of codes) if (STATES[c][4] < 60) add("circle", { cx: STATES[c][2], cy: STATES[c][3], r: 42 });
  return svg;
}
let audio;
function beep(notes) {
  if (!save.sound) return;
  try {
    audio ??= new AudioContext();
    notes.forEach(([f, at], i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
      o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .22);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .24);
    });
  } catch {}
}
function hud(current) {
  const a = game ? game.answers : [];
  $("#progress").replaceChildren(...set.map((_, i) => el("i", { className: a[i] ? (a[i].miles ? "y" : "n") : i === current ? "now" : "" })));
  $("#progress").style.visibility = game ? "visible" : "hidden";
  $("#odo").textContent = game ? fmt(total(game)) + " mi" : "";
}
function soundLabel() { $("#sound").textContent = save.sound ? "Sound on" : "Sound off"; }
$("#sound").onclick = () => { save.sound = !save.sound; store(); soundLabel(); beep([[520, 0]]); };

/* ---------- screens ---------- */
function home() {
  hud(); Scenery.go(0, true);
  const s = streak();
  app.replaceChildren(
    el("section", { className: "sign home" },
      el("h1", { textContent: "State-ment of Fact" }),
      el("p", { className: "lead", textContent: "Ten questions. Four claims each. Only one is true. How far west can you drive?" }),
      el("button", { className: "go", textContent: "Start today's drive", onclick: start }),
      el("p", { className: "meta", textContent: `Drive #${today + 1}` + (s ? ` · ${s}-day streak` : "") })),
    el("details", {},
      el("summary", { textContent: "How to play" }),
      el("p", { textContent: "Each question names one or more states. Pick the claim that is true of them and of no other state." }),
      el("p", { textContent: "Watch out: a decoy may be perfectly true, but also true somewhere else." }),
      el("p", { textContent: `You have ${SECONDS} seconds per question. A right answer is worth 200 miles, plus up to 100 for speed. A perfect 3,000 takes you coast to coast.` }),
      el("p", { textContent: "Questions 1-5 are a cruise, 6-8 get steeper, and 9-10 are tough history. A new set arrives at midnight, your time." })));
}
function start() {
  game = save.games[today] = { answers: [] }; store(); beep([[392, 0], [523, .1]]); ask();
}
function ask() {
  const i = game.answers.length, q = set[i];
  game.started ??= Date.now(); store();
  hud(i); Scenery.go(total(game) / 3000);
  const bar = el("div"), box = el("div", { id: "timer" }, bar);
  const h = el("h2", { tabIndex: -1 }, ...stem(q));
  const buttons = q.options.map((o, k) => el("button", { type: "button", className: "opt", onclick: () => answer(k) },
    el("span", { textContent: "ABCD"[k] }), el("span", { textContent: o })));
  app.replaceChildren(
    el("section", { className: "sign q" }, map(q.states), el("p", { className: "lvl", textContent: `Question ${i + 1} of 10: ${LEVEL[q.level]}` }), h),
    box, el("div", { className: "opts" }, ...buttons));
  app.className = ""; scrollTo(0, 0); h.focus({ preventScroll: true });
  clearInterval(timer);
  const tick = () => {
    const left = SECONDS - (Date.now() - game.started) / 1000;
    bar.style.transform = `scaleX(${Math.max(0, Math.min(1, left / SECONDS))})`;
    box.classList.toggle("low", left < 6);
    if (left <= 0) answer(-1);
  };
  timer = setInterval(tick, 100); tick();
}
function answer(pick) {
  if (!game.started) return;
  clearInterval(timer);
  const i = game.answers.length, q = set[i], used = (Date.now() - game.started) / 1000;
  const ok = q.options[pick] === q.answer;
  const speed = Math.max(0, Math.min(1, (SECONDS - used) / (SECONDS - FULL_BONUS)));
  const miles = ok ? 200 + Math.round(speed * 100) : 0;
  game.answers.push({ pick, miles }); delete game.started; store();
  hud(); Scenery.go(total(game) / 3000);
  beep(ok ? [[523, 0], [659, .09], [784, .18]] : [[220, 0], [165, .14]]);
  app.className = "answered";
  document.querySelectorAll(".opt").forEach((b, k) => {
    b.disabled = true;
    const right = q.options[k] === q.answer;
    b.classList.add(right ? "right" : k === pick ? "wrong" : "dim");
    if (right || k === pick) b.append(el("em", { textContent: right ? "True" : "Your pick" }));
  });
  $("#timer").style.visibility = "hidden";
  const title = ok ? `+${miles} miles` : pick < 0 ? "Out of time" : "Wrong turn";
  const last = done(game);
  const next = el("button", { className: "go", textContent: last ? "See where you ended up" : "Drive on", onclick: () => last ? finish() : ask() });
  const card = el("section", { className: "fact" }, el("p", {}, el("strong", { textContent: title }), q.fact), next);
  app.append(card);
  $("#live").textContent = `${title}. The true claim: ${q.answer}.`;
  next.focus({ preventScroll: true });
  card.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
function place(m) {
  return m >= 2850 ? "Coast to coast! You reached the Pacific." : m >= 2400 ? "You can almost smell the Pacific."
    : m >= 1900 ? "You crossed the Rockies." : m >= 1300 ? "You ran out of gas on the Great Plains."
    : m >= 700 ? "You made it to the Midwest." : m > 0 ? "You barely cleared the Appalachians." : "You never left the driveway.";
}
function shareText() {
  const row = game.answers.map(a => a.miles ? "🟩" : "🟥");
  return `State-ment of Fact #${today + 1}\n🚗 ${fmt(total(game))} of 3,000 miles\n${row.slice(0, 5).join("")} ${row.slice(5, 8).join("")} ${row.slice(8).join("")}\n${location.origin + location.pathname}`;
}
async function share(e) {
  const b = e.currentTarget, text = shareText();
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share({ text }); return; } catch (err) { if (err.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(text); b.textContent = "Copied to clipboard"; }
  catch { prompt("Copy your result:", text); }
  setTimeout(() => b.textContent = "Share your drive", 2000);
}
function finish() {
  const m = total(game), games = Object.values(save.games).filter(done), right = game.answers.filter(a => a.miles).length;
  hud(); Scenery.go(m / 3000);
  const row = game.answers.map(a => a.miles ? "🟩" : "🟥");
  const stat = (n, l) => el("div", {}, el("b", { textContent: n }), l);
  const next = el("p", { className: "meta" });
  app.className = "";
  app.replaceChildren(
    el("section", { className: "sign end" },
      el("div", { textContent: `Drive #${today + 1} complete` }),
      el("div", { className: "miles", textContent: fmt(m) }),
      el("h2", { textContent: "miles. " + place(m), tabIndex: -1 }),
      el("div", { className: "marks", role: "img", ariaLabel: `${right} of 10 correct`, textContent: `${row.slice(0, 5).join("")} ${row.slice(5, 8).join("")} ${row.slice(8).join("")}` }),
      el("button", { className: "go", textContent: "Share your drive", onclick: share }),
      el("div", { className: "stats" }, stat(`${right}/10`, "correct"), stat(streak(), "day streak"), stat(fmt(Math.max(...games.map(total))), "best miles")),
      next),
    el("details", { className: "review" }, el("summary", { textContent: "Review today's facts" }),
      el("ol", {}, ...set.map((q, i) => el("li", {}, el("b", { textContent: `${game.answers[i].miles ? "✓" : "✗"} ${names(q.states)}: ` }), q.answer + ".", el("br"), q.fact)))));
  scrollTo(0, 0); $("h2").focus({ preventScroll: true });
  clearInterval(timer);
  const tick = () => {
    if (dayNumber() > today) return location.reload();
    const n = new Date(), s = Math.ceil((new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n) / 1000);
    next.textContent = `Next drive in ${Math.floor(s / 3600)}h ${Math.floor(s % 3600 / 60)}m ${s % 60}s`;
  };
  timer = setInterval(tick, 1000); tick();
}
addEventListener("keydown", e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  let k = "abcd".indexOf(e.key.toLowerCase()); if (k < 0 || e.key.length > 1) k = "1234".indexOf(e.key);
  if (k >= 0 && e.key.length === 1 && game && game.started) answer(k);
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && !(game && game.started) && dayNumber() > today) location.reload();
});

soundLabel();
if (!game) home();
else if (done(game)) { Scenery.go(total(game) / 3000, true); finish(); }
else { Scenery.go(total(game) / 3000, true); ask(); }
