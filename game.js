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
    return shuffle(pool, rng(1000 * (tier + 1) + cycle)).slice(slot * n, slot * n + n).map((q, i) => card(q, level, rng(day * 100 + tier * 10 + i + 7)));
  });
}
function card(q, level, r) {
  return { level, states: q[0], answer: q[1], fact: q[3], options: shuffle([q[1], ...q[2]], r) };
}

/* ---------- saved state ---------- */
let save = { games: {}, seen: [], sound: true };
try { save = Object.assign(save, JSON.parse(localStorage.getItem(KEY))); } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };

const today = Math.max(0, dayNumber());
let set = dailySet(today), route = ROUTES[today % ROUTES.length], bonus = false;
let start0 = route[0][0], goal = route.at(-1)[0];
const city = name => name.split(",")[0];
let game = save.games[today], timer = 0;
const total = g => g.answers.reduce((s, a) => s + a.miles, 0);
const done = g => g && g.answers.length === set.length;
const fmt = n => n.toLocaleString("en-US");

function streak() {
  let n = 0, d = done(save.games[today]) ? today : today - 1;
  while (save.games[d] && save.games[d].answers.length === 10) { n++; d--; }
  return n;
}

/* ---------- bonus drives: fresh facts, never saved to the daily score or streak ---------- */
function bonusSet() {
  const daily = new Set(dailySet(today).map(q => q.answer));
  return PLAN.flatMap(([level, n]) => {
    const free = QUESTIONS[level].filter(q => !daily.has(q[1]));
    let unseen = free.filter(q => !save.seen.includes(q[1]));
    if (unseen.length < n) { // every fact at this level has come up: start the deck again
      save.seen = save.seen.filter(a => !free.some(q => q[1] === a)); unseen = free;
    }
    const picks = shuffle(unseen, Math.random).slice(0, n);
    save.seen.push(...picks.map(q => q[1]));
    return picks.map(q => card(q, level, Math.random));
  });
}
function newFacts() {
  clearInterval(timer);
  const others = ROUTES.filter(x => x !== route);
  bonus = true; set = bonusSet(); store();
  route = others[Math.floor(Math.random() * others.length)];
  start0 = route[0][0]; goal = route.at(-1)[0]; game = null;
  app.className = ""; home(); scrollTo(0, 0); $(".go").focus({ preventScroll: true });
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
/* Where a mileage falls on today's route: map point, last city passed, next city. */
function position(m) {
  let i = route.findLastIndex(c => c[1] <= m); if (i === route.length - 1) i--;
  const a = route[i], b = route[i + 1], f = Math.min(1, (m - a[1]) / (b[1] - a[1]));
  return { i, x: a[2] + (b[2] - a[2]) * f, y: a[3] + (b[3] - a[3]) * f, last: a[0], next: b[0] };
}
function routeMap(m) {
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), p = position(m ?? 0);
  svg.setAttribute("viewBox", "10 0 940 600"); svg.setAttribute("class", "route"); svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", m == null ? `Route from ${start0} to ${goal}` : `Route from ${start0} to ${goal}, ${place(m)}`);
  const add = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); svg.append(e); };
  for (const c in STATES) if (c !== "AK" && c !== "HI") add("path", { d: STATES[c][1], class: "land" });
  const line = pts => pts.map(q => q.join(" ")).join(" ");
  add("polyline", { points: line(route.map(c => [c[2], c[3]])), class: "todo" });
  if (m) add("polyline", { points: line([...route.slice(0, p.i + 1).map(c => [c[2], c[3]]), [p.x, p.y]]), class: "did" });
  const [s, e] = [route[0], route.at(-1)];
  add("circle", { cx: s[2], cy: s[3], r: 15, class: "from" });
  add("path", { d: `M${e[2]} ${e[3]}v-62h48l-12 16 12 16h-48`, class: "flag" });
  add("circle", { cx: e[2], cy: e[3], r: 9, class: "from" });
  if (m != null) add("path", { d: `M${p.x} ${p.y}l-22 -34a27 27 0 1 1 44 0z`, class: "pin" });
  return svg;
}
/* One result tile: the question's state or states, each scaled to fill its cell. */
function shapes(codes, ok) {
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
  const cols = Math.ceil(Math.sqrt(codes.length)), rows = Math.ceil(codes.length / cols), cell = 100 / cols;
  svg.setAttribute("viewBox", "0 0 100 100"); svg.setAttribute("class", ok ? "yes" : "no");
  codes.forEach((c, i) => {
    const n = STATES[c][1].match(/-?[\d.]+/g).map(Number), xs = n.filter((_, k) => k % 2 === 0), ys = n.filter((_, k) => k % 2);
    const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y, z = (cell - 6) / Math.max(w, h);
    const inRow = Math.min(cols, codes.length - Math.floor(i / cols) * cols);
    const cx = (100 - inRow * cell) / 2 + (i % cols + .5) * cell, cy = (100 - rows * cell) / 2 + (Math.floor(i / cols) + .5) * cell;
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", STATES[c][1]); p.setAttribute("transform", `translate(${cx - (x + w / 2) * z} ${cy - (y + h / 2) * z}) scale(${z})`);
    svg.append(p);
  });
  return svg;
}
const ends = () => el("div", { className: "ends" },
  el("div", {}, el("small", { textContent: "Start" }), start0), el("div", {}, el("small", { textContent: "Goal" }), goal));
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
      el("p", { className: "lead", textContent: "Ten questions. Four claims each. Only one is true. How far can you get?" }),
      ends(), routeMap(),
      el("button", { className: "go", textContent: bonus ? "Start bonus drive" : "Start today's drive", onclick: start }),
      el("p", { className: "meta", textContent: bonus ? "Bonus drive: just for fun, your daily score is safe" : `Drive #${today + 1}` + (s ? `, ${s}-day streak` : "") })),
    el("details", {},
      el("summary", { textContent: "How to play" }),
      el("p", { textContent: "Each question names one or more states. Pick the claim that is true of them and of no other state." }),
      el("p", { textContent: "Watch out: a decoy may be perfectly true, but also true somewhere else." }),
      el("p", { textContent: `You have ${SECONDS} seconds per question. A right answer is worth 200 miles, plus up to 100 for speed. A perfect 3,000 gets you to the day's goal; every route is scaled to that distance.` }),
      el("p", { textContent: "Questions 1-5 are a cruise, 6-8 get steeper, and 9-10 are tough history. A new set arrives at midnight, your time. Want more? Finish the daily drive and press New facts." })));
}
function start() {
  game = { answers: [] };
  if (!bonus) save.games[today] = game;
  store(); beep([[392, 0], [523, .1]]); ask();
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
  const p = position(m), left = fmt(3000 - m) + (m === 2999 ? " mile" : " miles");
  if (m >= 3000) return `You made it to ${city(goal)}!`;
  if (!m) return `You never left ${city(start0)}.`;
  return p.i ? `You got past ${p.last}, ${left} short of ${city(goal)}.` : `You left ${city(start0)} but didn't reach ${p.next}.`;
}
function shareText() {
  const row = game.answers.map(a => a.miles ? "🟩" : "🟥");
  return `State-ment of Fact ${bonus ? "bonus drive" : "#" + (today + 1)}\n🚗 ${city(start0)} to ${city(goal)}: ${fmt(total(game))} of 3,000 miles\n${row.slice(0, 5).join("")} ${row.slice(5, 8).join("")} ${row.slice(8).join("")}\n${location.origin + location.pathname}`;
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
  const stat = (n, l) => el("div", {}, el("b", { textContent: n }), l);
  const next = el("p", { className: "meta" });
  app.className = "";
  app.replaceChildren(
    el("section", { className: "sign end" },
      el("div", { textContent: bonus ? "Bonus drive complete" : `Drive #${today + 1} complete` }),
      el("div", { className: "miles" }, fmt(m), el("small", { textContent: " miles" })),
      el("h2", { textContent: place(m), tabIndex: -1 }),
      routeMap(m), ends(),
      el("div", { className: "marks", role: "img", ariaLabel: `${right} of 10 correct` }, ...set.map((q, k) => shapes(q.states, game.answers[k].miles))),
      el("button", { className: "go", textContent: "Share your drive", onclick: share }),
      el("button", { className: "go alt", textContent: "New facts", onclick: newFacts }),
      bonus ? el("button", { className: "go alt", textContent: "Back to today's result", onclick: () => location.reload() }) : "",
      bonus ? el("p", { className: "meta", textContent: `${right} of 10 correct` })
        : el("div", { className: "stats" }, stat(`${right}/10`, "correct"), stat(streak(), "day streak"), stat(fmt(Math.max(...games.map(total))), "best miles")),
      next),
    el("details", { className: "review" }, el("summary", { textContent: bonus ? "Review these facts" : "Review today's facts" }),
      el("ol", {}, ...set.map((q, i) => el("li", {}, el("b", { textContent: `${game.answers[i].miles ? "✓" : "✗"} ${names(q.states)}: ` }), q.answer + ".", el("br"), q.fact)))));
  scrollTo(0, 0); $("h2").focus({ preventScroll: true });
  clearInterval(timer);
  if (bonus) return;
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
  if (!document.hidden && !bonus && !(game && game.started) && dayNumber() > today) location.reload();
});

soundLabel();
if (!game) home();
else if (done(game)) { Scenery.go(total(game) / 3000, true); finish(); }
else { Scenery.go(total(game) / 3000, true); ask(); }
