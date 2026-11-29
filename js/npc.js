import * as THREE from 'three';
import { createHumanRig, OUTFIT_PRESETS } from './player.js';

const MAX_NPCS = 300;
const SIDEWALK_OFF = 8.8;
const DETAIL_DIST_SQ = 58 * 58;

const _dummy = new THREE.Object3D();
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
const _col = new THREE.Color();

function pickSidewalkSpawn(game, idx) {
  const { xs, zs } = game.world.roadGrid;
  const axis = idx % 2 === 0 ? 'z' : 'x';
  const dir = idx % 4 < 2 ? 1 : -1;
  const side = idx % 3 === 0 ? 1 : -1;
  let x, z, roadCoord;

  if (axis === 'z') {
    roadCoord = xs[1 + (idx % (xs.length - 2))];
    x = roadCoord + side * SIDEWALK_OFF;
    z = zs[0] + 8 + ((idx * 29) % (zs[zs.length - 1] - zs[0] - 16));
  } else {
    roadCoord = zs[1 + (idx % (zs.length - 2))];
    z = roadCoord + side * SIDEWALK_OFF;
    x = xs[0] + 8 + ((idx * 37) % (xs[xs.length - 1] - xs[0] - 16));
  }
  const yaw = axis === 'z' ? (dir > 0 ? Math.PI : 0) : (dir > 0 ? -Math.PI / 2 : Math.PI / 2);
  return { x, z, axis, dir, side, roadCoord, yaw };
}

function buildDistantInstancedMeshes(game) {
  const torsoGeo = new THREE.CapsuleGeometry(0.19, 0.44, 5, 10);
  const headGeo = new THREE.SphereGeometry(0.145, 10, 8);
  const legGeo = new THREE.CapsuleGeometry(0.075, 0.56, 4, 8);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.04 });

  const torso = new THREE.InstancedMesh(torsoGeo, mat, MAX_NPCS);
  const head = new THREE.InstancedMesh(headGeo, mat, MAX_NPCS);
  const legL = new THREE.InstancedMesh(legGeo, mat, MAX_NPCS);
  const legR = new THREE.InstancedMesh(legGeo, mat, MAX_NPCS);

  torso.frustumCulled = false;
  head.frustumCulled = false;
  legL.frustumCulled = false;
  legR.frustumCulled = false;
  torso.castShadow = true;

  for (let i = 0; i < MAX_NPCS; i++) {
    torso.setMatrixAt(i, _zeroMat);
    head.setMatrixAt(i, _zeroMat);
    legL.setMatrixAt(i, _zeroMat);
    legR.setMatrixAt(i, _zeroMat);
  }
  game.scene.add(torso, head, legL, legR);
  return { torso, head, legL, legR };
}

function buildDetailRigPool(game) {
  const pool = [];
  const aniso = game.maxAnisotropy || 4;
  // 4 detailed humanoid rigs per outfit (32 civilian rigs) + 6 police rigs
  for (let i = 0; i < OUTFIT_PRESETS.length * 4; i++) {
    const outfitIndex = i % OUTFIT_PRESETS.length;
    const rig = createHumanRig({ outfitIndex, anisotropy: aniso });
    rig.root.visible = false;
    game.scene.add(rig.root);
    pool.push({ rig, outfitIndex, isPolice: false, owner: null });
  }
  for (let i = 0; i < 6; i++) {
    const rig = createHumanRig({ outfitIndex: 4, skin: '#ecc09c', hairCol: '#1b1d22', anisotropy: aniso });
    // Add subtle police badge & dark navy visor cap accent
    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.055, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xffd147, metalness: 0.85, roughness: 0.25 })
    );
    badge.position.set(0.11, 0.34, -0.175);
    rig.parts.torso.add(badge);
    rig.root.visible = false;
    game.scene.add(rig.root);
    pool.push({ rig, outfitIndex: 4, isPolice: true, owner: null });
  }
  return pool;
}

function acquireRig(game, npc) {
  if (npc.rigEntry) return npc.rigEntry;
  const pool = game.npcSys.pool;
  let best = null;
  for (let i = 0; i < pool.length; i++) {
    const e = pool[i];
    if (e.owner) continue;
    if (e.isPolice === npc.isPolice) {
      if (!npc.isPolice && e.outfitIndex === npc.outfitIndex) { best = e; break; }
      if (!best) best = e;
    }
  }
  if (!best) return null;
  best.owner = npc;
  npc.rigEntry = best;
  best.rig.root.scale.setScalar(npc.scale);
  best.rig.root.visible = true;
  return best;
}

function releaseRig(npc) {
  if (!npc.rigEntry) return;
  npc.rigEntry.rig.root.visible = false;
  npc.rigEntry.rig.root.rotation.set(0, 0, 0);
  npc.rigEntry.owner = null;
  npc.rigEntry = null;
}

function pushOutBuildings(game, pos) {
  const cols = game.world.colliders;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (pos.y > (c.maxY ?? 50) - 0.2) continue;
    const dx = pos.x - c.x, dz = pos.z - c.z;
    const ox = c.hx + 0.45 - Math.abs(dx);
    const oz = c.hz + 0.45 - Math.abs(dz);
    if (ox > 0 && oz > 0) {
      if (ox < oz) pos.x += dx >= 0 ? ox : -ox;
      else pos.z += dz >= 0 ? oz : -oz;
    }
  }
}

function respawnNPC(game, npc) {
  releaseRig(npc);
  const sp = pickSidewalkSpawn(game, npc.id + Math.floor(Math.random() * 50));
  npc.pos.set(sp.x, Math.max(0.1, game.api.getGroundHeight(sp.x, sp.z, false)), sp.z);
  npc.vel.set(0, 0, 0);
  npc.yaw = sp.yaw;
  npc.axis = sp.axis;
  npc.dir = sp.dir;
  npc.side = sp.side;
  npc.roadCoord = sp.roadCoord;
  npc.hp = npc.isPolice ? 120 : 100;
  npc.alive = true;
  npc.ragdoll = false;
  npc.ragTimer = 0;
  npc.ragRotX = 0;
  npc.ragRotZ = 0;
  npc.state = npc.defaultState;
  npc.stateTimer = 4 + Math.random() * 10;
  npc.armed = npc.isPolice;
}

export function initNPCs(game) {
  const inst = buildDistantInstancedMeshes(game);
  const pool = buildDetailRigPool(game);
  game.npcSys = { inst, pool };
  game.npcs = [];

  const benches = game.world.benches || [];

  for (let i = 0; i < MAX_NPCS; i++) {
    const isPolice = i < 6;
    const outfitIndex = isPolice ? 4 : (i % OUTFIT_PRESETS.length);
    const preset = OUTFIT_PRESETS[outfitIndex];
    const sp = pickSidewalkSpawn(game, i);

    let state = 'walk';
    let x = sp.x, z = sp.z, yaw = sp.yaw;

    if (!isPolice && i >= 6 && i < 6 + benches.length && i % 2 === 0) {
      const b = benches[(i - 6) % benches.length];
      x = b.x; z = b.z; yaw = b.ry;
      state = 'sit';
    } else if (!isPolice && i % 11 === 0) {
      state = 'jog';
    } else if (!isPolice && i % 9 === 0) {
      state = 'talk';
    }

    const scale = 0.90 + ((i * 17) % 21) * 0.01;
    const npc = {
      id: i,
      isPolice,
      armed: isPolice,
      outfitIndex,
      scale,
      radius: 0.42 * scale,
      height: 1.78 * scale,
      pos: new THREE.Vector3(x, Math.max(0.1, game.api.getGroundHeight(x, z, false)), z),
      vel: new THREE.Vector3(),
      yaw,
      axis: sp.axis,
      dir: sp.dir,
      side: sp.side,
      roadCoord: sp.roadCoord,
      walkSpeed: state === 'jog' ? 4.4 : 1.55 + (i % 5) * 0.18,
      hp: isPolice ? 120 : 100,
      alive: true,
      active: true,
      state,
      defaultState: state,
      stateTimer: 3 + (i % 9),
      phase: (i * 0.7) % 6.28,
      fireCooldown: 0.8,
      threatPos: new THREE.Vector3(),
      // Ragdoll fields
      ragdoll: false,
      ragZone: 'torso',
      ragTimer: 0,
      ragRotX: 0,
      ragRotZ: 0,
      ragSpinX: 0,
      ragSpinZ: 0,
      rigEntry: null
    };

    // Set per-instance colors matching preset for seamless LOD
    _col.set(preset.top); inst.torso.setColorAt(i, _col);
    _col.set(preset.skin); inst.head.setColorAt(i, _col);
    _col.set(preset.pants); inst.legL.setColorAt(i, _col); inst.legR.setColorAt(i, _col);

    game.npcs.push(npc);
  }
  inst.torso.instanceColor.needsUpdate = true;
  inst.head.instanceColor.needsUpdate = true;
  inst.legL.instanceColor.needsUpdate = true;
  inst.legR.instanceColor.needsUpdate = true;

  setNPCCount(game, game.settings.npcCount);

  game.api.damageNPC = (npc, zone, dmg, impulse) => damageNPC(game, npc, zone, dmg, impulse);
  game.api.spawnEjectedDriver = (pos, armed, isPol) => spawnEjectedDriver(game, pos, armed, isPol);
}

export function setNPCCount(game, count) {
  const target = Math.max(15, Math.min(MAX_NPCS, count));
  for (let i = 0; i < game.npcs.length; i++) {
    const n = game.npcs[i];
    n.active = n.isPolice || i < target;
    if (!n.active) releaseRig(n);
  }
}

export function damageNPC(game, npc, zone, dmg, impulseVec) {
  if (!npc || !npc.active) return;

  const mult = zone === 'head' ? 3.5 : zone === 'legs' ? 0.65 : 1.0;
  npc.hp -= dmg * mult;
  npc.ragZone = zone;

  // Ensure full articulated humanoid rig is attached for visible ragdoll reaction
  acquireRig(game, npc);

  if (!npc.ragdoll) {
    npc.ragdoll = true;
    npc.ragTimer = npc.hp <= 0 ? 10.0 : 2.6;
    npc.ragRotX = 0;
    npc.ragRotZ = 0;
  }

  const imp = impulseVec ? impulseVec.clone() : new THREE.Vector3(0, 2, 0);
  if (zone === 'head') {
    npc.hp = 0;
    npc.alive = false;
    npc.vel.copy(imp).multiplyScalar(0.35);
    npc.vel.y = Math.max(npc.vel.y, 1.1);
    npc.ragSpinX = -4.5;
    npc.ragSpinZ = (Math.random() - 0.5) * 4;
  } else if (zone === 'legs') {
    // Trips knees-first forward/down
    npc.vel.copy(imp).multiplyScalar(0.45);
    npc.vel.y = Math.max(npc.vel.y, 1.6);
    npc.ragSpinX = 6.2;
    npc.ragSpinZ = (Math.random() - 0.5) * 3;
    if (npc.hp <= 0) npc.alive = false;
  } else {
    // Torso / car impact knockback
    npc.vel.copy(imp);
    npc.vel.y = Math.max(npc.vel.y, 2.4);
    npc.ragSpinX = -5.8;
    npc.ragSpinZ = (Math.random() - 0.5) * 6;
    if (npc.hp <= 0) npc.alive = false;
  }

  if (game.api.playSfx) game.api.playSfx('hit');
  alertNPCs(game, npc.pos, 26, 'gunshot');
  if (!npc.alive && game.api.addWanted) game.api.addWanted(npc.isPolice ? 2 : 1);
}

export function alertNPCs(game, pos, radius, source) {
  const rSq = radius * radius;
  for (let i = 0; i < game.npcs.length; i++) {
    const n = game.npcs[i];
    if (!n.active || !n.alive || n.ragdoll) continue;
    const dx = n.pos.x - pos.x, dz = n.pos.z - pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > rSq) continue;

    if (n.isPolice && (source === 'gunshot' || game.player.wantedLevel > 0)) {
      n.state = 'combat';
      n.stateTimer = 25;
      continue;
    }

    n.threatPos.copy(pos);
    if (source === 'gunshot' || source === 'explosion') {
      n.state = (n.id % 5 === 0 && d2 > 64) ? 'hide' : 'flee';
      n.stateTimer = 8 + (n.id % 5);
    } else if (source === 'crash' || source === 'alarm') {
      n.state = (n.id % 3 === 0) ? 'gawk' : 'flee';
      n.stateTimer = 5 + (n.id % 4);
    } else if (source === 'horn' && d2 < 80) {
      n.state = 'flee';
      n.stateTimer = 2.5;
    }
  }
}

export function spawnPoliceBackup(game, level) {
  const p = game.player.pos;
  const needed = Math.min(6, level + 1);
  let assigned = 0;
  for (let i = 0; i < game.npcs.length && assigned < needed; i++) {
    const n = game.npcs[i];
    if (!n.isPolice) continue;
    if (!n.alive || n.ragdoll || n.pos.distanceTo(p) > 130) {
      respawnNPC(game, n);
      const ang = (assigned / needed) * Math.PI * 2 + Math.random() * 0.6;
      const dist = 36 + Math.random() * 18;
      n.pos.set(p.x + Math.cos(ang) * dist, 0.12, p.z + Math.sin(ang) * dist);
      n.pos.y = Math.max(0.1, game.api.getGroundHeight(n.pos.x, n.pos.z, false));
      pushOutBuildings(game, n.pos);
    }
    n.active = true;
    n.state = 'combat';
    n.armed = true;
    n.stateTimer = 35;
    assigned++;
  }
}

function spawnEjectedDriver(game, pos, armed, isPol) {
  // Reuse a distant civilian NPC for the ejected driver
  let pick = null, bestD = -1;
  for (let i = 6; i < game.npcs.length; i++) {
    const n = game.npcs[i];
    if (!n.active || n.ragdoll) continue;
    const d = n.pos.distanceToSquared(pos);
    if (d > bestD) { bestD = d; pick = n; }
  }
  if (!pick) return;
  releaseRig(pick);
  pick.pos.copy(pos);
  pick.hp = 90;
  pick.alive = true;
  pick.armed = armed || isPol;
  pick.threatPos.copy(game.player.pos);

  // Brief tumble out of car, then either fight back or flee
  const away = pos.clone().sub(game.player.pos).setY(0).normalize().multiplyScalar(4.2);
  away.y = 2.0;
  pick.ragdoll = true;
  pick.ragZone = 'torso';
  pick.ragTimer = 1.3;
  pick.vel.copy(away);
  pick.ragSpinX = -4;
  pick.ragSpinZ = 3;
  pick.state = pick.armed ? 'combat' : 'flee';
  pick.stateTimer = 16;
  acquireRig(game, pick);
}

function animateDetailedRig(npc, dt, speed) {
  const { root, parts } = npc.rigEntry.rig;
  root.position.copy(npc.pos);

  if (npc.ragdoll) {
    root.position.y += 0.22;
    root.rotation.set(npc.ragRotX, npc.yaw, npc.ragRotZ);
    const flail = Math.min(1, npc.vel.length() * 0.25);
    const w = Math.sin(npc.phase * 3.5) * flail;
    if (npc.ragZone === 'legs') {
      parts.legL.rotation.x = -1.2 + w * 0.4;
      parts.shinL.rotation.x = 1.4;
      parts.legR.rotation.x = -0.9 - w * 0.4;
      parts.shinR.rotation.x = 1.2;
    } else {
      parts.legL.rotation.x = 0.35 + w * 0.6;
      parts.legR.rotation.x = -0.35 - w * 0.6;
      parts.shinL.rotation.x = 0.4;
      parts.shinR.rotation.x = 0.5;
    }
    parts.armL.rotation.set(1.9 + w, 0, 0.55);
    parts.armR.rotation.set(1.6 - w, 0, -0.55);
    parts.pelvis.position.y = 0.82;
    return;
  }

  root.rotation.set(0, npc.yaw, 0);

  if (npc.state === 'sit') {
    parts.pelvis.position.y = 0.58;
    parts.torso.rotation.x = -0.08;
    parts.legL.rotation.x = 1.42; parts.shinL.rotation.x = -1.42;
    parts.legR.rotation.x = 1.38; parts.shinR.rotation.x = -1.38;
    parts.armL.rotation.set(0.35, 0, 0.08);
    parts.armR.rotation.set(0.35, 0, -0.08);
    return;
  }

  if (npc.state === 'hide') {
    parts.pelvis.position.y = 0.55;
    parts.torso.rotation.x = 0.55;
    parts.legL.rotation.x = 1.1; parts.shinL.rotation.x = -1.7;
    parts.legR.rotation.x = 1.1; parts.shinR.rotation.x = -1.7;
    parts.armL.rotation.set(2.3, 0, 0.35);
    parts.armR.rotation.set(2.3, 0, -0.35);
    return;
  }

  const moving = speed > 0.25;
  npc.phase += dt * (moving ? (4.8 + speed * 1.4) : 2.2);
  const swing = moving ? Math.sin(npc.phase) * Math.min(0.95, speed * 0.17) : 0;

  parts.pelvis.position.y = 0.94 + (moving ? Math.abs(Math.cos(npc.phase)) * 0.045 : 0);
  parts.torso.rotation.x = moving ? Math.min(0.14, speed * 0.02) : 0;
  parts.legL.rotation.x = swing;
  parts.legR.rotation.x = -swing;
  parts.shinL.rotation.x = Math.max(0, -swing) * 0.7;
  parts.shinR.rotation.x = Math.max(0, swing) * 0.7;

  if (npc.state === 'combat') {
    parts.armR.rotation.set(1.52, -0.1, 0);
    parts.forearmR.rotation.set(0.1, 0, 0);
    parts.armL.rotation.set(-swing * 0.5, 0, 0.08);
  } else if (npc.state === 'talk') {
    parts.armR.rotation.set(0.65 + Math.sin(npc.phase * 1.6) * 0.32, 0, -0.15);
    parts.armL.rotation.set(0.35 + Math.cos(npc.phase * 1.3) * 0.2, 0, 0.12);
  } else if (npc.state === 'flee') {
    parts.armL.rotation.set(1.75 + swing * 0.4, 0, 0.25);
    parts.armR.rotation.set(1.75 - swing * 0.4, 0, -0.25);
  } else {
    parts.armL.rotation.set(-swing * 0.8, 0, 0.06);
    parts.armR.rotation.set(swing * 0.8, 0, -0.06);
    parts.forearmL.rotation.set(-0.15, 0, 0);
    parts.forearmR.rotation.set(-0.15, 0, 0);
  }
}

export function updateNPCs(game, dt) {
  const p = game.player;
  const focus = game.cam.spectator ? game.cam.specPos : (p.inVehicle ? p.inVehicle.pos : p.pos);
  const drawSq = (game.settings.drawDistance + 20) ** 2;
  const { xs, zs } = game.world.roadGrid;
  const { inst } = game.npcSys;

  for (let i = 0; i < game.npcs.length; i++) {
    const n = game.npcs[i];
    if (!n.active) {
      inst.torso.setMatrixAt(i, _zeroMat);
      inst.head.setMatrixAt(i, _zeroMat);
      inst.legL.setMatrixAt(i, _zeroMat);
      inst.legR.setMatrixAt(i, _zeroMat);
      continue;
    }

    const dSq = (n.pos.x - focus.x) ** 2 + (n.pos.z - focus.z) ** 2;
    const inRange = dSq < drawSq;

    // Ragdoll physics step
    if (n.ragdoll) {
      n.ragTimer -= dt;
      n.phase += dt * 4;
      n.vel.y -= 20 * dt;
      n.pos.addScaledVector(n.vel, dt);

      const gy = Math.max(-0.8, game.api.getGroundHeight(n.pos.x, n.pos.z, false));
      if (n.pos.y <= gy) {
        n.pos.y = gy;
        if (Math.abs(n.vel.y) > 2.2) n.vel.y = -n.vel.y * 0.26;
        else n.vel.y = 0;
        n.vel.x *= Math.exp(-6.5 * dt);
        n.vel.z *= Math.exp(-6.5 * dt);
        n.ragSpinX *= Math.exp(-7 * dt);
        n.ragSpinZ *= Math.exp(-7 * dt);
      }

      const targetX = n.ragZone === 'legs' ? Math.PI * 0.48 : -Math.PI * 0.48;
      n.ragRotX = THREE.MathUtils.lerp(n.ragRotX + n.ragSpinX * dt, targetX, Math.min(1, dt * 4.5));
      n.ragRotZ = THREE.MathUtils.clamp(n.ragRotZ + n.ragSpinZ * dt, -0.75, 0.75);
      pushOutBuildings(game, n.pos);

      if (n.ragTimer <= 0) {
        if (!n.alive) {
          respawnNPC(game, n);
        } else {
          // Recover from non-lethal knockdown
          n.ragdoll = false;
          n.ragRotX = 0;
          n.ragRotZ = 0;
          n.state = n.armed ? 'combat' : 'flee';
          n.stateTimer = 10;
        }
      }
    } else if (inRange || n.isPolice) {
      // AI Behavior state machine
      let moveSpd = 0;

      if (n.state === 'combat') {
        if (n.isPolice && p.wantedLevel === 0) {
          n.state = 'walk';
        } else {
          const dx = p.pos.x - n.pos.x, dz = p.pos.z - n.pos.z;
          const dist = Math.hypot(dx, dz);
          n.yaw = Math.atan2(-dx, -dz);
          if (dist > 20) {
            moveSpd = 4.9;
            n.pos.x += (dx / dist) * moveSpd * dt;
            n.pos.z += (dz / dist) * moveSpd * dt;
            pushOutBuildings(game, n.pos);
          }
          n.fireCooldown -= dt;
          if (dist < 42 && n.fireCooldown <= 0 && p.alive && !game.cam.spectator) {
            n.fireCooldown = 0.85 + Math.random() * 0.65;
            if (game.api.playSfx) game.api.playSfx('pistol');
            const hitChance = Math.max(0.15, 0.55 - dist * 0.01);
            if (Math.random() < hitChance && game.api.damagePlayer) {
              game.api.damagePlayer(n.isPolice ? 9 : 6, n.pos);
            }
          }
          n.stateTimer -= dt;
          if (n.stateTimer <= 0 && !n.isPolice) n.state = 'flee';
        }
      } else if (n.state === 'flee') {
        const dx = n.pos.x - n.threatPos.x, dz = n.pos.z - n.threatPos.z;
        const d = Math.hypot(dx, dz) || 1;
        n.yaw = Math.atan2(-dx, -dz);
        moveSpd = 5.4;
        n.pos.x += (dx / d) * moveSpd * dt;
        n.pos.z += (dz / d) * moveSpd * dt;
        pushOutBuildings(game, n.pos);
        n.stateTimer -= dt;
        if (n.stateTimer <= 0) n.state = 'walk';
      } else if (n.state === 'hide' || n.state === 'gawk') {
        const dx = n.threatPos.x - n.pos.x, dz = n.threatPos.z - n.pos.z;
        n.yaw = Math.atan2(-dx, -dz);
        n.stateTimer -= dt;
        if (n.stateTimer <= 0) n.state = 'walk';
      } else if (n.state === 'walk' || n.state === 'jog') {
        // Check traffic light before stepping into crosswalk
        const arr = n.axis === 'z' ? zs : xs;
        const coord = n.axis === 'z' ? n.pos.z : n.pos.x;
        const redCross = (n.axis === 'z' && game.world.trafficPhase === 1) || (n.axis === 'x' && game.world.trafficPhase === 0);
        let waitLight = false;
        for (let k = 0; k < arr.length; k++) {
          const ahead = (arr[k] - coord) * n.dir;
          if (redCross && ahead > 7.5 && ahead < 10.5) { waitLight = true; break; }
          if (Math.abs(ahead) < 0.8 && Math.random() < 0.04) {
            n.dir *= -1;
            break;
          }
        }
        if (!waitLight) {
          moveSpd = n.walkSpeed;
          if (n.axis === 'z') {
            n.pos.z += n.dir * moveSpd * dt;
            if (n.pos.z > zs[zs.length - 1] - 4 || n.pos.z < zs[0] + 4) n.dir *= -1;
            n.yaw = n.dir > 0 ? Math.PI : 0;
          } else {
            n.pos.x += n.dir * moveSpd * dt;
            if (n.pos.x > xs[xs.length - 1] - 4 || n.pos.x < xs[0] + 4) n.dir *= -1;
            n.yaw = n.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
          }
        }
      }

      n.pos.y = Math.max(0.1, game.api.getGroundHeight(n.pos.x, n.pos.z, false));
      n._lastSpd = moveSpd;

      // Vehicle hit detection (only near player/focus for speed)
      if (dSq < DETAIL_DIST_SQ * 1.4) {
        for (let vi = 0; vi < game.vehicles.length; vi++) {
          const v = game.vehicles[vi];
          if (!v.active || Math.abs(v.speed) < 3.6) continue;
          const dx = n.pos.x - v.pos.x, dz = n.pos.z - v.pos.z;
          const hitR = v.halfW + 0.65;
          if (dx * dx + dz * dz < hitR * hitR) {
            const spd = Math.abs(v.speed);
            const imp = v.vel.clone().multiplyScalar(0.85);
            imp.y = Math.min(9.5, 2.5 + spd * 0.24);
            damageNPC(game, n, 'torso', spd > 9 ? 120 : 45, imp);
            if (v.isPlayer && game.api.addWanted) game.api.addWanted(1);
            break;
          }
        }
      }
    }

    // LOD switch: detailed articulated human rig nearby, lightweight InstancedMesh afar
    const wantDetail = inRange && (dSq < DETAIL_DIST_SQ || n.ragdoll || n.state === 'combat');
    if (wantDetail) acquireRig(game, n);
    else releaseRig(n);

    if (n.rigEntry) {
      animateDetailedRig(n, dt, n._lastSpd || 0);
      inst.torso.setMatrixAt(i, _zeroMat);
      inst.head.setMatrixAt(i, _zeroMat);
      inst.legL.setMatrixAt(i, _zeroMat);
      inst.legR.setMatrixAt(i, _zeroMat);
    } else if (inRange) {
      const sc = n.scale;
      const sitOff = n.state === 'sit' ? -0.32 : 0;
      const swing = (n._lastSpd || 0) > 0.2 ? Math.sin(game.elapsed * 7 + n.phase) * 0.45 : 0;
      _dummy.position.set(n.pos.x, n.pos.y + (1.16 + sitOff) * sc, n.pos.z);
      _dummy.rotation.set(0, n.yaw, 0);
      _dummy.scale.set(sc, sc, sc);
      _dummy.updateMatrix();
      inst.torso.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(n.pos.x, n.pos.y + (1.66 + sitOff) * sc, n.pos.z);
      _dummy.updateMatrix();
      inst.head.setMatrixAt(i, _dummy.matrix);

      const rx = Math.cos(n.yaw) * 0.11 * sc, rz = -Math.sin(n.yaw) * 0.11 * sc;
      _dummy.position.set(n.pos.x - rx, n.pos.y + (0.45 + sitOff * 0.4) * sc, n.pos.z - rz);
      _dummy.rotation.set(swing, n.yaw, 0);
      _dummy.updateMatrix();
      inst.legL.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(n.pos.x + rx, n.pos.y + (0.45 + sitOff * 0.4) * sc, n.pos.z + rz);
      _dummy.rotation.set(-swing, n.yaw, 0);
      _dummy.updateMatrix();
      inst.legR.setMatrixAt(i, _dummy.matrix);
    } else {
      inst.torso.setMatrixAt(i, _zeroMat);
      inst.head.setMatrixAt(i, _zeroMat);
      inst.legL.setMatrixAt(i, _zeroMat);
      inst.legR.setMatrixAt(i, _zeroMat);
    }
  }

  inst.torso.instanceMatrix.needsUpdate = true;
  inst.head.instanceMatrix.needsUpdate = true;
  inst.legL.instanceMatrix.needsUpdate = true;
  inst.legR.instanceMatrix.needsUpdate = true;
}
