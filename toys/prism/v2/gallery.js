// All portraits share one coordinate system. Changing the mask keeps the face in place.
const styles = [
  ['灰阶切面', '#695f55'], ['厚涂油彩', '#a76a4a'], ['金黄笔触', '#d3a526'],
  ['普鲁士蓝', '#48649a'], ['淡彩水痕', '#d9b69b'], ['水彩晕染', '#ba967e'],
  ['黄绿油彩', '#9a963e'], ['动画平涂', '#e7ba9e'], ['双色套印', '#d1b832'],
  ['波普撞色', '#e25332'], ['彩点肌理', '#937956'], ['纸上淡彩', '#bb9b8b'],
  ['明暗漫画', '#41404b'], ['浓彩水印', '#c37846'], ['橙蓝油彩', '#347e82'],
  ['彩色切面', '#da7138'], ['折纸肖像', '#816e5e'], ['暖色叠印', '#b2653c'],
  ['铅笔素描', '#888879'], ['明彩速写', '#d2996d'], ['灰调素描', '#a39d89'],
  ['极简线稿', '#bcb09b'], ['细点着色', '#c0a477'], ['橘色光晕', '#d28b59'],
  ['雾彩肖像', '#9da5b1']
];
const total = styles.length;
const modes = { voronoi: 'Voronoi', jagged: 'Torn paper', slats: 'Spectrum' };
const pad = (n) => String(n).padStart(2, '0');
const $ = (id) => document.getElementById(id);
const localImage = (i) => '../portraits/' + pad(i + 1) + '.webp';
const originalImage = (i) => 'https://cdn.jsdelivr.net/gh/tripodxu/blog-picture-source@main/2' + i + '.png';
const rawImage = (i) => 'https://raw.githubusercontent.com/tripodxu/blog-picture-source/main/2' + i + '.png';
const mosaic = $('mosaic');
const art = $('artDialog');
const sheet = $('sheetDialog');
const shards = [], swatches = [], artTicks = [];
let currentMode = 'voronoi', cutCount = 0, artIndex = 0, autoTimer = null;

// Retain every original corner, then subdivide the longest spans until there are
// 24 vertices. Equal vertex counts let CSS interpolate between all three cuts.
function cssPolygon(points) {
  const lengths = points.map(([x,y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    return Math.hypot(nx - x, ny - y);
  });
  const divisions = points.map(() => 1);
  for (let count = points.length; count < 24; count++) {
    let best = 0;
    for (let i = 1; i < points.length; i++) {
      if (lengths[i] / divisions[i] > lengths[best] / divisions[best]) best = i;
    }
    divisions[best]++;
  }
  const vertices = [];
  points.forEach(([x,y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    for (let k = 0; k < divisions[i]; k++) {
      const t = k / divisions[i];
      vertices.push((x + (nx - x) * t).toFixed(2) + '% ' + (y + (ny - y) * t).toFixed(2) + '%');
    }
  });
  return 'polygon(' + vertices.join(',') + ')';
}
const square = [[0,0],[100,0],[100,100],[0,100]];
// Clip a convex polygon to the positive half-plane of a signed distance.
function clipHalfPlane(poly, distance) {
  const out = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], a = distance(p), b = distance(q);
    if (a >= 0) out.push(p);
    if ((a >= 0) !== (b >= 0)) {
      const t = a / (a - b);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return out;
}
function voronoi() {
  const seeds = Array.from({length: total}, (_, i) => [
    (i % 5 + .12 + Math.random() * .76) * 20,
    (Math.floor(i / 5) + .12 + Math.random() * .76) * 20
  ]);
  return seeds.map(([x,y], i) => {
    let cell = square;
    seeds.forEach(([a,b], j) => {
      if (i !== j) cell = clipHalfPlane(cell, ([u,v]) => (u - (x+a)/2) * (x-a) + (v - (y+b)/2) * (y-b));
    });
    return cell;
  });
}
// Neighbouring paper pieces use the same torn edge in opposite directions.
function tornPaper() {
  const axis = () => Array.from({length: 6}, (_, i) => i * 20 + (i > 0 && i < 5 ? (Math.random() - .5) * 8 : 0));
  const xs = axis(), ys = axis();
  function edge(x, y, dx, dy, outer) {
    return Array.from({length: 7}, (_, k) => {
      const jitter = (k === 0 || k === 6 || outer) ? 0 : (Math.random() - .5) * 3;
      return [x + dx * k / 6 + (dy ? jitter : 0), y + dy * k / 6 + (dx ? jitter : 0)];
    });
  }
  const horizontal = ys.map((y,r) => xs.slice(0,5).map((x,c) => edge(x,y,xs[c+1]-x,0,r === 0 || r === 5)));
  const vertical = ys.slice(0,5).map((y,r) => xs.map((x,c) => edge(x,y,0,ys[r+1]-y,c === 0 || c === 5)));
  return Array.from({length: total}, (_,i) => {
    const r = Math.floor(i/5), c = i%5;
    return [...horizontal[r][c].slice(0,-1), ...vertical[r][c+1].slice(0,-1),
      ...horizontal[r+1][c].slice(1).reverse(), ...vertical[r][c].slice(1).reverse()];
  });
}
function spectralSlats() {
  const angle = (18 + Math.random() * 24) * (Math.random() > .5 ? 1 : -1) * Math.PI / 180;
  const project = ([x,y]) => x * Math.cos(angle) + y * Math.sin(angle);
  const extremes = square.map(project), min = Math.min(...extremes), step = (Math.max(...extremes) - min) / total;
  return Array.from({length: total}, (_, i) => {
    const a = min + i * step, b = a + step;
    return clipHalfPlane(clipHalfPlane(square, p => project(p)-a), p => b-project(p));
  });
}
// Spread strong hues and drawing styles across the opening plate in reading order.
const openingOrder = [0, 2, 23, 7, 3, 14, 16, 1, 9, 21, 18, 13, 8, 6, 11, 24, 12, 4, 15, 19, 10, 22, 17, 20, 5];
function recompose() {
  const regions = currentMode === 'voronoi' ? voronoi() : currentMode === 'jagged' ? tornPaper() : spectralSlats();
  const order = openingOrder.slice();
  if (cutCount > 0) {
    for (let i = total - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
  }
  regions.forEach((poly, i) => { shards[order[i]].style.clipPath = cssPolygon(poly); });
  $('cutNo').textContent = String(++cutCount).padStart(3, '0');
  $('modeLabel').textContent = modes[currentMode];
}
function setMode(mode) {
  currentMode = mode;
  document.querySelector('input[value="' + mode + '"]').checked = true;
  recompose();
}
function loadPortrait(img, i) {
  img.onerror = () => {
    if (img.src.endsWith('.webp')) img.src = originalImage(i);
    else if (img.src === originalImage(i)) img.src = rawImage(i);
    else img.onerror = null;
  };
  img.src = localImage(i);
}
// The stage and both contact sheets share one decoded bitmap. Larger files are
// requested only when a visitor opens an individual plate.
function atlasPortrait(i) {
  const img = new Image();
  img.alt = ''; img.className = 'atlas-image';
  img.style.setProperty('--sheet-x', -(i % 5) * 100 + '%');
  img.style.setProperty('--sheet-y', -Math.floor(i / 5) * 100 + '%');
  img.onerror = () => {
    img.className = 'single-image';
    loadPortrait(img, i);
  };
  img.src = './contact-sheet.webp';
  return img;
}
function inspect(i) {
  mosaic.classList.toggle('is-inspecting', i >= 0);
  shards.forEach((s, n) => s.classList.toggle('is-active', n === i));
  swatches.forEach((s, n) => s.classList.toggle('is-active', n === i));
  $('pieceText').textContent = i >= 0 ? pad(i + 1) + '  /  ' + styles[i][0] : '点选碎片，查看原画';
}
function bindInspection(el, i) {
  el.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') inspect(i); });
  el.addEventListener('pointerleave', () => inspect(-1));
  el.addEventListener('focus', () => inspect(i));
  el.addEventListener('blur', () => inspect(-1));
}
function styleButton(i) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.ariaLabel = '查看第 ' + (i + 1) + ' 幅，' + styles[i][0];
  btn.style.setProperty('--swatch', styles[i][1]);
  btn.addEventListener('click', () => showArt(i));
  return btn;
}
function makeCard(i) {
  const btn = styleButton(i);
  btn.className = 'card';
  const wrap = document.createElement('span');
  wrap.className = 'card-image';
  const portrait = document.createElement('span');
  portrait.className = 'card-portrait';
  portrait.append(atlasPortrait(i));
  wrap.append(portrait);
  const meta = document.createElement('span'), num = document.createElement('small');
  meta.className = 'card-meta'; num.textContent = pad(i + 1);
  meta.append(num, styles[i][0]); btn.append(wrap, meta);
  return btn;
}
styles.forEach((style, i) => {
  const shard = styleButton(i);
  shard.className = 'shard'; shard.tabIndex = -1;
  shard.append(atlasPortrait(i)); mosaic.append(shard); shards.push(shard);
  bindInspection(shard, i);
  const swatch = styleButton(i);
  swatch.tabIndex = i === 0 ? 0 : -1;
  $('specBar').append(swatch); swatches.push(swatch);
  bindInspection(swatch, i);
  const tick = styleButton(i);
  $('artStrip').append(tick); artTicks.push(tick);
  $('sheetGrid').append(makeCard(i));
});
[0, 2, 3, 9, 15, 18].forEach(i => $('previewGrid').append(makeCard(i)));
recompose();
document.querySelector('.mode-options').addEventListener('change', e => setMode(e.target.value));
$('shuffleBtn').addEventListener('click', recompose);
$('autoBtn').addEventListener('click', () => {
  if (autoTimer !== null) { clearInterval(autoTimer); autoTimer = null; }
  else autoTimer = setInterval(() => { if (!art.open && !sheet.open && !document.hidden) recompose(); }, 4800);
  $('autoBtn').setAttribute('aria-checked', String(autoTimer !== null));
});
function showSheet() { if (!sheet.open) sheet.showModal(); }
function showArt(i) {
  artIndex = (i + total) % total;
  const title = styles[artIndex][0];
  $('artTitle').textContent = title;
  $('artNumber').textContent = 'PLATE ' + pad(artIndex + 1) + ' / ' + total;
  $('artImage').alt = title + '风格的完整肖像';
  loadPortrait($('artImage'), artIndex);
  $('articleLink').hidden = artIndex !== 2;
  $('originalLink').href = originalImage(artIndex);
  artTicks.forEach((tick,n) => {
    tick.setAttribute('aria-current', String(n === artIndex));
    tick.tabIndex = n === artIndex ? 0 : -1;
  });
  if (!art.open) { inspect(-1); art.showModal(); }
}
$('sheetBtn').addEventListener('click', showSheet);
$('sheetClose').addEventListener('click', () => sheet.close());
$('artClose').addEventListener('click', () => art.close());
$('prevArt').addEventListener('click', () => showArt(artIndex - 1));
$('nextArt').addEventListener('click', () => showArt(artIndex + 1));
art.addEventListener('close', () => { inspect(-1); recompose(); });
for (const dialog of [art, sheet]) {
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
  });
}
$('specBar').addEventListener('keydown', e => {
  const direction = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
  if (!direction) return;
  e.preventDefault();
  const i = swatches.indexOf(e.target);
  e.target.tabIndex = -1;
  const next = swatches[(i + direction + total) % total];
  next.tabIndex = 0; next.focus();
});
let touchStart;
$('artImage').addEventListener('touchstart', e => { touchStart = e.touches[0]; }, {passive: true});
$('artImage').addEventListener('touchend', e => {
  if (!touchStart) return;
  const dx = e.changedTouches[0].clientX - touchStart.clientX, dy = e.changedTouches[0].clientY - touchStart.clientY;
  if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) showArt(artIndex + (dx > 0 ? -1 : 1));
  touchStart = null;
}, {passive: true});
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  const key = e.key.toLowerCase();
  if (art.open) {
    if (key === 'arrowleft' || key === 'arrowright') {
      e.preventDefault(); showArt(artIndex + (key === 'arrowleft' ? -1 : 1));
      if ($('artStrip').contains(document.activeElement)) artTicks[artIndex].focus();
    }
  } else if (sheet.open) {
    if (key === 'g') sheet.close();
  } else if (key === 'g') showSheet();
  else if (key === 'a') $('autoBtn').click();
  else if (['1','2','3'].includes(key)) setMode(Object.keys(modes)[Number(key) - 1]);
  else if (e.code === 'Space' && !e.target.closest('button, a, input')) { e.preventDefault(); recompose(); }
});
