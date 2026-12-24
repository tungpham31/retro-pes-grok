import * as THREE from 'three';

const SKINS = [0xf1c7a1, 0xc68642, 0x8d5524, 0xe0ac69, 0xffdbac, 0xa86b3c];

export function createPlayerMesh(kit, index) {
  const root = new THREE.Group();
  const skin = new THREE.MeshLambertMaterial({ color: SKINS[index % SKINS.length] });
  const shirt = new THREE.MeshLambertMaterial({ color: kit.shirt });
  const shorts = new THREE.MeshLambertMaterial({ color: kit.shorts });
  const socks = new THREE.MeshLambertMaterial({ color: kit.socks });
  const trim = new THREE.MeshLambertMaterial({ color: kit.trim });
  const boot = new THREE.MeshLambertMaterial({ color: 0x111827 });

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.48, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;

  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.28), shorts);
  hips.position.y = 0.78;

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.58, 0.32), shirt);
  torso.position.y = 1.16;

  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.34), trim);
  collar.position.y = 1.42;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), skin);
  head.position.y = 1.64;

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.205, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: index % 2 ? 0x1f2937 : 0x3f2a1d }),
  );
  hair.position.y = 1.68;

  function limb(mat, w, h, d) {
    const pivot = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.y = -h / 2;
    pivot.add(mesh);
    return pivot;
  }

  const leftArm = limb(shirt, 0.14, 0.48, 0.14);
  const rightArm = limb(shirt, 0.14, 0.48, 0.14);
  leftArm.position.set(0, 1.38, 0.28);
  rightArm.position.set(0, 1.38, -0.28);

  const leftLeg = limb(socks, 0.16, 0.62, 0.16);
  const rightLeg = limb(socks, 0.16, 0.62, 0.16);
  leftLeg.position.set(0, 0.68, 0.12);
  rightLeg.position.set(0, 0.68, -0.12);

  const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.16), boot);
  const rightBoot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.16), boot);
  leftBoot.position.set(0.06, -0.64, 0);
  rightBoot.position.set(0.06, -0.64, 0);
  leftLeg.add(leftBoot);
  rightLeg.add(rightBoot);

  const arrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.38, 4),
    new THREE.MeshBasicMaterial({ color: 0xf0c14b }),
  );
  arrow.rotation.x = Math.PI;
  arrow.position.y = 2.15;
  arrow.visible = false;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.58, 20),
    new THREE.MeshBasicMaterial({ color: 0xf0c14b, side: THREE.DoubleSide, transparent: true, opacity: 0.95 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  ring.visible = false;

  root.add(shadow, ring, hips, torso, collar, head, hair, leftArm, rightArm, leftLeg, rightLeg, arrow);
  root.scale.setScalar(1.55);
  root.userData = { leftArm, rightArm, leftLeg, rightLeg, arrow, ring, run: Math.random() * 10 };
  return root;
}

export function animatePlayer(mesh, speed, dt, kicking, tackling) {
  const u = mesh.userData;
  u.run += dt * (4 + speed * 1.6);
  const swing = Math.min(0.7, speed * 0.12) * Math.sin(u.run);
  u.leftLeg.rotation.z = swing;
  u.rightLeg.rotation.z = -swing;
  u.leftArm.rotation.z = -swing * 0.7;
  u.rightArm.rotation.z = swing * 0.7;
  if (kicking > 0) {
    u.rightLeg.rotation.z = -1.15 * Math.sin(Math.min(1, kicking / 0.18) * Math.PI);
  }
  if (tackling > 0) {
    mesh.rotation.z = -0.7;
  } else {
    mesh.rotation.z = 0;
  }
}

export function setKit(mesh, kit) {
  // Kits are baked at creation; rematch rebuilds players.
  void mesh;
  void kit;
}
