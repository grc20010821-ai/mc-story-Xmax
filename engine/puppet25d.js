// RicksClips-Calibrated 2.5D Puppet Engine v2 (based on measured characters.md + motion.md)
// - Asymmetric hand-drawn superellipse head (H/W=0.93, pointed crown n_top=1.72, full jaw n_bot=2.26, chin taper -0.12)
// - Variable-weight warm dark-plum ink (#241726) thicker on bottom/shadow jaw
// - Authentic 3.5 head-height adult build (lean bean torso + slender curved noodle limbs + crisp ink-dot hands)
// - 4-frame natural blinking (every ~1.3s + on mood swaps) & voice-synced mouth acting
// - 14 expressive full-body acting poses (including driving_seat, driving_terrified, texting_driving, bolting_work,
//   walk_bouncy, crowd_protest, angry_shout, shocked_jump, facepalm, point_up, smug_lean)
// - Scene-responsive lighting tint & shadow falloff (no flat glowing sticker look!)
import * as THREE from 'three';

const INK = '#241726';
const HEAD_WHITE = '#ffffff';
const HEAD_SHADE = '#d9dfec';

function shadeHex(hex, factor) {
  const clean = (hex || '#1f9d8f').replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean, 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

// Measured RicksClips superellipse head contour (H/W=0.93, pointed crown 1.72, full jaw 2.26, chin taper -0.12, cheek bulge +0.09)
function buildHeadPath(g, cx, cy, rx, ry, lookDir = 1, tiltRad = 0) {
  const nTop = 1.72;
  const nBot = 2.26;
  const egg = -0.12;
  const asym = 0.085 * lookDir;
  const cosR = Math.cos(tiltRad);
  const sinR = Math.sin(tiltRad);

  g.beginPath();
  const steps = 60;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const n = s < 0 ? nTop : nBot; // canvas Y-down: s < 0 is top crown
    let X = Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    let Y = Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
    X *= (1 + egg * Y) * (1 + asym * Math.sign(X));
    const px = X * rx;
    const py = Y * ry;
    const rxp = cx + px * cosR - py * sinR;
    const ryp = cy + px * sinR + py * cosR;
    if (i === 0) g.moveTo(rxp, ryp);
    else g.lineTo(rxp, ryp);
  }
  g.closePath();
}

function drawLeanBeanTorso(g, cx, topY, botY, topW, botW, leanPx = 0) {
  const h = botY - topY;
  g.beginPath();
  g.moveTo(cx + leanPx, topY);
  g.bezierCurveTo(cx + leanPx + topW * 1.05, topY, cx + botW * 1.12, topY + h * 0.56, cx + botW * 0.88, botY - h * 0.10);
  g.quadraticCurveTo(cx + botW * 0.65, botY, cx, botY);
  g.quadraticCurveTo(cx - botW * 0.65, botY, cx - botW * 0.88, botY - h * 0.10);
  g.bezierCurveTo(cx - botW * 1.12, topY + h * 0.56, cx + leanPx - topW * 1.05, topY, cx + leanPx, topY);
  g.closePath();
}

function drawSlenderLimb(g, x0, y0, kx, ky, x1, y1, width = 10, handStyle = 'mitten') {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = INK;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(kx, ky, x1, y1);
  g.stroke();

  if (handStyle === 'mitten') {
    g.fillStyle = HEAD_WHITE;
    g.strokeStyle = INK;
    g.lineWidth = 6.5;
    g.beginPath();
    g.arc(x1, y1, 13.5, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  } else if (handStyle === 'inkdot') {
    g.fillStyle = INK;
    g.beginPath();
    g.arc(x1, y1, 8.5, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawProp(g, prop, hx, hy, t, lookDir) {
  if (!prop || prop === 'none') return;
  g.save();
  g.translate(hx, hy);
  g.strokeStyle = INK;
  g.lineWidth = 6;
  g.lineJoin = 'round';

  if (prop === 'wrench') {
    g.rotate(lookDir * (-0.5 + Math.sin(t * 16) * 0.35));
    g.fillStyle = '#adb5bd';
    g.fillRect(-6, -42, 12, 62);
    g.strokeRect(-6, -42, 12, 62);
    g.beginPath();
    g.arc(0, -48, 18, 0.35, Math.PI * 2 - 0.35);
    g.fill();
    g.stroke();
    // Sparks when bolting!
    if (Math.sin(t * 28) > 0.2) {
      g.strokeStyle = '#ffbe0b';
      g.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const a = i * 1.4 + t * 5;
        g.beginPath();
        g.moveTo(Math.cos(a) * 18, -50 + Math.sin(a) * 18);
        g.lineTo(Math.cos(a) * 34, -50 + Math.sin(a) * 34);
        g.stroke();
      }
    }
  } else if (prop === 'phone') {
    g.rotate(lookDir * -0.25);
    g.fillStyle = '#1e293b';
    g.beginPath();
    g.roundRect(-14, -24, 28, 46, 5);
    g.fill();
    g.stroke();
    g.fillStyle = '#38bdf8';
    g.fillRect(-10, -18, 20, 34);
  } else if (prop === 'spike') {
    g.rotate(lookDir * -0.2);
    g.fillStyle = '#e2e8f0';
    g.beginPath();
    g.moveTo(0, -68);
    g.lineTo(13, 18);
    g.lineTo(-13, 18);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (prop === 'protest_sign') {
    g.rotate(Math.sin(t * 12) * 0.14);
    g.fillStyle = '#8d5524';
    g.fillRect(-5, -92, 10, 110);
    g.strokeRect(-5, -92, 10, 110);
    g.fillStyle = '#fff8e7';
    g.beginPath();
    g.roundRect(-64, -148, 128, 68, 8);
    g.fill();
    g.stroke();
    g.fillStyle = '#d62828';
    g.font = '900 30px "DejaVu Sans", sans-serif';
    g.textAlign = 'center';
    g.fillText('INSANE!', 0, -104);
  } else if (prop === 'clipboard') {
    g.fillStyle = '#b07239';
    g.fillRect(-20, -28, 40, 54);
    g.strokeRect(-20, -28, 40, 54);
    g.fillStyle = '#ffffff';
    g.fillRect(-14, -18, 28, 38);
    g.strokeStyle = '#64748b';
    g.lineWidth = 3;
    for (let y = -10; y <= 10; y += 8) {
      g.beginPath(); g.moveTo(-9, y); g.lineTo(9, y); g.stroke();
    }
  } else if (prop === 'oil_jug') {
    g.rotate(0.55 + Math.sin(t * 5) * 0.1);
    g.fillStyle = '#d98a2b';
    g.beginPath();
    g.ellipse(0, 10, 22, 28, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  } else if (prop === 'megaphone') {
    g.rotate(lookDir * -0.15);
    g.fillStyle = '#e63946';
    g.beginPath();
    g.moveTo(0, -8);
    g.lineTo(lookDir * 44, -26);
    g.lineTo(lookDir * 44, 18);
    g.lineTo(0, 8);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.restore();
}

function drawHat(g, hat, cx, topY, primary, secondary, lookDir = 1) {
  g.save();
  g.strokeStyle = INK;
  g.lineWidth = 8.5;
  g.lineJoin = 'round';

  if (hat === 'cap_red_white') {
    g.fillStyle = secondary || '#d9383a';
    g.beginPath();
    g.roundRect(cx - 80, topY - 28, 160, 54, [30, 30, 6, 6]);
    g.fill();
    g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.roundRect(cx - 54 + lookDir * 6, topY - 23, 108, 42, [18, 18, 4, 4]);
    g.fill();
    g.stroke();
    // Visor brim shifted subtly toward lookDir
    g.fillStyle = secondary || '#d9383a';
    g.beginPath();
    g.ellipse(cx + lookDir * 14, topY + 24, 90, 12, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  } else if (hat === 'traffic_chief') {
    // Police / Traffic Chief peaked cap with gold badge!
    g.fillStyle = '#1d3557';
    g.beginPath();
    g.moveTo(cx - 84, topY + 18);
    g.lineTo(cx - 94, topY - 22);
    g.quadraticCurveTo(cx, topY - 38, cx + 94, topY - 22);
    g.lineTo(cx + 84, topY + 18);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#111827';
    g.beginPath();
    g.ellipse(cx + lookDir * 12, topY + 22, 86, 12, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#ffd166';
    g.beginPath();
    g.arc(cx + lookDir * 8, topY - 4, 13, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  } else if (hat === 'goggles') {
    g.fillStyle = '#4a2e1b';
    g.beginPath();
    g.ellipse(cx, topY + 12, 78, 22, 0, Math.PI, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#2f221d';
    g.fillRect(cx - 82, topY + 8, 164, 15);
    g.strokeRect(cx - 82, topY + 8, 164, 15);
    for (const dx of [-30, 30]) {
      g.fillStyle = '#e9964a';
      g.beginPath();
      g.arc(cx + dx + lookDir * 6, topY + 15, 20, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#72efdd';
      g.beginPath();
      g.arc(cx + dx + lookDir * 6, topY + 15, 12, 0, Math.PI * 2);
      g.fill();
    }
  } else if (hat === 'beret') {
    g.fillStyle = secondary || '#c84b31';
    g.beginPath();
    g.ellipse(cx - 6, topY + 6, 88, 28, -0.14, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  } else if (hat === 'taxi_cap') {
    g.fillStyle = '#334155';
    g.beginPath();
    g.ellipse(cx, topY + 12, 82, 26, 0, Math.PI, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#0f172a';
    g.beginPath();
    g.ellipse(cx + lookDir * 14, topY + 16, 76, 10, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  } else if (hat === 'sheriff') {
    g.fillStyle = '#b98b5c';
    g.beginPath();
    g.ellipse(cx, topY + 20, 106, 15, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.roundRect(cx - 60, topY - 32, 120, 52, [22, 22, 4, 4]);
    g.fill();
    g.stroke();
  } else {
    // Organic swept hair tuft (no bare bald circle)
    g.fillStyle = '#4a2e1b';
    g.beginPath();
    g.arc(cx, topY + 26, 78, Math.PI * 1.08, Math.PI * 1.92);
    g.quadraticCurveTo(cx + 32, topY + 4, cx, topY + 14);
    g.quadraticCurveTo(cx - 32, topY + 4, cx - 72, topY + 22);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.restore();
}

function drawFace(g, cx, cy, mood, mouthOpen, lookDir, blinkPhase) {
  // Shift eyes +0.08W toward look direction (measured in characters.md!)
  const ox = lookDir * 13;
  const eyeY = cy - 8;
  const eyeSpan = 25;

  g.save();
  g.strokeStyle = INK;
  g.fillStyle = INK;
  g.lineCap = 'round';

  for (const s of [-1, 1]) {
    const ex = cx + ox + s * eyeSpan;
    if (blinkPhase === 2) {
      // Shut blink frame (4-frame blink cycle: half / shut / shut / half)
      g.lineWidth = 6.5;
      g.beginPath();
      g.moveTo(ex - 12, eyeY + 2);
      g.lineTo(ex + 12, eyeY + 2);
      g.stroke();
    } else if (mood === 'shocked' || mood === 'terrified') {
      g.fillStyle = '#ffffff';
      g.lineWidth = 5.5;
      const ry = blinkPhase === 1 ? 10 : 17;
      g.beginPath();
      g.ellipse(ex, eyeY, 13.5, ry, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = INK;
      g.beginPath();
      g.arc(ex + lookDir * 2, eyeY + 1, 4.8, 0, Math.PI * 2);
      g.fill();
    } else {
      // Measured deadpan lidded eyes (no catchlights, no blush)
      const ry = blinkPhase === 1 ? 4.5 : 9.0;
      g.fillStyle = INK;
      g.beginPath();
      g.ellipse(ex, eyeY + 3, 6.8, ry, 0, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = 7.5;
      let tilt = 0;
      if (mood === 'angry') tilt = s * -0.36;
      else if (mood === 'smug' || mood === 'mocking') tilt = s === 1 ? -0.18 : 0.12;
      else if (mood === 'nervous') tilt = s * 0.24;
      g.beginPath();
      g.moveTo(ex - 13, eyeY - 6 - Math.sin(tilt) * 9);
      g.lineTo(ex + 13, eyeY - 6 + Math.sin(tilt) * 9);
      g.stroke();
    }
  }

  // Sweat droplets on nervous / terrified
  if (mood === 'terrified' || mood === 'nervous') {
    g.fillStyle = '#4cc9f0';
    g.lineWidth = 4.5;
    g.beginPath();
    g.moveTo(cx - lookDir * 56, cy - 34);
    g.quadraticCurveTo(cx - lookDir * 66, cy - 10, cx - lookDir * 56, cy - 4);
    g.quadraticCurveTo(cx - lookDir * 46, cy - 10, cx - lookDir * 56, cy - 34);
    g.fill();
    g.stroke();
  }

  // Mouth synced to voice RMS / syllable energy
  const my = cy + 24;
  const mx = cx + ox * 0.85;
  g.lineWidth = 6.5;
  if (mood === 'terrified') {
    // Gritted wavy panicked mouth
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.roundRect(mx - 17, my - 5, 34, 15, 6);
    g.fill();
    g.stroke();
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(mx - 15, my + 2.5); g.lineTo(mx + 15, my + 2.5);
    g.stroke();
  } else if (mouthOpen > 0.18 || mood === 'shocked') {
    const openH = mood === 'shocked' ? 17 : 6 + mouthOpen * 16;
    const openW = mood === 'shocked' ? 12 : 16;
    g.fillStyle = '#5a1e28';
    g.beginPath();
    g.ellipse(mx, my + 3, openW, openH, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    if (openH > 10) {
      g.fillStyle = '#e86e78';
      g.beginPath();
      g.ellipse(mx, my + 3 + openH * 0.44, openW * 0.58, openH * 0.34, 0, 0, Math.PI * 2);
      g.fill();
    }
  } else if (mood === 'smug' || mood === 'mocking') {
    g.beginPath();
    g.moveTo(mx - 14, my + 3);
    g.quadraticCurveTo(mx + 2, my + 10, mx + 16, my - 5);
    g.stroke();
  } else if (mood === 'angry') {
    g.beginPath();
    g.moveTo(mx - 16, my + 7);
    g.quadraticCurveTo(mx, my - 6, mx + 16, my + 7);
    g.stroke();
  } else {
    g.beginPath();
    g.moveTo(mx - 11, my + 3);
    g.quadraticCurveTo(mx, my - 2, mx + 11, my + 3);
    g.stroke();
  }
  g.restore();
}

export class Puppet25D {
  constructor(spec = {}) {
    this.id = spec.id || 'char';
    this.hat = spec.hat || 'cap_red_white';
    this.outfit = spec.outfit || 'workshirt';
    this.primary = spec.primary || '#1f9d8f';
    this.secondary = spec.secondary || '#d9383a';
    this.prop = spec.prop || 'none';
    this.mood = spec.mood || 'neutral';
    this.action = spec.action || 'idle';
    this.lookDir = spec.lookDir ?? 1;
    this.mouthOpen = 0;
    this._prevMood = this.mood;
    this._moodChangeT = -10;
    this._seed = (this.id.charCodeAt(0) * 13.7) % 10;

    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 960; // Taller 3.5-head-height adult proportions!
    this.ctx = this.canvas.getContext('2d');

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;

    // Tall authentic adult 2.5D card (1.68m x 3.15m)
    const geo = new THREE.PlaneGeometry(1.68, 3.15);
    geo.translate(0, 1.575, 0);

    // Scene-lit MeshLambertMaterial (NO flat pasted-on emissive glow — receives sun warmth & midnight-blue mood!)
    this.material = new THREE.MeshLambertMaterial({
      map: this.texture,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: this.texture,
      emissiveIntensity: 0.14,
      transparent: true,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = false;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: this.texture,
      alphaTest: 0.42,
    });

    // Grounded soft contact shadow ellipse under feet
    const shC = document.createElement('canvas');
    shC.width = 64; shC.height = 64;
    const shG = shC.getContext('2d');
    const gr = shG.createRadialGradient(32, 32, 3, 32, 32, 30);
    gr.addColorStop(0, 'rgba(18, 14, 24, 0.52)');
    gr.addColorStop(1, 'rgba(18, 14, 24, 0.0)');
    shG.fillStyle = gr;
    shG.fillRect(0, 0, 64, 64);
    const shTex = new THREE.CanvasTexture(shC);
    shTex.generateMipmaps = false;
    this.contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.25, 0.65),
      new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false })
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.03;

    this.group = new THREE.Group();
    this.group.add(this.contactShadow);
    this.group.add(this.mesh);
    this.redraw(0);
  }

  setState({ mood, action, prop, lookDir, mouthOpen }, t = 0) {
    if (mood !== undefined) {
      if (mood !== this._prevMood) {
        this._prevMood = mood;
        this._moodChangeT = t; // Trigger natural blink on every expression change!
      }
      this.mood = mood;
    }
    if (action !== undefined) this.action = action;
    if (prop !== undefined) this.prop = prop;
    if (lookDir !== undefined) this.lookDir = lookDir;
    if (mouthOpen !== undefined) this.mouthOpen = mouthOpen;
  }

  setSceneTint(tintColor, emissiveFloor = 0.14) {
    this.material.color.copy(tintColor);
    this.material.emissiveIntensity = emissiveFloor;
  }

  _blinkPhase(t) {
    // 4-frame blink on mood change OR every ~1.5s
    const sinceSwap = t - this._moodChangeT;
    if (sinceSwap >= 0 && sinceSwap < 0.14) {
      return sinceSwap < 0.035 || sinceSwap > 0.105 ? 1 : 2;
    }
    const cyc = (t + this._seed) % 1.55;
    if (cyc < 0.035) return 1;
    if (cyc < 0.095) return 2;
    if (cyc < 0.13) return 1;
    return 0;
  }

  redraw(t) {
    // 12fps cel quantization avoids redundant Canvas2D->WebGL uploads while keeping snappy cartoon motion
    const celT = Math.floor(t * 12) / 12;
    const qMouth = Math.round((this.mouthOpen || 0) * 3);
    const blink = this._blinkPhase(t);
    const celKey = `${this.mood}|${this.action}|${this.prop}|${this.lookDir}|${qMouth}|${blink}|${celT.toFixed(2)}`;
    if (celKey === this._lastCelKey) return;
    this._lastCelKey = celKey;
    t = celT;

    const g = this.ctx;
    const W = 512, H = 960;
    g.clearRect(0, 0, W, H);

    const isSeatedCar = this.action === 'driving_seat' || this.action === 'driving_terrified' || this.action === 'texting_driving';
    this.contactShadow.visible = !isSeatedCar;

    const cx = 256;
    const act = this.action;

    // Authentic motion.md kinetics: bouncy 10-frame walk step with 5% height bob & 5° body lean!
    let bob = 0;
    let bodyLean = 0;
    let headTilt = 0;
    let stride = 0;

    if (act === 'walk_bouncy') {
      const ph = t * 9.5;
      bob = -Math.abs(Math.sin(ph)) * 34;
      bodyLean = Math.sin(ph) * 16;
      headTilt = Math.sin(ph) * 0.08;
      stride = Math.sin(ph) * 56;
    } else if (act === 'run_panic' || act === 'angry_shout' || act === 'crowd_protest') {
      const ph = t * 16.0;
      bob = -Math.abs(Math.sin(ph)) * 28;
      bodyLean = Math.sin(ph) * 12;
      stride = act === 'run_panic' ? Math.sin(ph) * 65 : 0;
    } else if (act === 'bolting_work') {
      bob = 46 + Math.sin(t * 18) * 6;
      bodyLean = this.lookDir * 36;
      headTilt = this.lookDir * 0.16;
    } else if (act === 'driving_terrified') {
      bob = Math.sin(t * 32) * 5; // Rapid terrified trembling!
      bodyLean = -this.lookDir * 24; // Leaning way back away from the steel spike!
      headTilt = -this.lookDir * 0.12;
    } else if (act === 'shocked_jump') {
      bob = -42 + Math.sin(t * 14) * 10;
      headTilt = -this.lookDir * 0.08;
    } else if (act === 'smug_lean') {
      bodyLean = -this.lookDir * 14;
      headTilt = -this.lookDir * 0.07;
    } else {
      bob = Math.sin(t * 2.6) * 3;
    }

    const hipY = 610 + bob;
    const neckY = 390 + bob;
    const headCy = 290 + bob;
    const footY = 918;

    // 1. Long Slender Single-Stroke Legs (3.5 head-height adult silhouette — hidden if sitting inside car)
    if (!isSeatedCar) {
      const lFootX = cx - 26 + stride;
      const rFootX = cx + 26 - stride;
      const lLift = act === 'walk_bouncy' || act === 'run_panic' ? Math.max(0, Math.cos(t * (act === 'run_panic' ? 16 : 9.5))) * 26 : 0;
      const rLift = act === 'walk_bouncy' || act === 'run_panic' ? Math.max(0, -Math.cos(t * (act === 'run_panic' ? 16 : 9.5))) * 26 : 0;

      drawSlenderLimb(g, cx - 22, hipY - 8, cx - 34 + stride * 0.45, 765, lFootX, footY - lLift, 11, 'none');
      drawSlenderLimb(g, cx + 22, hipY - 8, cx + 34 - stride * 0.45, 765, rFootX, footY - rLift, 11, 'none');

      // Small sleek ink boots
      g.fillStyle = INK;
      for (const [fx, fy] of [[lFootX, footY - lLift], [rFootX, footY - rLift]]) {
        g.beginPath();
        g.ellipse(fx + this.lookDir * 10, fy, 17, 7.5, 0, 0, Math.PI * 2);
        g.fill();
      }
    }

    // 2. Back Arm
    let bx = cx - this.lookDir * 98;
    let by = neckY + 135;
    if (act === 'angry_shout' || act === 'shocked_jump') {
      bx = cx - this.lookDir * 106;
      by = neckY - 85 + Math.sin(t * 18) * 18;
    } else if (act === 'driving_seat' || act === 'driving_terrified') {
      bx = cx + this.lookDir * 68;
      by = neckY + 70;
    } else if (act === 'texting_driving') {
      bx = cx + this.lookDir * 52;
      by = neckY + 95;
    } else if (act === 'walk_bouncy' || act === 'run_panic') {
      by = neckY + 130 - stride * 0.65;
    }
    drawSlenderLimb(g, cx + bodyLean - this.lookDir * 44, neckY + 34, cx + bodyLean - this.lookDir * 86, neckY + 86, bx, by, 10, 'mitten');

    // 3. Lean Bean Torso with Painted Cel Shadow + Outfit Details
    g.save();
    drawLeanBeanTorso(g, cx, neckY, hipY, 48, 66, bodyLean);
    g.fillStyle = this.primary;
    g.fill();

    g.save();
    g.clip();
    // Far-side cel shadow band
    g.fillStyle = shadeHex(this.primary, 0.70);
    g.fillRect(this.lookDir > 0 ? cx - 95 : cx + 20, neckY, 76, hipY - neckY);
    // Sun-facing glossy rim strip
    g.fillStyle = 'rgba(255,255,255,0.26)';
    g.beginPath();
    g.roundRect(cx + bodyLean + this.lookDir * 36 - 6, neckY + 24, 12, hipY - neckY - 54, 6);
    g.fill();

    if (this.outfit === 'vest') {
      g.fillStyle = '#f4f1ea';
      g.fillRect(cx + bodyLean * 0.5 - 18, neckY, 36, hipY - neckY);
      g.fillStyle = this.secondary || '#d9383a';
      g.beginPath();
      g.moveTo(cx + bodyLean * 0.5, neckY + 14);
      g.lineTo(cx + bodyLean * 0.5 + 10, neckY + 102);
      g.lineTo(cx + bodyLean * 0.5, neckY + 122);
      g.lineTo(cx + bodyLean * 0.5 - 10, neckY + 102);
      g.closePath();
      g.fill();
    } else if (this.outfit === 'hoodie') {
      g.strokeStyle = INK;
      g.lineWidth = 5;
      g.fillStyle = shadeHex(this.primary, 0.86);
      g.beginPath();
      g.roundRect(cx - 38, hipY - 78, 76, 48, [14, 14, 6, 6]);
      g.fill();
      g.stroke();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(cx + bodyLean * 0.7 - 11, neckY + 14); g.lineTo(cx + bodyLean * 0.7 - 11, neckY + 62);
      g.moveTo(cx + bodyLean * 0.7 + 11, neckY + 14); g.lineTo(cx + bodyLean * 0.7 + 11, neckY + 62);
      g.stroke();
    } else {
      // Crisp buttoned workshirt + chest pocket
      g.strokeStyle = INK;
      g.lineWidth = 4.5;
      for (let byp = neckY + 42; byp < hipY - 26; byp += 38) {
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(cx + bodyLean * 0.6 + this.lookDir * 8, byp, 5.5, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      g.strokeRect(cx + bodyLean * 0.6 - this.lookDir * 30, neckY + 46, 22, 26);
    }
    g.restore();

    drawLeanBeanTorso(g, cx, neckY, hipY, 48, 66, bodyLean);
    g.strokeStyle = INK;
    g.lineWidth = 9.5;
    g.stroke();
    g.restore();

    // 4. Asymmetric Superellipse Head + Painted Shadow Crescent + Variable-Weight Hand-Inked Outline!
    const hcx = cx + bodyLean * 1.05;
    const hrx = 84;
    const hry = 78; // H/W = 0.93!
    g.save();
    buildHeadPath(g, hcx, headCy, hrx, hry, this.lookDir, headTilt);
    g.fillStyle = HEAD_WHITE;
    g.fill();

    // Soft painted shadow crescent on far cheek
    g.save();
    g.clip();
    g.fillStyle = HEAD_SHADE;
    g.beginPath();
    g.arc(hcx - this.lookDir * 68, headCy + 14, 78, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = HEAD_WHITE;
    g.beginPath();
    g.arc(hcx - this.lookDir * 44, headCy + 6, 80, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // Thick-thin hand-inked outline (subtle lower-shadow offset pass creates authentic tapered weight!)
    buildHeadPath(g, hcx - this.lookDir * 2.2, headCy + 2.8, hrx, hry, this.lookDir, headTilt);
    g.strokeStyle = INK;
    g.lineWidth = 10.5;
    g.stroke();
    buildHeadPath(g, hcx, headCy, hrx, hry, this.lookDir, headTilt);
    g.lineWidth = 7.5;
    g.stroke();

    // 5. Face with 4-frame blinking & speech mouth
    drawFace(g, hcx, headCy + 6, this.mood, this.mouthOpen, this.lookDir, blink);

    // 6. Hat / Hair
    drawHat(g, this.hat, hcx, headCy - 64, this.primary, this.secondary, this.lookDir);
    g.restore();

    // 7. Front Gesture Arm + Active Prop
    let fx = cx + bodyLean + this.lookDir * 108;
    let fy = neckY + 115 + Math.sin(t * 3.5) * 6;
    if (act === 'talk_gesturing') {
      fx = cx + bodyLean + this.lookDir * 124;
      fy = neckY + 55 + Math.sin(t * 10) * 20;
    } else if (act === 'point_up') {
      fx = cx + bodyLean + this.lookDir * 126;
      fy = neckY - 82 + Math.sin(t * 6) * 8;
    } else if (act === 'angry_shout' || act === 'shocked_jump' || act === 'crowd_protest') {
      fx = cx + bodyLean + this.lookDir * 108;
      fy = neckY - 82 + Math.cos(t * 18) * 18;
    } else if (act === 'bolting_work') {
      fx = cx + bodyLean + this.lookDir * 122;
      fy = neckY + 62 + Math.sin(t * 20) * 14;
    } else if (act === 'driving_seat' || act === 'driving_terrified') {
      fx = cx + bodyLean + this.lookDir * 102;
      fy = neckY + 68;
    } else if (act === 'texting_driving') {
      fx = cx + bodyLean + this.lookDir * 78;
      fy = neckY + 78;
    } else if (act === 'facepalm') {
      fx = hcx + this.lookDir * 16;
      fy = headCy - 4;
    } else if (act === 'smug_lean') {
      fx = cx + bodyLean + this.lookDir * 36;
      fy = neckY + 94;
    }

    drawSlenderLimb(
      g,
      cx + bodyLean + this.lookDir * 42,
      neckY + 34,
      cx + bodyLean + this.lookDir * 82,
      neckY + 90,
      fx,
      fy,
      10.5,
      'mitten'
    );
    drawProp(g, this.prop, fx, fy, t, this.lookDir);

    this.texture.needsUpdate = true;
  }

  faceCamera(camera) {
    const dx = camera.position.x - this.group.position.x;
    const dz = camera.position.z - this.group.position.z;
    this.mesh.rotation.y = Math.atan2(dx, dz);
  }
}
