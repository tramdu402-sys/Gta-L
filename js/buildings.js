import * as THREE from 'three';
import { getDistrictId, getTerrainHeight, isInsideIsland } from './world.js';

function createRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeFacadeTextures(style, aniso) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');

  const ec = document.createElement('canvas');
  ec.width = 256; ec.height = 512;
  const ectx = ec.getContext('2d');
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 256, 512);

  const baseBg = {
    glass: '#8fa5b8',
    concrete: '#c6c9ce',
    brick: '#b8775e',
    stucco: '#dfd2be',
    industrial: '#9da3aa'
  }[style] || '#c0c4ca';

  ctx.fillStyle = baseBg;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle surface grain / ledges
  for (let y = 0; y < 512; y += 32) {
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, 256, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, y + 3, 256, 2);
  }

  if (style === 'brick') {
    ctx.fillStyle = 'rgba(70, 30, 20, 0.14)';
    for (let y = 0; y < 512; y += 8) {
      const off = (y % 16 === 0) ? 0 : 12;
      for (let x = off; x < 256; x += 24) ctx.fillRect(x, y, 20, 5);
    }
  }

  const cols = style === 'glass' ? 8 : style === 'industrial' ? 4 : 6;
  const rows = style === 'industrial' ? 6 : 14;
  const padX = style === 'glass' ? 4 : 8;
  const padY = style === 'glass' ? 6 : 9;
  const cellW = 256 / cols;
  const cellH = 512 / rows;

  const rng = createRng(style.length * 9173 + style.charCodeAt(0) * 31);
  const warmPalette = ['#ffe5a3', '#ffd27d', '#fff2cc', '#a9e1ff', '#ffbe82'];

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      if (style === 'industrial' && r < 2) continue;
      const wx = col * cellW + padX;
      const wy = r * cellH + padY;
      const ww = cellW - padX * 2;
      const wh = cellH - padY * 1.8;

      // Window frame
      ctx.fillStyle = 'rgba(20, 26, 34, 0.55)';
      ctx.fillRect(wx - 1.5, wy - 1.5, ww + 3, wh + 3);

      // Window glass
      const shade = style === 'glass' ? 35 + Math.floor(rng() * 35) : 25 + Math.floor(rng() * 30);
      ctx.fillStyle = `rgb(${shade}, ${shade + 14}, ${shade + 28})`;
      ctx.fillRect(wx, wy, ww, wh);

      // Sky reflection diagonal
      ctx.fillStyle = 'rgba(170, 210, 245, 0.16)';
      ctx.fillRect(wx + 2, wy + 2, ww * 0.45, wh * 0.35);

      // Lit window mask for nighttime
      const litChance = style === 'glass' ? 0.52 : style === 'industrial' ? 0.3 : 0.44;
      if (rng() < litChance) {
        ectx.fillStyle = warmPalette[Math.floor(rng() * warmPalette.length)];
        ectx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
      }
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = aniso;

  const emissiveMap = new THREE.CanvasTexture(ec);
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = aniso;

  return { map, emissiveMap };
}

function makeBillboardTexture(title, sub, bg1, bg2, accent, aniso) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 512, 256);
  g.addColorStop(0, bg1);
  g.addColorStop(1, bg2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 232);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 62px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 118);

  ctx.fillStyle = accent;
  ctx.font = '700 28px sans-serif';
  ctx.fillText(sub, 256, 178);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function buildGasStation(game, cx, cz, rotY) {
  const group = new THREE.Group();
  group.position.set(cx, 0.12, cz);
  group.rotation.y = rotY;

  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xebeef2, roughness: 0.45, metalness: 0.2 });
  const neonMat = new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff4500, emissiveIntensity: 1.3 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, metalness: 0.65, roughness: 0.35 });
  const shopMat = new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.75 });
  game.buildings.neonMats.push(neonMat);

  // Canopy roof + neon trim
  const roof = new THREE.Mesh(new THREE.BoxGeometry(16, 1.1, 10), canopyMat);
  roof.position.set(0, 5.2, 2);
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.38, 10.2), neonMat);
  stripe.position.set(0, 5.2, 2);
  group.add(stripe);

  // Support pillars
  for (const px of [-5.5, 5.5]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.7, 5.0, 0.7), metalMat);
    pil.position.set(px, 2.5, 2);
    pil.castShadow = true;
    group.add(pil);
    const wp = new THREE.Vector3(px, 0, 2).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).add(group.position);
    game.world.colliders.push({ x: wp.x, z: wp.z, hx: 0.45, hz: 0.45, maxY: 5.2 });
  }

  // Convenience store building behind canopy
  const shop = new THREE.Mesh(new THREE.BoxGeometry(14, 4.2, 6.5), shopMat);
  shop.position.set(0, 2.1, -8.5);
  shop.castShadow = true;
  shop.receiveShadow = true;
  group.add(shop);

  const shopPos = new THREE.Vector3(0, 0, -8.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).add(group.position);
  const swap = Math.abs(Math.sin(rotY)) > 0.7;
  game.world.colliders.push({ x: shopPos.x, z: shopPos.z, hx: swap ? 3.3 : 7.1, hz: swap ? 7.1 : 3.3, maxY: 4.5 });

  // Destructible/explosive fuel pumps
  const pumpMat = new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.4, metalness: 0.3 });
  for (const px of [-3.2, 0, 3.2]) {
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.7, 0.65), pumpMat);
    pump.position.set(px, 0.85, 2);
    pump.castShadow = true;
    group.add(pump);

    const wp = new THREE.Vector3(px, 0.12, 2).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).add(group.position);
    game.world.props.push({
      type: 'fuel_pump', x: wp.x, y: 0.12, z: wp.z, radius: 0.65, height: 1.7,
      broken: false, mesh: pump, color: 0xd93829, explosive: true
    });
  }

  game.scene.add(group);
}

export function initBuildings(game) {
  const rng = createRng(202611);
  const aniso = game.maxAnisotropy || 4;
  const styles = ['glass', 'concrete', 'brick', 'stucco', 'industrial'];
  const styleBuckets = styles.map(() => []);

  const palettes = {
    glass: [0x6e92b5, 0x4f789e, 0x86a8c4, 0x5c8094, 0x99b8cf, 0x47647d],
    concrete: [0xb9bec7, 0xd4d7dd, 0xa2a9b4, 0xc9c3b8, 0x8e96a3, 0xd9d2c7],
    brick: [0xb56952, 0x9e5642, 0xc77d5c, 0x8c4e3e, 0xb87556],
    stucco: [0xe6d5bc, 0xebd7c3, 0xd6c7b0, 0xdebfa6, 0xcfd9d2, 0xe8cab8],
    industrial: [0x8b929c, 0x767e87, 0xa39c90, 0x6f7780]
  };

  // Roof/facade detail pools
  const hvacList = [];
  const tankList = [];
  const antList = [];
  const canopyList = [];
  const balconyList = [];
  const neonSignList = [];

  const records = [];
  let nextRecId = 0;

  function addBuilding(cx, cz, baseY, w, d, h, styleIdx, district, seedShift) {
    const recId = nextRecId++;
    const styleName = styles[styleIdx];
    const pal = palettes[styleName];
    const baseHex = pal[(Math.floor(rng() * pal.length) + seedShift) % pal.length];
    const baseCol = new THREE.Color(baseHex);
    baseCol.offsetHSL((rng() - 0.5) * 0.04, (rng() - 0.5) * 0.08, (rng() - 0.5) * 0.08);

    const shapeRoll = rng();
    const partsSpec = [];

    if (district === 'downtown' && h > 30 && shapeRoll < 0.42) {
      // Stepped skyscraper / art-deco tower
      const h1 = h * 0.52, h2 = h * 0.30, h3 = h * 0.18;
      partsSpec.push({ x: cx, y: baseY + h1 * 0.5, z: cz, sx: w, sy: h1, sz: d });
      partsSpec.push({ x: cx, y: baseY + h1 + h2 * 0.5, z: cz, sx: w * 0.74, sy: h2, sz: d * 0.74 });
      partsSpec.push({ x: cx, y: baseY + h1 + h2 + h3 * 0.5, z: cz, sx: w * 0.48, sy: h3, sz: d * 0.48 });
    } else if (shapeRoll < 0.70 && w > 10 && d > 10) {
      // L-shaped building (two interlocking wings)
      const h2 = h * (0.62 + rng() * 0.34);
      const sx1 = w * 0.56, sz1 = d;
      const sx2 = w * 0.48, sz2 = d * 0.54;
      const flipX = rng() < 0.5 ? 1 : -1;
      const flipZ = rng() < 0.5 ? 1 : -1;
      partsSpec.push({ x: cx - flipX * w * 0.22, y: baseY + h * 0.5, z: cz, sx: sx1, sy: h, sz: sz1 });
      partsSpec.push({ x: cx + flipX * w * 0.24, y: baseY + h2 * 0.5, z: cz + flipZ * d * 0.22, sx: sx2, sy: h2, sz: sz2 });
    } else {
      // Classic rectangular massing (+ optional setback top)
      partsSpec.push({ x: cx, y: baseY + h * 0.5, z: cz, sx: w, sy: h, sz: d });
      if (h > 18 && rng() < 0.5) {
        const th = 3 + rng() * 5;
        partsSpec.push({ x: cx + (rng() - 0.5) * 2, y: baseY + h + th * 0.5, z: cz + (rng() - 0.5) * 2, sx: w * 0.55, sy: th, sz: d * 0.55 });
      }
    }

    const rec = {
      id: recId,
      minX: Infinity, maxX: -Infinity,
      minY: baseY, maxY: baseY,
      minZ: Infinity, maxZ: -Infinity,
      parts: [],
      occluded: false
    };

    for (const p of partsSpec) {
      const idxInBucket = styleBuckets[styleIdx].length;
      const mat4 = new THREE.Matrix4().compose(
        new THREE.Vector3(p.x, p.y, p.z),
        new THREE.Quaternion(),
        new THREE.Vector3(p.sx, p.sy, p.sz)
      );
      styleBuckets[styleIdx].push({ matrix: mat4, color: baseCol.clone() });
      rec.parts.push({
        batchIdx: styleIdx,
        instId: idxInBucket,
        matrix: mat4,
        pos: new THREE.Vector3(p.x, p.y, p.z),
        size: new THREE.Vector3(p.sx, p.sy, p.sz)
      });

      rec.minX = Math.min(rec.minX, p.x - p.sx * 0.5);
      rec.maxX = Math.max(rec.maxX, p.x + p.sx * 0.5);
      rec.minZ = Math.min(rec.minZ, p.z - p.sz * 0.5);
      rec.maxZ = Math.max(rec.maxZ, p.z + p.sz * 0.5);
      rec.maxY = Math.max(rec.maxY, p.y + p.sy * 0.5);

      game.world.colliders.push({
        x: p.x, z: p.z, hx: p.sx * 0.5, hz: p.sz * 0.5,
        minY: baseY, maxY: p.y + p.sy * 0.5, buildingId: recId
      });
    }

    // Flat roof equipment (HVAC units, water tanks, antennas — NEVER windows)
    const topP = partsSpec[partsSpec.length - 1];
    const roofY = topP.y + topP.sy * 0.5;
    if (topP.sx > 5 && topP.sz > 5) {
      const hvacCount = 1 + (rng() < 0.55 ? 1 : 0);
      for (let k = 0; k < hvacCount; k++) {
        hvacList.push({
          x: topP.x + (rng() - 0.5) * (topP.sx * 0.55),
          y: roofY + 0.65,
          z: topP.z + (rng() - 0.5) * (topP.sz * 0.55),
          sx: 1.5 + rng() * 1.4, sy: 1.1 + rng() * 0.6, sz: 1.3 + rng() * 1.2
        });
      }
      if (rng() < 0.35 && district !== 'hills') {
        tankList.push({ x: topP.x + topP.sx * 0.22, y: roofY + 1.9, z: topP.z - topP.sz * 0.22 });
      }
      if (h > 22 || rng() < 0.32) {
        antList.push({ x: topP.x - topP.sx * 0.18, y: roofY + (h > 35 ? 6.5 : 3.2), z: topP.z + topP.sz * 0.15, h: h > 35 ? 13 : 6.4 });
      }
    }

    // Entrance canopy + neon storefront sign on ground floor
    const baseP = partsSpec[0];
    if (district !== 'hills' && baseY <= 1.2) {
      const side = rng() < 0.5 ? 1 : -1;
      canopyList.push({
        x: baseP.x, y: baseY + 3.2, z: baseP.z + side * (baseP.sz * 0.5 + 0.75),
        sx: Math.min(baseP.sx * 0.55, 6.5), sy: 0.32, sz: 1.6
      });
      if (district === 'downtown' || rng() < 0.42) {
        const neonColors = [0xff3b7a, 0x00e5ff, 0xff8811, 0x7cff3b, 0xb84dff];
        neonSignList.push({
          x: baseP.x, y: baseY + (district === 'downtown' ? 4.3 : 3.9), z: baseP.z + side * (baseP.sz * 0.5 + 0.22),
          sx: Math.min(baseP.sx * 0.48, 5.4), sy: 0.85, sz: 0.24,
          color: neonColors[Math.floor(rng() * neonColors.length)]
        });
      }
    }

    // Balconies / fire-escape ledges on mid-rise residential & brick facades
    if ((district === 'residential' || styleName === 'brick' || styleName === 'stucco') && h >= 10 && h <= 28) {
      const floors = Math.min(4, Math.floor((h - 4) / 4.2));
      const side = rng() < 0.5 ? 1 : -1;
      for (let f = 1; f <= floors; f++) {
        balconyList.push({
          x: baseP.x + (rng() - 0.5) * (baseP.sx * 0.2),
          y: baseY + f * 3.8 + 1.2,
          z: baseP.z + side * (baseP.sz * 0.5 + 0.52),
          sx: Math.min(baseP.sx * 0.42, 4.4), sy: 0.9, sz: 1.05
        });
      }
    }

    records.push(rec);
  }

  // Reserve 2 blocks for gas stations
  const gasBlocks = new Set(['-64,64', '128,0']);

  // Iterate city blocks inside the road grid
  const { xs, zs } = game.world.roadGrid;
  for (let ix = 0; ix < xs.length - 1; ix++) {
    for (let iz = 0; iz < zs.length - 1; iz++) {
      const bx0 = xs[ix] + 11.5;
      const bz0 = zs[iz] + 11.5;
      const cx = xs[ix] + 32;
      const cz = zs[iz] + 32;
      const key = `${xs[ix]},${zs[iz]}`;

      if (!isInsideIsland(cx, cz, 26)) continue;
      const dist = getDistrictId(cx, cz);
      if (dist === 'park' || dist === 'ocean' || dist === 'beach') continue;
      // Leave port container yard open
      if (dist === 'port' && cx > 170 && cz > 135) continue;

      if (gasBlocks.has(key)) {
        buildGasStation(game, cx, cz, iz % 2 === 0 ? 0 : Math.PI / 2);
        continue;
      }

      // Split each 41x41 block into 2x2 varied lots
      const lots = [
        { x: bx0 + 10.2, z: bz0 + 10.2, maxW: 17, maxD: 17 },
        { x: bx0 + 30.8, z: bz0 + 10.2, maxW: 17, maxD: 17 },
        { x: bx0 + 10.2, z: bz0 + 30.8, maxW: 17, maxD: 17 },
        { x: bx0 + 30.8, z: bz0 + 30.8, maxW: 17, maxD: 17 }
      ];

      // Occasional full-lot downtown tower
      if (dist === 'downtown' && rng() < 0.28) {
        const w = 24 + rng() * 11;
        const d = 24 + rng() * 11;
        const h = 44 + rng() * 44;
        const styleIdx = rng() < 0.65 ? 0 : 1;
        addBuilding(cx, cz, 0.1, w, d, h, styleIdx, dist, ix + iz);
        continue;
      }

      lots.forEach((lot, li) => {
        if (rng() < 0.1) return; // Small courtyard / parking lot gap
        let w, d, h, styleIdx;
        if (dist === 'downtown') {
          w = 11 + rng() * (lot.maxW - 11.5);
          d = 11 + rng() * (lot.maxD - 11.5);
          h = 22 + rng() * 52;
          styleIdx = (li + ix + iz) % 3 === 0 ? 0 : (rng() < 0.55 ? 0 : rng() < 0.8 ? 1 : 2);
        } else if (dist === 'industrial' || dist === 'port') {
          w = 12 + rng() * 5;
          d = 11 + rng() * 5;
          h = 7 + rng() * 10;
          styleIdx = rng() < 0.72 ? 4 : 1;
        } else {
          w = 9 + rng() * 6.5;
          d = 9 + rng() * 6.5;
          h = 6.5 + rng() * 15;
          const choices = [2, 3, 1];
          styleIdx = choices[(li + ix * 2 + iz) % choices.length];
        }
        addBuilding(
          lot.x + (rng() - 0.5) * 1.8,
          lot.z + (rng() - 0.5) * 1.8,
          0.1, w, d, h, styleIdx, dist, li + ix * 3 + iz
        );
      });
    }
  }

  // Hillside luxury villas north of the grid (with deep plinths so none float)
  for (let i = 0; i < 24; i++) {
    const vx = -210 + (i % 8) * 58 + (rng() - 0.5) * 18;
    const vz = -182 - Math.floor(i / 8) * 34 + (rng() - 0.5) * 10;
    if (!isInsideIsland(vx, vz, 35)) continue;
    const ty = getTerrainHeight(vx, vz);
    addBuilding(vx, vz, ty - 4.0, 11 + rng() * 5, 9 + rng() * 4, 8.5 + rng() * 4.5, 3, 'hills', i);
  }

  // Build InstancedMesh batches with 6-face material arrays (windows ONLY on side faces!)
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const batches = [];
  const roofMatBase = new THREE.MeshStandardMaterial({ color: 0x5d626a, roughness: 0.94, metalness: 0.05 });

  styles.forEach((styleName, sIdx) => {
    const list = styleBuckets[sIdx];
    if (!list.length) {
      batches.push(null);
      return;
    }
    const { map, emissiveMap } = makeFacadeTextures(styleName, aniso);
    const wallMat = new THREE.MeshStandardMaterial({
      map,
      emissiveMap,
      emissive: new THREE.Color(0xffe1a8),
      emissiveIntensity: 0.08,
      roughness: styleName === 'glass' ? 0.24 : 0.82,
      metalness: styleName === 'glass' ? 0.55 : 0.08
    });
    game.buildings.windowMats.push(wallMat);

    const roofMat = roofMatBase.clone();
    // Face order: +X, -X, +Y (ROOF — no windows), -Y, +Z, -Z
    const mats = [wallMat, wallMat, roofMat, roofMat, wallMat, wallMat];
    const inst = new THREE.InstancedMesh(unitBox, mats, list.length);
    inst.castShadow = true;
    inst.receiveShadow = true;

    for (let i = 0; i < list.length; i++) {
      inst.setMatrixAt(i, list[i].matrix);
      inst.setColorAt(i, list[i].color);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    game.scene.add(inst);
    batches.push(inst);
  });

  // Roof HVAC units, water tanks, antennas, canopies, balconies, neon signs (all InstancedMesh)
  const dummy = new THREE.Object3D();

  function spawnInstBox(list, mat, cast = false) {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(unitBox, mat, list.length);
    im.castShadow = cast;
    im.receiveShadow = true;
    const c = new THREE.Color();
    list.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      if (it.color) { c.setHex(it.color); im.setColorAt(i, c); }
    });
    game.scene.add(im);
    return im;
  }

  spawnInstBox(hvacList, new THREE.MeshStandardMaterial({ color: 0x8d949e, roughness: 0.7, metalness: 0.35 }));
  spawnInstBox(canopyList, new THREE.MeshStandardMaterial({ color: 0x353c48, roughness: 0.55, metalness: 0.4 }));
  spawnInstBox(balconyList, new THREE.MeshStandardMaterial({ color: 0x4b515c, roughness: 0.65, metalness: 0.45 }));

  const neonMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.4, roughness: 0.3 });
  game.buildings.neonMats.push(neonMat);
  spawnInstBox(neonSignList, neonMat);

  if (tankList.length) {
    const tankInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(1.15, 1.15, 2.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x8b6748, roughness: 0.88 }),
      tankList.length
    );
    tankList.forEach((t, i) => {
      dummy.position.set(t.x, t.y, t.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tankInst.setMatrixAt(i, dummy.matrix);
    });
    game.scene.add(tankInst);
  }

  if (antList.length) {
    const antInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.06, 0.14, 1, 5),
      new THREE.MeshStandardMaterial({ color: 0xc2c8d0, metalness: 0.7, roughness: 0.3 }),
      antList.length
    );
    antList.forEach((a, i) => {
      dummy.position.set(a.x, a.y, a.z);
      dummy.scale.set(1, a.h, 1);
      dummy.updateMatrix();
      antInst.setMatrixAt(i, dummy.matrix);
    });
    game.scene.add(antInst);
  }

  // Roadside neon billboards
  const bbData = [
    { x: -52, z: 11, ry: Math.PI / 2, t: 'PALM COLA', s: 'ZERO SUGAR · CHILL HARD', c1: '#15192e', c2: '#ff2a6d', acc: '#05d9e8' },
    { x: 52, z: -53, ry: -Math.PI / 2, t: 'TURBO AUTO', s: 'DRIFT READY IN LOS PALMAS', c1: '#1b1124', c2: '#ff6b1a', acc: '#ffd166' },
    { x: 11, z: 116, ry: Math.PI, t: 'SUNSET BEACH', s: 'PIER & PROMENADE NEXT EXIT', c1: '#0b2545', c2: '#136f63', acc: '#ff9f1c' },
    { x: -116, z: -52, ry: 0, t: 'CYBER BYTE', s: 'NEW SYNTHWAVE NIGHTS', c1: '#120428', c2: '#6a00f4', acc: '#00f5d4' }
  ];
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, metalness: 0.6, roughness: 0.4 });
  for (const b of bbData) {
    const grp = new THREE.Group();
    grp.position.set(b.x, 0.1, b.z);
    grp.rotation.y = b.ry;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 9.5, 6), poleMat);
    pole.position.y = 4.75;
    grp.add(pole);
    const tex = makeBillboardTexture(b.t, b.s, b.c1, b.c2, b.acc, aniso);
    const faceMat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.35 });
    game.buildings.neonMats.push(faceMat);
    const board = new THREE.Mesh(new THREE.BoxGeometry(10.5, 5.0, 0.45), [poleMat, poleMat, poleMat, poleMat, faceMat, faceMat]);
    board.position.y = 10.5;
    board.castShadow = true;
    grp.add(board);
    game.scene.add(grp);
    game.world.colliders.push({ x: b.x, z: b.z, hx: 0.5, hz: 0.5, maxY: 9.5 });
  }

  // Semi-transparent occlusion proxy pool (for smooth see-through buildings behind camera)
  const ghostMat = new THREE.MeshStandardMaterial({
    color: 0x8ab4d8,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    roughness: 0.5
  });
  const proxyPool = [];
  for (let i = 0; i < 24; i++) {
    const pm = new THREE.Mesh(unitBox, ghostMat);
    pm.visible = false;
    game.scene.add(pm);
    proxyPool.push(pm);
  }

  const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

  game.buildings.records = records;
  game.buildings.batches = batches;
  game.buildings.proxyPool = proxyPool;

  game.buildings.setOccluded = (occludedIds) => {
    const dirtyBatches = new Set();
    let proxyIdx = 0;

    for (let i = 0; i < records.length; i++) {
      const rec = records[i];
      const want = occludedIds.has(rec.id);
      if (want !== rec.occluded) {
        rec.occluded = want;
        for (const pt of rec.parts) {
          const b = batches[pt.batchIdx];
          if (!b) continue;
          b.setMatrixAt(pt.instId, want ? zeroMatrix : pt.matrix);
          dirtyBatches.add(b);
        }
      }
      if (want) {
        for (const pt of rec.parts) {
          if (proxyIdx >= proxyPool.length) break;
          const pm = proxyPool[proxyIdx++];
          pm.position.copy(pt.pos);
          pm.scale.copy(pt.size);
          pm.visible = true;
        }
      }
    }

    for (let i = proxyIdx; i < proxyPool.length; i++) proxyPool[i].visible = false;
    dirtyBatches.forEach((b) => { b.instanceMatrix.needsUpdate = true; });
  };
}

export function updateBuildingsVisuals(game) {
  const nf = game.world.nightFactor;
  const neonStyle = game.settings.style === 'neon' || game.settings.style === 'retrowave';
  const winGlow = neonStyle ? 1.55 : (nf > 0.2 ? nf * 1.45 : 0.04);
  const neonGlow = neonStyle ? 2.2 : (0.35 + nf * 1.65);

  for (const m of game.buildings.windowMats) m.emissiveIntensity = winGlow;
  for (const m of game.buildings.neonMats) m.emissiveIntensity = neonGlow;
}
