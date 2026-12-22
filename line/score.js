/* ------------------------------------------------------------
   One line, part three: the score.

   The tune is the line. It is read in the hand's own time: how high
   it was is the note, how fast it was going is how hard it is
   struck. Round lines are in a major key, sharp ones in a minor.
   Everything is synthesised, and all of it is booked ahead of time
   on the audio clock, which the picture then follows.
------------------------------------------------------------ */
import { character, clamp, lerp } from './shape.js';

export const BEATS = 34;                 // the film, end to end
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// How far along the line the hand was, at a share of its time.
export function along(line, t) {
  const p = line.pace, n = p.length;
  let i = 1;
  while (i < n - 1 && p[i] < t) i++;
  const f = clamp((t - p[i - 1]) / (p[i] - p[i - 1] || 1), 0, 1);
  return (i - 1 + f) / (n - 1);
}

export function readScore(line) {
  const c = character(line), P = line.pts, major = !(line.corners > 0) && c.straight < 0.97;
  const bpm = Math.round(clamp(98 + c.speed * 4.5, 100, 124));
  const root = [48, 50, 53, 55, 45, 46][c.seed % 6];
  const scale = major ? [0, 2, 4, 7, 9] : [0, 3, 5, 7, 10];
  const ys = P.map((p) => p[1]), lo = Math.min(...ys), hi = Math.max(...ys);
  // Eight steps, read from the line
  const steps = Array.from({ length: 8 }, (_, i) => {
    const a = along(line, i / 8), b = along(line, (i + 1) / 8), p = P[Math.round(((a + b) / 2) * (P.length - 1))];
    const deg = Math.round(((p[1] - lo) / (hi - lo || 1)) * 9);
    return { m: root + 12 + scale[deg % 5] + 12 * Math.floor(deg / 5), v: clamp(0.35 + (b - a) * 3.2, 0.35, 1) };
  });
  const chords = major
    ? [[0, [0, 4, 7, 14]], [0, [0, 4, 7, 14]], [-3, [0, 3, 7, 10]], [5, [0, 4, 7, 11]], [0, [0, 4, 7, 14]], [-3, [0, 3, 7, 10]], [5, [0, 4, 7, 11]], [7, [0, 5, 7, 14]], [0, [0, 4, 7, 11, 14]]]
    : [[0, [0, 3, 7, 14]], [0, [0, 3, 7, 14]], [-4, [0, 4, 7, 11]], [3, [0, 4, 7, 14]], [0, [0, 3, 7, 10]], [-4, [0, 4, 7, 11]], [3, [0, 4, 7, 14]], [-2, [0, 4, 7, 14]], [0, [0, 3, 7, 10, 14]]];
  return { bpm, beat: 60 / bpm, root, scale, major, steps, chords };
}

// Book the whole film onto a context. Returns a way to stop it early.
export function playScore(ctx, out, line, t0, { letters = 5 } = {}) {
  const S = readScore(line), B = S.beat, at = (b) => t0 + b * B, made = [];
  const bus = ctx.createGain(); bus.gain.value = 0.9;
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -14; glue.knee.value = 10; glue.ratio.value = 3; glue.attack.value = 0.006; glue.release.value = 0.14;
  bus.connect(glue); glue.connect(out);
  const drums = ctx.createGain(); drums.connect(bus);
  const tune = ctx.createGain(); tune.connect(bus);
  const bed = ctx.createGain(); bed.connect(bus);                    // breathes out of the kick's way
  // A room
  const len = Math.floor(ctx.sampleRate * 2.4), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  const room = ctx.createConvolver(); room.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.2;
  const dull = ctx.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = 4200;
  tune.connect(room); bed.connect(room); room.connect(dull); dull.connect(wet); wet.connect(bus);
  const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  const osc = (type, f, t, end) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.start(t); o.stop(end); made.push(o); return o; };
  const gain = (to) => { const g = ctx.createGain(); g.gain.value = 0; g.connect(to); return g; };
  const hiss = (t, dur, type, f, q, v, to = drums) => {
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = gain(to);
    s.buffer = nb; s.loop = true; fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    s.connect(fl); fl.connect(g); s.start(t, Math.random() * 0.8); s.stop(t + dur + 0.02); made.push(s);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return { fl, g };
  };
  // A soft mallet: two sines, the upper one gone almost at once
  function mallet(b, m, v, dur = 0.7) {
    const t = at(b), f = hz(m), g = gain(tune), o = osc('sine', f, t, t + dur + 0.05), k = ctx.createGain(), o2 = osc('sine', f * 4, t, t + 0.12), g2 = gain(tune);
    k.gain.setValueAtTime(f * 1.4 * v, t); k.gain.exponentialRampToValueAtTime(1, t + 0.09);
    const mod = osc('sine', f * 3, t, t + 0.12); mod.connect(k); k.connect(o.frequency);
    o.connect(g); o2.connect(g2);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2 * v, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g2.gain.setValueAtTime(0.045 * v, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  }
  function kick(b, v = 1) {
    const t = at(b), g = gain(drums), o = osc('sine', 150, t, t + 0.34);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.09); o.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    hiss(t, 0.012, 'highpass', 2000, 0.5, 0.05 * v);
    bed.gain.setValueAtTime(0.35, t); bed.gain.linearRampToValueAtTime(1, t + B * 0.7);
  }
  function clap(b, v = 1) { [0, 0.011, 0.023].forEach((d, i) => hiss(at(b) + d, i === 2 ? 0.13 : 0.02, 'bandpass', 1500, 0.9, (i === 2 ? 0.2 : 0.12) * v)); }
  const hat = (b, v = 1, dur = 0.035) => hiss(at(b), dur, 'highpass', 8200, 0.6, 0.055 * v);
  function bass(b, m, beats, v = 1) {
    const t = at(b), end = t + beats * B, g = gain(bed), lp = ctx.createBiquadFilter(), o = osc('triangle', hz(m), t, end + 0.06), s = osc('sine', hz(m), t, end + 0.06);
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(700, t); lp.frequency.exponentialRampToValueAtTime(180, end); o.connect(lp); lp.connect(g); s.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.17 * v, t + 0.012); g.gain.setValueAtTime(0.17 * v, Math.max(t + 0.013, end - 0.03)); g.gain.exponentialRampToValueAtTime(0.0001, end + 0.05);
  }
  function pad(b, notes, beats, v = 1, tail = 0.25) {
    const t = at(b), end = t + beats * B, lp = ctx.createBiquadFilter(), g = gain(bed);
    lp.type = 'lowpass'; lp.Q.value = 0.6; lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1500, t + beats * B * 0.6); lp.connect(g);
    notes.forEach((m) => [-5, 6].forEach((c) => { const o = osc('sawtooth', hz(m), t, end + tail + 0.05); o.detune.value = c; const a = ctx.createGain(); a.gain.value = 0.5 / notes.length; o.connect(a); a.connect(lp); }));
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.15 * v, t + 0.09); g.gain.setValueAtTime(0.15 * v, end - 0.02); g.gain.exponentialRampToValueAtTime(0.0001, end + tail);
  }
  const chord = (bar) => { const [r, iv] = S.chords[bar]; return iv.map((i) => S.root + 12 + r + i); };
  const low = (bar) => S.root - 12 + S.chords[bar][0] + (S.root + S.chords[bar][0] < 46 ? 12 : 0);

  // The first bar is the line alone, being drawn.
  S.steps.forEach((s, i) => mallet(i * 0.5, s.m, s.v * 0.8, 0.9));
  { const t = at(2), s = hiss(t, B * 2, 'bandpass', 400, 0.8, 0.001, tune); s.fl.frequency.exponentialRampToValueAtTime(5200, at(4)); s.g.gain.cancelScheduledValues(t); s.g.gain.setValueAtTime(0.0001, t); s.g.gain.exponentialRampToValueAtTime(0.07, at(3.95)); s.g.gain.linearRampToValueAtTime(0, at(4)); }
  // Then the colour comes in, and everything with it.
  for (let bar = 1; bar < 8; bar++) {
    const b = bar * 4, last = bar === 7;
    pad(b, chord(bar), 4, bar === 1 ? 0.8 : 1);
    const r = low(bar);
    [[0, 0.75], [1.5, 0.45], [2.5, 0.45], [3, 0.3], [3.5, 0.4]].forEach(([o, d], i) => bass(b + o, r + (i === 3 ? 12 : i === 4 ? 7 : 0), d, i ? 0.8 : 1));
    for (let k = 0; k < 4; k++) {
      kick(b + k, last && k === 3 ? 0.8 : 1);
      if (k % 2 && bar > 1) clap(b + k);
      if (bar > 1) hat(b + k + 0.5, 1, 0.06);
      if (bar > 2) { hat(b + k + 0.25, 0.4); hat(b + k + 0.75, 0.55); }
    }
    if (bar === 2) for (let i = 0; i < Math.min(letters, 6); i++) mallet(b + i * 0.5, chord(2)[i % 4] + 12 * Math.floor(i / 4), 0.95);  // a letter, a note
    else S.steps.forEach((s, i) => { if (bar === 1 && i % 2) return; mallet(b + i * 0.5, s.m + (last ? 12 : 0), s.v * (i % 2 ? 0.6 : 0.85), 0.5); });
    if (last) for (let i = 0; i < 8; i++) hiss(at(b + 2 + i * 0.25), 0.07, 'bandpass', 1900, 0.8, 0.04 + i * 0.016);
  }
  // And lands.
  kick(32); clap(32, 0.7);
  hiss(at(32), 1.6, 'highpass', 5200, 0.4, 0.075);
  bass(32, low(8), 3, 1);
  pad(32, chord(8), 4, 1.1, 3);
  S.steps.slice(0, 4).forEach((s, i) => mallet(32.5 + i * 0.5, s.m + 12, 0.6 - i * 0.08, 1.8));

  return {
    stop(fade = 0.25) {
      const t = ctx.currentTime;
      bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(bus.gain.value, t); bus.gain.linearRampToValueAtTime(0, t + fade);
      setTimeout(() => { made.forEach((n) => { try { n.stop(); } catch (e) {} }); bus.disconnect(); glue.disconnect(); }, fade * 1000 + 60);
    },
    tap: glue,
  };
}

/* The sound of the pen: one quiet note that follows your hand. */
export function penSound(ctx, out) {
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
  o.type = 'sine'; o2.type = 'triangle'; lp.type = 'lowpass'; lp.frequency.value = 900; g.gain.value = 0;
  const h = ctx.createGain(); h.gain.value = 0.25;
  o.connect(lp); o2.connect(h); h.connect(lp); lp.connect(g); g.connect(out);
  o.start(); o2.start();
  const SC = [0, 2, 4, 7, 9];
  return {
    move(y, speed) {                    // y: 0 bottom, 1 top
      const d = clamp(y, 0, 1) * 12, i = Math.floor(d), f = d - i, m = (k) => 55 + SC[k % 5] + 12 * Math.floor(k / 5);
      const n = lerp(m(i), m(i + 1), f * f * (3 - 2 * f)), t = ctx.currentTime;     // leans towards the notes of the scale
      [o, o2].forEach((x) => x.frequency.setTargetAtTime(hz(n), t, 0.03));
      g.gain.setTargetAtTime(clamp(0.012 + speed * 0.03, 0.012, 0.06), t, 0.05);
    },
    end() { const t = ctx.currentTime; g.gain.setTargetAtTime(0, t, 0.09); o.stop(t + 0.7); o2.stop(t + 0.7); },
  };
}
