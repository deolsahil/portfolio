const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ink = () => getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
const RED = '#fc381e';
$('#yr').textContent = new Date().getFullYear();
addEventListener('scroll', () => $('.top').classList.toggle('scrolled', scrollY > 8), { passive: true });

// ---------- theme: the reel's toggle, with its red knob ----------
const setLabel = () => $('.toggle-label').textContent = document.documentElement.dataset.theme === 'dark' ? 'Light mode' : 'Dark mode';
setLabel();
$('#theme').onclick = () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t; localStorage.setItem('theme', t); setLabel(); portrait.redraw();
};

// ---------- reveal on scroll + current section in nav and dock ----------
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('seen'); seen.unobserve(e.target); } }), { threshold: .15 });
$$('.reveal').forEach(el => seen.observe(el));
const current = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) $$('[data-sec]').forEach(a => a.classList.toggle('on', a.dataset.sec === e.target.id));
}), { rootMargin: '-45% 0px -50% 0px' });
$$('main > section').forEach(s => current.observe(s));

// ---------- halftone portrait: the drawing becomes dots that settle in, and part around the cursor ----------
const portrait = (() => {
  const cv = $('#halftone'), cx = cv.getContext('2d'), img = new Image();
  let dots = [], W = 0, mouse = { x: -1e4, y: -1e4 }, raf = 0, t0 = 0;
  img.src = 'assets/portrait.png';
  function build() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; cv.width = W * dpr; cv.height = W * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const step = Math.max(6, Math.round(W / 62)), n = Math.ceil(W / step);
    const off = document.createElement('canvas'); off.width = off.height = n;
    const o = off.getContext('2d'); o.fillStyle = '#fff'; o.fillRect(0, 0, n, n); o.drawImage(img, 0, 0, n, n);
    const px = o.getImageData(0, 0, n, n).data;
    dots = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4, dark = 1 - (px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11) / 255;
      const edge = Math.hypot(x - n / 2, y - n / 2) / (n / 2);          // fade the square into a soft round vignette
      const r0 = Math.max(.6, dark * step * .56) * (edge > .92 ? 0 : 1);
      if (r0 <= .6 && Math.random() > .18) continue;                     // keep a faint dot field in the light areas
      const hx = x * step + step / 2, hy = y * step + step / 2;
      dots.push({ hx, hy, x: W / 2 + (Math.random() - .5) * W * 1.4, y: W / 2 + (Math.random() - .5) * W * 1.4, r: r0 > .6 ? r0 : .7, d: Math.random() * 600 });
    }
    // one red dot, like the reel: on the jacket button
    dots.push({ hx: W * .5, hy: W * .93, x: W * .5, y: -40, r: step * .5, d: 900, red: true });
    t0 = performance.now(); loop();
  }
  function frame(now) {
    cx.clearRect(0, 0, W, W);
    const c = ink(); let moving = false;
    for (const p of dots) {
      const k = calm ? 1 : Math.min(1, Math.max(0, (now - t0 - p.d) / 1100)), e = 1 - Math.pow(1 - k, 3);
      let tx = p.hx, ty = p.hy;
      const dx = tx - mouse.x, dy = ty - mouse.y, dist = Math.hypot(dx, dy);
      if (dist < 70 && !calm) { const f = (1 - dist / 70) * 14; tx += dx / dist * f; ty += dy / dist * f; }
      p.x += (tx - p.x) * (k < 1 ? e * .35 : .18); p.y += (ty - p.y) * (k < 1 ? e * .35 : .18);
      if (k < 1 || Math.abs(tx - p.x) + Math.abs(ty - p.y) > .3) moving = true;
      cx.fillStyle = p.red ? RED : c; cx.globalAlpha = p.red ? 1 : (p.r < .8 ? .28 : 1);
      cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill();
    }
    cx.globalAlpha = 1;
    raf = moving ? requestAnimationFrame(frame) : 0;
  }
  const loop = () => { if (!raf) raf = requestAnimationFrame(frame); };
  cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; loop(); });
  cv.addEventListener('pointerleave', () => { mouse = { x: -1e4, y: -1e4 }; loop(); });
  img.onload = build;
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => img.complete && build(), 200); });
  return { redraw: loop };
})();

// ---------- numbers: the reel's dot grid that multiplies, 4 -> 64 -> 1,024 -> ..., while the count climbs ----------
(() => {
  const sec = $('#numbers'), cv = $('#grid'), cx = cv.getContext('2d'), out = $('#count');
  const TARGET = 264, stages = [4, 64, 1024, 4096];
  let started = false;
  function draw(level) {                         // level 0..stages.length-1, fractional for the in-between frames
    const r = sec.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = r.width * dpr; cv.height = r.height * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const i = Math.min(stages.length - 1, Math.floor(level)), cols = Math.round(Math.sqrt(stages[i]) * r.width / r.height) || 2;
    const rows = Math.max(2, Math.round(Math.sqrt(stages[i]) * r.height / r.width * 1.0)), gx = r.width / cols, gy = r.height / rows;
    const rad = Math.min(gx, gy) * (i === 0 ? .1 : .18), redAt = Math.floor(cols * rows * .62);
    cx.clearRect(0, 0, r.width, r.height);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const n = y * cols + x; cx.fillStyle = n === redAt ? RED : 'rgba(242,242,242,.85)';
      cx.beginPath(); cx.arc(gx * (x + .5), gy * (y + .5), Math.max(1.1, rad), 0, 7); cx.fill();
    }
  }
  function run() {
    if (started) return; started = true;
    if (calm) { out.textContent = TARGET; draw(stages.length - 1); return; }
    const t0 = performance.now(), dur = 2600;
    const tick = now => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 2.2);
      out.textContent = Math.round(4 + (TARGET - 4) * e).toLocaleString();
      draw(e * (stages.length - .01));
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  draw(0);
  new IntersectionObserver(es => es[0].isIntersecting && run(), { threshold: .35 }).observe(sec);
  addEventListener('resize', () => started && draw(stages.length - 1));
})();
$$('.road-line span').forEach((s, i) => s.style.transitionDelay = i * .12 + 's');
