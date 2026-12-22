/* ------------------------------------------------------------
   One line.

   "Turning one clear idea into an identity a company can grow into."
   This is that sentence, to play with. Draw a line on the empty desk
   and it is cleaned up, sketched seventy-two ways, and one is chosen.
   A short film shows it at work, cut to a tune read from the line,
   and it ends as a sheet of pieces you can keep changing.

   Loaded only when somebody asks for it. index.html hands over a few
   things from the desk (sound, colours, storage) and nothing else.
------------------------------------------------------------ */
import { HANDS, apply, character, clamp, judge, lerp, mark, mirrored, pack, readLine, sketches, svgOf, pathOf, unpack } from './shape.js';
import { createPaint } from './paint.js';
import { BEATS, along, penSound, playScore, readScore } from './score.js';

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
const PAPER = '#F5F2EA';
// Ground, figure, a third, and the dark. heat is where each sits from cool to hot.
const COLOURS = [
  { name: 'Vermilion', heat: 1, c: ['#FF4A1C', '#FFD3E4', '#F6B3CF', '#43060F'] },
  { name: 'Mustard', heat: 0.85, c: ['#F6B61E', '#6B0D22', '#F4A7BE', '#2B0610'] },
  { name: 'Bone', heat: 0.7, c: ['#EFE6D3', '#E8431A', '#2F6B4F', '#1C130D'] },
  { name: 'Violet', heat: 0.6, c: ['#4B28DB', '#FF9455', '#E9CFFF', '#150A3E'] },
  { name: 'Rose', heat: 0.45, c: ['#F3A3B8', '#0F4A43', '#F7E3A1', '#07211E'] },
  { name: 'Black', heat: 0.35, c: ['#141414', '#F2EFE7', '#D3CEC2', '#060606'] },
  { name: 'Sky', heat: 0.25, c: ['#A3CDF5', '#C22F12', '#FBE0CC', '#122036'] },
  { name: 'Forest', heat: 0.12, c: ['#0B5D3B', '#CDB9FF', '#F3C9B0', '#07251A'] },
  { name: 'Cobalt', heat: 0, c: ['#1D3FE0', '#F5E9D6', '#F2B8C6', '#081447'] },
].map((p) => { const [A, F, C, D] = p.c.map(rgb); return { ...p, A, F, C, D, P: rgb(PAPER), L: lum(A) > lum(F) ? A : F }; });
const FACES = [
  { name: 'Archivo Condensed', font: '800 ultra-condensed', family: 'Archivo' },
  { name: 'Archivo Expanded', font: '800 expanded', family: 'Archivo' },
  { name: 'Gloock', font: '400', family: 'Gloock' },
  { name: 'Caprasimo', font: '400', family: 'Caprasimo' },
  { name: 'Familjen Grotesk', font: '600', family: 'Familjen Grotesk' },
  { name: 'Geist Mono', font: '500', family: 'Geist Mono' },
];
const FACE_CSS = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,800&family=Caprasimo&family=Familjen+Grotesk:wght@600&family=Geist+Mono:wght@500&family=Gloock&display=swap';
const COUNT_WORDS = ['', 'once', 'twice', 'three times', 'four times', 'five times', 'six times', 'seven times', 'eight times'];
const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

const out4 = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 4);
const inOut = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 8 * t ** 4 : 1 - Math.pow(-2 * t + 2, 4) / 2; };
const spring = (t) => (t <= 0 ? 0 : 1 - Math.exp(-6.5 * t) * Math.cos(9 * t));      // lands with a little give

const CSS = `
.ol { position: fixed; inset: 0; z-index: 49; background: var(--desk-color); color: var(--desk-ink); overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; cursor: default; animation: ol-in .45s ease both; }
.ol.is-out { opacity: 0; transition: opacity .3s ease; pointer-events: none; }
@keyframes ol-in { from { opacity: 0; } }
.ol canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.ol-gl { opacity: 0; }
.ol[data-at="sketch"] .ol-gl, .ol[data-at="film"] .ol-gl, .ol[data-at="sheet"] .ol-gl { opacity: 1; }
.ol.is-taping .ol-gl { object-fit: contain; background: #000; }
.ol-pen { pointer-events: none; }
.ol[data-at="draw"] { cursor: crosshair; }
.ol-say { position: absolute; left: 24px; right: 24px; top: 50%; text-align: center; transform: translateY(-50%); pointer-events: none; transition: opacity .3s ease; }
.ol-say p { margin: 0; font-size: 16px; line-height: 1.6; }
.ol-say p + p { color: var(--desk-dim); }
.ol.is-gift .ol-say p:first-child { font-size: clamp(36px, 5vw, 60px); line-height: 1.2; }
.ol.is-drawing .ol-say, .ol.is-drawing .ol-keys { opacity: 0; }
.ol-keys { position: absolute; left: 0; right: 0; bottom: calc(26px + env(safe-area-inset-bottom, 0px)); display: flex; justify-content: center; gap: 16px; font-size: 12px; color: var(--desk-dim); transition: opacity .3s ease; }
.ol-keys button { padding: 6px 2px; color: inherit; font: inherit; transition: color .3s ease; }
.ol-keys button:hover { color: var(--desk-ink); }
.ol-keys kbd { margin-right: 4px; font: inherit; opacity: .75; }
.ol[data-at="film"] .ol-keys { justify-content: flex-end; right: 20px; mix-blend-mode: difference; color: #fff; }
.ol[data-at="film"] .ol-keys button { color: #fff; opacity: .7; }
.ol-note { position: absolute; left: 0; top: 0; color: var(--desk-dim); font-size: 12px; white-space: nowrap; pointer-events: none; opacity: 0; transition: opacity .3s ease; }
.ol-note.is-on { opacity: 1; }
.ol-frame { position: absolute; left: 0; top: 0; border: 1px solid var(--desk-ink); border-radius: 7px; pointer-events: none; opacity: 0; transition: opacity .2s ease; }
.ol-frame.is-on { opacity: 1; }
.ol-frame span { position: absolute; left: -1px; bottom: calc(100% + 6px); padding: 4px 8px; border-radius: 6px; background: var(--desk-ink); color: var(--desk-color); font: 400 11px/14px var(--mono); white-space: nowrap; }
.ol-frame.is-top span { bottom: auto; top: calc(100% + 6px); }
.ol-frame.is-right span { left: auto; right: -1px; }
.ol-name { position: absolute; left: 0; right: 0; bottom: calc(20px + env(safe-area-inset-bottom, 0px)); display: grid; justify-items: center; gap: 2px; opacity: 0; transition: opacity .6s ease; }
.ol-name.is-on { opacity: 1; }
.ol-name input { width: min(92vw, 900px); height: 1.25em; padding: 0; border: 0; background: none; color: var(--desk-ink); text-align: center; font-size: clamp(36px, 5vw, 60px); line-height: 1.2; caret-color: var(--accent); }
.ol-name input::placeholder { color: var(--desk-dim); opacity: .6; }
.ol-name .ol-go { padding: 6px 10px; color: var(--desk-dim); font-size: 13px; transition: color .3s ease; }
.ol-name .ol-go:hover { color: var(--desk-ink); }
.ol-name kbd { margin-right: 4px; font: inherit; }
.ol-bar { position: absolute; left: 0; right: 0; bottom: 0; display: flex; align-items: center; justify-content: space-between; gap: 8px 14px; min-height: 48px; padding: 6px 12px calc(6px + env(safe-area-inset-bottom, 0px)); background: var(--desk-color); border-top: 1px solid var(--edge); font-size: 12px; }
.ol-bar > .ol-row { display: flex; align-items: center; gap: 4px; min-width: 0; }
.ol-bar .ol-hint { margin: 0 0 0 8px; color: var(--desk-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ol-bar .chip { user-select: none; -webkit-user-select: none; }
.ol-bar .chip.is-on svg { transform: rotate(45deg); }
.ol-bar label.chip { padding: 0; cursor: text; }
.ol-bar label.chip input { width: 6ch; height: 24px; padding: 0 9px; border: 0; background: none; color: inherit; font: inherit; outline: none; }
.ol-dots { display: flex; align-items: center; margin-right: 6px; }
.ol-dots button { display: grid; place-items: center; width: 22px; height: 28px; }
.ol-dots i { width: 14px; height: 14px; border-radius: 50%; background: linear-gradient(90deg, var(--a) 50%, var(--b) 50%); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--desk-ink) 14%, transparent); transition: transform .3s var(--ease); }
.ol-dots button:hover i { transform: scale(1.18) rotate(20deg); }
.ol-dots button[aria-checked="true"] i { transform: rotate(45deg) scale(1.1); outline: 1px solid var(--desk-ink); outline-offset: 2px; }
.ol-pop { position: absolute; bottom: calc(100% + 10px); padding: 5px; border-radius: var(--r-pop, 12px); background: var(--pop); color: var(--ink); border: 1px solid var(--edge); font-size: 13px; animation: ol-pop .28s var(--ease) both; }
@keyframes ol-pop { from { opacity: 0; transform: translateY(6px); } }
.ol-pop.is-save { right: 12px; min-width: 200px; }
.ol-pop.is-save .mi { padding-left: 10px; }
.ol-pop.is-save .mi span { opacity: .55; font-size: 12px; }
.ol-pop.is-info { left: 12px; max-height: calc(100vh - 130px); overflow-y: auto; touch-action: pan-y; width: min(340px, calc(100vw - 24px)); padding: 14px 16px 15px; line-height: 1.5; user-select: text; -webkit-user-select: text; }
.ol-pop.is-info p { margin: 0 0 8px; }
.ol-pop.is-info p:last-child { margin: 0; color: var(--graphite); }
.ol-pop.is-info b { font-weight: 600; }
.ol-tip { position: absolute; left: 0; top: 0; padding: 4px 8px; border-radius: 6px; background: #111; color: #fff; font: 400 11px/14px var(--mono); white-space: nowrap; pointer-events: none; opacity: 0; transition: opacity .15s ease; }
.ol-tip.is-on { opacity: 1; }
.ol [hidden] { display: none !important; }
.menubar { transition: transform .5s var(--ease); }
.is-filming .menubar { transform: translateY(-110%); }
@media (max-width: 860px) {
  /* Two rows: what it is, then what to do with it. */
  .ol-bar { flex-wrap: wrap; padding-top: 8px; gap: 6px 4px; }
  .ol-bar > .ol-row { display: contents; }
  .ol-bar .ol-hint, .ol-far { display: none; }
  .ol-bar label.chip { flex: 0 1 auto; min-width: 0; overflow: hidden; }
  .ol-bar [data-do="done"] { order: 1; margin-left: auto; }
  .ol-bar::after { content: ""; order: 2; width: 100%; }
  .ol-bar .ol-dots { order: 3; margin: 0 auto 0 -4px; }
  .ol-bar .ol-dots button { width: 21px; }
  .ol-bar [data-do="film"], .ol-bar [data-do="save"], .ol-bar [data-do="again"] { order: 4; }
}
@media (hover: none) { .ol-bar label.chip input { font-size: 16px; } .ol-keys kbd, .ol-name kbd { display: none; } .ol-keys button { padding: 10px 8px; font-size: 14px; } }
@media (prefers-reduced-motion: reduce) { .ol, .ol-pop { animation: none; } .menubar { transition: none; } }
`;

const HTML = `
<canvas class="ol-gl" role="img" aria-label="Your line"></canvas>
<canvas class="ol-pen" aria-hidden="true"></canvas>
<div class="ol-say" aria-live="polite"></div>
<p class="ol-note" aria-hidden="true"></p>
<div class="ol-frame" aria-hidden="true"><span></span></div>
<div class="ol-keys"></div>
<form class="ol-name" hidden><input type="text" maxlength="18" autocomplete="off" spellcheck="false" aria-label="Name it"><button class="ol-go" type="submit"><kbd>(↵)</kbd>See it at work</button></form>
<div class="ol-tip" aria-hidden="true"></div>
<footer class="ol-bar" hidden>
  <div class="ol-row">
    <label class="chip"><input type="text" maxlength="18" autocomplete="off" spellcheck="false" aria-label="Name"></label>
    <button class="chip" type="button" data-do="info" aria-expanded="false">Info<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1v8M1 5h8"/></svg></button>
    <button class="chip" type="button" data-do="sketches">Sketches</button>
    <p class="ol-hint"></p>
  </div>
  <div class="ol-row">
    <div class="ol-dots" role="radiogroup" aria-label="Colour"></div>
    <button class="chip" type="button" data-do="film">Film</button>
    <button class="chip" type="button" data-do="save" aria-expanded="false">Save</button>
    <button class="chip" type="button" data-do="again"><span>New<span class="ol-far"> line</span></span></button>
    <button class="chip is-on" type="button" data-do="done">Done</button>
  </div>
</footer>`;

/* The sheet: a grid of cells, each piece a whole number of them.
   [piece, x, y, w, h], once for a wide screen and once for a tall one. */
const WIDE = { cols: 12, rows: 6, at: [['mark', 0, 0, 4, 4], ['name', 0, 4, 4, 2], ['contour', 4, 0, 3, 2], ['card', 4, 2, 3, 2], ['tile', 4, 4, 3, 2], ['cloth', 7, 0, 2, 2], ['thread', 7, 2, 2, 2], ['vinyl', 7, 4, 2, 2], ['print', 9, 0, 3, 4], ['flip', 9, 4, 3, 2]] };
const TALL = { cols: 6, rows: 12, at: [['mark', 0, 0, 4, 4], ['cloth', 4, 0, 2, 2], ['thread', 4, 2, 2, 2], ['name', 0, 4, 6, 2], ['print', 0, 6, 3, 4], ['vinyl', 3, 6, 3, 2], ['card', 3, 8, 3, 2], ['contour', 0, 10, 2, 2], ['tile', 2, 10, 2, 2], ['flip', 4, 10, 2, 2]] };
const TITLES = { mark: 'Mark', name: 'Name', contour: 'Contours', card: 'Cards', tile: 'Pattern', cloth: 'Flag', thread: 'Thread', vinyl: 'Vinyl', print: 'Poster', flip: 'Flip-dots' };

export function createLine(desk) {
  const { store, reduced } = desk;
  const now = () => performance.now();
  let el = null, P = null, glc, pen, g, say, keys, note, frame, form, field, bar, chip, tip, dots, hint;
  let at = 'off', W = 0, H = 0, dpr = 1, q = 1, raf = 0;
  let line = null, look = null, mk = null, list = null, by = {}, word = null, fine = null, faceReady = null, loaded = false;
  let film = null, clock0 = 0, pointer = [0, 0], light = [0, 0], focus = null, tiles = [], open = null, tape = null, timers = [], lastFrame = 0;
  const pace = { avg: 16, n: 0, was: 0, q: 1, off: false };
  const later = (f, ms) => { const id = setTimeout(f, ms); timers.push(id); return id; };
  const $ = (s) => el.querySelector(s);
  const col = () => COLOURS[look.pal];
  const name = () => (look.name || character(line).word).trim() || character(line).word;

  /* ---------- the stage ---------- */
  function build() {
    if (!document.getElementById('ol-css')) {
      const st = document.createElement('style');
      st.id = 'ol-css'; st.textContent = CSS;
      const ln = document.createElement('link');
      ln.rel = 'stylesheet'; ln.href = FACE_CSS;
      faceReady = new Promise((r) => { ln.onload = r; ln.onerror = r; setTimeout(r, 2500); });
      document.head.append(st, ln);
    }
    el = document.createElement('section');
    el.className = 'ol';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'One line');
    el.tabIndex = -1;
    el.innerHTML = HTML;
    document.body.append(el);
    glc = $('.ol-gl'); pen = $('.ol-pen'); g = pen.getContext('2d'); say = $('.ol-say'); keys = $('.ol-keys'); note = $('.ol-note');
    frame = $('.ol-frame'); form = $('.ol-name'); field = $('.ol-name input'); bar = $('.ol-bar'); chip = $('.ol-bar input'); tip = $('.ol-tip'); dots = $('.ol-dots'); hint = $('.ol-hint');
    P = createPaint(glc);
    if (!P) { el.remove(); el = null; return false; }
    glc.addEventListener('webglcontextlost', (e) => { e.preventDefault(); close(true); });
    size();
    addEventListener('resize', size);
    addEventListener('keydown', onKey, true);
    wire();
    return true;
  }
  function size() {
    if (!el || tape) return;
    W = el.clientWidth; H = el.clientHeight;
    dpr = Math.min(2, devicePixelRatio || 1);
    pen.width = Math.round(W * dpr); pen.height = Math.round(H * dpr);
    glc.width = Math.round(W * dpr * q); glc.height = Math.round(H * dpr * q);
    if (at === 'sketch') laySketches();
    if (at === 'sheet') { layTiles(); draw(); }
  }
  // Canvas pixels to one of the page's, for lines that must stay thin.
  let fixed = 0;
  const res = () => fixed || (tape ? 1 : dpr * q);
  const px = (r) => { const k = glc.width / W; return [r[0] * k, r[1] * k, r[2] * k, r[3] * k]; };
  const to = (s) => { at = s; el.dataset.at = s; };
  const wait = () => { timers.forEach(clearTimeout); timers = []; };
  const talk = (a, b = '') => { say.innerHTML = a ? '<p>' + a + '</p>' + (b ? '<p>' + b + '</p>' : '') : ''; };
  function hints(items) {
    keys.replaceChildren(...items.map(([k, t, f]) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = (k ? '<kbd>(' + k + ')</kbd>' : '') + t; b.addEventListener('click', f); return b; }));
  }
  const run = () => { if (!raf) raf = requestAnimationFrame(tick); };
  function tick() {
    raf = 0;
    if (!el) return;
    const t = now(), dt = t - lastFrame;
    lastFrame = t;
    if (!tape && !pace.off && (at === 'film' || at === 'sheet') && dt < 400) ease(dt);
    light[0] += (pointer[0] - light[0]) * 0.09; light[1] += (pointer[1] - light[1]) * 0.09;
    if (at === 'clean') cleaning(t);
    else if (at === 'sketch') sketching(t);
    else if (at === 'film') filming();
    else if (at === 'sheet') draw();
    if (at === 'clean' || at === 'sketch' || at === 'film' || (at === 'sheet' && !reduced.matches)) run();
  }

  // If the machine is struggling, draw fewer pixels rather than fewer frames. If that doesn't
  // help (a phone saving its battery at thirty a second), give the pixels back and leave it be.
  function ease(dt) {
    pace.avg = pace.avg * 0.94 + dt * 0.06;
    if (++pace.n < 45) return;
    const set = (v) => { q = v; glc.width = Math.round(W * dpr * q); glc.height = Math.round(H * dpr * q); pace.n = 0; };
    if (pace.was && pace.avg > pace.was * 0.9) { pace.off = true; set(pace.q); return; }
    pace.was = 0;
    if (pace.avg > 25 && q > 0.45) { pace.was = pace.avg; pace.q = q; set(q * 0.8); }
  }

  /* ---------- one: draw ---------- */
  let raw = null, sound = null, handAt = 0;
  function toDraw(first = true) {
    wait(); stopFilm(); shut();
    line = null; list = null; focus = null;
    to('draw');
    bar.hidden = true; form.hidden = true; frame.classList.remove('is-on'); note.classList.remove('is-on');
    el.classList.remove('is-drawing');
    g.clearRect(0, 0, pen.width, pen.height);
    if (first) talk('Draw one line.<span class="caret" aria-hidden="true"></span>', 'Any line. It’s finished when you let go.');
    hints([['Space', 'Draw one for me', lend], ['Esc', 'Back to the desk', () => close()]]);
    el.focus({ preventScroll: true });
  }
  const ink = () => { const c = desk.colors(); return { desk: c.desk.map((v) => v / 255), ink: c.ink.map((v) => v / 255), css: 'rgb(' + c.ink.join(',') + ')', dim: 'rgb(' + c.ink.join(',') + ',.42)', paper: 'rgb(' + c.desk.join(',') + ')' }; };
  const PEN = () => clamp(Math.min(W, H) * 0.0085, 5, 9);
  function stroke(pts, w = PEN(), a = 1) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalAlpha = a; g.strokeStyle = ink().css; g.lineWidth = w; g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    pts.forEach((p, i) => { if (!i) g.moveTo(p[0], p[1]); else if (i < pts.length - 1) g.quadraticCurveTo(p[0], p[1], (p[0] + pts[i + 1][0]) / 2, (p[1] + pts[i + 1][1]) / 2); else g.lineTo(p[0], p[1]); });
    g.stroke();
    g.globalAlpha = 1;
  }
  const wipe = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, pen.width, pen.height); };
  const spot = (e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function penDown(e) {
    const s = desk.audio();
    raw = [[...spot(e), e.timeStamp]];
    el.setPointerCapture(e.pointerId);
    el.classList.add('is-drawing');
    if (s) sound = penSound(s.ctx, s.out);
  }
  function penMove(e) {
    const more = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    (more.length ? more : [e]).forEach((c) => { const p = spot(c), l = raw[raw.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 1) raw.push([...p, c.timeStamp]); });
    wipe(); stroke(raw);
    if (sound && raw.length > 3) { const a = raw[raw.length - 3], b = raw[raw.length - 1]; sound.move(1 - b[1] / H, Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.max(1, b[2] - a[2]) / 2); }
  }
  function penUp() {
    const r = raw;
    raw = null;
    if (sound) { sound.end(); sound = null; }
    if (!r) return;
    const xs = r.map((p) => p[0]), ys = r.map((p) => p[1]);
    const l = Math.max(...xs) - Math.min(...xs) + Math.max(...ys) - Math.min(...ys) > 46 ? readLine(r) : null;
    if (!l) { wipe(); el.classList.remove('is-drawing'); talk('A little longer.', 'Press, draw, and let go when it’s done.'); return; }
    begin(l, r);
  }
  // The desk takes the pen: the same thing, from a stored gesture.
  function lend() {
    if (at !== 'draw' || raw) return;
    const h = HANDS[handAt++ % HANDS.length], xs = h.map((p) => p[0]), ys = h.map((p) => p[1]);
    const w = Math.max(...xs) - Math.min(...xs), t = Math.max(...ys) - Math.min(...ys), k = Math.min(W * 0.62, H * 0.44, 460) / Math.max(w, t);
    const all = h.map((p) => [W / 2 + (p[0] - Math.min(...xs) - w / 2) * k, H / 2 + (p[1] - Math.min(...ys) - t / 2) * k, p[2]]);
    el.classList.add('is-drawing');
    if (reduced.matches) { begin(readLine(all), all); return; }
    const s = desk.audio(), snd = s ? penSound(s.ctx, s.out) : null, t0 = now();
    raw = [];
    (function step() {
      if (at !== 'draw' || !el) { if (snd) snd.end(); raw = null; return; }
      const el_ = now() - t0, part = all.filter((p) => p[2] <= el_);
      if (part.length > 2) { wipe(); stroke(part); if (snd) snd.move(1 - part[part.length - 1][1] / H, 0.8); }
      if (part.length < all.length) { requestAnimationFrame(step); return; }
      if (snd) snd.end();
      raw = null;
      begin(readLine(all), all);
    })();
  }

  /* ---------- two: clean it up ---------- */
  let cl = null;
  function begin(l, r) {
    line = l;
    // Through the same packing a link uses, so what you made is exactly what you can share.
    const c = character(l);
    look = { n: 5, q: [0, 0], mir: false, w: 0.08, pal: 0, face: 0, pick: 0, name: '' };
    const back = unpack(pack(l, look)).line;
    back.box = l.box; line = back; line.character = null;
    choose(character(line));
    by = { pick: 'desk', pal: 'desk', face: 'desk' };
    loaded = false;
    const b = line.box, on = (p) => [b.x + p[0] * b.size, b.y - p[1] * b.size];
    const step = (r.length - 1) / 119, rough = Array.from({ length: 120 }, (_, i) => { const f = i * step, k = Math.min(r.length - 2, Math.floor(f)); return [lerp(r[k][0], r[k + 1][0], f - k), lerp(r[k][1], r[k + 1][1], f - k)]; });
    // The hand's points and the clean line's, matched by distance along each.
    let L = 0; const acc = rough.map((p, i) => (L += i ? Math.hypot(p[0] - rough[i - 1][0], p[1] - rough[i - 1][1]) : 0));
    const clean = rough.map((_, i) => on(line.pts[Math.round((acc[i] / L) * (line.pts.length - 1))]));
    const cs = line.curves.map((k) => k.map(on));
    cl = { t0: now(), rough, clean, cs, said: 0 };
    talk('');
    to('clean');
    hints([]);
    const n = cs.length, secs = (c.ms / 1000).toFixed(1);
    note.textContent = NUMBER[Math.min(9, n)] + (n > 1 ? ' curves, ' : ' curve, ') + secs + ' seconds';
    const by_ = Math.max(...clean.map((p) => p[1]));
    note.style.transform = 'translate(' + Math.round(b.x) + 'px,' + Math.round(Math.min(H - 60, by_ + 34)) + 'px) translateX(-50%)';
    if (reduced.matches) { toSketch(); return; }
    later(() => note.classList.add('is-on'), 500);
    run();
  }
  function cleaning(t) {
    const s = (t - cl.t0) / 1000, k = inOut(s / 0.5), c = ink(), leave = clamp((s - 1.75) / 0.3, 0, 1);
    wipe();
    stroke(cl.rough.map((p, i) => [lerp(p[0], cl.clean[i][0], k), lerp(p[1], cl.clean[i][1], k)]), PEN(), 1 - leave);
    // Its anchors and their handles, the way a drawing program shows them (and the way Bez is built).
    const pts = [];
    cl.cs.forEach((b, i) => { if (!i) pts.push([b[0], null, b[1]]); pts.push([b[3], b[2], cl.cs[i + 1] ? cl.cs[i + 1][1] : null]); });
    pts.forEach(([a, h1, h2], i) => {
      const o = spring(s - 0.45 - i * 0.07) * (1 - leave);
      if (o <= 0) return;
      if (cl.said <= i) { cl.said = i + 1; desk.play('tick'); }
      g.lineWidth = 1; g.strokeStyle = c.css; g.fillStyle = c.paper;
      [h1, h2].forEach((h) => {
        if (!h) return;
        const x = lerp(a[0], h[0], o), y = lerp(a[1], h[1], o);
        g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(x, y); g.stroke();
        g.beginPath(); g.arc(x, y, 3.5 * Math.min(1, o), 0, 7); g.fill(); g.stroke();
      });
      const r = 4 * Math.min(1.2, o);
      g.beginPath(); g.rect(a[0] - r, a[1] - r, r * 2, r * 2); g.fill(); g.stroke();
    });
    if (s > 1.45 && !list) prepare();       // the slow part, while the drawing holds still
    if (s > 2.05) { wipe(); toSketch(); }
  }

  // The choices a line makes for itself.
  function choose(c) {
    const hot = clamp((c.speed - 1.1) / 3.4, 0, 1);
    look.pal = COLOURS.map((p, i) => [Math.abs(p.heat - hot) + ((c.seed >> i) & 3) * 0.045, i]).sort((a, b) => a[0] - b[0])[0][1];
    look.face = c.corners >= 2 ? (c.wide > 1.5 ? 1 : 0) : c.straight > 0.93 ? 5 : c.wide < 0.7 ? 0 : c.closed || c.crossings > 1 ? 3 : c.wide > 1.7 ? 1 : c.turns > 0.85 || c.bends ? 2 : 4;
  }

  /* ---------- three: seventy-two sketches ---------- */
  let grid = null, sk = null, hot = -1;
  const cells = () => {
    const top = desk.barHeight(), foot = clamp(H * 0.17, 118, 150), wide = W > H - top - foot;
    const cols = wide ? 12 : 6, rows = wide ? 6 : 12, m = W > 720 ? 28 : 8, cw = (W - m * 2) / cols, ch = (H - top - foot - 14) / rows;
    return { cols, rows, cw, ch, x: m, y: top + 14, r: Math.min(cw, ch) * 0.385, wide };
  };
  // Rows are counts on a wide screen; on a tall one the page is turned on its side.
  const place = (i) => { const c = i % 12, r = Math.floor(i / 12); return grid.wide ? [c, r] : [r, c]; };
  const centre = (i) => { const [c, r] = place(i); return [grid.x + (c + 0.5) * grid.cw, grid.y + (r + 0.5) * grid.ch]; };
  function prepare(stay) {
    list = sketches(line);
    // Judged at a small, fixed size, so the choice is the same on every screen. Anything too solid is thinned and looked at again.
    const S = 48, w = 12 * S, h = 6 * S;
    let j;
    for (let pass = 0; pass < 3; pass++) {
      P.layPage(list.map((s, i) => P.dotsOf(line, mark(line, s), 0.6, () => 0, [S * 0.36, ((i % 12) + 0.5) * S, h - (Math.floor(i / 12) + 0.5) * S])));
      j = judge(P.readPage(w, h, w, h), 12, 6, S, line);
      let again = false;
      list.forEach((s, i) => { s.j = j.cells[(5 - Math.floor(i / 12)) * 12 + (i % 12)]; if (pass < 2 && (s.j.fill > 0.62 || s.j.specks > 3)) { s.w *= clamp(0.52 / s.j.fill, 0.6, 0.9); again = true; } });
      if (!again) break;
    }
    const open_ = !character(line).closed && !character(line).crossings;
    list.forEach((s) => { s.v = s.j.score - Math.abs(s.n - j.want) * 0.05 - (open_ && s.k > 1 ? 0.07 : 0) - (open_ && s.n === 4 ? 0.4 : 0); });
    const best = list.map((s, i) => [s.v, i]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
    list.best = best;
    if (!stay) take(best[0]);
  }
  function take(i) {
    const s = list[i];
    Object.assign(look, { n: s.n, q: s.q.slice(), mir: s.mir, w: s.w, pick: i });
  }
  function laySketches() {
    grid = cells();
    const mid = [W / 2, grid.y + (grid.rows * grid.ch) / 2], span = Math.hypot(W, H) / 2;
    P.layPage(list.map((s, i) => { const [x, y] = centre(i), d = (Math.hypot(x - mid[0], y - mid[1]) / span) * 0.75; return P.dotsOf(line, mark(line, s), 0.6, (u, c) => d + u * 0.35 + c * 0.03, [grid.r, x, H - y]); }));
  }
  function toSketch(back) {
    wait();
    if (!list) prepare(back);
    note.classList.remove('is-on');
    shut();
    to('sketch');
    bar.hidden = true; tip.classList.remove('is-on');
    laySketches();
    sk = { t0: back ? now() - 9000 : now(), done: back, last: -1 };
    if (reduced.matches) sk.t0 = now() - 9000;
    hot = -1;
    hints([]); talk('');
    form.hidden = false;
    field.value = look.name;
    field.placeholder = character(line).word;
    dress(field);
    const ask = () => { form.classList.add('is-on'); if (desk.fine.matches) field.focus({ preventScroll: true }); };
    if (back || reduced.matches) { point(look.pick); ask(); }
    else {
      // It looks a few over before settling.
      const hops = [list.best[4], list.best[2], list.best[5], list.best[1], list.best[3], list.best[0]];
      let ms = 1500;
      hops.forEach((i, k) => { later(() => { if (at !== 'sketch' || sk.mine) return; point(i); desk.play(k === hops.length - 1 ? 'score' : 'tick'); }, ms); ms += 170 + k * 60; });
      later(() => { if (at === 'sketch') ask(); }, ms - 200);
    }
    run();
  }
  function sketching(t) {
    const c = ink(), s = (t - sk.t0) / 1000;
    P.growPage(W, H, s * 0.95);
    P.clear(c.desk);
    P.draw('sketch', [0, 0, glc.width, glc.height], { page: true, a: c.desk, f: c.ink, k: [1, 0, 0, 0] });
  }
  function point(i) {
    sk.at = i;
    if (i > 71) { frame.classList.remove('is-on'); return; }      // moved by hand: it isn't one of these any more
    const [x, y] = centre(i), w = grid.cw - 6, h = grid.ch - 6, sz = Math.min(w, h) + 4, [c, r] = place(i);
    frame.style.width = frame.style.height = sz + 'px';
    frame.style.transform = 'translate(' + Math.round(x - sz / 2) + 'px,' + Math.round(y - sz / 2) + 'px)';
    frame.firstElementChild.textContent = (i + 1) + ' of 72';
    frame.classList.toggle('is-top', r === 0);
    frame.classList.toggle('is-right', c === grid.cols - 1);
    frame.classList.add('is-on');
  }
  const under = (e) => {
    const [x, y] = spot(e), c = Math.floor((x - grid.x) / grid.cw), r = Math.floor((y - grid.y) / grid.ch);
    if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows) return -1;
    return grid.wide ? r * 12 + c : c * 12 + r;
  };

  /* ---------- lettering ---------- */
  function dress(input) { const f = FACES[look.face]; input.style.fontFamily = '"' + f.family + '", var(--sans)'; const m = f.font.split(' '); input.style.fontWeight = m[0]; input.style.fontStretch = m[1] || 'normal'; }
  function setType(text, font, tight) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), px_ = 260;
    const set = () => { x.font = font(px_); if ('fontKerning' in x) x.fontKerning = 'normal'; if (tight && 'letterSpacing' in x) x.letterSpacing = tight * px_ + 'px'; };
    set();
    const m = x.measureText(text), cap = x.measureText('H').actualBoundingBoxAscent, up = Math.max(m.actualBoundingBoxAscent, cap), down = Math.max(m.actualBoundingBoxDescent, 2), pad = 6;
    const left = m.actualBoundingBoxLeft, w = left + m.actualBoundingBoxRight;
    c.width = Math.max(2, Math.ceil(w) + pad * 2); c.height = Math.ceil(up + down) + pad * 2;
    if (c.width > 4096) { c.width = 4096; }
    set();
    x.fillText(text, pad + left, pad + up);
    // Where each letter ends, so they can be shown one at a time
    const ends = [...text].map((_, i, a) => (pad + left + x.measureText(a.slice(0, i + 1).join('')).width) / c.width);
    ends[ends.length - 1] = 1;
    return { c, size: [c.width, c.height], box: [cap / c.height, (down + pad) / c.height], ends };
  }
  let typeJob = 0;
  async function letter() {
    const job = ++typeJob, f = FACES[look.face], font = (s) => f.font + ' ' + s + 'px "' + f.family + '", Inter, sans-serif', text = name();
    const set = () => {
      const w = setType(text, font, look.face === 5 ? -0.03 : -0.015), c = character(line);
      word = Object.assign(w, { tex: P.texture(w.c, word && word.tex) });
      const s = setType('Drawn in ' + (c.ms / 1000).toFixed(1) + ' s' + (look.pick < 72 ? ', No. ' + (look.pick + 1) + ' of 72' : ''), (z) => '500 ' + z / 3 + 'px Inter, sans-serif', 0);
      fine = Object.assign(s, { tex: P.texture(s.c, fine && fine.tex) });
    };
    if (!word) set();
    await faceReady;
    try { await document.fonts.load(font(100), text); } catch (e) {}
    if (job === typeJob && el) { set(); if (at === 'sheet' && reduced.matches) run(); }
  }

  /* ---------- the pieces ----------
     Each says how it looks at a moment: beat for things that keep time,
     t for things that drift. o changes any of it, for the film. */
  const pieces = {
    mark: (c, b, t, r) => ({ a: c.A, f: c.F, zoom: 0.76, turn: drag && drag.moved ? 0 : ratchet(b) }),   // it holds still for a hand
    name: (c, b, t, r) => ({ a: c.P, f: c.D, word, k: [r[2] / r[3] > 1.9 ? 0.5 : 0.42, 2, 0.8, 1], turn: ratchet(b) }),
    contour: (c, b, t) => ({ a: c.D, f: c.L, t, k: [0.42, 1.5 * res(), 0, 1], zoom: 0.44 }),
    card: (c, b, t, r) => ({ a: c.F, f: c.L, c: c.P, d: c.D, word, t, zoom: r[2] > r[3] ? 0.98 : 0.7, k: [r[2] / r[3] > 1.15 ? 1.15 : 0.7, 0, 0, 1] }),
    tile: (c, b, t, r) => ({ a: c.A, f: c.F, c: c.C, beat: b, k: [1.24, 0, 0, 1], at: [0.5, 0] }),
    cloth: (c, b, t) => ({ a: c.C, f: lum(c.C) > 0.5 && lum(c.A) > 0.55 ? c.D : c.A, t, zoom: 0.84 }),
    thread: (c, b, t) => ({ a: c.F, f: c.A, zoom: 0.78, k: [1, 0, 0, 1] }),
    vinyl: (c, b, t) => ({ a: c.C, f: c.A, zoom: 0.8, turn: Math.sin(t * 0.5) * 0.22 }),
    print: (c, b, t, r) => { const y = r[3] / r[2]; return { a: y > 1 ? c.C : c.P, f: c.A, d: c.D, word, fine, zoom: y > 1 ? 1.32 : 1.5, at: y > 1 ? [0.36, 0.34] : [0.5, 0.2], turn: 0.12, k: [0.4, 0, 0.075, 1], dpr: res() }; },
    flip: (c, b, t) => ({ a: c.D, f: c.L, d: c.D, word, t, k: [0.95, 1, 0.66, 0.66 / 13] }),
  };
  // Once a beat it turns by one petal, so it lands looking the same.
  function ratchet(b) { const k = Math.floor(b), s = mk ? (Math.PI * 2) / Math.max(mk.n, 1) : 0; return mk && mk.n > 1 ? -(k + spring((b - k) * 0.9)) * s : Math.sin(b * 0.4) * 0.05; }
  function piece(id, r, b, t, o) {
    const v = Object.assign(pieces[id](col(), b, t, r), { pt: light }, o);
    P.draw(id, r, v);
  }

  /* ---------- four: the film ----------
     Eight bars and a landing. Beats, not seconds, so it is always cut to the music. */
  function bakeMark() { mk = mark(line, look); P.bake(line, mk); }
  async function toFilm(o = {}) {
    wait(); shut();
    look.name = (look.name || '').trim();
    bakeMark();
    letter();
    keep(true);
    form.classList.remove('is-on'); form.hidden = true; frame.classList.remove('is-on'); bar.hidden = true; tip.classList.remove('is-on'); talk('');
    if (document.activeElement && el.contains(document.activeElement)) document.activeElement.blur();
    el.focus({ preventScroll: true });
    focus = null;
    if (reduced.matches && !o.asked) { toSheet(); return; }
    await Promise.race([faceReady, new Promise((r) => setTimeout(r, 900))]);
    try { const f = FACES[look.face]; await Promise.race([document.fonts.load(f.font + ' 100px "' + f.family + '"', name()), new Promise((r) => setTimeout(r, 900))]); } catch (e) {}
    if (!el) return;
    await letter();
    if (!el) return;
    const S = readScore(line), s = desk.audio();
    // The first sound on a page takes a moment to start, and the picture follows its clock.
    if (s && s.ctx.state !== 'running') { await Promise.race([s.ctx.resume(), new Promise((r) => setTimeout(r, 400))]).catch(() => {}); if (!el) return; }
    stopFilm();
    film = { beat: S.beat, t0: now() + 60, laid: false, from: o.from || 0 };
    if (s || o.tape) {
      const a = o.tape || s;
      film.a0 = a.ctx.currentTime + 0.08;
      film.ctx = a.ctx;
      // Softer in the room than on the tape: this is a quiet desk.
      const room = a.ctx.createGain();
      room.gain.value = 0.6;
      room.connect(a.out);
      film.score = playScore(a.ctx, room, line, film.a0, { letters: [...name()].length });
      if (o.tape && o.tape.dest) film.score.tap.connect(o.tape.dest);
      film.lag = a.ctx.outputLatency || a.ctx.baseLatency || 0;
    }
    // The first bar is the line alone: laid dot by dot, in the time your hand took.
    layOpening();
    to('film');
    document.documentElement.classList.add('is-filming');
    hints(o.tape ? [] : [['Esc', 'Skip', () => { stopFilm(); toSheet(); }]]);
    run();
  }
  function layOpening() {
    const one = { ...mk, copies: mk.copies };
    P.bake(line, one, { delay: (u, c) => (c ? 2 + (c / mk.copies.length) * 0.9 : handTime(u)), grow: 0 });
    film.laid = true;
  }
  // When, as a share of the time, the hand had got this far
  function handTime(u) { const p = line.pace, f = u * (p.length - 1), i = Math.min(p.length - 2, Math.floor(f)); return lerp(p[i], p[i + 1], f - i) * 0.96; }
  function stopFilm() {
    if (film) { if (film.score) film.score.stop(film.over ? 1.5 : 0.25); film = null; }
    document.documentElement.classList.remove('is-filming');
  }
  function filmBeat() { return film.ctx && film.ctx.state === 'running' ? (film.ctx.currentTime - film.a0 - (tape ? 0 : film.lag)) / film.beat : (now() - film.t0) / 1000 / film.beat; }
  // Where to stand so a close-up is always of the line, never of a hole in it.
  function aim(zoom, turn, u = 0.5) {
    const p = apply(mk.copies[0], line.pts[Math.round(u * (line.pts.length - 1))]), c = Math.cos(turn), s = Math.sin(turn);
    return [-(p[0] * c - p[1] * s) * zoom, -(p[0] * s + p[1] * c) * zoom];
  }
  function filming() {
    const b = filmBeat();
    if (b >= BEATS) { film.over = true; const t = tape; if (t) { t.stop(); return; } film.score = null; stopFilm(); toSheet(true); return; }
    shot(Math.max(0, b));
  }
  const full = () => [0, 0, glc.width, glc.height];
  function shot(b) {
    const c = col(), r = full(), wideS = r[2] > r[3], t = b * film.beat, L = (x) => b - x, i = ink();
    const go = (id, o, tt = t) => piece(id, r, b, tt, o);
    const push = (from, to_, a, z) => lerp(from, to_, out4(L(a) / z));       // a move that is quick, then settles
    if (b < 4) {
      // The line, then the turn. The camera starts on the first copy and backs away.
      if (film.laid) P.grow(b < 2.4 ? clamp(b / 2.2, 0, 1) : 1 + (b - 2.4) * 1.45);
      const m = mk.copies[0], mid = apply(m, [0, 0]), k = out4((b - 2.3) / 1.5), solo = 0.62 / (0.5 * mk.k + mk.w);
      const z = lerp(Math.min(solo, 1.8), 0.76, k), ang = lerp(-Math.atan2(m[3], m[0]), 0, k), cs = Math.cos(ang), sn = Math.sin(ang), f = 1 - k;
      const ox = -(mid[0] * cs - mid[1] * sn) * z * f, oy = -(mid[0] * sn + mid[1] * cs) * z * f;
      P.clear(i.desk);
      go('mark', { a: i.desk, f: i.ink, zoom: z, turn: ang, at: [ox, oy] });
      return;
    }
    if (film.laid) { P.bake(line, mk); film.laid = false; }
    if (b < 8) {
      const turned = ratchet(b);
      if (b < 5.2) go('mark', { a: i.desk, f: i.ink, turn: turned });
      if (b < 6) go('mark', { turn: turned, zoom: 0.76 + 0.05 * Math.exp(-L(4) * 4), ...(b < 5.2 ? { wipe: Math.pow(L(4), 1.7) * 4.4 } : {}) });
      else if (b < 7) go('mark', { zoom: push(3.4, 3, 6, 1), at: [push(0.9, 0.55, 6, 1), -0.7], turn: 0.3 + L(6) * 0.06, a: c.F, f: c.A });
      else go('mark', { zoom: push(2.1, 1.9, 7, 1), at: [-0.35, push(0.5, 0.7, 7, 1)], turn: -0.5 - L(7) * 0.06, a: c.C, f: lum(c.C) > 0.5 && lum(c.A) > 0.55 ? c.D : c.A });
      return;
    }
    if (b < 12) {
      const n = word.ends.length, got = Math.floor(L(8) * 2 * Math.max(1, n / 6)) + 1, pop = spring(L(8) * 1.2);
      go('name', { k: [wideS ? 0.42 : 0.34, L(8) < 0.0 ? 0 : word.ends[Math.min(n - 1, got - 1)] || 0, 0.8, pop], turn: ratchet(b) });
      return;
    }
    if (b < 14) { go('contour', { t: t * 1.5 + 0.35 * Math.exp(-(L(12) % 1) * 5), zoom: push(0.3, 0.46, 12, 2), k: [1, 1.7 * res(), 0, 1] }); return; }
    if (b < 16) { go('tile', { k: [push(1.1, 1.9, 14, 1.6), 0, 0, 1], beat: b * 2, at: [L(14) * 0.12, 0] }); return; }
    if (b < 18) { go('vinyl', { zoom: push(1.05, 0.84, 16, 1.6), turn: -0.5 + out4(L(16) / 2) * 0.7, pt: [Math.sin(L(16) * 1.5) * 1.1, 0.4] }); return; }
    if (b < 20) { const far_ = b < 19; go('thread', far_ ? { zoom: push(2.5, 2.3, 18, 1), at: [-0.8 - L(18) * 0.08, 0.7], k: [0.55, 0, 0, 1], pt: [L(18) * 1.6 - 0.8, 0] } : { zoom: push(0.9, 0.8, 19, 1), k: [0.9, 0, 0, 1], pt: [L(19) * 1.4 - 0.4, 0.2] }); return; }
    if (b < 22) { go('card', { zoom: (wideS ? 1 : 0.7) * push(1.12, 0.96, 20, 1.6), k: [(wideS ? 1.2 : 0.75) * out4(L(20) / 0.8), 0, 0, 1], pt: [push(-1.4, 0.3, 20, 2), 0.2] }, t); return; }
    if (b < 24) { go('print', { turn: 0.12 + L(22) * 0.05, zoom: push(1.9, 1.5, 22, 1.6) }); return; }
    if (b < 26) { go('flip', { t: L(24) * film.beat, k: b < 25 ? [1.4, 0, 0, 0.055] : [2.6, 1, 0.74, 0.74 / 15], zoom: 0.8 }); return; }
    if (b < 28) { go('cloth', { zoom: push(1.25, 0.95, 26, 2), at: [0.05, 0] }); return; }
    if (b < 32) {
      // Everything, twice a beat, in every pairing of the colours.
      const k = Math.floor(L(28) * 2), u = (L(28) * 2) % 1, z = 1 + 0.12 * (1 - out4(u));
      const D2 = [
        ['mark', { a: c.F, f: c.A, zoom: 0.9 * z }], ['tile', { k: [0.9 * z, 1, 0, 1], beat: b * 2 }], ['vinyl', { a: c.D, f: c.L, zoom: 1.5 * z, at: [0.3, -0.2] }], ['contour', { a: c.A, f: c.F, zoom: 0.7 * z, k: [1.4, 5 * res(), 0, 1] }],
        ['print', { a: c.P, zoom: 2.3 * z, at: aim(2.3 * z, 0.12), k: [0.0001, 0, 0.0001, 1] }], ['thread', { a: c.A, f: c.F, zoom: 0.95 * z }], ['cloth', { a: c.A, f: c.F, zoom: 1.5 * z }], ['mark', { a: c.D, f: c.L, zoom: 0.5 * z, turn: ratchet(b * 4) }],
      ][k];
      go(D2[0], D2[1]);
      return;
    }
    // It lands, and the sheet opens around it.
    const e = b < 32.75 ? 0 : (b - 32.75) / 1.25;
    layTiles();
    P.clear(c.D);
    tiles.forEach((tl, n) => {
      if (tl.id === 'mark') return;
      const o = inOut((e - 0.12 - n * 0.045) / 0.5), q_ = px(tl.r);
      if (o > 0.001) piece(tl.id, [q_[0], q_[1] + q_[3] * (1 - o), q_[2], q_[3] * o], b - 32, t, {});
    });
    const mt = px(tiles.find((x) => x.id === 'mark').r), o = inOut(e / 0.75);
    piece('mark', r.map((v, n) => lerp(v, mt[n], o)), b - 32, t, { zoom: 0.76 + 0.06 * Math.exp(-L(32) * 4), turn: ratchet(b - 32) });
  }

  /* ---------- five: the sheet ---------- */
  function layTiles() {
    const top = tape ? 0 : desk.barHeight(), foot = tape ? 0 : bar.hidden ? guess() : bar.offsetHeight, h = H - top - foot, L = W > h * 1.02 ? WIDE : TALL;
    const X = (n) => Math.round((n / L.cols) * W), Y = (n) => top + Math.round((n / L.rows) * h);
    tiles = L.at.map(([id, x, y, w, hh]) => ({ id, r: [X(x), Y(y), X(x + w) - X(x), Y(y + hh) - Y(y)] }));
    tiles.area = [0, top, W, h];
  }
  const guess = () => { bar.hidden = false; bar.style.visibility = 'hidden'; const h = bar.offsetHeight; bar.hidden = true; bar.style.visibility = ''; return h; };
  let sheet0 = 0;
  function toSheet(soft) {
    wait();
    to('sheet');
    document.documentElement.classList.remove('is-filming');
    if (!mk) bakeMark();
    P.bake(line, mk = mark(line, look));
    if (!word) letter();
    sheet0 = now() - (soft ? 2 * readScore(line).beat * 1000 : 0);
    hints([]); talk(''); form.hidden = true; frame.classList.remove('is-on');
    bar.hidden = false;
    chip.value = look.name || name();
    fit();
    paintDots();
    hint.textContent = desk.fine.matches ? 'Drag the mark. ← → colour, ↑ ↓ weight' : '';
    layTiles();
    keep(true);
    q = Math.max(q, 0.6);
    run();
  }
  function draw() {
    if (!mk || !word) return;
    if (drag && drag.fresh) { drag.fresh = false; P.bake(line, mk = mark(line, look), { quick: true }); }
    const still = reduced.matches, t = still ? 1.6 : (now() - sheet0) / 1000, b = still ? 0 : t / readScore(line).beat;
    P.clear(col().D);
    const k = focus ? (focus.out ? 1 - inOut((now() - focus.t0) / 460) : inOut((now() - focus.t0) / 560)) : 0;
    if (focus && focus.out && k <= 0) focus = null;
    tiles.forEach((tl) => { if (!focus || (focus.id !== tl.id && k < 1)) piece(tl.id, px(tl.r), b, t, {}); });
    if (focus) { const a = tiles.find((x) => x.id === focus.id).r; piece(focus.id, px(a.map((v, i) => lerp(v, tiles.area[i], still ? (focus.out ? 0 : 1) : k))), b, t, {}); }
  }
  const fit = () => { chip.style.width = 'calc(' + Math.max(3, [...chip.value].length) + 'ch + 22px)'; };
  function paintDots() {
    if (!dots.children.length) COLOURS.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', c.name); b.title = c.name;
      b.innerHTML = '<i style="--a:' + c.c[0] + ';--b:' + c.c[1] + '"></i>';
      b.addEventListener('click', () => paintWith(i));
      dots.append(b);
    });
    [...dots.children].forEach((b, i) => { b.setAttribute('aria-checked', String(i === look.pal)); b.tabIndex = i === look.pal ? 0 : -1; });
  }
  function paintWith(i) { look.pal = (i + COLOURS.length) % COLOURS.length; by.pal = 'you'; paintDots(); desk.play('up'); keep(); if (open === 'info') pop('info', true); run(); }
  function weigh(d) { look.w = clamp(look.w * (d > 0 ? 1.09 : 1 / 1.09), 0.022, 0.2); by.w = 'you'; bakeMark(); keep(); run(); }

  // Drag the mark and the line slides past the point it turns around.
  let drag = null;
  // The copy under the finger is the one that follows it.
  function nearest(e, r) {
    const p = spot(e), s = Math.min(r[2], r[3]) * 0.5 * 0.76, x = (p[0] - r[0] - r[2] / 2) / s, y = -(p[1] - r[1] - r[3] / 2) / s;
    let best = mk.copies[0], d = Infinity;
    mk.copies.forEach((m) => { for (let i = 0; i < line.pts.length; i += 5) { const a = apply(m, line.pts[i]), v = Math.hypot(a[0] - x, a[1] - y); if (v < d) { d = v; best = m; } } });
    return best;
  }
  function tileAt(e) { const [x, y] = spot(e); return tiles.find(({ r }) => x >= r[0] && x < r[0] + r[2] && y >= r[1] && y < r[1] + r[3]); }
  function sheetDown(e) {
    if (e.target.closest('.ol-bar, .ol-pop')) return;
    if (open) { shut(); return; }
    const tl = focus ? { id: focus.id, r: tiles.area } : tileAt(e);
    if (!tl) return;
    drag = { id: tl.id, r: tl.r, x: e.clientX, y: e.clientY, q: look.q.slice(), k: mk.k, moved: false, turn: nearest(e, tl.r) };
    el.setPointerCapture(e.pointerId);
  }
  function sheetMove(e) {
    const [x, y] = spot(e);
    pointer = [clamp((x / W) * 2 - 1, -1, 1), clamp(1 - (y / H) * 2, -1, 1)];
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      if (drag.id !== 'mark') { drag.moved = true; return; }
      drag.moved = true;
      tip.classList.remove('is-on');
      const s = 1 / (Math.min(drag.r[2], drag.r[3]) * 0.5 * 0.76), m = drag.turn, k = drag.k, ux = dx * s, uy = -dy * s;
      // Back from the screen into the line's own space, through the first copy
      look.q = [clamp(drag.q[0] - (m[0] * ux + m[3] * uy) / (k * k), -1.1, 1.1), clamp(drag.q[1] - (m[1] * ux + m[4] * uy) / (k * k), -1.1, 1.1)];
      drag.fresh = true;
      run();
      return;
    }
    if (e.pointerType !== 'mouse' || !desk.fine.matches) return;
    const tl = !focus && !e.target.closest('.ol-bar, .ol-pop') && tileAt(e);
    tip.classList.toggle('is-on', !!tl);
    if (tl) { tip.textContent = tl.id === 'mark' ? 'Mark, drag it' : TITLES[tl.id]; tip.style.transform = 'translate(' + Math.round(Math.min(x + 14, W - tip.offsetWidth - 8)) + 'px,' + Math.round(y + 18) + 'px)'; }
    el.style.cursor = tl && tl.id === 'mark' ? 'grab' : '';
  }
  function sheetUp() {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.moved) { if (d.id === 'mark') { by.q = 'you'; look.pick = 72; bakeMark(); letter(); keep(); run(); } return; }
    tip.classList.remove('is-on');
    if (focus) unfocus(); else { focus = { id: d.id, t0: now(), out: false }; desk.play('up'); }
    run();
  }
  function unfocus() { if (focus && !focus.out) { focus.out = true; focus.t0 = now(); if (reduced.matches) focus = null; desk.play('up'); run(); } }

  /* ---------- what it says about itself ---------- */
  function reason() {
    const c = character(line), s = [], secs = (c.ms / 1000).toFixed(1);
    const shape = c.straight > 0.93 ? 'nearly straight' : c.corners ? (c.corners === 1 ? 'one corner' : NUMBER[Math.min(9, c.corners)].toLowerCase() + ' corners') : c.closed ? 'a closed curve' : c.crossings ? (c.crossings === 1 ? 'one crossing' : NUMBER[Math.min(9, c.crossings)].toLowerCase() + ' crossings') : c.bends ? 'it changes its mind ' + COUNT_WORDS[Math.min(8, c.bends)] : 'one bend';
    s.push('<b>The line.</b> Drawn in ' + secs + ' seconds: ' + shape + ', no undo.');
    const times = COUNT_WORDS[look.n] || look.n + ' times';
    if (loaded) s.push('<b>The mark.</b> The same line, turned ' + times + (look.mir ? ' and mirrored' : '') + '.');
    else s.push('<b>The mark.</b> ' + (look.pick < 72 ? 'Sketch ' + (look.pick + 1) + ' of 72' + (by.pick === 'you' ? ', your pick over the desk’s' : '') + ': the line turned ' : 'Moved by hand after 72 sketches. The line turned ') + times + (look.mir ? ' and mirrored' : '') + '.');
    s.push('<b>The type.</b> ' + FACES[look.face].name + (look.face === 0 ? ', because the line is taller than it is wide or has corners to match' : look.face === 1 ? ', because the line is wider than it is tall' : look.face === 2 ? ', because it is all curves too' : look.face === 3 ? ', as round as the line' : look.face === 5 ? ', for a line with nothing to hide' : ', plain, so the mark can talk') + '.');
    s.push('<b>The colour.</b> ' + col().name + (by.pal === 'you' ? ', your call' : loaded ? '' : col().heat > 0.65 ? ', hot because your hand was quick' : col().heat < 0.3 ? ', cool because you took your time' : ', somewhere between quick and careful') + '.');
    s.push('<b>The tune.</b> Your line again, read from start to finish: how high it goes is the note. ' + readScore(line).bpm + ' beats a minute, from the speed of the hand.');
    s.push('It’s a toy. The real ones take longer, and start with a conversation: <a class="inline-link" href="mailto:hello@adiel.design">hello@adiel.design</a>');
    return s.map((p) => '<p>' + p + '</p>').join('');
  }
  function pop(which, again) {
    if (open === which && !again) { shut(); return; }
    shut(true);
    open = which;
    const d = document.createElement('div');
    d.className = 'ol-pop is-' + which;
    if (which === 'info') { d.innerHTML = reason(); if (again) d.style.animation = 'none'; }
    else {
      const items = [['Sheet', 'PNG', saveSheet], ['Poster', 'PNG', savePoster], ['Mark', 'SVG', saveMark]];
      if (canTape()) items.push(['Film, with sound', canTape().ext.toUpperCase(), saveFilm]);
      items.push(['Copy link', '', copyLink]);
      items.forEach(([a, b, f]) => { const m = document.createElement('button'); m.type = 'button'; m.className = 'mi'; m.innerHTML = a + '<span>' + b + '</span>'; m.addEventListener('click', () => f(m)); d.append(m); });
    }
    bar.append(d);
    const b = $('[data-do="' + which + '"]');
    b.setAttribute('aria-expanded', 'true'); if (which === 'info') b.classList.add('is-on');
    if (!again) desk.play('open');
  }
  function shut(quiet) {
    if (!open) return;
    const b = $('[data-do="' + open + '"]');
    b.setAttribute('aria-expanded', 'false'); if (open === 'info') b.classList.remove('is-on');
    open = null;
    el.querySelectorAll('.ol-pop').forEach((n) => n.remove());
    if (!quiet) desk.play('close');
  }

  /* ---------- keeping it ---------- */
  const slug = () => name().toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'one-line';
  function give(blob, file) { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(u), 20000); }
  const png = (c, file) => c.toBlob((b) => b && give(b, file), 'image/png');
  function saveMark() { shut(); give(new Blob([svgOf(line, mk, { ink: COLOURS[look.pal].c[look.pal === 5 ? 0 : lum(col().A) > lum(col().F) ? 1 : 0] })], { type: 'image/svg+xml' }), slug() + '-mark.svg'); }
  function savePoster() { shut(); const t = (now() - sheet0) / 1000; fixed = 4; png(P.picture(2400, 3200, () => { P.clear(col().D); piece('print', [0, 0, 2400, 3200], 0, t, {}); }), slug() + '-poster.png'); fixed = 0; }
  function saveSheet() {
    shut();
    const t = (now() - sheet0) / 1000, w = 3000, h = 1875;
    fixed = 2.5;
    png(P.picture(w, h, () => { P.clear(col().D); WIDE.at.forEach(([id, x, y, a, b]) => piece(id, [(x / 12) * w, (y / 6) * h, (a / 12) * w, (b / 6) * h], 0, t, {})); }), slug() + '-sheet.png');
    fixed = 0;
  }
  const url = () => location.origin + location.pathname + '#line=' + pack(line, { ...look, name: name() });
  async function copyLink(m) {
    try { await navigator.clipboard.writeText(url()); m.firstChild.textContent = 'Copied'; desk.play('score'); setTimeout(() => { if (open === 'save') shut(); }, 900); }
    catch (e) { location.hash = 'line=' + pack(line, { ...look, name: name() }); shut(); }
  }
  // Filming the film: it plays once through while the canvas and the score are taped.
  function canTape() {
    if (!window.MediaRecorder || !glc.captureStream) return null;
    const t = [['video/mp4;codecs=avc1.640028,mp4a.40.2', 'mp4'], ['video/mp4', 'mp4'], ['video/webm;codecs=vp9,opus', 'webm'], ['video/webm', 'webm']].find(([m]) => MediaRecorder.isTypeSupported(m));
    return t ? { mime: t[0], ext: t[1] } : null;
  }
  async function saveFilm() {
    shut();
    const k = canTape(), a = desk.audio(true);
    if (!k) return;
    const w0 = W, h0 = H, d0 = dpr;
    const stream = glc.captureStream(60), dest = a ? a.ctx.createMediaStreamDestination() : null;
    const chunks = [];
    const own = tape = { stop() { if (rec.state !== 'inactive') rec.stop(); }, cancel: false };
    [W, H] = W >= H ? [1920, 1080] : [1080, 1920]; dpr = 1;
    glc.width = W; glc.height = H;
    el.classList.add('is-taping');
    if (dest) dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    const rec = new MediaRecorder(stream, { mimeType: k.mime, videoBitsPerSecond: 16e6, audioBitsPerSecond: 192e3 });
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      const ok = !own.cancel;
      tape = null; W = w0; H = h0; dpr = d0;
      stream.getTracks().forEach((t) => t.stop());
      if (!el) return;
      el.classList.remove('is-taping');
      stopFilm(); size(); toSheet(true);
      if (ok) give(new Blob(chunks, { type: k.mime.split(';')[0] }), slug() + '-film.' + k.ext);
    };
    await toFilm({ asked: true, tape: a ? { ...a, dest } : null });
    if (!tape || !film) return;
    rec.start(500);
    note.textContent = 'Recording';
    hints([['Esc', 'Stop recording', () => { tape.cancel = true; tape.stop(); }]]);
  }
  // The desk remembers the last one, and the address bar can hand it on.
  // Somebody else's stays theirs until you change it.
  function keep(only) {
    const s = pack(line, { ...look, name: name() });
    if (at === 'sheet') history.replaceState(null, '', '#line=' + s);
    if (only && loaded) return;
    store.set('adiel-line', s);
    desk.keep(s);
  }

  /* ---------- hands ---------- */
  function wire() {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (at === 'draw' && !raw && !e.target.closest('button')) { e.preventDefault(); penDown(e); }
      else if (at === 'sketch' && !e.target.closest('form')) {
        const i = under(e);
        if (i < 0) return;
        e.preventDefault();
        sk.mine = true;
        const same = sk.at === i && look.pick === i && by.pick === 'you';
        take(i); by.pick = 'you'; by.q = null; point(i); form.classList.add('is-on'); desk.play('up');
        if (same) submit();
      } else if (at === 'sheet') sheetDown(e);
    });
    el.addEventListener('pointermove', (e) => {
      if (at === 'draw' && raw && raw.length) penMove(e);
      else if (at === 'sketch') { const i = e.target.closest('form') ? -1 : under(e); if (e.pointerType === 'mouse' && (now() - sk.t0 > 3200 || sk.mine)) { if (i >= 0 && i !== sk.at) point(i); else if (i < 0 && sk.at !== look.pick) point(look.pick); } }
      else if (at === 'sheet') sheetMove(e);
    });
    el.addEventListener('pointerup', () => { if (at === 'draw' && raw && raw.length) penUp(); else if (at === 'sheet') sheetUp(); });
    el.addEventListener('pointercancel', () => { if (at === 'draw' && raw && raw.length) penUp(); drag = null; });
    el.addEventListener('contextmenu', (e) => { if (at === 'draw') e.preventDefault(); });
    form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
    field.addEventListener('input', () => { look.name = field.value; });
    chip.addEventListener('input', () => { look.name = chip.value; fit(); letter().then(keep); });
    chip.addEventListener('blur', () => { if (!chip.value.trim()) { chip.value = name(); fit(); } });
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-do]');
      if (!b) return;
      const k = b.dataset.do;
      if (k === 'info' || k === 'save') pop(k);
      else if (k === 'sketches') { if (loaded) { by = {}; loaded = false; } toSketch(true); }
      else if (k === 'film') toFilm({ asked: true });
      else if (k === 'again') toDraw();
      else if (k === 'done') close();
    });
  }
  function submit() { look.name = field.value; toFilm(); }
  function onKey(e) {
    if (!el || desk.busy() || e.metaKey || e.ctrlKey || e.altKey) return;
    const typing = e.target === field || e.target === chip, k = e.key;
    const own = () => { e.preventDefault(); e.stopPropagation(); };
    if (k === 'Tab') return;
    if (at === 'draw') {
      if (k === ' ' || k === 'Enter') { own(); lend(); }
      else if (k === 'Escape') { own(); close(); }
      else e.stopPropagation();
      return;
    }
    if (at === 'clean') { own(); return; }
    if (at === 'sketch') {
      if (k === 'Escape') { own(); toDraw(); return; }
      if (k === 'ArrowUp' || k === 'ArrowDown' || (!typing && (k === 'ArrowLeft' || k === 'ArrowRight'))) {
        own();
        const [c, r] = place(look.pick > 71 ? list.best[0] : look.pick), dx = k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0, dy = k === 'ArrowUp' ? -1 : k === 'ArrowDown' ? 1 : 0;
        const c2 = (c + dx + grid.cols) % grid.cols, r2 = (r + dy + grid.rows) % grid.rows, i = grid.wide ? r2 * 12 + c2 : c2 * 12 + r2;
        sk.mine = true; take(i); by.pick = 'you'; point(i); desk.play('tick');
        return;
      }
      if (k === 'Enter' && !typing) { own(); submit(); return; }
      e.stopPropagation();
      if (!typing && k.length === 1) { form.classList.add('is-on'); field.focus(); }
      return;
    }
    if (at === 'film') { own(); if (k === 'Escape') { if (tape) { tape.cancel = true; tape.stop(); } else { stopFilm(); toSheet(); } } return; }
    if (at === 'gift') { own(); if (k === 'Escape') close(); else if (k === 'Enter' || k === ' ') openGift(); return; }
    if (at === 'sheet') {
      if (k === 'Escape') { own(); if (open) shut(); else if (typing) chip.blur(); else if (focus) unfocus(); else close(); return; }
      if (typing) { e.stopPropagation(); if (k === 'Enter') { own(); chip.blur(); } return; }
      if (k === 'ArrowLeft' || k === 'ArrowRight') { own(); paintWith(look.pal + (k === 'ArrowRight' ? 1 : -1)); return; }
      if (k === 'ArrowUp' || k === 'ArrowDown') { own(); weigh(k === 'ArrowUp' ? 1 : -1); return; }
      const b = e.target.closest && e.target.closest('button, a');
      if (b && (k === 'Enter' || k === ' ')) { e.stopPropagation(); return; }
      if (k === ' ') { own(); toFilm({ asked: true }); return; }
      e.stopPropagation();
      if (k.length === 1) { chip.focus(); chip.select(); }
    }
  }

  /* ---------- coming and going ---------- */
  function adopt(s) {
    const u = unpack(s);
    if (!u || !u.o.name) return false;
    line = u.line;
    look = { ...u.o, pal: u.o.pal % COLOURS.length, face: u.o.face % FACES.length };
    look.mir = mirrored(line, look.n, look.mir);
    by = {}; list = null; loaded = true; mk = null; word = null; fine = null;
    return true;
  }
  // Someone sent you a line. It waits for you, because sound needs asking.
  function toGift() {
    to('gift');
    hints([['↵', 'Play', openGift], ['Esc', 'To the desk', () => close()]]);
    talk('<span></span>', 'Someone made this from one line.');
    const n = say.querySelector('span');
    n.textContent = name();
    dress(n);
    el.classList.add('is-gift');
  }
  function openGift() { if (at === 'gift') { el.classList.remove('is-gift'); toFilm(); } }

  // What to open on: a new line, the one on the desk, or one from a link.
  function open_(how = {}) {
    if (el) return true;
    if (!build()) return false;
    desk.play('open');
    desk.onOpen();
    if (how.line && adopt(how.line)) { if (how.gift) toGift(); else { bakeMark(); letter(); toSheet(); } } else toDraw();
    return true;
  }
  function close(quick) {
    if (!el) return;
    wait(); stopFilm();
    if (tape) { tape.cancel = true; tape.stop(); tape = null; }
    if (sound) { sound.end(); sound = null; }
    raw = null; drag = null; focus = null; open = null;
    cancelAnimationFrame(raf); raf = 0;
    removeEventListener('resize', size); removeEventListener('keydown', onKey, true);
    if (location.hash.startsWith('#line')) history.replaceState(null, '', location.pathname + location.search);
    const gone = el, ctx = P && P.gl;
    el = null; P = null; at = 'off'; word = fine = mk = null; list = null;
    const bye = () => { gone.remove(); const x = ctx && ctx.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); };
    if (quick || reduced.matches) bye(); else { gone.classList.add('is-out'); desk.play('close'); setTimeout(bye, 320); }
    desk.onClose();
  }
  return {
    open: open_, close,
    get isOpen() { return !!el; },
    get isPlaying() { return at === 'film'; },
    recolour() { if (el) run(); },
  };
}

// The mark as a small picture, for the desk's icon: strokes in the ink of the display.
export function iconOf(s) {
  const u = unpack(s);
  if (!u) return null;
  const m = mark(u.line, u.o), k = 9.2;
  return { name: u.o.name || character(u.line).word, w: Math.max(m.w * 2 * k, 1.1), d: m.copies.map((c) => pathOf(u.line.curves, c, -1, k)) };
}
