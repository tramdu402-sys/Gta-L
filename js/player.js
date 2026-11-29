import * as THREE from 'three';
import { isInsideIsland } from './world.js';

export const OUTFIT_PRESETS = [
  { id: 'street_hoodie', name: 'Стритвир худи', top: '#1a1d24', top2: '#ff6b1a', pants: '#232833', shoes: '#16181d', sole: '#2a2e38', style: 'hoodie', pantsStyle: 'baggy', hair: 'wolf', hairCol: '#1f1916', skin: '#f0c4a0', shades: false, hood: true },
  { id: 'cyber_tech', name: 'Кибер-теквир', top: '#12161f', top2: '#2997ff', pants: '#191d26', shoes: '#11141a', sole: '#2997ff', style: 'jacket', pantsStyle: 'cargo', hair: 'wolf', hairCol: '#18181c', skin: '#ecc09c', shades: true, hood: false },
  { id: 'bomber_y2k', name: 'Бомбер Y2K', top: '#3c4d3b', top2: '#e87424', pants: '#344c6b', shoes: '#e8eaee', sole: '#2b2f38', style: 'bomber', pantsStyle: 'denim', hair: 'beanie', hairCol: '#24262b', skin: '#f2c8a4', shades: false, hood: false },
  { id: 'miami_suit', name: 'Костюм Вайс', top: '#eef1f6', top2: '#1ad1ff', pants: '#dde3ec', shoes: '#2c2520', sole: '#181512', style: 'suit', pantsStyle: 'slacks', hair: 'fade', hairCol: '#2b2019', skin: '#e6b28a', shades: true, hood: false },
  { id: 'tracksuit', name: 'Спортивный', top: '#1d3557', top2: '#f1faee', pants: '#1d3557', shoes: '#f4f6f8', sole: '#ff6b1a', style: 'track', pantsStyle: 'track', hair: 'cap', hairCol: '#1d3557', skin: '#dca47c', shades: false, hood: false },
  { id: 'biker', name: 'Кожаная куртка', top: '#191a1e', top2: '#c92a37', pants: '#1f232b', shoes: '#1b1817', sole: '#111010', style: 'jacket', pantsStyle: 'denim', hair: 'fade', hairCol: '#151312', skin: '#f0c29e', shades: true, hood: false },
  { id: 'beach_shirt', name: 'Пляжный вайб', top: '#e76f51', top2: '#f4a261', pants: '#c9b79c', shoes: '#f2f4f7', sole: '#d9c8b0', style: 'shirt', pantsStyle: 'shorts', hair: 'wolf', hairCol: '#593d28', skin: '#d89b72', shades: true, hood: false },
  { id: 'denim_hood', name: 'Деним + худи', top: '#3a5d8a', top2: '#c2c7cf', pants: '#1c1f26', shoes: '#eceff4', sole: '#20242c', style: 'jacket', pantsStyle: 'baggy', hair: 'long', hairCol: '#291f18', skin: '#f3caa8', shades: false, hood: true }
];

const texCache = new Map();
let GEOS = null;

function getSharedGeometries() {
  if (GEOS) return GEOS;
  GEOS = {
    pelvis: new THREE.SphereGeometry(0.175, 16, 12),
    torso: new THREE.CylinderGeometry(0.215, 0.165, 0.50, 18, 4),
    shoulders: new THREE.SphereGeometry(0.185, 16, 12),
    neck: new THREE.CylinderGeometry(0.062, 0.072, 0.12, 12),
    head: new THREE.SphereGeometry(0.145, 22, 16),
    ear: new THREE.SphereGeometry(0.032, 10, 8),
    nose: new THREE.ConeGeometry(0.024, 0.055, 8),
    upperArm: new THREE.CapsuleGeometry(0.056, 0.21, 8, 14),
    forearm: new THREE.CapsuleGeometry(0.046, 0.20, 8, 14),
    hand: new THREE.SphereGeometry(0.046, 12, 10),
    thigh: new THREE.CapsuleGeometry(0.084, 0.26, 8, 14),
    shin: new THREE.CapsuleGeometry(0.064, 0.28, 8, 14),
    shoeUpper: new THREE.CapsuleGeometry(0.056, 0.13, 8, 12),
    shoeSole: new THREE.BoxGeometry(0.125, 0.045, 0.27),
    belt: new THREE.CylinderGeometry(0.182, 0.182, 0.055, 16),
    buckle: new THREE.BoxGeometry(0.07, 0.055, 0.025),
    hood: new THREE.SphereGeometry(0.14, 14, 10),
    shadesLens: new THREE.BoxGeometry(0.105, 0.046, 0.025),
    shadesBridge: new THREE.BoxGeometry(0.24, 0.016, 0.02)
  };
  return GEOS;
}

function makeClothingTexture(preset, aniso = 4) {
  const key = `top_${preset.id}`;
  if (texCache.has(key)) return texCache.get(key);

  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');

  ctx.fillStyle = preset.top;
  ctx.fillRect(0, 0, 512, 512);

  // Fine fabric weave & micro-grain
  for (let i = 0; i < 4500; i++) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle vertical body shading (chest / ribs)
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, 'rgba(255,255,255,0.10)');
  g.addColorStop(0.55, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Cylinder UV center front = u=0.5 (x=256) when rotated properly
  if (preset.style === 'hoodie') {
    // Kangaroo pocket & stitch
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(190, 340, 132, 95);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 3;
    ctx.strokeRect(190, 340, 132, 95);
    // Drawstrings
    ctx.fillStyle = preset.top2;
    ctx.fillRect(236, 40, 6, 115);
    ctx.fillRect(270, 40, 6, 115);
    // Chest minimalist graphic
    ctx.fillStyle = preset.top2;
    ctx.fillRect(206, 178, 100, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(222, 202, 68, 6);
  } else if (preset.style === 'jacket' || preset.style === 'bomber' || preset.style === 'suit') {
    // Inner shirt V-opening
    ctx.fillStyle = preset.top2;
    ctx.beginPath();
    ctx.moveTo(212, 0);
    ctx.lineTo(300, 0);
    ctx.lineTo(274, preset.style === 'suit' ? 270 : 512);
    ctx.lineTo(238, preset.style === 'suit' ? 270 : 512);
    ctx.closePath();
    ctx.fill();
    // Lapels / zipper trim
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(210, 0); ctx.lineTo(236, 512);
    ctx.moveTo(302, 0); ctx.lineTo(276, 512);
    ctx.stroke();
    // Side pockets
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(150, 345, 58, 12);
    ctx.fillRect(304, 345, 58, 12);
  } else if (preset.style === 'track') {
    ctx.fillStyle = preset.top2;
    ctx.fillRect(253, 0, 6, 512);
    ctx.fillRect(110, 0, 16, 512);
    ctx.fillRect(386, 0, 16, 512);
    ctx.fillRect(132, 0, 7, 512);
    ctx.fillRect(373, 0, 7, 512);
  } else if (preset.style === 'shirt') {
    // Tropical pattern accents
    ctx.fillStyle = preset.top2;
    for (let y = 30; y < 480; y += 68) {
      for (let x = 24; x < 500; x += 72) {
        ctx.beginPath();
        ctx.arc(x + ((y / 68) % 2) * 32, y, 14, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(236, 0, 40, 512);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  texCache.set(key, tex);
  return tex;
}

function makePantsTexture(preset, aniso = 4) {
  const key = `pants_${preset.id}`;
  if (texCache.has(key)) return texCache.get(key);

  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = preset.pants;
  ctx.fillRect(0, 0, 256, 256);

  // Fabric grain / denim twill
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect((i * 53) % 256, (i * 113) % 256, 2, 3);
  }
  if (preset.pantsStyle === 'track') {
    ctx.fillStyle = preset.top2;
    ctx.fillRect(118, 0, 10, 256);
    ctx.fillRect(132, 0, 6, 256);
  } else if (preset.pantsStyle === 'cargo') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(80, 92, 96, 56);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(80, 92, 96, 56);
  } else if (preset.pantsStyle === 'denim') {
    ctx.strokeStyle = 'rgba(220, 175, 95, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(128, 0); ctx.lineTo(128, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  texCache.set(key, tex);
  return tex;
}

function makeFaceTexture(skinHex, hairCol, aniso = 4) {
  const key = `face_${skinHex}_${hairCol}`;
  if (texCache.has(key)) return texCache.get(key);

  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 512, 256);

  // Soft cheek blush & chin shading
  const cheekG = ctx.createRadialGradient(256, 148, 12, 256, 148, 86);
  cheekG.addColorStop(0, 'rgba(225, 110, 90, 0.14)');
  cheekG.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = cheekG;
  ctx.fillRect(150, 70, 212, 160);

  // Eyebrows (centered around u = 0.5 -> x = 256)
  ctx.strokeStyle = hairCol;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(212, 108); ctx.quadraticCurveTo(226, 102, 240, 108);
  ctx.moveTo(272, 108); ctx.quadraticCurveTo(286, 102, 300, 108);
  ctx.stroke();

  // Eyes (sclera + iris + pupil + specular catchlight)
  for (const ex of [227, 285]) {
    ctx.fillStyle = '#f6f8fa';
    ctx.beginPath();
    ctx.ellipse(ex, 122, 12, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3b4e63';
    ctx.beginPath();
    ctx.arc(ex, 122, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0d1015';
    ctx.beginPath();
    ctx.arc(ex, 122, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 2, 120, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Upper eyelid line
    ctx.strokeStyle = 'rgba(30, 20, 18, 0.65)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(ex, 124, 12, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  }

  // Subtle mouth
  ctx.strokeStyle = 'rgba(135, 65, 58, 0.72)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(240, 166);
  ctx.quadraticCurveTo(256, 172, 272, 166);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  texCache.set(key, tex);
  return tex;
}

function buildHairGroup(style, hairCol) {
  const grp = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: hairCol, roughness: 0.78, metalness: 0.05 });

  if (style === 'cap') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.152, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), mat);
    dome.position.set(0, 0.025, 0);
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.155, 0.018, 12, 1, false, -Math.PI * 0.4, Math.PI * 0.8), mat);
    visor.position.set(0, 0.032, -0.075);
    visor.rotation.y = Math.PI;
    visor.rotation.x = 0.12;
    grp.add(dome, visor);
  } else if (style === 'beanie') {
    const knit = new THREE.Mesh(new THREE.SphereGeometry(0.156, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), mat);
    knit.position.set(0, 0.025, 0.005);
    knit.scale.set(1, 1.15, 1.04);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.022, 8, 18), mat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, 0.032, 0);
    grp.add(knit, cuff);
  } else if (style === 'wolf' || style === 'long') {
    // Layered textured crown + fringe + side/back locks
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.156, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.64), mat);
    crown.position.set(0, 0.02, 0.01);
    crown.scale.set(1.03, 1.08, 1.06);
    grp.add(crown);

    const tuftGeo = new THREE.CapsuleGeometry(0.038, style === 'long' ? 0.16 : 0.10, 6, 8);
    const offsets = [
      [-0.11, -0.02, 0.03, 0.15, 0.25], [0.11, -0.02, 0.03, 0.15, -0.25],
      [-0.08, -0.05, 0.11, 0.28, 0.1], [0.08, -0.05, 0.11, 0.28, -0.1],
      [0, -0.05, 0.13, 0.32, 0],
      [-0.05, 0.09, -0.11, -0.45, 0.2], [0.05, 0.09, -0.11, -0.45, -0.2], [0, 0.11, -0.10, -0.5, 0]
    ];
    for (const [x, y, z, rx, rz] of offsets) {
      const t = new THREE.Mesh(tuftGeo, mat);
      t.position.set(x, y, z);
      t.rotation.set(rx, 0, rz);
      grp.add(t);
    }
  } else {
    // Clean fade / short sculpted hair
    const crop = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), mat);
    crop.position.set(0, 0.022, 0.005);
    crop.scale.set(0.98, 1.06, 1.02);
    grp.add(crop);
  }
  return grp;
}

export function createHumanRig(options = {}) {
  const g = getSharedGeometries();
  const preset = OUTFIT_PRESETS[(options.outfitIndex ?? 0) % OUTFIT_PRESETS.length];
  const aniso = options.anisotropy || 4;
  const skinHex = options.skin || preset.skin;
  const hairCol = options.hairCol || preset.hairCol;
  const scale = options.scale || 1.0;

  const topMat = new THREE.MeshStandardMaterial({ map: makeClothingTexture(preset, aniso), roughness: 0.72, metalness: 0.06 });
  const pantsMat = new THREE.MeshStandardMaterial({ map: makePantsTexture(preset, aniso), roughness: 0.78, metalness: 0.04 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.62, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({ map: makeFaceTexture(skinHex, hairCol, aniso), roughness: 0.58, metalness: 0.02 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: preset.shoes, roughness: 0.55, metalness: 0.1 });
  const soleMat = new THREE.MeshStandardMaterial({ color: preset.sole, roughness: 0.7 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x1a1817, roughness: 0.45, metalness: 0.25 });
  const buckleMat = new THREE.MeshStandardMaterial({ color: 0xd0d4dc, roughness: 0.25, metalness: 0.85 });

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  // Pelvis (center of body at y = 0.94)
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.94;
  root.add(pelvis);

  const pelvisMesh = new THREE.Mesh(g.pelvis, pantsMat);
  pelvisMesh.scale.set(1.16, 0.78, 0.84);
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  const belt = new THREE.Mesh(g.belt, beltMat);
  belt.position.y = 0.095;
  belt.scale.set(1.06, 1, 0.84);
  const buckle = new THREE.Mesh(g.buckle, buckleMat);
  buckle.position.set(0, 0.095, -0.155);
  pelvis.add(belt, buckle);

  // Upper body / Torso
  const torso = new THREE.Group();
  torso.position.y = 0.11;
  pelvis.add(torso);

  const chestMesh = new THREE.Mesh(g.torso, topMat);
  chestMesh.position.y = 0.24;
  chestMesh.scale.set(1.16, 1, 0.76);
  chestMesh.rotation.y = Math.PI; // Align canvas front (u=0.5) to -Z
  chestMesh.castShadow = true;
  torso.add(chestMesh);

  const shoulders = new THREE.Mesh(g.shoulders, topMat);
  shoulders.position.y = 0.46;
  shoulders.scale.set(1.42, 0.52, 0.82);
  shoulders.castShadow = true;
  torso.add(shoulders);

  if (preset.hood) {
    const hood = new THREE.Mesh(g.hood, topMat);
    hood.position.set(0, 0.47, 0.12);
    hood.scale.set(1.15, 0.75, 0.95);
    torso.add(hood);
  }

  // Head + Neck
  const head = new THREE.Group();
  head.position.set(0, 0.56, 0);
  torso.add(head);

  const neck = new THREE.Mesh(g.neck, skinMat);
  neck.position.y = 0.03;
  head.add(neck);

  const headMesh = new THREE.Mesh(g.head, faceMat);
  headMesh.position.y = 0.18;
  headMesh.scale.set(0.92, 1.08, 0.96);
  headMesh.rotation.y = Math.PI / 2; // Align u=0.5 face center to -Z
  headMesh.castShadow = true;
  head.add(headMesh);

  const nose = new THREE.Mesh(g.nose, skinMat);
  nose.position.set(0, 0.17, -0.145);
  nose.rotation.x = -Math.PI / 2;
  head.add(nose);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(g.ear, skinMat);
    ear.position.set(s * 0.132, 0.18, 0.01);
    ear.scale.set(0.55, 1.1, 0.8);
    head.add(ear);
  }

  const hair = buildHairGroup(preset.hair, hairCol);
  hair.position.y = 0.18;
  head.add(hair);

  if (preset.shades) {
    const shadeMat = new THREE.MeshStandardMaterial({ color: 0x0c0e14, roughness: 0.15, metalness: 0.8 });
    const bridge = new THREE.Mesh(g.shadesBridge, shadeMat);
    bridge.position.set(0, 0.20, -0.142);
    head.add(bridge);
    for (const s of [-1, 1]) {
      const lens = new THREE.Mesh(g.shadesLens, shadeMat);
      lens.position.set(s * 0.056, 0.195, -0.145);
      head.add(lens);
    }
  }

  // Articulated Arms (left & right)
  const shortSleeves = preset.style === 'shirt';
  function makeArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.275, 0.45, 0);
    torso.add(shoulder);

    const upper = new THREE.Mesh(g.upperArm, topMat);
    upper.position.y = -0.14;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.29;
    shoulder.add(elbow);

    const lower = new THREE.Mesh(g.forearm, shortSleeves ? skinMat : topMat);
    lower.position.y = -0.13;
    lower.castShadow = true;
    elbow.add(lower);

    const hand = new THREE.Mesh(g.hand, skinMat);
    hand.position.y = -0.28;
    hand.scale.set(0.85, 1.15, 0.78);
    elbow.add(hand);

    return { shoulder, elbow, hand };
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.29, -0.05);
  armR.elbow.add(weaponMount);

  // Articulated Legs (left & right) with sculpted sneakers
  const isShorts = preset.pantsStyle === 'shorts';
  function makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115, -0.04, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(g.thigh, pantsMat);
    thigh.position.y = -0.20;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.43;
    hip.add(knee);

    const shin = new THREE.Mesh(g.shin, isShorts ? skinMat : pantsMat);
    shin.position.y = -0.20;
    shin.castShadow = true;
    knee.add(shin);

    const foot = new THREE.Group();
    foot.position.set(0, -0.43, -0.04);
    knee.add(foot);

    const upperShoe = new THREE.Mesh(g.shoeUpper, shoeMat);
    upperShoe.rotation.x = Math.PI / 2;
    upperShoe.position.set(0, 0.02, -0.02);
    upperShoe.castShadow = true;
    const sole = new THREE.Mesh(g.shoeSole, soleMat);
    sole.position.set(0, -0.02, -0.02);
    foot.add(upperShoe, sole);

    return { hip, knee, foot };
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  return {
    root,
    preset,
    parts: {
      pelvis, torso, head,
      armL: armL.shoulder, forearmL: armL.elbow,
      armR: armR.shoulder, forearmR: armR.elbow,
      legL: legL.hip, shinL: legL.knee,
      legR: legR.hip, shinR: legR.knee,
      weaponMount
    }
  };
}

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, t);
}

function resolveBuildingCollisions(game, pos, radius = 0.42) {
  const cols = game.world.colliders;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (pos.y > (c.maxY ?? 50) - 0.2) continue;
    if (c.minY !== undefined && pos.y + 1.8 < c.minY) continue;
    const dx = pos.x - c.x;
    const dz = pos.z - c.z;
    const ox = c.hx + radius - Math.abs(dx);
    const oz = c.hz + radius - Math.abs(dz);
    if (ox > 0 && oz > 0) {
      if (ox < oz) pos.x += dx >= 0 ? ox : -ox;
      else pos.z += dz >= 0 ? oz : -oz;
    }
  }
}

export function cyclePlayerOutfit(game, explicitIndex = null) {
  const p = game.player;
  p.outfitIndex = explicitIndex !== null
    ? ((explicitIndex % OUTFIT_PRESETS.length) + OUTFIT_PRESETS.length) % OUTFIT_PRESETS.length
    : ((p.outfitIndex ?? 0) + 1) % OUTFIT_PRESETS.length;

  const oldRoot = p.mesh;
  const newRig = createHumanRig({ outfitIndex: p.outfitIndex, anisotropy: game.maxAnisotropy || 4 });
  newRig.root.position.copy(p.pos);
  newRig.root.rotation.y = p.yaw;
  newRig.root.visible = oldRoot ? oldRoot.visible : true;

  if (oldRoot) game.scene.remove(oldRoot);
  game.scene.add(newRig.root);

  p.rig = newRig;
  p.mesh = newRig.root;
  p.weaponMount = newRig.parts.weaponMount;

  if (game.weapons?.syncPlayerWeaponMeshes) game.weapons.syncPlayerWeaponMeshes(game);
  if (game.started && game.api.showToast) {
    game.api.showToast(`Наряд: ${newRig.preset.name} (O — сменить)`);
  }
}

export function initPlayer(game) {
  const p = game.player;
  p.outfitIndex = 0;
  p.animPhase = 0;
  p.oKeyHeld = false;

  // Ensure camera is in scene so 1st-person weapon mount renders cleanly
  if (!game.camera.parent) game.scene.add(game.camera);
  const fpMount = new THREE.Group();
  fpMount.position.set(0.24, -0.22, -0.45);
  fpMount.visible = false;
  game.camera.add(fpMount);
  p.fpWeaponMount = fpMount;

  p.pos.set(0, game.api.getGroundHeight(0, 18) + 0.05, 18);
  cyclePlayerOutfit(game, 0);
  game.api.cyclePlayerOutfit = (idx) => cyclePlayerOutfit(game, idx);
}

export function setPlayerWeapon(game, slot) {
  const p = game.player;
  if (!p.alive || p.inVehicle) return;
  p.weaponSlot = Math.max(0, Math.min(5, slot));
  p.reloading = false;
  p.reloadProgress = 0;
  if (game.weapons?.syncPlayerWeaponMeshes) game.weapons.syncPlayerWeaponMeshes(game);
  if (p.weaponSlot > 0 && game.api.playSfx) game.api.playSfx('equip');
}

export function damagePlayer(game, amount, fromPos = null) {
  const p = game.player;
  if (!p.alive || game.cam.spectator) return;
  p.hp = Math.max(0, p.hp - amount);
  p.damageFlash = 1.0;
  if (game.api.playSfx) game.api.playSfx('hurt');

  if (fromPos && !p.inVehicle) {
    const push = p.pos.clone().sub(fromPos).setY(0).normalize().multiplyScalar(3.5);
    p.vel.add(push);
  }
  if (p.hp <= 0) {
    p.alive = false;
    p.respawnTimer = 3.2;
    p.aiming = false;
    p.hacking = null;
    if (p.inVehicle) game.api.exitVehicle();
    game.player.wantedLevel = 0;
    if (game.api.showToast) game.api.showToast('Вы погибли! Возрождение...');
  }
}

export function respawnPlayer(game) {
  const p = game.player;
  if (p.inVehicle) game.api.exitVehicle();
  p.alive = true;
  p.hp = p.maxHp;
  p.respawnTimer = 0;
  p.hacking = null;
  p.wantedLevel = 0;
  p.vel.set(0, 0, 0);
  p.pos.set(0, game.api.getGroundHeight(0, 18) + 0.1, 18);
  p.mesh.position.copy(p.pos);
  p.mesh.rotation.set(0, p.yaw, 0);
  p.mesh.visible = game.cam.mode !== 'first';
}

export function updatePlayer(game, dt) {
  const p = game.player;
  p.damageFlash = Math.max(0, p.damageFlash - dt * 2.8);
  p.hitmarkerTimer = Math.max(0, p.hitmarkerTimer - dt);

  // Outfit quick-cycle hotkey (O)
  const oDown = !!game.input.keys['KeyO'];
  if (oDown && !p.oKeyHeld && !game.cam.spectator) cyclePlayerOutfit(game);
  p.oKeyHeld = oDown;

  if (!p.alive) {
    p.respawnTimer -= dt;
    if (p.mesh) {
      p.mesh.rotation.x = THREE.MathUtils.lerp(p.mesh.rotation.x, -Math.PI / 2, dt * 6);
      p.mesh.position.y = Math.max(game.api.getGroundHeight(p.pos.x, p.pos.z) + 0.18, p.mesh.position.y - dt * 2);
    }
    if (p.respawnTimer <= 0) respawnPlayer(game);
    return;
  }

  if (game.cam.spectator || p.inVehicle) {
    if (p.mesh) p.mesh.visible = false;
    if (p.fpWeaponMount) p.fpWeaponMount.visible = false;
    p.aiming = false;
    return;
  }

  const isFirst = game.cam.mode === 'first';
  p.mesh.visible = !isFirst;

  // Read keyboard + mobile touch movement simultaneously with camera
  const k = game.input.keys;
  const t = game.input.touch;
  let inX = (k['KeyD'] || k['ArrowRight'] ? 1 : 0) - (k['KeyA'] || k['ArrowLeft'] ? 1 : 0) + t.moveX;
  let inZ = (k['KeyS'] || k['ArrowDown'] ? 1 : 0) - (k['KeyW'] || k['ArrowUp'] ? 1 : 0) + t.moveY;
  const len = Math.hypot(inX, inZ);
  if (len > 1) { inX /= len; inZ /= len; }

  const aimingInput = (game.input.mouse.right || t.aim) && p.weaponSlot > 0;
  p.aiming = aimingInput;

  // Cancel vehicle lockpick if moving
  if (p.hacking && len > 0.25) {
    p.hacking = null;
    if (game.api.showToast) game.api.showToast('Взлом прерван');
  }

  const sprint = (k['ShiftLeft'] || k['ShiftRight'] || t.sprint) && !p.aiming && len > 0.2;
  const maxSpeed = p.aiming ? 3.8 : (sprint ? 10.6 : 5.8);

  const yaw = game.cam.yaw;
  const fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw);
  const rgtX = Math.cos(yaw), rgtZ = -Math.sin(yaw);

  const moveX = rgtX * inX - fwdX * inZ;
  const moveZ = rgtZ * inX - fwdZ * inZ;

  const accel = p.onGround ? 14 : 4.5;
  p.vel.x = THREE.MathUtils.lerp(p.vel.x, moveX * maxSpeed, Math.min(1, accel * dt));
  p.vel.z = THREE.MathUtils.lerp(p.vel.z, moveZ * maxSpeed, Math.min(1, accel * dt));

  if ((k['Space'] || t.jump) && p.onGround) {
    p.vel.y = 7.4;
    p.onGround = false;
    if (game.api.playSfx) game.api.playSfx('jump');
  }

  p.vel.y -= 21.0 * dt;
  p.pos.x += p.vel.x * dt;
  p.pos.y += p.vel.y * dt;
  p.pos.z += p.vel.z * dt;

  // Invisible ocean wall at map rim
  const distFromCenter = Math.hypot(p.pos.x, p.pos.z);
  if (distFromCenter > 475) {
    const s = 475 / distFromCenter;
    p.pos.x *= s;
    p.pos.z *= s;
  }

  resolveBuildingCollisions(game, p.pos, 0.42);

  const groundY = game.api.getGroundHeight(p.pos.x, p.pos.z, true);
  const inWater = groundY < -1.15 && !isInsideIsland(p.pos.x, p.pos.z, -12);
  const floorY = inWater ? -1.15 : groundY;

  if (p.pos.y <= floorY) {
    p.pos.y = floorY;
    p.vel.y = 0;
    p.onGround = true;
  } else {
    p.onGround = false;
  }

  // Character facing
  const horizSpeed = Math.hypot(p.vel.x, p.vel.z);
  if (p.aiming || isFirst || (game.input.mouse.left && p.weaponSlot > 0)) {
    p.yaw = lerpAngle(p.yaw, game.cam.yaw, dt * 18);
  } else if (horizSpeed > 0.4) {
    const targetYaw = Math.atan2(-p.vel.x, -p.vel.z);
    p.yaw = lerpAngle(p.yaw, targetYaw, dt * 12);
  }

  p.mesh.position.copy(p.pos);
  p.mesh.rotation.set(0, p.yaw, 0);

  // Trigger weapon firing
  if ((game.input.mouse.left || t.fire) && p.weaponSlot > 0 && !p.hacking) {
    game.api.fireWeapon();
  }

  // First-person weapon mount sway & ADS positioning
  if (p.fpWeaponMount) {
    p.fpWeaponMount.visible = isFirst && p.weaponSlot > 0;
    const bob = horizSpeed > 0.4 ? Math.sin(p.animPhase * 2) * 0.012 : 0;
    const tx = p.aiming ? 0.0 : 0.24;
    const ty = (p.aiming ? -0.15 : -0.22) + bob;
    const tz = p.aiming ? -0.34 : -0.45;
    p.fpWeaponMount.position.x = THREE.MathUtils.lerp(p.fpWeaponMount.position.x, tx, dt * 14);
    p.fpWeaponMount.position.y = THREE.MathUtils.lerp(p.fpWeaponMount.position.y, ty, dt * 14);
    p.fpWeaponMount.position.z = THREE.MathUtils.lerp(p.fpWeaponMount.position.z, tz, dt * 14);
  }

  // Procedural humanoid animation (smooth gait, knee bend, aiming, hacking)
  const parts = p.rig.parts;
  const speedRatio = Math.min(1, horizSpeed / 10.6);
  p.animPhase += dt * (horizSpeed > 0.35 ? (5.5 + speedRatio * 7.5) : 2.2);

  const swing = horizSpeed > 0.35 ? Math.sin(p.animPhase) * (0.45 + speedRatio * 0.55) : 0;
  const bounce = horizSpeed > 0.35 ? Math.abs(Math.cos(p.animPhase)) * 0.055 : Math.sin(p.animPhase) * 0.012;

  parts.pelvis.position.y = 0.94 + bounce;
  parts.torso.rotation.x = p.onGround ? speedRatio * 0.12 : 0.16;
  parts.head.rotation.x = THREE.MathUtils.clamp(game.cam.pitch * 0.4, -0.35, 0.35);

  // Legs with natural knee bend
  parts.legL.rotation.x = p.onGround ? swing : 0.35;
  parts.legR.rotation.x = p.onGround ? -swing : -0.25;
  parts.shinL.rotation.x = p.onGround ? Math.max(0, -swing) * 0.85 : 0.45;
  parts.shinR.rotation.x = p.onGround ? Math.max(0, swing) * 0.85 : 0.35;

  // Arms (hacking / weapon aim / natural swing)
  if (p.hacking) {
    const hOsc = Math.sin(game.elapsed * 16) * 0.25;
    parts.armR.rotation.set(1.15 + hOsc, 0, -0.15);
    parts.forearmR.rotation.set(0.45, 0, 0);
    parts.armL.rotation.set(0.95 - hOsc * 0.5, 0, 0.15);
    parts.forearmL.rotation.set(0.4, 0, 0);
  } else if (p.weaponSlot > 0) {
    const aimPitch = 1.48 + THREE.MathUtils.clamp(game.cam.pitch, -0.7, 0.7);
    parts.armR.rotation.set(aimPitch, p.aiming ? -0.18 : -0.05, 0);
    parts.forearmR.rotation.set(0.18, 0, 0);
    const twoHanded = p.weaponSlot >= 3;
    parts.armL.rotation.set(twoHanded ? aimPitch - 0.15 : -swing * 0.65, twoHanded ? 0.48 : 0, 0);
    parts.forearmL.rotation.set(twoHanded ? 0.55 : 0.25, 0, 0);
  } else {
    parts.armL.rotation.set(-swing * 0.85, 0, 0.06);
    parts.forearmL.rotation.set(-Math.max(0, swing) * 0.55 - 0.12, 0, 0);
    parts.armR.rotation.set(swing * 0.85, 0, -0.06);
    parts.forearmR.rotation.set(-Math.max(0, -swing) * 0.55 - 0.12, 0, 0);
  }
}
