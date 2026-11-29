import * as THREE from 'three';

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _pivot = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _tmpDir = new THREE.Vector3();
const _occludedSet = new Set();

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, t);
}

function segmentIntersectsAABB(ax, ay, az, bx, by, bz, rec, pad = 0.28) {
  const minX = rec.minX - pad, maxX = rec.maxX + pad;
  const minY = rec.minY - pad, maxY = rec.maxY + pad;
  const minZ = rec.minZ - pad, maxZ = rec.maxZ + pad;

  const dx = bx - ax, dy = by - ay, dz = bz - az;
  let tmin = 0, tmax = 1;

  if (Math.abs(dx) < 1e-6) {
    if (ax < minX || ax > maxX) return false;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - ax) * inv;
    let t2 = (maxX - ax) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }

  if (Math.abs(dy) < 1e-6) {
    if (ay < minY || ay > maxY) return false;
  } else {
    const inv = 1 / dy;
    let t1 = (minY - ay) * inv;
    let t2 = (maxY - ay) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }

  if (Math.abs(dz) < 1e-6) {
    if (az < minZ || az > maxZ) return false;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - az) * inv;
    let t2 = (maxZ - az) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }

  return tmax >= 0 && tmin <= 1;
}

function pushCameraOutsideBuildings(game, pos, margin = 0.65) {
  const cols = game.world.colliders;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      const minY = (c.minY ?? -2) - 0.2;
      const maxY = (c.maxY ?? 50) + margin;
      if (pos.y < minY || pos.y > maxY) continue;

      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const ox = c.hx + margin - Math.abs(dx);
      const oz = c.hz + margin - Math.abs(dz);
      if (ox > 0 && oz > 0) {
        const oy = maxY - pos.y;
        if (oy < ox && oy < oz && oy < 2.2) {
          pos.y = maxY + 0.05;
        } else if (ox < oz) {
          pos.x += dx >= 0 ? ox : -ox;
        } else {
          pos.z += dz >= 0 ? oz : -oz;
        }
      }
    }
  }
}

function updateBuildingOcclusion(game, fromPos, camPos) {
  if (!game.buildings?.setOccluded) return;
  _occludedSet.clear();

  const records = game.buildings.records;
  const minX = Math.min(fromPos.x, camPos.x) - 1.5;
  const maxX = Math.max(fromPos.x, camPos.x) + 1.5;
  const minZ = Math.min(fromPos.z, camPos.z) - 1.5;
  const maxZ = Math.max(fromPos.z, camPos.z) + 1.5;

  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    // Fast broad-phase reject
    if (rec.maxX < minX || rec.minX > maxX || rec.maxZ < minZ || rec.minZ > maxZ) continue;

    if (segmentIntersectsAABB(fromPos.x, fromPos.y, fromPos.z, camPos.x, camPos.y, camPos.z, rec, 0.45)) {
      _occludedSet.add(rec.id);
    }
  }

  game.buildings.setOccluded(_occludedSet);
}

export function initCamera(game) {
  const c = game.cam;
  c.yaw = 0;
  c.pitch = -0.22;
  c.distance = 6.2;
  c.targetDistance = 6.2;
  c.vehDistance = 8.4;
  c.mode = 'third';
  c.spectator = false;
  c.manualLookTimer = 0;
  c.smoothPos = new THREE.Vector3(0, 4.5, 25);
  c.initialized = false;
}

export function toggleCameraMode(game) {
  if (game.cam.spectator) return;
  game.cam.mode = game.cam.mode === 'third' ? 'first' : 'third';

  if (game.cam.mode === 'first') {
    if (game.buildings?.setOccluded) {
      _occludedSet.clear();
      game.buildings.setOccluded(_occludedSet);
    }
    if (!game.player.inVehicle && game.player.mesh) game.player.mesh.visible = false;
  } else {
    if (!game.player.inVehicle && game.player.mesh) game.player.mesh.visible = true;
  }

  if (game.api.showToast) {
    game.api.showToast(game.cam.mode === 'first' ? 'Вид: от первого лица' : 'Вид: от третьего лица');
  }
}

export function toggleSpectator(game) {
  const c = game.cam;
  c.spectator = !c.spectator;

  if (c.spectator) {
    c.specPos.copy(game.camera.position);
    c.specPos.y = Math.max(c.specPos.y, game.api.getGroundHeight(c.specPos.x, c.specPos.z, true) + 3.0);
    if (game.buildings?.setOccluded) {
      _occludedSet.clear();
      game.buildings.setOccluded(_occludedSet);
    }
    if (game.api.showToast) game.api.showToast('Режим наблюдателя включён (V — выход)');
  } else {
    c.initialized = false;
    if (game.api.showToast) game.api.showToast('Возврат к персонажу');
  }
}

function updateSpectator(game, dt) {
  const c = game.cam;
  const k = game.input.keys;
  const t = game.input.touch;

  if (game.input.mouse.wheel !== 0) {
    c.specSpeed = THREE.MathUtils.clamp(c.specSpeed - game.input.mouse.wheel * 6, 10, 180);
  }

  _euler.set(c.pitch, c.yaw, 0, 'YXZ');
  game.camera.quaternion.setFromEuler(_euler);
  _fwd.set(0, 0, -1).applyQuaternion(game.camera.quaternion);
  _right.set(1, 0, 0).applyQuaternion(game.camera.quaternion);

  const fwdIn = (k['KeyW'] || k['ArrowUp'] ? 1 : 0) - (k['KeyS'] || k['ArrowDown'] ? 1 : 0) - t.moveY;
  const sideIn = (k['KeyD'] || k['ArrowRight'] ? 1 : 0) - (k['KeyA'] || k['ArrowLeft'] ? 1 : 0) + t.moveX;
  const upIn = (k['Space'] || t.specUp ? 1 : 0) - (k['ControlLeft'] || k['ControlRight'] || k['KeyQ'] || t.specDown ? 1 : 0);

  const boost = (k['ShiftLeft'] || k['ShiftRight'] || t.specBoost) ? 2.4 : 1.0;
  const spd = c.specSpeed * boost * dt;

  c.specPos.addScaledVector(_fwd, fwdIn * spd);
  c.specPos.addScaledVector(_right, sideIn * spd);
  c.specPos.y += upIn * spd;

  // Clamp inside world rim and above terrain/water
  const r = Math.hypot(c.specPos.x, c.specPos.z);
  if (r > 540) {
    const s = 540 / r;
    c.specPos.x *= s;
    c.specPos.z *= s;
  }
  const minH = Math.max(-0.5, game.api.getGroundHeight(c.specPos.x, c.specPos.z, true) + 1.4);
  c.specPos.y = THREE.MathUtils.clamp(c.specPos.y, minH, 240);

  pushCameraOutsideBuildings(game, c.specPos, 0.9);
  game.camera.position.copy(c.specPos);
  c.targetFov = 72;
}

export function updateCamera(game, dt) {
  const c = game.cam;
  const p = game.player;
  const m = game.input.mouse;
  const t = game.input.touch;

  // Simultaneous camera rotation from mouse (PC) & right-screen swipe (mobile)
  const isSniperAim = p.aiming && p.weaponSlot === 5 && !p.inVehicle && !c.spectator;
  const sensScale = game.settings.sensitivity * (isSniperAim ? 0.32 : (p.aiming ? 0.62 : 1.0));
  const rawDx = m.dx * 0.0023 + t.lookDx * 0.0052;
  const rawDy = m.dy * 0.0023 + t.lookDy * 0.0052;

  if (Math.abs(rawDx) > 1e-5 || Math.abs(rawDy) > 1e-5) {
    c.yaw -= rawDx * sensScale;
    c.pitch -= rawDy * sensScale;
    c.manualLookTimer = 1.6;
  } else {
    c.manualLookTimer = Math.max(0, c.manualLookTimer - dt);
  }

  // Clamp vertical pitch
  const minPitch = c.spectator ? -1.45 : (c.mode === 'first' ? -1.28 : -1.15);
  const maxPitch = c.spectator ? 1.45 : (c.mode === 'first' ? 1.32 : 0.88);
  c.pitch = THREE.MathUtils.clamp(c.pitch, minPitch, maxPitch);

  // Decay recoil & camera shake
  c.recoilPitch = THREE.MathUtils.lerp(c.recoilPitch, 0, Math.min(1, dt * 11));
  c.recoilYaw = THREE.MathUtils.lerp(c.recoilYaw, 0, Math.min(1, dt * 11));
  c.shake = Math.max(0, c.shake - dt * 3.5);

  if (c.spectator) {
    updateSpectator(game, dt);
  } else {
    // Mouse wheel zoom
    if (m.wheel !== 0 && c.mode === 'third') {
      if (p.inVehicle) {
        c.vehDistance = THREE.MathUtils.clamp(c.vehDistance + m.wheel * 0.7, 5.2, 16.0);
      } else {
        c.targetDistance = THREE.MathUtils.clamp(c.targetDistance + m.wheel * 0.55, 2.6, 12.5);
      }
    }

    const veh = p.inVehicle;
    const effPitch = THREE.MathUtils.clamp(c.pitch + c.recoilPitch, -1.45, 1.45);
    const effYaw = c.yaw + c.recoilYaw;

    // Gentle auto-follow behind driving vehicle when user isn't orbiting manually
    if (veh && c.manualLookTimer <= 0 && Math.abs(veh.speed || 0) > 2.2) {
      const targetYaw = (veh.speed >= 0) ? veh.yaw : veh.yaw + Math.PI;
      c.yaw = lerpAngle(c.yaw, targetYaw, dt * (c.mode === 'first' ? 5.5 : 2.6));
      if (c.mode === 'third') c.pitch = THREE.MathUtils.lerp(c.pitch, -0.2, dt * 1.8);
    }

    _euler.set(effPitch, effYaw, 0, 'YXZ');
    _fwd.set(0, 0, -1).applyEuler(_euler).normalize();
    _right.set(1, 0, 0).applyEuler(_euler).normalize();

    if (c.mode === 'first') {
      if (veh) {
        // Driver eye position inside car cabin
        const seatLocal = _tmpDir.set(-0.36, veh.seatY ?? 1.28, -0.05);
        seatLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), veh.yaw);
        _desired.copy(veh.pos).add(seatLocal);
        c.targetFov = 74;
      } else {
        _desired.set(p.pos.x, p.pos.y + 1.66, p.pos.z);
        c.targetFov = isSniperAim ? 20 : (p.aiming ? 46 : 70);
      }
      game.camera.position.copy(_desired);
      game.camera.quaternion.setFromEuler(_euler);
    } else {
      // Third-person camera (on foot or in vehicle)
      let dist = veh ? c.vehDistance : c.targetDistance;
      let shoulder = 0.35;

      if (veh) {
        _pivot.set(veh.pos.x, veh.pos.y + (veh.camHeight ?? 1.65), veh.pos.z);
        shoulder = 0;
        const spdRatio = Math.min(1, Math.abs(veh.speed || 0) / 42);
        c.targetFov = 65 + spdRatio * 12;
      } else {
        _pivot.set(p.pos.x, p.pos.y + 1.52, p.pos.z);
        if (p.aiming) {
          dist = isSniperAim ? 0.65 : 2.25;
          shoulder = isSniperAim ? 0.0 : 0.62;
          c.targetFov = isSniperAim ? 18 : 44;
        } else {
          c.targetFov = 65;
        }
      }

      c.distance = THREE.MathUtils.lerp(c.distance, dist, Math.min(1, dt * 10));

      _desired.copy(_pivot)
        .addScaledVector(_fwd, -c.distance)
        .addScaledVector(_right, shoulder);

      // Keep camera strictly above terrain/water and outside building interiors
      const groundH = Math.max(-0.7, game.api.getGroundHeight(_desired.x, _desired.z, true) + 0.55);
      if (_desired.y < groundH) _desired.y = groundH;

      pushCameraOutsideBuildings(game, _desired, 0.65);

      if (!c.initialized) {
        c.smoothPos.copy(_desired);
        c.initialized = true;
      } else {
        const followRate = p.aiming ? 22 : (veh ? 14 : 16);
        c.smoothPos.lerp(_desired, Math.min(1, dt * followRate));
      }

      // Re-clamp smoothPos above ground so interpolation never dips underneath
      const sGround = Math.max(-0.7, game.api.getGroundHeight(c.smoothPos.x, c.smoothPos.z, true) + 0.45);
      if (c.smoothPos.y < sGround) c.smoothPos.y = sGround;

      game.camera.position.copy(c.smoothPos);

      // Look point straight down the crosshair ray for accurate aiming
      _lookAt.copy(_pivot)
        .addScaledVector(_right, shoulder)
        .addScaledVector(_fwd, 28);
      game.camera.lookAt(_lookAt);

      // Make any building blocking the camera-to-player line semi-transparent
      updateBuildingOcclusion(game, _pivot, game.camera.position);
    }
  }

  // Apply subtle impact / explosion shake
  if (c.shake > 0.001) {
    const s = c.shake * 0.28;
    game.camera.position.x += (Math.random() - 0.5) * s;
    game.camera.position.y += (Math.random() - 0.5) * s;
    game.camera.position.z += (Math.random() - 0.5) * s;
  }

  // Smooth FOV transitions (sprint / high-speed driving / ADS / sniper)
  if (Math.abs(game.camera.fov - c.targetFov) > 0.05) {
    game.camera.fov = THREE.MathUtils.lerp(game.camera.fov, c.targetFov, Math.min(1, dt * 12));
    game.camera.updateProjectionMatrix();
  }

  // Consume per-frame input deltas
  m.dx = 0;
  m.dy = 0;
  m.wheel = 0;
  t.lookDx = 0;
  t.lookDy = 0;
}
