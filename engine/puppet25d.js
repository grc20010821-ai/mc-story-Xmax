// RicksClips-style 2.5D Puppet Character Builder
// White flat-shaded superellipse head, #2a1612 dark-brown brush outline, deadpan lidded eyes,
// pear/bean cel-shaded outfits, curved noodle limbs with white mittens, held props, and real 3D shadow casting.
import * as THREE from '/node_modules/three/build/three.module.js';

const INK = '#2a1612';
const HEAD_WHITE = '#ffffff';
const HEAD_SHADOW = '#dde4f0';
const LIMB_DARK = '#2f1d17';

function shadeHex(hex, factor) {
  const clean = (hex || '#3b82f6').replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean, 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

function drawRoundedPear(g, cx, topY, botY, topW, botW) {
  const h = botY - topY;
  g.beginPath();
  g.moveTo(cx, topY);
  g.bezierCurveTo(cx + topW, topY, cx + botW * 1.08, topY + h * 0.58, cx + botW * 0.85, botY - h * 0.12);
  g.quadraticCurveTo(cx + botW * 0.65, botY, cx, botY);
  g.quadraticCurveTo(cx - botW * 0.65, botY, cx - botW * 0.85, botY - h * 0.12);
  g.bezierCurveTo(cx - botW * 1.08, topY + h * 0.58, cx - topW, topY, cx, topY);
  g.closePath();
}

function drawNoodleLimb(g, x0, y0, kx, ky, x1, y1, width = 15, endMitten = false) {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // Outer dark-brown ink stroke
  g.strokeStyle = INK;
  g.lineWidth = width + 7;
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(kx, ky, x1, y1);
  g.stroke();
  // Inner limb fill
  g.strokeStyle = LIMB_DARK;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(kx, ky, x1, y1);
  g.stroke();

  if (endMitten) {
    g.fillStyle = HEAD_WHITE;
    g.strokeStyle = INK;
    g.lineWidth = 8;
    g.beginPath();
    g.arc(x1, y1, 18, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
}

function drawHeldProp(g, prop, hx, hy, t) {
  if (!prop || prop === 'none') return;
  g.save();
  g.translate(hx, hy);
  g.lineWidth = 7;
  g.strokeStyle = INK;

  if (prop === 'oil_jug') {
    g.rotate(0.65 + Math.sin(t * 5) * 0.12);
    g.fillStyle = '#d98a2b';
    g.beginPath();
    g.ellipse(0, 12, 26, 32, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#a86418';
    g.fillRect(-10, -28, 20, 16);
    g.strokeRect(-10, -28, 20, 16);
    // Golden oil stream pouring out
    g.fillStyle = '#ffd147';
    g.beginPath();
    g.moveTo(6, -28);
    g.quadraticCurveTo(36, -10, 44, 58 + Math.sin(t * 9) * 8);
    g.lineTo(32, 58);
    g.quadraticCurveTo(24, -4, -4, -28);
    g.closePath();
    g.fill();
  } else if (prop === 'spike') {
    g.rotate(-0.3);
    g.fillStyle = '#cfd8e3';
    g.beginPath();
    g.moveTo(0, -68);
    g.lineTo(15, 20);
    g.lineTo(-15, 20);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (prop === 'axe') {
    g.rotate(-0.4 + Math.sin(t * 6) * 0.25);
    g.fillStyle = '#8d5524';
    g.fillRect(-6, -55, 12, 95);
    g.strokeRect(-6, -55, 12, 95);
    g.fillStyle = '#bcc6d4';
    g.beginPath();
    g.moveTo(4, -50);
    g.lineTo(44, -66);
    g.quadraticCurveTo(50, -35, 44, -14);
    g.lineTo(4, -26);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (prop === 'torch') {
    g.fillStyle = '#6f4518';
    g.fillRect(-6, -35, 12, 68);
    g.strokeRect(-6, -35, 12, 68);
    const flicker = Math.sin(t * 18) * 5;
    g.fillStyle = '#ff6b1a';
    g.beginPath();
    g.moveTo(-18, -35);
    g.quadraticCurveTo(0 + flicker, -92, 18, -35);
    g.closePath();
    g.fill();
    g.fillStyle = '#ffe047';
    g.beginPath();
    g.arc(0, -46, 10, 0, Math.PI * 2);
    g.fill();
  } else if (prop === 'shovel') {
    g.rotate(0.35);
    g.fillStyle = '#8d5524';
    g.fillRect(-5, -60, 10, 90);
    g.strokeRect(-5, -60, 10, 90);
    g.fillStyle = '#9aa5b4';
    g.beginPath();
    g.roundRect(-18, 24, 36, 34, [4, 4, 18, 18]);
    g.fill();
    g.stroke();
  } else if (prop === 'cash_bag') {
    g.fillStyle = '#52b788';
    g.beginPath();
    g.ellipse(0, 16, 28, 32, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#1b4332';
    g.font = '900 30px sans-serif';
    g.textAlign = 'center';
    g.fillText('$', 0, 26);
  } else if (prop === 'clipboard') {
    g.fillStyle = '#c68b59';
    g.fillRect(-22, -30, 44, 58);
    g.strokeRect(-22, -30, 44, 58);
    g.fillStyle = '#ffffff';
    g.fillRect(-16, -20, 32, 42);
  }
  g.restore();
}

function drawHat(g, hat, cx, headTopY, primaryColor, secondaryColor) {
  g.save();
  g.strokeStyle = INK;
  g.lineWidth = 10;
  g.lineJoin = 'round';

  if (hat === 'cap_red_white') {
    // Signature RicksClips red-and-white trucker cap
    g.fillStyle = secondaryColor || '#d62828';
    g.beginPath();
    g.roundRect(cx - 88, headTopY - 36, 176, 62, [34, 34, 8, 8]);
    g.fill();
    g.stroke();
    // White front foam panel
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.roundRect(cx - 64, headTopY - 30, 128, 46, [22, 22, 4, 4]);
    g.fill();
    g.stroke();
    // Brim
    g.fillStyle = secondaryColor || '#d62828';
    g.beginPath();
    g.ellipse(cx + 6, headTopY + 24, 96, 14, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  } else if (hat === 'goggles') {
    // Messy hair tuft + aviator goggles strapped on forehead
    g.fillStyle = '#5c3a21';
    g.beginPath();
    g.ellipse(cx, headTopY + 8, 84, 28, 0, Math.PI, Math.PI * 2);
    g.fill();
    g.stroke();
    // Strap
    g.fillStyle = '#3d2b24';
    g.fillRect(cx - 90, headTopY + 8, 180, 18);
    g.strokeRect(cx - 90, headTopY + 8, 180, 18);
    // Twin brass/cyan lenses
    for (const dx of [-34, 34]) {
      g.fillStyle = '#f4a261';
      g.beginPath();
      g.arc(cx + dx, headTopY + 16, 24, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#72efdd';
      g.beginPath();
      g.arc(cx + dx, headTopY + 16, 15, 0, Math.PI * 2);
      g.fill();
    }
  } else if (hat === 'beret') {
    g.fillStyle = secondaryColor || '#b5382a';
    g.beginPath();
    g.ellipse(cx - 8, headTopY + 4, 96, 34, -0.14, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  } else if (hat === 'cap_back') {
    g.fillStyle = primaryColor || '#6c5ce7';
    g.beginPath();
    g.arc(cx, headTopY + 24, 86, Math.PI, Math.PI * 2);
    g.closePath();
    g.fill();
    g.stroke();
    // Backwards strap/brim tab sticking out left
    g.fillStyle = secondaryColor || '#00cec9';
    g.fillRect(cx - 112, headTopY + 12, 34, 16);
    g.strokeRect(cx - 112, headTopY + 12, 34, 16);
  } else if (hat === 'sheriff' || hat === 'captain') {
    const col = hat === 'captain' ? '#1d3557' : '#c69c6d';
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(cx, headTopY + 22, 118, 18, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.roundRect(cx - 68, headTopY - 38, 136, 60, [26, 26, 4, 4]);
    g.fill();
    g.stroke();
    if (hat === 'sheriff') {
      g.fillStyle = '#ffd166';
      g.beginPath();
      g.arc(cx, headTopY - 8, 13, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  } else if (hat === 'pirate') {
    g.fillStyle = '#9b2226';
    g.beginPath();
    g.arc(cx, headTopY + 26, 88, Math.PI, Math.PI * 2);
    g.closePath();
    g.fill();
    g.stroke();
    // Knot on side
    g.beginPath();
    g.moveTo(cx - 86, headTopY + 20);
    g.lineTo(cx - 116, headTopY + 38);
    g.lineTo(cx - 104, headTopY + 54);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (hat === 'helmet') {
    g.fillStyle = '#7f8c8d';
    g.beginPath();
    g.ellipse(cx, headTopY + 22, 108, 16, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(cx, headTopY + 22, 82, Math.PI, Math.PI * 2);
    g.fill();
    g.stroke();
  } else {
    // Classic spiky/wavy dark brown hair crown
    g.fillStyle = '#4a2e1b';
    g.beginPath();
    g.arc(cx, headTopY + 28, 86, Math.PI * 1.05, Math.PI * 1.95);
    g.quadraticCurveTo(cx + 40, headTopY + 6, cx, headTopY + 14);
    g.quadraticCurveTo(cx - 40, headTopY + 6, cx - 82, headTopY + 24);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.restore();
}

function drawFace(g, cx, cy, mood = 'neutral', mouthOpen = 0, lookDir = 1) {
  const ox = lookDir * 10;
  const eyeY = cy - 10;
  const eyeSpan = 28;

  g.save();
  g.strokeStyle = INK;
  g.fillStyle = INK;
  g.lineCap = 'round';

  for (const s of [-1, 1]) {
    const ex = cx + ox + s * eyeSpan;
    if (mood === 'shocked' || mood === 'panicked') {
      // Wide white startled eyes with tiny pupils
      g.fillStyle = '#ffffff';
      g.lineWidth = 6;
      g.beginPath();
      g.ellipse(ex, eyeY, 15, 19, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = INK;
      g.beginPath();
      g.arc(ex + lookDir * 2, eyeY, 5.5, 0, Math.PI * 2);
      g.fill();
    } else {
      // Signature RicksClips deadpan oval pupil under heavy flat upper lid
      g.fillStyle = INK;
      g.beginPath();
      g.ellipse(ex, eyeY + 3, 7.5, 10.5, 0, 0, Math.PI * 2);
      g.fill();
      // Heavy eyelid bar
      g.lineWidth = 8.5;
      let tilt = 0;
      if (mood === 'angry') tilt = s * -0.32;
      else if (mood === 'smug' || mood === 'mocking') tilt = s === 1 ? -0.18 : 0.1;
      g.beginPath();
      g.moveTo(ex - 14, eyeY - 7 - Math.sin(tilt) * 10);
      g.lineTo(ex + 14, eyeY - 7 + Math.sin(tilt) * 10);
      g.stroke();
    }
  }

  // Sweat drop on panicked/shocked
  if (mood === 'panicked') {
    g.fillStyle = '#4cc9f0';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(cx - 64, cy - 34);
    g.quadraticCurveTo(cx - 76, cy - 8, cx - 64, cy - 2);
    g.quadraticCurveTo(cx - 52, cy - 8, cx - 64, cy - 34);
    g.fill();
    g.stroke();
  }

  // Mouth (synced with speech mouthOpen + mood)
  const my = cy + 28;
  const mx = cx + ox * 0.7;
  g.lineWidth = 7.5;
  if (mouthOpen > 0.15 || mood === 'shocked') {
    const openH = mood === 'shocked' ? 20 : 8 + mouthOpen * 18;
    const openW = mood === 'shocked' ? 14 : 18;
    g.fillStyle = '#591922';
    g.beginPath();
    g.ellipse(mx, my + 4, openW, openH, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    if (openH > 12) {
      g.fillStyle = '#e56b6f';
      g.beginPath();
      g.ellipse(mx, my + 4 + openH * 0.45, openW * 0.6, openH * 0.35, 0, 0, Math.PI * 2);
      g.fill();
    }
  } else if (mood === 'smug' || mood === 'mocking') {
    g.beginPath();
    g.moveTo(mx - 16, my + 4);
    g.quadraticCurveTo(mx + 2, my + 12, mx + 18, my - 5);
    g.stroke();
  } else if (mood === 'angry') {
    g.beginPath();
    g.moveTo(mx - 18, my + 8);
    g.quadraticCurveTo(mx, my - 6, mx + 18, my + 8);
    g.stroke();
  } else {
    // Signature tiny deadpan slight frown
    g.beginPath();
    g.moveTo(mx - 12, my + 4);
    g.quadraticCurveTo(mx, my - 2, mx + 12, my + 4);
    g.stroke();
  }
  g.restore();
}

export class Puppet25D {
  constructor(spec = {}) {
    this.id = spec.id || 'char';
    this.hat = spec.hat || 'cap_red_white';
    this.outfit = spec.outfit || 'workshirt';
    this.primary = spec.primary || '#1da195';
    this.secondary = spec.secondary || '#e63946';
    this.prop = spec.prop || 'none';
    this.mood = spec.mood || 'neutral';
    this.action = spec.action || 'idle';
    this.lookDir = spec.lookDir ?? 1;
    this.mouthOpen = 0;

    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 860;
    this.ctx = this.canvas.getContext('2d');

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;
    this._lastCelKey = '';

    // 2.5D card mesh in 3D space: catches directional sun + ambient tint AND casts real ground shadows!
    const geo = new THREE.PlaneGeometry(1.75, 2.94);
    geo.translate(0, 1.47, 0); // pivot at feet (y = 0)

    this.material = new THREE.MeshLambertMaterial({
      map: this.texture,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: this.texture,
      emissiveIntensity: 0.28,
      transparent: true,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;

    // Custom depth material so shadows match the character's cut-out silhouette & stick legs!
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: this.texture,
      alphaTest: 0.42,
    });

    // Ground contact shadow disc (guarantees grounded shadow even on fast CPU software rasterizers)
    const shCanvas = document.createElement('canvas');
    shCanvas.width = 64; shCanvas.height = 64;
    const shCtx = shCanvas.getContext('2d');
    const shGrad = shCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
    shGrad.addColorStop(0, 'rgba(15, 18, 28, 0.48)');
    shGrad.addColorStop(1, 'rgba(15, 18, 28, 0.0)');
    shCtx.fillStyle = shGrad;
    shCtx.fillRect(0, 0, 64, 64);
    const shTex = new THREE.CanvasTexture(shCanvas);
    shTex.generateMipmaps = false;
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.35, 0.75),
      new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.035;

    this.group = new THREE.Group();
    this.group.add(contactShadow);
    this.group.add(this.mesh);
    this.redraw(0);
  }

  setState({ mood, action, prop, lookDir, mouthOpen }) {
    if (mood !== undefined) this.mood = mood;
    if (action !== undefined) this.action = action;
    if (prop !== undefined) this.prop = prop;
    if (lookDir !== undefined) this.lookDir = lookDir;
    if (mouthOpen !== undefined) this.mouthOpen = mouthOpen;
  }

  redraw(t) {
    // 12fps cel quantization (classic 2D animation on twos/threes, avoids redundant Canvas2D->WebGL uploads)
    const celT = Math.floor(t * 12) / 12;
    const qMouth = Math.round((this.mouthOpen || 0) * 4);
    const celKey = `${this.mood}|${this.action}|${this.prop}|${this.lookDir}|${qMouth}|${celT.toFixed(2)}`;
    if (celKey === this._lastCelKey) return;
    this._lastCelKey = celKey;
    t = celT;
    const g = this.ctx;
    const W = 512, H = 860;
    g.clearRect(0, 0, W, H);

    const cx = 256;
    const walkPhase = this.action === 'walk' ? t * 9.0 : this.action === 'panic' ? t * 16.0 : t * 2.4;
    const bob = this.action === 'walk'
      ? Math.abs(Math.sin(walkPhase)) * -16
      : this.action === 'panic'
      ? Math.abs(Math.sin(walkPhase)) * -22
      : Math.sin(walkPhase) * 4;

    const hipY = 585 + bob;
    const neckY = 355 + bob;
    const headCy = 248 + bob;

    // 1. Legs (thin curved dark noodle legs casting parallel ground shadows)
    const stride = this.action === 'walk' ? Math.sin(walkPhase) * 42 : this.action === 'panic' ? Math.sin(walkPhase) * 52 : 0;
    const lFootX = cx - 32 + stride;
    const rFootX = cx + 32 - stride;
    const lFootY = 815 - Math.max(0, Math.cos(walkPhase)) * (this.action === 'walk' ? 18 : 0);
    const rFootY = 815 - Math.max(0, -Math.cos(walkPhase)) * (this.action === 'walk' ? 18 : 0);

    drawNoodleLimb(g, cx - 28, hipY - 12, cx - 42 + stride * 0.4, 700, lFootX, lFootY, 14, false);
    drawNoodleLimb(g, cx + 28, hipY - 12, cx + 42 - stride * 0.4, 700, rFootX, rFootY, 14, false);

    // Small dark boots
    g.fillStyle = INK;
    for (const [fx, fy] of [[lFootX, lFootY], [rFootX, rFootY]]) {
      g.beginPath();
      g.ellipse(fx + this.lookDir * 12, fy, 22, 10, 0, 0, Math.PI * 2);
      g.fill();
    }

    // 2. Back arm
    const backHandX = cx - this.lookDir * 118;
    const backHandY = this.action === 'panic'
      ? 210 + Math.sin(t * 18) * 26
      : this.action === 'walk'
      ? 495 - stride * 0.7
      : 495 + Math.sin(t * 3) * 8;
    drawNoodleLimb(g, cx - this.lookDir * 54, neckY + 35, cx - this.lookDir * 102, neckY + 95, backHandX, backHandY, 13, true);

    // 3. Pear / Bean Torso with Cel Shading & Gloss Highlight (like Frame 1 teal workshirt)
    g.save();
    drawRoundedPear(g, cx, neckY, hipY, 56, 78);
    g.fillStyle = this.primary;
    g.fill();

    // Clip inside torso for cel-shading, glossy rim highlight, and outfit details
    g.save();
    g.clip();
    // Far-side cel shadow
    g.fillStyle = shadeHex(this.primary, 0.72);
    g.fillRect(this.lookDir > 0 ? cx - 100 : cx + 24, neckY, 76, hipY - neckY);
    // Near-side vertical glossy rim streak
    g.fillStyle = 'rgba(255,255,255,0.28)';
    g.beginPath();
    g.roundRect(cx + this.lookDir * 44 - 8, neckY + 26, 15, hipY - neckY - 62, 8);
    g.fill();

    // Outfit details
    if (this.outfit === 'vest') {
      g.fillStyle = '#f4f1ea';
      g.fillRect(cx - 22, neckY, 44, hipY - neckY);
      g.fillStyle = this.secondary || '#d62828';
      g.beginPath();
      g.moveTo(cx, neckY + 18);
      g.lineTo(cx + 12, neckY + 110);
      g.lineTo(cx, neckY + 132);
      g.lineTo(cx - 12, neckY + 110);
      g.closePath();
      g.fill();
    } else if (this.outfit === 'hoodie') {
      // Kangaroo belly pocket + drawstrings
      g.strokeStyle = INK;
      g.lineWidth = 6;
      g.fillStyle = shadeHex(this.primary, 0.85);
      g.beginPath();
      g.roundRect(cx - 46, hipY - 86, 92, 54, [18, 18, 8, 8]);
      g.fill();
      g.stroke();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(cx - 14, neckY + 14); g.lineTo(cx - 14, neckY + 66);
      g.moveTo(cx + 14, neckY + 14); g.lineTo(cx + 14, neckY + 66);
      g.stroke();
    } else if (this.outfit === 'jumpsuit') {
      // Prison jumpsuit stitch & number badge
      g.fillStyle = '#ffffff';
      g.fillRect(cx + 16, neckY + 46, 36, 18);
      g.strokeStyle = INK;
      g.lineWidth = 4;
      g.strokeRect(cx + 16, neckY + 46, 36, 18);
      for (let by = neckY + 42; by < hipY - 28; by += 38) {
        g.fillStyle = '#f8f9fa';
        g.beginPath();
        g.arc(cx, by, 6, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
    } else {
      // Classic buttoned workshirt + pocket
      g.strokeStyle = INK;
      g.lineWidth = 5;
      for (let by = neckY + 46; by < hipY - 30; by += 42) {
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(cx + this.lookDir * 8, by, 6.5, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      g.strokeRect(cx - this.lookDir * 36, neckY + 48, 28, 32);
    }
    g.restore();

    // Torso thick dark-brown ink outline
    drawRoundedPear(g, cx, neckY, hipY, 56, 78);
    g.strokeStyle = INK;
    g.lineWidth = 11;
    g.stroke();
    g.restore();

    // 4. White Round-Wide Superellipse Head + Cel Crescent Shadow + Thick Ink Outline
    g.save();
    g.beginPath();
    g.ellipse(cx, headCy, 94, 88, 0, 0, Math.PI * 2);
    g.fillStyle = HEAD_WHITE;
    g.fill();

    g.save();
    g.clip();
    g.fillStyle = HEAD_SHADOW;
    g.beginPath();
    g.ellipse(cx + this.lookDir * 18, headCy - 6, 94, 88, 0, 0, Math.PI * 2);
    g.globalCompositeOperation = 'destination-over';
    g.restore();

    // Soft shadow crescent on back edge of white head
    g.save();
    g.beginPath();
    g.ellipse(cx, headCy, 94, 88, 0, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = HEAD_SHADOW;
    g.beginPath();
    g.arc(cx - this.lookDir * 78, headCy + 10, 82, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = HEAD_WHITE;
    g.beginPath();
    g.arc(cx - this.lookDir * 52, headCy + 4, 84, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // Head ink outline
    g.beginPath();
    g.ellipse(cx, headCy, 94, 88, 0, 0, Math.PI * 2);
    g.strokeStyle = INK;
    g.lineWidth = 11.5;
    g.stroke();

    // 5. Expressive Deadpan Face
    drawFace(g, cx, headCy + 8, this.mood, this.mouthOpen, this.lookDir);

    // 6. Hat / Hair Crown
    drawHat(g, this.hat, cx, headCy - 72, this.primary, this.secondary);
    g.restore();

    // 7. Front Gesture Arm + Held Prop
    let fx = cx + this.lookDir * 124;
    let fy = 455 + Math.sin(t * 4) * 10;
    if (this.action === 'point' || this.action === 'talk') {
      fx = cx + this.lookDir * 146;
      fy = 395 + Math.sin(t * 8) * 18;
    } else if (this.action === 'panic') {
      fx = cx + this.lookDir * 126;
      fy = 205 + Math.cos(t * 18) * 26;
    } else if (this.action === 'pour' || this.action === 'chop') {
      fx = cx + this.lookDir * 150;
      fy = 380 + Math.sin(t * 7) * 22;
    } else if (this.action === 'mock_laugh') {
      fx = cx + this.lookDir * 95;
      fy = 350 + Math.abs(Math.sin(t * 14)) * 20;
    }

    drawNoodleLimb(
      g,
      cx + this.lookDir * 50,
      neckY + 38,
      cx + this.lookDir * 95,
      neckY + 95,
      fx,
      fy,
      13.5,
      true
    );
    drawHeldProp(g, this.prop, fx, fy, t);

    this.texture.needsUpdate = true;
  }

  faceCamera(camera) {
    // Billboard yaw around Y axis only so puppet stands upright in 3D perspective and casts true shadows
    const dx = camera.position.x - this.group.position.x;
    const dz = camera.position.z - this.group.position.z;
    this.mesh.rotation.y = Math.atan2(dx, dz);
  }
}
