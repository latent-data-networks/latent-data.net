// Hero: the hero line lifts into a three-dimensional murmuration of birds, draws into a churning knot,
// opens out again and settles back onto the line, in five seconds, drawn with WebGL2 in one instanced call.
// Ported from LDN's hero specimen (stage H3, paper look), with its specified values fixed in place of its controls.
// The line is real text throughout. Reduced motion, no WebGL2 or any failure leaves the typeset line alone.

// Values from the specimen's specification (Hero build specification, Section 11 defaults).
const V = {
  lift: 0.6, knotIn: 1.8, knotOut: 2.8, settle: 4.2, end: 5.0, stagger: 0.35,
  seed: 7, spacing: 1.1, dprMax: 2,
  mWidth: 0.3, mHeight: 0.2, mDepth: 260, mDriftX: 0.18, mDriftY: 0.12, mSpeed: 0.9, mBreath: 0.35, mBend: 40,
  kRadius: 26, kSpread: 18, kSpin: 5.2,
  stiff: 34, stiffVar: 14, land: 1400, damp: 0.55, cap: 1600,
  sizeMin: 3, sizeMax: 9, restSize: 1.25, len: 1.15, wid: 0.42,
  focal: 900, fade: 520, fadeMin: 0.35,
};
const DT = 1 / 120;

export function startHero(hero, line) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  const cv = document.createElement('canvas');
  cv.className = 'hero-canvas';
  cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl2', { antialias: true, premultipliedAlpha: true, alpha: true });
  if (!gl) return;
  hero.appendChild(cv);
  // the canvas reaches the edges of the sheet, so the flock is not cut off at the hero's sides

  let a = V.seed >>> 0;
  const rnd = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const sm = (lo, hi, x) => { x = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return x * x * (3 - 2 * x); };

  // Sample the line as rendered: one bird for each point inside the letters.
  const r = cv.getBoundingClientRect();
  const W = r.width, H = r.height, DPR = Math.min(V.dprMax, devicePixelRatio || 1);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  gl.viewport(0, 0, cv.width, cv.height);
  const s = 2, off = document.createElement('canvas');
  off.width = Math.ceil(W * s); off.height = Math.ceil(H * s);
  const c = off.getContext('2d');
  const cs = getComputedStyle(line);
  c.scale(s, s);
  c.fillStyle = '#000';
  c.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  const node = line.firstChild;
  const text = node.textContent;
  let from = 0;
  for (const w of text.split(' ')) {
    const k = text.indexOf(w, from);
    const range = document.createRange();
    range.setStart(node, k); range.setEnd(node, k + w.length);
    const b = range.getBoundingClientRect();
    c.fillText(w, b.left - r.left, b.top - r.top + b.height * 0.78);
    from = k + w.length;
  }
  const img = c.getImageData(0, 0, off.width, off.height).data;
  const pts = [];
  const step = Math.max(1, s * V.spacing);
  for (let y = 0; y < off.height; y += step)
    for (let x = 0; x < off.width; x += step) {
      const xi = Math.floor(x), yi = Math.floor(y);
      if (img[(yi * off.width + xi) * 4 + 3] > 140) pts.push([xi / s, yi / s]);
    }
  for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
  const N = Math.min(innerWidth < 600 ? 1100 : innerWidth < 1100 ? 1800 : 2600, pts.length);
  if (!N) { cv.remove(); return; }

  const T = new Float32Array(N * 3), X = new Float32Array(N * 3), Vel = new Float32Array(N * 3);
  const R = new Float32Array(N * 4), home = new Float32Array(N * 3), Rn = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    T[i * 3] = pts[i][0]; T[i * 3 + 1] = pts[i][1];
    // each bird's own place in the murmuration: a point in an ellipsoid
    const u = rnd() * 2 - 1, an = rnd() * Math.PI * 2, rr = Math.cbrt(rnd());
    home[i * 3] = Math.sqrt(1 - u * u) * Math.cos(an) * rr;
    home[i * 3 + 1] = Math.sqrt(1 - u * u) * Math.sin(an) * rr;
    home[i * 3 + 2] = u * rr;
    R[i * 4] = rnd(); R[i * 4 + 1] = rnd(); R[i * 4 + 2] = rnd(); R[i * 4 + 3] = rnd();
    Rn[i] = R[i * 4];
    X[i * 3] = T[i * 3]; X[i * 3 + 1] = T[i * 3 + 1];
  }

  // Where each bird is heading at time t: its letter at either end, the cloud between, the knot in the middle.
  const tg = [0, 0, 0];
  function target(i, t) {
    const cx = W / 2, cy = H * 0.5, o = i * 3, ra = R[i * 4], q = R[i * 4 + 1], ts = t * V.mSpeed;
    const mx = cx + Math.sin(ts * 0.9 + 0.6) * W * V.mDriftX, my = cy + Math.sin(ts * 1.3) * H * V.mDriftY;
    const tw = t * 1.7 + ra * 6.283, bend = Math.sin(t * 1.1 + home[o] * 3);
    const mxp = mx + home[o] * W * V.mWidth * (1 + V.mBreath * Math.sin(tw)) + bend * V.mBend;
    const myp = my + home[o + 1] * H * V.mHeight * (1 + V.mBreath * 0.857 * Math.cos(tw * 0.8)) + Math.sin(home[o] * 4 + t * 2) * V.mBend * 0.55;
    const mzp = home[o + 2] * V.mDepth + Math.cos(t * 1.4 + home[o + 1] * 3) * V.mDepth * 0.3077;
    const ka = t * V.kSpin + q * 6.283, kr = V.kRadius + V.kSpread * ra, kb = (ra - 0.5) * Math.PI;
    const kx = cx + Math.cos(ka) * Math.cos(kb) * kr, ky = cy + Math.sin(kb) * kr * 0.9, kz = Math.sin(ka) * Math.cos(kb) * kr * 2;
    const wk = sm(V.knotIn - 0.25, V.knotIn + 0.35, t) * (1 - sm(V.knotOut - 0.3, V.knotOut + 0.25, t));
    const delay = ra * V.stagger;
    const wt = 1 - sm(V.lift + delay * 0.6, V.lift + 0.5 + delay, t), wb = sm(V.settle - 0.15 + q * 0.25, V.end - 0.12, t);
    const tt = Math.max(wt, wb), wm = 1 - tt;
    tg[0] = tt * T[o] + wm * ((1 - wk) * mxp + wk * kx);
    tg[1] = tt * T[o + 1] + wm * ((1 - wk) * myp + wk * ky);
    tg[2] = wm * ((1 - wk) * mzp + wk * kz);
    return tt;
  }

  // A spring pulls each bird to its target, stiffening at the ends so that every bird lands exactly on its letter.
  let simT = 0;
  function advance(time) {
    while (simT + DT <= time + 1e-9) {
      simT += DT;
      for (let i = 0; i < N; i++) {
        const o = i * 3, tt = target(i, simT);
        const k = V.stiff + R[i * 4 + 2] * V.stiffVar + tt * tt * tt * V.land, d = 2 * Math.sqrt(k) * (V.damp + 0.4 * tt);
        Vel[o] += ((tg[0] - X[o]) * k - Vel[o] * d) * DT;
        Vel[o + 1] += ((tg[1] - X[o + 1]) * k - Vel[o + 1] * d) * DT;
        Vel[o + 2] += ((tg[2] - X[o + 2]) * k - Vel[o + 2] * d) * DT;
        const sp = Math.hypot(Vel[o], Vel[o + 1], Vel[o + 2]);
        if (sp > V.cap) { const f = V.cap / sp; Vel[o] *= f; Vel[o + 1] *= f; Vel[o + 2] *= f; }
        X[o] += Vel[o] * DT; X[o + 1] += Vel[o + 1] * DT; X[o + 2] += Vel[o + 2] * DT;
        if (simT >= V.end - 1e-6) { X[o] = T[o]; X[o + 1] = T[o + 1]; X[o + 2] = 0; }
      }
    }
  }

  // Each bird is a small dart facing its direction of flight, smaller and fainter with depth, catching the foil colour as it turns to the light.
  const vs = `#version 300 es
in vec2 corner;in vec3 pos;in vec3 vel;in float rnd;
uniform vec2 res;uniform float f;uniform float hold;uniform vec2 sizeR;uniform float rest;uniform vec2 shape;uniform vec3 light;uniform vec2 fade;
out float vFlash;out float vA;out vec2 vUV;
void main(){float s=f/(f+pos.z);vec2 c=res*.5;vec2 p=c+(pos.xy-c)*s;
 vec2 dir=length(vel.xy)>1.?normalize(vel.xy):vec2(1.,0.);vec2 nrm=vec2(-dir.y,dir.x);
 float size=mix(rest,sizeR.x+(sizeR.y-sizeR.x)*clamp((s-.75)/.6,0.,1.),1.-hold);
 vec2 q=corner*vec2(size*shape.x,size*shape.y);vec2 w=p+dir*q.x+nrm*q.y;vUV=corner;
 float facing=dot(normalize(vec3(dir,.35)),normalize(light));
 vFlash=(1.-hold)*.9*smoothstep(.6,.8,facing*.5+.5+.15*sin(rnd*6.283+pos.x*.006));
 vA=mix(1.,clamp(1.-abs(pos.z)/fade.x,fade.y,1.),1.-hold);
 gl_Position=vec4(w/res*2.-1.,0.,1.);gl_Position.y=-gl_Position.y;}`;
  const fs = `#version 300 es
precision mediump float;in float vFlash;in float vA;in vec2 vUV;out vec4 o;
uniform vec3 ink;uniform vec3 foil;uniform vec3 bright;
void main(){float d=abs(vUV.y)+max(0.,vUV.x)*.9+max(0.,-vUV.x)*.35;if(d>1.)discard;
 vec3 c=mix(ink,mix(foil,bright,smoothstep(.75,1.,vFlash)),vFlash);o=vec4(c*vA,vA);}`;
  const shader = (type, src) => {
    const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x) || 'shader');
    return x;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'link');
  gl.useProgram(prog);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const attr = (name, data, size, divisor, usage) => {
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    const l = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(l, divisor);
    return b;
  };
  attr('corner', new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2, 0, gl.STATIC_DRAW);
  const posBuf = attr('pos', X, 3, 1, gl.DYNAMIC_DRAW);
  const velBuf = attr('vel', Vel, 3, 1, gl.DYNAMIC_DRAW);
  attr('rnd', Rn, 1, 1, gl.STATIC_DRAW);

  // Colours from the site's tokens, so the birds are printed in the page's own ink and foil.
  const rgb = (name) => {
    const probe = document.createElement('span'); probe.style.color = `var(${name})`; hero.appendChild(probe);
    const m = getComputedStyle(probe).color.match(/[\d.]+/g) || ['0', '0', '0']; probe.remove();
    return m.slice(0, 3).map((v) => +v / 255);
  };
  const u = (n) => gl.getUniformLocation(prog, n);
  gl.uniform2f(u('res'), W, H);
  gl.uniform1f(u('f'), V.focal);
  gl.uniform2f(u('sizeR'), V.sizeMin, V.sizeMax);
  gl.uniform1f(u('rest'), V.restSize);
  gl.uniform2f(u('shape'), V.len, V.wid);
  gl.uniform3f(u('light'), -Math.cos(0.61) * 0.707, -Math.cos(0.61) * 0.707, Math.sin(0.61)); // upper left, 35° towards the viewer
  gl.uniform2f(u('fade'), V.fade, V.fadeMin);
  gl.uniform3fv(u('ink'), rgb('--ink'));
  gl.uniform3fv(u('foil'), rgb('--foil-body'));
  gl.uniform3fv(u('bright'), rgb('--foil-light'));
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const holdLoc = u('hold');

  // Hand-over: the canvas takes over from the real text when the letters lift, and gives it back on the last frame.
  let start = 0, shown = false, stopped = false;
  const finish = () => { stopped = true; line.classList.remove('hero-line-away'); cv.remove(); hero.dataset.hero = 'done'; };
  addEventListener('resize', () => { if (!stopped) finish(); }, { once: true });
  function frame(now) {
    if (stopped) return;
    if (!start) start = now;
    const t = Math.min((now - start) / 1000, V.end);
    advance(t);
    if (!shown && t >= V.lift) { shown = true; line.classList.add('hero-line-away'); cv.classList.add('on'); }
    if (t >= V.end) { finish(); return; }
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, X);
    gl.bindBuffer(gl.ARRAY_BUFFER, velBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, Vel);
    // birds keep the size of a point on the letters while they leave them and as they return
    const hold = Math.max(1 - sm(V.lift, V.lift + 0.5, t), sm(V.settle, V.end - 0.1, t));
    gl.uniform1f(holdLoc, hold);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N);
    requestAnimationFrame(frame);
  }
  hero.dataset.hero = 'playing';
  requestAnimationFrame(frame);
}
