import * as THREE from 'three';

const SKINS = [0xf1c7a1, 0xc68642, 0x8d5524, 0xe0ac69, 0xffdbac, 0xa86b3c, 0xd4a574];
const HAIRS = [0x1c1917, 0x3f2a1d, 0x111827, 0x6b4423, 0x292524, 0x44403c, 0x7c4a2d];

function canvasTexture(draw, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function luminance(hex) {
  const n = hex.replace('#', '');
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  return (r * 0.3 + g * 0.59 + b * 0.11) / 255;
}

function kitTexture(kit, number) {
  return canvasTexture((g, w, h) => {
    g.fillStyle = kit.shirt;
    g.fillRect(0, 0, w, h);
    if (kit.pattern === 'stripes') {
      g.fillStyle = kit.patternColor || kit.trim;
      const stripe = w / 10;
      for (let i = 0; i < 10; i += 2) g.fillRect(i * stripe, 0, stripe, h);
    } else if (kit.pattern === 'hoops') {
      g.fillStyle = kit.patternColor || kit.trim;
      const band = h / 8;
      for (let i = 0; i < 8; i += 2) g.fillRect(0, i * band, w, band);
    }
    g.fillStyle = kit.trim;
    g.fillRect(0, 0, w, 18);
    g.fillRect(0, h - 16, w, 16);
    g.fillStyle = luminance(kit.shirt) > 0.62 ? '#1f2937' : '#f8fafc';
    g.font = 'bold 92px Arial Black, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(number), w * 0.5, h * 0.52);
    g.font = 'bold 28px Arial, sans-serif';
    g.fillText(String(number), w * 0.18, h * 0.28);
  }, 256, 256);
}

function faceTexture(skinHex, hairHex) {
  const skin = `#${skinHex.toString(16).padStart(6, '0')}`;
  const hair = `#${hairHex.toString(16).padStart(6, '0')}`;
  return canvasTexture((g, w, h) => {
    g.fillStyle = skin;
    g.fillRect(0, 0, w, h);
    g.fillStyle = hair;
    g.fillRect(0, 0, w, h * 0.34);
    g.fillStyle = '#1f2937';
    g.beginPath();
    g.ellipse(w * 0.36, h * 0.48, 5, 7, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.64, h * 0.48, 5, 7, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(60,30,20,0.55)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(w * 0.28, h * 0.38);
    g.lineTo(w * 0.44, h * 0.4);
    g.moveTo(w * 0.56, h * 0.4);
    g.lineTo(w * 0.72, h * 0.38);
    g.stroke();
    g.strokeStyle = 'rgba(120,50,40,0.7)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(w * 0.5, h * 0.66, 10, 0.15, Math.PI - 0.15);
    g.stroke();
  }, 64, 64);
}

function markShadows(root) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}

function limb(mat, radius, length) {
  const pivot = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 2, 6), mat);
  mesh.position.y = -length / 2 - radius * 0.15;
  pivot.add(mesh);
  return pivot;
}

export function createPlayerMesh(kit, index, opts = {}) {
  const root = new THREE.Group();
  const skinHex = SKINS[index % SKINS.length];
  const hairHex = HAIRS[(index * 3) % HAIRS.length];
  const skin = new THREE.MeshLambertMaterial({ color: skinHex });
  const shirt = new THREE.MeshLambertMaterial({ map: kitTexture(kit, opts.number ?? ((index % 7) + 1)) });
  const shorts = new THREE.MeshLambertMaterial({ color: kit.shorts });
  const socks = new THREE.MeshLambertMaterial({ color: kit.socks });
  const trim = new THREE.MeshLambertMaterial({ color: kit.trim });
  const boot = new THREE.MeshLambertMaterial({ color: opts.keeper ? 0xf8fafc : 0x111827 });
  const hairMat = new THREE.MeshLambertMaterial({ color: hairHex });
  const glove = new THREE.MeshLambertMaterial({ color: 0xf8fafc });

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 18),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  shadow.castShadow = false;
  shadow.receiveShadow = false;

  const hips = new THREE.Group();
  hips.position.y = 0.92;
  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.12, 3, 8), shorts);
  pelvis.rotation.z = Math.PI / 2;
  hips.add(pelvis);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.19, 0.54, 10), shirt);
  torso.position.y = 0.34;

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 12), trim);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.6;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8), skin);
  neck.position.y = 0.64;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 12, 10),
    new THREE.MeshLambertMaterial({ map: faceTexture(skinHex, hairHex) }),
  );
  head.position.set(0.02, 0.8, 0);
  head.rotation.y = Math.PI / 2;

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.178, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hair.position.set(0, 0.84, 0);

  const leftArm = limb(shirt, 0.065, 0.22);
  const rightArm = limb(shirt, 0.065, 0.22);
  leftArm.position.set(0, 0.54, 0.24);
  rightArm.position.set(0, 0.54, -0.24);
  const leftFore = limb(opts.keeper ? glove : skin, 0.052, 0.2);
  const rightFore = limb(opts.keeper ? glove : skin, 0.052, 0.2);
  leftFore.position.y = -0.28;
  rightFore.position.y = -0.28;
  leftArm.add(leftFore);
  rightArm.add(rightFore);

  const leftLeg = limb(shorts, 0.08, 0.22);
  const rightLeg = limb(shorts, 0.08, 0.22);
  leftLeg.position.set(0, 0, 0.1);
  rightLeg.position.set(0, 0, -0.1);
  const leftShin = limb(socks, 0.062, 0.24);
  const rightShin = limb(socks, 0.062, 0.24);
  leftShin.position.y = -0.32;
  rightShin.position.y = -0.32;
  leftLeg.add(leftShin);
  rightLeg.add(rightShin);

  const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.11), boot);
  const rightBoot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.11), boot);
  leftBoot.position.set(0.06, -0.34, 0);
  rightBoot.position.set(0.06, -0.34, 0);
  leftShin.add(leftBoot);
  rightShin.add(rightBoot);

  const sockBandL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 8), trim);
  const sockBandR = sockBandL.clone();
  sockBandL.position.y = -0.08;
  sockBandR.position.y = -0.08;
  leftShin.add(sockBandL);
  rightShin.add(sockBandR);

  hips.add(torso, collar, neck, head, hair, leftArm, rightArm, leftLeg, rightLeg);

  const arrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.13, 0.28, 4),
    new THREE.MeshBasicMaterial({ color: 0xf0c14b }),
  );
  arrow.rotation.x = Math.PI;
  arrow.position.y = 2.22;
  arrow.visible = false;
  arrow.castShadow = false;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.5, 22),
    new THREE.MeshBasicMaterial({ color: 0xf0c14b, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  ring.visible = false;
  ring.castShadow = false;

  root.add(shadow, ring, hips, arrow);
  root.scale.setScalar(1.38);
  markShadows(root);
  shadow.castShadow = false;
  ring.castShadow = false;
  arrow.castShadow = false;

  root.userData = {
    hips,
    torso,
    head,
    leftArm,
    rightArm,
    leftFore,
    rightFore,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    arrow,
    ring,
    run: Math.random() * 10,
    celebrateT: 0,
  };
  return root;
}

export function animatePlayer(mesh, pose, dt) {
  const u = mesh.userData;
  const speed = pose.speed || 0;
  const moving = speed > 0.35;
  u.run += dt * (moving ? 5.2 + speed * 1.35 : 1.4);
  const amp = moving ? Math.min(0.85, 0.22 + speed * 0.09) : 0.06;
  const swing = Math.sin(u.run) * amp;
  const knee = Math.max(0, -Math.sin(u.run)) * amp * 1.15;
  const kneeOpp = Math.max(0, Math.sin(u.run)) * amp * 1.15;

  u.leftLeg.rotation.z = swing;
  u.rightLeg.rotation.z = -swing;
  u.leftShin.rotation.z = knee;
  u.rightShin.rotation.z = kneeOpp;
  u.leftArm.rotation.z = -swing * 0.85;
  u.rightArm.rotation.z = swing * 0.85;
  u.leftFore.rotation.z = -0.25 - Math.abs(swing) * 0.2;
  u.rightFore.rotation.z = 0.25 + Math.abs(swing) * 0.2;
  u.hips.position.y = 0.92 + Math.abs(Math.sin(u.run)) * (moving ? 0.035 : 0.008);
  u.torso.rotation.x = moving ? 0.08 : 0.02;
  u.head.rotation.z = Math.sin(u.run * 0.5) * 0.04;
  mesh.rotation.x = 0;
  mesh.rotation.z = 0;
  mesh.position.y = 0;

  if (pose.hasBall && moving) {
    u.torso.rotation.x = 0.14;
    u.leftArm.rotation.z -= 0.12;
    u.rightArm.rotation.z += 0.12;
  }

  if (pose.kickT > 0) {
    const t = 1 - Math.min(1, pose.kickT / 0.28);
    const kick = Math.sin(t * Math.PI);
    u.rightLeg.rotation.z = -1.35 * kick;
    u.rightShin.rotation.z = 0.55 * kick;
    u.leftLeg.rotation.z = 0.25;
    u.rightArm.rotation.z = 0.7 * kick;
    u.leftArm.rotation.z = -0.45 * kick;
    u.torso.rotation.x = 0.18 * kick;
  }

  if (pose.tackleT > 0) {
    const slide = pose.slide ? 1 : 0.55;
    mesh.rotation.z = -0.95 * slide;
    mesh.position.y = pose.slide ? 0.08 : 0.02;
    u.rightLeg.rotation.z = -1.2;
    u.leftLeg.rotation.z = 0.35;
    u.leftArm.rotation.z = -0.8;
    u.rightArm.rotation.z = 0.4;
  }

  if (pose.diveT > 0) {
    const side = pose.diveSide || 1;
    mesh.rotation.x = side * 1.15;
    mesh.position.y = 0.28;
    u.leftArm.rotation.z = -1.3;
    u.rightArm.rotation.z = 1.3;
    u.leftFore.rotation.z = -0.2;
    u.rightFore.rotation.z = 0.2;
    u.hips.position.y = 0.7;
  }

  if (pose.hold) {
    u.leftArm.rotation.z = -1.05;
    u.rightArm.rotation.z = 1.05;
    u.leftFore.rotation.z = -0.7;
    u.rightFore.rotation.z = 0.7;
    u.torso.rotation.x = 0.12;
  }

  if (pose.celebrate) {
    u.celebrateT += dt;
    const hop = Math.abs(Math.sin(u.celebrateT * 8)) * 0.18;
    mesh.position.y = hop;
    u.leftArm.rotation.z = -2.3;
    u.rightArm.rotation.z = 2.3;
    u.leftFore.rotation.z = -0.2;
    u.rightFore.rotation.z = 0.2;
    u.torso.rotation.x = -0.08;
    u.head.rotation.z = -0.15;
  } else {
    u.celebrateT = 0;
  }
}

export function setKit(mesh, kit) {
  void mesh;
  void kit;
}
