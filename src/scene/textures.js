// Prozedurale Texturen (Canvas) – keine externen Bilddateien nötig.
import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function toTexture(c, { srgb = true, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function shade(hex, amt) {
  const c = new THREE.Color(hex);
  const hsl = {};
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amt)));
  return `#${c.getHexString()}`;
}

/** Holzmaserung, nahtlos kachelbar. Maserung läuft entlang v (vertikal). */
export function woodTexture(base = '#b88a5a', seed = 3) {
  const S = 512;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d');
  const r = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  // breite, weiche Farbbänder
  for (let i = 0; i < 14; i++) {
    const x = r() * S;
    const w = 20 + r() * 60;
    g.globalAlpha = 0.06 + r() * 0.08;
    g.fillStyle = r() < 0.5 ? shade(base, -0.08) : shade(base, 0.06);
    for (const off of [-S, 0, S]) g.fillRect(x + off, 0, w, S);
  }
  // feine Maserlinien (periodisch in y -> nahtlos)
  for (let i = 0; i < 260; i++) {
    const x = r() * S;
    const amp = 2 + r() * 7;
    const k = 1 + Math.floor(r() * 3);
    const ph = r() * Math.PI * 2;
    g.globalAlpha = 0.05 + r() * 0.16;
    g.strokeStyle = r() < 0.65 ? shade(base, -0.16 - r() * 0.1) : shade(base, 0.1);
    g.lineWidth = 0.6 + r() * 1.6;
    for (const off of [-S, 0, S]) {
      g.beginPath();
      for (let y = 0; y <= S; y += 8) {
        const xx = x + off + Math.sin((y / S) * Math.PI * 2 * k + ph) * amp;
        if (y === 0) g.moveTo(xx, y);
        else g.lineTo(xx, y);
      }
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  return toTexture(c);
}

/** Stein/Quarz mit feinen Sprenkeln */
export function stoneTexture(base = '#e7e2d8', speck = '#b9b2a6', seed = 7) {
  const S = 512;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d');
  const r = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 5200; i++) {
    const x = r() * S;
    const y = r() * S;
    const s = 0.4 + r() * 1.6;
    g.globalAlpha = 0.12 + r() * 0.35;
    g.fillStyle = r() < 0.7 ? speck : shade(base, 0.08);
    g.fillRect(x, y, s, s);
  }
  // sehr dezente Wolken
  for (let i = 0; i < 10; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = 30 + r() * 90;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, shade(base, r() < 0.5 ? -0.04 : 0.03));
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.12;
    g.fillStyle = grd;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      g.save();
      g.translate(ox, oy);
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      g.restore();
    }
  }
  g.globalAlpha = 1;
  return toTexture(c);
}

/** Bodenfliese (eine Kachel = eine Fliese, Fuge am Rand) */
export function tileTexture(base = '#d9d5cf', grout = '#bdb7ae', seed = 11) {
  const S = 512;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d');
  const r = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2500; i++) {
    g.globalAlpha = 0.05 + r() * 0.07;
    g.fillStyle = r() < 0.5 ? shade(base, -0.06) : shade(base, 0.05);
    const s = 1 + r() * 3;
    g.fillRect(r() * S, r() * S, s, s);
  }
  g.globalAlpha = 1;
  g.fillStyle = grout;
  const gw = 3;
  g.fillRect(0, 0, S, gw);
  g.fillRect(0, 0, gw, S);
  return toTexture(c);
}

/** Glaskeramik-Kochfeld: Kochzonen + (optional) Abzugsöffnung in der Mitte */
export function hobTexture(kind = 'downdraft') {
  const W = 512;
  const H = Math.round(512 * (0.52 / 0.60));
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  g.fillStyle = '#0d0e10';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(210,215,225,0.35)';
  g.lineWidth = 2;
  const zones = kind === 'downdraft'
    ? [[0.2, 0.27, 0.15], [0.2, 0.73, 0.15], [0.8, 0.27, 0.15], [0.8, 0.73, 0.15]]
    : [[0.27, 0.3, 0.17], [0.73, 0.3, 0.13], [0.27, 0.74, 0.13], [0.73, 0.72, 0.17]];
  for (const [x, y, rr] of zones) {
    if (kind === 'downdraft') {
      // rechteckige Flächenzonen
      g.strokeRect(x * W - rr * W, y * H - rr * W * 0.95, rr * 2 * W, rr * 1.9 * W);
    } else {
      g.beginPath();
      g.arc(x * W, y * H, rr * W, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(x * W, y * H, rr * W * 0.6, 0, Math.PI * 2);
      g.stroke();
    }
  }
  if (kind === 'downdraft') {
    // Abzugsöffnung mittig (vorne → hinten)
    const vw = W * 0.14;
    g.fillStyle = '#050505';
    g.fillRect(W / 2 - vw / 2, H * 0.06, vw, H * 0.88);
    g.strokeStyle = 'rgba(120,125,135,0.7)';
    g.lineWidth = 1.5;
    for (let y = H * 0.09; y < H * 0.92; y += 9) {
      g.beginPath();
      g.moveTo(W / 2 - vw / 2 + 5, y);
      g.lineTo(W / 2 + vw / 2 - 5, y);
      g.stroke();
    }
  }
  // Touch-Bedienleiste vorne
  g.fillStyle = 'rgba(230,230,235,0.55)';
  for (let i = 0; i < 9; i++) g.fillRect(W * 0.3 + i * W * 0.045, H * 0.955, W * 0.02, 3);
  return toTexture(c, { repeat: false });
}

/** Außenansicht hinter dem Fenster: Himmel + Garten */
export function skyTexture() {
  const W = 1024;
  const H = 512;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, '#9cc3e6');
  grd.addColorStop(0.55, '#d7e8f3');
  grd.addColorStop(0.62, '#e9f1ee');
  grd.addColorStop(0.63, '#7f9a63');
  grd.addColorStop(1, '#55703f');
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  const r = rng(5);
  // Bäume / Hecke am Horizont
  for (let i = 0; i < 40; i++) {
    const x = r() * W;
    const rad = 30 + r() * 70;
    g.fillStyle = r() < 0.5 ? '#6f8c55' : '#5d7a47';
    g.globalAlpha = 0.85;
    g.beginPath();
    g.arc(x, H * 0.62, rad, Math.PI, 0);
    g.fill();
  }
  // Wolken
  g.globalAlpha = 0.6;
  for (let i = 0; i < 12; i++) {
    const x = r() * W;
    const y = 40 + r() * 140;
    const rx = 60 + r() * 120;
    const grd2 = g.createRadialGradient(x, y, 0, x, y, rx);
    grd2.addColorStop(0, 'rgba(255,255,255,0.9)');
    grd2.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd2;
    g.fillRect(x - rx, y - rx, rx * 2, rx * 2);
  }
  g.globalAlpha = 1;
  return toTexture(c, { repeat: false });
}

/** Heizkörper-Lamellen */
export function radiatorTexture() {
  const c = makeCanvas(256, 64);
  const g = c.getContext('2d');
  g.fillStyle = '#f3f3f1';
  g.fillRect(0, 0, 256, 64);
  for (let x = 0; x < 256; x += 16) {
    const grd = g.createLinearGradient(x, 0, x + 16, 0);
    grd.addColorStop(0, '#d9d9d6');
    grd.addColorStop(0.5, '#fafaf9');
    grd.addColorStop(1, '#d9d9d6');
    g.fillStyle = grd;
    g.fillRect(x, 0, 16, 64);
  }
  return toTexture(c);
}

/** Kleines Bild für die Wand (abstrakte Landschaft) */
export function pictureTexture(seed = 2) {
  const c = makeCanvas(256, 192);
  const g = c.getContext('2d');
  const r = rng(seed);
  const grd = g.createLinearGradient(0, 0, 0, 192);
  grd.addColorStop(0, '#f2d6b3');
  grd.addColorStop(1, '#e8b989');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 192);
  g.fillStyle = '#7b8f6a';
  g.beginPath();
  g.moveTo(0, 130);
  for (let x = 0; x <= 256; x += 32) g.lineTo(x, 110 + r() * 40);
  g.lineTo(256, 192);
  g.lineTo(0, 192);
  g.fill();
  g.fillStyle = '#f6efe4';
  g.beginPath();
  g.arc(180, 60, 22, 0, Math.PI * 2);
  g.fill();
  return toTexture(c, { repeat: false });
}
