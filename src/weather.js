import * as THREE from 'three';

const COUNT = 640;
const RINGS = 36;

export function createRain(scene) {
  const positions = new Float32Array(COUNT * 6);
  const drops = [];
  for (let i = 0; i < COUNT; i++) {
    drops.push({
      x: (Math.random() - 0.5) * 120,
      y: Math.random() * 28,
      z: (Math.random() - 0.5) * 90,
      len: 0.18 + Math.random() * 0.22,
      spd: 14 + Math.random() * 8,
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({
    color: 0xc5d6ea,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.visible = false;
  lines.renderOrder = 6;
  scene.add(lines);

  const ringGeo = new THREE.RingGeometry(0.08, 0.16, 14);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xd7e8ff,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rings = new THREE.InstancedMesh(ringGeo, ringMat, RINGS);
  rings.frustumCulled = false;
  rings.visible = false;
  rings.renderOrder = 4;
  scene.add(rings);
  const dummy = new THREE.Object3D();
  dummy.rotation.x = -Math.PI / 2;
  const splashes = [];
  for (let i = 0; i < RINGS; i++) {
    splashes.push({ live: false, x: 0, z: 0, t: 0, max: 0.42, scale: 1 });
    dummy.position.set(0, -4, 0);
    dummy.scale.setScalar(0.001);
    dummy.updateMatrix();
    rings.setMatrixAt(i, dummy.matrix);
  }
  rings.instanceMatrix.needsUpdate = true;
  let splashWait = 0;

  function write() {
    for (let i = 0; i < COUNT; i++) {
      const d = drops[i];
      const i6 = i * 6;
      positions[i6] = d.x;
      positions[i6 + 1] = d.y;
      positions[i6 + 2] = d.z;
      positions[i6 + 3] = d.x + 0.08;
      positions[i6 + 4] = d.y - d.len;
      positions[i6 + 5] = d.z + 0.03;
    }
    geo.attributes.position.needsUpdate = true;
  }

  function spawnSplash(camX, camZ) {
    const slot = splashes.find((s) => !s.live);
    if (!slot) return;
    slot.live = true;
    slot.x = camX + (Math.random() - 0.5) * 46;
    slot.z = camZ - 8 + (Math.random() - 0.5) * 34;
    slot.t = 0;
    slot.max = 0.32 + Math.random() * 0.22;
    slot.scale = 0.7 + Math.random() * 0.7;
  }

  function writeRings() {
    for (let i = 0; i < RINGS; i++) {
      const s = splashes[i];
      if (s.live) {
        const u = Math.min(1, s.t / s.max);
        dummy.position.set(s.x, 0.035, s.z);
        dummy.scale.setScalar(s.scale * (0.45 + u * 1.55));
      } else {
        dummy.position.set(0, -4, 0);
        dummy.scale.setScalar(0.001);
      }
      dummy.updateMatrix();
      rings.setMatrixAt(i, dummy.matrix);
    }
    rings.instanceMatrix.needsUpdate = true;
    ringMat.opacity = 0.22;
  }

  write();

  return {
    lines,
    rings,
    setActive(on) {
      lines.visible = !!on;
      rings.visible = !!on;
    },
    update(dt, camX = 0, camZ = 0) {
      if (!lines.visible) return;
      for (const d of drops) {
        d.y -= d.spd * dt;
        d.x += 2.6 * dt;
        d.z += 0.45 * dt;
        if (d.y < 0.05) {
          d.y = 18 + Math.random() * 12;
          d.x = camX + (Math.random() - 0.5) * 70;
          d.z = camZ + (Math.random() - 0.5) * 52;
        }
      }
      write();
      splashWait -= dt;
      if (splashWait <= 0) {
        spawnSplash(camX, camZ);
        spawnSplash(camX, camZ);
        splashWait = 0.045;
      }
      for (const s of splashes) {
        if (!s.live) continue;
        s.t += dt;
        if (s.t >= s.max) s.live = false;
      }
      writeRings();
    },
  };
}

export function applyWetPitch(world, raining) {
  if (!world?.pitch) return;
  world.raining = !!raining;
  if (raining) {
    // Damp turf: darker saturated grass, high roughness, almost no metal so stadium
    // lights never throw a blown-out vertical specular band across the pitch.
    world.pitch.material.color.set(0x7f9a68);
    if ('roughness' in world.pitch.material) world.pitch.material.roughness = 0.88;
    if ('metalness' in world.pitch.material) world.pitch.material.metalness = 0.03;
    if ('envMapIntensity' in world.pitch.material) world.pitch.material.envMapIntensity = 0.18;
    if (world.apron) world.apron.material.color.set(0x1f3f1c);
    if (world.roofShadow) world.roofShadow.material.opacity = Math.min(world.roofShadow.material.opacity, 0.28);
  } else if (world.timeOfDay === 'night') {
    world.pitch.material.color.set(0xffffff);
    if ('roughness' in world.pitch.material) world.pitch.material.roughness = 0.92;
    if ('metalness' in world.pitch.material) world.pitch.material.metalness = 0.02;
    if ('envMapIntensity' in world.pitch.material) world.pitch.material.envMapIntensity = 1;
    if (world.apron) world.apron.material.color.set(0x2f5c28);
  } else if (world.timeOfDay === 'evening') {
    world.pitch.material.color.set(0xf3e2b8);
    if ('roughness' in world.pitch.material) world.pitch.material.roughness = 0.9;
    if ('metalness' in world.pitch.material) world.pitch.material.metalness = 0.03;
    if ('envMapIntensity' in world.pitch.material) world.pitch.material.envMapIntensity = 1;
    if (world.apron) world.apron.material.color.set(0x3a5a28);
  } else {
    world.pitch.material.color.set(0xf0f4e4);
    if ('roughness' in world.pitch.material) world.pitch.material.roughness = 0.92;
    if ('metalness' in world.pitch.material) world.pitch.material.metalness = 0.02;
    if ('envMapIntensity' in world.pitch.material) world.pitch.material.envMapIntensity = 1;
    if (world.apron) world.apron.material.color.set(0x2f5c28);
  }
}
