{
const $ = s => document.querySelector(s);
const intro = $('#intro'), fx = $('#fx'), aur = $('#aur'), orb = $('#orb'), door = $('.door'), nameBtn = $('#name'), cue = $('#cue'), rays = $('.rays');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ctx = fx.getContext('2d');
const rnd = (a, b) => a + Math.random() * (b - a);
let W = 0, H = 0, oc = [0, 0, 100];
function size() {
  const d = Math.min(devicePixelRatio || 1, 1.5);
  W = innerWidth; H = innerHeight;
  fx.width = W * d; fx.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
  aur.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const b = orb.getBoundingClientRect(); oc = [b.left + b.width / 2, b.top + b.height / 2, b.width / 2];
}
size(); addEventListener('resize', size);

// --- son : carillon, « pop » et « bloup » synthétisés
let ac = null, muted = false;
const sndBtn = $('#snd');
function tone(f, t0, dur, vol, type = 'sine', f2) {
  if (!ac || muted) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + t0;
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + .05);
}
window.sfx = {
  chime() { [659, 831, 988, 1319, 1661, 1976].forEach((f, i) => { tone(f, i * .09, 2.4, .09); tone(f * 2.01, i * .09, 1.2, .025, 'triangle'); }); tone(165, 0, 3, .08); tone(247, .05, 3, .05); },
  pop(p = 1) { tone(rnd(700, 1100) * p, 0, .09, .12, 'sine', 180 * p); },
  swoosh() { tone(220, 0, 1.4, .05, 'triangle', 880); tone(330, .1, 1.3, .04, 'sine', 1320); },
  bloop() { tone(170, 0, .3, .14, 'sine', 560); tone(240, .09, .25, .1, 'sine', 760); tone(320, .18, .22, .07, 'sine', 980); }
};
const sfx = window.sfx;
sndBtn.onclick = () => { muted = !muted; sndBtn.setAttribute('aria-pressed', String(!muted)); };

// --- rayons de soleil sous l'eau, reflets mouvants (caustiques) en CSS, joués par le compositeur
for (let i = 0; i < 7; i++) {
  const r = rays.appendChild(document.createElement('i'));
  r.style.left = 4 + i * 14 + rnd(-3, 3) + '%'; r.style.setProperty('--r', rnd(-16, 10) + 'deg'); r.style.animationDelay = -rnd(0, 7) + 's';
}
{ // réseau de lumière : cellules de Voronoï répétables, seuls les bords s'allument
  const n = 256, cells = 5, c = document.createElement('canvas'), g = c.getContext('2d'), im = g.createImageData(n, n), pts = [];
  c.width = c.height = n;
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) pts.push([(i + Math.random()) / cells, (j + Math.random()) / cells]);
  const m = v => (v % cells + cells) % cells;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, ci = Math.floor(u * cells), cj = Math.floor(v * cells); let d1 = 9, d2 = 9;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const p = pts[m(cj + dj) * cells + m(ci + di)], d = Math.hypot(u - p[0] - (ci + di - m(ci + di)) / cells, v - p[1] - (cj + dj - m(cj + dj)) / cells);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    const e = d2 - d1, k = (y * n + x) * 4;
    im.data[k] = im.data[k + 1] = im.data[k + 2] = 255;
    im.data[k + 3] = Math.max(0, 1 - e / .018) * 230 + Math.max(0, 1 - e / .07) * 60;
  }
  g.putImageData(im, 0, 0);
  const url = `url(${c.toDataURL()})`;
  document.querySelectorAll('.cau').forEach((el, i) => { const s = i ? 430 : 300; el.style.backgroundImage = url; el.style.backgroundSize = s + 'px'; el.style.setProperty('--s', -s + 'px'); });
}

// --- bulles et étincelles dessinées une fois, tamponnées ensuite
function bubbleSprite(hue) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  let r = g.createRadialGradient(64, 64, 28, 64, 64, 63);
  r.addColorStop(0, 'rgba(255,255,255,.04)'); r.addColorStop(.72, `hsla(${hue},100%,88%,.2)`);
  r.addColorStop(.93, `hsla(${hue},100%,94%,.85)`); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.beginPath(); g.arc(64, 64, 63, 0, 7); g.fill();
  r = g.createRadialGradient(86, 92, 0, 86, 92, 42);
  r.addColorStop(0, `hsla(${hue + 70},100%,72%,.4)`); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fill();
  g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.ellipse(44, 38, 17, 9, -.6, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.65)'; g.beginPath(); g.arc(90, 94, 5, 0, 7); g.fill();
  return c;
}
const sprites = [195, 165, 215, 135, 280].map(bubbleSprite);
const spark = document.createElement('canvas'); spark.width = spark.height = 64;
{ const g = spark.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff'); r.addColorStop(.25, 'rgba(220,255,255,.8)'); r.addColorStop(1, 'rgba(120,220,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); }

const parts = [];
function spawn(x, y, n, o = {}) {
  for (let i = 0; i < n && parts.length < 1400; i++) {
    const a = rnd(0, 6.283), s = rnd(o.min ?? 1, o.max ?? 6), life = rnd(o.lmin ?? 1200, o.lmax ?? 3200);
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + (o.up ?? 0), r: rnd(o.rmin ?? 4, o.rmax ?? 30),
      life, max: life, ph: rnd(0, 6.3), spr: o.spark ? spark : sprites[i % sprites.length], spark: !!o.spark });
  }
}

// --- algues et poissons brillants ; le banc suit le pointeur, un poisson vit dans la bulle
const kelp = [...Array(15)].map((_, i) => ({ x: (i + rnd(.1, .9)) / 15, h: rnd(.16, .38), w: rnd(14, 26), ph: rnd(0, 6) }));
const pal = [['#ffe08a', '#ff7a1a'], ['#bff6ff', '#1d8fe8'], ['#ffc4ea', '#e8459c'], ['#e4ff9a', '#2fb83a'], ['#fff6b0', '#ffae00']];
const newFish = (x, y, s) => { const c = pal[(Math.random() * pal.length) | 0]; return { x, y, vx: rnd(-1, 1), vy: rnd(-1, 1), s: s ?? rnd(22, 40), ph: rnd(0, 6), ox: rnd(-170, 170), oy: rnd(-110, 110), c1: c[0], c2: c[1] }; };
const fish = [...Array(W < 600 ? 9 : 15)].map(() => newFish(rnd(0, W), rnd(H * .2, H * .8)));
const pet = { ...newFish(0, 0, 0), c1: '#ffe08a', c2: '#ff5a1a', home: true, a: 0 };
const ptr = { x: W / 2, y: H / 2, t: -9e3 };
addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.t = performance.now(); });
function drawFish(f, a, s) {
  ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(a); if (Math.cos(a) < 0) ctx.scale(1, -1);
  const w = Math.sin(f.ph) * .3, g = ctx.createLinearGradient(0, -s * .3, 0, s * .3);
  g.addColorStop(0, f.c1); g.addColorStop(1, f.c2); ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(-s * .42, 0); ctx.lineTo(-s * .86, -s * (.3 + w * .25)); ctx.lineTo(-s * .76, 0); ctx.lineTo(-s * .86, s * (.3 - w * .25)); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 0, s * .5, s * .27, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-s * .18, -s * .22); ctx.quadraticCurveTo(-s * .02, -s * .5, s * .16, -s * .22); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(s * .04, -s * .12, s * .3, s * .07, -.08, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * .3, -s * .05, s * .075, 0, 7); ctx.fill();
  ctx.fillStyle = '#063457'; ctx.beginPath(); ctx.arc(s * .325, -s * .05, s * .042, 0, 7); ctx.fill();
  ctx.restore();
}
function drawKelp(T) {
  for (const k of kelp) {
    const x = k.x * W, h = k.h * H, g = ctx.createLinearGradient(0, H, 0, H - h), L = [], R = [];
    g.addColorStop(0, '#0d6b3a'); g.addColorStop(1, '#8ee86a'); ctx.fillStyle = g;
    for (let j = 0; j <= 10; j++) {
      const t = j / 10, cx = x + Math.sin(T * 1.1 + k.ph + t * 2.4) * 30 * t * t, cy = H + 8 - h * t, w = k.w * (1 - t * .75) * (.8 + .2 * Math.sin(t * 19 + k.ph));
      L.push([cx - w / 2, cy]); R.push([cx + w / 2, cy]);
    }
    ctx.beginPath(); ctx.moveTo(...L[0]); L.forEach(p => ctx.lineTo(...p)); R.reverse().forEach(p => ctx.lineTo(...p)); ctx.fill();
  }
}

let last = performance.now(), running = true, ambient = true;
function tick(now) {
  if (!running) return;
  const dt = Math.min(now - last, 50), k = dt / 16.7, T = now / 1000; last = now;
  if (ambient && Math.random() < .25 * k) parts.push({ x: rnd(0, W), y: H + 30, vx: 0, vy: rnd(-1.6, -.5), r: rnd(4, 20), life: 9e3, max: 9e3, ph: rnd(0, 6.3), spr: sprites[(Math.random() * 5) | 0] });
  ctx.clearRect(0, 0, W, H);
  drawKelp(T);
  const live = now - ptr.t < 2500;
  fish.forEach((f, i) => {
    const tx = (live ? ptr.x : W / 2 + Math.cos(T * .23 + i) * W * .33) + f.ox, ty = (live ? ptr.y : H * .5 + Math.sin(T * .31 + i * 2) * H * .22) + f.oy;
    const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy) || 1, sp = Math.min(3.2, d / 40 + .6);
    f.vx += (dx / d * sp - f.vx) * .02 * k; f.vy += (dy / d * sp - f.vy) * .02 * k;
    f.x += f.vx * k; f.y += f.vy * k; f.ph += (.15 + Math.hypot(f.vx, f.vy) * .08) * k;
    drawFish(f, Math.atan2(f.vy, f.vx), f.s);
  });
  if (pet.home) {
    const a = T * .9, r = oc[2] * .3;
    pet.x = oc[0] + Math.cos(a) * r; pet.y = oc[1] + Math.sin(a * 2) * r * .35; pet.ph += .3 * k;
    const near = live && Math.hypot(ptr.x - oc[0], ptr.y - oc[1]) < oc[2] * 2.5;
    pet.a += ((near ? Math.atan2(ptr.y - pet.y, ptr.x - pet.x) : a + Math.PI / 2) - pet.a) * .06;
    drawFish(pet, pet.a, oc[2] * .55);
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life -= dt;
    p.vx *= .975 ** k; p.vy = p.vy * .975 ** k - (p.spark ? 0 : .035 * k);
    p.x += (p.vx + Math.sin(now / 400 + p.ph) * .35) * k; p.y += p.vy * k;
    if (p.life <= 0 || p.y < -60) {
      if (!p.spark && p.r > 12 && p.life <= 0) spawn(p.x, p.y, 4, { spark: true, rmin: 3, rmax: 8, lmin: 200, lmax: 500, max: 3 });
      parts.splice(i, 1); continue;
    }
    ctx.globalAlpha = Math.min(1, (p.max - p.life) / 160, p.life / 400);
    ctx.globalCompositeOperation = p.spark ? 'lighter' : 'source-over';
    ctx.drawImage(p.spr, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
// graphismes bas, moyen ou haut, choisis ici (le dernier choix est gardé) ; la maison suit le niveau, même déjà construite
const gfx = $('#gfx'), gb = [...gfx.querySelectorAll('button')];
const mark = g => gb.forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.g === g)));
if (window.World && World.tier) {
  let saved = null; try { saved = localStorage.getItem('gfx'); } catch (e) {}
  if (/^[012]$/.test(saved || '')) World.tier(+saved, true);
  mark(World.tier());
  gfx.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    World.tier(+b.dataset.g, true); mark(+b.dataset.g);
    try { localStorage.setItem('gfx', b.dataset.g); } catch (e) {}
  });
} else gfx.remove();
// la maison 3D se construit pendant que la bulle attend, pas au clic (~0,5 s de calcul) ; en WebGL 1, seul le niveau bas existe
(window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 1500 }) : f => setTimeout(f, 800))(() => window.World && Promise.resolve(World.prepare()).then(() => {
  if (World.gl1 && World.gl1()) { gb.forEach(b => { b.disabled = b.dataset.g !== '0'; }); mark(0); }
}));

// --- petits outils
const el = (tag, cls, parent = intro) => { const e = document.createElement(tag); if (cls) e.className = cls; parent.appendChild(e); return e; };
const play = (e, kf, o) => e.animate(kf, { fill: 'forwards', ...o });
const wait = ms => new Promise(r => setTimeout(r, ms));
const ease = 'cubic-bezier(.16,1,.3,1)';
const center = e => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };

function shockwave(x, y, n = 3) {
  for (let i = 0; i < n; i++) {
    const r = el('div');
    Object.assign(r.style, { position: 'absolute', left: x - 60 + 'px', top: y - 60 + 'px', width: '120px', height: '120px', borderRadius: '50%',
      border: '3px solid rgba(255,255,255,.9)', boxShadow: '0 0 40px rgba(255,255,255,.7), inset 0 0 30px rgba(180,250,255,.6)', pointerEvents: 'none' });
    play(r, [{ transform: 'scale(.4)', opacity: 1 }, { transform: `scale(${14 - i * 3})`, opacity: 0 }], { duration: 1400 + i * 300, delay: i * 140, easing: ease }).onfinish = () => r.remove();
  }
}
function aurora() {
  const cols = [['#8dffb8', '#3fe0ff'], ['#7fe9ff', '#2a7bff'], ['#c4ff72', '#2fd8c8'], ['#ffffff', '#8adfff']];
  aur.innerHTML = '<defs>' + cols.map((c, i) => `<linearGradient id="ag${i}"><stop offset="0" stop-color="${c[0]}" stop-opacity="0"/><stop offset=".35" stop-color="${c[0]}"/><stop offset=".7" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[1]}" stop-opacity="0"/></linearGradient>`).join('') + '</defs>' +
    cols.map((c, i) => { const y = () => rnd(.12, .88) * H; return `<path d="M-100 ${y()} C${W * .3} ${y()} ${W * .6} ${y()} ${W + 100} ${y()}" fill="none" stroke="url(#ag${i})" stroke-width="${rnd(26, 80) | 0}" stroke-linecap="round" opacity=".55"/>`; }).join('');
  aur.querySelectorAll('path').forEach((p, i) => {
    const len = p.getTotalLength(); p.style.strokeDasharray = len;
    play(p, [{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 1500, delay: i * 160, easing: ease });
    p.animate([{ transform: 'translateY(-18px)' }, { transform: 'translateY(18px)' }], { duration: 3000 + i * 700, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' });
  });
}
const icons = ['radial-gradient(circle at 40% 35%,#fff7b0,#ffc21a 55%,#ff8a00)', 'radial-gradient(circle at 40% 30%,#eaffc8,#6ddb2f 55%,#1f8f22)',
  'radial-gradient(circle at 40% 30%,#f0ffff,#3fd6ff 55%,#0a6fd6)', 'conic-gradient(from 30deg,#38c9ff,#7be34f,#38c9ff,#1f8fe0,#38c9ff)',
  'radial-gradient(circle at 40% 30%,#fff,#ff9ad5 55%,#d23ca0)', 'radial-gradient(circle at 40% 30%,#ffffff,#c9f6ff 50%,#76c8ff)'];
async function windows() {
  const n = W < 600 ? 6 : 9, made = [];
  for (let i = 0; i < n; i++) {
    const w = el('div', 'win'); w.innerHTML = '<b></b>'; w.style.setProperty('--p', icons[i % icons.length]);
    const a = i / n * 6.283 + rnd(-.2, .2), x = Math.cos(a) * W * .34, y = Math.sin(a) * H * .3;
    const from = `translate(calc(-50% + ${x * 3}px), calc(-50% + ${y * 3}px)) perspective(900px) rotateY(${rnd(-80, 80)}deg) rotateX(${rnd(-50, 50)}deg) scale(.5)`;
    const to = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) perspective(900px) rotateY(${rnd(-12, 12)}deg) rotate(${rnd(-6, 6)}deg)`;
    play(w, [{ transform: from, opacity: 0 }, { transform: to, opacity: 1 }], { duration: 900, delay: i * 70, easing: ease });
    made.push([w, to]);
  }
  await wait(1500);
  made.forEach(([w, to], i) => setTimeout(() => {
    const [x, y] = center(w);
    spawn(x, y, 26, { min: 1, max: 7, rmin: 4, rmax: 22 }); spawn(x, y, 10, { spark: true, rmin: 6, rmax: 18, lmin: 300, lmax: 800 });
    sfx.pop(rnd(.8, 1.4));
    play(w, [{ transform: to, opacity: 1 }, { transform: to + ' scale(1.25)', opacity: 0 }], { duration: 320, easing: 'ease-out' }).onfinish = () => w.remove();
  }, i * 90));
}
function streak() {
  const s = el('div', 'streak');
  play(s, [{ transform: 'scaleX(0) rotate(-8deg)', opacity: 0 }, { transform: 'scaleX(1) rotate(-8deg)', opacity: 1, offset: .4 }, { transform: 'scaleX(1.2) rotate(-8deg)', opacity: 0 }], { duration: 1100, easing: 'ease-out' }).onfinish = () => s.remove();
}
const letters = 'Raphaël';
function showName() {
  nameBtn.innerHTML = [...letters].map(c => `<span class="lw"><span class="s" aria-hidden="true">${c}</span><span class="l">${c}</span></span>`).join('');
  nameBtn.classList.add('on');
  [...nameBtn.children].forEach((l, i) => {
    play(l, [{ transform: 'translateY(.6em) scale(.2)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: reduce ? 400 : 900, delay: i * 110, easing: 'cubic-bezier(.2,1.5,.4,1)' });
    if (!reduce) setTimeout(() => { const [x, y] = center(l); spawn(x, y, 16, { min: 2, max: 8, rmin: 6, rmax: 26 }); spawn(x, y, 8, { spark: true, rmin: 8, rmax: 22, lmin: 300, lmax: 700 }); sfx.pop(1 + i * .08); }, i * 110);
    l.lastChild.animate([{ backgroundPosition: '130% 0, 0 0' }, { backgroundPosition: '-130% 0, 0 0' }], { duration: 2600, delay: 1500 + i * 70, endDelay: 900, iterations: Infinity, easing: 'ease-in-out' });
  });
  nameBtn.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-10px)' }], { duration: 2600, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' });
  setTimeout(() => { armed = true; want ? nameBtn.click() : cue.classList.add('on'); }, 900 + letters.length * 110);
}

let started = false, armed = false, want = false;
orb.addEventListener('click', async () => {
  if (started) return; started = true;
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; }
  sfx.chime();
  window.World && World.prepare();  // déjà fait pendant l'attente, sauf clic très rapide
  const [x, y] = center(orb);
  door.classList.add('burst'); rays.classList.add('on'); ambient = false;
  // le poisson de la bulle s'échappe, le banc s'égaille et d'autres arrivent
  pet.home = false; pet.vx = 6; pet.vy = -2; pet.ox = 0; pet.oy = 0; fish.push(pet);
  fish.forEach(f => { const d = Math.hypot(f.x - x, f.y - y) || 1; f.vx += (f.x - x) / d * 9; f.vy += (f.y - y) / d * 9; });
  for (let i = 0; i < (W < 600 ? 6 : 12); i++) { const f = newFish(i % 2 ? -60 : W + 60, rnd(H * .15, H * .85)); f.vx = i % 2 ? 7 : -7; fish.push(f); }
  if (reduce) { showName(); return; }
  const flash = el('div');
  Object.assign(flash.style, { position: 'absolute', inset: 0, background: `radial-gradient(circle at ${x}px ${y}px,#fff 0,rgba(255,255,255,.7) 25%,transparent 60%)`, pointerEvents: 'none' });
  play(flash, [{ opacity: 1 }, { opacity: 0 }], { duration: 700 }).onfinish = () => flash.remove();
  shockwave(x, y);
  spawn(x, y, 240, { min: 3, max: 17, rmin: 5, rmax: 44, lmin: 1400, lmax: 3600 });
  spawn(x, y, 90, { spark: true, min: 2, max: 12, rmin: 6, rmax: 20, lmin: 400, lmax: 1200 });
  await wait(220); aurora(); sfx.swoosh();
  await wait(260); windows();
  await wait(520); streak();
  await wait(1600);
  shockwave(W / 2, H / 2, 2); showName();
});

nameBtn.addEventListener('click', async () => {
  if (!armed) { want = nameBtn.classList.contains('on'); return; }  // clic pendant l'apparition : on le garde
  armed = false;
  cue.classList.remove('on'); sfx.swoosh();
  [...nameBtn.children].forEach((l, i) => setTimeout(() => {
    const [x, y] = center(l);
    if (!reduce) { spawn(x, y, 34, { min: 1, max: 6, up: -4, rmin: 5, rmax: 30, lmin: 1500, lmax: 3000 }); sfx.pop(.7 + i * .1); }
    l.getAnimations({ subtree: true }).forEach(a => a.cancel());
    l.classList.add('out');
    l.style.transform = reduce ? 'none' : `translateY(-110vh) rotate(${rnd(-50, 50)}deg) scale(.5)`;
    l.style.opacity = 0;
  }, reduce ? 0 : i * 80));
  await wait(reduce ? 200 : 650);
  await (window.World && World.reveal(reduce));   // première visite : l'intro reste là tant que les shaders se compilent
  intro.classList.add('gone');
  document.querySelectorAll('.hud').forEach(h => h.classList.add('on'));
  await wait(1900);
  running = false; intro.remove();
});
}
