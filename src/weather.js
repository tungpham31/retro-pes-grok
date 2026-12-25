import * as THREE from 'three';

const COUNT = 460;

export function createRain(scene) {
  const positions = new Float32Array(COUNT * 6);
  const drops = [];
  for (let i = 0; i < COUNT; i++) {
    drops.push({
      x: (Math.random() - 0.5) * 120,
      y: Math.random() * 28,
      z: (Math.random() - 0.5) * 90,
      len: 0.55 + Math.random() * 0.7,
      spd: 16 + Math.random() * 10,
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({
    color: 0xd7e8ff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.visible = false;
  lines.renderOrder = 6;
  scene.add(lines);

  function write() {
    for (let i = 0; i < COUNT; i++) {
      const d = drops[i];
      const i6 = i * 6;
      positions[i6] = d.x;
      positions[i6 + 1] = d.y;
      positions[i6 + 2] = d.z;
      positions[i6 + 3] = d.x + 0.18;
      positions[i6 + 4] = d.y - d.len;
      positions[i6 + 5] = d.z + 0.08;
    }
    geo.attributes.position.needsUpdate = true;
  }

  write();

  return {
    lines,
    setActive(on) {
      lines.visible = !!on;
    },
    update(dt, camX = 0, camZ = 0) {
      if (!lines.visible) return;
      for (const d of drops) {
        d.y -= d.spd * dt;
        d.x += 3.4 * dt;
        d.z += 0.7 * dt;
        if (d.y < 0.05) {
          d.y = 18 + Math.random() * 12;
          d.x = camX + (Math.random() - 0.5) * 70;
          d.z = camZ + (Math.random() - 0.5) * 52;
        }
      }
      write();
    },
  };
}

export function applyWetPitch(world, raining) {
  if (!world?.pitch) return;
  world.raining = !!raining;
  if (raining) {
    world.pitch.material.color.set(0xb7c9a4);
    if (world.apron) world.apron.material.color.set(0x244820);
    if (world.roofShadow) world.roofShadow.material.opacity = Math.min(world.roofShadow.material.opacity, 0.28);
  } else if (world.timeOfDay === 'night') {
    world.pitch.material.color.set(0xffffff);
    if (world.apron) world.apron.material.color.set(0x2f5c28);
  } else {
    world.pitch.material.color.set(0xf0f4e4);
    if (world.apron) world.apron.material.color.set(0x2f5c28);
  }
}
