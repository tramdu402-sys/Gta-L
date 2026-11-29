import * as THREE from 'three';
import { initWorld, updateWorld, getGroundHeight, getDistrictName, applyWorldSettings } from './world.js';
import { initBuildings, updateBuildingsVisuals } from './buildings.js';
import { initPhysics, updatePhysics, spawnExplosion, spawnImpactSparks, spawnBulletHole, spawnShellCasing } from './physics.js';
import { initPlayer, updatePlayer, respawnPlayer, damagePlayer, setPlayerWeapon } from './player.js';
import { initCamera, updateCamera, toggleCameraMode, toggleSpectator } from './camera.js';
import { initVehicles, updateVehicles, setVehicleCount, tryEnterOrHack, tryEjectDriver, exitVehicle, cycleRadio, honkHorn } from './vehicles.js';
import { initNPCs, updateNPCs, setNPCCount, alertNPCs, spawnPoliceBackup } from './npc.js';
import { initWeapons, updateWeapons, fireWeapon, startReload, getWeaponInfo } from './weapons.js';
import { initUI, updateUI, showToast, openSettings, closeSettings, toggleHelp, setBootStatus, hideBootLoader, updateMobileVisibility } from './ui.js';
import { initAudio, updateAudio, unlockAudio, setMasterVolume, setRadioStation, playSfx } from './audio.js';

const canvas = document.getElementById('game-canvas');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x78b7e8);
scene.fog = new THREE.Fog(0x78b7e8, 120, 380);

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.15, 700);

const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

export const game = {
  THREE,
  canvas,
  renderer,
  scene,
  camera,
  clock: new THREE.Clock(),
  elapsed: 0,
  dt: 0.016,
  fps: 60,
  started: false,
  paused: true,
  wasLocked: false,
  suppressAutoPause: false,
  isMobile: isCoarsePointer,

  settings: {
    quality: isCoarsePointer ? 'medium' : 'high',
    drawDistance: isCoarsePointer ? 280 : 380,
    vehicleCount: isCoarsePointer ? 60 : 120,
    npcCount: isCoarsePointer ? 70 : 140,
    sensitivity: 1.0,
    volume: 0.7,
    timeOfDay: 13.5,
    timeSpeed: 1,
    weather: 'clear',
    style: 'normal',
    radioStation: 1,
    touchMode: 'auto'
  },

  input: {
    keys: Object.create(null),
    mouse: { dx: 0, dy: 0, wheel: 0, left: false, right: false, locked: false },
    touch: {
      active: false,
      moveX: 0, moveY: 0,
      lookDx: 0, lookDy: 0,
      jump: false, sprint: false, fire: false, aim: false,
      gas: false, brake: false, left: false, right: false, handbrake: false,
      specUp: false, specDown: false, specBoost: false
    }
  },

  world: {
    size: 1040,
    half: 520,
    nightFactor: 0,
    wetness: 0,
    trafficPhase: 0,
    trafficTimer: 0,
    roadGrid: null,
    roadMaterials: [],
    colliders: [],
    props: [],
    ramps: [],
    zones: [],
    sunLight: null,
    hemiLight: null,
    ambientLight: null
  },

  buildings: {
    records: [],
    batches: [],
    windowMats: [],
    neonMats: [],
    proxyPool: []
  },

  player: {
    mesh: null,
    pos: new THREE.Vector3(0, 1, 18),
    vel: new THREE.Vector3(),
    yaw: 0,
    hp: 100,
    maxHp: 100,
    alive: true,
    respawnTimer: 0,
    onGround: false,
    inVehicle: null,
    hacking: null,
    weaponSlot: 0,
    aiming: false,
    reloading: false,
    reloadProgress: 0,
    wantedLevel: 0,
    wantedTimer: 0,
    damageFlash: 0,
    hitmarkerTimer: 0,
    hitmarkerHead: false,
    weaponMount: null,
    fpWeaponMount: null
  },

  cam: {
    yaw: 0,
    pitch: 0.22,
    distance: 6.2,
    targetDistance: 6.2,
    mode: 'third',
    spectator: false,
    specPos: new THREE.Vector3(0, 42, 65),
    specSpeed: 48,
    recoilPitch: 0,
    recoilYaw: 0,
    shake: 0,
    fov: 65,
    targetFov: 65
  },

  vehicles: [],
  npcs: [],
  nearbyVehicle: null,
  decals: [],
  particles: [],
  api: {}
};

function addWanted(amount = 1) {
  const prev = game.player.wantedLevel;
  game.player.wantedLevel = Math.min(5, Math.max(game.player.wantedLevel, prev) + amount);
  game.player.wantedTimer = 26 + game.player.wantedLevel * 6;
  if (game.player.wantedLevel > prev) {
    showToast(`Уровень розыска: ${'★'.repeat(game.player.wantedLevel)}`);
    spawnPoliceBackup(game, game.player.wantedLevel);
  }
}

function applyQuality(level) {
  game.settings.quality = level;
  const dpr = window.devicePixelRatio || 1;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  if (level === 'low') {
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = false;
    game.maxAnisotropy = Math.min(2, maxAniso);
  } else if (level === 'medium') {
    renderer.setPixelRatio(Math.min(dpr, 1.5));
    renderer.shadowMap.enabled = true;
    game.maxAnisotropy = Math.min(4, maxAniso);
    if (game.world.sunLight) {
      game.world.sunLight.shadow.mapSize.set(1024, 1024);
      if (game.world.sunLight.shadow.map) {
        game.world.sunLight.shadow.map.dispose();
        game.world.sunLight.shadow.map = null;
      }
    }
  } else {
    renderer.setPixelRatio(Math.min(dpr, 2));
    renderer.shadowMap.enabled = true;
    game.maxAnisotropy = Math.min(8, maxAniso);
    if (game.world.sunLight) {
      game.world.sunLight.shadow.mapSize.set(2048, 2048);
      if (game.world.sunLight.shadow.map) {
        game.world.sunLight.shadow.map.dispose();
        game.world.sunLight.shadow.map = null;
      }
    }
  }
  onResize();
}

function applySettings(partial) {
  Object.assign(game.settings, partial);
  if ('quality' in partial) applyQuality(game.settings.quality);
  if ('drawDistance' in partial || 'weather' in partial || 'style' in partial || 'timeOfDay' in partial) {
    document.body.dataset.style = game.settings.style;
    applyWorldSettings(game);
  }
  if ('vehicleCount' in partial) setVehicleCount(game, game.settings.vehicleCount);
  if ('npcCount' in partial) setNPCCount(game, game.settings.npcCount);
  if ('volume' in partial) setMasterVolume(game.settings.volume);
  if ('radioStation' in partial) setRadioStation(game.settings.radioStation);
  if ('touchMode' in partial) updateMobileVisibility(game);
}

function requestLock() {
  if (game.isMobile && game.settings.touchMode !== 'off') return;
  if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
    try {
      const p = canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (_) {}
  }
}

function releaseLock() {
  if (document.pointerLockElement === canvas && document.exitPointerLock) {
    game.suppressAutoPause = true;
    document.exitPointerLock();
    setTimeout(() => { game.suppressAutoPause = false; }, 120);
  }
}

function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}

function setupInputEvents() {
  window.addEventListener('resize', onResize);

  canvas.addEventListener('mousedown', (e) => {
    unlockAudio();
    if (game.paused) return;
    if (!game.input.mouse.locked && (!game.isMobile || game.settings.touchMode === 'off')) {
      requestLock();
    }
    if (e.button === 0) game.input.mouse.left = true;
    if (e.button === 2) game.input.mouse.right = true;
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) game.input.mouse.left = false;
    if (e.button === 2) game.input.mouse.right = false;
  });

  window.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('mousemove', (e) => {
    if (game.paused) return;
    if (document.pointerLockElement === canvas) {
      game.input.mouse.dx += e.movementX || 0;
      game.input.mouse.dy += e.movementY || 0;
    }
  });

  window.addEventListener('wheel', (e) => {
    if (game.paused) return;
    game.input.mouse.wheel += Math.sign(e.deltaY);
  }, { passive: true });

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    game.input.mouse.locked = locked;
    if (locked) {
      game.wasLocked = true;
    } else if (game.wasLocked && game.started && !game.paused && !game.suppressAutoPause) {
      game.wasLocked = false;
      openSettings(game);
    }
  });

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    game.input.keys[code] = true;

    if (code === 'Escape') {
      if (!game.started) return;
      if (game.paused) {
        closeSettings(game);
        requestLock();
      } else {
        openSettings(game);
      }
      return;
    }

    if (code === 'KeyH') {
      toggleHelp(game);
      return;
    }

    if (game.paused) return;
    unlockAudio();

    if (code === 'KeyC') {
      toggleCameraMode(game);
    } else if (code === 'KeyV') {
      toggleSpectator(game);
    } else if (code === 'KeyE') {
      if (game.cam.spectator) return;
      if (game.player.inVehicle) exitVehicle(game);
      else tryEnterOrHack(game);
    } else if (code === 'KeyF') {
      if (!game.cam.spectator && !game.player.inVehicle) tryEjectDriver(game);
    } else if (code === 'KeyG') {
      if (game.player.inVehicle) honkHorn(game, game.player.inVehicle);
    } else if (code === 'KeyR') {
      if (game.player.inVehicle) cycleRadio(game);
      else startReload(game);
    } else if (code === 'KeyQ') {
      if (!game.player.inVehicle) setPlayerWeapon(game, 0);
    } else if (code.startsWith('Digit')) {
      const n = Number(code.slice(5));
      if (n >= 1 && n <= 5 && !game.player.inVehicle) setPlayerWeapon(game, n);
    }
  });

  window.addEventListener('keyup', (e) => {
    game.input.keys[e.code] = false;
  });

  window.addEventListener('blur', () => {
    for (const k of Object.keys(game.input.keys)) game.input.keys[k] = false;
    game.input.mouse.left = false;
    game.input.mouse.right = false;
  });
}

// Shared cross-module API (prevents circular imports)
game.api = {
  getGroundHeight: (x, z, includeElev = true) => getGroundHeight(game, x, z, includeElev),
  getDistrictName: (x, z) => getDistrictName(game, x, z),
  applySettings,
  requestLock,
  releaseLock,
  addWanted,
  showToast,
  playSfx,
  setRadioStation,
  alertNPCs: (pos, radius, source) => alertNPCs(game, pos, radius, source),
  damagePlayer: (amount, fromPos) => damagePlayer(game, amount, fromPos),
  respawnPlayer: () => respawnPlayer(game),
  setPlayerWeapon: (slot) => setPlayerWeapon(game, slot),
  fireWeapon: () => fireWeapon(game),
  startReload: () => startReload(game),
  getWeaponInfo: (slot) => getWeaponInfo(slot),
  tryEnterOrHack: () => tryEnterOrHack(game),
  tryEjectDriver: () => tryEjectDriver(game),
  exitVehicle: () => exitVehicle(game),
  cycleRadio: () => cycleRadio(game),
  honkHorn: (v) => honkHorn(game, v),
  toggleCameraMode: () => toggleCameraMode(game),
  toggleSpectator: () => toggleSpectator(game),
  spawnExplosion: (pos, radius) => spawnExplosion(game, pos, radius),
  spawnImpactSparks: (pos, normal, count) => spawnImpactSparks(game, pos, normal, count),
  spawnBulletHole: (pos, normal, parent) => spawnBulletHole(game, pos, normal, parent),
  spawnShellCasing: (pos, dir) => spawnShellCasing(game, pos, dir)
};

let fpsFrames = 0;
let fpsAccum = 0;

function animate() {
  requestAnimationFrame(animate);

  const rawDt = game.clock.getDelta();
  const dt = Math.min(rawDt, 0.05);
  game.dt = dt;

  fpsFrames++;
  fpsAccum += rawDt;
  if (fpsAccum >= 0.4) {
    game.fps = Math.round(fpsFrames / fpsAccum);
    fpsFrames = 0;
    fpsAccum = 0;
  }

  if (!game.paused) {
    game.elapsed += dt;

    if (game.player.wantedLevel > 0) {
      game.player.wantedTimer -= dt;
      if (game.player.wantedTimer <= 0) {
        game.player.wantedLevel = Math.max(0, game.player.wantedLevel - 1);
        game.player.wantedTimer = game.player.wantedLevel > 0 ? 18 : 0;
      }
    }

    updateWorld(game, dt);
    updateBuildingsVisuals(game, dt);
    updatePlayer(game, dt);
    updateWeapons(game, dt);
    updateVehicles(game, dt);
    updateNPCs(game, dt);
    updatePhysics(game, dt);
    updateCamera(game, dt);
    updateAudio(game, dt);
  } else {
    game.input.mouse.dx = 0;
    game.input.mouse.dy = 0;
    game.input.mouse.wheel = 0;
  }

  updateUI(game, dt);
  renderer.render(scene, camera);
}

async function boot() {
  try {
    applyQuality(game.settings.quality);
    setBootStatus('Создание острова, океана и дорог...');
    await new Promise((r) => requestAnimationFrame(r));

    initWorld(game);
    setBootStatus('Постройка районов и небоскрёбов...');
    await new Promise((r) => requestAnimationFrame(r));

    initBuildings(game);
    initPhysics(game);
    initWeapons(game);
    initPlayer(game);
    initCamera(game);

    setBootStatus('Запуск трафика и жителей...');
    await new Promise((r) => requestAnimationFrame(r));

    initVehicles(game);
    initNPCs(game);
    initAudio(game);
    initUI(game);
    setupInputEvents();
    applyWorldSettings(game);

    hideBootLoader();
    game.clock.start();
    animate();
  } catch (err) {
    console.error(err);
    const errEl = document.getElementById('boot-error');
    if (errEl) {
      errEl.classList.remove('hidden');
      errEl.textContent = `Ошибка запуска: ${err.message}`;
    }
  }
}

boot();
