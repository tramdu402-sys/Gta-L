import * as THREE from 'three';

const VEHICLE_SPECS = {
  sedan:  { name: 'Седан',    w: 1.92, h: 1.42, l: 4.35, cabL: 2.2, cabZ: 0.15, maxSpd: 34, accel: 17, hp: 110, seatY: 1.15, camH: 1.65, colors: [0xd9433b, 0x2c6db8, 0xd8dce3, 0x272b33, 0x2e8555, 0x8b5a2b, 0x5c4d7d] },
  sports: { name: 'Спорткар', w: 2.02, h: 1.22, l: 4.45, cabL: 1.9, cabZ: 0.28, maxSpd: 48, accel: 27, hp: 95,  seatY: 1.00, camH: 1.50, colors: [0xff3b2f, 0xff8800, 0x00b4ff, 0xf2e830, 0x9b2eff, 0xf0f4f8] },
  pickup: { name: 'Пикап',    w: 2.06, h: 1.68, l: 4.95, cabL: 1.85, cabZ: -0.45, maxSpd: 32, accel: 15, hp: 150, seatY: 1.38, camH: 1.85, colors: [0x2f5a3f, 0x8c362c, 0x3b4859, 0xd4c8b0, 0x22252a] },
  van:    { name: 'Фургон',   w: 2.12, h: 2.10, l: 5.10, cabL: 4.1, cabZ: 0.25, maxSpd: 28, accel: 12, hp: 165, seatY: 1.50, camH: 2.20, colors: [0xe6e9ee, 0x3a526e, 0x6b6f75, 0xc78f32] },
  bus:    { name: 'Автобус',  w: 2.48, h: 2.85, l: 9.20, cabL: 8.6, cabZ: 0.0,  maxSpd: 22, accel: 8.5, hp: 280, seatY: 1.85, camH: 2.95, colors: [0x2a69a8, 0xd99626, 0x2f7d65] },
  taxi:   { name: 'Такси',    w: 1.94, h: 1.44, l: 4.40, cabL: 2.25, cabZ: 0.15, maxSpd: 35, accel: 18, hp: 115, seatY: 1.16, camH: 1.65, colors: [0xf2b705] },
  police: { name: 'Полиция',  w: 1.98, h: 1.46, l: 4.55, cabL: 2.25, cabZ: 0.15, maxSpd: 44, accel: 23, hp: 160, seatY: 1.18, camH: 1.68, colors: [0x141820] }
};

export const RADIO_NAMES = ['Выкл', 'Palm FM (Синтвейв)', 'Sunset Beats (Хип-хоп)', 'Coastline Lo-Fi', 'Nightdrive Electro'];

const TYPE_WEIGHTS = ['sedan', 'sedan', 'sedan', 'sports', 'pickup', 'pickup', 'van', 'taxi', 'taxi', 'bus', 'police'];
const LANE_OFFSET = 3.45;
const SHARED = {};

function initSharedAssets() {
  if (SHARED.ready) return;
  SHARED.box = new THREE.BoxGeometry(1, 1, 1);
  SHARED.wheel = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12);
  SHARED.wheel.rotateZ(Math.PI / 2);
  SHARED.rim = new THREE.CylinderGeometry(0.22, 0.22, 0.30, 8);
  SHARED.rim.rotateZ(Math.PI / 2);

  SHARED.tireMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.88 });
  SHARED.rimMat = new THREE.MeshStandardMaterial({ color: 0xc8cfd8, metalness: 0.78, roughness: 0.25 });
  SHARED.glassMat = new THREE.MeshStandardMaterial({ color: 0x162432, metalness: 0.65, roughness: 0.16, transparent: true, opacity: 0.82 });
  SHARED.trimMat = new THREE.MeshStandardMaterial({ color: 0x1d2128, roughness: 0.6, metalness: 0.35 });
  SHARED.whiteMat = new THREE.MeshStandardMaterial({ color: 0xf0f3f7, roughness: 0.45, metalness: 0.2 });
  SHARED.taxiSignMat = new THREE.MeshStandardMaterial({ color: 0xffd53d, emissive: 0xffb700, emissiveIntensity: 0.9 });
  SHARED.headMatDay = new THREE.MeshStandardMaterial({ color: 0xfff7dc, emissive: 0xffeeb5, emissiveIntensity: 0.25 });
  SHARED.headMatNight = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1c4, emissiveIntensity: 2.6 });
  SHARED.tailMatIdle = new THREE.MeshStandardMaterial({ color: 0x991820, emissive: 0xaa111a, emissiveIntensity: 0.4 });
  SHARED.tailMatBrake = new THREE.MeshStandardMaterial({ color: 0xff2230, emissive: 0xff1c28, emissiveIntensity: 2.8 });
  SHARED.sirenRed = new THREE.MeshStandardMaterial({ color: 0xff2233, emissive: 0xff1a2b, emissiveIntensity: 0.2 });
  SHARED.sirenBlue = new THREE.MeshStandardMaterial({ color: 0x2288ff, emissive: 0x1b7cff, emissiveIntensity: 0.2 });
  SHARED.ready = true;
}

function buildVehicleMesh(type, colorHex) {
  initSharedAssets();
  const s = VEHICLE_SPECS[type];
  const root = new THREE.Group();
  const bodyGrp = new THREE.Group();
  root.add(bodyGrp);

  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.34, metalness: 0.48 });
  const lowerH = type === 'bus' ? 1.15 : type === 'van' ? 0.92 : 0.66;
  const wheelY = type === 'bus' ? 0.46 : 0.38;

  // Main chassis lower body
  const chassis = new THREE.Mesh(SHARED.box, bodyMat);
  chassis.scale.set(s.w, lowerH, s.l);
  chassis.position.y = wheelY + lowerH * 0.5;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGrp.add(chassis);

  // Police white doors accent
  if (type === 'police') {
    const door = new THREE.Mesh(SHARED.box, SHARED.whiteMat);
    door.scale.set(s.w + 0.02, lowerH * 0.92, s.l * 0.44);
    door.position.y = wheelY + lowerH * 0.5;
    bodyGrp.add(door);
  }

  // Front & rear bumpers + grille
  for (const dir of [-1, 1]) {
    const bmp = new THREE.Mesh(SHARED.box, SHARED.trimMat);
    bmp.scale.set(s.w * 0.96, 0.24, 0.22);
    bmp.position.set(0, wheelY + 0.14, dir * (s.l * 0.5 + 0.04));
    bodyGrp.add(bmp);
  }

  // Cabin + windows
  const cabH = s.h - lowerH;
  const cabW = s.w * (type === 'bus' ? 0.96 : 0.86);
  const cabY = wheelY + lowerH + cabH * 0.5 - 0.04;
  const cab = new THREE.Mesh(SHARED.box, type === 'police' ? SHARED.whiteMat : bodyMat);
  cab.scale.set(cabW, cabH, s.cabL);
  cab.position.set(0, cabY, s.cabZ);
  cab.castShadow = true;
  bodyGrp.add(cab);

  const glass = new THREE.Mesh(SHARED.box, SHARED.glassMat);
  glass.scale.set(cabW + 0.03, cabH * 0.66, s.cabL + 0.03);
  glass.position.set(0, cabY + cabH * 0.04, s.cabZ);
  bodyGrp.add(glass);

  // Pickup truck bed interior
  if (type === 'pickup') {
    const bed = new THREE.Mesh(SHARED.box, SHARED.trimMat);
    bed.scale.set(s.w * 0.84, 0.12, s.l * 0.36);
    bed.position.set(0, wheelY + lowerH - 0.02, s.l * 0.27);
    bodyGrp.add(bed);
  }

  // Sports car rear spoiler
  if (type === 'sports') {
    const wing = new THREE.Mesh(SHARED.box, SHARED.trimMat);
    wing.scale.set(s.w * 0.92, 0.08, 0.34);
    wing.position.set(0, wheelY + lowerH + 0.22, s.l * 0.44);
    bodyGrp.add(wing);
  }

  // Roof accessories (taxi sign / police lightbar)
  let sirenL = null, sirenR = null;
  if (type === 'taxi') {
    const sign = new THREE.Mesh(SHARED.box, SHARED.taxiSignMat);
    sign.scale.set(0.55, 0.20, 0.24);
    sign.position.set(0, wheelY + s.h + 0.06, s.cabZ - 0.1);
    bodyGrp.add(sign);
  } else if (type === 'police') {
    sirenL = new THREE.Mesh(SHARED.box, SHARED.sirenRed.clone());
    sirenL.scale.set(0.52, 0.16, 0.24);
    sirenL.position.set(-0.28, wheelY + s.h + 0.06, s.cabZ);
    sirenR = new THREE.Mesh(SHARED.box, SHARED.sirenBlue.clone());
    sirenR.scale.set(0.52, 0.16, 0.24);
    sirenR.position.set(0.28, wheelY + s.h + 0.06, s.cabZ);
    bodyGrp.add(sirenL, sirenR);
  }

  // Headlights (-Z front) & brake lights (+Z rear)
  const headlights = [];
  const taillamps = [];
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(SHARED.box, SHARED.headMatDay);
    hl.scale.set(0.34, 0.18, 0.08);
    hl.position.set(sx * (s.w * 0.34), wheelY + lowerH * 0.56, -s.l * 0.5 - 0.02);
    bodyGrp.add(hl);
    headlights.push(hl);

    const tl = new THREE.Mesh(SHARED.box, SHARED.tailMatIdle);
    tl.scale.set(0.36, 0.18, 0.08);
    tl.position.set(sx * (s.w * 0.34), wheelY + lowerH * 0.56, s.l * 0.5 + 0.02);
    bodyGrp.add(tl);
    taillamps.push(tl);
  }

  // 4 rotating wheels (front 2 have steering pivots)
  const wheels = [];
  const frontPivots = [];
  const wx = s.w * 0.48;
  const wzF = -s.l * 0.32;
  const wzR = s.l * 0.31;
  const wScale = type === 'bus' ? 1.2 : 1.0;

  for (const [x, z, isFront] of [[-wx, wzF, true], [wx, wzF, true], [-wx, wzR, false], [wx, wzR, false]]) {
    const piv = new THREE.Group();
    piv.position.set(x, wheelY, z);
    const spin = new THREE.Group();
    const tire = new THREE.Mesh(SHARED.wheel, SHARED.tireMat);
    const rim = new THREE.Mesh(SHARED.rim, SHARED.rimMat);
    tire.scale.setScalar(wScale);
    rim.scale.setScalar(wScale);
    spin.add(tire, rim);
    piv.add(spin);
    root.add(piv);
    wheels.push(spin);
    if (isFront) frontPivots.push(piv);
  }

  return { root, bodyGrp, bodyMat, chassis, cab, glass, wheels, frontPivots, headlights, taillamps, sirenL, sirenR };
}

function getLanePos(axis, dir, roadVal) {
  if (axis === 'z') return { x: roadVal - dir * LANE_OFFSET, z: 0 };
  return { x: 0, z: roadVal + dir * LANE_OFFSET };
}

function yawFromAxisDir(axis, dir) {
  // Forward in local vehicle space is -Z -> world forward = (-sin(yaw), 0, -cos(yaw))
  if (axis === 'z') return dir > 0 ? Math.PI : 0;
  return dir > 0 ? -Math.PI / 2 : Math.PI / 2;
}

function createVehicle(game, idx, parked = false) {
  const type = parked && idx % 9 === 0 ? 'sports' : TYPE_WEIGHTS[idx % TYPE_WEIGHTS.length];
  const spec = VEHICLE_SPECS[type];
  const colorHex = spec.colors[idx % spec.colors.length];
  const visual = buildVehicleMesh(type, colorHex);
  game.scene.add(visual.root);

  const { xs, zs } = game.world.roadGrid;
  let x = 0, z = 0, yaw = 0, axis = 'z', dir = 1, roadIdx = 4;

  if (parked) {
    const onX = idx % 2 === 0;
    if (onX) {
      const rx = xs[1 + (idx % (xs.length - 2))];
      const side = idx % 4 < 2 ? 1 : -1;
      x = rx + side * 6.0;
      z = zs[idx % (zs.length - 1)] + 16 + (idx * 13 % 32);
      yaw = side > 0 ? 0 : Math.PI;
    } else {
      const rz = zs[1 + (idx % (zs.length - 2))];
      const side = idx % 4 < 2 ? 1 : -1;
      z = rz + side * 6.0;
      x = xs[idx % (xs.length - 1)] + 16 + (idx * 17 % 32);
      yaw = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    }
  } else {
    axis = idx % 2 === 0 ? 'z' : 'x';
    dir = idx % 4 < 2 ? 1 : -1;
    if (axis === 'z') {
      roadIdx = 1 + (idx % (xs.length - 2));
      const rx = xs[roadIdx];
      x = rx - dir * LANE_OFFSET;
      z = zs[0] + 10 + ((idx * 37) % (zs[zs.length - 1] - zs[0] - 20));
    } else {
      roadIdx = 1 + (idx % (zs.length - 2));
      const rz = zs[roadIdx];
      z = rz + dir * LANE_OFFSET;
      x = xs[0] + 10 + ((idx * 41) % (xs[xs.length - 1] - xs[0] - 20));
    }
    yaw = yawFromAxisDir(axis, dir);
  }

  const y = game.api.getGroundHeight(x, z, false);
  const v = {
    id: idx,
    type,
    name: spec.name,
    spec,
    visual,
    mesh: visual.root,
    pos: new THREE.Vector3(x, y, z),
    vel: new THREE.Vector3(),
    yaw,
    speed: 0,
    steer: 0,
    latVel: 0,
    halfW: spec.w * 0.5,
    halfL: spec.l * 0.5,
    radius: Math.hypot(spec.w, spec.l) * 0.42,
    seatY: spec.seatY,
    camHeight: spec.camH,
    hp: spec.hp,
    maxHp: spec.hp,
    destroyed: false,
    smokeTimer: 0,
    parked,
    locked: parked ? (idx % 5 !== 0) : false,
    hasDriver: !parked,
    driverArmed: type === 'police' || (idx % 6 === 0),
    isPlayer: false,
    active: true,
    alarmTimer: 0,
    braking: false,
    // Traffic AI state
    axis,
    dir,
    roadIdx,
    targetSpeed: 10 + (idx % 6) * 1.4,
    turnCooldown: 1.5
  };

  visual.root.position.copy(v.pos);
  visual.root.rotation.y = v.yaw;
  return v;
}

export function initVehicles(game) {
  game.vehicles = [];
  const total = 240;
  for (let i = 0; i < total; i++) {
    const parked = i % 4 === 0;
    const v = createVehicle(game, i, parked);
    game.vehicles.push(v);
  }
  setVehicleCount(game, game.settings.vehicleCount);
  game.api.damageVehicle = (v, dmg, hitPos) => damageVehicle(game, v, dmg, hitPos);
}

export function setVehicleCount(game, count) {
  const target = Math.max(10, Math.min(game.vehicles.length, count));
  for (let i = 0; i < game.vehicles.length; i++) {
    const v = game.vehicles[i];
    const keep = v.isPlayer || i < target;
    v.active = keep;
    v.mesh.visible = keep;
  }
}

export function damageVehicle(game, v, amount, hitPos = null) {
  if (!v || v.destroyed) return;
  v.hp = Math.max(0, v.hp - amount);

  // Visual denting & deformation of body/cab
  const dmgRatio = 1 - v.hp / v.maxHp;
  v.visual.chassis.rotation.z = (dmgRatio * 0.08) * (v.id % 2 ? 1 : -1);
  v.visual.chassis.scale.z = v.spec.l * (1 - dmgRatio * 0.08);
  v.visual.bodyMat.roughness = 0.34 + dmgRatio * 0.55;
  if (dmgRatio > 0.45) v.visual.glass.visible = false;

  if (hitPos && game.api.spawnImpactSparks) {
    game.api.spawnImpactSparks(hitPos, new THREE.Vector3(0, 1, 0), 6);
  }

  if (v.hp <= 0) {
    v.destroyed = true;
    v.hasDriver = false;
    v.speed = 0;
    v.visual.bodyMat.color.setHex(0x222326);
    v.visual.cab.rotation.z = 0.07;
    if (game.api.spawnExplosion) game.api.spawnExplosion(v.pos, 9.5);
    if (v.isPlayer) {
      game.api.damagePlayer(100);
    } else if (game.player.pos.distanceTo(v.pos) < 8) {
      game.api.damagePlayer(65, v.pos);
    }
  }
}

function enterVehicle(game, v) {
  const p = game.player;
  p.inVehicle = v;
  p.hacking = null;
  p.aiming = false;
  v.isPlayer = true;
  v.parked = false;
  v.locked = false;
  v.hasDriver = true;
  if (p.mesh) p.mesh.visible = false;
  if (game.api.playSfx) game.api.playSfx('door');
  if (game.api.setRadioStation) game.api.setRadioStation(game.settings.radioStation);
  if (game.api.showToast) game.api.showToast(`${v.name} — WASD газ/руль, Space ручник, E выйти`);
}

export function exitVehicle(game) {
  const p = game.player;
  const v = p.inVehicle;
  if (!v) return;
  v.isPlayer = false;
  v.hasDriver = false;
  v.parked = true;
  v.braking = true;

  // Step out on left door side
  const sideX = -Math.cos(v.yaw) * (v.halfW + 1.1);
  const sideZ = Math.sin(v.yaw) * (v.halfW + 1.1);
  p.pos.set(v.pos.x + sideX, v.pos.y + 0.1, v.pos.z + sideZ);
  p.vel.set(v.vel.x * 0.35, 0, v.vel.z * 0.35);
  p.inVehicle = null;
  if (p.mesh) p.mesh.visible = game.cam.mode !== 'first';
  if (game.api.playSfx) game.api.playSfx('door');
  if (game.api.setRadioStation) game.api.setRadioStation(0);
}

export function tryEjectDriver(game, autoEnter = false) {
  const v = game.nearbyVehicle;
  if (!v || v.destroyed || !v.hasDriver) return;
  v.hasDriver = false;
  v.parked = true;
  v.speed *= 0.2;
  v.locked = false;

  const ejectPos = v.pos.clone().add(new THREE.Vector3(-Math.cos(v.yaw) * (v.halfW + 1.3), 0.2, Math.sin(v.yaw) * (v.halfW + 1.3)));
  if (game.api.spawnEjectedDriver) {
    game.api.spawnEjectedDriver(ejectPos, v.driverArmed, v.type === 'police');
  }
  if (game.api.playSfx) game.api.playSfx('hit');
  if (game.api.addWanted) game.api.addWanted(v.type === 'police' ? 2 : 1);
  if (game.api.showToast) {
    game.api.showToast(v.driverArmed ? 'Водитель выброшен — он вооружён!' : 'Водитель выброшен из машины!');
  }
  if (autoEnter) enterVehicle(game, v);
}

export function tryEnterOrHack(game) {
  const p = game.player;
  const v = game.nearbyVehicle;
  if (!v || v.destroyed || p.hacking) return;

  if (v.hasDriver) {
    tryEjectDriver(game, true);
    return;
  }
  if (v.locked) {
    p.hacking = { vehicle: v, progress: 0, duration: 1.5 };
    if (game.api.playSfx) game.api.playSfx('lockpick');
    if (game.api.showToast) game.api.showToast('Взлом замка...');
    return;
  }
  enterVehicle(game, v);
}

export function cycleRadio(game) {
  game.settings.radioStation = (Number(game.settings.radioStation) + 1) % RADIO_NAMES.length;
  if (game.api.setRadioStation) game.api.setRadioStation(game.settings.radioStation);
  if (game.api.showToast) game.api.showToast(`Радио: ${RADIO_NAMES[game.settings.radioStation]}`);
}

export function honkHorn(game, v) {
  if (!v) return;
  if (game.api.playSfx) game.api.playSfx(v.type === 'bus' ? 'horn_deep' : 'horn');
  if (game.api.alertNPCs) game.api.alertNPCs(v.pos, 16, 'horn');
}

function resolveCarBuildingCollisions(game, v) {
  const cols = game.world.colliders;
  const rad = Math.max(v.halfW, v.halfL * 0.72);
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (v.pos.y > (c.maxY ?? 50) - 0.3) continue;
    const dx = v.pos.x - c.x;
    const dz = v.pos.z - c.z;
    const ox = c.hx + rad - Math.abs(dx);
    const oz = c.hz + rad - Math.abs(dz);
    if (ox > 0 && oz > 0) {
      if (ox < oz) v.pos.x += dx >= 0 ? ox : -ox;
      else v.pos.z += dz >= 0 ? oz : -oz;

      const impact = Math.abs(v.speed);
      if (impact > 9) {
        damageVehicle(game, v, (impact - 7) * 1.45, v.pos);
        if (v.isPlayer) {
          game.cam.shake = Math.min(1, impact / 28);
          if (game.api.playSfx) game.api.playSfx('crash');
        }
      }
      v.speed *= -0.32;
      v.latVel *= 0.4;
    }
  }
}

function updatePlayerVehicle(game, v, dt) {
  const k = game.input.keys;
  const t = game.input.touch;
  const throttle = (k['KeyW'] || k['ArrowUp'] || t.gas ? 1 : 0) - (k['KeyS'] || k['ArrowDown'] || t.brake ? 1 : 0);
  const steerIn = (k['KeyA'] || k['ArrowLeft'] || t.left ? 1 : 0) - (k['KeyD'] || k['ArrowRight'] || t.right ? 1 : 0);
  const handbrake = !!(k['Space'] || t.handbrake);

  v.braking = (throttle < 0 && v.speed > 1.5) || handbrake;

  // Acceleration, braking & drag
  if (throttle > 0) {
    v.speed += v.spec.accel * dt;
  } else if (throttle < 0) {
    v.speed += (v.speed > 0.5 ? -32 : -v.spec.accel * 0.55) * dt;
  } else {
    v.speed *= Math.exp(-1.4 * dt);
  }
  if (handbrake) v.speed *= Math.exp(-3.6 * dt);
  v.speed = THREE.MathUtils.clamp(v.speed, -14, v.spec.maxSpd);

  // Steering & drift physics
  const speedFactor = Math.min(1, Math.abs(v.speed) / 6.5);
  const maxSteer = handbrake ? 0.62 : 0.44;
  v.steer = THREE.MathUtils.lerp(v.steer, steerIn * maxSteer, Math.min(1, dt * 9));

  const dirSign = v.speed >= -0.2 ? 1 : -1;
  const turnRate = v.steer * (handbrake ? 3.5 : 2.55) * speedFactor * dirSign;
  v.yaw += turnRate * dt;

  // Lateral slip (drift tail-out on handbrake or wet roads)
  const grip = handbrake ? 1.8 : (game.world.wetness > 0.4 ? 5.2 : 8.5);
  v.latVel += -turnRate * Math.abs(v.speed) * (handbrake ? 0.36 : 0.12) * dt;
  v.latVel *= Math.exp(-grip * dt);

  const fwdX = -Math.sin(v.yaw), fwdZ = -Math.cos(v.yaw);
  const rgtX = Math.cos(v.yaw), rgtZ = -Math.sin(v.yaw);

  v.vel.x = fwdX * v.speed + rgtX * v.latVel;
  v.vel.z = fwdZ * v.speed + rgtZ * v.latVel;

  v.pos.x += v.vel.x * dt;
  v.pos.z += v.vel.z * dt;

  // Keep on island (prevent sinking into deep ocean)
  const rim = Math.hypot(v.pos.x, v.pos.z);
  if (rim > 455) {
    const s = 455 / rim;
    v.pos.x *= s;
    v.pos.z *= s;
    v.speed *= -0.3;
  }
  const gh = game.api.getGroundHeight(v.pos.x, v.pos.z, true);
  if (gh < -0.95) {
    v.pos.x -= v.vel.x * dt * 1.6;
    v.pos.z -= v.vel.z * dt * 1.6;
    v.speed *= -0.4;
  } else {
    v.pos.y = THREE.MathUtils.lerp(v.pos.y, gh, Math.min(1, dt * 14));
  }

  resolveCarBuildingCollisions(game, v);

  // Sync player position to car
  game.player.pos.copy(v.pos);
  game.player.yaw = v.yaw;

  // Suspension body roll & pitch
  v.visual.bodyGrp.rotation.z = THREE.MathUtils.lerp(v.visual.bodyGrp.rotation.z, v.steer * Math.min(1, Math.abs(v.speed) / 25) * 0.08, dt * 8);
  v.visual.bodyGrp.rotation.x = THREE.MathUtils.lerp(v.visual.bodyGrp.rotation.x, -throttle * 0.035 + (v.braking ? 0.045 : 0), dt * 8);
}

function updateTrafficAI(game, v, dt, playerPos) {
  const { xs, zs } = game.world.roadGrid;

  // Police pursuit behavior when player has wanted stars
  if (v.type === 'police' && game.player.wantedLevel > 0 && v.pos.distanceTo(playerPos) < 175) {
    const dx = playerPos.x - v.pos.x;
    const dz = playerPos.z - v.pos.z;
    const dist = Math.hypot(dx, dz);
    const targetYaw = Math.atan2(-dx, -dz);
    let diff = ((targetYaw - v.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    v.steer = THREE.MathUtils.clamp(diff, -0.5, 0.5);
    v.yaw += v.steer * 2.8 * dt;
    const wantSpd = dist > 11 ? 26 + game.player.wantedLevel * 3 : 4;
    v.speed = THREE.MathUtils.lerp(v.speed, wantSpd, dt * 2.5);
    v.braking = dist <= 11;
    v.vel.x = -Math.sin(v.yaw) * v.speed;
    v.vel.z = -Math.cos(v.yaw) * v.speed;
    v.pos.x += v.vel.x * dt;
    v.pos.z += v.vel.z * dt;
    v.pos.y = Math.max(0.12, game.api.getGroundHeight(v.pos.x, v.pos.z, false));
    resolveCarBuildingCollisions(game, v);
    return;
  }

  let desired = v.targetSpeed;
  v.turnCooldown = Math.max(0, v.turnCooldown - dt);

  // Stop at red lights before intersections
  const fwdX = v.axis === 'x' ? v.dir : 0;
  const fwdZ = v.axis === 'z' ? v.dir : 0;
  const redLight = (v.axis === 'z' && game.world.trafficPhase === 1) || (v.axis === 'x' && game.world.trafficPhase === 0);

  const checkArr = v.axis === 'z' ? zs : xs;
  const coord = v.axis === 'z' ? v.pos.z : v.pos.x;

  for (let i = 0; i < checkArr.length; i++) {
    const ic = checkArr[i];
    const distAhead = (ic - coord) * v.dir;
    if (redLight && distAhead > 8 && distAhead < 17) {
      desired = 0;
      break;
    }
    // Intersection turning / boundary turnaround
    if (v.turnCooldown <= 0 && Math.abs(distAhead) < 2.2) {
      const atEdge = (v.dir > 0 && i === checkArr.length - 1) || (v.dir < 0 && i === 0);
      if (atEdge || Math.random() < 0.28) {
        const newAxis = v.axis === 'z' ? 'x' : 'z';
        const candDirs = [];
        const newRoadIdx = i;
        const currRoadCoord = (v.axis === 'z' ? xs : zs)[v.roadIdx];
        const minB = newAxis === 'x' ? xs[0] : zs[0];
        const maxB = newAxis === 'x' ? xs[xs.length - 1] : zs[zs.length - 1];
        if (currRoadCoord < maxB - 10) candDirs.push(1);
        if (currRoadCoord > minB + 10) candDirs.push(-1);
        if (candDirs.length) {
          v.axis = newAxis;
          v.roadIdx = newRoadIdx;
          v.dir = candDirs[Math.floor(Math.random() * candDirs.length)];
          v.turnCooldown = 2.4;
        } else {
          v.dir *= -1;
          v.turnCooldown = 2.4;
        }
      } else {
        v.turnCooldown = 1.6;
      }
      break;
    }
  }

  // Brake for any vehicle directly ahead in the same lane
  if (desired > 0) {
    for (let j = 0; j < game.vehicles.length; j++) {
      const o = game.vehicles[j];
      if (o === v || !o.active) continue;
      const dx = o.pos.x - v.pos.x;
      const dz = o.pos.z - v.pos.z;
      const ahead = dx * fwdX + dz * fwdZ;
      if (ahead > 2.5 && ahead < v.halfL + o.halfL + 9.5) {
        const side = Math.abs(dx * -fwdZ + dz * fwdX);
        if (side < 2.5) {
          desired = Math.min(desired, Math.max(0, (ahead - v.halfL - o.halfL - 2.5) * 1.4));
        }
      }
    }
  }

  v.braking = desired < v.speed - 1.5;
  v.speed = THREE.MathUtils.lerp(v.speed, desired, dt * (v.braking ? 5.5 : 2.2));

  const targetYaw = yawFromAxisDir(v.axis, v.dir);
  let diff = ((targetYaw - v.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  v.yaw += diff * Math.min(1, dt * 6.5);
  v.steer = THREE.MathUtils.clamp(diff, -0.45, 0.45);

  v.vel.x = -Math.sin(v.yaw) * v.speed;
  v.vel.z = -Math.cos(v.yaw) * v.speed;
  v.pos.x += v.vel.x * dt;
  v.pos.z += v.vel.z * dt;

  // Gently align back to lane center
  const roadCoord = (v.axis === 'z' ? xs : zs)[v.roadIdx];
  const lane = getLanePos(v.axis, v.dir, roadCoord);
  if (v.axis === 'z') v.pos.x = THREE.MathUtils.lerp(v.pos.x, lane.x, dt * 3.5);
  else v.pos.z = THREE.MathUtils.lerp(v.pos.z, lane.z, dt * 3.5);
  v.pos.y = 0.14;
}

export function updateVehicles(game, dt) {
  const p = game.player;
  const focus = game.cam.spectator ? game.cam.specPos : (p.inVehicle ? p.inVehicle.pos : p.pos);
  const drawDistSq = (game.settings.drawDistance + 40) ** 2;
  const isNight = game.world.nightFactor > 0.28;

  // Update lockpicking progress
  if (p.hacking) {
    p.hacking.progress += dt / p.hacking.duration;
    if (p.hacking.progress >= 1) {
      const targetV = p.hacking.vehicle;
      targetV.locked = false;
      targetV.visual.glass.visible = false;
      if (game.api.playSfx) game.api.playSfx('glass');
      if (Math.random() < 0.65) {
        targetV.alarmTimer = 6.5;
        if (game.api.alertNPCs) game.api.alertNPCs(targetV.pos, 22, 'alarm');
        if (game.api.addWanted && Math.random() < 0.45) game.api.addWanted(1);
      }
      enterVehicle(game, targetV);
    }
  }

  let nearest = null;
  let nearestDist = 4.6;

  for (let i = 0; i < game.vehicles.length; i++) {
    const v = game.vehicles[i];
    if (!v.active) continue;

    const dSq = (v.pos.x - focus.x) ** 2 + (v.pos.z - focus.z) ** 2;
    const visible = v.isPlayer || dSq < drawDistSq;
    v.mesh.visible = visible;

    if (v.alarmTimer > 0) {
      v.alarmTimer -= dt;
      if (Math.floor(game.elapsed * 4) !== Math.floor((game.elapsed - dt) * 4) && dSq < 2500) {
        if (game.api.playSfx) game.api.playSfx('alarm');
      }
    }

    if (!v.destroyed) {
      if (v.isPlayer) {
        updatePlayerVehicle(game, v, dt);
      } else if (!v.parked && v.hasDriver && dSq < (drawDistSq * 1.25)) {
        updateTrafficAI(game, v, dt, p.pos);
      } else {
        v.speed *= Math.exp(-4 * dt);
        v.vel.set(-Math.sin(v.yaw) * v.speed, 0, -Math.cos(v.yaw) * v.speed);
        v.pos.x += v.vel.x * dt;
        v.pos.z += v.vel.z * dt;
      }
    }

    // Check closest interactable car when player is on foot
    if (!p.inVehicle && !game.cam.spectator && !v.destroyed && dSq < 36) {
      const dist = Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z) - v.halfW * 0.4;
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = v;
      }
    }

    if (!visible) continue;

    v.mesh.position.copy(v.pos);
    v.mesh.rotation.y = v.yaw;

    // Spin wheels & turn front wheels
    const wheelSpin = (v.speed / 0.38) * dt;
    for (let w = 0; w < 4; w++) v.visual.wheels[w].rotation.x -= wheelSpin;
    v.visual.frontPivots[0].rotation.y = v.steer;
    v.visual.frontPivots[1].rotation.y = v.steer;

    // Headlights, brake lights & flashing police lightbars
    const alarmBlink = v.alarmTimer > 0 && Math.floor(game.elapsed * 8) % 2 === 0;
    const hMat = (isNight || alarmBlink) && !v.destroyed ? SHARED.headMatNight : SHARED.headMatDay;
    const tMat = (v.braking || alarmBlink) && !v.destroyed ? SHARED.tailMatBrake : SHARED.tailMatIdle;
    v.visual.headlights[0].material = hMat;
    v.visual.headlights[1].material = hMat;
    v.visual.taillamps[0].material = tMat;
    v.visual.taillamps[1].material = tMat;

    if (v.type === 'police' && v.visual.sirenL) {
      const chase = (game.player.wantedLevel > 0 && v.hasDriver && !v.destroyed) || (v.isPlayer && v.alarmTimer > 0);
      const flash = Math.floor(game.elapsed * 10) % 2 === 0;
      v.visual.sirenL.material.emissiveIntensity = chase ? (flash ? 3.5 : 0.2) : 0.15;
      v.visual.sirenR.material.emissiveIntensity = chase ? (flash ? 0.2 : 3.5) : 0.15;
    }

    // Smoke / fire particles when heavily damaged
    if (!v.destroyed && v.hp < v.maxHp * 0.5) {
      v.smokeTimer -= dt;
      if (v.smokeTimer <= 0) {
        v.smokeTimer = v.hp < v.maxHp * 0.22 ? 0.08 : 0.18;
        const hoodPos = v.pos.clone().add(new THREE.Vector3(-Math.sin(v.yaw) * v.halfL * 0.65, 1.1, -Math.cos(v.yaw) * v.halfL * 0.65));
        if (game.api.spawnSmoke) game.api.spawnSmoke(hoodPos, v.hp < v.maxHp * 0.22);
      }
      if (v.hp < v.maxHp * 0.18) damageVehicle(game, v, dt * 6);
    }
  }

  // Vehicle-to-vehicle bounce & collision damage (focused around active vehicles near focus)
  for (let i = 0; i < game.vehicles.length; i++) {
    const a = game.vehicles[i];
    if (!a.active || (!a.isPlayer && Math.abs(a.speed) < 2)) continue;
    for (let j = i + 1; j < game.vehicles.length; j++) {
      const b = game.vehicles[j];
      if (!b.active) continue;
      const dx = b.pos.x - a.pos.x;
      const dz = b.pos.z - a.pos.z;
      const minD = (a.radius + b.radius) * 0.72;
      const d2 = dx * dx + dz * dz;
      if (d2 > 0.001 && d2 < minD * minD) {
        const d = Math.sqrt(d2);
        const nx = dx / d, nz = dz / d;
        const push = (minD - d) * 0.55;
        a.pos.x -= nx * push; a.pos.z -= nz * push;
        b.pos.x += nx * push; b.pos.z += nz * push;

        const relSpd = Math.hypot(a.vel.x - b.vel.x, a.vel.z - b.vel.z);
        if (relSpd > 7) {
          const hitPt = a.pos.clone().lerp(b.pos, 0.5).setY(a.pos.y + 0.8);
          damageVehicle(game, a, (relSpd - 5) * 1.1, hitPt);
          damageVehicle(game, b, (relSpd - 5) * 1.4, hitPt);
          if (a.isPlayer || b.isPlayer) {
            game.cam.shake = Math.min(1, relSpd / 25);
            if (game.api.playSfx) game.api.playSfx('crash');
            if (game.api.alertNPCs) game.api.alertNPCs(hitPt, 24, 'crash');
          }
          a.speed *= 0.35;
          b.speed *= 0.35;
        }
      }
    }
  }

  game.nearbyVehicle = nearest;
}
