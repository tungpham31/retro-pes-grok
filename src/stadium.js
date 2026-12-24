import * as THREE from 'three';

export const PITCH = {
  length: 105,
  width: 68,
  halfL: 52.5,
  halfW: 34,
  goalW: 7.32,
  goalH: 2.44,
};

function canvasTexture(draw, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function pitchTexture() {
  return canvasTexture((g, w, h) => {
    const stripes = 14;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 === 0 ? '#2f9a40' : '#278a38';
      g.fillRect((i * w) / stripes, 0, w / stripes + 1, h);
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, 1024, 680);
}

function adTexture(label, bg, fg) {
  return canvasTexture((g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.font = 'bold 54px Arial Black, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, w / 2, h / 2 + 2);
  }, 512, 128);
}

function addLine(group, x, z, w, d) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.03, d),
    new THREE.MeshLambertMaterial({ color: 0xf4f7fb }),
  );
  mesh.position.set(x, 0.03, z);
  group.add(mesh);
}

function addRing(group, radius, x = 0, z = 0) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.08, radius + 0.08, 48),
    new THREE.MeshBasicMaterial({ color: 0xf4f7fb, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, 0.035, z);
  group.add(ring);
}

function makeGoal(xSign) {
  const goal = new THREE.Group();
  const postMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
  const postGeo = new THREE.CylinderGeometry(0.12, 0.12, PITCH.goalH, 8);
  const left = new THREE.Mesh(postGeo, postMat);
  const right = new THREE.Mesh(postGeo, postMat);
  left.position.set(0, PITCH.goalH / 2, -PITCH.goalW / 2);
  right.position.set(0, PITCH.goalH / 2, PITCH.goalW / 2);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, PITCH.goalW + 0.12, 8), postMat);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(0, PITCH.goalH, 0);

  const netMat = new THREE.MeshBasicMaterial({
    color: 0xe5eefc,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    wireframe: true,
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(PITCH.goalW, PITCH.goalH, 10, 6), netMat);
  back.position.set(xSign * 1.7, PITCH.goalH / 2, 0);
  back.rotation.y = Math.PI / 2;
  const sideGeo = new THREE.PlaneGeometry(1.7, PITCH.goalH, 4, 6);
  const sideL = new THREE.Mesh(sideGeo, netMat);
  const sideR = new THREE.Mesh(sideGeo, netMat);
  sideL.position.set(xSign * 0.85, PITCH.goalH / 2, -PITCH.goalW / 2);
  sideR.position.set(xSign * 0.85, PITCH.goalH / 2, PITCH.goalW / 2);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(1.7, PITCH.goalW, 4, 8), netMat);
  roof.rotation.x = Math.PI / 2;
  roof.position.set(xSign * 0.85, PITCH.goalH, 0);

  goal.add(left, right, bar, back, sideL, sideR, roof);
  goal.position.x = xSign * PITCH.halfL;
  return goal;
}

function makeFlag(x, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 1.6, 6),
    new THREE.MeshLambertMaterial({ color: 0xf8fafc }),
  );
  pole.position.y = 0.8;
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.42),
    new THREE.MeshLambertMaterial({ color: 0xf0c14b, side: THREE.DoubleSide }),
  );
  flag.position.set(0.36, 1.35, 0);
  g.add(pole, flag);
  g.position.set(x, 0, z);
  return g;
}

function makeStand(x, z, w, d, h, rotY) {
  const stand = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshLambertMaterial({ color: 0x1b3f78 }),
  );
  base.position.y = h / 2;
  stand.add(base);

  const colors = [0xf0c14b, 0xf8fafc, 0xef4444, 0x38bdf8, 0x22c55e, 0xfb7185];
  const crowdGeo = new THREE.BoxGeometry(0.38, 0.38, 0.38);
  const count = Math.floor((w * d) / 2.4);
  const crowd = new THREE.InstancedMesh(crowdGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), count);
  const dummy = new THREE.Object3D();
  let i = 0;
  for (let ix = -w / 2 + 0.6; ix < w / 2 - 0.4 && i < count; ix += 0.7) {
    for (let iz = -d / 2 + 0.5; iz < d / 2 - 0.3 && i < count; iz += 0.7) {
      dummy.position.set(ix, h + 0.2 + ((iz + d / 2) / d) * 1.4, iz);
      dummy.updateMatrix();
      crowd.setMatrixAt(i, dummy.matrix);
      crowd.setColorAt(i, new THREE.Color(colors[(i * 7) % colors.length]));
      i++;
    }
  }
  crowd.count = i;
  stand.add(crowd);
  stand.position.set(x, 0, z);
  stand.rotation.y = rotY;
  return stand;
}

function makeFloodlight(x, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.28, 16, 8),
    new THREE.MeshLambertMaterial({ color: 0x94a3b8 }),
  );
  pole.position.y = 8;
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 1.1, 0.5),
    new THREE.MeshLambertMaterial({ color: 0xe2e8f0, emissive: 0xfef3c7, emissiveIntensity: 0.55 }),
  );
  head.position.y = 16.2;
  g.add(pole, head);
  g.position.set(x, 0, z);
  return g;
}

export function buildStadium(scene) {
  scene.background = new THREE.Color(0x79b7e6);
  scene.fog = new THREE.Fog(0x79b7e6, 90, 180);

  const hemi = new THREE.HemisphereLight(0xdbeafe, 0x3f6b32, 0.95);
  const sun = new THREE.DirectionalLight(0xfff4d6, 1.05);
  sun.position.set(-30, 48, 24);
  scene.add(hemi, sun);

  const surround = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 140),
    new THREE.MeshLambertMaterial({ color: 0x1f6b34 }),
  );
  surround.rotation.x = -Math.PI / 2;
  surround.position.y = -0.02;
  scene.add(surround);

  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.length, PITCH.width),
    new THREE.MeshLambertMaterial({ map: pitchTexture() }),
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = 0.01;
  scene.add(pitch);

  const lines = new THREE.Group();
  const L = PITCH.halfL;
  const W = PITCH.halfW;
  addLine(lines, 0, -W, PITCH.length, 0.12);
  addLine(lines, 0, W, PITCH.length, 0.12);
  addLine(lines, -L, 0, 0.12, PITCH.width);
  addLine(lines, L, 0, 0.12, PITCH.width);
  addLine(lines, 0, 0, 0.12, PITCH.width);
  addRing(lines, 9.15);
  addLine(lines, 0, 0, 0.28, 0.28);

  for (const s of [-1, 1]) {
    const boxFront = s * (L - 16.5);
    addLine(lines, boxFront, 0, 0.12, 40.32);
    addLine(lines, s * (L - 8.25), -20.16, 16.5, 0.12);
    addLine(lines, s * (L - 8.25), 20.16, 16.5, 0.12);
    const sixFront = s * (L - 5.5);
    addLine(lines, sixFront, 0, 0.12, 18.32);
    addLine(lines, s * (L - 2.75), -9.16, 5.5, 0.12);
    addLine(lines, s * (L - 2.75), 9.16, 5.5, 0.12);
    addLine(lines, s * (L - 11), 0, 0.28, 0.28);
  }
  scene.add(lines);

  scene.add(makeGoal(-1), makeGoal(1));
  scene.add(
    makeFlag(-L, -W),
    makeFlag(-L, W),
    makeFlag(L, -W),
    makeFlag(L, W),
  );

  const ads = [
    ['PITCH ELEVEN', '#0b2a6b', '#f0c14b'],
    ['ARCADE CUP', '#9f1239', '#fff7d6'],
    ['MATCH DAY', '#14532d', '#f0c14b'],
    ['GOAL RUSH', '#1e3a8a', '#f8fafc'],
  ];
  const adGroup = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const [label, bg, fg] = ads[i % ads.length];
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(10.2, 1.15, 0.28),
      new THREE.MeshLambertMaterial({ map: adTexture(label, bg, fg) }),
    );
    board.position.set(-46 + i * 10.2, 0.7, -W - 1.5);
    adGroup.add(board);
    const board2 = board.clone();
    board2.position.z = W + 1.5;
    board2.rotation.y = Math.PI;
    adGroup.add(board2);
  }
  scene.add(adGroup);

  scene.add(makeStand(0, -W - 12, 118, 14, 7.5, 0));
  scene.add(makeStand(0, W + 12, 118, 14, 6.2, Math.PI));
  scene.add(makeStand(-L - 12, 0, 78, 12, 6.5, Math.PI / 2));
  scene.add(makeStand(L + 12, 0, 78, 12, 6.5, -Math.PI / 2));

  scene.add(
    makeFloodlight(-L - 8, -W - 8),
    makeFloodlight(-L - 8, W + 8),
    makeFloodlight(L + 8, -W - 8),
    makeFloodlight(L + 8, W + 8),
  );

  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 16, 12),
    new THREE.MeshLambertMaterial({ color: 0xf8fafc }),
  );
  const ballShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 }),
  );
  ballShadow.rotation.x = -Math.PI / 2;
  scene.add(ball, ballShadow);

  return { ball, ballShadow };
}
