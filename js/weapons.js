import * as THREE from 'three';

export const WEAPON_DEFS = [
  null,
  { id: 1, name: 'Пистолет',  sfx: 'pistol',  dmg: 26,  vehDmg: 10, pellets: 1, rpm: 300, mag: 15, reload: 1.25, spread: 0.018, aimSpread: 0.005, recoilP: 0.028, recoilY: 0.008, knock: 4.5,  range: 130, auto: false },
  { id: 2, name: 'ПП',        sfx: 'smg',     dmg: 18,  vehDmg: 7,  pellets: 1, rpm: 760, mag: 30, reload: 1.55, spread: 0.036, aimSpread: 0.014, recoilP: 0.018, recoilY: 0.012, knock: 3.2,  range: 115, auto: true  },
  { id: 3, name: 'Дробовик',  sfx: 'shotgun', dmg: 19,  vehDmg: 9,  pellets: 7, rpm: 82,  mag: 8,  reload: 2.05, spread: 0.075, aimSpread: 0.048, recoilP: 0.085, recoilY: 0.022, knock: 10.5, range: 65,  auto: false },
  { id: 4, name: 'Автомат',   sfx: 'rifle',   dmg: 32,  vehDmg: 14, pellets: 1, rpm: 560, mag: 30, reload: 1.85, spread: 0.026, aimSpread: 0.008, recoilP: 0.026, recoilY: 0.010, knock: 5.8,  range: 190, auto: true  },
  { id: 5, name: 'Снайперка', sfx: 'sniper',  dmg: 115, vehDmg: 38, pellets: 1, rpm: 48,  mag: 5,  reload: 2.35, spread: 0.042, aimSpread: 0.0008, recoilP: 0.11, recoilY: 0.016, knock: 13.0, range: 360, auto: false }
];

const _origin = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _muzzlePos = new THREE.Vector3();
const _hitPt = new THREE.Vector3();
const _hitNorm = new THREE.Vector3();
const _tmpA = new THREE.Vector3();
const _tmpB = new THREE.Vector3();
const _quat = new THREE.Quaternion();

const state = {
  ammo: [0, 15, 30, 8, 30, 5],
  cooldown: 0,
  reloadTimer: 0,
  triggerLocked: false,
  flashTimer: 0,
  kickBack: 0,
  tpMeshes: [],
  fpMeshes: [],
  flashes: [],
  tracers: [],
  tracerIdx: 0,
  muzzleLight: null
};

function buildWeaponModel(slot) {
  const grp = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x22262e, metalness: 0.72, roughness: 0.34 });
  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x3b424d, metalness: 0.65, roughness: 0.4 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.85 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e4326, roughness: 0.78 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xff6b1a, emissive: 0xff5500, emissiveIntensity: 0.4, roughness: 0.4 });

  const addBox = (w, h, l, x, y, z, mat, rx = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    grp.add(m);
    return m;
  };
  const addCyl = (r, l, x, y, z, mat) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 8), mat);
    m.rotation.x = Math.PI / 2;
    m.position.set(x, y, z);
    grp.add(m);
    return m;
  };

  let muzzleZ = -0.32;
  let muzzleY = 0.04;

  if (slot === 1) {
    // Pistol
    addBox(0.042, 0.055, 0.24, 0, 0.035, -0.06, darkMetal);
    addBox(0.038, 0.032, 0.22, 0, 0.005, -0.05, gunMetal);
    addBox(0.036, 0.12, 0.06, 0, -0.055, 0.03, gripMat, 0.22);
    addBox(0.012, 0.014, 0.014, 0, 0.068, -0.16, accentMat);
    muzzleZ = -0.20;
    muzzleY = 0.04;
  } else if (slot === 2) {
    // SMG
    addBox(0.052, 0.075, 0.34, 0, 0.03, -0.10, darkMetal);
    addCyl(0.015, 0.14, 0, 0.035, -0.33, gunMetal);
    addBox(0.036, 0.12, 0.055, 0, -0.055, 0.02, gripMat, 0.18);
    addBox(0.032, 0.17, 0.045, 0, -0.08, -0.14, gunMetal, -0.12);
    addBox(0.04, 0.055, 0.16, 0, 0.02, 0.13, gripMat);
    muzzleZ = -0.42;
    muzzleY = 0.035;
  } else if (slot === 3) {
    // Shotgun
    addBox(0.056, 0.072, 0.34, 0, 0.025, -0.06, darkMetal);
    addCyl(0.018, 0.50, 0, 0.045, -0.42, darkMetal);
    addCyl(0.015, 0.42, 0, 0.012, -0.38, gunMetal);
    addBox(0.058, 0.054, 0.18, 0, 0.008, -0.34, woodMat);
    addBox(0.05, 0.085, 0.24, 0, -0.01, 0.20, woodMat, 0.12);
    muzzleZ = -0.69;
    muzzleY = 0.045;
  } else if (slot === 4) {
    // Assault Rifle
    addBox(0.054, 0.082, 0.40, 0, 0.03, -0.10, darkMetal);
    addBox(0.048, 0.06, 0.24, 0, 0.032, -0.38, gunMetal);
    addCyl(0.014, 0.22, 0, 0.036, -0.58, darkMetal);
    addBox(0.036, 0.13, 0.055, 0, -0.06, 0.03, gripMat, 0.22);
    addBox(0.034, 0.18, 0.06, 0, -0.09, -0.15, gunMetal, -0.18);
    addBox(0.046, 0.09, 0.22, 0, 0.015, 0.20, gripMat);
    addBox(0.032, 0.042, 0.085, 0, 0.09, -0.08, darkMetal);
    addBox(0.014, 0.014, 0.014, 0, 0.09, -0.11, accentMat);
    muzzleZ = -0.71;
    muzzleY = 0.036;
  } else if (slot === 5) {
    // Sniper Rifle
    addBox(0.055, 0.075, 0.46, 0, 0.025, -0.10, darkMetal);
    addCyl(0.016, 0.56, 0, 0.04, -0.58, darkMetal);
    addBox(0.045, 0.04, 0.06, 0, 0.04, -0.86, gunMetal);
    addBox(0.038, 0.12, 0.055, 0, -0.055, 0.04, gripMat, 0.2);
    addBox(0.048, 0.10, 0.26, 0, 0.01, 0.24, gripMat);
    addBox(0.036, 0.11, 0.07, 0, -0.05, -0.12, gunMetal);
    // Optical scope
    addCyl(0.026, 0.28, 0, 0.105, -0.12, darkMetal);
    addCyl(0.032, 0.06, 0, 0.105, -0.25, gunMetal);
    muzzleZ = -0.90;
    muzzleY = 0.04;
  }

  // Muzzle flash star mesh
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffd86b, transparent: true, opacity: 0.95 });
  const flash = new THREE.Mesh(new THREE.OctahedronGeometry(slot === 3 || slot === 5 ? 0.14 : 0.09, 0), flashMat);
  flash.scale.set(0.7, 0.7, 2.2);
  flash.position.set(0, muzzleY, muzzleZ);
  flash.visible = false;
  grp.add(flash);
  grp.userData.flash = flash;
  grp.userData.muzzle = new THREE.Vector3(0, muzzleY, muzzleZ);

  return grp;
}

function attachWeaponsToPlayer(game) {
  const p = game.player;
  if (!p.weaponMount || !p.fpWeaponMount) return;

  // Clear previous children if player rig was rebuilt (e.g. outfit switch)
  while (p.weaponMount.children.length) p.weaponMount.remove(p.weaponMount.children[0]);
  while (p.fpWeaponMount.children.length) p.fpWeaponMount.remove(p.fpWeaponMount.children[0]);

  state.tpMeshes = [null];
  state.fpMeshes = [null];
  state.flashes = [];

  for (let s = 1; s <= 5; s++) {
    const tp = buildWeaponModel(s);
    tp.rotation.set(-Math.PI / 2, 0, 0);
    tp.position.set(0, 0, 0);
    tp.visible = p.weaponSlot === s;
    p.weaponMount.add(tp);
    state.tpMeshes.push(tp);
    state.flashes.push(tp.userData.flash);

    const fp = buildWeaponModel(s);
    fp.scale.setScalar(1.05);
    fp.visible = p.weaponSlot === s;
    p.fpWeaponMount.add(fp);
    state.fpMeshes.push(fp);
    state.flashes.push(fp.userData.flash);
  }
}

export function initWeapons(game) {
  // Bullet tracer pool
  const tracerGeo = new THREE.BoxGeometry(0.032, 0.032, 1);
  const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffe494, transparent: true, opacity: 0.9 });
  state.tracers = [];
  for (let i = 0; i < 24; i++) {
    const mesh = new THREE.Mesh(tracerGeo, tracerMat.clone());
    mesh.visible = false;
    game.scene.add(mesh);
    state.tracers.push({ mesh, life: 0, maxLife: 0.07 });
  }

  state.muzzleLight = new THREE.PointLight(0xffb84d, 0, 12);
  game.scene.add(state.muzzleLight);

  game.weapons = {
    defs: WEAPON_DEFS,
    state,
    syncPlayerWeaponMeshes: (g) => {
      if (!g.player.weaponMount?.children.length) attachWeaponsToPlayer(g);
      const slot = g.player.weaponSlot;
      for (let s = 1; s <= 5; s++) {
        if (state.tpMeshes[s]) state.tpMeshes[s].visible = (s === slot);
        if (state.fpMeshes[s]) state.fpMeshes[s].visible = (s === slot);
      }
    }
  };

  attachWeaponsToPlayer(game);
}

export function getWeaponInfo(slot) {
  const def = WEAPON_DEFS[slot];
  if (!def) return null;
  return {
    ...def,
    ammo: state.ammo[slot] ?? 0
  };
}

export function startReload(game) {
  const p = game.player;
  const def = WEAPON_DEFS[p.weaponSlot];
  if (!def || p.reloading || p.inVehicle || !p.alive) return;
  if (state.ammo[p.weaponSlot] >= def.mag) return;

  p.reloading = true;
  p.reloadProgress = 0;
  state.reloadTimer = def.reload;
  if (game.api.playSfx) game.api.playSfx('reload');
}

function rayAABB(ox, oy, oz, dx, dy, dz, minX, maxX, minY, maxY, minZ, maxZ, tMinLimit, tMaxLimit) {
  let tmin = tMinLimit;
  let tmax = tMaxLimit;
  let hitAxis = 0;
  let hitSign = 1;

  // X slab
  if (Math.abs(dx) < 1e-6) {
    if (ox < minX || ox > maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - ox) * inv;
    let t2 = (maxX - ox) * inv;
    let s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tmin) { tmin = t1; hitAxis = 0; hitSign = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }

  // Y slab
  if (Math.abs(dy) < 1e-6) {
    if (oy < minY || oy > maxY) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (minY - oy) * inv;
    let t2 = (maxY - oy) * inv;
    let s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tmin) { tmin = t1; hitAxis = 1; hitSign = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }

  // Z slab
  if (Math.abs(dz) < 1e-6) {
    if (oz < minZ || oz > maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - oz) * inv;
    let t2 = (maxZ - oz) * inv;
    let s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tmin) { tmin = t1; hitAxis = 2; hitSign = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }

  if (tmin < tMinLimit || tmin > tMaxLimit) return null;
  const nx = hitAxis === 0 ? hitSign : 0;
  const ny = hitAxis === 1 ? hitSign : 0;
  const nz = hitAxis === 2 ? hitSign : 0;
  return { t: tmin, nx, ny, nz };
}

function spawnTracer(start, end) {
  const tr = state.tracers[state.tracerIdx];
  state.tracerIdx = (state.tracerIdx + 1) % state.tracers.length;
  const dist = start.distanceTo(end);
  if (dist < 0.3) return;
  tr.life = tr.maxLife;
  tr.mesh.position.copy(start).lerp(end, 0.5);
  tr.mesh.scale.set(1, 1, Math.min(dist, 90));
  tr.mesh.lookAt(end);
  tr.mesh.material.opacity = 0.88;
  tr.mesh.visible = true;
}

function castPellet(game, def, orig, dir, tStart, muzzleWorld) {
  let bestT = def.range;
  let bestKind = null;
  let bestObj = null;
  let bestZone = 'torso';
  let bestNormal = new THREE.Vector3(0, 1, 0);

  // 1. Buildings & solid colliders
  const cols = game.world.colliders;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    const hit = rayAABB(
      orig.x, orig.y, orig.z, dir.x, dir.y, dir.z,
      c.x - c.hx, c.x + c.hx,
      c.minY ?? -2, c.maxY ?? 50,
      c.z - c.hz, c.z + c.hz,
      tStart, bestT
    );
    if (hit) {
      bestT = hit.t;
      bestKind = 'wall';
      bestObj = c;
      bestNormal.set(hit.nx, hit.ny, hit.nz);
    }
  }

  // 2. Vehicles (oriented bounding box in vehicle local space)
  const vehicles = game.vehicles;
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    if (!v.active || !v.mesh.visible) continue;
    const dx = v.pos.x - orig.x, dz = v.pos.z - orig.z;
    if (dx * dx + dz * dz > (bestT + 8) ** 2) continue;

    const cos = Math.cos(-v.yaw), sin = Math.sin(-v.yaw);
    const rx = orig.x - v.pos.x, ry = orig.y - v.pos.y, rz = orig.z - v.pos.z;
    const lox = rx * cos - rz * sin;
    const loz = rx * sin + rz * cos;
    const ldx = dir.x * cos - dir.z * sin;
    const ldz = dir.x * sin + dir.z * cos;

    const hit = rayAABB(
      lox, ry, loz, ldx, dir.y, ldz,
      -v.halfW, v.halfW,
      0.15, v.spec.h + 0.38,
      -v.halfL, v.halfL,
      tStart, bestT
    );
    if (hit) {
      bestT = hit.t;
      bestKind = 'vehicle';
      bestObj = v;
      // Rotate normal back to world space
      const wCos = Math.cos(v.yaw), wSin = Math.sin(v.yaw);
      bestNormal.set(hit.nx * wCos - hit.nz * wSin, hit.ny, hit.nx * wSin + hit.nz * wCos);
    }
  }

  // 3. NPCs (legs / torso / head zones)
  const npcs = game.npcs;
  for (let i = 0; i < npcs.length; i++) {
    const n = npcs[i];
    if (!n.active || (!n.alive && n.ragTimer < 8.5)) continue;
    const r = n.radius * 1.15;
    const h = n.ragdoll ? 0.75 : n.height;
    const hit = rayAABB(
      orig.x, orig.y, orig.z, dir.x, dir.y, dir.z,
      n.pos.x - r, n.pos.x + r,
      n.pos.y, n.pos.y + h,
      n.pos.z - r, n.pos.z + r,
      tStart, bestT
    );
    if (hit) {
      bestT = hit.t;
      bestKind = 'npc';
      bestObj = n;
      const relY = (orig.y + dir.y * hit.t) - n.pos.y;
      if (!n.ragdoll && relY >= h * 0.77) bestZone = 'head';
      else if (!n.ragdoll && relY <= h * 0.43) bestZone = 'legs';
      else bestZone = 'torso';
      bestNormal.set(hit.nx, hit.ny, hit.nz);
    }
  }

  // 4. Destructible street props (poles, lamps, bins, signs, fuel pumps)
  const props = game.world.props;
  for (let i = 0; i < props.length; i++) {
    const pr = props[i];
    if (pr.broken) continue;
    const r = Math.max(0.42, pr.radius);
    const hit = rayAABB(
      orig.x, orig.y, orig.z, dir.x, dir.y, dir.z,
      pr.x - r, pr.x + r,
      pr.y, pr.y + (pr.height || 1.6),
      pr.z - r, pr.z + r,
      tStart, bestT
    );
    if (hit) {
      bestT = hit.t;
      bestKind = 'prop';
      bestObj = pr;
      bestNormal.set(hit.nx, hit.ny, hit.nz);
    }
  }

  // 5. Ground plane fallback if aiming downward
  if (dir.y < -0.02) {
    const tGround = (0.14 - orig.y) / dir.y;
    if (tGround > tStart && tGround < bestT) {
      const gx = orig.x + dir.x * tGround;
      const gz = orig.z + dir.z * tGround;
      const gh = game.api.getGroundHeight(gx, gz, true);
      if (orig.y + dir.y * tGround <= gh + 0.35) {
        bestT = tGround;
        bestKind = 'ground';
        bestNormal.set(0, 1, 0);
      }
    }
  }

  _hitPt.copy(orig).addScaledVector(dir, bestT);
  _hitNorm.copy(bestNormal);
  spawnTracer(muzzleWorld, _hitPt);

  if (bestKind === 'npc' && bestObj) {
    const imp = dir.clone().multiplyScalar(def.knock);
    imp.y = Math.max(1.2, def.knock * 0.28);
    if (game.api.damageNPC) game.api.damageNPC(bestObj, bestZone, def.dmg, imp);
    game.player.hitmarkerTimer = 0.16;
    game.player.hitmarkerHead = (bestZone === 'head');
  } else if (bestKind === 'vehicle' && bestObj) {
    const relY = _hitPt.y - bestObj.pos.y;
    const isGlass = relY > bestObj.spec.h * 0.62 && bestObj.visual.glass.visible;
    if (isGlass && game.api.spawnGlassShards) {
      game.api.spawnGlassShards(_hitPt, 8);
      if (game.api.playSfx) game.api.playSfx('glass');
    } else {
      if (game.api.spawnImpactSparks) game.api.spawnImpactSparks(_hitPt, _hitNorm, 6);
      if (game.api.spawnBulletHole) game.api.spawnBulletHole(_hitPt, _hitNorm, bestObj.visual.bodyGrp);
    }
    if (game.api.damageVehicle) game.api.damageVehicle(bestObj, def.vehDmg, _hitPt);
    game.player.hitmarkerTimer = 0.12;
    game.player.hitmarkerHead = false;
  } else if (bestKind === 'prop' && bestObj) {
    const imp = dir.clone().multiplyScalar(Math.max(4, def.knock * 0.8));
    imp.y = 3.0;
    if (game.api.breakProp) game.api.breakProp(bestObj, imp);
  } else if (bestKind === 'wall' || bestKind === 'ground') {
    if (game.api.spawnImpactSparks) game.api.spawnImpactSparks(_hitPt, _hitNorm, 5);
    if (game.api.spawnBulletHole) game.api.spawnBulletHole(_hitPt, _hitNorm, null);
  }
}

export function fireWeapon(game) {
  const p = game.player;
  const def = WEAPON_DEFS[p.weaponSlot];
  if (!def || !p.alive || p.inVehicle || p.reloading || game.cam.spectator) return;
  if (state.cooldown > 0) return;
  if (!def.auto && state.triggerLocked) return;

  if (state.ammo[p.weaponSlot] <= 0) {
    startReload(game);
    return;
  }

  state.ammo[p.weaponSlot]--;
  state.cooldown = 60 / def.rpm;
  if (!def.auto) state.triggerLocked = true;

  // Muzzle world position
  const activeModel = game.cam.mode === 'first' ? state.fpMeshes[p.weaponSlot] : state.tpMeshes[p.weaponSlot];
  if (activeModel) {
    _muzzlePos.copy(activeModel.userData.muzzle);
    activeModel.localToWorld(_muzzlePos);
  } else {
    _muzzlePos.copy(p.pos).add(new THREE.Vector3(0, 1.45, 0));
  }

  // Camera aim ray + skip anything behind player in 3rd-person view
  _origin.copy(game.camera.position);
  _dir.set(0, 0, -1).applyQuaternion(game.camera.quaternion).normalize();
  _right.set(1, 0, 0).applyQuaternion(game.camera.quaternion).normalize();
  _up.set(0, 1, 0).applyQuaternion(game.camera.quaternion).normalize();

  const tStart = game.cam.mode === 'first'
    ? 0.25
    : Math.max(0.5, _tmpA.copy(p.pos).add(new THREE.Vector3(0, 1.4, 0)).sub(_origin).dot(_dir) + 0.3);

  const spread = p.aiming ? def.aimSpread : def.spread;
  for (let i = 0; i < def.pellets; i++) {
    const sx = (Math.random() - 0.5) * 2 * spread;
    const sy = (Math.random() - 0.5) * 2 * spread;
    _tmpB.copy(_dir).addScaledVector(_right, sx).addScaledVector(_up, sy).normalize();
    castPellet(game, def, _origin, _tmpB, tStart, _muzzlePos);
  }

  // Muzzle flash, light & shell casing
  state.flashTimer = 0.055;
  state.kickBack = Math.min(0.14, def.recoilP * 1.4);
  state.muzzleLight.position.copy(_muzzlePos);
  state.muzzleLight.intensity = 4.2;

  for (let i = 0; i < state.flashes.length; i++) {
    const f = state.flashes[i];
    if (f.parent && f.parent.visible) {
      f.visible = true;
      f.rotation.z = Math.random() * Math.PI * 2;
    }
  }
  if (game.api.spawnShellCasing) {
    game.api.spawnShellCasing(_muzzlePos, _right);
  }

  // Camera recoil & audio + NPC gunshot alert
  const aimMul = p.aiming ? 0.65 : 1.0;
  game.cam.recoilPitch += def.recoilP * aimMul;
  game.cam.recoilYaw += (Math.random() - 0.5) * 2 * def.recoilY * aimMul;
  game.cam.shake = Math.min(0.9, game.cam.shake + def.recoilP * 1.4);

  if (game.api.playSfx) game.api.playSfx(def.sfx);
  if (game.api.alertNPCs) game.api.alertNPCs(p.pos, def.id === 5 ? 65 : 42, 'gunshot');

  if (state.ammo[p.weaponSlot] <= 0) startReload(game);
}

export function updateWeapons(game, dt) {
  const p = game.player;
  if (state.cooldown > 0) state.cooldown = Math.max(0, state.cooldown - dt);

  // Release semi-auto trigger lock when button released
  if (!game.input.mouse.left && !game.input.touch.fire) {
    state.triggerLocked = false;
  }

  // Reload progression
  if (p.reloading) {
    const def = WEAPON_DEFS[p.weaponSlot];
    if (!def) {
      p.reloading = false;
    } else {
      state.reloadTimer -= dt;
      p.reloadProgress = Math.min(1, 1 - state.reloadTimer / def.reload);
      if (state.reloadTimer <= 0) {
        state.ammo[p.weaponSlot] = def.mag;
        p.reloading = false;
        p.reloadProgress = 0;
      }
    }
  }

  // Muzzle flash decay
  if (state.flashTimer > 0) {
    state.flashTimer -= dt;
    if (state.flashTimer <= 0) {
      state.muzzleLight.intensity = 0;
      for (let i = 0; i < state.flashes.length; i++) state.flashes[i].visible = false;
    }
  }

  // First-person weapon kickback & reload tilt animation
  state.kickBack = THREE.MathUtils.lerp(state.kickBack, 0, Math.min(1, dt * 16));
  const fpCur = state.fpMeshes[p.weaponSlot];
  if (fpCur) {
    fpCur.position.z = state.kickBack;
    fpCur.rotation.x = p.reloading
      ? Math.sin(p.reloadProgress * Math.PI) * -0.75
      : state.kickBack * 1.6;
    fpCur.rotation.z = p.reloading ? Math.sin(p.reloadProgress * Math.PI) * 0.45 : 0;
  }

  // Fade bullet tracers
  for (let i = 0; i < state.tracers.length; i++) {
    const tr = state.tracers[i];
    if (tr.life <= 0) continue;
    tr.life -= dt;
    if (tr.life <= 0) {
      tr.mesh.visible = false;
    } else {
      tr.mesh.material.opacity = (tr.life / tr.maxLife) * 0.88;
    }
  }
}
