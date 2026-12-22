/* ------------------------------------------------------------
   One line, part one: the shape.

   A hand's stroke comes in as points and times. It is cleaned the
   way you would clean it in a drawing program (as few anchors as it
   needs, on Bézier curves), read for its character, and turned
   around a point to make a mark. Nothing here touches the page.
------------------------------------------------------------ */

const TAU = Math.PI * 2;
export const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
export const lerp = (a, b, t) => a + (b - a) * t;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const len = (a) => Math.hypot(a[0], a[1]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };

/* ---------- cleaning ---------- */

// Evenly spaced points along a polyline, with whatever else each point carries.
function resample(pts, n) {
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = at[at.length - 1] || 1, out = [];
  for (let k = 0, i = 1; k < n; k++) {
    const s = (k / (n - 1)) * L;
    while (i < pts.length - 1 && at[i] < s) i++;
    const f = clamp((s - at[i - 1]) / (at[i] - at[i - 1] || 1), 0, 1);
    out.push(pts[i].map((v, j) => lerp(pts[i - 1][j], v, f)));
  }
  out.length_ = L;
  return out;
}
function smooth(pts, sigma) {
  const r = Math.ceil(sigma * 3), n = pts.length;
  return pts.map((p, i) => {
    if (i === 0 || i === n - 1) return p.slice();
    // The window shrinks near the ends, so the line keeps its length.
    const m = Math.min(r, i, n - 1 - i);
    let x = 0, y = 0, w = 0;
    for (let j = -m; j <= m; j++) {
      const g = Math.exp(-(j * j) / (2 * sigma * sigma));
      x += pts[i + j][0] * g; y += pts[i + j][1] * g; w += g;
    }
    return [x / w, y / w, p[2]];
  });
}

/* ---------- Schneider's curve fitting: the fewest cubics that hold the line ---------- */
const B = [(t) => (1 - t) ** 3, (t) => 3 * t * (1 - t) ** 2, (t) => 3 * t * t * (1 - t), (t) => t ** 3];
export const bez = (c, t) => [0, 1].map((k) => c[0][k] * B[0](t) + c[1][k] * B[1](t) + c[2][k] * B[2](t) + c[3][k] * B[3](t));
function fitOne(d, a, b, u, t1, t2) {
  let c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0;
  const p0 = d[a], p3 = d[b];
  for (let i = 0; i <= b - a; i++) {
    const t = u[i], a1 = mul(t1, B[1](t)), a2 = mul(t2, B[2](t));
    c00 += dot(a1, a1); c01 += dot(a1, a2); c11 += dot(a2, a2);
    const q = sub(d[a + i], add(mul(p0, B[0](t) + B[1](t)), mul(p3, B[2](t) + B[3](t))));
    x0 += dot(a1, q); x1 += dot(a2, q);
  }
  const det = c00 * c11 - c01 * c01, seg = len(sub(p3, p0));
  let l = det ? (x0 * c11 - x1 * c01) / det : 0, r = det ? (c00 * x1 - c01 * x0) / det : 0;
  if (l < seg * 1e-3 || r < seg * 1e-3) l = r = seg / 3;
  return [p0, add(p0, mul(t1, l)), add(p3, mul(t2, r)), p3];
}
function fit(d, a, b, t1, t2, err, out) {
  if (b - a === 1) {
    const s = len(sub(d[b], d[a])) / 3;
    out.push([d[a], add(d[a], mul(t1, s)), add(d[b], mul(t2, s)), d[b]]);
    return;
  }
  let u = [0];
  for (let i = a + 1; i <= b; i++) u.push(u[u.length - 1] + len(sub(d[i], d[i - 1])));
  u = u.map((v) => v / u[u.length - 1]);
  let c, worst, at;
  for (let pass = 0; pass < 5; pass++) {
    c = fitOne(d, a, b, u, t1, t2);
    worst = 0; at = (a + b) >> 1;
    for (let i = a + 1; i < b; i++) {
      const e = sub(bez(c, u[i - a]), d[i]), v = dot(e, e);
      if (v > worst) { worst = v; at = i; }
    }
    if (worst < err) { out.push(c); return; }
    if (worst > err * 16) break;
    // Newton's step: slide each point along the curve to where it is nearest.
    u = u.map((t, i) => {
      const d1 = [0, 1, 2].map((k) => mul(sub(c[k + 1], c[k]), 3)), d2 = [0, 1].map((k) => mul(sub(d1[k + 1], d1[k]), 2));
      const q = sub(bez(c, t), d[a + i]);
      const q1 = add(add(mul(d1[0], (1 - t) ** 2), mul(d1[1], 2 * t * (1 - t))), mul(d1[2], t * t));
      const q2 = add(mul(d2[0], 1 - t), mul(d2[1], t));
      const den = dot(q1, q1) + dot(q, q2);
      return den ? clamp(t - dot(q, q1) / den, 0, 1) : t;
    });
  }
  const tc = unit(sub(d[Math.max(a, at - 2)], d[Math.min(b, at + 2)]));
  fit(d, a, at, t1, tc, err, out);
  fit(d, at, b, mul(tc, -1), t2, err, out);
}
// Where a stretch runs level or upright: [index, which way it is going]. A wobble doesn't count.
function extremes(d, a, b) {
  const all = [];
  [0, 1].forEach((k) => {
    const turns = [a];
    for (let i = a + 1; i < b; i++) if ((d[i][k] - d[i - 1][k]) * (d[i + 1][k] - d[i][k]) < 0 || (d[i][k] === d[i + 1][k] && d[i][k] !== d[i - 1][k])) turns.push(i);
    turns.push(b);
    // Drop the shallowest swing until every one left is worth a point.
    for (;;) {
      let low = 0.028, at = -1;
      for (let i = 1; i < turns.length; i++) { const s = Math.abs(d[turns[i]][k] - d[turns[i - 1]][k]); if (s < low) { low = s; at = i; } }
      if (at < 0) break;
      if (at === 1 && turns.length > 2) turns.splice(1, 1);
      else if (at === turns.length - 1 && turns.length > 2) turns.splice(at - 1, 1);
      else if (turns.length > 3) turns.splice(at - 1, 2);
      else break;
    }
    turns.slice(1, -1).forEach((i) => { const go = [0, 0]; go[1 - k] = Math.sign(d[Math.min(b, i + 2)][1 - k] - d[Math.max(a, i - 2)][1 - k]) || 1; all.push([i, go]); });
  });
  all.sort((p, q) => p[0] - q[0]);
  // Two in the same breath are one: a tight turn keeps its first.
  const gap = 0.075, far = (i, j) => { let s = 0; for (let n = i + 1; n <= j; n++) s += len(sub(d[n], d[n - 1])); return s; }, keep = [];
  all.forEach((e) => { const last = keep.length ? keep[keep.length - 1][0] : a; if (far(last, e[0]) > gap && far(e[0], b) > gap) keep.push(e); });
  return keep;
}
// The line is cut at real corners first, so a zigzag stays a zigzag.
function curves(pts, err) {
  const n = pts.length, R = 5, cuts = [0], bend = [];
  for (let i = 0; i < n; i++) {
    if (i < R || i > n - 1 - R) { bend.push(0); continue; }
    const p = unit(sub(pts[i], pts[i - R])), q = unit(sub(pts[i + R], pts[i]));
    bend.push(Math.acos(clamp(dot(p, q), -1, 1)));
  }
  for (let i = R; i < n - R; i++) {
    if (bend[i] > 1.05 && bend[i] === Math.max(...bend.slice(i - R, i + R + 1)) && i - cuts[cuts.length - 1] > R) cuts.push(i);
  }
  cuts.push(n - 1);
  const out = [], xy = pts.map((p) => [p[0], p[1]]);
  for (let k = 1; k < cuts.length; k++) {
    const a = cuts[k - 1], b = cuts[k], m = Math.min(3, b - a);
    // Points go at the extremes, with their handles square, the way letters are drawn.
    const stops = extremes(xy, a, b);
    let from = a, t1 = unit(sub(xy[a + m], xy[a]));
    stops.forEach(([i, t]) => { fit(xy, from, i, t1, mul(t, -1), err * err, out); from = i; t1 = t; });
    fit(xy, from, b, t1, unit(sub(xy[b - m], xy[b])), err * err, out);
  }
  out.corners = cuts.length - 2;
  return out;
}

/* ---------- the line ---------- */
const M = 200;       // points along a finished line
const PACE = 24;     // how many times the hand's pace is kept

// raw: [x, y, ms][], y down, any units. Returns null for a tap.
export function readLine(raw) {
  const pts = raw.filter((p, i) => !i || Math.hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1]) > 0.01);
  if (pts.length < 4) return null;
  // A long line gets more points, so the tenth loop is read as closely as the first.
  let e = resample(pts, 240);
  const wide = Math.max(...[0, 1].map((k) => Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k])))) || 1;
  if (e.length_ / wide > 4) e = resample(pts, Math.round(clamp((e.length_ / wide) * 60, 240, 900)));
  e = smooth(smooth(e, 2.2), 1.6);
  const xs = e.map((p) => p[0]), ys = e.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const size = Math.max(x1 - x0, y1 - y0);
  if (!(size > 0)) return null;
  // From here on: centred, one unit across, y up.
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const nrm = e.map((p) => [(p[0] - cx) / size, -(p[1] - cy) / size, p[2]]);
  const t0 = nrm[0][2], span = Math.max(1, nrm[nrm.length - 1][2] - t0);
  const pace = Array.from({ length: PACE }, (_, k) => clamp((nrm[Math.round((k / (PACE - 1)) * (nrm.length - 1))][2] - t0) / span, 0, 1));
  const cs = curves(nrm, 0.011);
  return finish(cs, { ms: span, pace, corners: cs.corners, box: { x: cx, y: cy, size } });
}
function finish(cs, extra) {
  const fine = [];
  cs.forEach((c, k) => { for (let i = k ? 1 : 0; i <= 40; i++) fine.push(bez(c, i / 40)); });
  let pts = resample(fine, M);
  if (pts.length_ > 4) pts = resample(fine, Math.round(clamp(pts.length_ * 50, M, 900)));
  return Object.assign({ curves: cs, pts, length: pts.length_, character: null }, extra);
}

/* What the hand did. Everything the desk later says about a line comes
   from these numbers. */
export function character(line) {
  if (line.character) return line.character;
  const p = line.pts, n = p.length;
  let turn = 0, bends = 0, last = 0, crossings = 0;
  for (let i = 2; i < n; i++) {
    const a = sub(p[i - 1], p[i - 2]), b = sub(p[i], p[i - 1]);
    const d = Math.atan2(a[0] * b[1] - a[1] * b[0], dot(a, b));
    turn += Math.abs(d);
    if (Math.abs(d) > 0.012) { const s = Math.sign(d); if (last && s !== last) bends++; last = s; }
  }
  for (let i = 0; i < n - 3; i += 2) for (let j = i + 4; j < n - 2; j += 2) {
    const a = p[i], b = p[i + 2] || p[n - 1], c = p[j], d = p[j + 2] || p[n - 1];
    const s = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
    if (s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0) crossings++;
  }
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
  const gap = len(sub(p[0], p[n - 1]));
  const speed = line.length / (line.ms / 1000);     // its own widths per second
  const c = {
    turns: turn / TAU, bends, crossings, corners: line.corners || 0,
    closed: gap < 0.16 && line.length > 1.4, wide: w / (h || 1e-3), gap, speed,
    straight: gap / line.length, ms: line.ms,
  };
  c.word = c.straight > 0.93 ? 'Dash'
    : c.corners >= 2 ? 'Ridge'
      : c.turns > 1.5 && c.crossings < 2 && c.bends < 2 ? 'Coil'
        : c.crossings >= 2 ? 'Knot'
          : c.closed ? 'Halo'
            : c.crossings === 1 ? 'Loop'
              : c.bends >= 2 ? 'Drift'
                : c.bends === 1 ? 'Swell' : 'Hop';
  // A steady number from the shape itself, so the same line always gets the same choices.
  let s = 7;
  for (let i = 0; i < n; i += 9) s = (s * 31 + Math.round((p[i][0] + 1) * 60) * 7 + Math.round((p[i][1] + 1) * 60)) >>> 0;
  c.seed = s;
  return (line.character = c);
}

/* ---------- the mark: the line, turned around a point ---------- */

// Where the line turns: its start, its end, its middle, or beside it.
export function pivots(line) {
  const p = line.pts, n = p.length;
  let cx = 0, cy = 0;
  p.forEach((q) => { cx += q[0] / n; cy += q[1] / n; });
  const chord = unit(sub(p[n - 1], p[0]));
  const side = [-chord[1], chord[0]];
  // Out on the hollow side of the line, so the copies ring an open middle.
  const lean = Math.sign(dot(sub([cx, cy], mul(add(p[0], p[n - 1]), 0.5)), side)) || 1;
  return [
    add(p[0], mul(unit(sub(p[0], [cx, cy])), 0.07)),
    add(p[n - 1], mul(unit(sub(p[n - 1], [cx, cy])), 0.07)),
    add([cx, cy], mul(side, -lean * 0.36)),
    add([cx, cy], add(mul(side, lean * 0.5), mul(chord, 0.16))),
  ];
}

/* Some counts are only ever drawn mirrored. Four hooked arms all bent the
   same way make a shape nobody should be handed by accident, and eight,
   or three with hard corners, come close. A mirrored mark has no
   direction to turn in, so it cannot happen, from any line or any link. */
export const mirrored = (line, n, mir) => mir || n === 4 || n === 8 || (n === 3 && (line.corners || 0) > 0);

/* A mark is a list of copies: each is a 2 × 3 matrix taking the line
   to its place inside a circle of radius one. spread opens the fan
   (0: every copy on the first; 1: evenly round). */
export function mark(line, { n = 5, q = [0, 0], mir = false, w = 0.085, spread = 1 }) {
  mir = mirrored(line, n, mir);
  const p = line.pts;
  let cx = 0, cy = 0;
  p.forEach((s) => { cx += s[0] / p.length; cy += s[1] / p.length; });
  const axis = Math.atan2(cy - q[1], cx - q[0]);
  const solo = n === 1;
  const tilt = solo && !mir ? 0 : Math.PI / 2 - axis;
  const kinds = mir ? [1, -1] : [1];
  const raw = [];
  for (let i = 0; i < n; i++) kinds.forEach((f) => {
    const a = tilt - (i * TAU * spread) / n, c = Math.cos(a), s = Math.sin(a);
    // Reflect across the axis, if this is a mirrored copy, then turn.
    const c2 = Math.cos(2 * axis), s2 = Math.sin(2 * axis);
    const m = f > 0 ? [1, 0, 0, 1] : [c2, s2, s2, -c2];
    raw.push([c * m[0] - s * m[1], c * m[2] - s * m[3], s * m[0] + c * m[1], s * m[2] + c * m[3]]);
  });
  const put = (m, s) => [m[0] * (s[0] - q[0]) + m[1] * (s[1] - q[1]), m[2] * (s[0] - q[0]) + m[3] * (s[1] - q[1])];
  let ox = 0, oy = 0, R = 0;
  if (solo) {
    let ax = 1e9, bx = -1e9, ay = 1e9, by = -1e9;
    raw.forEach((m) => p.forEach((s) => { const [x, y] = put(m, s); ax = Math.min(ax, x); bx = Math.max(bx, x); ay = Math.min(ay, y); by = Math.max(by, y); }));
    ox = (ax + bx) / 2; oy = (ay + by) / 2;
  }
  // Every copy is the same distance out, so one of each kind is enough to measure.
  raw.slice(0, solo ? raw.length : kinds.length).forEach((m) => p.forEach((s) => { const [x, y] = put(m, s); R = Math.max(R, Math.hypot(x - ox, y - oy)); }));
  const k = (1 - w) / (R || 1);
  return {
    w, n, mir, k,
    copies: raw.map((m) => [m[0] * k, m[1] * k, -(m[0] * q[0] + m[1] * q[1] + ox) * k, m[2] * k, m[3] * k, -(m[2] * q[0] + m[3] * q[1] + oy) * k]),
  };
}
export const apply = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2], m[3] * p[0] + m[4] * p[1] + m[5]];

/* Seventy-two sketches: six counts, by twelve ways of turning. Rows and
   columns each change one thing, so the sheet can be read. */
export const COUNTS = [2, 3, 4, 5, 6, 8];
export function sketches(line) {
  const qs = pivots(line), out = [];
  // Long lines need a thinner pen, or they fill in.
  const slim = clamp(1.35 - line.length * 0.14, 0.62, 1.1);
  COUNTS.forEach((n) => {
    const fine = slim * clamp(1.24 - n * 0.055, 0.78, 1.1);
    [0, 1, 2, 3].forEach((k) => {
      const m = mirrored(line, n, false);
      out.push({ n, k, q: qs[k], mir: m, w: 0.062 * fine });
      out.push({ n, k, q: qs[k], mir: m, w: (m ? 0.1 : 0.118) * fine });
      out.push({ n, k, q: qs[k], mir: true, w: 0.078 * fine });
    });
  });
  return out;
}

/* Looking them over. Each sketch comes back as a small square of ink;
   what matters is how much of the circle is filled, whether the holes
   are open and few enough to count, and how much edge there is to
   take in. Then the hand has its say: a slow, round line wants more
   petals than a quick, straight one. */
export function judge(px, cols, rows, S, line) {
  const c = character(line), W = cols * S, out = [];
  const want = clamp(Math.round(c.straight > 0.93 ? 6 : c.corners >= 2 ? 3 : c.closed ? 6 : 3 + c.turns * 1.6 - (c.speed > 4 ? 1 : 0)), 2, 8);
  const seen = new Uint8Array(S * S), q = new Int32Array(S * S);
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const at = (x, y) => px[((r * S + y) * W + k * S + x) * 4] > 127;
    let area = 0, rim = 0, edge = 0, holes = 0, specks = 0, open = 0;
    seen.fill(0);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const v = at(x, y), d = Math.hypot(x - S / 2 + 0.5, y - S / 2 + 0.5) / (S * 0.36);
      if (d < 1) rim++;
      if (v) area++;
      if (x && v !== at(x - 1, y)) edge++;
      if (y && v !== at(x, y - 1)) edge++;
      if (v || seen[y * S + x]) continue;
      let head = 0, tail = 0, size = 0, out_ = false;
      q[tail++] = y * S + x; seen[y * S + x] = 1;
      while (head < tail) {
        const i = q[head++], X = i % S, Y = (i / S) | 0;
        size++;
        if (!X || !Y || X === S - 1 || Y === S - 1) { out_ = true; }
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const u = X + a, w = Y + b; if (u < 0 || w < 0 || u >= S || w >= S || seen[w * S + u] || at(u, w)) return; seen[w * S + u] = 1; q[tail++] = w * S + u; });
      }
      if (out_) continue;
      if (size < S * S * 0.0022) specks++; else { holes++; open += size; }
    }
    const fill = area / rim, n = COUNTS[COUNTS.length === rows ? rows - 1 - r : k];
    out.push({ fill, holes, specks, score: 1 - Math.abs(fill - 0.44) * 2.4 + Math.min(0.3, (open / rim) * 1.6) - specks * 0.13 - Math.max(0, holes - 9) * 0.05 - Math.max(0, edge / (S * 9) - 1) * 0.5, n });
  }
  return { cells: out, want };
}

/* ---------- drawings ---------- */
const r3 = (v) => +v.toFixed(3);
export const pathOf = (cs, m = [1, 0, 0, 0, 1, 0], flip = -1, k = 1) => cs.map((c, i) => {
  const q = c.map((p) => { const a = apply(m, p); return r3(a[0] * k) + ' ' + r3(a[1] * k * flip); });
  return (i ? '' : 'M' + q[0]) + 'C' + q[1] + ' ' + q[2] + ' ' + q[3];
}).join('');
// The mark as a clean file: strokes, not outlines, so it can still be edited.
export function svgOf(line, mk, { size = 1000, ink = '#111', pad = 0.08 } = {}) {
  const v = 1 + pad;
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="' + [-v, -v, v * 2, v * 2].join(' ') + '"><g fill="none" stroke="' + ink + '" stroke-width="' + r3(mk.w * 2) + '" stroke-linecap="round" stroke-linejoin="round">' +
    mk.copies.map((m) => '<path d="' + pathOf(line.curves, m) + '"/>').join('') + '</g></svg>';
}

/* ---------- a line small enough for a link ---------- */
const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function pack(line, o) {
  let s = '';
  const put = (v, n) => { for (let i = n - 1; i >= 0; i--) s += A64[(v >> (6 * i)) & 63]; };
  const co = (v) => put(Math.round(clamp((v + 1.5) / 3, 0, 1) * 4095), 2);
  put(1, 1);
  put(o.n, 1); put(o.mir ? 1 : 0, 1); put(Math.round(o.w * 1000), 2);
  co(o.q[0]); co(o.q[1]);
  put(o.pal, 1); put(o.face, 1); put(clamp(o.pick, 0, 4095), 2);
  put(Math.round(clamp(line.ms, 0, 262143)), 3);
  put(clamp(line.corners || 0, 0, 63), 1);
  line.pace.forEach((v) => put(Math.round(v * 63), 1));
  put(line.curves.length, 1);
  line.curves.forEach((c, i) => (i ? c.slice(1) : c).forEach((p) => { co(p[0]); co(p[1]); }));
  return s + '.' + encodeURIComponent(o.name);
}
export function unpack(str) {
  try {
    const cut = str.indexOf('.'), s = str.slice(0, cut), name = decodeURIComponent(str.slice(cut + 1)).slice(0, 18);
    let at = 0;
    const get = (n) => { let v = 0; for (let i = 0; i < n; i++) { const d = A64.indexOf(s[at++]); if (d < 0) throw 0; v = v * 64 + d; } return v; };
    const co = () => (get(2) / 4095) * 3 - 1.5;
    if (get(1) !== 1) return null;
    const o = { n: clamp(get(1), 1, 12), mir: !!get(1), w: clamp(get(2) / 1000, 0.02, 0.3), q: [co(), co()], pal: get(1), face: get(1), pick: get(2), name };
    const ms = Math.max(1, get(3)), corners = get(1), pace = Array.from({ length: PACE }, () => get(1) / 63), k = get(1), cs = [];
    if (!k) return null;
    let last = [co(), co()];
    for (let i = 0; i < k; i++) { const c = [last, [co(), co()], [co(), co()], [co(), co()]]; cs.push(c); last = c[3]; }
    return { line: finish(cs, { ms, pace, corners, box: null }), o };
  } catch (e) { return null; }
}

/* ---------- lines the desk can draw, for hands that can't or won't ---------- */
const T = (f, n = 90, ms = 1100, ease = (t) => t) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), p = f(t); return [p[0], p[1], ease(t) * ms]; });
const slow = (t) => 0.5 - Math.cos(Math.PI * t) / 2;
export const HANDS = [
  T((t) => [t * 110 + 60 * Math.sin(t * TAU), -66 * (1 - Math.cos(t * TAU))], 90, 900, slow),                                                // a cursive loop
  T((t) => [60 * Math.sin(t * TAU) + 14 * t, t * 190], 90, 1300, slow),                                                                      // an S
  T((t) => [t * 200, 150 - 560 * t * (1 - t) + 60 * t], 60, 620),                                                                            // a jump shot
  T((t) => { const k = [[0, 120], [62, 6], [92, 48], [128, -30], [206, 120]], s = t * 4, i = Math.min(3, Math.floor(s)); return [lerp(k[i][0], k[i + 1][0], s - i), lerp(k[i][1], k[i + 1][1], s - i)]; }, 100, 1000), // a ridge
  T((t) => { const a = t * TAU * 1.9, r = 12 + 84 * t; return [Math.cos(a) * r, Math.sin(a) * r]; }, 120, 1700),                             // a coil
  T((t) => { const a = t * TAU; return [Math.sin(a) * 52 * Math.sin(a / 2) ** 1.5, -Math.cos(a) * 84]; }, 90, 1200, slow),                   // a petal
  T((t) => { const a = t * TAU * 0.94 + 0.2; return [104 * Math.sin(a), 62 * Math.sin(a * 2) + 30 * Math.cos(a)]; }, 120, 1500, slow),            // a figure of eight
];
