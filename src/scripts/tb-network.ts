// Taylor & Byrne's hero (C2.1): the network agreed in the Synapse preview. Points wander gently around places laid
// out in a new random shape on each visit; faint, still lines join points within reach. Each point glows once a cycle;
// the points start out of step and fall into step with their neighbours, then the whole network (Kuramoto coupling,
// strengthening over 25 seconds). Dragging moves the nearby network; a click knocks nearby points out of step.
//
// Built to look like the preview while costing less: the number of points is capped, reach scales with the hero's
// width, neighbours are found through a grid rather than by checking every pair, phones draw at a lower resolution,
// and nothing runs while the hero is out of view or the tab is hidden. With reduced motion the points are drawn once,
// still, without glow. Motion that starts by itself has a pause control (WCAG 2.2.2), and can instead come to rest
// once the points are in step (the page's "motion" switch).

const TAU = Math.PI * 2;
const PERIOD = 3.5; // seconds per glow
const SYNC = 25; // seconds for the coupling to reach full strength
// The page's visual switches: glow strength, how many points, and how clear the lines are. The first of each is the
// agreed look.
const GLOW: Record<string, number> = { subtle: 0.2, medium: 0.4, strong: 0.7, off: 0 };
const POINTS: Record<string, number> = { standard: 1, fewer: 0.6, more: 1.3 };
const LINES: Record<string, number> = { faint: 0.13, clearer: 0.24, none: 0 };
const MAX_POINTS = 260;
const REACH = 280; // at 1280 px wide
const BANDS = 6;

type Point = {
  hx: number; hy: number; x: number; y: number; vx: number; vy: number;
  ph: number; f: number; r: number; th: number; om: number; dth: number; nb: Point[];
};

type Rgb = [number, number, number];

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const gauss = () => {
  let u = 0, v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
};
const rgba = (c: Rgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

// a CSS colour, as the browser resolves it, to red, green and blue
const probe = document.createElement('canvas').getContext('2d')!;
function toRgb(css: string): Rgb {
  probe.fillStyle = '#000';
  probe.fillStyle = css.trim() || '#000';
  const v = probe.fillStyle;
  if (v.startsWith('#')) return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)) as Rgb;
  const m = v.match(/[\d.]+/g) ?? ['0', '0', '0'];
  return [+m[0], +m[1], +m[2]];
}

// glow over one cycle: dark most of the time, a soft rise and a slower fade
const glowAt = (theta: number) => {
  const p = (((theta % TAU) + TAU) % TAU) / TAU;
  return p < 0.12 ? Math.sin(((p / 0.12) * Math.PI) / 2) ** 2 : Math.exp(-(p - 0.12) * 9);
};

export function startNetwork(): void {
  const hero = document.querySelector<HTMLElement>('.tb-hero');
  const canvas = hero?.querySelector<HTMLCanvasElement>('.tb-net');
  const pause = hero?.querySelector<HTMLButtonElement>('.tb-net-pause');
  if (!hero || !canvas || !pause) return;
  const ctx = canvas.getContext('2d')!;
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let W = 0, H = 0, reach = REACH, points: Point[] = [];
  let colours = { point: [0, 0, 0] as Rgb, line: [0, 0, 0] as Rgb, glow: [0, 0, 0] as Rgb };
  let halo: HTMLCanvasElement | null = null;
  let start = performance.now(), last = performance.now(), clock = 0;
  let inView = true, paused = false, resting = false, running = false;
  const ptr = { down: false, x: 0, y: 0, moved: 0, id: -1 };

  // colours come from the page's variables, so they follow the theme, blue and preset switches
  function readColours() {
    const s = getComputedStyle(hero!);
    colours = {
      point: toRgb(s.getPropertyValue('--tb-net-point')),
      line: toRgb(s.getPropertyValue('--tb-net-line')),
      glow: toRgb(s.getPropertyValue('--tb-net-glow')),
    };
    halo = document.createElement('canvas');
    halo.width = halo.height = 64;
    const h = halo.getContext('2d')!, g = h.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, rgba(colours.glow, 1));
    g.addColorStop(1, rgba(colours.glow, 0));
    h.fillStyle = g;
    h.fillRect(0, 0, 64, 64);
  }

  function size() {
    const r = canvas!.getBoundingClientRect();
    W = r.width; H = r.height;
    const dpr = Math.min(devicePixelRatio || 1, W < 640 ? 1.5 : 2);
    canvas!.width = Math.round(W * dpr);
    canvas!.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    reach = REACH * Math.min(1, Math.max(0.45, W / 1280));
  }

  // a new shape: a few clusters of random size and stretch, joined by a thin scatter
  function reshape() {
    const area = (W * H) / (1280 * 760);
    const share = POINTS[root.dataset.points ?? ''] ?? 1;
    const n = Math.round(Math.min(MAX_POINTS, MAX_POINTS * Math.max(0.45, area)) * share);
    const k = Math.floor(rnd(2, 6));
    const cl = Array.from({ length: k }, () => ({
      x: rnd(0.1, 0.95) * W, y: rnd(0.1, 0.9) * H, sx: rnd(0.06, 0.22) * W, sy: rnd(0.06, 0.22) * H, rot: rnd(0, Math.PI), w: rnd(0.5, 1.5),
    }));
    const wsum = cl.reduce((s, c) => s + c.w, 0);
    points = Array.from({ length: n }, () => {
      let x: number, y: number;
      if (Math.random() < 0.18) { x = rnd(0, W); y = rnd(0, H); }
      else {
        let r = Math.random() * wsum, c = cl[0];
        for (const q of cl) { if ((r -= q.w) <= 0) { c = q; break; } }
        const a = gauss() * c.sx, b = gauss() * c.sy;
        x = c.x + a * Math.cos(c.rot) - b * Math.sin(c.rot);
        y = c.y + a * Math.sin(c.rot) + b * Math.cos(c.rot);
      }
      x = Math.min(W - 4, Math.max(4, x)); y = Math.min(H - 4, Math.max(4, y));
      return { hx: x, hy: y, x, y, vx: 0, vy: 0, ph: rnd(0, TAU), f: rnd(0.3, 1), r: rnd(1.3, 2.6), th: rnd(0, TAU), om: 1 + 0.06 * gauss(), dth: 0, nb: [] };
    });
    start = performance.now();
    clock = 0;
    resting = false;
    canvas!.dataset.shape = String(Number(canvas!.dataset.shape ?? 0) + 1);
  }

  function rescale(fx: number, fy: number) {
    for (const p of points) { p.hx *= fx; p.x *= fx; p.vx *= fx; p.hy *= fy; p.y *= fy; p.vy *= fy; }
  }

  // neighbours within reach, through a grid of cells one reach wide
  function link(paths: Path2D[]) {
    const cells = new Map<number, Point[]>();
    const key = (cx: number, cy: number) => cx * 65536 + cy;
    for (const p of points) {
      p.nb.length = 0;
      const k = key(Math.floor(p.x / reach), Math.floor(p.y / reach));
      const c = cells.get(k);
      if (c) c.push(p); else cells.set(k, [p]);
    }
    for (const p of points) {
      const cx = Math.floor(p.x / reach), cy = Math.floor(p.y / reach);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const c = cells.get(key(cx + dx, cy + dy));
        if (!c) continue;
        for (const q of c) {
          if (q === p || (q.x < p.x || (q.x === p.x && q.y <= p.y))) continue; // each pair once
          const d = Math.hypot(p.x - q.x, p.y - q.y);
          if (d >= reach) continue;
          p.nb.push(q); q.nb.push(p);
          const band = Math.min(BANDS - 1, Math.floor((1 - d / reach) * BANDS));
          paths[band].moveTo(p.x, p.y); paths[band].lineTo(q.x, q.y);
        }
      }
    }
  }

  function draw(still: boolean) {
    ctx.clearRect(0, 0, W, H);
    const paths = Array.from({ length: BANDS }, () => new Path2D());
    link(paths);
    const strength = GLOW[root.dataset.glow ?? ''] ?? GLOW.subtle;
    const lines = LINES[root.dataset.lines ?? ''] ?? LINES.faint;
    ctx.lineWidth = 1;
    for (let k = 0; lines > 0 && k < BANDS; k++) {
      const f = (k + 0.5) / BANDS;
      ctx.strokeStyle = rgba(colours.line, lines * f * f);
      ctx.stroke(paths[k]);
    }
    for (const p of points) {
      const g = still ? 0 : glowAt(p.th) * strength;
      if (g > 0.005 && halo) {
        const R = 10 + 4 * g;
        ctx.globalAlpha = 0.3 * g;
        ctx.drawImage(halo, p.x - R, p.y - R, R * 2, R * 2);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = rgba(colours.point, 0.45 + 0.45 * g);
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
    }
  }

  function step(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;
    for (const p of points) {
      const tx = p.hx + Math.sin(clock * 0.25 * p.f + p.ph) * 5, ty = p.hy + Math.cos(clock * 0.2 * p.f + p.ph) * 5;
      p.vx = (p.vx + (tx - p.x) * 0.02) * 0.86; p.vy = (p.vy + (ty - p.y) * 0.02) * 0.86;
      p.x += p.vx; p.y += p.vy;
    }
    draw(false);
    // timing: each point's phase pulled towards its neighbours' and, weakly, the whole network's
    const ramp = Math.min(1, (now - start) / 1000 / SYNC), K = 1.1 * ramp * ramp * (3 - 2 * ramp);
    let mx = 0, my = 0;
    for (const p of points) { mx += Math.cos(p.th); my += Math.sin(p.th); }
    const mean = Math.atan2(my, mx), base = TAU / PERIOD;
    for (const p of points) {
      let s = 0;
      for (const q of p.nb) s += Math.sin(q.th - p.th);
      const local = p.nb.length ? s / p.nb.length : 0;
      p.dth = base * p.om * (1 - 0.9 * ramp) + base * 0.9 * ramp + K * (local + 0.35 * Math.sin(mean - p.th));
    }
    for (const p of points) p.th += p.dth * dt;
    // in the "rests in step" setting, stop once the points are in step and no one is dragging
    if (root.dataset.motion === 'rest' && ramp >= 1 && !ptr.down && Math.hypot(mx, my) / points.length > 0.99) resting = true;
  }

  function frame(now: number) {
    running = false;
    if (paused || resting || !inView || document.hidden) return;
    step(now);
    running = true;
    requestAnimationFrame(frame);
  }

  function run() {
    if (running || reduced || paused || resting || !inView || document.hidden) return;
    last = performance.now();
    running = true;
    requestAnimationFrame(frame);
  }

  function showPause() {
    pause!.setAttribute('aria-pressed', String(paused));
    pause!.textContent = paused ? 'Play' : 'Pause';
    pause!.setAttribute('aria-label', paused ? 'Play the background motion' : 'Pause the background motion');
  }

  // dragging moves the nearby network, homes and points together; a click without a drag knocks nearby points out of step
  const local = (e: PointerEvent) => { const r = canvas!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  hero.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('button, a')) return;
    const [x, y] = local(e);
    Object.assign(ptr, { down: true, x, y, moved: 0, id: e.pointerId });
  });
  hero.addEventListener('pointermove', (e) => {
    if (!ptr.down || e.pointerId !== ptr.id) return;
    const [x, y] = local(e), dx = x - ptr.x, dy = y - ptr.y, s = reach * 0.9;
    ptr.moved += Math.abs(dx) + Math.abs(dy);
    for (const p of points) {
      const w = Math.exp(-((p.hx - x) ** 2 + (p.hy - y) ** 2) / (2 * s * s));
      p.hx += dx * w; p.hy += dy * w; p.x += dx * w; p.y += dy * w;
    }
    ptr.x = x; ptr.y = y;
    if (reduced) draw(true); else if (paused) draw(false); else { resting = false; run(); }
  });
  const release = () => {
    if (ptr.down && ptr.moved < 6 && !reduced) {
      for (const p of points) {
        const w = Math.exp(-((p.x - ptr.x) ** 2 + (p.y - ptr.y) ** 2) / (2 * reach * reach));
        p.th += w * rnd(-Math.PI, Math.PI);
      }
      start = performance.now() - SYNC * 1000 * 0.6; // drift back into step over the following seconds
      resting = false;
      run();
    }
    ptr.down = false;
  };
  hero.addEventListener('pointerup', release);
  hero.addEventListener('pointercancel', () => { ptr.down = false; });

  pause.addEventListener('click', () => {
    paused = !paused;
    showPause();
    if (paused) draw(false); else { resting = false; run(); }
  });

  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; run(); }).observe(hero);
  document.addEventListener('visibilitychange', run);
  new MutationObserver((changes) => {
    if (changes.some((c) => c.attributeName === 'data-points')) reshape();
    readColours();
    if (!running) draw(reduced);
  }).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-blue', 'data-preset', 'data-glow', 'data-points', 'data-lines'] });

  // the shape is made once a visit; a resize stretches the same points to the new size, so the network follows the
  // window's edge rather than jumping to a new shape at each step
  new ResizeObserver(() => {
    const oldW = W, oldH = H;
    size();
    if (!points.length) reshape();
    else if (oldW && oldH) rescale(W / oldW, H / oldH);
    draw(reduced);
    run();
  }).observe(hero);

  readColours();
  showPause();
  if (reduced) pause.hidden = true;
}
