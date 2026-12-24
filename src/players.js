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
      const stripe = w / 12;
      for (let i = 0; i < 12; i += 2) g.fillRect(i * stripe, 0, stripe, h);
    } else if (kit.pattern === 'hoops') {
      g.fillStyle = kit.patternColor || kit.trim;
      const band = h / 8;
      for (let i = 0; i < 8; i += 2) g.fillRect(0, i * band, w, band);
    }
    g.fillStyle = kit.trim;
    g.fillRect(0, 0, w, 18);
    g.fillRect(0, h - 16, w, 16);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(0, 18, w, 8);
    const ink = luminance(kit.shirt) > 0.62 ? '#1f2937' : '#f8fafc';
    g.fillStyle = ink;
    g.font = 'bold 86px Arial Black, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(number), w * 0.25, h * 0.52);
    g.font = 'bold 108px Arial Black, sans-serif';
    g.fillText(String(number), w * 0.75, h * 0.5);
  }, 256, 256);
}

function faceTexture(skinHex, hairHex) {
  const skin = `#${skinHex.toString(16).padStart(6, '0')}`;
  const hair = `#${hairHex.toString(16).padStart(6, '0')}`;
  return canvasTexture((g, w, h) => {
    g.fillStyle = skin;
    g.fillRect(0, 0, w, h);
    g.fillStyle = hair;
    g.fillRect(0, 0, w, h * 0.3);
    g.fillStyle = 'rgba(0,0,0,0.1)';
    g.fillRect(0, h * 0.3, w, 5);
    g.fillStyle = '#f8fafc';
    g.beginPath();
    g.ellipse(w * 0.34, h * 0.48, 11, 9, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.66, h * 0.48, 11, 9, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1f2937';
    g.beginPath();
    g.ellipse(w * 0.35, h * 0.49, 4.4, 5.2, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.67, h * 0.49, 4.4, 5.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f8fafc';
    g.beginPath();
    g.ellipse(w * 0.33, h * 0.47, 1.6, 1.6, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.65, h * 0.47, 1.6, 1.6, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(50,28,18,0.7)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(w * 0.24, h * 0.38);
    g.lineTo(w * 0.44, h * 0.4);
    g.moveTo(w * 0.56, h * 0.4);
    g.lineTo(w * 0.76, h * 0.38);
    g.stroke();
    g.strokeStyle = 'rgba(90,50,36,0.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.5);
    g.lineTo(w * 0.47, h * 0.63);
    g.stroke();
    g.fillStyle = 'rgba(120,50,40,0.78)';
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.72, 12, 5, 0, 0, Math.PI);
    g.fill();
  }, 128, 128);
}

function nameTexture(label) {
  return canvasTexture((g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = 'bold 40px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(8, 12, 10, 0.72)';
    g.strokeText(label, w / 2, h / 2);
    g.fillStyle = 'rgba(255,255,255,0.98)';
    g.fillText(label, w / 2, h / 2);
  }, 256, 72);
}

function cursorNumberTexture(label) {
  return canvasTexture((g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = 'bold 52px Arial Black, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(8, 16, 28, 0.8)';
    g.strokeText(label, w / 2, h / 2);
    g.fillStyle = '#f8fafc';
    g.fillText(label, w / 2, h / 2);
  }, 64, 64);
}

function limb(mat, radius, length) {
  const pivot = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 3, 8), mat);
  mesh.position.y = -length / 2 - radius * 0.12;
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

  const shadowMap = canvasTexture((g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.72)';
    g.beginPath();
    g.ellipse(w * 0.38, h * 0.66, w * 0.18, h * 0.11, -0.55, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(w * 0.56, h * 0.4, w * 0.26, h * 0.13, -0.62, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(w * 0.76, h * 0.2, w * 0.12, h * 0.08, -0.5, 0, Math.PI * 2);
    g.fill();
  }, 64, 64);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.45, 1.02),
    new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity: 0.7, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.rotation.z = 0.32;
  shadow.position.set(-1.18, 0.024, 0.28);

  const hips = new THREE.Group();
  hips.position.y = 1.04;
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.2), shorts);
  pelvis.position.y = -0.02;
  hips.add(pelvis);
  const shortL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.064, 0.2, 8), shorts);
  const shortR = shortL.clone();
  shortL.position.set(0, -0.16, 0.078);
  shortR.position.set(0, -0.16, -0.078);
  hips.add(shortL, shortR);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.208, 0.172, 0.56, 12), shirt);
  torso.position.y = 0.37;
  torso.scale.set(1.08, 1, 0.82);

  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.214, 10, 8), shirt);
  shoulders.scale.set(1.28, 0.46, 0.8);
  shoulders.position.y = 0.57;

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 6, 12), trim);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.59;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.08, 8), skin);
  neck.position.y = 0.63;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.112, 12, 10),
    new THREE.MeshLambertMaterial({ map: faceTexture(skinHex, hairHex) }),
  );
  head.position.set(0.012, 0.82, 0);
  head.rotation.y = Math.PI / 2;
  head.scale.set(0.9, 1.12, 0.88);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.114, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hairMat,
  );
  hair.position.set(0, 0.835, -0.01);
  hair.scale.set(0.98, 1.06, 0.98);
  const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.04, 0.055), hairMat);
  fringe.position.set(0.02, 0.825, 0.058);

  const leftArm = limb(shirt, 0.052, 0.24);
  const rightArm = limb(shirt, 0.052, 0.24);
  leftArm.position.set(0, 0.53, 0.196);
  rightArm.position.set(0, 0.53, -0.196);
  const cuffL = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.04, 8), trim);
  const cuffR = cuffL.clone();
  cuffL.position.y = -0.24;
  cuffR.position.y = -0.24;
  leftArm.add(cuffL);
  rightArm.add(cuffR);
  const leftFore = limb(opts.keeper ? glove : skin, 0.036, 0.22);
  const rightFore = limb(opts.keeper ? glove : skin, 0.036, 0.22);
  leftFore.position.y = -0.28;
  rightFore.position.y = -0.28;
  leftArm.add(leftFore);
  rightArm.add(rightFore);
  const handMat = opts.keeper ? glove : skin;
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), handMat);
  const rightHand = leftHand.clone();
  leftHand.position.y = -0.32;
  rightHand.position.y = -0.32;
  leftFore.add(leftHand);
  rightFore.add(rightHand);

  const leftLeg = limb(shorts, 0.068, 0.24);
  const rightLeg = limb(shorts, 0.068, 0.24);
  leftLeg.position.set(0, 0, 0.086);
  rightLeg.position.set(0, 0, -0.086);
  const leftShin = limb(socks, 0.05, 0.4);
  const rightShin = limb(socks, 0.05, 0.4);
  leftShin.position.y = -0.38;
  rightShin.position.y = -0.38;
  leftLeg.add(leftShin);
  rightLeg.add(rightShin);

  const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.08), boot);
  const rightBoot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.08), boot);
  leftBoot.position.set(0.05, -0.46, 0);
  rightBoot.position.set(0.05, -0.46, 0);
  leftShin.add(leftBoot);
  rightShin.add(rightBoot);

  const sockBandL = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.035, 8), trim);
  const sockBandR = sockBandL.clone();
  sockBandL.position.y = -0.06;
  sockBandR.position.y = -0.06;
  leftShin.add(sockBandL);
  rightShin.add(sockBandR);

  hips.add(torso, shoulders, collar, neck, head, hair, fringe, leftArm, rightArm, leftLeg, rightLeg);

  const nameMap = nameTexture('PLAYER');
  const indicator = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: nameMap,
      transparent: true,
      depthTest: false,
    }),
  );
  indicator.scale.set(1.42, 0.38, 1);
  indicator.position.y = 2.18;
  indicator.visible = false;

  const cursor = new THREE.Mesh(
    new THREE.ConeGeometry(0.13, 0.22, 3),
    new THREE.MeshBasicMaterial({ color: 0x2f6fe0 }),
  );
  cursor.rotation.x = Math.PI;
  cursor.position.y = 1.92;
  cursor.visible = false;
  const cursorNum = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: cursorNumberTexture(String(opts.number ?? ((index % 7) + 1))),
      transparent: true,
      depthTest: false,
    }),
  );
  cursorNum.scale.set(0.3, 0.3, 1);
  cursorNum.position.y = 2.04;
  cursorNum.visible = false;

  const arrow = indicator;
  const ring = cursor;

  root.add(shadow, cursor, cursorNum, hips, indicator);
  root.scale.setScalar(1.24);

  root.userData = {
    shadow,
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
    cursor,
    cursorNum,
    indicator,
    nameSprite: indicator,
    nameLabel: '',
    setName(label) {
      const next = nameTexture(label || 'PLAYER');
      indicator.material.map = next;
      indicator.material.needsUpdate = true;
      this.nameLabel = label;
    },
    run: Math.random() * 10,
    celebrateT: 0,
  };
  return root;
}

export function animatePlayer(mesh, pose, dt) {
  const u = mesh.userData;
  const speed = pose.speed || 0;
  const moving = speed > 0.35;
  u.run += dt * (moving ? 9.1 + speed * 2.05 : 1.6);
  const amp = moving ? Math.min(1.32, 0.78 + speed * 0.14) : 0.05;
  const swing = Math.sin(u.run) * amp;
  const knee = Math.max(0, -Math.sin(u.run)) * amp * 1.18;
  const kneeOpp = Math.max(0, Math.sin(u.run)) * amp * 1.18;
  const turn = Math.max(-0.35, Math.min(0.35, pose.turn || 0));

  u.leftLeg.rotation.z = swing;
  u.rightLeg.rotation.z = -swing;
  u.leftLeg.rotation.x = 0;
  u.rightLeg.rotation.x = 0;
  u.leftShin.rotation.z = knee;
  u.rightShin.rotation.z = kneeOpp;
  u.leftArm.rotation.x = moving ? swing * 0.92 : 0.06;
  u.rightArm.rotation.x = moving ? -swing * 0.92 : -0.06;
  u.leftArm.rotation.z = moving ? -0.1 - swing * 0.12 : -0.08;
  u.rightArm.rotation.z = moving ? 0.1 + swing * 0.12 : 0.08;
  u.leftFore.rotation.z = -0.42 - Math.abs(swing) * 0.18;
  u.rightFore.rotation.z = 0.42 + Math.abs(swing) * 0.18;
  u.hips.position.y = 1.04 + Math.abs(Math.sin(u.run)) * (moving ? 0.045 : 0.008);
  u.hips.rotation.y = turn * 0.45;
  u.torso.rotation.x = moving ? 0.28 + Math.min(0.22, speed * 0.022) : 0.03;
  u.torso.rotation.z = -turn * 0.35;
  u.head.rotation.z = Math.sin(u.run * 0.5) * 0.04;
  mesh.rotation.x = 0;
  mesh.rotation.z = moving ? -turn * 0.14 : 0;
  mesh.position.y = 0;
  if (!moving) {
    u.leftLeg.rotation.z = 0.1;
    u.rightLeg.rotation.z = -0.12;
    u.leftShin.rotation.z = 0.14;
    u.rightShin.rotation.z = 0.16;
    u.leftArm.rotation.x = 0.08;
    u.rightArm.rotation.x = -0.06;
    u.leftArm.rotation.z = -0.08;
    u.rightArm.rotation.z = 0.1;
    u.leftFore.rotation.z = -0.28;
    u.rightFore.rotation.z = 0.26;
    u.torso.rotation.x = 0.08;
    u.head.rotation.x = pose.hasBall ? 0.16 : 0.04;
  }

  if (pose.hasBall && moving) {
    u.torso.rotation.x = 0.22;
    u.leftArm.rotation.z -= 0.16;
    u.rightArm.rotation.z += 0.16;
    u.head.rotation.x = 0.14;
  } else {
    u.head.rotation.x = 0;
  }

  if (pose.charge > 0) {
    const c = Math.min(1, pose.charge);
    u.torso.rotation.x = -0.08;
    u.torso.rotation.z = 0.18 + c * 0.12;
    u.rightLeg.rotation.x = 0.28 + c * 0.12;
    u.rightLeg.rotation.z = 0.72 + c * 0.22;
    u.rightShin.rotation.z = 0.82 + c * 0.16;
    u.leftLeg.rotation.z = -0.22;
    u.leftLeg.rotation.x = -0.08;
    u.leftShin.rotation.z = 0.28;
    u.rightArm.rotation.x = 0.22;
    u.leftArm.rotation.x = -0.55;
    u.rightArm.rotation.z = 0.32;
    u.leftArm.rotation.z = -0.72;
    u.leftFore.rotation.z = -0.22;
    u.rightFore.rotation.z = 0.28;
    u.hips.rotation.y = -0.38 * c;
    u.hips.position.y = 0.98;
    mesh.position.y = 0.01;
  }

  if (pose.kickT > 0) {
    const window = pose.shot ? 0.42 : 0.28;
    const t = 1 - Math.min(1, pose.kickT / window);
    const kick = Math.sin(t * Math.PI);
    const power = pose.shot ? 1.72 : 1.28;
    u.rightLeg.rotation.x = -0.38 * kick;
    u.rightLeg.rotation.z = -power * kick;
    u.rightShin.rotation.z = 0.18 * kick;
    u.leftLeg.rotation.z = 0.22;
    u.leftShin.rotation.z = 0.2;
    u.rightArm.rotation.x = -0.7 * kick;
    u.leftArm.rotation.x = 0.62 * kick;
    u.rightArm.rotation.z = 0.16 * kick;
    u.leftArm.rotation.z = -0.22 * kick;
    u.torso.rotation.x = (pose.shot ? 0.34 : 0.18) * kick;
    u.torso.rotation.z = -0.16 * kick;
    u.hips.rotation.y = 0.24 * kick;
  }

  if (pose.tackleT > 0) {
    const slide = pose.slide ? 1 : 0.62;
    mesh.rotation.z = pose.slide ? -1.52 : -0.92 * slide;
    mesh.rotation.x = pose.slide ? 0.12 : 0.1 * slide;
    mesh.position.y = pose.slide ? 0.0 : 0.03;
    u.hips.position.y = pose.slide ? 0.12 : 0.58;
    u.rightLeg.rotation.z = pose.slide ? -1.88 : -1.35;
    u.rightLeg.rotation.x = pose.slide ? -0.12 : 0;
    u.leftLeg.rotation.z = pose.slide ? 0.92 : 0.38;
    u.leftShin.rotation.z = pose.slide ? 1.05 : 0.34;
    u.rightShin.rotation.z = 0.04;
    u.leftArm.rotation.z = pose.slide ? -0.72 : -1.28;
    u.rightArm.rotation.z = pose.slide ? 0.38 : 0.72;
    u.leftArm.rotation.x = pose.slide ? -0.28 : -0.55;
    u.rightArm.rotation.x = pose.slide ? 0.42 : 0;
    u.torso.rotation.x = pose.slide ? 0.06 : 0.42;
  }

  if (pose.diveT > 0) {
    const side = pose.diveSide || 1;
    mesh.rotation.x = side * 1.42;
    mesh.rotation.z = side * 0.18;
    mesh.position.y = 0.16;
    u.leftArm.rotation.z = -1.55;
    u.rightArm.rotation.z = 1.55;
    u.leftArm.rotation.x = -0.35;
    u.rightArm.rotation.x = 0.35;
    u.leftFore.rotation.z = -0.12;
    u.rightFore.rotation.z = 0.12;
    u.leftLeg.rotation.z = 0.35;
    u.rightLeg.rotation.z = -0.55;
    u.hips.position.y = 0.66;
    u.torso.rotation.x = 0.18;
  }

  if (pose.hold) {
    u.leftArm.rotation.z = -1.05;
    u.rightArm.rotation.z = 1.05;
    u.leftFore.rotation.z = -0.7;
    u.rightFore.rotation.z = 0.7;
    u.torso.rotation.x = 0.12;
  }

  if (pose.concede) {
    mesh.rotation.x = 0.08;
    mesh.position.y = 0;
    u.torso.rotation.x = 0.42;
    u.head.rotation.x = 0.28;
    u.leftArm.rotation.z = -0.55;
    u.rightArm.rotation.z = 0.55;
    u.leftFore.rotation.z = -0.85;
    u.rightFore.rotation.z = 0.85;
    u.leftLeg.rotation.z = 0.12;
    u.rightLeg.rotation.z = -0.12;
  }

  if (pose.celebrate) {
    u.celebrateT += dt;
    if (pose.huddle) {
      mesh.position.y = 0;
      const hugRight = pose.huddleArm !== 'left';
      u.leftArm.rotation.x = hugRight ? -0.2 : -1.72;
      u.rightArm.rotation.x = hugRight ? -1.72 : -0.2;
      u.leftArm.rotation.z = hugRight ? -0.18 : -1.28;
      u.rightArm.rotation.z = hugRight ? 1.28 : 0.18;
      u.leftFore.rotation.z = hugRight ? -0.1 : -0.85;
      u.rightFore.rotation.z = hugRight ? 0.85 : 0.1;
      u.torso.rotation.x = 0.02;
      u.head.rotation.z = hugRight ? 0.08 : -0.08;
      u.leftLeg.rotation.z = 0.03;
      u.rightLeg.rotation.z = -0.03;
      u.leftShin.rotation.z = 0.02;
      u.rightShin.rotation.z = 0.02;
    } else {
      const hop = Math.abs(Math.sin(u.celebrateT * 7.2)) * 0.16;
      mesh.position.y = hop;
      u.leftArm.rotation.x = -2.95;
      u.rightArm.rotation.x = 2.95;
      u.leftArm.rotation.z = -0.18;
      u.rightArm.rotation.z = 0.18;
      u.leftFore.rotation.z = -0.12;
      u.rightFore.rotation.z = 0.12;
      u.torso.rotation.x = -0.12;
      u.head.rotation.z = -0.1;
      u.leftLeg.rotation.z = Math.sin(u.celebrateT * 10) * 0.55;
      u.rightLeg.rotation.z = -Math.sin(u.celebrateT * 10) * 0.55;
      u.leftShin.rotation.z = Math.max(0, Math.sin(u.celebrateT * 10)) * 0.46;
      u.rightShin.rotation.z = Math.max(0, -Math.sin(u.celebrateT * 10)) * 0.46;
    }
  } else {
    u.celebrateT = 0;
  }
}

export function setKit(mesh, kit) {
  void mesh;
  void kit;
}
