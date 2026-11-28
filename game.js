import * as THREE from 'three';

const container = document.getElementById('game-container');
const factionBadge = document.getElementById('faction-badge');
const statusText = document.getElementById('status-text');
const mechaHpEl = document.getElementById('mecha-hp');
const rivalHpEl = document.getElementById('rival-hp');
const threatEl = document.getElementById('threat-level');

const btnFire = document.getElementById('btn-fire');
const btnBoost = document.getElementById('btn-boost');
const btnSwitch = document.getElementById('btn-switch');
const joystickZone = document.getElementById('joystick-zone');
const joystickKnob = document.getElementById('joystick-knob');

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111827);
scene.fog = new THREE.FogExp2(0x111827, 0.0045);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.5, 450);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // Cap DPR for mobile FPS
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// Lighting
const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1f2937, 1.1);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.6);
dirLight.position.set(60, 110, 50);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(1024, 1024);
dirLight.shadow.camera.near = 10;
dirLight.shadow.camera.far = 260;
const d = 95;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
scene.add(dirLight);

// Ground & City Grid
const CITY_SIZE = 220;
const BLOCK_STEP = 36;
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(CITY_SIZE * 1.4, CITY_SIZE * 1.4),
  new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const buildingColliders = [];
const buildingGeo = new THREE.BoxGeometry(1, 1, 1);

for (let x = -72; x <= 72; x += BLOCK_STEP) {
  for (let z = -72; z <= 72; z += BLOCK_STEP) {
    // Keep center plaza clear for spawn
    if (Math.abs(x) < 20 && Math.abs(z) < 20) continue;

    const h = 14 + ((Math.abs(x * 13 + z * 7)) % 34);
    const w = 16;
    const mat = new THREE.MeshStandardMaterial({
      color: (Math.abs(x + z) % 72 === 0) ? 0x334155 : 0x273449,
      roughness: 0.7
    });
    const b = new THREE.Mesh(buildingGeo, mat);
    b.scale.set(w, h, w);
    b.position.set(x, h / 2, z);
    b.castShadow = true;
    b.receiveShadow = true;
    scene.add(b);
    buildingColliders.push({ x, z, halfW: w / 2 + 2.2 });
  }
}

// Mecha builder
function createMecha(primaryColor, accentColor, scale = 1) {
  const root = new THREE.Group();

  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 3.6, 2.6),
    new THREE.MeshStandardMaterial({ color: primaryColor, metalness: 0.4, roughness: 0.4 })
  );
  torso.position.y = 4.5;
  torso.castShadow = true;
  root.add(torso);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 1.3, 1.8),
    new THREE.MeshStandardMaterial({ color: accentColor, emissive: accentColor, emissiveIntensity: 0.25 })
  );
  head.position.set(0, 6.9, 0.3);
  head.castShadow = true;
  root.add(head);

  const leftLeg = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 3.0, 1.3),
    new THREE.MeshStandardMaterial({ color: 0x475569 })
  );
  leftLeg.position.set(-1.0, 1.5, 0);
  leftLeg.castShadow = true;

  const rightLeg = leftLeg.clone();
  rightLeg.position.x = 1.0;

  const armGun = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.9, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6 })
  );
  armGun.position.set(2.1, 4.6, 0.8);
  armGun.castShadow = true;

  root.add(leftLeg, rightLeg, armGun);
  root.scale.setScalar(scale);
  return { root, leftLeg, rightLeg, torso };
}

// Player & Rival Mechas
const player = createMecha(0x38bdf8, 0x7dd3fc, 1.0);
player.root.position.set(0, 0, 10);
scene.add(player.root);

const rival = createMecha(0xef4444, 0xfca5a5, 1.15);
rival.root.position.set(0, 0, -45);
scene.add(rival.root);

// Traffic Cars
const cars = [];
const carGeo = new THREE.BoxGeometry(2.2, 1.3, 4.2);
const carColors = [0xf59e0b, 0x10b981, 0xec4899, 0xe2e8f0, 0x6366f1];

for (let i = 0; i < 18; i++) {
  const horizontal = i % 2 === 0;
  const lanePos = ((i % 5) - 2) * 36 + 18;
  const car = new THREE.Mesh(
    carGeo,
    new THREE.MeshStandardMaterial({ color: carColors[i % carColors.length], roughness: 0.4 })
  );
  car.castShadow = true;
  if (horizontal) {
    car.position.set((i * 19) % 160 - 80, 0.65, lanePos);
    car.rotation.y = Math.PI / 2;
  } else {
    car.position.set(lanePos, 0.65, (i * 23) % 160 - 80);
  }
  scene.add(car);
  cars.push({
    mesh: car,
    horizontal,
    dir: i % 3 === 0 ? -1 : 1,
    speed: 12 + (i % 6),
    alive: true
  });
}

// Pedestrians
const pedestrians = [];
const pedGeo = new THREE.CapsuleGeometry(0.35, 1.0, 4, 8);
const pedMat = new THREE.MeshStandardMaterial({ color: 0xfde68a });

for (let i = 0; i < 28; i++) {
  const ped = new THREE.Mesh(pedGeo, pedMat);
  const angle = (i / 28) * Math.PI * 2;
  const radius = 16 + (i % 5) * 18;
  ped.position.set(Math.cos(angle) * radius, 0.85, Math.sin(angle) * radius);
  ped.castShadow = true;
  scene.add(ped);
  pedestrians.push({
    mesh: ped,
    angle,
    radius,
    speed: 0.25 + (i % 4) * 0.06,
    alive: true
  });
}

// Projectiles
const projectiles = [];
const projGeo = new THREE.SphereGeometry(0.42, 8, 8);

function spawnProjectile(origin, dir, isPlayer, color) {
  const mesh = new THREE.Mesh(
    projGeo,
    new THREE.MeshBasicMaterial({ color })
  );
  mesh.position.copy(origin);
  scene.add(mesh);
  projectiles.push({
    mesh,
    vel: dir.clone().normalize().multiplyScalar(isPlayer ? 68 : 42),
    isPlayer,
    life: 2.2
  });
}

// Game State
const state = {
  rogue: false,
  playerHp: 100,
  rivalHp: 100,
  threat: 0,
  playerVy: 0,
  grounded: true,
  fireCooldown: 0,
  rivalFireCooldown: 1.5,
  walkPhase: 0,
  moveX: 0,
  moveY: 0,
  boosting: false
};

function updateFactionUI() {
  if (state.rogue) {
    factionBadge.textContent = 'FACTION: ROGUE';
    factionBadge.className = 'badge rogue';
    btnSwitch.textContent = 'GO VANGUARD';
    statusText.textContent = 'Rogue Mode: Attacking City & Rival!';
  } else {
    factionBadge.textContent = 'FACTION: VANGUARD';
    factionBadge.className = 'badge vanguard';
    btnSwitch.textContent = 'GO ROGUE';
    statusText.textContent = 'Objective: Protect City & Defeat Rival';
  }
}

btnSwitch.addEventListener('click', () => {
  state.rogue = !state.rogue;
  updateFactionUI();
});

function triggerFire() {
  if (state.fireCooldown > 0) return;
  state.fireCooldown = 0.22;
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(player.root.quaternion);
  const origin = player.root.position.clone().add(new THREE.Vector3(0, 4.8, 0)).addScaledVector(forward, 2.6);
  spawnProjectile(origin, forward, true, state.rogue ? 0xf87171 : 0x38bdf8);
}

function triggerBoost() {
  if (state.grounded) {
    state.playerVy = 15;
    state.grounded = false;
  }
  state.boosting = true;
  setTimeout(() => { state.boosting = false; }, 350);
}

btnFire.addEventListener('pointerdown', (e) => { e.preventDefault(); triggerFire(); });
btnBoost.addEventListener('pointerdown', (e) => { e.preventDefault(); triggerBoost(); });

// Virtual Joystick (Touch + Pointer)
let joyActive = false;
const maxJoyRadius = 40;

function updateJoystick(clientX, clientY) {
  const rect = joystickZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxJoyRadius) {
    dx = (dx / dist) * maxJoyRadius;
    dy = (dy / dist) * maxJoyRadius;
  }
  joystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  state.moveX = dx / maxJoyRadius;
  state.moveY = dy / maxJoyRadius;
}

joystickZone.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  joyActive = true;
  joystickZone.setPointerCapture(e.pointerId);
  updateJoystick(e.clientX, e.clientY);
});

joystickZone.addEventListener('pointermove', (e) => {
  if (!joyActive) return;
  updateJoystick(e.clientX, e.clientY);
});

function resetJoystick() {
  joyActive = false;
  state.moveX = 0;
  state.moveY = 0;
  joystickKnob.style.transform = 'translate(-50%, -50%)';
}

joystickZone.addEventListener('pointerup', resetJoystick);
joystickZone.addEventListener('pointercancel', resetJoystick);

// Keyboard fallback for desktop testing
const keys = new Set();
window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Space') triggerBoost();
  if (e.code === 'KeyF') triggerFire();
  if (e.code === 'KeyR') { state.rogue = !state.rogue; updateFactionUI(); }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

function resolveBuildingCollision(pos) {
  for (const b of buildingColliders) {
    const dx = pos.x - b.x;
    const dz = pos.z - b.z;
    if (Math.abs(dx) < b.halfW && Math.abs(dz) < b.halfW) {
      if (Math.abs(dx) > Math.abs(dz)) {
        pos.x = b.x + Math.sign(dx || 1) * b.halfW;
      } else {
        pos.z = b.z + Math.sign(dz || 1) * b.halfW;
      }
    }
  }
  const bound = CITY_SIZE * 0.45;
  pos.x = THREE.MathUtils.clamp(pos.x, -bound, bound);
  pos.z = THREE.MathUtils.clamp(pos.z, -bound, bound);
}

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (state.fireCooldown > 0) state.fireCooldown -= dt;

  // Combine joystick + keyboard input
  let ix = state.moveX;
  let iy = state.moveY;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;

  const inputLen = Math.hypot(ix, iy);
  if (inputLen > 1) { ix /= inputLen; iy /= inputLen; }

  const speed = state.boosting ? 34 : 18;
  if (inputLen > 0.08) {
    player.root.position.x += ix * speed * dt;
    player.root.position.z += iy * speed * dt;
    const targetYaw = Math.atan2(ix, iy);
    player.root.rotation.y = targetYaw;
    state.walkPhase += dt * (state.boosting ? 18 : 10);
  } else {
    state.walkPhase = 0;
  }

  player.leftLeg.rotation.x = Math.sin(state.walkPhase) * 0.55;
  player.rightLeg.rotation.x = -Math.sin(state.walkPhase) * 0.55;

  // Vertical / jump physics
  state.playerVy -= 36 * dt;
  player.root.position.y += state.playerVy * dt;
  if (player.root.position.y <= 0) {
    player.root.position.y = 0;
    state.playerVy = 0;
    state.grounded = true;
  }

  resolveBuildingCollision(player.root.position);

  // Rival Mecha AI
  if (state.rivalHp > 0) {
    const toPlayer = new THREE.Vector3().subVectors(player.root.position, rival.root.position);
    toPlayer.y = 0;
    const dist = toPlayer.length();
    if (dist > 0.1) {
      toPlayer.normalize();
      rival.root.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
      if (dist > 18) {
        rival.root.position.addScaledVector(toPlayer, 9.5 * dt);
        resolveBuildingCollision(rival.root.position);
      }
    }
    state.rivalFireCooldown -= dt;
    if (state.rivalFireCooldown <= 0 && dist < 95) {
      state.rivalFireCooldown = 1.6;
      const origin = rival.root.position.clone().add(new THREE.Vector3(0, 5.2, 0));
      const aim = new THREE.Vector3().subVectors(
        player.root.position.clone().add(new THREE.Vector3(0, 4.2, 0)),
        origin
      );
      spawnProjectile(origin, aim, false, 0xfb7185);
    }
  }

  // Update Cars
  for (const car of cars) {
    if (!car.alive) continue;
    if (car.horizontal) {
      car.mesh.position.x += car.dir * car.speed * dt;
      if (Math.abs(car.mesh.position.x) > 95) car.dir *= -1;
    } else {
      car.mesh.position.z += car.dir * car.speed * dt;
      if (Math.abs(car.mesh.position.z) > 95) car.dir *= -1;
    }
  }

  // Update Pedestrians
  for (const ped of pedestrians) {
    if (!ped.alive) continue;
    ped.angle += ped.speed * dt;
    ped.mesh.position.x = Math.cos(ped.angle) * ped.radius;
    ped.mesh.position.z = Math.sin(ped.angle) * ped.radius;
  }

  // Update Projectiles & Hits
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    p.mesh.position.addScaledVector(p.vel, dt);

    let hit = p.life <= 0 || p.mesh.position.y <= 0;

    if (!hit && p.isPlayer) {
      // Rival mecha hit
      if (state.rivalHp > 0 && p.mesh.position.distanceTo(rival.root.position.clone().add(new THREE.Vector3(0, 4.5, 0))) < 4.5) {
        state.rivalHp = Math.max(0, state.rivalHp - 8);
        if (state.rivalHp === 0) rival.root.rotation.z = Math.PI / 2;
        hit = true;
      }
      // Cars & pedestrians hit (especially rewarding in Rogue mode)
      for (const car of cars) {
        if (car.alive && p.mesh.position.distanceTo(car.mesh.position) < 3.0) {
          car.alive = false;
          car.mesh.material = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 1 });
          car.mesh.scale.y = 0.55;
          state.threat = Math.min(100, state.threat + (state.rogue ? 8 : 15));
          hit = true;
          break;
        }
      }
      if (!hit) {
        for (const ped of pedestrians) {
          if (ped.alive && p.mesh.position.distanceTo(ped.mesh.position) < 1.8) {
            ped.alive = false;
            ped.mesh.visible = false;
            state.threat = Math.min(100, state.threat + (state.rogue ? 5 : 12));
            hit = true;
            break;
          }
        }
      }
    } else if (!hit && !p.isPlayer) {
      if (p.mesh.position.distanceTo(player.root.position.clone().add(new THREE.Vector3(0, 4.0, 0))) < 3.5) {
        state.playerHp = Math.max(0, state.playerHp - 6);
        hit = true;
      }
    }

    if (hit) {
      scene.remove(p.mesh);
      projectiles.splice(i, 1);
    }
  }

  // Smooth third-person follow camera
  const camOffset = new THREE.Vector3(0, 16, -24);
  const desiredCamPos = player.root.position.clone().add(camOffset);
  camera.position.lerp(desiredCamPos, 1 - Math.exp(-7 * dt));
  camera.lookAt(player.root.position.x, player.root.position.y + 4.5, player.root.position.z + 6);

  // Update HUD
  mechaHpEl.textContent = `Mecha HP: ${state.playerHp}`;
  rivalHpEl.textContent = state.rivalHp > 0 ? `Rival HP: ${state.rivalHp}` : 'Rival HP: DOWN';
  threatEl.textContent = `City Alert: ${state.threat}%`;

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

updateFactionUI();
animate();
