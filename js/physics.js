import * as THREE from 'three';

const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
const _dummy = new THREE.Object3D();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _tmpV = new THREE.Vector3();

const MAX_DEBRIS = 45;
const MAX_PARTICLES = 220;
const MAX_DECALS = 90;
const MAX_SHELLS = 50;

let PHYS = null;

function makeBulletHoleTex() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 28);
  g.addColorStop(0, 'rgba(12,12,14,0.95)');
  g.addColorStop(0.45, 'rgba(30,30,34,0.85)');
  g.addColorStop(0.75, 'rgba(75,75,80,0.35)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addDestructibleSignsAndFences(game) {
  const { xs, zs } = game.world.roadGrid;
  const signs = [];
  const fences = [];

  // Street signs near intersections
  for (let ix = 1; ix < xs.length - 1; ix++) {
    for (let iz = 1; iz < zs.length - 1; iz++) {
      if ((ix + iz) % 2 !== 0) continue;
      signs.push({ x: xs[ix] - 9.2, z: zs[iz] + 9.2, ry: 0 });
    }
  }

  // Park & beach wooden/metal fence segments
  for (let z = -54; z <= 54; z += 6) {
    if (Math.abs(z) < 12) continue;
    fences.push({ x: -136, z, ry: Math.PI / 2 });
    fences.push({ x: -184, z, ry: Math.PI / 2 });
  }
  for (let x = -220; x <= 90; x += 12) {
    if (Math.abs(x) < 18) continue;
    fences.push({ x, z: 229, ry: 0 });
  }

  if (signs.length) {
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.08, 2.8, 6);
    const plateGeo = new THREE.OctagonGeometry ? new THREE.CylinderGeometry(0.42, 0.42, 0.06, 8) : new THREE.CylinderGeometry(0.42, 0.42, 0.06, 8);
    plateGeo.rotateX(Math.PI / 2);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x88919c, metalness: 0.65, roughness: 0.35 });
    const plateMat = new THREE.MeshStandardMaterial({ color: 0xd92b3a, roughness: 0.45, metalness: 0.2 });

    const sPoles = new THREE.InstancedMesh(poleGeo, poleMat, signs.length);
    const sPlates = new THREE.InstancedMesh(plateGeo, plateMat, signs.length);
    signs.forEach((s, i) => {
      _dummy.position.set(s.x, 1.45, s.z);
      _dummy.rotation.set(0, s.ry, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      sPoles.setMatrixAt(i, _dummy.matrix);
      _dummy.position.set(s.x, 2.75, s.z);
      _dummy.updateMatrix();
      sPlates.setMatrixAt(i, _dummy.matrix);

      game.world.props.push({
        type: 'sign', x: s.x, y: 0.1, z: s.z, radius: 0.42, height: 2.9,
        broken: false, instMesh: sPoles, instId: i, extraInst: sPlates, extraId: i, color: 0xd92b3a
      });
    });
    game.scene.add(sPoles, sPlates);
  }

  if (fences.length) {
    const fGeo = new THREE.BoxGeometry(4.8, 1.15, 0.18);
    const fMat = new THREE.MeshStandardMaterial({ color: 0x8c6844, roughness: 0.88 });
    const fInst = new THREE.InstancedMesh(fGeo, fMat, fences.length);
    fInst.castShadow = true;
    fInst.receiveShadow = true;
    fences.forEach((f, i) => {
      const y = game.api.getGroundHeight(f.x, f.z, false);
      _dummy.position.set(f.x, y + 0.6, f.z);
      _dummy.rotation.set(0, f.ry, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      fInst.setMatrixAt(i, _dummy.matrix);

      game.world.props.push({
        type: 'fence', x: f.x, y, z: f.z, radius: 1.5, height: 1.15, ry: f.ry,
        broken: false, instMesh: fInst, instId: i, color: 0x8c6844
      });
    });
    game.scene.add(fInst);
  }
}

function buildDebrisMesh(prop) {
  const mat = new THREE.MeshStandardMaterial({ color: prop.color || 0x555c66, roughness: 0.72, metalness: 0.25 });
  const grp = new THREE.Group();

  if (prop.type === 'palm') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, prop.height || 7.2, 6), mat);
    trunk.position.y = (prop.height || 7.2) * 0.5;
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(2.5, 2.0, 7),
      new THREE.MeshStandardMaterial({ color: 0x2c7d3b, roughness: 0.8 })
    );
    crown.position.y = prop.height || 7.2;
    grp.add(trunk, crown);
  } else if (prop.type === 'lamp' || prop.type === 'traffic_light') {
    const h = prop.height || 5.8;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, h, 6), mat);
    pole.position.y = h * 0.5;
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.28, 0.38),
      new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.5 })
    );
    head.position.set(-0.3, h, 0);
    grp.add(pole, head);
  } else if (prop.type === 'sign') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.7, 6), new THREE.MeshStandardMaterial({ color: 0x88919c, metalness: 0.6 }));
    pole.position.y = 1.35;
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 8), mat);
    plate.rotation.x = Math.PI / 2;
    plate.position.y = 2.65;
    grp.add(pole, plate);
  } else if (prop.type === 'fence') {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.1, 0.18), mat);
    plank.position.y = 0.55;
    grp.add(plank);
  } else if (prop.type === 'bench') {
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.62, 0.7), mat);
    b.position.y = 0.35;
    grp.add(b);
  } else if (prop.type === 'bin') {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.92, 7), mat);
    b.position.y = 0.46;
    grp.add(b);
  } else {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.5, 0.65), mat);
    box.position.y = 0.75;
    grp.add(box);
  }

  grp.position.set(prop.x, prop.y, prop.z);
  if (prop.ry) grp.rotation.y = prop.ry;
  return grp;
}

export function initPhysics(game) {
  const partGeo = new THREE.BoxGeometry(1, 1, 1);
  const decalGeo = new THREE.PlaneGeometry(0.18, 0.18);
  const decalMat = new THREE.MeshBasicMaterial({
    map: makeBulletHoleTex(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2
  });
  const shellGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.045, 5);
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xe3b848, metalness: 0.85, roughness: 0.25 });

  // Pre-allocate particle pool
  const particlePool = [];
  for (let i = 0; i < MAX_PARTICLES; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
    const mesh = new THREE.Mesh(partGeo, mat);
    mesh.visible = false;
    game.scene.add(mesh);
    particlePool.push({
      mesh, active: false, life: 0, maxLife: 1,
      vel: new THREE.Vector3(), gravity: 0, grow: 0, baseScale: 0.1
    });
  }

  // Pre-allocate bullet hole decals
  const decals = [];
  for (let i = 0; i < MAX_DECALS; i++) {
    const m = new THREE.Mesh(decalGeo, decalMat);
    m.visible = false;
    game.scene.add(m);
    decals.push({ mesh: m, parent: game.scene });
  }

  // Pre-allocate brass shell casings
  const shells = [];
  for (let i = 0; i < MAX_SHELLS; i++) {
    const m = new THREE.Mesh(shellGeo, shellMat);
    m.visible = false;
    game.scene.add(m);
    shells.push({ mesh: m, active: false, life: 0, vel: new THREE.Vector3(), spin: new THREE.Vector3() });
  }

  PHYS = {
    debris: [],
    particlePool,
    particleIdx: 0,
    decals,
    decalIdx: 0,
    shells,
    shellIdx: 0,
    fireballs: []
  };

  addDestructibleSignsAndFences(game);

  game.api.spawnSmoke = (pos, isFire) => spawnSmoke(game, pos, isFire);
  game.api.breakProp = (prop, impulse) => breakProp(game, prop, impulse);
  game.api.spawnGlassShards = (pos, count) => spawnGlassShards(game, pos, count);
}

function allocParticle(pos, vel, colorHex, scale, life, gravity, grow = 0) {
  if (!PHYS) return;
  const p = PHYS.particlePool[PHYS.particleIdx];
  PHYS.particleIdx = (PHYS.particleIdx + 1) % MAX_PARTICLES;
  p.active = true;
  p.life = life;
  p.maxLife = life;
  p.vel.copy(vel);
  p.gravity = gravity;
  p.grow = grow;
  p.baseScale = scale;
  p.mesh.position.copy(pos);
  p.mesh.scale.setScalar(scale);
  p.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
  p.mesh.material.color.setHex(colorHex);
  p.mesh.material.opacity = 1;
  p.mesh.visible = true;
}

export function spawnImpactSparks(game, pos, normal, count = 8) {
  const n = normal ? normal.clone().normalize() : new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < count; i++) {
    _tmpV.set(
      n.x + (Math.random() - 0.5) * 1.6,
      Math.max(0.2, n.y + Math.random() * 1.1),
      n.z + (Math.random() - 0.5) * 1.6
    ).multiplyScalar(3.5 + Math.random() * 6.5);
    const col = i % 2 === 0 ? 0xffdd55 : 0xff7722;
    allocParticle(pos, _tmpV, col, 0.09 + Math.random() * 0.06, 0.25 + Math.random() * 0.25, 18, -0.05);
  }
}

export function spawnGlassShards(game, pos, count = 10) {
  for (let i = 0; i < count; i++) {
    _tmpV.set((Math.random() - 0.5) * 6, 1.5 + Math.random() * 4, (Math.random() - 0.5) * 6);
    allocParticle(pos, _tmpV, i % 2 ? 0xcceeff : 0x88ccff, 0.11, 0.55 + Math.random() * 0.35, 19, 0);
  }
}

export function spawnSmoke(game, pos, isFire = false) {
  _tmpV.set((Math.random() - 0.5) * 1.2, 2.2 + Math.random() * 2.0, (Math.random() - 0.5) * 1.2);
  if (isFire) {
    allocParticle(pos, _tmpV, Math.random() < 0.5 ? 0xff6b1a : 0xffcc22, 0.42, 0.45 + Math.random() * 0.25, -1.2, 0.65);
  }
  _tmpV.set((Math.random() - 0.5) * 1.5, 1.8 + Math.random() * 1.6, (Math.random() - 0.5) * 1.5);
  allocParticle(pos, _tmpV, isFire ? 0x26282c : 0x626870, 0.45, 1.0 + Math.random() * 0.5, -0.8, 1.3);
}

export function spawnBulletHole(game, pos, normal, parent = null) {
  if (!PHYS) return;
  const d = PHYS.decals[PHYS.decalIdx];
  PHYS.decalIdx = (PHYS.decalIdx + 1) % MAX_DECALS;

  const targetParent = parent || game.scene;
  if (d.parent !== targetParent) {
    d.parent.remove(d.mesh);
    targetParent.add(d.mesh);
    d.parent = targetParent;
  }

  const n = normal ? normal.clone().normalize() : new THREE.Vector3(0, 1, 0);
  const worldPos = pos.clone().addScaledVector(n, 0.02);

  if (targetParent === game.scene) {
    d.mesh.position.copy(worldPos);
    _quat.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    d.mesh.quaternion.copy(_quat);
  } else {
    targetParent.worldToLocal(worldPos);
    d.mesh.position.copy(worldPos);
    const invQ = targetParent.getWorldQuaternion(new THREE.Quaternion()).invert();
    const localN = n.clone().applyQuaternion(invQ).normalize();
    _quat.setFromUnitVectors(new THREE.Vector3(0, 0, 1), localN);
    d.mesh.quaternion.copy(_quat);
  }
  d.mesh.rotateZ(Math.random() * Math.PI * 2);
  d.mesh.visible = true;
}

export function spawnShellCasing(game, pos, rightDir) {
  if (!PHYS) return;
  const s = PHYS.shells[PHYS.shellIdx];
  PHYS.shellIdx = (PHYS.shellIdx + 1) % MAX_SHELLS;
  s.active = true;
  s.life = 2.6;
  s.mesh.position.copy(pos);
  s.mesh.visible = true;
  s.vel.copy(rightDir).multiplyScalar(2.4 + Math.random() * 1.5);
  s.vel.y += 1.6 + Math.random() * 1.2;
  s.vel.x += (Math.random() - 0.5) * 0.8;
  s.vel.z += (Math.random() - 0.5) * 0.8;
  s.spin.set(12 + Math.random() * 14, 8 + Math.random() * 10, 10 + Math.random() * 12);
}

export function breakProp(game, prop, impulseVec) {
  if (!prop || prop.broken) return;
  prop.broken = true;

  // Hide original static visual
  if (prop.instMesh) {
    prop.instMesh.setMatrixAt(prop.instId, _zeroMat);
    prop.instMesh.instanceMatrix.needsUpdate = true;
  }
  if (prop.extraInst) {
    prop.extraInst.setMatrixAt(prop.extraId, _zeroMat);
    prop.extraInst.instanceMatrix.needsUpdate = true;
  }
  if (prop.mesh) {
    prop.mesh.visible = false;
  }

  // Spawn tumbling physical debris
  if (PHYS.debris.length >= MAX_DEBRIS) {
    const oldest = PHYS.debris.shift();
    game.scene.remove(oldest.mesh);
  }

  const mesh = buildDebrisMesh(prop);
  game.scene.add(mesh);

  const vel = impulseVec ? impulseVec.clone() : new THREE.Vector3((Math.random() - 0.5) * 6, 4, (Math.random() - 0.5) * 6);
  vel.y = Math.max(vel.y, 2.8 + Math.random() * 3.0);

  const axis = _tmpV.set(vel.z, 0, -vel.x);
  if (axis.lengthSq() < 0.01) axis.set(1, 0, 0);
  axis.normalize();

  PHYS.debris.push({
    mesh,
    vel,
    angVel: new THREE.Vector3(axis.x * 5.2, (Math.random() - 0.5) * 4, axis.z * 5.2),
    life: 9.0
  });

  const hitPos = new THREE.Vector3(prop.x, prop.y + 0.9, prop.z);
  spawnImpactSparks(game, hitPos, _up, 6);
  if (game.api.playSfx) game.api.playSfx(prop.type === 'lamp' ? 'glass' : 'crash');

  if (prop.explosive) {
    spawnExplosion(game, hitPos, 11.5);
  }
}

export function spawnExplosion(game, pos, radius = 10) {
  if (!PHYS) return;
  const center = pos.clone();

  // Expanding fireball + shockwave ring
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(1, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xff7b1c, transparent: true, opacity: 0.92 })
  );
  ball.position.copy(center).add(new THREE.Vector3(0, 1.1, 0));
  game.scene.add(ball);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 1.0, 20),
    new THREE.MeshBasicMaterial({ color: 0xffd275, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(center.x, center.y + 0.35, center.z);
  game.scene.add(ring);

  PHYS.fireballs.push({ ball, ring, life: 0.65, maxLife: 0.65, radius });

  // Burst of fiery sparks & dense black smoke
  for (let i = 0; i < 24; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 4 + Math.random() * 14;
    _tmpV.set(Math.cos(a) * spd, 3 + Math.random() * 11, Math.sin(a) * spd);
    allocParticle(ball.position, _tmpV, i % 3 === 0 ? 0xffdd55 : 0xff5511, 0.35 + Math.random() * 0.4, 0.55 + Math.random() * 0.4, 15, 0.6);
  }
  for (let i = 0; i < 14; i++) {
    _tmpV.set((Math.random() - 0.5) * 7, 3 + Math.random() * 6, (Math.random() - 0.5) * 7);
    allocParticle(ball.position, _tmpV, 0x222428, 0.75, 1.4 + Math.random() * 0.7, -1.2, 2.2);
  }

  // Camera shake & sound
  const camDist = game.camera.position.distanceTo(center);
  if (camDist < 95) {
    game.cam.shake = Math.min(1.4, game.cam.shake + (1 - camDist / 95) * 1.15);
  }
  if (game.api.playSfx) game.api.playSfx('explosion');
  if (game.api.alertNPCs) game.api.alertNPCs(center, 55, 'explosion');

  const rSq = radius * radius;

  // Blast NPCs
  for (let i = 0; i < game.npcs.length; i++) {
    const n = game.npcs[i];
    if (!n.active) continue;
    const d2 = n.pos.distanceToSquared(center);
    if (d2 < rSq && d2 > 0.001) {
      const d = Math.sqrt(d2);
      const factor = 1 - d / radius;
      const imp = n.pos.clone().sub(center).normalize().multiplyScalar(14 * factor);
      imp.y = 5 + 7 * factor;
      if (game.api.damageNPC) game.api.damageNPC(n, 'torso', 150 * factor, imp);
    }
  }

  // Chain-damage nearby vehicles
  for (let i = 0; i < game.vehicles.length; i++) {
    const v = game.vehicles[i];
    if (!v.active || v.destroyed) continue;
    const d2 = v.pos.distanceToSquared(center);
    if (d2 > 0.25 && d2 < rSq) {
      const factor = 1 - Math.sqrt(d2) / radius;
      if (game.api.damageVehicle) game.api.damageVehicle(v, 95 * factor, v.pos);
    }
  }

  // Blast player if caught close
  const pDist = game.player.pos.distanceTo(center);
  if (pDist < radius && !game.player.inVehicle && game.api.damagePlayer) {
    game.api.damagePlayer(Math.round(85 * (1 - pDist / radius)), center);
  }

  // Smash props inside blast radius (causes fuel pump chain reactions)
  const props = game.world.props;
  for (let i = 0; i < props.length; i++) {
    const pr = props[i];
    if (pr.broken) continue;
    const dx = pr.x - center.x, dz = pr.z - center.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > 0.1 && d2 < rSq) {
      const d = Math.sqrt(d2);
      const imp = new THREE.Vector3((dx / d) * 14, 7, (dz / d) * 14);
      breakProp(game, pr, imp);
    }
  }
}

export function updatePhysics(game, dt) {
  if (!PHYS) return;

  // Check moving vehicles hitting destructible street props
  const props = game.world.props;
  const vehicles = game.vehicles;
  for (let vi = 0; vi < vehicles.length; vi++) {
    const v = vehicles[vi];
    if (!v.active || Math.abs(v.speed) < 2.6) continue;
    if (!v.isPlayer && v.pos.distanceToSquared(game.player.pos) > 80 * 80) continue;

    const hitR = v.halfW + 0.45;
    for (let pi = 0; pi < props.length; pi++) {
      const pr = props[pi];
      if (pr.broken) continue;
      const dx = pr.x - v.pos.x;
      const dz = pr.z - v.pos.z;
      const rr = hitR + pr.radius;
      if (dx * dx + dz * dz < rr * rr) {
        const imp = v.vel.clone().multiplyScalar(0.85);
        imp.y = 3.2 + Math.abs(v.speed) * 0.22;
        breakProp(game, pr, imp);

        // Slight slowdown & camera feedback on player impact
        const heavy = pr.type === 'palm' || pr.type === 'lamp' || pr.type === 'traffic_light';
        v.speed *= heavy ? 0.78 : 0.92;
        if (v.isPlayer) {
          game.cam.shake = Math.min(1, game.cam.shake + (heavy ? 0.38 : 0.16));
          if (heavy && Math.abs(v.speed) > 12 && game.api.damageVehicle) {
            game.api.damageVehicle(v, 7, new THREE.Vector3(pr.x, v.pos.y + 0.8, pr.z));
          }
        }
      }
    }
  }

  // Update flying broken debris
  for (let i = PHYS.debris.length - 1; i >= 0; i--) {
    const d = PHYS.debris[i];
    d.life -= dt;
    if (d.life <= 0) {
      game.scene.remove(d.mesh);
      PHYS.debris.splice(i, 1);
      continue;
    }
    d.vel.y -= 20 * dt;
    d.mesh.position.addScaledVector(d.vel, dt);
    d.mesh.rotation.x += d.angVel.x * dt;
    d.mesh.rotation.y += d.angVel.y * dt;
    d.mesh.rotation.z += d.angVel.z * dt;

    const gy = Math.max(-0.8, game.api.getGroundHeight(d.mesh.position.x, d.mesh.position.z, false)) + 0.2;
    if (d.mesh.position.y < gy) {
      d.mesh.position.y = gy;
      if (Math.abs(d.vel.y) > 2.0) d.vel.y = -d.vel.y * 0.34;
      else d.vel.y = 0;
      d.vel.x *= Math.exp(-5.5 * dt);
      d.vel.z *= Math.exp(-5.5 * dt);
      d.angVel.multiplyScalar(Math.exp(-5.5 * dt));
    }
  }

  // Update explosion fireballs & shockwaves
  for (let i = PHYS.fireballs.length - 1; i >= 0; i--) {
    const f = PHYS.fireballs[i];
    f.life -= dt;
    if (f.life <= 0) {
      game.scene.remove(f.ball, f.ring);
      f.ball.geometry.dispose();
      f.ball.material.dispose();
      f.ring.geometry.dispose();
      f.ring.material.dispose();
      PHYS.fireballs.splice(i, 1);
      continue;
    }
    const t = 1 - f.life / f.maxLife;
    f.ball.scale.setScalar(1 + t * f.radius * 0.72);
    f.ball.material.opacity = (1 - t) * 0.9;
    f.ring.scale.setScalar(1 + t * f.radius * 1.15);
    f.ring.material.opacity = (1 - t) * 0.8;
  }

  // Update particles
  for (let i = 0; i < MAX_PARTICLES; i++) {
    const p = PHYS.particlePool[i];
    if (!p.active) continue;
    p.life -= dt;
    if (p.life <= 0) {
      p.active = false;
      p.mesh.visible = false;
      continue;
    }
    p.vel.y -= p.gravity * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    const t = 1 - p.life / p.maxLife;
    p.mesh.scale.setScalar(Math.max(0.02, p.baseScale + p.grow * t));
    p.mesh.material.opacity = 1 - t;
  }

  // Update ejected brass shell casings
  for (let i = 0; i < MAX_SHELLS; i++) {
    const s = PHYS.shells[i];
    if (!s.active) continue;
    s.life -= dt;
    if (s.life <= 0) {
      s.active = false;
      s.mesh.visible = false;
      continue;
    }
    s.vel.y -= 18 * dt;
    s.mesh.position.addScaledVector(s.vel, dt);
    s.mesh.rotation.x += s.spin.x * dt;
    s.mesh.rotation.y += s.spin.y * dt;
    const gy = game.api.getGroundHeight(s.mesh.position.x, s.mesh.position.z, false) + 0.02;
    if (s.mesh.position.y < gy) {
      s.mesh.position.y = gy;
      s.vel.y = -s.vel.y * 0.35;
      s.vel.x *= 0.65;
      s.vel.z *= 0.65;
      s.spin.multiplyScalar(0.5);
    }
  }
}
