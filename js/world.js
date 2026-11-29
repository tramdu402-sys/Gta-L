import * as THREE from 'three';

const ROAD_STEP = 64;
const ROAD_W = 14;
const SIDEWALK_W = 3.5;
const CORRIDOR_W = ROAD_W + SIDEWALK_W * 2;
const WATER_Y = -1.2;
const FREEWAY_Z = 128;
const FREEWAY_Y = 8.5;
const FREEWAY_W = 13;

function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x, z) {
  return noise2(x, z) * 0.6 + noise2(x * 2.1, z * 2.1) * 0.28 + noise2(x * 4.3, z * 4.3) * 0.12;
}

export function getIslandRadius(angle) {
  let r = 395;
  r += Math.sin(angle * 2.0 + 0.5) * 34;
  r += Math.cos(angle * 3.0 - 0.8) * 26;
  r += Math.sin(angle * 5.0 + 1.4) * 14;
  // South-west bay cutout
  const bayDiff = Math.atan2(Math.sin(angle - 1.95), Math.cos(angle - 1.95));
  r -= Math.exp(-(bayDiff * bayDiff) / 0.22) * 115;
  return r;
}

export function isInsideIsland(x, z, margin = 0) {
  const r = Math.hypot(x, z);
  const ang = Math.atan2(z, x);
  return r < getIslandRadius(ang) - margin;
}

export function getDistrictId(x, z) {
  if (!isInsideIsland(x, z, 8)) return 'ocean';
  if (z < -165) return 'hills';
  if (z > 195 && x < 115) return 'beach';
  if (x > 155 && z > 85) return 'port';
  if (x > 155 && z >= -155) return 'industrial';
  if (x >= -192 && x <= -128 && z >= -64 && z <= 64) return 'park';
  if (x >= -128 && x <= 128 && z >= -128 && z <= 64) return 'downtown';
  return 'residential';
}

export function getDistrictName(game, x, z) {
  const names = {
    downtown: 'Даунтаун',
    residential: 'Жилой квартал',
    beach: 'Пляж Сан-Пальмас',
    port: 'Порт',
    industrial: 'Промзона',
    hills: 'Холмы Лос-Пальмас',
    park: 'Центральный парк',
    ocean: 'Океан'
  };
  return names[getDistrictId(x, z)] || 'Лос-Пальмас';
}

export function getTerrainHeight(x, z) {
  const r = Math.hypot(x, z);
  const ang = Math.atan2(z, x);
  const coast = getIslandRadius(ang);
  const edge = coast - r;

  if (edge < -35) return -6.0;
  if (edge < 45) {
    const t = Math.max(0, Math.min(1, (edge + 35) / 80));
    const smooth = t * t * (3 - 2 * t);
    const baseCoast = -6.0 + smooth * 6.0;
    // Gentle beach slope in south
    if (z > 180 && x < 120) return baseCoast - Math.max(0, (z - 210) * 0.015);
    return baseCoast;
  }

  // Flat urban plateau in central island
  let h = 0;
  // Northern hills & mountains
  if (z < -165) {
    const t = Math.min(1, (-165 - z) / 145);
    const n = fbm(x * 0.008 + 4, z * 0.008 + 2);
    h += t * t * (16 + n * 38);
  }
  // Outer rim foothills on NW/NE
  if (edge < 90 && z < 80) {
    const rim = Math.max(0, 1 - Math.abs(edge - 58) / 36);
    h += rim * fbm(x * 0.015, z * 0.015) * 12;
  }
  return h;
}

export function getGroundHeight(game, x, z, includeElev = true) {
  let h = getTerrainHeight(x, z);

  // Wooden beach pier
  if (x >= -12 && x <= 12 && z >= 205 && z <= 355) {
    h = Math.max(h, 1.4);
  }

  if (includeElev && game?.world?.ramps) {
    for (let i = 0; i < game.world.ramps.length; i++) {
      const rp = game.world.ramps[i];
      if (x >= rp.minX && x <= rp.maxX && z >= rp.minZ && z <= rp.maxZ) {
        const t = rp.axis === 'x'
          ? (x - rp.minX) / (rp.maxX - rp.minX)
          : (z - rp.minZ) / (rp.maxZ - rp.minZ);
        const rh = rp.y0 + (rp.y1 - rp.y0) * Math.max(0, Math.min(1, t));
        if (rh > h) h = rh;
      }
    }
  }
  return h;
}

function makeRoadTexture(aniso) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#25282e';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle asphalt grain
  for (let i = 0; i < 1600; i++) {
    const v = 30 + ((i * 37) % 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect((i * 73) % 256, (i * 151) % 256, 2, 2);
  }
  // Yellow double center line
  ctx.fillStyle = '#e8b931';
  ctx.fillRect(122, 0, 4, 256);
  ctx.fillRect(130, 0, 4, 256);
  // White lane dashes & outer edge lines
  ctx.fillStyle = '#e5e9f0';
  ctx.fillRect(10, 0, 4, 256);
  ctx.fillRect(242, 0, 4, 256);
  for (let y = 10; y < 256; y += 64) {
    ctx.fillRect(64, y, 3, 30);
    ctx.fillRect(189, y, 3, 30);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function makeCrosswalkTexture(aniso) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#272a30';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#eef2f7';
  for (let x = 10; x < 120; x += 20) {
    ctx.fillRect(x, 12, 10, 104);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createSkyDome(scene) {
  const geo = new THREE.SphereGeometry(640, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x2867b2) },
      horizonColor: { value: new THREE.Color(0x9ecdf2) },
      bottomColor: { value: new THREE.Color(0x1b3552) },
      sunDir: { value: new THREE.Vector3(0.4, 0.7, -0.5).normalize() },
      sunColor: { value: new THREE.Color(0xfff1cc) }
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 col = h >= 0.0
          ? mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.55))
          : mix(horizonColor, bottomColor, clamp(-h * 3.0, 0.0, 1.0));
        float sunAmt = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
        col += sunColor * pow(sunAmt, 24.0) * 0.45;
        col += sunColor * smoothstep(0.996, 0.9992, sunAmt) * 1.4;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { mesh, mat };
}

function buildTerrain(game) {
  const segs = 128;
  const size = game.world.size;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    const distId = getDistrictId(x, z);
    const n = hash2(Math.floor(x * 0.2), Math.floor(z * 0.2)) * 0.05;
    if (y < -0.4) {
      c.setRGB(0.68 + n, 0.62 + n, 0.45 + n); // Seabed sand
    } else if (distId === 'beach') {
      c.setRGB(0.86 + n, 0.78 + n, 0.56 + n); // Beach sand
    } else if (distId === 'park') {
      c.setRGB(0.22 + n, 0.52 + n, 0.22 + n); // Park grass
    } else if (distId === 'hills') {
      const rocky = Math.min(1, Math.max(0, (y - 18) / 22));
      c.setRGB(0.32 + rocky * 0.22 + n, 0.48 - rocky * 0.06 + n, 0.24 + rocky * 0.16 + n);
    } else if (distId === 'port' || distId === 'industrial') {
      c.setRGB(0.36 + n, 0.37 + n, 0.39 + n); // Concrete pad
    } else {
      c.setRGB(0.38 + n, 0.41 + n, 0.36 + n); // Urban turf/concrete
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02
  });
  const terrain = new THREE.Mesh(geo, mat);
  terrain.receiveShadow = true;
  game.scene.add(terrain);

  // Ocean surface
  const waterGeo = new THREE.PlaneGeometry(2400, 2400, 1, 1);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0e5d8c,
    roughness: 0.16,
    metalness: 0.35,
    transparent: true,
    opacity: 0.88
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.y = WATER_Y;
  game.scene.add(water);
  game.world.water = water;
}

function buildRoadsAndFreeway(game) {
  const aniso = game.maxAnisotropy || 4;
  const roadTex = makeRoadTexture(aniso);
  const crossTex = makeCrosswalkTexture(aniso);

  const xs = [-256, -192, -128, -64, 0, 64, 128, 192, 256];
  const zs = [-128, -64, 0, 64, 128, 192];

  const roadMatNS = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.85, metalness: 0.08 });
  const roadTexEW = roadTex.clone();
  roadTexEW.needsUpdate = true;
  roadTexEW.rotation = Math.PI / 2;
  roadTexEW.center.set(0.5, 0.5);
  const roadMatEW = new THREE.MeshStandardMaterial({ map: roadTexEW, roughness: 0.85, metalness: 0.08 });
  const interMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.85, metalness: 0.08 });
  const walkMat = new THREE.MeshStandardMaterial({ color: 0x8e939b, roughness: 0.92, metalness: 0.02 });
  const crossMat = new THREE.MeshStandardMaterial({ map: crossTex, roughness: 0.82, metalness: 0.05 });

  game.world.roadMaterials.push(roadMatNS, roadMatEW, interMat);

  // Sidewalk slab beneath urban blocks
  const urbanSlab = new THREE.Mesh(new THREE.BoxGeometry(538, 0.24, 344), walkMat);
  urbanSlab.position.set(0, -0.02, 32);
  urbanSlab.receiveShadow = true;
  game.scene.add(urbanSlab);

  // North-South avenues
  const nsGeo = new THREE.PlaneGeometry(ROAD_W, 336);
  nsGeo.rotateX(-Math.PI / 2);
  const uvNS = nsGeo.attributes.uv;
  for (let i = 0; i < uvNS.count; i++) uvNS.setY(i, uvNS.getY(i) * 16);

  for (const x of xs) {
    const m = new THREE.Mesh(nsGeo, roadMatNS);
    m.position.set(x, 0.13, 32);
    m.receiveShadow = true;
    game.scene.add(m);
  }

  // East-West streets
  const ewGeo = new THREE.PlaneGeometry(528, ROAD_W);
  ewGeo.rotateX(-Math.PI / 2);
  const uvEW = ewGeo.attributes.uv;
  for (let i = 0; i < uvEW.count; i++) uvEW.setX(i, uvEW.getX(i) * 24);

  for (const z of zs) {
    const m = new THREE.Mesh(ewGeo, roadMatEW);
    m.position.set(0, 0.14, z);
    m.receiveShadow = true;
    game.scene.add(m);
  }

  // Intersections + crosswalks + traffic lights
  const interGeo = new THREE.PlaneGeometry(ROAD_W + 0.6, ROAD_W + 0.6);
  interGeo.rotateX(-Math.PI / 2);
  const cwGeo = new THREE.PlaneGeometry(ROAD_W - 1, 3.2);
  cwGeo.rotateX(-Math.PI / 2);

  const interInst = new THREE.InstancedMesh(interGeo, interMat, xs.length * zs.length);
  interInst.receiveShadow = true;
  const cwInst = new THREE.InstancedMesh(cwGeo, crossMat, xs.length * zs.length * 4);
  cwInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  let ii = 0, ci = 0;
  const lightPositions = [];

  for (const x of xs) {
    for (const z of zs) {
      dummy.position.set(x, 0.155, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      interInst.setMatrixAt(ii++, dummy.matrix);

      // 4 crosswalks per intersection
      const offsets = [
        [0, -ROAD_W * 0.5 - 1.8, 0],
        [0, ROAD_W * 0.5 + 1.8, 0],
        [-ROAD_W * 0.5 - 1.8, 0, Math.PI / 2],
        [ROAD_W * 0.5 + 1.8, 0, Math.PI / 2]
      ];
      for (const [ox, oz, ry] of offsets) {
        dummy.position.set(x + ox, 0.16, z + oz);
        dummy.rotation.set(0, ry, 0);
        dummy.updateMatrix();
        cwInst.setMatrixAt(ci++, dummy.matrix);
      }
      if (Math.abs(x) <= 192 && Math.abs(z) <= 128) {
        lightPositions.push({ x: x + ROAD_W * 0.5 + 1.6, z: z + ROAD_W * 0.5 + 1.6, axis: 'ns' });
        lightPositions.push({ x: x - ROAD_W * 0.5 - 1.6, z: z - ROAD_W * 0.5 - 1.6, axis: 'ew' });
      }
    }
  }
  game.scene.add(interInst, cwInst);

  // Traffic light signal heads (NS and EW glow materials)
  const nsBulbMat = new THREE.MeshStandardMaterial({ color: 0x22ff55, emissive: 0x22ff55, emissiveIntensity: 1.4 });
  const ewBulbMat = new THREE.MeshStandardMaterial({ color: 0xff2233, emissive: 0xff2233, emissiveIntensity: 1.4 });
  game.world.trafficMats = { ns: nsBulbMat, ew: ewBulbMat };

  const poleGeo = new THREE.CylinderGeometry(0.14, 0.18, 5.4, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a4048, metalness: 0.6, roughness: 0.4 });
  const tlPoles = new THREE.InstancedMesh(poleGeo, poleMat, lightPositions.length);
  const bulbGeo = new THREE.BoxGeometry(0.42, 1.1, 0.42);
  const nsBulbs = new THREE.InstancedMesh(bulbGeo, nsBulbMat, lightPositions.length / 2);
  const ewBulbs = new THREE.InstancedMesh(bulbGeo, ewBulbMat, lightPositions.length / 2);

  let ni = 0, ei = 0;
  lightPositions.forEach((lp, idx) => {
    dummy.position.set(lp.x, 2.7, lp.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    tlPoles.setMatrixAt(idx, dummy.matrix);
    dummy.position.set(lp.x, 4.9, lp.z);
    dummy.updateMatrix();
    if (lp.axis === 'ns') nsBulbs.setMatrixAt(ni++, dummy.matrix);
    else ewBulbs.setMatrixAt(ei++, dummy.matrix);

    game.world.props.push({
      type: 'traffic_light', x: lp.x, y: 0.1, z: lp.z, radius: 0.45, height: 5.4,
      broken: false, instMesh: tlPoles, instId: idx, color: 0x3a4048
    });
  });
  game.scene.add(tlPoles, nsBulbs, ewBulbs);

  // Elevated Freeway + Ramps + Bridge Pillars
  const fwMat = new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.82, metalness: 0.1 });
  const concMat = new THREE.MeshStandardMaterial({ color: 0x8f949c, roughness: 0.9 });
  game.world.roadMaterials.push(fwMat);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(420, 0.9, FREEWAY_W), fwMat);
  deck.position.set(0, FREEWAY_Y - 0.45, FREEWAY_Z);
  deck.receiveShadow = true;
  deck.castShadow = true;
  game.scene.add(deck);

  // Freeway barriers
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(420, 0.95, 0.6), concMat);
    rail.position.set(0, FREEWAY_Y + 0.45, FREEWAY_Z + s * (FREEWAY_W * 0.5 - 0.3));
    game.scene.add(rail);
  }
  // Freeway support pillars
  const pilGeo = new THREE.CylinderGeometry(1.1, 1.3, FREEWAY_Y, 8);
  const pilCount = 13;
  const pilInst = new THREE.InstancedMesh(pilGeo, concMat, pilCount);
  for (let i = 0; i < pilCount; i++) {
    const px = -192 + i * 32;
    dummy.position.set(px, FREEWAY_Y * 0.5, FREEWAY_Z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pilInst.setMatrixAt(i, dummy.matrix);
    game.world.colliders.push({ x: px, z: FREEWAY_Z, hx: 1.3, hz: 1.3, maxY: FREEWAY_Y });
  }
  game.scene.add(pilInst);

  // Two smooth ramps onto the freeway (West & East)
  const rampLen = 78;
  const slopeAng = Math.atan2(FREEWAY_Y, rampLen);
  const rampDiag = Math.hypot(rampLen, FREEWAY_Y);
  const rampGeo = new THREE.BoxGeometry(rampDiag, 0.8, FREEWAY_W);

  const westRamp = new THREE.Mesh(rampGeo, fwMat);
  westRamp.position.set(-210 - rampLen * 0.5, FREEWAY_Y * 0.5 - 0.3, FREEWAY_Z);
  westRamp.rotation.z = slopeAng;
  westRamp.receiveShadow = true;
  game.scene.add(westRamp);

  const eastRamp = new THREE.Mesh(rampGeo, fwMat);
  eastRamp.position.set(210 + rampLen * 0.5, FREEWAY_Y * 0.5 - 0.3, FREEWAY_Z);
  eastRamp.rotation.z = -slopeAng;
  eastRamp.receiveShadow = true;
  game.scene.add(eastRamp);

  game.world.ramps.push(
    { minX: -210, maxX: 210, minZ: FREEWAY_Z - FREEWAY_W * 0.5, maxZ: FREEWAY_Z + FREEWAY_W * 0.5, y0: FREEWAY_Y, y1: FREEWAY_Y, axis: 'x' },
    { minX: -210 - rampLen, maxX: -210, minZ: FREEWAY_Z - FREEWAY_W * 0.5, maxZ: FREEWAY_Z + FREEWAY_W * 0.5, y0: 0.15, y1: FREEWAY_Y, axis: 'x' },
    { minX: 210, maxX: 210 + rampLen, minZ: FREEWAY_Z - FREEWAY_W * 0.5, maxZ: FREEWAY_Z + FREEWAY_W * 0.5, y0: FREEWAY_Y, y1: 0.15, axis: 'x' }
  );

  // Beach promenade & wooden pier
  const prom = new THREE.Mesh(new THREE.BoxGeometry(360, 0.35, 9), walkMat);
  prom.position.set(-60, 0.15, 224);
  prom.receiveShadow = true;
  game.scene.add(prom);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a613c, roughness: 0.9 });
  const pier = new THREE.Mesh(new THREE.BoxGeometry(22, 0.6, 150), woodMat);
  pier.position.set(0, 1.15, 280);
  pier.receiveShadow = true;
  pier.castShadow = true;
  game.scene.add(pier);

  // Park pond
  const pond = new THREE.Mesh(
    new THREE.CircleGeometry(21, 20),
    new THREE.MeshStandardMaterial({ color: 0x1a7aa8, roughness: 0.15, metalness: 0.3 })
  );
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(-160, 0.12, 0);
  game.scene.add(pond);

  // Hillside Hollywood-style sign: "LOS PALMAS"
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 1024; signCanvas.height = 192;
  const sctx = signCanvas.getContext('2d');
  sctx.clearRect(0, 0, 1024, 192);
  sctx.font = '900 132px Impact, Arial Black, sans-serif';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  sctx.fillStyle = '#f8f9fb';
  sctx.fillText('LOS PALMAS', 512, 104);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, emissive: 0x222222 });
  const signY = getTerrainHeight(-20, -285);
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(118, 22), signMat);
  signMesh.position.set(-20, signY + 12, -285);
  game.scene.add(signMesh);

  game.world.roadGrid = {
    xs, zs,
    roadWidth: ROAD_W,
    sidewalkWidth: SIDEWALK_W,
    corridorWidth: CORRIDOR_W,
    step: ROAD_STEP,
    minX: xs[0], maxX: xs[xs.length - 1],
    minZ: zs[0], maxZ: zs[zs.length - 1],
    isRoad(x, z) {
      for (let i = 0; i < xs.length; i++) if (Math.abs(x - xs[i]) < ROAD_W * 0.55) return true;
      for (let i = 0; i < zs.length; i++) if (Math.abs(z - zs[i]) < ROAD_W * 0.55) return true;
      return false;
    },
    isInsideIsland,
    getDistrictId
  };
}

function buildStreetProps(game) {
  const { xs, zs } = game.world.roadGrid;
  const dummy = new THREE.Object3D();

  // Street lamps along roads
  const lampList = [];
  for (const x of xs) {
    for (let z = -112; z <= 176; z += 32) {
      if (Math.abs(z % 64) < 12) continue;
      lampList.push({ x: x + ROAD_W * 0.5 + 1.8, z });
    }
  }
  const lampPoleGeo = new THREE.CylinderGeometry(0.11, 0.16, 6.2, 6);
  const lampHeadGeo = new THREE.BoxGeometry(1.1, 0.22, 0.38);
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x454c56, metalness: 0.55, roughness: 0.45 });
  const lampBulbMat = new THREE.MeshStandardMaterial({ color: 0xffe6b0, emissive: 0xffc864, emissiveIntensity: 0.1 });
  game.world.lampBulbMat = lampBulbMat;

  const lampPoles = new THREE.InstancedMesh(lampPoleGeo, lampPoleMat, lampList.length);
  const lampHeads = new THREE.InstancedMesh(lampHeadGeo, lampBulbMat, lampList.length);
  lampList.forEach((p, i) => {
    dummy.position.set(p.x, 3.1, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampPoles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p.x - 0.5, 6.2, p.z);
    dummy.updateMatrix();
    lampHeads.setMatrixAt(i, dummy.matrix);
    game.world.props.push({
      type: 'lamp', x: p.x, y: 0.1, z: p.z, radius: 0.4, height: 6.2,
      broken: false, instMesh: lampPoles, instId: i, extraInst: lampHeads, extraId: i, color: 0x454c56
    });
  });
  game.scene.add(lampPoles, lampHeads);

  // Palm trees (beach, promenade, boulevards, park)
  const palms = [];
  for (let x = -230; x <= 105; x += 18) palms.push({ x, z: 217 + hash2(x, 1) * 3 });
  for (const x of [-128, 0, 128]) {
    for (let z = -104; z <= 168; z += 32) {
      if (Math.abs(z % 64) < 14) continue;
      palms.push({ x: x - ROAD_W * 0.5 - 2.2, z });
    }
  }
  for (let i = 0; i < 34; i++) {
    const px = -184 + hash2(i, 9) * 48;
    const pz = -54 + hash2(9, i) * 108;
    if (Math.hypot(px + 160, pz) > 23) palms.push({ x: px, z: pz });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 7.6, 6);
  const crownGeo = new THREE.ConeGeometry(2.7, 2.2, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5738, roughness: 0.92 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x2c7d3b, roughness: 0.8 });

  const palmTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palms.length);
  const palmCrowns = new THREE.InstancedMesh(crownGeo, crownMat, palms.length);
  palmTrunks.castShadow = true;
  palmCrowns.castShadow = true;

  palms.forEach((p, i) => {
    const y = getTerrainHeight(p.x, p.z);
    const sc = 0.85 + hash2(p.x, p.z) * 0.4;
    dummy.position.set(p.x, y + 3.8 * sc, p.z);
    dummy.rotation.set((hash2(i, 2) - 0.5) * 0.14, hash2(i, 3) * 6.28, (hash2(i, 4) - 0.5) * 0.14);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    palmTrunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p.x, y + 7.5 * sc, p.z);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    palmCrowns.setMatrixAt(i, dummy.matrix);

    game.world.props.push({
      type: 'palm', x: p.x, y, z: p.z, radius: 0.55, height: 7.6 * sc,
      broken: false, instMesh: palmTrunks, instId: i, extraInst: palmCrowns, extraId: i, color: 0x7a5738
    });
  });
  game.scene.add(palmTrunks, palmCrowns);

  // Benches & trash bins (benches also used by sitting NPCs)
  const benches = [];
  const bins = [];
  for (let x = -210; x <= 90; x += 28) benches.push({ x, z: 221.5, ry: 0 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    benches.push({ x: -160 + Math.cos(a) * 24, z: Math.sin(a) * 24, ry: -a + Math.PI / 2 });
  }
  for (const x of [-128, -64, 0, 64, 128]) {
    for (const z of [-96, -32, 32, 96]) {
      bins.push({ x: x + ROAD_W * 0.5 + 2.2, z: z + 10 });
    }
  }
  game.world.benches = benches;

  const benchMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.1, 0.65, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x7d4f2d, roughness: 0.85 }),
    benches.length
  );
  benches.forEach((b, i) => {
    dummy.position.set(b.x, 0.45, b.z);
    dummy.rotation.set(0, b.ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    benchMesh.setMatrixAt(i, dummy.matrix);
    game.world.props.push({
      type: 'bench', x: b.x, y: 0.1, z: b.z, radius: 0.9, height: 0.7,
      broken: false, instMesh: benchMesh, instId: i, color: 0x7d4f2d
    });
  });

  const binMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.32, 0.28, 0.95, 7),
    new THREE.MeshStandardMaterial({ color: 0x2f5f46, roughness: 0.65 }),
    bins.length
  );
  bins.forEach((b, i) => {
    dummy.position.set(b.x, 0.58, b.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    binMesh.setMatrixAt(i, dummy.matrix);
    game.world.props.push({
      type: 'bin', x: b.x, y: 0.1, z: b.z, radius: 0.4, height: 0.95,
      broken: false, instMesh: binMesh, instId: i, color: 0x2f5f46
    });
  });
  game.scene.add(benchMesh, binMesh);

  // Port shipping containers & crane
  const contColors = [0xc93b3b, 0x2867a8, 0xd98a22, 0x2e8555];
  const contGeo = new THREE.BoxGeometry(11, 3.2, 3.2);
  const contMat = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.25 });
  const contInst = new THREE.InstancedMesh(contGeo, contMat, 36);
  const col = new THREE.Color();
  for (let i = 0; i < 36; i++) {
    const cx = 186 + (i % 6) * 16;
    const cz = 148 + Math.floor(i / 6) * 9;
    const stacked = (i % 5 === 0) ? 3.2 : 0;
    dummy.position.set(cx, 1.7 + stacked, cz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    contInst.setMatrixAt(i, dummy.matrix);
    col.setHex(contColors[i % contColors.length]);
    contInst.setColorAt(i, col);
    if (!stacked) game.world.colliders.push({ x: cx, z: cz, hx: 5.6, hz: 1.7, maxY: 6.5 });
  }
  contInst.castShadow = true;
  contInst.receiveShadow = true;
  game.scene.add(contInst);
}

function buildRainSystem(game) {
  const count = 900;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 90;
    positions[i * 3 + 1] = Math.random() * 42;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color: 0xcbe3ff, size: 0.35, transparent: true, opacity: 0.6 });
  const rain = new THREE.Points(geo, mat);
  rain.visible = false;
  rain.frustumCulled = false;
  game.scene.add(rain);
  game.world.rain = rain;
  game.world.lightningTimer = 4;
  game.world.lightningFlash = 0;
}

export function initWorld(game) {
  const sky = createSkyDome(game.scene);
  game.world.sky = sky;

  const hemi = new THREE.HemisphereLight(0xaad4ff, 0x3b352c, 0.72);
  const ambient = new THREE.AmbientLight(0x404a5e, 0.26);
  const sun = new THREE.DirectionalLight(0xfff5e0, 2.2);
  sun.position.set(90, 140, 60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(game.settings.quality === 'high' ? 2048 : 1024, game.settings.quality === 'high' ? 2048 : 1024);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 380;
  const d = 115;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0005;

  game.scene.add(hemi, ambient, sun, sun.target);
  game.world.sunLight = sun;
  game.world.hemiLight = hemi;
  game.world.ambientLight = ambient;

  buildTerrain(game);
  buildRoadsAndFreeway(game);
  buildStreetProps(game);
  buildRainSystem(game);
}

export function applyWorldSettings(game) {
  const far = game.settings.drawDistance;
  game.camera.far = Math.max(700, far + 280);
  game.camera.updateProjectionMatrix();

  const w = game.settings.weather;
  if (game.world.rain) game.world.rain.visible = (w === 'rain' || w === 'storm');
  const fogScale = w === 'fog' ? 0.38 : w === 'storm' ? 0.58 : w === 'rain' ? 0.72 : 1.0;
  game.scene.fog.near = Math.max(25, far * 0.28 * fogScale);
  game.scene.fog.far = Math.max(95, far * fogScale);
}

export function updateWorld(game, dt) {
  // Day / night time progression
  const speed = Number(game.settings.timeSpeed);
  if (speed > 0) {
    game.settings.timeOfDay = (game.settings.timeOfDay + dt * 0.055 * speed) % 24;
  }

  let t = game.settings.timeOfDay;
  if (game.settings.style === 'sunset') t = 18.4;
  if (game.settings.style === 'neon' || game.settings.style === 'retrowave') t = 22.2;

  const sunAng = ((t - 6) / 24) * Math.PI * 2;
  const elev = Math.sin(sunAng);
  const sunDir = new THREE.Vector3(Math.cos(sunAng) * 0.75, elev, Math.sin(sunAng * 0.5) * 0.65).normalize();

  const dayAmt = THREE.MathUtils.clamp((elev + 0.12) / 0.55, 0, 1);
  const sunsetAmt = THREE.MathUtils.clamp(1 - Math.abs(elev - 0.08) * 5.2, 0, 1);
  game.world.nightFactor = 1 - dayAmt;

  // Center shadow frustum around active focus (player or spectator)
  const focus = game.cam.spectator ? game.cam.specPos : (game.player.inVehicle ? game.player.inVehicle.pos : game.player.pos);
  const sun = game.world.sunLight;
  sun.position.copy(focus).addScaledVector(sunDir, 150);
  if (sun.position.y < 18) sun.position.y = 18;
  sun.target.position.copy(focus);
  sun.target.updateMatrixWorld();

  // Weather wetness & lightning
  const isWet = game.settings.weather === 'rain' || game.settings.weather === 'storm';
  game.world.wetness = THREE.MathUtils.lerp(game.world.wetness, isWet ? 1 : 0, dt * 0.5);
  for (const rm of game.world.roadMaterials) {
    rm.roughness = 0.85 - game.world.wetness * 0.62;
    rm.metalness = 0.08 + game.world.wetness * 0.35;
  }

  if (game.settings.weather === 'storm') {
    game.world.lightningTimer -= dt;
    if (game.world.lightningTimer <= 0) {
      game.world.lightningFlash = 1;
      game.world.lightningTimer = 5 + Math.random() * 9;
      if (game.api.playSfx) game.api.playSfx('thunder');
    }
  }
  game.world.lightningFlash = Math.max(0, game.world.lightningFlash - dt * 3.2);

  // Sky & light colors
  const topCol = new THREE.Color(0x050914).lerp(new THREE.Color(0x1f62b5), dayAmt);
  const horCol = new THREE.Color(0x0c1324).lerp(new THREE.Color(0x9acaf0), dayAmt);
  if (sunsetAmt > 0.01) horCol.lerp(new THREE.Color(0xff7438), sunsetAmt * 0.8);
  if (game.settings.style === 'retrowave') { topCol.setHex(0x1b0736); horCol.setHex(0xc83296); }
  if (isWet || game.settings.weather === 'fog') horCol.lerp(new THREE.Color(0x55606e), 0.55);

  const skyU = game.world.sky.mat.uniforms;
  skyU.topColor.value.copy(topCol);
  skyU.horizonColor.value.copy(horCol);
  skyU.sunDir.value.copy(sunDir);
  game.world.sky.mesh.position.copy(focus);

  game.scene.background.copy(horCol);
  game.scene.fog.color.copy(horCol);

  const stormBoost = game.world.lightningFlash * 2.4;
  sun.intensity = (0.18 + dayAmt * 2.1) * (isWet ? 0.55 : 1) + stormBoost;
  sun.color.setHex(sunsetAmt > 0.3 ? 0xff9b52 : dayAmt > 0.2 ? 0xfff3d8 : 0x7aa2ff);
  game.world.hemiLight.intensity = 0.26 + dayAmt * 0.58 + stormBoost * 0.35;
  game.world.ambientLight.intensity = 0.18 + game.world.nightFactor * 0.16;

  if (game.world.lampBulbMat) {
    game.world.lampBulbMat.emissiveIntensity = game.world.nightFactor > 0.25 ? 2.2 * game.world.nightFactor : 0.05;
  }

  // Traffic light phase cycle (0: NS green, 1: EW green)
  game.world.trafficTimer += dt;
  if (game.world.trafficTimer > 9) {
    game.world.trafficTimer = 0;
    game.world.trafficPhase = 1 - game.world.trafficPhase;
    const nsGreen = game.world.trafficPhase === 0;
    game.world.trafficMats.ns.color.setHex(nsGreen ? 0x22ff55 : 0xff2233);
    game.world.trafficMats.ns.emissive.setHex(nsGreen ? 0x22ff55 : 0xff2233);
    game.world.trafficMats.ew.color.setHex(nsGreen ? 0xff2233 : 0x22ff55);
    game.world.trafficMats.ew.emissive.setHex(nsGreen ? 0xff2233 : 0x22ff55);
  }

  // Rain update around camera focus
  if (game.world.rain && game.world.rain.visible) {
    const arr = game.world.rain.geometry.attributes.position.array;
    game.world.rain.position.set(focus.x, focus.y, focus.z);
    for (let i = 1; i < arr.length; i += 3) {
      arr[i] -= dt * 36;
      if (arr[i] < -8) arr[i] = 34;
    }
    game.world.rain.geometry.attributes.position.needsUpdate = true;
  }
}
