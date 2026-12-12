// Modular 3D Stylized Sets for RicksClips-style 2.5D Shorts
// Includes: city_street, highway, sea_storm, fortress, vault_prison + "You see..." 3D spotlight analogy stage
import * as THREE from '/node_modules/three/build/three.module.js';
import {
  texGrass,
  texAsphalt,
  texStoneWall,
  texWoodPlanks,
  texBuildingFacade,
  texBrassSeal,
  texSignBoard,
} from './textures.js';

const INK_COLOR = new THREE.Color('#2a1612');

export function addInkEdges(mesh, threshold = 26) {
  const edges = new THREE.EdgesGeometry(mesh.geometry, threshold);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color: INK_COLOR, transparent: true, opacity: 0.72 })
  );
  mesh.add(line);
  return mesh;
}

function makeMesh(geo, mat, cast = true, receive = true, ink = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = receive;
  if (ink) addInkEdges(m);
  return m;
}

function buildStylizedCar({ color = '#ffd100', plate = 'CAB 2217', isTaxi = false, hasSpike = false }) {
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.15 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#22262e', roughness: 0.6 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#6e94b8',
    roughness: 0.15,
    metalness: 0.3,
    transparent: true,
    opacity: 0.62,
  });

  // Lower chassis
  const hull = makeMesh(new THREE.BoxGeometry(2.2, 0.78, 4.4), bodyMat);
  hull.position.y = 0.68;
  car.add(hull);

  // Cabin roof & glass windows
  const cabin = makeMesh(new THREE.BoxGeometry(1.92, 0.72, 2.3), glassMat);
  cabin.position.set(0, 1.4, -0.15);
  car.add(cabin);

  const roof = makeMesh(new THREE.BoxGeometry(1.96, 0.12, 2.34), bodyMat);
  roof.position.set(0, 1.78, -0.15);
  car.add(roof);

  // Headlights & grill
  const grill = makeMesh(new THREE.BoxGeometry(1.6, 0.34, 0.08), darkMat);
  grill.position.set(0, 0.62, 2.21);
  car.add(grill);

  const lampMat = new THREE.MeshStandardMaterial({
    color: '#fff6cc',
    emissive: '#ffe082',
    emissiveIntensity: 0.9,
  });
  for (const sx of [-0.72, 0.72]) {
    const hl = makeMesh(new THREE.BoxGeometry(0.36, 0.18, 0.1), lampMat, false, false, false);
    hl.position.set(sx, 0.82, 2.21);
    car.add(hl);
  }

  // Crisp license plate (zero AI gibberish!)
  const plateTex = texSignBoard('NEW ALBION', plate, '#f8f9fa', '#1d3557', '#111111');
  const plateMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.34),
    new THREE.MeshBasicMaterial({ map: plateTex })
  );
  plateMesh.position.set(0, 0.44, 2.23);
  car.add(plateMesh);

  if (isTaxi) {
    const signTex = texSignBoard('TAXI', '2217', '#fff3b0', '#1e1816', '#d62828');
    const sign = makeMesh(
      new THREE.BoxGeometry(0.86, 0.32, 0.34),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: '#ffdd66', emissiveIntensity: 0.35 })
    );
    sign.position.set(0, 1.98, 0.15);
    car.add(sign);
  }

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [[-1.08, 1.35], [1.08, 1.35], [-1.08, -1.35], [1.08, -1.35]]) {
    const w = makeMesh(wheelGeo, darkMat);
    w.position.set(wx, 0.38, wz);
    car.add(w);
  }

  // Steering wheel + optional lethal steel spike inside cabin
  const wheelRing = makeMesh(
    new THREE.TorusGeometry(0.24, 0.04, 10, 20),
    darkMat,
    false,
    false,
    false
  );
  wheelRing.position.set(0.45, 1.18, 0.55);
  wheelRing.rotation.x = -0.35;
  car.add(wheelRing);

  const spike = makeMesh(
    new THREE.ConeGeometry(0.09, 0.68, 12),
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.85, roughness: 0.15 }),
    false,
    false
  );
  spike.rotation.x = -Math.PI / 2 - 0.35;
  spike.position.set(0.45, 1.24, 0.26);
  spike.visible = hasSpike;
  car.add(spike);
  car.userData.spike = spike;

  return car;
}

function addInstancedGrass(group, count = 900, areaX = 36, areaZ = 60, excludeRoadW = 0) {
  const bladeGeo = new THREE.ConeGeometry(0.08, 0.55, 4);
  bladeGeo.translate(0, 0.27, 0);
  const bladeMat = new THREE.MeshLambertMaterial({ color: '#5ca842' });
  const inst = new THREE.InstancedMesh(bladeGeo, bladeMat, count);
  inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let i = 0; i < count * 2 && idx < count; i++) {
    const s1 = Math.sin(i * 91.7) * 43758.5453;
    const s2 = Math.sin(i * 47.3 + 11.1) * 23421.631;
    const rx = ((s1 - Math.floor(s1)) - 0.5) * areaX;
    const rz = ((s2 - Math.floor(s2)) - 0.5) * areaZ;
    if (excludeRoadW > 0 && Math.abs(rx) < excludeRoadW) continue;
    dummy.position.set(rx, 0, rz);
    dummy.rotation.y = (idx * 1.7) % (Math.PI * 2);
    dummy.rotation.z = ((idx % 5) - 2) * 0.08;
    const sc = 0.75 + (idx % 7) * 0.12;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    inst.setMatrixAt(idx++, dummy.matrix);
  }
  inst.count = idx;
  group.add(inst);
  return inst;
}

export function buildWorld(setName, worldStamp = 'NEW ALBION • EST. 1924') {
  const root = new THREE.Group();
  const dynamic = {};

  if (setName === 'city_street') {
    // Sidewalks & asphalt road
    const ground = makeMesh(
      new THREE.PlaneGeometry(60, 120),
      new THREE.MeshLambertMaterial({ color: '#9aa0a8' }),
      false,
      true,
      false
    );
    ground.rotation.x = -Math.PI / 2;
    root.add(ground);

    const road = makeMesh(
      new THREE.PlaneGeometry(11, 120),
      new THREE.MeshLambertMaterial({ map: texAsphalt() }),
      false,
      true,
      false
    );
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0.02;
    root.add(road);

    // Colorful stylized 3D city blocks lining both sides
    const palette = ['#b85d43', '#4f6d8a', '#c98a4b', '#6d597a', '#588157', '#9e4747'];
    for (let i = -3; i <= 3; i++) {
      for (const side of [-1, 1]) {
        const h = 9 + ((Math.abs(i * 3 + side) % 3) * 3.5);
        const col = palette[Math.abs(i * 2 + (side > 0 ? 1 : 0)) % palette.length];
        const bld = makeMesh(
          new THREE.BoxGeometry(8.5, h, 8.2),
          new THREE.MeshLambertMaterial({ map: texBuildingFacade(col) })
        );
        bld.position.set(side * 10.5, h / 2, i * 10.2);
        root.add(bld);

        // Striped cafe awning
        const awning = makeMesh(
          new THREE.BoxGeometry(1.6, 0.45, 7.6),
          new THREE.MeshLambertMaterial({ color: side > 0 ? '#e63946' : '#2a9d8f' })
        );
        awning.position.set(side * 5.8, 2.9, i * 10.2);
        root.add(awning);
      }
    }

    // Town crash counter sign ("DAYS SINCE CRASH: 0" -> "30")
    const post = makeMesh(
      new THREE.CylinderGeometry(0.14, 0.14, 4.4, 10),
      new THREE.MeshStandardMaterial({ color: '#2b2d42' })
    );
    post.position.set(-5.7, 2.2, -1.5);
    root.add(post);

    const signMat = new THREE.MeshBasicMaterial({
      map: texSignBoard('DAYS WITHOUT CRASH', '0', '#fff8e7', '#1d3557', '#d62828'),
    });
    const signBoard = makeMesh(new THREE.BoxGeometry(3.4, 1.7, 0.18), signMat);
    signBoard.position.set(-5.7, 4.5, -1.5);
    signBoard.rotation.y = 0.28;
    root.add(signBoard);
    dynamic.signBoard = signBoard;
    dynamic.lastSignVal = '0';

    // Hero yellow taxi & trailing traffic cars
    const heroTaxi = buildStylizedCar({ color: '#ffd000', plate: 'CAB 2217', isTaxi: true, hasSpike: false });
    heroTaxi.position.set(2.1, 0.02, 2.0);
    heroTaxi.rotation.y = Math.PI;
    root.add(heroTaxi);
    dynamic.heroTaxi = heroTaxi;

    const car2 = buildStylizedCar({ color: '#e8eef5', plate: 'CRV 4821', isTaxi: false });
    car2.position.set(2.1, 0.02, 8.8);
    car2.rotation.y = Math.PI;
    root.add(car2);
    dynamic.car2 = car2;

    const car3 = buildStylizedCar({ color: '#e63946', plate: 'SPD 901', isTaxi: false });
    car3.position.set(-2.2, 0.02, -6.5);
    root.add(car3);
    dynamic.car3 = car3;

    // Giant close-up steering-wheel + steel spike hero prop (hidden until close-up beat)
    const closeupWheel = new THREE.Group();
    const rim = makeMesh(
      new THREE.TorusGeometry(1.05, 0.14, 14, 32),
      new THREE.MeshStandardMaterial({ color: '#22262e', roughness: 0.4 })
    );
    closeupWheel.add(rim);
    const hub = makeMesh(
      new THREE.CylinderGeometry(0.32, 0.36, 0.22, 18),
      new THREE.MeshStandardMaterial({ color: '#343a40' })
    );
    hub.rotation.x = Math.PI / 2;
    closeupWheel.add(hub);
    const bigSpike = makeMesh(
      new THREE.ConeGeometry(0.22, 1.85, 18),
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', metalness: 0.88, roughness: 0.12 })
    );
    bigSpike.rotation.x = Math.PI / 2;
    bigSpike.position.z = 1.02;
    closeupWheel.add(bigSpike);
    closeupWheel.position.set(0, 2.3, 0.5);
    closeupWheel.visible = false;
    root.add(closeupWheel);
    dynamic.closeupWheel = closeupWheel;
  } else if (setName === 'sea_storm') {
    // Animated 3D vertex-displaced ocean plane
    const seaGeo = new THREE.PlaneGeometry(110, 110, 64, 64);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = new THREE.MeshStandardMaterial({
      color: '#16425b',
      roughness: 0.28,
      metalness: 0.2,
      flatShading: true,
    });
    const sea = new THREE.Mesh(seaGeo, seaMat);
    sea.position.y = -1.55;
    sea.receiveShadow = true;
    root.add(sea);
    dynamic.sea = sea;
    dynamic.seaBasePos = Float32Array.from(seaGeo.attributes.position.array);

    // Golden-iridescent "Storm Oil" smooth patch around hero ship
    const oilGeo = new THREE.CircleGeometry(9.5, 40);
    oilGeo.rotateX(-Math.PI / 2);
    const oilMat = new THREE.MeshStandardMaterial({
      color: '#eab308',
      emissive: '#ca8a04',
      emissiveIntensity: 0.22,
      roughness: 0.06,
      metalness: 0.55,
      transparent: true,
      opacity: 0.0,
    });
    const oilPatch = new THREE.Mesh(oilGeo, oilMat);
    oilPatch.position.set(0, -1.35, 1.5);
    root.add(oilPatch);
    dynamic.oilPatch = oilPatch;

    const buildShip = (hullHex, sailHex, isPirate = false) => {
      const ship = new THREE.Group();
      const woodMat = new THREE.MeshLambertMaterial({ map: texWoodPlanks(hullHex) });
      const hull = makeMesh(new THREE.BoxGeometry(3.6, 1.7, 7.6), woodMat);
      hull.position.y = 0.7;
      ship.add(hull);

      // Bow prow
      const prow = makeMesh(new THREE.ConeGeometry(1.9, 2.6, 4), woodMat);
      prow.rotation.x = Math.PI / 2;
      prow.rotation.z = Math.PI / 4;
      prow.position.set(0, 0.9, 4.9);
      ship.add(prow);

      // Deck railing
      const rail = makeMesh(new THREE.BoxGeometry(3.8, 0.45, 7.8), woodMat);
      rail.position.y = 1.65;
      ship.add(rail);

      // Mast + billowing sail (positioned aft & high so foredeck cast and ocean horizon stay 100% unobstructed!)
      const mast = makeMesh(
        new THREE.CylinderGeometry(0.14, 0.18, 8.2, 10),
        new THREE.MeshLambertMaterial({ color: '#4a2c11' })
      );
      mast.position.set(0, 5.6, -1.2);
      ship.add(mast);

      const sail = makeMesh(
        new THREE.BoxGeometry(4.2, 2.8, 0.18),
        new THREE.MeshLambertMaterial({ color: sailHex })
      );
      sail.position.set(0, 6.6, -1.0);
      ship.add(sail);

      // Barrels on deck sides
      const barrelMat = new THREE.MeshLambertMaterial({ color: '#b07239' });
      for (const [bx, bz] of [[-1.35, -0.4], [1.35, -0.4], [1.35, -1.6]]) {
        const brl = makeMesh(new THREE.CylinderGeometry(0.3, 0.3, 0.72, 10), barrelMat);
        brl.position.set(bx, 1.95, bz);
        ship.add(brl);
      }

      if (isPirate) {
        const flagTex = texSignBoard('PIRATE', '☠', '#111111', '#ffffff', '#ef4444');
        const flag = new THREE.Mesh(
          new THREE.PlaneGeometry(1.5, 0.9),
          new THREE.MeshBasicMaterial({ map: flagTex, side: THREE.DoubleSide })
        );
        flag.position.set(0.75, 9.2, -1.2);
        ship.add(flag);
      }
      return ship;
    };

    const heroShip = buildShip('#8d5b34', '#f4efe6', false);
    heroShip.position.set(0, -1.55, 1.5);
    root.add(heroShip);
    dynamic.heroShip = heroShip;

    const pirateShip = buildShip('#3b2618', '#222428', true);
    pirateShip.position.set(-2.6, -1.55, -11.5);
    root.add(pirateShip);
    dynamic.pirateShip = pirateShip;
  } else if (setName === 'highway') {
    const grassPlane = makeMesh(
      new THREE.PlaneGeometry(120, 160),
      new THREE.MeshLambertMaterial({ map: texGrass() }),
      false,
      true,
      false
    );
    grassPlane.rotation.x = -Math.PI / 2;
    root.add(grassPlane);

    const road = makeMesh(
      new THREE.PlaneGeometry(8.5, 160),
      new THREE.MeshLambertMaterial({ map: texAsphalt() }),
      false,
      true,
      false
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(4.5, 0.02, 0);
    root.add(road);

    addInstancedGrass(root, 950, 44, 70, 0);

    // Receding wooden fence posts
    const postMat = new THREE.MeshLambertMaterial({ color: '#5c4028' });
    for (let z = -45; z <= 35; z += 4.2) {
      const p = makeMesh(new THREE.BoxGeometry(0.18, 1.35, 0.18), postMat);
      p.position.set(-2.8, 0.67, z);
      root.add(p);
    }

    // The Lone Tree + Chopped Stump + Flashing Arrow Sign
    const treeGroup = new THREE.Group();
    treeGroup.position.set(-0.6, 0, -2.5);
    const stump = makeMesh(
      new THREE.CylinderGeometry(0.45, 0.58, 0.85, 10),
      new THREE.MeshLambertMaterial({ color: '#6f4518' })
    );
    stump.position.y = 0.42;
    treeGroup.add(stump);

    const trunk = makeMesh(
      new THREE.CylinderGeometry(0.36, 0.46, 3.2, 10),
      new THREE.MeshLambertMaterial({ color: '#6f4518' })
    );
    trunk.position.y = 2.0;
    const crown = makeMesh(
      new THREE.DodecahedronGeometry(2.1, 1),
      new THREE.MeshLambertMaterial({ color: '#3a7d32' })
    );
    crown.position.y = 4.3;
    const fullTree = new THREE.Group();
    fullTree.add(trunk, crown);
    treeGroup.add(fullTree);

    const arrowSign = makeMesh(
      new THREE.BoxGeometry(2.2, 1.1, 0.16),
      new THREE.MeshBasicMaterial({
        map: texSignBoard('DANGER!', '← TREE', '#ffbe0b', '#111111', '#d62828'),
      })
    );
    arrowSign.position.set(1.3, 2.6, 0.4);
    arrowSign.visible = false;
    treeGroup.add(arrowSign);

    root.add(treeGroup);
    dynamic.fullTree = fullTree;
    dynamic.arrowSign = arrowSign;

    const cruiser = buildStylizedCar({ color: '#f8fafc', plate: 'SHRF 01', isTaxi: false });
    cruiser.position.set(4.2, 0.02, -22);
    root.add(cruiser);
    dynamic.cruiser = cruiser;
  } else if (setName === 'fortress') {
    const ground = makeMesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.MeshLambertMaterial({ map: texGrass() }),
      false,
      true,
      false
    );
    ground.rotation.x = -Math.PI / 2;
    root.add(ground);
    addInstancedGrass(root, 850, 36, 36, 0);

    const stoneMat = new THREE.MeshLambertMaterial({ map: texStoneWall() });
    const wall = makeMesh(new THREE.BoxGeometry(34, 8.5, 2.6), stoneMat);
    wall.position.set(0, 4.25, -7.5);
    root.add(wall);

    // Tiger banner
    const bannerTex = texSignBoard('FORT', '⚔ 82 ⚔', '#1d3557', '#ffd166', '#ffffff');
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 4.2),
      new THREE.MeshLambertMaterial({ map: bannerTex, side: THREE.DoubleSide })
    );
    banner.position.set(-2.5, 5.8, -6.1);
    root.add(banner);

    // Hwacha 82-rocket wooden cart!
    const cart = new THREE.Group();
    const woodMat = new THREE.MeshLambertMaterial({ map: texWoodPlanks('#a46a38') });
    const base = makeMesh(new THREE.BoxGeometry(2.2, 0.35, 1.8), woodMat);
    base.position.y = 0.85;
    cart.add(base);

    const launchBox = makeMesh(new THREE.BoxGeometry(2.1, 1.35, 0.55), woodMat);
    launchBox.position.set(0, 1.7, 0.25);
    cart.add(launchBox);

    // Wheels
    const wGeo = new THREE.CylinderGeometry(0.65, 0.65, 0.2, 16);
    wGeo.rotateZ(Math.PI / 2);
    for (const wx of [-1.2, 1.2]) {
      const wh = makeMesh(wGeo, woodMat);
      wh.position.set(wx, 0.65, 0);
      cart.add(wh);
    }

    // Rocket arrows volley
    const rockets = new THREE.Group();
    const rGeo = new THREE.ConeGeometry(0.07, 0.9, 6);
    rGeo.rotateX(Math.PI / 2);
    const rMat = new THREE.MeshBasicMaterial({ color: '#ff7b00' });
    for (let r = 0; r < 36; r++) {
      const rk = new THREE.Mesh(rGeo, rMat);
      rk.position.set(((r % 9) - 4) * 0.21, 1.25 + Math.floor(r / 9) * 0.26, 0.65);
      rockets.add(rk);
    }
    rockets.visible = false;
    cart.add(rockets);
    cart.position.set(0.4, 0, -0.5);
    root.add(cart);
    dynamic.rockets = rockets;
  } else {
    // vault_prison / office indoor dramatic set with worldStamp brass seal on floor!
    const floor = makeMesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshStandardMaterial({ color: '#d8cfc2', roughness: 0.65 }),
      false,
      true,
      false
    );
    floor.rotation.x = -Math.PI / 2;
    root.add(floor);

    const backWall = makeMesh(
      new THREE.BoxGeometry(32, 14, 1.0),
      new THREE.MeshLambertMaterial({ color: '#1d2d50' })
    );
    backWall.position.set(0, 7, -6.5);
    root.add(backWall);

    // Engraved channel brass seal medallion on floor
    const seal = new THREE.Mesh(
      new THREE.CircleGeometry(3.1, 48),
      new THREE.MeshStandardMaterial({ map: texBrassSeal(worldStamp), roughness: 0.35, metalness: 0.55 })
    );
    seal.rotation.x = -Math.PI / 2;
    seal.position.set(0, 0.03, 0.2);
    seal.receiveShadow = true;
    root.add(seal);

    // Giant round brass bank vault door
    const vaultDoor = new THREE.Group();
    const ring = makeMesh(
      new THREE.CylinderGeometry(2.8, 2.8, 0.55, 32),
      new THREE.MeshStandardMaterial({ color: '#c59b38', metalness: 0.65, roughness: 0.3 })
    );
    ring.rotation.x = Math.PI / 2;
    vaultDoor.add(ring);
    const spokeWheel = makeMesh(
      new THREE.TorusGeometry(0.95, 0.08, 10, 24),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.8, roughness: 0.2 })
    );
    spokeWheel.position.z = 0.36;
    vaultDoor.add(spokeWheel);
    vaultDoor.position.set(0, 3.3, -5.8);
    root.add(vaultDoor);
    dynamic.spokeWheel = spokeWheel;
  }

  // Dedicated "You see..." 3D Visual Analogy Stage Props (compact side-by-side 9:16 portrait fit!)
  const analogyGroup = new THREE.Group();
  analogyGroup.position.set(0.75, 1.35, 1.0);
  analogyGroup.scale.set(0.55, 0.55, 0.55);
  analogyGroup.visible = false;

  // Analogy prop: glowing bowl / mechanism pedestal with rippling rings
  const bowl = makeMesh(
    new THREE.CylinderGeometry(1.7, 1.05, 0.95, 24),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25 })
  );
  analogyGroup.add(bowl);
  const liquid = new THREE.Mesh(
    new THREE.CircleGeometry(1.62, 32),
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.45,
      roughness: 0.1,
    })
  );
  liquid.rotation.x = -Math.PI / 2;
  liquid.position.y = 0.49;
  analogyGroup.add(liquid);

  const goldenDrop = new THREE.Mesh(
    new THREE.CircleGeometry(0.88, 32),
    new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#eab308',
      emissiveIntensity: 0.55,
      roughness: 0.05,
    })
  );
  goldenDrop.rotation.x = -Math.PI / 2;
  goldenDrop.position.y = 0.51;
  analogyGroup.add(goldenDrop);
  dynamic.analogyGroup = analogyGroup;
  dynamic.goldenDrop = goldenDrop;
  root.add(analogyGroup);

  return { root, dynamic };
}

export function updateWorld(setName, dynamic, worldEvent, t) {
  // Animate analogy spotlight prop when active
  if (dynamic.analogyGroup) {
    const showAnalogy = worldEvent === 'analogy_show';
    dynamic.analogyGroup.visible = showAnalogy;
    if (showAnalogy) {
      dynamic.analogyGroup.rotation.y = t * 0.8;
      const s = 0.65 + Math.sin(t * 3.5) * 0.18;
      dynamic.goldenDrop.scale.set(s, s, 1);
    }
  }

  if (setName === 'sea_storm' && dynamic.sea) {
    const pos = dynamic.sea.geometry.attributes.position;
    const base = dynamic.seaBasePos;
    const oilActive = worldEvent === 'oil_calm' || worldEvent === 'pirate_swallowed';
    dynamic.oilPatch.material.opacity = oilActive ? 0.62 : 0.0;
    if (oilActive) {
      const pulse = 1.0 + Math.sin(t * 2.2) * 0.05;
      dynamic.oilPatch.scale.set(pulse, 1, pulse);
    }

    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3];
      const z = base[i * 3 + 2];
      const distHero = Math.hypot(x, z - 1.5);
      const damp = oilActive && distHero < 9.5 ? 0.12 : 1.0;
      const stormAmp = worldEvent === 'pirate_swallowed' ? 2.25 : 1.35;
      const y =
        (Math.sin(x * 0.28 + t * 2.8) * 0.75 + Math.cos(z * 0.22 + t * 2.3) * 0.85) *
        stormAmp *
        damp;
      pos.array[i * 3 + 1] = y;
    }
    pos.needsUpdate = true;
    dynamic.sea.geometry.computeVertexNormals();

    if (dynamic.heroShip) {
      const calm = oilActive ? 0.18 : 1.0;
      dynamic.heroShip.position.y = -1.55 + Math.sin(t * 2.5) * 0.35 * calm;
      dynamic.heroShip.rotation.z = Math.sin(t * 2.1) * 0.1 * calm;
      dynamic.heroShip.rotation.x = Math.cos(t * 1.9) * 0.08 * calm;
    }
    if (dynamic.pirateShip) {
      const swallow = worldEvent === 'pirate_swallowed';
      dynamic.pirateShip.position.z = swallow ? -9.5 : -11.5 + Math.sin(t * 0.8) * 1.5;
      dynamic.pirateShip.position.y = swallow ? -2.8 + Math.sin(t * 4) * 0.7 : -1.55 + Math.cos(t * 2.9) * 0.85;
      dynamic.pirateShip.rotation.z = swallow ? 0.52 : Math.sin(t * 3.2) * 0.26;
    }
  } else if (setName === 'city_street') {
    const spikeOn = worldEvent === 'spike_installed' || worldEvent === 'zero_crashes';
    const showWheel = worldEvent === 'wheel_closeup';
    if (dynamic.closeupWheel) {
      dynamic.closeupWheel.visible = showWheel;
      dynamic.closeupWheel.rotation.y = Math.sin(t * 1.8) * 0.35;
    }
    if (dynamic.heroTaxi) {
      dynamic.heroTaxi.userData.spike.visible = spikeOn;
      const speed = spikeOn ? 1.8 : 6.5;
      dynamic.heroTaxi.position.z = 4.5 - ((t * speed) % 14);
    }
    if (dynamic.car2) {
      const gap = spikeOn ? 7.8 : 4.6;
      dynamic.car2.position.z = dynamic.heroTaxi.position.z + gap;
    }
    if (dynamic.signBoard) {
      const val = worldEvent === 'zero_crashes' ? '30' : spikeOn ? '12' : '0';
      if (val !== dynamic.lastSignVal) {
        dynamic.lastSignVal = val;
        dynamic.signBoard.material.map = texSignBoard(
          'DAYS WITHOUT CRASH',
          val,
          '#fff8e7',
          '#1d3557',
          val === '0' ? '#d62828' : '#16a34a'
        );
        dynamic.signBoard.material.needsUpdate = true;
      }
    }
  } else if (setName === 'highway') {
    if (dynamic.fullTree) dynamic.fullTree.visible = worldEvent !== 'tree_chopped';
    if (dynamic.arrowSign) {
      dynamic.arrowSign.visible = worldEvent === 'arrow_added';
      dynamic.arrowSign.scale.setScalar(1 + Math.sin(t * 14) * 0.08);
    }
    if (dynamic.cruiser) {
      if (worldEvent === 'car_crash') {
        dynamic.cruiser.position.set(0.5, 0.02, -1.8);
        dynamic.cruiser.rotation.y = -0.65;
      } else {
        dynamic.cruiser.position.set(4.2, 0.02, 18 - ((t * 9) % 42));
        dynamic.cruiser.rotation.y = 0;
      }
    }
  } else if (setName === 'fortress') {
    if (dynamic.rockets) {
      const fire = worldEvent === 'fire_rockets';
      dynamic.rockets.visible = fire;
      if (fire) {
        dynamic.rockets.position.z = ((t * 16) % 18);
        dynamic.rockets.position.y = Math.sin(((t * 16) % 18) * 0.14) * 2.2;
      } else {
        dynamic.rockets.position.set(0, 0, 0);
      }
    }
  } else if (dynamic.spokeWheel) {
    dynamic.spokeWheel.rotation.z = t * 0.9;
  }
}
