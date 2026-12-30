/* The contour is drawn and read by the real library. TA is altis-labs/cornerstoneTools master,
   TB has upstream's 2020 fix and one for rows through a vertex, TC also reads whole pixels at their centres. */
'use strict';
const $ = id => document.getElementById(id), el = $('el'), N = 512;
const libs = { A: TA, B: TB, C: TC }, reader = {}, inPoly = {};
for (const k in libs) {
  Object.assign(libs[k].external, { cornerstone, cornerstoneMath, Hammer });
  reader[k] = new libs[k].FreehandRoiTool();
  inPoly[k] = libs[k].importInternal('util/freehandUtils').pointInFreehand;
}
const RAMP = ['#0e3d7e', '#1757ac', '#2370cd', '#519ced', '#9dc8f7', '#e4f1ff'].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
const ramp = t => { t = Math.max(0, Math.min(1, t)) * (RAMP.length - 1); const i = Math.min(RAMP.length - 2, t | 0), f = t - i; return `rgb(${RAMP[i].map((c, k) => Math.round(c + (RAMP[i + 1][k] - c) * f))})`; };

let cases, image, tool, points = null, shown = 'A', masks = {}, job = 0, wanted = 0;

// Which pixels a build counts, asking its own pointInFreehand the way its statistics do
function mask(k, P) {
  const xs = P.map(p => p.x), ys = P.map(p => p.y), set = new Set();
  let l = Math.min(...xs), t = Math.min(...ys), w = Math.max(...xs) - l, h = Math.max(...ys) - t, half = 0;
  if (k === 'C') { const r = Math.ceil(l + w), b = Math.ceil(t + h); l = Math.max(0, Math.floor(l)); t = Math.max(0, Math.floor(t)); w = Math.min(N, r) - l; h = Math.min(N, b) - t; half = 0.5; }
  const L = Math.round(l), T = Math.round(t);
  for (let y = t, j = 0; y < t + h; y++, j++) for (let x = l, i = 0; x < l + w; x++, i++) if (inPoly[k](P, { x: x + half, y: y + half })) set.add((T + j) * N + L + i);
  return set;
}
const handles = P => P.map(p => ({ x: p.x, y: p.y }));
function read(k, P) { const d = { handles: { points: handles(P) } }; reader[k].updateCachedStats(image, el, d); const s = d.meanStdDev; return s && s.count ? { ...s, area: d.area } : { count: 0, area: d.area }; }

function measure() {
  const body = $('stats').tBodies[0];
  if (!points) { body.innerHTML = ''; masks = {}; marks(); map(); return; }
  const s = {}; for (const k in libs) { s[k] = read(k, points); masks[k] = mask(k, points); }
  const f = v => v === undefined || Number.isNaN(v) ? 'none' : Math.round(v).toLocaleString('en');
  const rows = [['Mean HU', 'mean'], ['SD', 'stdDev'], ['Min HU', 'min'], ['Max HU', 'max'], ['Pixels', 'count'], ['Area mm²', 'area']];
  body.innerHTML = rows.map(([n, key]) => `<tr><th scope="row">${n}</th>${['A', 'B', 'C'].map(k => `<td class="${k === shown ? 'on' : ''}" data-k="${k}" data-key="${key}">${f(s[k][key]).replace('-', '−')}</td>`).join('')}</tr>`).join('');
  marks(); map();
}

function marks() {
  const c = $('marks'), r = c.getBoundingClientRect(), d = devicePixelRatio || 1;
  c.width = r.width * d; c.height = r.height * d; const g = c.getContext('2d'); g.scale(d, d);
  if (!points || !masks.C || !image) return;
  const got = masks[shown], want = masks.C, put = (i, col) => {
    const x = i % N, y = (i - x) / N, a = cornerstone.pixelToCanvas(el, { x, y }), b = cornerstone.pixelToCanvas(el, { x: x + 1, y: y + 1 }), k = canvasScale();
    g.fillStyle = col; const w = (b.x - a.x) / k, gap = w > 4 ? 1 : 0; g.fillRect(a.x / k + gap / 2, a.y / k + gap / 2, w - gap, w - gap);
  };
  g.globalAlpha = .72;
  want.forEach(i => got.has(i) || put(i, '#e76624')); got.forEach(i => want.has(i) || put(i, '#338ced'));
}
const canvasScale = () => { const c = el.querySelector('canvas'); return c.width / c.getBoundingClientRect().width; };

function setTool(P) {
  TA.clearToolState(el, 'FreehandRoi');
  if (P) {
    const hs = P.map(p => ({ ...p, highlight: true, active: true })); hs.forEach((h, i) => { h.lines = [hs[(i + 1) % hs.length]]; });
    TA.addToolState(el, 'FreehandRoi', { visible: true, active: false, invalidated: true, canComplete: false, roi: { id: 1, color: '#f4f6f8' }, handles: { points: hs, textBox: {} } });
  }
  cornerstone.updateImage(el);
}
function view(P, fill = .42) {
  const xs = P.map(p => p.x), ys = P.map(p => p.y), w = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 14), v = cornerstone.getViewport(el);
  v.scale = Math.min(20, fill * el.clientWidth / w); v.pixelReplication = v.scale > 4;
  v.translation = { x: N / 2 - (Math.max(...xs) + Math.min(...xs)) / 2, y: N / 2 - (Math.max(...ys) + Math.min(...ys)) / 2 };
  cornerstone.setViewport(el, v);
}
function show(P, keepView) { stopDrawing(); points = P; setTool(P); if (!keepView) view(P); measure(); }

async function load(i) {
  const mine = ++wanted, c = cases[i], buf = await new Response((await fetch('cases/' + c.file)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if (mine !== wanted) return;   // another scan was chosen meanwhile
  const hu = new Int16Array(buf); let lo = 1e9, hi = -1e9; for (const x of hu) { if (x < lo) lo = x; if (x > hi) hi = x; }
  image = { imageId: 'case:' + i, minPixelValue: lo, maxPixelValue: hi, slope: 1, intercept: 0, windowCenter: -400, windowWidth: 1500, getPixelData: () => hu, rows: N, columns: N, height: N, width: N, color: false, columnPixelSpacing: c.spacing[1], rowPixelSpacing: c.spacing[0], sizeInBytes: hu.byteLength };
  cornerstone.displayImage(el, image);
  if (!tool) {
    TA.addTool(TA.FreehandRoiTool); TA.setToolActive('FreehandRoi', { mouseButtonMask: 1 }); tool = TA.getToolForElement(el, 'FreehandRoi');
    tool.setStyle({ lineWidth: { selected: 2, active: 2, passive: 1 }, handleSize: { selected: 2, active: 2, passive: 2 } });
    tool.setCurrentRoi({ id: 1, color: '#f4f6f8' }); tool.setToolRoiStates({ selectedContourToolRoiId: 1, visibleToolRoiIds: [1] }); tool.setOnContourDoubleClicked(() => {});
    TA.setToolEnabled('FreehandRoi');
  }
  show(c.points.map(([x, y]) => ({ x, y })));
}

function startDrawing() {
  endOpen(); points = null; setTool(null); measure(); TA.setToolActive('FreehandRoi', { mouseButtonMask: 1 }); el.classList.add('drawing');
  const v = cornerstone.getViewport(el); if (v.scale > 12) { v.scale = 12; cornerstone.setViewport(el, v); }
  $('hint').hidden = false; $('hint').textContent = 'Hold and draw around something. Or place points one by one and press the first one to close.';
}
// Ends a contour that is still open, also one that crosses itself
function endOpen() { if (!tool || !tool._drawing) return; tool.completeDrawing(el); if (tool._drawing) tool._endDrawing(el); }
function stopDrawing() { if (!tool) return; endOpen(); TA.setToolEnabled('FreehandRoi'); el.classList.remove('drawing'); $('hint').hidden = true; }
el.addEventListener('cornerstonetoolsmeasurementcompleted', () => setTimeout(() => {
  if (!el.classList.contains('drawing')) return;
  const d = (TA.getToolState(el, 'FreehandRoi') || { data: [] }).data.at(-1); if (!d || d.handles.points.length < 3) return;
  points = d.handles.points.map(p => ({ x: p.x, y: p.y })); stopDrawing(); setTool(points); measure();
}));
// The library only closes a loop let go within 6 pixels of its start. Here letting go always closes it.
const letGo = () => setTimeout(() => { if (!el.classList.contains('drawing') || !tool._drawing || !loop) return; const d = TA.getToolState(el, 'FreehandRoi').data[0]; if (d && d.handles.points.length > 2) endOpen(); else startDrawing(); });
let loop = false;
el.addEventListener('cornerstonetoolsmousedrag', () => { loop = true; }); el.addEventListener('cornerstonetoolstouchdrag', () => { loop = true; });
el.addEventListener('pointerdown', () => { loop = false; }, true); addEventListener('mouseup', letGo); addEventListener('touchend', letGo);
el.addEventListener('cornerstoneimagerendered', marks);

// The same outline placed all over the image, read by the fork's own function
const G = 24, KEEP = 12;
function wrongShare(P) {
  let wrong = 0, n = 0; const xs = P.map(p => p.x), ys = P.map(p => p.y), l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys);
  const step = Math.max(1, (r - l) / 16, (b - t) / 16);
  for (let y = t + step * .37; y < b; y += step) for (let x = l + step * .41; x < r; x += step) { const q = { x, y }, a = inPoly.A(P, q), g = inPoly.B(P, q); n += a || g; wrong += a !== g; }
  return n ? wrong / n : 0;
}
const middle = P => { const xs = P.map(p => p.x), ys = P.map(p => p.y); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; };
const at = (P, x, y) => { const [cx, cy] = middle(P); return P.map(p => ({ x: p.x + x - cx, y: p.y + y - cy })); };
function map() {
  const c = $('map'), g = c.getContext('2d'), mine = ++job, z = c.width / G;
  if (!points) { g.fillStyle = '#14171a'; g.fillRect(0, 0, c.width, c.height); $('mapread').textContent = ''; return; }
  const P = points; let k = 0; const share = [];
  (function some() {
    if (mine !== job) return; const until = performance.now() + 12;
    while (k < G * G && performance.now() < until) { share[k] = wrongShare(at(P, (k % G + .5) * N / G, ((k / G | 0) + .5) * N / G)); k++; }
    if (k < G * G) return requestAnimationFrame(some);
    const top = Math.max(.1, Math.ceil(Math.max(...share) * 10) / 10); $('rampmax').textContent = Math.round(top * 100) + '%';
    share.forEach((s, i) => { g.fillStyle = ramp(s / top); g.fillRect(i % G * z, (i / G | 0) * z, z + .5, z + .5); });
    const [x, y] = middle(P); g.lineWidth = 6; for (const col of ['#0e1012', '#fff']) { g.strokeStyle = col; g.beginPath(); g.arc(x / N * c.width, y / N * c.height, 14, 0, 7); g.stroke(); g.lineWidth = 3; }
    $('mapread').textContent = `Here the fork gets about ${Math.round(100 * wrongShare(P))}% of the pixels wrong.`; c.dataset.ready = '1';
  })(); c.dataset.ready = '';
}
function moveTo(x, y) { if (!points) return; const [cx, cy] = middle(points), w = Math.max(...points.map(p => Math.abs(p.x - cx))) + 1, h = Math.max(...points.map(p => Math.abs(p.y - cy))) + 1; show(at(points, Math.max(w, Math.min(N - w, x)), Math.max(h, Math.min(N - h, y)))); }
$('map').addEventListener('click', e => { const r = e.target.getBoundingClientRect(); moveTo((e.clientX - r.left) / r.width * N, (e.clientY - r.top) / r.height * N); });
$('map').addEventListener('keydown', e => { const d = { ArrowLeft: [-KEEP, 0], ArrowRight: [KEEP, 0], ArrowUp: [0, -KEEP], ArrowDown: [0, KEEP] }[e.key]; if (!d || !points) return; e.preventDefault(); const [x, y] = middle(points); moveTo(x + d[0], y + d[1]); });

document.querySelectorAll('.pick').forEach(b => b.addEventListener('click', () => { shown = b.dataset.b; document.querySelectorAll('.pick').forEach(o => o.setAttribute('aria-pressed', o === b)); document.querySelectorAll('#stats td').forEach(t => t.classList.toggle('on', t.dataset.k === shown)); marks(); }));
$('draw').onclick = startDrawing; $('reset').onclick = () => load($('case').value); $('case').onchange = e => load(e.target.value);
const zoom = f => { const v = cornerstone.getViewport(el); v.scale = Math.max(1, Math.min(30, v.scale * f)); v.pixelReplication = v.scale > 4; cornerstone.setViewport(el, v); };
$('in').onclick = () => zoom(1.3); $('out').onclick = () => zoom(1 / 1.3);

function results(s) {
  document.querySelectorAll('.n').forEach(e => { e.textContent = s.n; });
  $('t50').textContent = s.off50; $('tl').textContent = s.below + ' HU'; $('tr').textContent = s.above + ' HU'; $('tm').textContent = s.share + '%'; $('after').textContent = s.afterFix50;
  $('tab').tBodies[0].innerHTML = [20, 50, 100].map(h => `<tr><td>${h} HU</td><td>${s['off' + h]} of ${s.n}</td></tr>`).join('');
  const c = $('dots'), g = c.getContext('2d'), z = c.width / N; g.strokeStyle = '#2a2f34'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(c.width, c.height); g.stroke();
  const off = d => Math.abs(d[3] - d[4]);
  [...s.dots].sort((a, b) => off(a) - off(b)).forEach(d => { g.beginPath(); g.arc(d[1] * z, d[2] * z, 9, 0, 7); g.fillStyle = ramp(off(d) / 150); g.fill(); g.strokeStyle = '#14171a'; g.stroke(); });
  const tip = $('tip'), hover = e => {
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * N, y = (e.clientY - r.top) / r.height * N; let best, bd = 14;
    for (const d of s.dots) { const q = Math.hypot(d[1] - x, d[2] - y); if (q < bd) { bd = q; best = d; } }
    tip.hidden = !best; if (!best) return; const neg = v => String(v).replace('-', '−');
    tip.innerHTML = `${best[0]}<br>Fork ${neg(best[3])} HU, fixed ${neg(best[4])} HU<br>Misses ${best[6]} of ${best[5]} pixels, adds ${best[7]}`;
    tip.style.left = Math.max(0, Math.min(r.width - 200, best[1] / N * r.width - 100)) + 'px'; tip.style.top = (best[2] / N * r.height + (best[2] > 400 ? -86 : 14)) + 'px';
  };
  c.addEventListener('pointermove', hover); c.addEventListener('pointerdown', hover); c.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') tip.hidden = true; });
}

(async () => {
  TA.init({ showSVGCursors: false }); cornerstone.enable(el);
  cases = await (await fetch('cases/cases.json')).json();
  $('case').innerHTML = cases.map((c, i) => `<option value="${i}">${c.pid.replace('LIDC-IDRI-', 'LIDC ')}, mean off by ${c.off} HU</option>`).join('');
  results(await (await fetch('study.json')).json()); await load(0);
  addEventListener('resize', () => { cornerstone.resize(el, false); marks(); }); document.body.dataset.ready = '1';
})();
