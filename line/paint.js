/* ------------------------------------------------------------
   One line, part two: the paint.

   The line is laid down once, as a field of soft dots, and every
   material on the sheet reads that same field: flat ink, contours,
   vinyl, thread, cloth, card, print and flip-dots. Where copies meet
   the dots add up, so the joins fill the way ink does. Plain WebGL 2,
   no library.
------------------------------------------------------------ */
import { apply, clamp } from './shape.js';

const NR = 1.22, FR = 2;                 // how far the near and far fields reach
export const SOFT = 0.9;                 // dot size, as a share of the pen
const EDGE = 1 / (SOFT * SOFT);          // where the ink stops, in the field's own terms

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv; out vec4 o;
uniform vec2 uRes, uPt, uO, uS1, uS2, uM;
uniform float uT, uBeat, uW, uZ, uR, uN, uWipe, uDpr;
uniform vec4 uK;
uniform vec3 uA, uF, uC, uD;             // ground, figure, a third, and the dark
uniform sampler2D uNear, uFar, uPar, uTxt, uFine;
const float NR = ${NR.toFixed(3)}, FR = ${FR.toFixed(3)}, EDGE = ${EDGE.toFixed(5)}, PI = 3.14159265, TAU = 6.2831853;
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return s; }
// The field: 0 along the line's middle, falling away; above 0 where copies cross.
float ink(vec2 m){ vec2 q = m / NR * .5 + .5; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return -9.; return log(max(texture(uNear, q).r, 1.2e-4)); }
float away(vec2 m){ return uW * ${SOFT.toFixed(2)} * sqrt(max(-ink(m), 0.)); }        // distance from the middle, near the line
float edge(vec2 m){ return away(m) - uW; }                                              // and from the ink's edge
float cover(vec2 m, float px){ return clamp(.5 - edge(m) / px, 0., 1.); }
float hump(vec2 m){ return sqrt(max(1. + ink(m) / EDGE, 0.)); }                         // a round section, for things with a body
float far(vec2 m){ vec2 c = clamp(m, -vec2(FR - .02), vec2(FR - .02)); float d = (1. - texture(uFar, c / FR * .5 + .5).r) * 2.6; return d + length(m - c); }
float dist(vec2 m){ float a = away(m), s = uW * ${SOFT.toFixed(2)}; return mix(a, far(m), smoothstep(s * 1.4, s * 2.6, a)); }
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
vec3 srgb(vec3 c){ return pow(max(c, 0.), vec3(1. / 2.2)); }
float lum(vec3 c){ return dot(c, vec3(.3, .59, .11)); }
vec2 page(){ return (vUv - .5) * uRes / min(uRes.x, uRes.y) * 2.; }                     // -1 to 1 on the short side, y up
vec2 toMark(vec2 p){ return rot(-uR) * (p - uO) / uZ; }
float unit(){ return 2. / min(uRes.x, uRes.y); }                                         // one pixel, on the page
// Lettering, set in a box: x0 and baseline-ish y0 bottom left, h tall
float word(sampler2D t, vec2 s, vec2 p, vec2 at, float h){ vec2 q = (p - at) / vec2(h * s.x / s.y, h); if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 0.; return texture(t, vec2(q.x, q.y)).a; }
// The name, set on a baseline at a cap height. uM: how much of its box is cap, and how far up the baseline is.
float name_(vec2 p, vec2 at, float cap){ float h = cap / uM.x; return word(uTxt, uS1, p, at - vec2(0., uM.y * h), h); }
float wide(float cap){ return cap / uM.x * uS1.x / uS1.y; }
vec4 look();
void main(){
  vec4 c = look();
  // A cut that spreads out from the line itself.
  if (uWipe >= 0.) { float d = far(toMark(page())); c.a *= smoothstep(0., .012, uWipe - d); }
  o = vec4(c.rgb * c.a, c.a);
}
`;

const LOOKS = {
  /* Flat: the mark, one colour on another. */
  mark: `vec4 look(){ vec2 m = toMark(page()); return vec4(mix(uA, uF, cover(m, unit() / uZ)), 1.); }`,

  /* Contours: the distance from the line, drawn the way a map draws a mountain. */
  contour: `vec4 look(){
    vec2 m = toMark(page()); float px = unit() / uZ;
    float d = dist(m), gap = max(uW * 1.25, .085);
    float f = (d - uW) / gap - uT * uK.x;
    float w = (fract(f) - .5) * gap;
    float aa = max(px, length(vec2(dFdx(d), dFdy(d))));
    float line = 1. - smoothstep(uK.y * aa * .5, uK.y * aa * .5 + aa, abs(w));
    line *= smoothstep(-px, px * 2., d - uW - gap * .3);
    float solid = cover(m, px);
    return vec4(mix(uA, uF, max(line * mix(1., .55, smoothstep(.2, 2.6, d)), solid)), 1.);
  }`,

  /* Vinyl: the same line with air in it. */
  vinyl: `
  float box(vec3 r, vec3 c, vec3 u, vec3 v, vec2 s, float b){ float t = dot(r, c); if (t <= 0.) return 0.; vec3 q = r / t - c; vec2 p = abs(vec2(dot(q, u), dot(q, v))) - s; float d = length(max(p, 0.)) + min(max(p.x, p.y), 0.); return 1. - smoothstep(-b, b, d); }
  vec4 look(){
    vec2 m = toMark(page()); float px = unit() / uZ;
    float e = max(px * 1.25, .0022);
    float h = hump(m);
    vec2 g = vec2(1. + ink(m + vec2(e, 0.)) / EDGE - (1. + ink(m - vec2(e, 0.)) / EDGE), ink(m + vec2(0., e)) / EDGE - ink(m - vec2(0., e)) / EDGE) / (2. * e);
    vec3 n = normalize(vec3(-g * uW * .5, max(h, .04)));
    n.xy = rot(uR) * n.xy;
    vec3 base = lin(uF), sky = lin(uA);
    vec3 v = vec3(0., 0., 1.), r = reflect(-v, n);
    vec2 pt = uPt * .5;
    vec3 L = normalize(vec3(-.45 + pt.x, .75 + pt.y, .65));
    float dif = clamp(dot(n, L) * .5 + .5, 0., 1.);
    vec3 c = base * (.16 + 1.02 * dif * dif);
    c += base * sky * .55 * clamp(-n.y * .6 + .25, 0., 1.);                       // the ground's colour comes back up
    float fr = pow(1. - max(n.z, 0.), 4.);
    c = mix(c, sky * .9 + base * .35, fr * .55);
    // Two windows and a strip: a small studio to reflect.
    vec3 k = normalize(vec3(-.55 + pt.x, .8 + pt.y, .62)), ku = normalize(cross(vec3(0, 1, 0), k)), kv = cross(k, ku);
    float win = box(r, k, ku, kv, vec2(.34, .26), .02); win *= .86 + .14 * step(.012, abs(dot(r / max(dot(r, k), .01) - k, ku)));
    vec3 k2 = normalize(vec3(.9 + pt.x * .5, -.12, .28)), k2u = normalize(cross(vec3(0, 1, 0), k2)), k2v = cross(k2, k2u);
    float strip = box(r, k2, k2u, k2v, vec2(.07, .8), .05);
    c += vec3(1.) * win * (.62 + .3 * fr) + vec3(1.) * strip * .28;
    c *= mix(.72, 1., smoothstep(0., .5, h));                                      // where it tucks under
    // It sits just off the wall, so it throws a soft shadow down and right.
    vec2 sd = rot(-uR) * vec2(.05 - pt.x * .05, -.085 - pt.y * .04);
    float s1 = smoothstep(-5.5, .4, ink(m - sd)), s2 = smoothstep(-2.2, .2, ink(m - sd * .35));
    vec3 wall = sky * (1. - .5 * s1) * (1. - .35 * s2);
    wall *= 1. + .05 * (1. - length(page() - vec2(-.5, .6)) * .6);
    return vec4(srgb(mix(wall, c, cover(m, px * 1.3))), 1.);
  }`,

  /* Thread: a knit ground, and the mark sewn into it. */
  thread: `
  vec2 knit(vec2 p, out float hgt){                       // stocking stitch: columns of Vs
    vec2 q = p; q.x = abs(fract(q.x) - .5); float y = p.y + q.x * 1.15; float f = fract(y) - .5;
    float d = abs(f) * 1.02; float s = smoothstep(.5, .12, d) * smoothstep(.0, .07, .5 - q.x) * smoothstep(-.02, .1, q.x);
    hgt = s; return vec2(f, q.x);
  }
  vec4 look(){
    vec2 p = page(), m = toMark(p); float px = unit() / uZ;
    float hg; vec2 kp = p * vec2(15., 19.) * uK.x; vec2 kv = knit(kp, hg);
    float fuzz = noise(p * 150. * uK.x) * .5 + noise(p * vec2(360., 90.) * uK.x) * .5;
    vec3 wool = lin(uA) * (.34 + .78 * hg) * (.82 + .36 * fuzz);
    wool += lin(uA) * .16 * hg * clamp(-kv.x * 3., 0., 1.);
    // Each petal is sewn along its own slant, so they catch the light in turn.
    float a = atan(m.x, m.y), sec = TAU / max(uN, 1.), id = floor(a / sec + .5);
    float slant = uN > 1.5 ? -id * sec + .72 : .9;
    vec2 q = rot(slant) * m;
    float pitch = uW * .115 + .0035;
    float row = q.y / pitch, ri = floor(row), rf = fract(row) - .5;
    float along = q.x / (uW * 1.5) + hash(vec2(ri, 3.)) * .9;
    float rag = (hash(vec2(ri, id + 9.)) - .5) * uW * .1;     // the edge is never perfectly straight
    float ed = edge(m) + rag;
    float cov = clamp(.5 - ed / max(px, .002), 0., 1.);
    float h = hump(m);
    float rd = sqrt(max(1. - rf * rf * 3.6, 0.));
    float lay = .5 + .5 * cos((fract(along) - .5) * TAU);      // each stitch dips where it enters
    vec2 dir = rot(-slant) * vec2(1., 0.); dir = rot(uR) * dir;
    vec3 L = normalize(vec3(-.5 + uPt.x * .6, .7 + uPt.y * .5, .7));
    float tl = dot(dir, L.xy), sheen = pow(sqrt(max(1. - tl * tl, 0.)), 14.);
    float bulge = clamp((edge(m - rot(-uR) * L.xy * uW * .3) - edge(m + rot(-uR) * L.xy * uW * .3)) / uW, -1., 1.);
    vec3 th = lin(uF) * (.36 + .5 * rd) * (.84 + .16 * lay) * (.86 + .28 * hash(vec2(ri, floor(along))));
    th *= 1. + bulge * .42;
    th += mix(lin(uF), vec3(1.), .35) * sheen * rd * (.16 + .16 * lay);
    th *= mix(.62, 1., smoothstep(0., .42, h));
    float sh = smoothstep(-3.4, -.6, ink(m + rot(-uR) * vec2(-.018, .03)));
    wool *= 1. - .55 * sh;
    return vec4(srgb(mix(wool, th, cov)), 1.);
  }`,

  /* Pattern: one tile, turning in a wave across the wall. */
  tile: `vec4 look(){
    vec2 p = page() * uK.x + uO; float px = unit() * uK.x / .43;
    vec2 id = floor(p), f = fract(p) - .5;
    float odd = mod(id.x + id.y, 2.);
    float when = uBeat * .5 - length(id + .5) * .09 - .0;
    float k = fract(when), st = floor(when) + (1. - pow(1. - clamp(k * 2.2, 0., 1.), 4.));
    float step_ = TAU / max(uN, 1.) * .5;
    vec2 m = rot(-(st * step_ * (odd > .5 ? -1. : 1.) + odd * step_)) * f / .43;
    float c = cover(m, px);
    vec3 bg = odd > .5 ? uA : uF, fg = odd > .5 ? uF : uA;
    if (uK.y > .5) { bg = uA; fg = odd > .5 ? uF : uC; }
    return vec4(mix(bg, fg, c), 1.);
  }`,

  /* Print: two inks, overprinted. Where copies overlap, they mix. */
  print: `vec4 look(){
    vec2 p = page(), hs = uRes / min(uRes.x, uRes.y); float px = unit() / uZ;
    vec2 m = toMark(p), q = m / NR * .5 + .5;
    vec4 pr = texture(uPar, q); if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) pr = vec4(0.);
    float once = clamp(pr.a * 8., 0., 1.), odd = pr.r;
    vec3 paper = uA * (1. - .035 * noise(p * 260.)) ;
    float grain = smoothstep(.0, .5, noise(p * 340. / max(uDpr, 1.) * uDpr) + .34);
    vec3 both = uD;
    vec3 c = mix(paper, mix(both, uF, odd), once * mix(1., grain, .22));
    float mg = .1, w = (hs.x - mg) * 2., cap = min(uK.x, uK.x * w / wide(uK.x));
    c = mix(c, uD, name_(p, vec2(-hs.x + mg, -hs.y + mg * 1.25), cap));
    float fh = min(uK.z, w * uS2.y / uS2.x);
    c = mix(c, uD, word(uFine, uS2, p, vec2(-hs.x + mg, hs.y - mg * .9 - fh), fh));
    return vec4(c, 1.);
  }`,

  /* Card: two cards in the hand, one struck without ink. */
  card: `
  float bump(vec2 q, float z){ vec2 m = q / z; return smoothstep(uW * .55, -uW * .55, edge(m)); }
  vec4 one(vec3 ro, vec3 rd, vec3 c, vec3 ang, float face, inout vec3 col){
    float cx = cos(ang.x), sx = sin(ang.x), cy = cos(ang.y), sy = sin(ang.y);
    mat3 R = mat3(cos(ang.z), sin(ang.z), 0, -sin(ang.z), cos(ang.z), 0, 0, 0, 1) * mat3(cy, 0, -sy, 0, 1, 0, sy, 0, cy) * mat3(1, 0, 0, 0, cx, sx, 0, -sx, cx);
    vec3 u = R[0], v = R[1], n = R[2];
    vec2 hs = vec2(.88, .53);
    // the shadow it throws on the table, softer the higher it floats
    vec3 L = normalize(vec3(-.5 + uPt.x * .5, .8 + uPt.y * .4, 1.3));
    float tb = (-.55 - ro.z) / rd.z; vec3 g = ro + rd * tb; vec3 gc = g + L * ((c.z + .55) / L.z) - c;
    vec2 s = abs(vec2(dot(gc, u), dot(gc, v))) - hs; float sd = length(max(s, 0.)) + min(max(s.x, s.y), 0.);
    col *= 1. - .42 * (1. - smoothstep(-.16, .22, sd));
    float t = dot(c - ro, n) / dot(rd, n); vec3 h = ro + rd * t - c; vec2 q = vec2(dot(h, u), dot(h, v));
    vec2 a = abs(q) - hs; float ed = max(a.x, a.y), aa = fwidth(ed);
    float cov = clamp(.5 - ed / aa, 0., 1.);
    float px = fwidth(q.x) + fwidth(q.y);
    vec3 base = face > .5 ? lin(uD) : lin(uC);
    float tooth = fbm(q * 46.) - .5;
    vec2 gr = vec2(noise(q * 190. + 3.) - .5, noise(q * 190. + 40.) - .5) * .05;
    float ink_ = 0.;
    if (face < .5) {                                            // blind: the paper only
      float z = .36, e = .004; vec2 mq = q - vec2(.0, .0);
      gr += vec2(bump(mq + vec2(e, 0), z) - bump(mq - vec2(e, 0), z), bump(mq + vec2(0, e), z) - bump(mq - vec2(0, e), z)) * .62;
    } else {                                                     // the other side: the name, and the mark running off the edge
      float hc = min(.15, .15 * .84 / wide(.15)), wt = name_(q, vec2(-hs.x + .1, hs.y - .1 - hc), hc);
      vec2 mq = (q - vec2(.7, .02)) / .62;
      ink_ = max(wt, cover(rot(.3) * mq, px / .62));
    }
    vec3 nn = normalize(n + u * -gr.x + v * -gr.y);
    float dif = max(dot(nn, L), 0.), hv = pow(max(dot(nn, normalize(L + vec3(0, 0, 1))), 0.), 38.);
    vec3 lit = base * (.3 + .92 * dif) * (1. + tooth * .07) + vec3(1.) * hv * .035;
    vec3 fo = lin(uF); float gl = pow(max(dot(normalize(n + vec3(gr * .4, 0.)), normalize(L + vec3(0, 0, 1))), 0.), 9.);
    lit = mix(lit, fo * (.42 + .75 * dif) + mix(fo, vec3(1.), .6) * gl * .5, ink_);
    // the edge of the sheet
    lit *= 1. - .16 * smoothstep(-aa * 2.5, 0., ed);
    col = mix(col, lit, cov);
    return vec4(0.);
  }
  vec4 look(){
    vec2 p = page() / uZ; vec3 ro = vec3(0, 0, 4.2), rd = normalize(vec3(p / 3.5, -1.));
    vec3 col = lin(uA) * (1. - .1 * length(p * .5 - vec2(-.4, .5)));
    float sw = sin(uT * .7), s2 = cos(uT * .55);
    vec2 pt = uPt * .3;
    one(ro, rd, vec3(uK.x * -.3 + .1, .32 + uK.x * .12, -.18), vec3(.18 + s2 * .05 - pt.y, -.2 + sw * .07 + pt.x, .16 + uK.x * .18), 1., col);
    one(ro, rd, vec3(-.08 + uK.x * .3, -.3 - uK.x * .1, .12), vec3(.1 + sw * .06 - pt.y, .16 + s2 * .08 + pt.x, -.12 - uK.x * .2), 0., col);
    return vec4(srgb(col), 1.);
  }`,

  /* Flip-dots: a board of discs, each turning over on its own pin. */
  flip: `
  float s_(){ return uK.w; }
  float show(vec2 c, float t){                                  // what the board is asked to show, at one disc
    vec2 hs = uRes / min(uRes.x, uRes.y);
    if (uK.y < .5) return step(edge(rot(-t * uK.x) * c / uZ), 0.);
    float h = uK.z, w = wide(h), gap = h * .75, L = w + h * 1.5 + gap * 2.;
    float x = mod(c.x + hs.x + floor(t * uK.x / s_()) * s_(), L);
    float a = name_(vec2(x, c.y + h * .5), vec2(0.), h);
    vec2 m = vec2(x - w - gap - h * .75, c.y) / (h * .75);
    return step(.42, max(a, step(edge(m), 0.)));
  }
  vec4 look(){
    vec2 p = page(); float s = uK.w;
    vec2 id = floor(p / s) + .5, f = p / s - id, c = id * s;
    float rate = 9., t = uT, hd = hash(id) * .55;
    float tk = floor(t * rate - hd), ph = clamp((t * rate - hd - tk) * 1.5, 0., 1.);
    float b = show(c, tk / rate), a = show(c, (tk - 1.) / rate);
    float ang = mix(a, b, ph * ph * (3. - 2. * ph)) * PI;        // 0: dark side out, π: bright side
    float side = cos(ang), k = max(abs(side), .06);
    vec2 d = rot(PI * .25) * f; d.x /= k;
    float r = length(d), aa = fwidth(p.x) / s * 1.4 / k;
    float disc = 1. - smoothstep(.44 - aa, .44, r);
    vec3 on = lin(uF), off = lin(uD) * .55 + .012;
    vec3 face = side < 0. ? on : off;
    float gl = dot(normalize(vec2(-1., 1.)), f) * .5 + .5;
    face *= .8 + .34 * gl + (1. - k) * .55;
    face += (side < 0. ? .05 : .022) * smoothstep(.36, .43, r) * smoothstep(.3, .9, gl);
    vec3 board = lin(uD) * .22 + .004;
    board *= 1. - .5 * smoothstep(.5, .36, length(f - vec2(.05, -.06)));
    float v = 1. - .22 * dot(p, p) / dot(uRes, uRes) * min(uRes.x, uRes.y) * min(uRes.x, uRes.y) ;
    return vec4(srgb(mix(board, face, disc) * v), 1.);
  }`,

  /* Cloth: a flag close to, with the wind along it. */
  cloth: `
  float wave(vec2 p){ float t = uT * 1.25; vec2 q = rot(.42) * p;
    float a = sin(q.x * 2.9 - t * 1.5 + .8 * sin(q.y * 1.4 + t * .4)), b = sin(q.x * 6.1 - t * 2.3 + q.y * 1.7 + 1.3 * sin(q.y * 1.1 - t * .3)), d = sin(q.x * 13. + q.y * 4.6 - t * 3.4 + 2. * a);
    return .17 * a + .075 * b * (.7 + .3 * a) + .012 * d; }
  vec4 look(){
    vec2 p = page(); float e = .01;
    vec2 g = vec2(wave(p + vec2(e, 0)) - wave(p - vec2(e, 0)), wave(p + vec2(0, e)) - wave(p - vec2(0, e))) / (2. * e);
    vec2 q = p + g * .065;                                         // the cloth gathers where it slopes, but never folds over itself
    vec2 m = toMark(q); float px = length(vec2(dFdx(m.x), dFdy(m.x))) + 1e-4;
    vec3 base = mix(lin(uA), lin(uF), cover(m, px * 1.2));
    vec2 th = q * 210.; float weave = .5 + .25 * sin(th.x * PI) * sin(th.y * PI) + .12 * (noise(q * vec2(40., 420.)) + noise(q * vec2(420., 40.)));
    float fine = smoothstep(.6, .15, fwidth(th.x));
    vec3 n = normalize(vec3(-g * .95, 1.)), L = normalize(vec3(-.62 + uPt.x * .4, .58 + uPt.y * .3, .72));
    float dif = dot(n, L), back = pow(clamp(dot(n, normalize(vec3(.7, -.5, .5))), 0., 1.), 3.);
    vec3 c = base * (.12 + 1.12 * smoothstep(-.12, 1.02, dif)) * mix(1., .84 + .3 * weave, fine);
    c += base * back * .12 + mix(base, vec3(1.), .5) * pow(max(dot(n, normalize(L + vec3(0, 0, 1))), 0.), 22.) * .09;
    return vec4(srgb(c), 1.);
  }`,

  /* Name: the mark and the word, on paper. */
  name: `vec4 look(){
    vec2 p = page(), hs = uRes / min(uRes.x, uRes.y); float px = unit();
    float h = uK.x, mk = h * uK.z, gap = h * .42;
    float full = mk * 2. + gap + wide(h), s = min(1., (hs.x * 2. - .3) / full); h *= s; mk *= s; gap *= s; full *= s;
    float x = -full * .5;
    vec2 m = rot(-uR) * (p - vec2(x + mk, 0.)) / (mk * max(uK.w, .001));
    float c = uK.w > .001 ? cover(m, px / (mk * uK.w)) : 0.;
    float x0 = x + mk * 2. + gap, w = name_(p, vec2(x0, -h * .5), h) * step((p.x - x0) / wide(h), uK.y);
    return vec4(mix(uA, uF, max(c, w)), 1.);
  }`,

  /* The page of sketches: everything already laid out in one field. */
  sketch: `vec4 look(){ float f = texture(uNear, vUv).r, e = exp(-EDGE), v = log(max(f, 1e-4)); float aa = max(fwidth(v), 1e-3);
    float c = clamp(.5 + (v + EDGE) / aa, 0., 1.); return vec4(mix(uA, uF, c * uK.x), 1.); }`,
};

const QUAD = `#version 300 es
in vec2 a; out vec2 vUv; void main(){ vUv = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }`;
// One soft dot of the line. aD: when it is laid down, and how strong it is.
const DOT_V = `#version 300 es
in vec2 a; in vec4 aP; in vec2 aD; uniform vec4 uView; uniform float uGrow, uMode; out vec2 q; out float amp;
void main(){ q = a * 3.; float on = clamp((uGrow - aD.x) * 14., 0., 1.); amp = aD.y * on; float r = uMode > .5 ? 2.6 : aP.z * 3.;
  gl_Position = vec4((aP.xy + a * r) * uView.xy + uView.zw, 0., 1.); if (on <= 0.) gl_Position = vec4(2., 2., 2., 1.); if (uMode > .5) { q = a * 2.6; } }`;
const DOT_F = `#version 300 es
precision highp float; in vec2 q; in float amp; uniform float uMode; out vec4 o;
void main(){ if (uMode > .5) { o = vec4(max(1. - length(q) / 2.6, 0.), 0., 0., 1.); return; } float f = max(exp(-dot(q, q)) - 1.234e-4, 0.) * amp; o = vec4(f, 0., 0., 1.); }`;
const OVER_F = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uNear; out vec4 o;
void main(){ float v = log(max(texture(uNear, vUv).r, 1e-4)); float c = clamp(.5 + (v + ${EDGE.toFixed(5)}) / max(fwidth(v), 1e-3), 0., 1.); o = vec4(vec3(c), c / 8.); }`;

export function createPaint(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
  gl.getExtension('EXT_float_blend');

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const flat = gl.createVertexArray();
  gl.bindVertexArray(flat);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  // Dots, one instance each
  const dots = gl.createBuffer(), dotted = gl.createVertexArray();
  gl.bindVertexArray(dotted);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, dots);
  [[1, 4, 0], [2, 2, 16]].forEach(([at, n, off]) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 24, off); gl.vertexAttribDivisor(at, 1); });
  gl.bindVertexArray(null);

  // Programs are all sent off at once and only asked about when first needed,
  // so they compile side by side while the line is still being drawn.
  function begin(vs, fs) {
    const p = gl.createProgram();
    const sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
    ['a', 'aP', 'aD'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    return { p, sh, u: null };
  }
  function ready(pr) {
    if (pr.u) return pr;
    if (!gl.getProgramParameter(pr.p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr.p) + pr.sh.map((s) => gl.getShaderInfoLog(s)).join('\n'));
    pr.u = {};
    const n = gl.getProgramParameter(pr.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(pr.p, i); pr.u[a.name] = gl.getUniformLocation(pr.p, a.name); }
    return pr;
  }
  const looks = {};
  Object.keys(LOOKS).forEach((k) => { looks[k] = begin(QUAD, HEAD + LOOKS[k]); });
  const dotP = begin(DOT_V, DOT_F), overP = begin(QUAD, OVER_F);

  function target(w, h, fmt) {
    const tex = gl.createTexture(), fb = gl.createFramebuffer();
    const t = { tex, fb, w: 0, h: 0, size(nw, nh) {
      if (nw === t.w && nh === t.h) return t;
      t.w = nw; t.h = nh;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (fmt === 'half') gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, nw, nh, 0, gl.RED, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, nw, nh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return t;
    } };
    return t.size(w, h);
  }
  const NEAR = Math.min(1536, gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const near = target(NEAR, NEAR, 'half'), far = target(192, 192, 'half'), par = target(1024, 1024, 'byte'), tmp = target(1024, 1024, 'half'), page = target(4, 4, 'half');
  let nearTex = near.tex;

  /* ---------- laying the line down ---------- */
  // Dots along each copy, close enough together to read as one stroke. The
  // ends run on a touch, so they come out as round as the middle.
  function dotsOf(line, mk, gap = 0.42, delay = () => 0, view = null) {
    const s = mk.w * SOFT, want = s * gap, n = Math.max(12, Math.ceil((line.length * mk.k) / want)), P = line.pts, out = [];
    const amp = ((line.length * mk.k) / n) / (Math.sqrt(Math.PI) * s), ext = Math.round((0.5 * mk.w * n) / (line.length * mk.k));
    const e0 = P[0], e1 = P[P.length - 1], d0 = P[3], d1 = P[P.length - 4], per = line.length / (P.length - 1);
    mk.copies.forEach((m, c) => {
      for (let i = -ext; i <= n + ext; i++) {
        const f = (i / n) * (P.length - 1);
        let p;
        if (f < 0) p = [e0[0] + ((e0[0] - d0[0]) / (3 * per)) * -f * per, e0[1] + ((e0[1] - d0[1]) / (3 * per)) * -f * per];
        else if (f > P.length - 1) { const o = (f - P.length + 1) / 3; p = [e1[0] + (e1[0] - d1[0]) * o, e1[1] + (e1[1] - d1[1]) * o]; }
        else { const a = Math.min(P.length - 2, Math.floor(f)), t = f - a; p = [P[a][0] + (P[a + 1][0] - P[a][0]) * t, P[a][1] + (P[a + 1][1] - P[a][1]) * t]; }
        const q = apply(m, p);
        if (view) { q[0] = q[0] * view[0] + view[1]; q[1] = q[1] * view[0] + view[2]; }
        out.push(q[0], q[1], view ? s * view[0] : s, 0, delay(clamp(i / n, 0, 1), c), amp);
      }
    });
    return out;
  }
  function lay(data) {
    gl.bindBuffer(gl.ARRAY_BUFFER, dots);
    gl.bufferData(gl.ARRAY_BUFFER, data instanceof Float32Array ? data : new Float32Array(data), gl.DYNAMIC_DRAW);
    return data.length / 6;
  }
  function stamp(t, from, count, { view = [1, 1, 0, 0], grow = 99, mode = 0, clear = true } = {}) {
    const pr = ready(dotP);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.viewport(0, 0, t.w, t.h);
    gl.disable(gl.SCISSOR_TEST);
    if (clear) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.useProgram(pr.p);
    gl.uniform4fv(pr.u.uView, view);
    gl.uniform1f(pr.u.uGrow, grow);
    gl.uniform1f(pr.u.uMode, mode);
    gl.enable(gl.BLEND);
    gl.blendEquation(mode ? gl.MAX : gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(dotted);
    gl.bindBuffer(gl.ARRAY_BUFFER, dots);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, from * 24);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 24, from * 24 + 16);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }
  let count = 0, laid = null;
  // quick: fewer dots, for a mark that is still moving.
  function bake(line, mk, { quick = false, delay, grow = 99 } = {}) {
    const d = dotsOf(line, mk, quick ? 0.6 : 0.42, delay);
    count = lay(d);
    laid = mk;
    stamp(near, 0, count, { view: [1 / NR, 1 / NR, 0, 0], grow });
    // The far field only needs a rough line.
    const every = Math.max(1, Math.floor(count / 900)), rough = [];
    for (let i = 0; i < d.length; i += 6 * every) for (let j = 0; j < 6; j++) rough.push(d[i + j]);
    stamp(far, 0, lay(rough), { view: [1 / FR, 1 / FR, 0, 0], mode: 1 });
    lay(d);
    // Overprint: each copy on its own, then laid over the others.
    const per = count / mk.copies.length, o = ready(overP);
    gl.bindFramebuffer(gl.FRAMEBUFFER, par.fb);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    mk.copies.forEach((_, c) => {
      stamp(tmp, c * per, per, { view: [1 / NR, 1 / NR, 0, 0] });
      gl.bindFramebuffer(gl.FRAMEBUFFER, par.fb);
      gl.viewport(0, 0, par.w, par.h);
      gl.useProgram(o.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tmp.tex); gl.uniform1i(o.u.uNear, 0);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE_MINUS_DST_COLOR, gl.ONE_MINUS_SRC_COLOR, gl.ONE, gl.ONE);
      gl.bindVertexArray(flat);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.BLEND);
    });
    gl.bindVertexArray(null);
  }
  const grow = (g) => stamp(near, 0, count, { view: [1 / NR, 1 / NR, 0, 0], grow: g });

  /* The page of sketches, laid out in pixels of the canvas. */
  let pageCount = 0;
  function layPage(list) { const all = []; list.forEach((d) => { for (let i = 0; i < d.length; i++) all.push(d[i]); }); pageCount = lay(new Float32Array(all)); }
  function growPage(w, h, g) {
    page.size(Math.max(4, Math.round(canvas.width)), Math.max(4, Math.round(canvas.height)));
    stamp(page, 0, pageCount, { view: [2 / w, 2 / h, -1, -1], grow: g });
  }
  // How each sketch turned out: read back small, one square each.
  function readPage(w, h, tw, th) {
    const small = target(tw, th, 'half'), bytes = target(tw, th, 'byte'), o = ready(overP), px = new Uint8Array(tw * th * 4);
    stamp(small, 0, pageCount, { view: [2 / w, 2 / h, -1, -1] });
    gl.bindFramebuffer(gl.FRAMEBUFFER, bytes.fb);
    gl.viewport(0, 0, tw, th);
    gl.useProgram(o.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, small.tex); gl.uniform1i(o.u.uNear, 0);
    gl.bindVertexArray(flat); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null);
    gl.readPixels(0, 0, tw, th, gl.RGBA, gl.UNSIGNED_BYTE, px);
    [small, bytes].forEach((t) => { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); });
    return px;
  }

  /* ---------- lettering ---------- */
  function texture(source, old) {
    const t = old || gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    return t;
  }
  const blank = document.createElement('canvas');
  blank.width = blank.height = 2;
  const none = texture(blank);

  /* ---------- drawing ---------- */
  let screen = null;                                   // null: the canvas; or a target, for a file
  const size = () => (screen ? [screen.w, screen.h] : [canvas.width, canvas.height]);
  function clear(c) {
    const [w, h] = size();
    gl.bindFramebuffer(gl.FRAMEBUFFER, screen ? screen.fb : null);
    gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, w, h);
    gl.clearColor(c[0], c[1], c[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  // rect: x, y, w, h in canvas pixels, y down.
  function draw(id, rect, v) {
    const pr = ready(looks[id]), [, H] = size();
    const x = Math.round(rect[0]), y = Math.round(rect[1]), w = Math.round(rect[0] + rect[2]) - x, h = Math.round(rect[1] + rect[3]) - y;
    if (w < 1 || h < 1) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, screen ? screen.fb : null);
    gl.viewport(x, H - y - h, w, h);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x, H - y - h, w, h);
    gl.useProgram(pr.p);
    const u = pr.u, f1 = (n, a) => { if (u[n]) gl.uniform1f(u[n], a); }, f2 = (n, a) => { if (u[n]) gl.uniform2f(u[n], a[0], a[1]); }, f3 = (n, a) => { if (u[n]) gl.uniform3f(u[n], a[0], a[1], a[2]); };
    f2('uRes', [w, h]); f2('uPt', v.pt || [0, 0]); f2('uO', v.at || [0, 0]);
    f1('uT', v.t || 0); f1('uBeat', v.beat || 0); f1('uW', v.w || (laid ? laid.w : 0.08)); f1('uZ', v.zoom || 0.72); f1('uR', v.turn || 0);
    f1('uN', laid ? laid.n : 1); f1('uWipe', v.wipe === undefined ? -1 : v.wipe); f1('uDpr', v.dpr || 1);
    if (u.uK) gl.uniform4fv(u.uK, v.k || [1, 1, 1, 1]);
    f3('uA', v.a); f3('uF', v.f); f3('uC', v.c || v.f); f3('uD', v.d || v.f);
    f2('uS1', v.word ? v.word.size : [1, 1]); f2('uM', v.word ? v.word.box : [1, 0]); f2('uS2', v.fine ? v.fine.size : [1, 1]);
    [['uNear', v.page ? page.tex : nearTex], ['uFar', far.tex], ['uPar', par.tex], ['uTxt', v.word ? v.word.tex : none], ['uFine', v.fine ? v.fine.tex : none]].forEach(([n, t], i) => {
      if (!u[n]) return;
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i);
    });
    const see = v.wipe !== undefined;
    if (see) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    gl.bindVertexArray(flat);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
    if (see) gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
  }
  // Draw into a picture instead of the screen, and hand it back as a canvas.
  function picture(w, h, paint) {
    const t = target(w, h, 'byte'), px = new Uint8Array(w * h * 4);
    screen = t;
    try { paint(); } finally { screen = null; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb);
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = w; c.height = h;
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    g.putImageData(img, 0, 0);
    return c;
  }
  return { gl, bake, grow, dotsOf, layPage, growPage, readPage, texture, clear, draw, picture, get lost() { return gl.isContextLost(); } };
}
