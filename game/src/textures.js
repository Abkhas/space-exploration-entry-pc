import * as THREE from '../vendor/three.module.js';
import { rng } from './data.js';

// ---------------------------------------------------------------- noise ----
function hash2(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const smooth = (t) => t * t * (3 - 2 * t);

function noise2(x, y, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = smooth(x - xi);
  const v = smooth(y - yi);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function fbm(x, y, seed, oct = 4) {
  let v = 0;
  let amp = 0.5;
  let f = 1;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    v += amp * noise2(x * f, y * f, seed + i * 131);
    norm += amp;
    f *= 2.03;
    amp *= 0.5;
  }
  return v / norm;
}

const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);

function parseHex(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function ramp(stops, t) {
  const n = stops.length - 1;
  const x = clamp01(t) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const f = x - i;
  const a = stops[i];
  const b = stops[i + 1];
  return [
    a[0] + (b[0] - a[0]) * f,
    a[1] + (b[1] - a[1]) * f,
    a[2] + (b[2] - a[2]) * f,
  ];
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(canvas, { srgb = true, wrap = false, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (wrap) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

// -------------------------------------------------------------- planets ----
export function planetTexture(spec) {
  const w = spec.res || 512;
  const h = w / 2;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const data = img.data;
  const stops = spec.palette.map(parseHex);
  const seed = spec.seed || 7;
  const bands = spec.bands || 7;
  const kind = spec.kind || 'rock';
  const gas = kind === 'gas' || kind === 'deep';
  const ember = kind === 'molten' || kind === 'ember';

  const emissive = ember ? new Uint8ClampedArray(w * h * 3) : null;

  // crater field for solid worlds
  const craters = [];
  if (!gas) {
    let s = seed * 9301 + 49297;
    const rand = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
    for (let i = 0; i < 16; i++) {
      craters.push({ x: rand(), y: 0.12 + rand() * 0.76, r: 0.008 + rand() * 0.045, d: 0.35 + rand() * 0.65 });
    }
  }

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const lat = (v - 0.5) * 2;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      // cylindrical-ish sampling
      const nx = u * 7.2;
      const ny = v * 3.6;
      let t = 0;

      if (gas) {
        const warp = fbm(nx * 0.9 + 4.1, ny * 2.4, seed, 4);
        const fine = fbm(nx * 6.5, ny * 22, seed + 9, 3);
        const band = Math.sin((v * bands + (warp - 0.5) * 2.6 + Math.sin(u * 6.283 * 0.7) * 0.06) * Math.PI * 2);
        t = 0.5 + band * 0.26 + (fine - 0.5) * 0.3;
        t += Math.pow(Math.abs(lat), 2.2) * 0.16;
        // storm oval
        const sx = (u - 0.63) / 0.085;
        const sy = (v - 0.62) / 0.032;
        const sd = Math.sqrt(sx * sx + sy * sy);
        if (sd < 1) {
          const swirl = fbm(nx * 9 + 11, ny * 9, seed + 3, 3);
          t = t * (0.72 + sd * 0.28) + 0.2 * swirl;
        }
      } else {
        let base = fbm(nx * 0.8, ny * 1.9, seed, 5);
        let detail = fbm(nx * 4.6, ny * 4.6, seed + 21, 4);
        t = 0.18 + base * 0.62 + (detail - 0.5) * 0.22;
        // craters
        for (let ci = 0; ci < craters.length; ci++) {
          const c = craters[ci];
          let dx = u - c.x;
          if (dx > 0.5) dx -= 1;
          if (dx < -0.5) dx += 1;
          const dy = (v - c.y) * 0.55;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < c.r) {
            const k = d / c.r;
            if (k < 0.72) t -= 0.1 * c.d;
            else if (k < 0.92) t += 0.16 * c.d;
            else t -= 0.04 * c.d;
          }
        }
        if (kind === 'bone') {
          const marble = fbm(nx * 12, ny * 2.2, seed + 44, 3);
          t += (marble - 0.5) * 0.18;
        }
        if (kind === 'ice') {
          const rid = Math.abs(fbm(nx * 3.4, ny * 3.4, seed + 8, 4) - 0.5);
          if (rid < 0.025) t += 0.2;
          const cap = Math.abs(lat);
          if (cap > 0.72) t += (cap - 0.72) * 0.8;
        }
      }

      const col = ramp(stops, t);
      const i = (y * w + x) * 4;
      data[i] = col[0];
      data[i + 1] = col[1];
      data[i + 2] = col[2];
      data[i + 3] = 255;

      if (emissive) {
        // glowing seams and pools for molten/ember worlds
        const seam = Math.abs(fbm(nx * 3.1 + 8, ny * 3.1, seed + 5, 4) - 0.5);
        let e = 0;
        if (seam < 0.032) e = 1 - seam / 0.032;
        e = Math.max(e, Math.max(0, (t - 0.62)) * 1.9);
        e *= 0.55 + 0.45 * fbm(nx * 14, ny * 14, seed + 12, 2);
        const ei = (y * w + x) * 3;
        emissive[ei] = 255 * e;
        emissive[ei + 1] = 130 * e * e;
        emissive[ei + 2] = 40 * e * e;
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  // painted brush pass: a few translucent latitude strokes
  const brush = rng(seed * 17 + 3);
  ctx.globalCompositeOperation = 'overlay';
  for (let i = 0; i < 26; i++) {
    const yy = brush() * h;
    const grad = ctx.createLinearGradient(0, yy, w, yy + 10);
    grad.addColorStop(0, 'rgba(255,235,205,0.05)');
    grad.addColorStop(0.5, 'rgba(255,220,180,0.02)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, yy, w, 2 + brush() * 8);
  }
  ctx.globalCompositeOperation = 'source-over';

  const map = toTexture(canvas, { srgb: true });
  let emissiveMap = null;
  if (emissive) {
    const ec = makeCanvas(w, h);
    const ectx = ec.getContext('2d');
    const eimg = ectx.createImageData(w, h);
    for (let p = 0; p < w * h; p++) {
      eimg.data[p * 4] = emissive[p * 3];
      eimg.data[p * 4 + 1] = emissive[p * 3 + 1];
      eimg.data[p * 4 + 2] = emissive[p * 3 + 2];
      eimg.data[p * 4 + 3] = 255;
    }
    ectx.putImageData(eimg, 0, 0);
    emissiveMap = toTexture(ec, { srgb: true });
  }
  return { map, emissiveMap, canvas };
}

// ----------------------------------------------------------------- rings ----
export function ringTexture(spec = {}) {
  const w = 1024;
  const h = 16;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const stops = (spec.palette || ['#3a2a1c', '#8c6a45', '#d8c3a0', '#f4e6cd']).map(parseHex);
  const seed = spec.seed || 3;
  for (let x = 0; x < w; x++) {
    const u = x / w;
    const n = fbm(u * 22, 0.4, seed, 4);
    const n2 = fbm(u * 90, 3.1, seed + 4, 3);
    let alpha = 0.75 * (0.35 + n * 1.3);
    // gaps
    const g1 = Math.exp(-Math.pow((u - 0.42) / 0.022, 2));
    const g2 = Math.exp(-Math.pow((u - 0.63) / 0.012, 2));
    const g3 = Math.exp(-Math.pow((u - 0.86) / 0.03, 2));
    alpha *= 1 - 0.92 * Math.max(g1, g2, g3);
    alpha *= Math.min(1, Math.min(u, 1 - u) * 14); // soft inner/outer edges
    const col = ramp(stops, 0.25 + n * 0.5 + n2 * 0.2);
    for (let y = 0; y < h; y++) {
      const i = (y * w + x) * 4;
      img.data[i] = col[0];
      img.data[i + 1] = col[1];
      img.data[i + 2] = col[2];
      img.data[i + 3] = Math.max(0, Math.min(255, alpha * 255));
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(c, { srgb: true });
}

// ------------------------------------------------------------------ sky ----
export function nebulaTexture() {
  const w = 2048;
  const h = 1024;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#04050a';
  ctx.fillRect(0, 0, w, h);

  const blob = (x, y, r, inner, outer = 'rgba(0,0,0,0)') => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  };

  // deep cold clouds
  blob(430, 300, 760, 'rgba(24,52,86,0.55)');
  blob(1500, 760, 820, 'rgba(16,44,58,0.5)');
  blob(880, 180, 560, 'rgba(48,34,74,0.4)');
  blob(200, 820, 620, 'rgba(30,40,70,0.38)');

  // warm dust from collapsing KARTHA
  blob(1560, 470, 900, 'rgba(126,48,18,0.5)');
  blob(1720, 620, 420, 'rgba(190,80,26,0.28)');
  blob(1240, 300, 300, 'rgba(120,52,30,0.2)');

  // dark dust lanes
  const dust = rng(99);
  ctx.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 20; i++) {
    const x = dust() * w;
    const y = dust() * h;
    const r = 120 + dust() * 400;
    blob(x, y, r, 'rgba(10,8,10,0.5)');
  }
  ctx.globalCompositeOperation = 'source-over';

  // dusty band across the sphere
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-0.22);
  const band = ctx.createLinearGradient(0, -180, 0, 190);
  band.addColorStop(0, 'rgba(255,255,255,0)');
  band.addColorStop(0.45, 'rgba(190,150,120,0.06)');
  band.addColorStop(0.5, 'rgba(230,200,170,0.13)');
  band.addColorStop(0.55, 'rgba(160,130,120,0.06)');
  band.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = band;
  ctx.fillRect(-w, -200, w * 2, 400);
  ctx.restore();

  // stars
  let s = 12345;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 2400; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const b = Math.pow(rand(), 2.6);
    const r = 0.5 + b * 2.1;
    const warm = rand() < 0.35;
    ctx.fillStyle = warm
      ? `rgba(255,224,190,${0.24 + b * 0.76})`
      : `rgba(214,232,255,${0.22 + b * 0.72})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 6.2832);
    ctx.fill();
    if (b > 0.82) {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(x, y, r * 3.4, 0, 6.2832);
      ctx.fill();
    }
  }

  // faint painted strokes
  for (let i = 0; i < 36; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 80 + rand() * 360;
    const a = (rand() - 0.5) * 0.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, 'rgba(255,210,170,0)');
    g.addColorStop(0.5, `rgba(255,215,180,${0.02 + rand() * 0.04})`);
    g.addColorStop(1, 'rgba(255,210,170,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, len, 1 + rand() * 3);
    ctx.restore();
  }

  return toTexture(c, { srgb: true });
}

// ---------------------------------------------------------------- glows ----
export function glowTexture(inner = 'rgba(255,240,210,1)', mid = 'rgba(255,150,70,0.5)') {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(0.28, mid);
  g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return toTexture(c, { srgb: true });
}

export function sparkTexture() {
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.2, 'rgba(255,226,180,0.9)');
  g.addColorStop(0.55, 'rgba(255,140,60,0.22)');
  g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  // cross flare
  ctx.globalCompositeOperation = 'lighter';
  const lg = ctx.createLinearGradient(0, 32, 64, 32);
  lg.addColorStop(0, 'rgba(255,220,180,0)');
  lg.addColorStop(0.5, 'rgba(255,235,205,0.5)');
  lg.addColorStop(1, 'rgba(255,220,180,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(0, 31, 64, 2);
  return toTexture(c, { srgb: true });
}

// ---------------------------------------------------------------- hulls ----
export function hullTexture(palette = {}, seed = 2) {
  const w = 512;
  const h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const base = palette.base || '#c9bda6';
  const dark = palette.dark || '#4a4136';
  const rust = palette.rust || '#8a4a24';
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  let s = seed * 7717;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };

  // broad painted shading
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, 'rgba(255,255,255,0.12)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.02)');
  g.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // panel grid
  ctx.strokeStyle = 'rgba(38,32,26,0.55)';
  ctx.lineWidth = 2;
  const cols = [0, 90, 210, 330, 430, 512];
  const rows = [0, 74, 168, 260, 356, 430, 512];
  for (const x of cols) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (const y of rows) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // inner panel tint variation
  for (let i = 0; i < 12; i++) {
    const x = cols[Math.floor(rand() * (cols.length - 1))];
    const y = rows[Math.floor(rand() * (rows.length - 1))];
    ctx.fillStyle = `rgba(${rand() < 0.5 ? '255,250,240' : '20,16,12'},${0.03 + rand() * 0.06})`;
    ctx.fillRect(x + 2, y + 2, 60 + rand() * 100, 40 + rand() * 70);
  }

  // rivets
  ctx.fillStyle = 'rgba(40,34,28,0.6)';
  for (let i = 0; i < 90; i++) {
    ctx.beginPath();
    ctx.arc(rand() * w, rand() * h, 1.4, 0, 6.2832);
    ctx.fill();
  }

  // rust streaks
  for (let i = 0; i < 26; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 20 + rand() * 130;
    const lg = ctx.createLinearGradient(x, y, x + 3, y + len);
    lg.addColorStop(0, `rgba(122,54,22,${0.22 + rand() * 0.35})`);
    lg.addColorStop(1, 'rgba(122,54,22,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(x, y, 1.5 + rand() * 3.5, len);
  }

  // scuffs
  ctx.strokeStyle = 'rgba(255,246,230,0.25)';
  for (let i = 0; i < 40; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.lineWidth = 0.6 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 60, y + (rand() - 0.5) * 14);
    ctx.stroke();
  }

  // hazard stripe block
  ctx.save();
  ctx.translate(30, 402);
  ctx.fillStyle = 'rgba(28,24,20,0.85)';
  ctx.fillRect(0, 0, 132, 30);
  ctx.fillStyle = rust;
  for (let i = -6; i < 12; i++) {
    ctx.save();
    ctx.translate(i * 22, 0);
    ctx.beginPath();
    ctx.moveTo(0, 30);
    ctx.lineTo(10, 0);
    ctx.lineTo(20, 0);
    ctx.lineTo(10, 30);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // stencil ident
  ctx.save();
  ctx.translate(330, 120);
  ctx.rotate(-0.02);
  ctx.fillStyle = 'rgba(30,26,22,0.72)';
  ctx.font = '700 26px "Bahnschrift","Arial Narrow",sans-serif';
  ctx.letterSpacing = '4px';
  ctx.fillText('KESTREL', 0, 0);
  ctx.font = '400 11px "Consolas",monospace';
  ctx.fillStyle = 'rgba(30,26,22,0.55)';
  ctx.fillText('SALVAGE · 04 · HELIOS', 0, 18);
  ctx.restore();

  // dark bottom edge
  const eg = ctx.createLinearGradient(0, h - 90, 0, h);
  eg.addColorStop(0, 'rgba(0,0,0,0)');
  eg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = eg;
  ctx.fillRect(0, h - 90, w, 90);

  return toTexture(c, { srgb: true, wrap: true });
}

export function derelictTexture(seed = 5) {
  const w = 512;
  const h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3d362f';
  ctx.fillRect(0, 0, w, h);
  let s = seed * 4231;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  // hull plates
  for (let i = 0; i < 46; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const ww = 26 + rand() * 90;
    const hh = 18 + rand() * 60;
    ctx.fillStyle = `rgba(${46 + rand() * 38},${40 + rand() * 32},${34 + rand() * 28},0.85)`;
    ctx.fillRect(x, y, ww, hh);
    ctx.strokeStyle = 'rgba(10,8,7,0.8)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, ww, hh);
  }
  // streaks
  for (let i = 0; i < 20; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const lg = ctx.createLinearGradient(x, y, x, y + 80);
    lg.addColorStop(0, 'rgba(90,44,20,0.35)');
    lg.addColorStop(1, 'rgba(74,34,16,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(x, y, 2 + rand() * 3, 60 + rand() * 60);
  }
  // frost / dust
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(214,200,180,${0.03 + rand() * 0.07})`;
    ctx.beginPath();
    ctx.arc(rand() * w, rand() * h, 4 + rand() * 20, 0, 6.2832);
    ctx.fill();
  }
  // hazard band, torn
  ctx.fillStyle = '#a8641f';
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.translate(40 + i * 26, 210);
    ctx.beginPath();
    ctx.moveTo(0, 20);
    ctx.lineTo(8, 0);
    ctx.lineTo(16, 0);
    ctx.lineTo(8, 20);
    ctx.closePath();
    ctx.globalAlpha = 0.55 + rand() * 0.35;
    ctx.fill();
    ctx.restore();
  }
  return toTexture(c, { srgb: true, wrap: true });
}

export function labelTexture(text, opts = {}) {
  const w = opts.width || 512;
  const h = opts.height || 80;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.font = opts.font || '600 44px "Bahnschrift","Arial Narrow",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.letterSpacing = opts.spacing || '8px';
  ctx.fillStyle = opts.color || 'rgba(240,220,190,0.85)';
  ctx.fillText(text, w / 2, h / 2);
  return toTexture(c, { srgb: true });
}
