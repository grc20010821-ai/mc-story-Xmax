// Procedural hand-painted Canvas2D textures for 3D environments (zero external asset downloads needed).
import * as THREE from '/node_modules/three/build/three.module.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function texGrass() {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = '#4d8c3a';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2400; i++) {
    const x = hash(i * 3) * 512;
    const y = hash(i * 3 + 1) * 512;
    const h = 8 + hash(i * 3 + 2) * 18;
    g.strokeStyle = i % 3 === 0 ? '#63a948' : i % 3 === 1 ? '#3c732c' : '#79bf56';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (hash(i * 7) - 0.5) * 6, y - h);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(18, 18);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function texAsphalt() {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = '#383c44';
  g.fillRect(0, 0, 512, 512);
  // Subtle hand-painted grain
  for (let i = 0; i < 1800; i++) {
    const x = hash(i * 2) * 512;
    const y = hash(i * 2 + 1) * 512;
    g.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    g.fillRect(x, y, 3, 3);
  }
  // Shoulder edge lines
  g.fillStyle = '#e8ecf2';
  g.fillRect(22, 0, 10, 512);
  g.fillRect(480, 0, 10, 512);
  // Double yellow center line
  g.fillStyle = '#f4c430';
  g.fillRect(246, 0, 7, 512);
  g.fillRect(259, 0, 7, 512);
  // Ink edge creases
  g.strokeStyle = '#1e1614';
  g.lineWidth = 3;
  g.strokeRect(1.5, 0, 509, 512);

  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 24);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function texStoneWall() {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = '#6f7378';
  g.fillRect(0, 0, 512, 512);
  const rows = 8;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const cw = 512 / cols;
    const off = (r % 2) * (cw * 0.5);
    for (let k = -1; k <= cols; k++) {
      const x = k * cw + off;
      const y = r * rh;
      const shade = 0.86 + hash(r * 13 + k * 7) * 0.24;
      const v = Math.round(115 * shade);
      g.fillStyle = `rgb(${v + 4}, ${v + 2}, ${v - 2})`;
      g.fillRect(x + 3, y + 3, cw - 6, rh - 6);
      // Top warm highlight + bottom ink shadow
      g.fillStyle = 'rgba(255,245,225,0.14)';
      g.fillRect(x + 4, y + 4, cw - 8, 5);
      g.strokeStyle = '#261b18';
      g.lineWidth = 3.5;
      g.strokeRect(x + 2, y + 2, cw - 4, rh - 4);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 3);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function texWoodPlanks(baseHex = '#8d5b34') {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = baseHex;
  g.fillRect(0, 0, 512, 512);
  const planks = 6;
  const pw = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const x = i * pw;
    g.fillStyle = i % 2 === 0 ? 'rgba(255,220,175,0.08)' : 'rgba(30,12,4,0.08)';
    g.fillRect(x, 0, pw, 512);
    for (let s = 0; s < 14; s++) {
      const gx = x + 6 + hash(i * 31 + s) * (pw - 12);
      g.strokeStyle = 'rgba(42,20,10,0.18)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(gx, 0);
      g.bezierCurveTo(gx + 6, 170, gx - 6, 340, gx, 512);
      g.stroke();
    }
    g.strokeStyle = '#2a1612';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 512);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function texBuildingFacade(wallColor = '#b85d43', winLit = false) {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = wallColor;
  g.fillRect(0, 0, 512, 512);
  // Subtle brick horizontal bands
  g.fillStyle = 'rgba(0,0,0,0.07)';
  for (let y = 0; y < 512; y += 32) g.fillRect(0, y, 512, 3);

  // Windows 3x4 grid
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 3; col++) {
      const wx = 44 + col * 154;
      const wy = 38 + r * 118;
      const lit = winLit || hash(r * 11 + col * 5) > 0.65;
      g.fillStyle = '#2a1612';
      g.fillRect(wx - 5, wy - 5, 92, 82);
      g.fillStyle = lit ? '#ffd97d' : '#4a6680';
      g.fillRect(wx, wy, 82, 72);
      // Glass reflection slash
      g.fillStyle = 'rgba(255,255,255,0.28)';
      g.beginPath();
      g.moveTo(wx + 8, wy + 64);
      g.lineTo(wx + 42, wy + 8);
      g.lineTo(wx + 58, wy + 8);
      g.lineTo(wx + 24, wy + 64);
      g.closePath();
      g.fill();
      // Window frame cross
      g.fillStyle = '#f2ece4';
      g.fillRect(wx + 39, wy, 4, 72);
      g.fillRect(wx, wy + 34, 82, 4);
    }
  }
  g.strokeStyle = '#2a1612';
  g.lineWidth = 6;
  g.strokeRect(3, 3, 506, 506);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function texBrassSeal(worldStamp = 'NEW ALBION • EST. 1924') {
  const [c, g] = makeCanvas(512, 512);
  g.clearRect(0, 0, 512, 512);
  // Circular engraved brass floor medallion
  const grad = g.createRadialGradient(256, 256, 30, 256, 256, 246);
  grad.addColorStop(0, '#e3b857');
  grad.addColorStop(0.75, '#c49335');
  grad.addColorStop(1, '#8c621c');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(256, 256, 244, 0, Math.PI * 2);
  g.fill();

  g.strokeStyle = '#2a1612';
  g.lineWidth = 8;
  g.stroke();

  g.strokeStyle = '#6b4710';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(256, 256, 198, 0, Math.PI * 2);
  g.stroke();

  g.fillStyle = '#52340a';
  g.font = 'bold 28px "DejaVu Sans", "Noto Sans CJK SC", sans-serif';
  g.textAlign = 'center';
  g.fillText(worldStamp, 256, 92);
  g.fillText('SAVINGS & TRUST', 256, 434);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function texSignBoard(title, valueText, bg = '#f7f3e8', fg = '#1e1816', accent = '#d62828') {
  const [c, g] = makeCanvas(512, 256);
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 256);
  g.strokeStyle = '#2a1612';
  g.lineWidth = 14;
  g.strokeRect(7, 7, 498, 242);

  g.fillStyle = fg;
  g.font = 'bold 34px "DejaVu Sans", "Noto Sans CJK SC", sans-serif';
  g.textAlign = 'center';
  g.fillText(title, 256, 76);

  g.fillStyle = accent;
  g.font = '900 84px "DejaVu Sans", "Noto Sans CJK SC", sans-serif';
  g.fillText(valueText, 256, 188);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
