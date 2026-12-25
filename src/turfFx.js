import * as THREE from 'three';

const MAX = 96;
const WATER = 72;
const DIVOTS = 40;

function bladeTexture() {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 16, 16);
  g.fillStyle = 'rgba(92, 138, 52, 0.95)';
  g.beginPath();
  g.ellipse(8, 9, 3.2, 5.4, 0.4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(168, 142, 78, 0.7)';
  g.beginPath();
  g.ellipse(6, 10, 1.6, 2.4, -0.3, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function splashTexture() {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 16, 16);
  g.fillStyle = 'rgba(236, 246, 255, 0.96)';
  g.beginPath();
  g.ellipse(8, 8, 5.2, 3.8, 0.2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255, 255, 255, 0.92)';
  g.beginPath();
  g.ellipse(7, 7, 2.2, 1.7, 0, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function divotTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 32;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 32);
  const grd = g.createLinearGradient(0, 16, 64, 16);
  grd.addColorStop(0, 'rgba(42, 26, 12, 0)');
  grd.addColorStop(0.16, 'rgba(92, 58, 28, 0.92)');
  grd.addColorStop(0.5, 'rgba(58, 36, 16, 0.98)');
  grd.addColorStop(0.84, 'rgba(104, 66, 30, 0.9)');
  grd.addColorStop(1, 'rgba(42, 26, 12, 0)');
  g.fillStyle = grd;
  g.beginPath();
  g.ellipse(32, 16, 29, 11, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(28, 18, 8, 0.7)';
  g.beginPath();
  g.ellipse(30, 17, 20, 6.4, 0.08, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeDivotPool(scene) {
  const geo = new THREE.PlaneGeometry(2.15, 0.62);
  const mat = new THREE.MeshBasicMaterial({
    map: divotTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.98,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, DIVOTS);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  scene.add(mesh);
  const dummy = new THREE.Object3D();
  const slots = [];
  for (let i = 0; i < DIVOTS; i++) {
    slots.push({ live: false, x: 0, z: 0, yaw: 0, len: 1 });
    dummy.position.set(0, -8, 0);
    dummy.scale.setScalar(0.001);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return { mesh, dummy, slots, next: 0 };
}

function makePool(scene, map, max, opacity) {
  const geo = new THREE.PlaneGeometry(0.16, 0.22);
  const mat = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    opacity,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);
  const dummy = new THREE.Object3D();
  const parts = [];
  for (let i = 0; i < max; i++) {
    parts.push({
      live: false,
      x: 0, y: -4, z: 0,
      vx: 0, vy: 0, vz: 0,
      life: 0, max: 0.4,
      spin: 0,
    });
    dummy.position.set(0, -8, 0);
    dummy.scale.setScalar(0.001);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return { mesh, dummy, parts, max };
}

export function createTurfFx(scene) {
  const turf = makePool(scene, bladeTexture(), MAX, 0.92);
  const water = makePool(scene, splashTexture(), WATER, 0.9);
  const divots = makeDivotPool(scene);
  let raining = false;

  function paintDivots() {
    for (let i = 0; i < DIVOTS; i++) {
      const d = divots.slots[i];
      if (d.live) {
        divots.dummy.position.set(d.x, 0.028, d.z);
        divots.dummy.rotation.set(-Math.PI / 2, 0, d.yaw);
        divots.dummy.scale.set(d.len, 1, 1);
      } else {
        divots.dummy.position.set(0, -8, 0);
        divots.dummy.rotation.set(0, 0, 0);
        divots.dummy.scale.setScalar(0.001);
      }
      divots.dummy.updateMatrix();
      divots.mesh.setMatrixAt(i, divots.dummy.matrix);
    }
    divots.mesh.instanceMatrix.needsUpdate = true;
  }

  function spawnDivot(x, z, yaw = 0, length = 1) {
    const slot = divots.slots[divots.next];
    slot.live = true;
    slot.x = x;
    slot.z = z;
    slot.yaw = yaw;
    slot.len = Math.max(0.55, Math.min(1.85, length));
    divots.next = (divots.next + 1) % DIVOTS;
    paintDivots();
  }

  function clearDivots() {
    for (const slot of divots.slots) slot.live = false;
    divots.next = 0;
    paintDivots();
  }

  function spawnInto(pool, x, z, count, kind) {
    const n = Math.min(count, 18);
    for (let k = 0; k < n; k++) {
      const p = pool.parts.find((item) => !item.live);
      if (!p) break;
      const a = Math.random() * Math.PI * 2;
      const burst = kind === 'slide' || kind === 'dirt' ? 3.8 : kind === 'cut' ? 2.2 : kind === 'splash' ? 2.6 : 2.8;
      p.live = true;
      p.x = x + (Math.random() - 0.5) * 0.35;
      p.y = 0.04;
      p.z = z + (Math.random() - 0.5) * 0.35;
      p.vx = Math.cos(a) * (0.6 + Math.random() * burst);
      p.vz = Math.sin(a) * (0.6 + Math.random() * burst);
      p.vy = 1.4 + Math.random() * (kind === 'slide' || kind === 'splash' ? 2.6 : 2.1);
      p.life = 0;
      p.max = (kind === 'splash' ? 0.42 : 0.28) + Math.random() * 0.22;
      p.spin = (Math.random() - 0.5) * 8;
    }
  }

  function spawn(x, z, count = 8, kind = 'shot') {
    spawnInto(turf, x, z, count, kind);
    if (raining && (kind === 'slide' || kind === 'shot' || kind === 'splash' || kind === 'bounce')) {
      spawnInto(water, x, z, kind === 'slide' ? 18 : kind === 'bounce' ? 14 : 12, 'splash');
    }
  }

  function stepPool(pool, dt) {
    for (let i = 0; i < pool.max; i++) {
      const p = pool.parts[i];
      if (p.live) {
        p.life += dt;
        p.vy -= 9.4 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vx *= 0.96;
        p.vz *= 0.96;
        if (p.y < 0.02 || p.life >= p.max) {
          p.live = false;
          p.y = -8;
        }
      }
      const fade = p.live ? Math.max(0.08, 1 - p.life / p.max) : 0.001;
      pool.dummy.position.set(p.x, p.live ? p.y : -8, p.z);
      pool.dummy.rotation.set(-Math.PI / 2 + (p.live ? p.spin * p.life : 0), p.spin, 0);
      pool.dummy.scale.setScalar(p.live ? 0.7 + fade * 0.55 : 0.001);
      pool.dummy.updateMatrix();
      pool.mesh.setMatrixAt(i, pool.dummy.matrix);
    }
    pool.mesh.instanceMatrix.needsUpdate = true;
  }

  function update(dt) {
    stepPool(turf, dt);
    stepPool(water, dt);
  }

  return {
    mesh: turf.mesh,
    spawn,
    spawnDivot,
    clearDivots,
    divotCount() {
      return divots.slots.filter((slot) => slot.live).length;
    },
    update,
    setRain(on) {
      raining = !!on;
    },
  };
}
