// Cinema-Grade v2 3D World Builder (A+B Pipeline)
// Loads real Blender-crafted beveled PBR .glb assets + Painted Sky Dome + Volumetric Light Shafts
// + Animated Traffic/Crash/Smoke VFX + Dynamic Signboards + Custom AI GLB Prop Slots.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { texAsphalt, texGrass, texSignBoard, texBrassSeal } from './textures.js';

const loader = new GLTFLoader();
const glbCache = new Map();

async function loadGLB(url) {
  if (!glbCache.has(url)) {
    const gltf = await loader.loadAsync(url);
    gltf.scene.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    glbCache.set(url, gltf.scene);
  }
  return glbCache.get(url).clone(true);
}

function recolorMaterial(root, matNameSubstring, hexColor) {
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m, idx) => {
      if (m.name && m.name.toLowerCase().includes(matNameSubstring.toLowerCase())) {
        const cloned = m.clone();
        cloned.color.set(hexColor);
        if (Array.isArray(obj.material)) obj.material[idx] = cloned;
        else obj.material = cloned;
      }
    });
  });
}

// Painted atmospheric gradient sky dome (warm horizon -> rich azure/sunset/midnight-blue zenith)
function createSkyDome() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color('#2c78c8') },
      uMid: { value: new THREE.Color('#7ec4e8') },
      uBot: { value: new THREE.Color('#f7e8d0') },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop, uMid, uBot;
      varying vec3 vPos;
      void main() {
        float h = clamp(vPos.y, 0.0, 1.0);
        vec3 col = mix(uBot, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uTop, smoothstep(0.24, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(140, 28, 18), mat);
  mesh.renderOrder = -10;
  return { mesh, uniforms: mat.uniforms };
}

// Soft volumetric god-ray light cone (used for warm sun shafts & dramatic "You see," spotlight beam!)
function createVolumetricCone(colorHex = '#fff1c9', topR = 0.6, botR = 4.2, height = 14.0) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float fadeY = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
        float alpha = fadeY * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
  const geo = new THREE.CylinderGeometry(topR, botR, height, 24, 1, true);
  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, uniforms: mat.uniforms };
}

// 3D Cartoon Smoke Puff Cluster for crashes & sudden stops
function createSmokeCluster() {
  const grp = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: '#e2e8f0', transparent: true, opacity: 0.85 });
  const puffs = [
    [0, 0.2, 0, 0.55],
    [0.45, 0.55, 0.15, 0.42],
    [-0.4, 0.48, -0.1, 0.46],
    [0.12, 0.95, 0.05, 0.36],
  ];
  for (const [x, y, z, r] of puffs) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat);
    m.position.set(x, y, z);
    grp.add(m);
  }
  grp.visible = false;
  return grp;
}

// Crisp Painted Crosswalk & Curb Sidewalk Road
function buildCityRoad(root) {
  // Raised concrete sidewalks on left & right
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: '#c4bdb4', roughness: 0.85 });
  const curbMat = new THREE.MeshStandardMaterial({ color: '#9c968e', roughness: 0.8 });
  for (const sx of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(16, 0.22, 140), sidewalkMat);
    sw.position.set(sx * 13.6, 0.11, -10);
    sw.receiveShadow = true;
    root.add(sw);

    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 140), curbMat);
    curb.position.set(sx * 5.65, 0.13, -10);
    curb.receiveShadow = true;
    curb.castShadow = true;
    root.add(curb);
  }

  // Asphalt roadbed
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(11.4, 140),
    new THREE.MeshStandardMaterial({ map: texAsphalt(), roughness: 0.88 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.01, -10);
  road.receiveShadow = true;
  root.add(road);

  // Crisp white zebra crosswalk bars at intersection (z = 2.6)
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.7 });
  for (let i = -4; i <= 4; i++) {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 2.35), stripeMat);
    bar.rotation.x = -Math.PI / 2;
    bar.position.set(i * 1.15, 0.025, 2.6);
    bar.receiveShadow = true;
    root.add(bar);
  }
}

export async function buildWorldV2(setName, worldStamp = 'NEW ALBION • EST. 1924', customProps = []) {
  const root = new THREE.Group();
  const dynamic = {};

  // 1. Atmospheric Gradient Sky Dome + Sculpted 3D Clouds
  const sky = createSkyDome();
  root.add(sky.mesh);
  dynamic.sky = sky;

  const cloudTemplate = await loadGLB('/assets/glb/cloud_fluffy.glb');
  const cloudGroup = new THREE.Group();
  const cloudPlacements = [
    [-16, 26, -42, 2.4],
    [14, 29, -52, 2.8],
    [-4, 22, -62, 3.1],
    [22, 24, -28, 2.0],
    [-22, 23, -18, 1.9],
  ];
  for (const [cx, cy, cz, sc] of cloudPlacements) {
    const cl = cloudTemplate.clone(true);
    cl.position.set(cx, cy, cz);
    cl.scale.setScalar(sc);
    cl.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    cloudGroup.add(cl);
  }
  root.add(cloudGroup);
  dynamic.clouds = cloudGroup;

  // 2. Volumetric Sunbeam Shafts + "You see," Spotlight Cone
  const sunShaft = createVolumetricCone('#ffe5a8', 1.4, 5.8, 22.0);
  sunShaft.mesh.position.set(4.5, 9.5, -2.5);
  sunShaft.mesh.rotation.z = 0.38;
  sunShaft.uniforms.uOpacity.value = 0.08;
  root.add(sunShaft.mesh);
  dynamic.sunShaft = sunShaft;

  const spotCone = createVolumetricCone('#bae6fd', 0.45, 3.8, 13.0);
  spotCone.mesh.position.set(0, 6.2, 1.2);
  spotCone.uniforms.uOpacity.value = 0.0;
  root.add(spotCone.mesh);
  dynamic.spotCone = spotCone;

  if (setName === 'city_street') {
    buildCityRoad(root);

    const [bldBrick, bldCorner, treeTpl, lampTpl, taxiTpl, sedanTpl, spikeTpl, trussTpl] = await Promise.all([
      loadGLB('/assets/glb/building_brick.glb'),
      loadGLB('/assets/glb/building_corner.glb'),
      loadGLB('/assets/glb/tree_stylized.glb'),
      loadGLB('/assets/glb/streetlamp.glb'),
      loadGLB('/assets/glb/taxi_hero.glb'),
      loadGLB('/assets/glb/sedan_traffic.glb'),
      loadGLB('/assets/glb/steering_spike.glb'),
      loadGLB('/assets/glb/crash_sign_truss.glb'),
    ]);

    // Line both sides of the avenue with varied real 3D architectural buildings, lush trees & iron streetlamps
    const wallPalette = ['#a84f3b', '#4d6b8a', '#c28142', '#70587c', '#9c4343', '#557a59'];
    const awnPalette = ['#d62828', '#2a9d8f', '#e76f51', '#264653', '#e9c46a', '#457b9d'];
    for (let i = -5; i <= 2; i++) {
      for (const side of [-1, 1]) {
        const idx = Math.abs(i * 3 + (side > 0 ? 1 : 0));
        const b = (idx % 2 === 0 ? bldBrick : bldCorner).clone(true);
        recolorMaterial(b, 'BrickWall', wallPalette[idx % wallPalette.length]);
        recolorMaterial(b, 'Awning', awnPalette[(idx + 2) % awnPalette.length]);
        b.position.set(side * 10.6, 0.22, i * 9.8);
        b.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        root.add(b);

        // Lush stylized street tree & vintage lamp on alternating sidewalks
        if ((i + (side > 0 ? 1 : 0)) % 2 === 0) {
          const tr = treeTpl.clone(true);
          tr.position.set(side * 6.5, 0.22, i * 9.8 + 4.4);
          tr.rotation.y = idx * 1.1;
          tr.scale.setScalar(0.92 + (idx % 3) * 0.12);
          root.add(tr);
        } else {
          const lm = lampTpl.clone(true);
          lm.position.set(side * 6.0, 0.22, i * 9.8 + 4.5);
          lm.rotation.y = side > 0 ? Math.PI : 0;
          root.add(lm);
        }
      }
    }

    // Hero Yellow Taxi (real sculpted Blender GLB!) + crisp license plate & glowing roof sign
    const heroTaxi = taxiTpl.clone(true);
    const plateTex = texSignBoard('NEW ALBION', 'CAB 2217', '#f8fafc', '#1e3a8a', '#0f172a');
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.66, 0.31),
      new THREE.MeshBasicMaterial({ map: plateTex })
    );
    plate.position.set(0, 0.45, 2.38);
    heroTaxi.add(plate);

    const roofLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.24),
      new THREE.MeshBasicMaterial({ map: texSignBoard('TAXI', '2217', '#fff3b0', '#1e1816', '#d62828') })
    );
    roofLabel.position.set(0, 1.96, 0.20);
    heroTaxi.add(roofLabel);

    // Make front windshield crystal-clear so driver expressions pop cleanly like @RicksClips3000!
    heroTaxi.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m, idx) => {
        if (m && m.name && m.name.includes('WindshieldGlass')) {
          const cloned = m.clone();
          cloned.opacity = 0.28;
          cloned.transparent = true;
          if (Array.isArray(o.material)) o.material[idx] = cloned;
          else o.material = cloned;
        }
      });
    });

    // Subtle interior chrome spike inside the yellow taxi (visible through front windshield!)
    const cabinSpike = spikeTpl.clone(true);
    cabinSpike.scale.setScalar(0.22);
    cabinSpike.position.set(-0.44, 1.24, 0.46);
    cabinSpike.rotation.y = Math.PI;
    cabinSpike.visible = false;
    heroTaxi.add(cabinSpike);
    dynamic.cabinSpike = cabinSpike;

    heroTaxi.position.set(2.35, 0.01, -0.5);
    root.add(heroTaxi);
    dynamic.heroTaxi = heroTaxi;

    // Traffic Sedans (White trailing car, Crimson oncoming car, Navy sedan)
    const carWhite = sedanTpl.clone(true);
    recolorMaterial(carWhite, 'CarBody', '#eef2f7');
    carWhite.position.set(2.35, 0.01, -7.2);
    root.add(carWhite);
    dynamic.carWhite = carWhite;

    const carRed = sedanTpl.clone(true);
    recolorMaterial(carRed, 'CarBody', '#d9383a');
    carRed.position.set(-2.35, 0.01, -4.0);
    carRed.rotation.y = Math.PI;
    root.add(carRed);
    dynamic.carRed = carRed;

    const carBlue = sedanTpl.clone(true);
    recolorMaterial(carBlue, 'CarBody', '#2c5aa0');
    carBlue.position.set(-2.35, 0.01, -13.5);
    carBlue.rotation.y = Math.PI;
    root.add(carBlue);
    dynamic.carBlue = carBlue;

    // Crash cartoon smoke cluster
    const crashSmoke = createSmokeCluster();
    crashSmoke.position.set(2.35, 1.25, -3.2);
    root.add(crashSmoke);
    dynamic.crashSmoke = crashSmoke;

    // High-Detail Hero Insert: Leather Steering Wheel + 9-Inch Chrome Steel Spike!
    const spikeHero = spikeTpl.clone(true);
    spikeHero.position.set(0, 2.25, 1.8);
    spikeHero.scale.setScalar(1.08);
    spikeHero.visible = false;
    root.add(spikeHero);
    dynamic.spikeHero = spikeHero;

    // Industrial Steel Crash Counter Billboard ("DAYS WITHOUT CRASH: 0" -> "1" -> "2" -> "30")
    const signGroup = new THREE.Group();
    const truss = trussTpl.clone(true);
    signGroup.add(truss);
    const signFaceMat = new THREE.MeshBasicMaterial({
      map: texSignBoard('DAYS WITHOUT CRASH', '0', '#fff8e7', '#1e293b', '#dc2626'),
    });
    const signFace = new THREE.Mesh(new THREE.PlaneGeometry(3.42, 1.72), signFaceMat);
    signFace.position.set(0, 4.40, 0.165);
    signGroup.add(signFace);
    signGroup.position.set(-5.45, 0.22, -3.5);
    signGroup.rotation.y = 0.55;
    root.add(signGroup);
    dynamic.signFace = signFace;
    dynamic.lastSignVal = '0';

    // City Traffic Light Pole at crosswalk (turns yellow/red on safe-stop payoff beat!)
    const tlPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 5.2, 10),
      new THREE.MeshStandardMaterial({ color: '#22262e', metalness: 0.7, roughness: 0.35 })
    );
    tlPole.position.set(5.9, 2.6, 3.8);
    root.add(tlPole);
    const tlBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 1.35, 0.42),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 })
    );
    tlBox.position.set(5.6, 4.4, 3.8);
    root.add(tlBox);
    const tlYellow = new THREE.Mesh(
      new THREE.CircleGeometry(0.16, 16),
      new THREE.MeshBasicMaterial({ color: '#facc15' })
    );
    tlYellow.position.set(5.6, 4.4, 4.02);
    root.add(tlYellow);
    dynamic.tlYellow = tlYellow;
  } else if (setName === 'vault_prison') {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshStandardMaterial({ color: '#dad2c6', roughness: 0.55 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    root.add(floor);

    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(30, 14, 1.0),
      new THREE.MeshStandardMaterial({ color: '#1b2b4b', roughness: 0.75 })
    );
    wall.position.set(0, 7, -6.5);
    wall.receiveShadow = true;
    root.add(wall);

    const seal = new THREE.Mesh(
      new THREE.CircleGeometry(3.2, 48),
      new THREE.MeshStandardMaterial({ map: texBrassSeal(worldStamp), roughness: 0.3, metalness: 0.65 })
    );
    seal.rotation.x = -Math.PI / 2;
    seal.position.set(0, 0.02, 0.4);
    seal.receiveShadow = true;
    root.add(seal);

    const vaultDoor = await loadGLB('/assets/glb/vault_door.glb');
    vaultDoor.position.set(0, 3.2, -5.8);
    vaultDoor.rotation.y = Math.PI;
    root.add(vaultDoor);
    dynamic.vaultDoor = vaultDoor;
  } else {
    // Stylized Highway with Blender trees & cars
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 180),
      new THREE.MeshStandardMaterial({ map: texGrass(), roughness: 0.92 })
    );
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    root.add(grass);

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(9.0, 180),
      new THREE.MeshStandardMaterial({ map: texAsphalt(), roughness: 0.88 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(4.5, 0.02, 0);
    road.receiveShadow = true;
    root.add(road);

    const [treeTpl, sedanTpl] = await Promise.all([
      loadGLB('/assets/glb/tree_stylized.glb'),
      loadGLB('/assets/glb/sedan_traffic.glb'),
    ]);
    const loneTree = treeTpl.clone(true);
    loneTree.position.set(-0.8, 0, -2.5);
    loneTree.scale.setScalar(1.35);
    root.add(loneTree);
    dynamic.loneTree = loneTree;

    const cruiser = sedanTpl.clone(true);
    recolorMaterial(cruiser, 'CarBody', '#f8fafc');
    cruiser.position.set(4.2, 0.02, -14);
    root.add(cruiser);
    dynamic.cruiser = cruiser;
  }

  // 3. Dedicated "You see," 3D Visual Analogy Pedestal (ice/shield/balance mechanism — clean & crisp!)
  const analogyGroup = new THREE.Group();
  const baseDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.32, 0.22, 32),
    new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.3 })
  );
  analogyGroup.add(baseDisc);

  // Glowing golden shield/safety gauge ring vs red danger spike balance!
  const safetyRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.88, 0.075, 14, 36),
    new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 1.4, roughness: 0.2 })
  );
  safetyRing.rotation.x = Math.PI / 2;
  safetyRing.position.y = 0.28;
  analogyGroup.add(safetyRing);

  const floatingCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.46, 1),
    new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#eab308', emissiveIntensity: 1.1, metalness: 0.5, roughness: 0.15 })
  );
  floatingCore.position.y = 1.05;
  analogyGroup.add(floatingCore);

  analogyGroup.position.set(0.68, 0.9, 1.2);
  analogyGroup.scale.setScalar(0.82);
  analogyGroup.visible = false;
  root.add(analogyGroup);
  dynamic.analogyGroup = analogyGroup;
  dynamic.floatingCore = floatingCore;
  dynamic.safetyRing = safetyRing;

  // 4. Optional Custom AI-Generated GLB Hero Props per Story!
  for (const cp of customProps || []) {
    try {
      const m = await loadGLB(cp.glb);
      m.position.set(...(cp.pos || [0, 0, 0]));
      m.scale.setScalar(cp.scale || 1.0);
      if (cp.rot) m.rotation.set(...cp.rot);
      root.add(m);
    } catch (e) {
      console.warn('[worlds_v2] Failed loading custom GLB:', cp.glb, e);
    }
  }

  return { root, dynamic };
}

export function updateWorldV2(setName, dynamic, worldEvent, t, localT) {
  if (dynamic.clouds) {
    dynamic.clouds.position.x = Math.sin(t * 0.08) * 2.4;
  }

  if (dynamic.analogyGroup) {
    const show = worldEvent === 'analogy_show';
    dynamic.analogyGroup.visible = show;
    if (show) {
      dynamic.floatingCore.rotation.y = t * 1.6;
      dynamic.floatingCore.position.y = 1.05 + Math.sin(t * 3.5) * 0.12;
      dynamic.safetyRing.scale.setScalar(1.0 + Math.sin(t * 4.0) * 0.06);
    }
  }

  if (setName === 'city_street') {
    const ev = worldEvent || 'normal';
    const spikeOn = ev === 'spike_installed' || ev === 'tick_one' || ev === 'tick_ten' || ev === 'zero_crashes' || ev === 'safe_stop' || ev === 'terrified_drive';
    if (dynamic.cabinSpike) dynamic.cabinSpike.visible = spikeOn;

    // Macro hero insert of leather steering wheel + gleaming steel spike!
    if (dynamic.spikeHero) {
      const showSpike = ev === 'wheel_closeup';
      dynamic.spikeHero.visible = showSpike;
      if (showSpike) {
        // Dramatic slow menacing tilt & zoom presence
        dynamic.spikeHero.rotation.y = Math.sin(localT * 1.4) * 0.28;
        dynamic.spikeHero.rotation.x = -0.08 + Math.cos(localT * 1.1) * 0.06;
      }
    }

    // Dynamic Crash Counter Signboard ("0" -> "1" -> "10" -> "30")
    if (dynamic.signFace) {
      const val =
        ev === 'zero_crashes' || ev === 'safe_stop' || ev === 'terrified_drive' ? '30' :
        ev === 'tick_ten' ? '10' :
        ev === 'tick_one' ? '1' : '0';
      if (val !== dynamic.lastSignVal) {
        dynamic.lastSignVal = val;
        dynamic.signFace.material.map = texSignBoard(
          'DAYS WITHOUT CRASH',
          val,
          '#fff8e7',
          '#1e293b',
          val === '0' ? '#dc2626' : '#16a34a'
        );
        dynamic.signFace.material.needsUpdate = true;
      }
    }

    // Traffic Choreography per Event (makes every 2-second beat feel alive & literal!)
    if (dynamic.heroTaxi && dynamic.carWhite && dynamic.carRed) {
      if (dynamic.crashSmoke) dynamic.crashSmoke.visible = false;

      if (ev === 'crash_boom') {
        // Literal rear-end fender-bender crash with tilted hoods & rising smoke puffs!
        dynamic.heroTaxi.position.set(2.35, 0.01, -0.4);
        dynamic.heroTaxi.rotation.set(0.06, 0.14, 0);
        dynamic.carWhite.position.set(2.25, 0.01, -4.6);
        dynamic.carWhite.rotation.set(-0.08, -0.09, 0.04);
        if (dynamic.crashSmoke) {
          dynamic.crashSmoke.visible = true;
          dynamic.crashSmoke.position.set(2.3, 1.35 + (localT * 0.55) % 1.2, -2.5);
          dynamic.crashSmoke.rotation.y = t * 1.5;
          dynamic.crashSmoke.scale.setScalar(0.85 + Math.sin(t * 7) * 0.15);
        }
      } else if (ev === 'tailgate_screech') {
        // Aggressive fast tailgating right on taxi's bumper!
        const z = -1.5 + ((localT * 5.2) % 9.0);
        dynamic.heroTaxi.position.set(2.35, 0.01, z);
        dynamic.heroTaxi.rotation.set(0, 0, 0);
        dynamic.carWhite.position.set(2.35, 0.01, z - 4.75);
        dynamic.carWhite.rotation.set(0, 0, 0);
      } else if (ev === 'safe_stop' || ev === 'terrified_drive') {
        // Polite wide spacing crawling gently to a stop at the yellow light!
        const easeStop = Math.min(1, localT / 1.4);
        const z = -1.8 + (1 - Math.pow(1 - easeStop, 3)) * 1.4;
        dynamic.heroTaxi.position.set(2.35, 0.01, z);
        dynamic.heroTaxi.rotation.set(0, 0, 0);
        dynamic.carWhite.position.set(2.35, 0.01, z - 8.5);
        dynamic.carWhite.rotation.set(0, 0, 0);
      } else if (ev === 'bolting_night') {
        // Parked yellow taxi under evening streetlamp while Chief bolts the steel spike!
        dynamic.heroTaxi.position.set(2.1, 0.01, -0.2);
        dynamic.heroTaxi.rotation.set(0, -0.35, 0);
        dynamic.carWhite.position.set(2.35, 0.01, -12.0);
      } else {
        // Smooth flowing urban traffic
        dynamic.heroTaxi.position.set(2.35, 0.01, -3.5 + ((t * 2.8) % 14.0));
        dynamic.heroTaxi.rotation.set(0, 0, 0);
        dynamic.carWhite.position.set(2.35, 0.01, dynamic.heroTaxi.position.z - 6.8);
        dynamic.carWhite.rotation.set(0, 0, 0);
        dynamic.carRed.position.set(-2.35, 0.01, 8.0 - ((t * 3.4) % 24.0));
      }
    }
  } else if (setName === 'vault_prison' && dynamic.vaultDoor) {
    dynamic.vaultDoor.rotation.z = Math.sin(t * 0.6) * 0.15;
  }
}
