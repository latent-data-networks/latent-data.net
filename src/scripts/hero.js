// Hero: the line lifts into a flock of birds that fly as agents: each bird steers by its nearest neighbours, and the
// flock heads out to the far distance over London rooftops, back to the very front of the screen, and home to the line,
// all within five seconds. Three rooftop planes sit at their own depths, softened by blur and haze, and move
// with a slow camera drift and the pointer; birds further away than the near rooftops pass behind them.
// Ported from the Hero Lab with its values fixed. The rooftops are drawn stand-ins until photos replace them (WP-02 W-03.4).
// The line is real text throughout. Reduced motion, no WebGL2 or any failure leaves the typeset line and a still scene.

import foreUrl from '../assets/rooftop-fore.webp?url';
// The foreground: the building's rooftop photograph, loaded once.
const foreImg = new Image();
foreImg.src = foreUrl;

const V = {
  lift: 0.5, settle: 4.3, end: 5.0, zFar: 3200, front: 620, near: 700, rise: 0.32, drift: 0.18, yaw: 0.9, roll: 0.9, stagger: 0.35,
  width: 0.3, height: 0.12, depth: 130, fold: 64, breath: 0.14, size: 7, flash: 0.9, stiff: 34, damp: 0.55,
  focal: 900, farZ: 2600, midZ: 700, foreZ: -420, foreHeight: 0.46, foreShow: 0.30, split: 900,
  camDrift: 60, camSpeed: 0.22, pointer: 50, blurFar: 1.5, blurMid: 1.5, blurFore: 5, haze: 0.62,
};
const DT = 1 / 60;
const OVER = 0.12; // each rooftop plane is drawn wider than the hero, so the camera can move without showing its edge
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const toRgb = (c) => (c.match(/[\d.]+/g) || ['0', '0', '0']).slice(0, 3).map(Number);
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;

// ---------- the rooftop stand-ins: terraced roofs with chimney stacks, and a distant skyline
function roofs(c, w, h, base, top, unit, seed, colour) {
  const r = seeded(seed); c.fillStyle = colour; c.beginPath(); c.moveTo(0, h);
  let x = 0;
  while (x < w) {
    const bw = unit * (1.4 + r() * 2.6), y = h - (base + (top - base) * r()), kind = r();
    c.lineTo(x, y);
    if (kind < 0.45) { c.lineTo(x + bw * 0.5, y - unit * (0.5 + r() * 0.6)); c.lineTo(x + bw, y); }
    else if (kind < 0.7) { c.lineTo(x + bw * 0.15, y - unit * 0.35); c.lineTo(x + bw * 0.85, y - unit * 0.35); c.lineTo(x + bw, y); }
    else c.lineTo(x + bw, y);
    x += bw;
  }
  c.lineTo(w, h); c.closePath(); c.fill();
  for (let i = 0, n = Math.round(w / (unit * 2.2)); i < n; i++) {
    const cx = r() * w, sw = unit * (0.35 + r() * 0.5), sh = unit * (0.7 + r() * 1.1), y = h - base - (top - base) * r() * 0.8 - sh;
    c.fillRect(cx, y, sw, sh + unit);
    const pots = 1 + Math.floor(r() * 4), pw = sw / (pots * 1.6);
    for (let p = 0; p < pots; p++) c.fillRect(cx + sw * 0.1 + p * pw * 1.5, y - unit * 0.28, pw, unit * 0.3);
  }
}
function skyline(c, w, h, u, colour) {
  c.fillStyle = colour;
  const gy = h - u * 2.2;
  for (const [sx, sh] of [[0.2, 5.5], [0.34, 4.2], [0.79, 4.8], [0.9, 3.6]]) {
    const x = w * sx; c.fillRect(x - u * 0.35, gy - u * (sh - 1.5), u * 0.7, u * (sh - 1.5) + u);
    c.beginPath(); c.moveTo(x - u * 0.35, gy - u * (sh - 1.5)); c.lineTo(x, gy - u * (sh + 0.8)); c.lineTo(x + u * 0.35, gy - u * (sh - 1.5)); c.fill();
  }
  c.beginPath(); c.moveTo(w * 0.7 - u * 1.4, gy); c.lineTo(w * 0.7, gy - u * 14); c.lineTo(w * 0.7 + u * 1.4, gy); c.fill();
  shard = { x: w * 0.7, gy, top: gy - u * 14, half: u * 1.4 };
}
// ---------- the Shard's Christmas lights: the top 20 storeys (800 ft to 1,016 ft of 1,016 ft) lit in colour.
// During the flight they run a short sequence of stripes, sparkles and a colour sweep, as the real display does with
// its beams, stripes and sparkles; no storey changes more than 2.5 times a second. Before and after, and with reduced
// motion, they hold still in four blocks of five storeys.
const XMAS = [[200, 36, 44], [34, 128, 72], [232, 176, 56], [255, 236, 196]]; // red, green, gold, warm white
const STOREYS = 20, LIT = 1 - 800 / 1016;
let shard = null, farLit = null;
function storeyColour(k, t) {
  if (t === null) return XMAS[Math.floor(k / 5)];
  if (t < 1.8) return XMAS[(((Math.floor((k - t * 6) / 3)) % 4) + 4) % 4];
  if (t < 3.4) { const slot = Math.floor(t * 2.5), h = Math.sin((k + 1) * 12.9898 + slot * 78.233) * 43758.5453; return h - Math.floor(h) < 0.25 ? XMAS[3] : XMAS[Math.floor(k / 5) % 2]; }
  const p = Math.min(2.999, ((t - 3.4) / 1.6) * 3), a = XMAS[Math.floor(p)], b = XMAS[(Math.floor(p) + 1) % 3], f = p - Math.floor(p);
  return a.map((v, i) => v + (b[i] - v) * f);
}
function shardLights(t) {
  if (!farLit || !shard) return;
  const { c, dpr, lift, col } = farLit, { x, gy, top, half } = shard, hs = gy - top, y0 = top + hs * LIT, s = (y0 - top) / STOREYS;
  c.save(); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.translate(0, -lift);
  c.beginPath(); c.moveTo(x - half * LIT, y0); c.lineTo(x, top); c.lineTo(x + half * LIT, y0); c.closePath(); c.clip();
  c.clearRect(x - half, top - 1, half * 2, y0 - top + 2); c.fillStyle = col; c.fillRect(x - half, top - 1, half * 2, y0 - top + 2);
  for (let k = 0; k < STOREYS; k++) { const [r, g, b] = storeyColour(k, t); c.fillStyle = `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},0.92)`; c.fillRect(x - half, y0 - (k + 1) * s - 0.2, half * 2, s + 0.4); }
  c.restore();
}
function drawLayers(L, W, H, ink, stock) {
  const dpr = Math.min(2, devicePixelRatio || 1), u = Math.max(7, H / 55);
  for (const k of ['far', 'mid', 'fore']) {
    // the foreground runs below the hero's bottom edge, so its blur fades out of sight rather than showing the plane behind
    const cv = L[k], w = W * (1 + OVER * 2), ch = k === 'fore' ? H + V.blurFore * 4 : H;
    cv.style.width = w + 'px'; cv.style.left = -W * OVER + 'px'; cv.style.height = ch + 'px';
    cv.width = Math.round(w * dpr); cv.height = Math.round(ch * dpr);
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, ch);
    if (k === 'far') { const col = mix(ink, stock, V.haze), lift = u * 6.5; c.save(); c.translate(0, -lift); skyline(c, w, H, u * 1.1, col); roofs(c, w, H, u * 2, u * 3.4, u * 0.9, 11, col); c.restore(); c.fillStyle = col; c.fillRect(0, H - lift - 1, w, lift + 1); farLit = { c, dpr, lift, col }; }
    if (k === 'mid') roofs(c, w, H, u * 4, u * 7.5, u * 2.1, 23, mix(ink, stock, V.haze * 0.35));
    if (k === 'fore') {
      if (foreImg.complete && foreImg.naturalWidth) {
        // In colour, its top V.foreShow of the hero high, its lower part running below the bottom edge. Where it is narrower
        // than the hero (wide screens) it starts at the hero's left edge, under the line; where wider (phones) it is centred,
        // so phones see the middle
        const ih = H * V.foreHeight, iw = ih * (foreImg.naturalWidth / foreImg.naturalHeight);
        c.drawImage(foreImg, iw < W ? W * OVER : (w - iw) / 2, H - H * V.foreShow, iw, ih);
      } else { const col = mix(ink, ink, 0); c.fillStyle = col; const x = w * 0.05; c.fillRect(x, H - u * 13, u * 9, u * 13); for (let p = 0; p < 4; p++) c.fillRect(x + u * 0.6 + p * u * 2.2, H - u * 15.2, u * 1.3, u * 2.4); roofs(c, w, H, u * 1.5, u * 3, u * 4, 41, col); c.fillRect(0, H - 1, w, ch - H + 1); }
    }
  }
  shardLights(null);
  L.far.style.filter = `blur(${V.blurFar}px)`; L.mid.style.filter = `blur(${V.blurMid}px)`; L.fore.style.filter = `blur(${V.blurFore}px)`;
}

// ---------- birds: WebGL2, one instanced draw per canvas; each canvas draws only the birds in its depth range
const vs = `#version 300 es
in vec2 corner;in vec3 pos;in vec3 vel;in float rnd;
uniform vec2 res;uniform float f;uniform float hold;uniform float size;uniform vec2 zr;uniform vec2 cam;uniform float flash;
out float vFlash;out float vA;out vec2 vUV;
void main(){if(pos.z<zr.x||pos.z>=zr.y){gl_Position=vec4(2.,2.,2.,1.);return;}
 float s=min(f/(f+pos.z),4.);vec2 c=res*.5;vec2 p=c+(pos.xy-c)*s+cam*(s-1.);
 vec2 dir=length(vel.xy)>1.?normalize(vel.xy):vec2(1.,0.);vec2 nrm=vec2(-dir.y,dir.x);
 float sz=mix(1.25,max(.7,size*s),1.-hold);
 vec2 q=corner*vec2(sz*1.15,sz*.42);vec2 w=p+dir*q.x+nrm*q.y;vUV=corner;
 float facing=dot(normalize(vec3(dir,.35)),normalize(vec3(-.58,-.58,.57)));
 vFlash=(1.-hold)*flash*smoothstep(.72,.92,facing*.5+.5+.12*sin(rnd*6.283+pos.x*.006));
 vA=mix(1.,clamp(.25+s*.9,.3,1.),1.-hold);
 gl_Position=vec4(w/res*2.-1.,0.,1.);gl_Position.y=-gl_Position.y;}`;
const fs = `#version 300 es
precision mediump float;in float vFlash;in float vA;in vec2 vUV;out vec4 o;
uniform vec3 ink;uniform vec3 foil;uniform vec3 bright;
void main(){float d=abs(vUV.y)+max(0.,vUV.x)*.9+max(0.,-vUV.x)*.35;if(d>1.)discard;
 vec3 c=mix(ink,mix(foil,bright,smoothstep(.75,1.,vFlash)),vFlash);o=vec4(c*vA,vA);}`;
function renderer(cv, colours) {
  const gl = cv.getContext('webgl2', { antialias: true, premultipliedAlpha: true, alpha: true });
  if (!gl) return null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x) || 'shader'); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) || 'link');
  gl.useProgram(pr); gl.bindVertexArray(gl.createVertexArray());
  const buf = (name, size, div) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); const l = gl.getAttribLocation(pr, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(l, div); return b; };
  buf('corner', 2, 0); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const bp = buf('pos', 3, 1), bv = buf('vel', 3, 1), br = buf('rnd', 1, 1);
  const u = (n) => gl.getUniformLocation(pr, n);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform3fv(u('ink'), colours.ink); gl.uniform3fv(u('foil'), colours.foil); gl.uniform3fv(u('bright'), colours.bright);
  return {
    setup(N, Rn, W, H, dpr) {
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); gl.viewport(0, 0, cv.width, cv.height);
      gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferData(gl.ARRAY_BUFFER, N * 12, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, bv); gl.bufferData(gl.ARRAY_BUFFER, N * 12, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, br); gl.bufferData(gl.ARRAY_BUFFER, Rn, gl.STATIC_DRAW);
      gl.uniform2f(u('res'), W, H); gl.uniform1f(u('f'), V.focal); gl.uniform1f(u('size'), V.size); gl.uniform1f(u('flash'), V.flash);
    },
    draw(N, X, Vel, hold, z0, z1, camx, camy) {
      gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferSubData(gl.ARRAY_BUFFER, 0, X);
      gl.bindBuffer(gl.ARRAY_BUFFER, bv); gl.bufferSubData(gl.ARRAY_BUFFER, 0, Vel);
      gl.uniform1f(u('hold'), hold); gl.uniform2f(u('zr'), z0, z1); gl.uniform2f(u('cam'), camx, camy);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N);
    },
    clear() { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); },
  };
}

export function startHero(hero, line) {
  const L = { far: hero.querySelector('[data-plane="far"]'), mid: hero.querySelector('[data-plane="mid"]'), fore: hero.querySelector('[data-plane="fore"]') };
  const cvFar = hero.querySelector('[data-birds="far"]'), cvNear = hero.querySelector('[data-birds="near"]');
  const probe = (name) => { const s = document.createElement('span'); s.style.color = `var(${name})`; hero.appendChild(s); const c = toRgb(getComputedStyle(s).color); s.remove(); return c; };
  const ink = probe('--ink'), stock = probe('--stock');
  const r0 = cvNear.getBoundingClientRect();
  drawLayers(L, r0.width, r0.height, ink, stock);
  if (!foreImg.complete) foreImg.decode().then(() => { const r = hero.getBoundingClientRect(); drawLayers(L, r.width, r.height, ink, stock); }).catch(() => {});
  const shift = (z) => V.focal / (V.focal + z) - 1;

  // camera: a slow drift and the pointer move each plane by its depth; the page plane stays still
  let px = 0, py = 0, cpx = 0, cpy = 0, camx = 0, camy = 0;
  hero.addEventListener('pointermove', (e) => { const r = hero.getBoundingClientRect(); px = ((e.clientX - r.left) / r.width - 0.5) * 2; py = ((e.clientY - r.top) / r.height - 0.5) * 2; wake(); });
  hero.addEventListener('pointerleave', () => { px = py = 0; wake(); });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function camera(now) {
    cpx += (px - cpx) * 0.06; cpy += (py - cpy) * 0.06;
    camx = (reduce ? 0 : Math.sin((now / 1000) * V.camSpeed) * V.camDrift) + cpx * V.pointer; camy = cpy * V.pointer * 0.4;
    for (const [k, z] of [['far', V.farZ], ['mid', V.midZ], ['fore', V.foreZ]]) L[k].style.transform = `translate3d(${camx * shift(z)}px,${camy * shift(z)}px,0)`;
  }
  let running = false, idleSince = 0, lightsOn = true, lightsStart = 0, lastLights = 0;
  function wake() { if (!running) { running = true; idleSince = 0; requestAnimationFrame(loop); } }
  if (reduce) {
    // no flight; the scene is still redrawn to the hero's new size on every resize, as below
    addEventListener('resize', () => { const r = cvNear.getBoundingClientRect(); drawLayers(L, r.width, r.height, ink, stock); });
    hero.dataset.hero = 'still';
    return;
  }

  // the lights run for as long as the page is open, and rest while the hero is off screen
  new IntersectionObserver(([e]) => { lightsOn = e.isIntersecting; if (lightsOn) wake(); }).observe(hero);

  // the flight
  const RF = (() => { try { return renderer(cvFar, { ink: ink.map((v) => v / 255), foil: probe('--foil-body').map((v) => v / 255), bright: probe('--foil-light').map((v) => v / 255) }); } catch (e) { return null; } })();
  const RN = (() => { try { return renderer(cvNear, { ink: ink.map((v) => v / 255), foil: probe('--foil-body').map((v) => v / 255), bright: probe('--foil-light').map((v) => v / 255) }); } catch (e) { return null; } })();
  let N = 0, T, X, Vel, R, home, W = r0.width, H = r0.height, simT = 0, start = 0, done = !(RF && RN);
  if (!done) {
    const rnd = seeded(7), s = 2, off = document.createElement('canvas'); off.width = Math.ceil(W * s); off.height = Math.ceil(H * s);
    const c = off.getContext('2d'), cs = getComputedStyle(line); c.scale(s, s);
    c.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; c.textBaseline = 'alphabetic';
    const node = line.firstChild, txt = node.textContent; let from = 0;
    for (const w of txt.split(' ')) { const k = txt.indexOf(w, from), rg = document.createRange(); rg.setStart(node, k); rg.setEnd(node, k + w.length); const b = rg.getBoundingClientRect(); c.fillText(w, b.left - r0.left, b.top - r0.top + b.height * 0.78); from = k + w.length; }
    const img = c.getImageData(0, 0, off.width, off.height).data, pts = [];
    for (let y = 0; y < off.height; y += 2.2) for (let x = 0; x < off.width; x += 2.2) { const xi = x | 0, yi = y | 0; if (img[(yi * off.width + xi) * 4 + 3] > 140) pts.push([xi / s, yi / s]); }
    for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
    N = Math.min(innerWidth < 600 ? 700 : innerWidth < 1100 ? 1100 : 1600, pts.length);
    T = new Float32Array(N * 3); X = new Float32Array(N * 3); Vel = new Float32Array(N * 3); R = new Float32Array(N * 4); home = new Float32Array(N * 3);
    const Rn = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      T[i * 3] = pts[i][0]; T[i * 3 + 1] = pts[i][1]; X[i * 3] = T[i * 3]; X[i * 3 + 1] = T[i * 3 + 1];
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, rr = Math.cbrt(rnd());
      home[i * 3] = Math.sqrt(1 - u * u) * Math.cos(a) * rr; home[i * 3 + 1] = Math.sqrt(1 - u * u) * Math.sin(a) * rr; home[i * 3 + 2] = u * rr;
      for (let k = 0; k < 4; k++) R[i * 4 + k] = rnd(); Rn[i] = R[i * 4];
    }
    const dpr = Math.min(2, devicePixelRatio || 1);
    RF.setup(N, Rn, W, H, dpr); RN.setup(N, Rn, W, H, dpr);
    if (!N) done = true;
  }
  // ---------- the flock: every bird is an agent. Each step it looks only at its nearest neighbours and steers by three
  // rules (keep apart, match their heading, stay with them), plus a pull towards where the flock is heading.
  // Nothing about the flock's shape is scripted; it emerges from the birds. Only the start and the landing are set:
  // birds leave from their letters, and when it is time to land each one steers to its own letter.
  const P = { radius: 90, sepR: 30, sep: 2.4, ali: 1.0, coh: 0.5, goal: 0.7, maxSpeed: 2600, cruise: 900, maxForce: 9000, nbr: 7, noise: 0.35 };
  const CELLS = 8192, cellStart = new Int32Array(CELLS + 1), cellOf = new Int32Array(N), order = new Int32Array(N);
  const hash = (x, y, z) => (((Math.floor(x / P.radius) * 73856093) ^ (Math.floor(y / P.radius) * 19349663) ^ (Math.floor(z / P.radius) * 83492791)) >>> 0) % CELLS;
  const goalAt = (t) => {
    // where the flock as a whole is heading: out to the far distance, then back to the very front of the screen
    const wave = Math.sin(2 * Math.PI * sm(V.lift + 0.2, V.settle - 0.1, t)), far = Math.max(wave, 0), front = Math.max(-wave, 0);
    return [W / 2 + Math.sin(t * 1.1 + 0.6) * W * V.drift * (1 - 0.7 * front), H * 0.45 - far * H * V.rise + Math.sin(t * 1.7) * H * 0.08 * (1 - front), far * V.zFar - front * V.front];
  };
  const noiseRnd = seeded(11);
  let launched = false;
  function step(t) {
    // the grid that lets each bird find its neighbours without checking every other bird
    cellStart.fill(0);
    for (let i = 0; i < N; i++) { const h = hash(X[i * 3], X[i * 3 + 1], X[i * 3 + 2]); cellOf[i] = h; cellStart[h + 1]++; }
    for (let c = 0; c < CELLS; c++) cellStart[c + 1] += cellStart[c];
    const fill = cellStart.slice(0, CELLS);
    for (let i = 0; i < N; i++) order[fill[cellOf[i]]++] = i;
    const g = goalAt(t);
    const land = sm(V.settle, V.end - 0.15, t); // 0 in flight, 1 on landing
    for (let i = 0; i < N; i++) {
      const o = i * 3, x = X[o], y = X[o + 1], z = X[o + 2];
      const release = V.lift + R[i * 4] * V.stagger;
      if (t < release) continue; // still part of the letter
      let sx = 0, sy = 0, sz = 0, ax = 0, ay = 0, az = 0, cx = 0, cy = 0, cz = 0, n = 0;
      const gx = Math.floor(x / P.radius), gy = Math.floor(y / P.radius), gz = Math.floor(z / P.radius);
      search: for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        const h = ((((gx + dx) * 73856093) ^ ((gy + dy) * 19349663) ^ ((gz + dz) * 83492791)) >>> 0) % CELLS;
        for (let k = cellStart[h]; k < cellStart[h + 1]; k++) {
          const j = order[k]; if (j === i) continue;
          const p = j * 3, ex = X[p] - x, ey = X[p + 1] - y, ez = X[p + 2] - z, d2 = ex * ex + ey * ey + ez * ez;
          if (d2 > P.radius * P.radius || d2 === 0) continue;
          const d = Math.sqrt(d2);
          if (d < P.sepR) { sx -= ex / d2; sy -= ey / d2; sz -= ez / d2; }
          ax += Vel[p]; ay += Vel[p + 1]; az += Vel[p + 2]; cx += ex; cy += ey; cz += ez;
          if (++n >= P.nbr) break search; // a bird attends to a handful of neighbours, as starlings do
        }
      }
      let fx = 0, fy = 0, fz = 0;
      const vx = Vel[o], vy = Vel[o + 1], vz = Vel[o + 2];
      if (n) {
        fx += sx * P.sepR * P.sep * P.maxForce * 0.05; fy += sy * P.sepR * P.sep * P.maxForce * 0.05; fz += sz * P.sepR * P.sep * P.maxForce * 0.05;
        fx += (ax / n - vx) * P.ali * 4; fy += (ay / n - vy) * P.ali * 4; fz += (az / n - vz) * P.ali * 4;
        fx += (cx / n) * P.coh * 8; fy += (cy / n) * P.coh * 8; fz += (cz / n) * P.coh * 8;
      }
      // the pull towards where the flock is heading, as a desired velocity
      // each bird heads for its own loose place in a wide, thin sheet around the flock's heading, so the flock spreads
      const spread = (1 + 0.6 * Math.sin(t * 1.3 + R[i * 4 + 1] * 6.283));
      const hx = g[0] + home[o] * W * V.width * spread - x, hy = g[1] + home[o + 1] * H * V.height * spread - y, hz = g[2] + home[o + 2] * V.depth * 2 - z, hd = Math.hypot(hx, hy, hz) || 1, want = Math.min(P.maxSpeed, P.cruise + hd * 1.6);
      fx += (hx / hd * want - vx) * P.goal * 3; fy += (hy / hd * want - vy) * P.goal * 3; fz += (hz / hd * want - vz) * P.goal * 3;
      // a little individual wander
      fx += (noiseRnd() - 0.5) * P.noise * P.maxForce; fy += (noiseRnd() - 0.5) * P.noise * P.maxForce; fz += (noiseRnd() - 0.5) * P.noise * P.maxForce;
      const fm = Math.hypot(fx, fy, fz); if (fm > P.maxForce) { const f = P.maxForce / fm; fx *= f; fy *= f; fz *= f; }
      // landing: each bird steers to its own letter, and the flock's rules fade out
      const k = 1400 * land * land, dmp = 2 * Math.sqrt(k + 1);
      fx = fx * (1 - land) + ((T[o] - x) * k - vx * dmp) * land;
      fy = fy * (1 - land) + ((T[o + 1] - y) * k - vy * dmp) * land;
      fz = fz * (1 - land) + ((0 - z) * k - vz * dmp) * land;
      Vel[o] += fx * DT; Vel[o + 1] += fy * DT; Vel[o + 2] += fz * DT;
      const sp = Math.hypot(Vel[o], Vel[o + 1], Vel[o + 2]); if (sp > P.maxSpeed) { const f = P.maxSpeed / sp; Vel[o] *= f; Vel[o + 1] *= f; Vel[o + 2] *= f; }
      X[o] += Vel[o] * DT; X[o + 1] += Vel[o + 1] * DT; X[o + 2] += Vel[o + 2] * DT;
      if (X[o + 2] < -V.near) { X[o + 2] = -V.near; if (Vel[o + 2] < 0) Vel[o + 2] = 0; }
      if (t >= V.end - 1e-6) { X[o] = T[o]; X[o + 1] = T[o + 1]; X[o + 2] = 0; Vel[o] = Vel[o + 1] = Vel[o + 2] = 0; }
    }
    if (!launched && t >= V.lift) launched = true;
  }
  function advance(time) {
    while (simT + DT <= time + 1e-9) { simT += DT; step(simT); }
  }
  function loop(now) {
    camera(now);
    // the Shard's lights cycle their sequence; redrawn at most 15 times a second
    if (lightsOn && now - lastLights > 66) { if (!lightsStart) lightsStart = now; shardLights(((now - lightsStart) / 1000) % V.end); lastLights = now; }
    if (!done) {
      if (!start) start = now;
      const t = Math.min((now - start) / 1000, V.end);
      advance(t);
      if (t >= V.lift && !line.classList.contains('hero-line-away')) { line.classList.add('hero-line-away'); cvFar.classList.add('on'); cvNear.classList.add('on'); }
      if (t >= V.end) { done = true; line.classList.remove('hero-line-away'); RF.clear(); RN.clear(); cvFar.classList.remove('on'); cvNear.classList.remove('on'); hero.dataset.hero = 'done'; }
      else if (t >= V.lift) {
        const hold = Math.max(1 - sm(V.lift, V.lift + 0.5, t), sm(V.settle, V.end - 0.1, t));
        RF.draw(N, X, Vel, hold, V.split, 1e9, camx, camy); RN.draw(N, X, Vel, hold, -1e9, V.split, camx, camy);
      }
    }
    // once the flight is over and the camera has settled on the pointer, drawing stops until the pointer moves again
    const settled = Math.abs(px - cpx) < 0.002 && Math.abs(py - cpy) < 0.002;
    if (done && settled && !lightsOn) { if (!idleSince) idleSince = now; if (now - idleSince > 6000) { running = false; return; } } else idleSince = 0;
    requestAnimationFrame(loop);
  }
  if (!done) hero.dataset.hero = 'playing'; else hero.dataset.hero = 'done';
  // a resize that changes only the height (a phone's address bar showing or hiding, or a window going full screen) leaves the flight running
  let lastWidth = innerWidth;
  // every resize redraws the scene to the hero's new size; only a change of width ends a flight in progress
  addEventListener('resize', () => {
    if (innerWidth !== lastWidth) { lastWidth = innerWidth; if (!done) { done = true; line.classList.remove('hero-line-away'); RF && RF.clear(); RN && RN.clear(); hero.dataset.hero = 'done'; } }
    const r = cvNear.getBoundingClientRect(); drawLayers(L, r.width, r.height, ink, stock);
  });
  wake();
}
