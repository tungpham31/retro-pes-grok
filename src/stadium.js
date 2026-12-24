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
  tex.anisotropy = 8;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function pitchTexture() {
  return canvasTexture((g, w, h) => {
    const stripes = 16;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 === 0 ? '#3f8f3a' : '#347a32';
      g.fillRect(0, (i * h) / stripes, w, h / stripes + 1);
    }
    for (let i = 0; i < 2400; i++) {
      const shade = Math.random() > 0.5 ? 255 : 20;
      g.fillStyle = `rgba(${shade},${shade},${shade},${Math.random() * 0.045})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    g.fillStyle = 'rgba(70, 90, 30, 0.12)';
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.5, 90, 70, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(90, 70, 30, 0.1)';
    g.fillRect(0, h * 0.28, w * 0.16, h * 0.44);
    g.fillRect(w * 0.84, h * 0.28, w * 0.16, h * 0.44);

    const x = (m) => ((m + 52.5) / 105) * w;
    const z = (m) => ((m + 34) / 68) * h;
    g.strokeStyle = 'rgba(244,247,251,0.94)';
    g.lineWidth = 4;
    g.strokeRect(x(-52.5), z(-34), x(52.5) - x(-52.5), z(34) - z(-34));
    g.beginPath();
    g.moveTo(x(0), z(-34));
    g.lineTo(x(0), z(34));
    g.stroke();
    g.beginPath();
    g.arc(x(0), z(0), (9.15 / 105) * w, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = 'rgba(244,247,251,0.94)';
    g.beginPath();
    g.arc(x(0), z(0), 4, 0, Math.PI * 2);
    g.fill();

    for (const s of [-1, 1]) {
      const boxX = s < 0 ? x(-52.5) : x(52.5 - 16.5);
      g.strokeRect(boxX, z(-20.16), (16.5 / 105) * w, z(20.16) - z(-20.16));
      const sixX = s < 0 ? x(-52.5) : x(52.5 - 5.5);
      g.strokeRect(sixX, z(-9.16), (5.5 / 105) * w, z(9.16) - z(-9.16));
      g.beginPath();
      g.arc(x(s * 41.5), z(0), 4, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(x(s * 41.5), z(0), (9.15 / 105) * w, s < 0 ? -0.9 : Math.PI - 0.9, s < 0 ? 0.9 : Math.PI + 0.9);
      g.stroke();
    }

    g.save();
    g.translate(x(0), z(0));
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(0, 0, 46, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.font = 'bold 28px Arial Black, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('PE', 0, 2);
    g.restore();
  }, 2048, 1328);
}

function ballTexture() {
  return canvasTexture((g, w, h) => {
    g.fillStyle = '#f4f1ea';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1f2937';
    const spots = [
      [0.5, 0.5, 0.16],
      [0.18, 0.28, 0.11],
      [0.82, 0.28, 0.11],
      [0.18, 0.74, 0.11],
      [0.82, 0.74, 0.11],
      [0.5, 0.12, 0.09],
      [0.5, 0.88, 0.09],
    ];
    for (const [u, v, r] of spots) {
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
        const px = u * w + Math.cos(a) * r * w;
        const py = v * h + Math.sin(a) * r * h;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fill();
    }
  }, 256, 256);
}

function netTexture() {
  return canvasTexture((g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(236,242,255,0.85)';
    g.lineWidth = 2;
    for (let x = 0; x <= w; x += 16) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    for (let y = 0; y <= h; y += 16) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
  }, 256, 256);
}

function adTexture(label, bg, fg) {
  return canvasTexture((g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.font = 'bold 52px Arial Black, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, w / 2, h / 2 + 2);
  }, 512, 128);
}

function skyTexture() {
  return canvasTexture((g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#6eafd8');
    grad.addColorStop(0.45, '#9ec9e8');
    grad.addColorStop(1, '#d7e7c8');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, 16, 256);
}

function makeGoal(xSign) {
  const goal = new THREE.Group();
  const postMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
  const postGeo = new THREE.CylinderGeometry(0.09, 0.09, PITCH.goalH, 10);
  const left = new THREE.Mesh(postGeo, postMat);
  const right = new THREE.Mesh(postGeo, postMat);
  left.position.set(0, PITCH.goalH / 2, -PITCH.goalW / 2);
  right.position.set(0, PITCH.goalH / 2, PITCH.goalW / 2);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, PITCH.goalW + 0.1, 10), postMat);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(0, PITCH.goalH, 0);

  const netMap = netTexture();
  netMap.wrapS = THREE.RepeatWrapping;
  netMap.wrapT = THREE.RepeatWrapping;
  netMap.repeat.set(3, 2);
  const netMat = new THREE.MeshLambertMaterial({
    map: netMap,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(PITCH.goalW, PITCH.goalH, 8, 6), netMat);
  back.position.set(xSign * 1.85, PITCH.goalH / 2, 0);
  back.rotation.y = Math.PI / 2;
  const sideGeo = new THREE.PlaneGeometry(1.85, PITCH.goalH, 4, 6);
  const sideL = new THREE.Mesh(sideGeo, netMat);
  const sideR = new THREE.Mesh(sideGeo, netMat);
  sideL.position.set(xSign * 0.92, PITCH.goalH / 2, -PITCH.goalW / 2);
  sideR.position.set(xSign * 0.92, PITCH.goalH / 2, PITCH.goalW / 2);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(1.85, PITCH.goalW, 4, 8), netMat);
  roof.rotation.x = Math.PI / 2;
  roof.position.set(xSign * 0.92, PITCH.goalH, 0);

  goal.add(left, right, bar, back, sideL, sideR, roof);
  goal.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  back.castShadow = false;
  sideL.castShadow = false;
  sideR.castShadow = false;
  roof.castShadow = false;
  goal.position.x = xSign * PITCH.halfL;
  goal.userData.net = back;
  return goal;
}

function makeFlag(x, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 1.7, 6),
    new THREE.MeshLambertMaterial({ color: 0xf8fafc }),
  );
  pole.position.y = 0.85;
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.42, 6, 2),
    new THREE.MeshLambertMaterial({ color: 0xf0c14b, side: THREE.DoubleSide }),
  );
  flag.position.set(0.38, 1.42, 0);
  pole.castShadow = true;
  flag.castShadow = true;
  g.add(pole, flag);
  g.position.set(x, 0, z);
  g.userData.flag = flag;
  return g;
}

function makeStand(x, z, w, d, h, rotY, seatColor) {
  const stand = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshLambertMaterial({ color: 0x16325f }),
  );
  base.position.y = h / 2;
  base.castShadow = true;
  base.receiveShadow = true;
  stand.add(base);

  const tier = new THREE.Mesh(
    new THREE.BoxGeometry(w - 1.2, 1.4, d * 0.42),
    new THREE.MeshLambertMaterial({ color: seatColor }),
  );
  tier.position.set(0, h + 0.5, d * 0.18);
  tier.castShadow = true;
  stand.add(tier);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(w + 1.5, 0.35, d + 1.2),
    new THREE.MeshLambertMaterial({ color: 0x0f274d }),
  );
  roof.position.set(0, h + 4.4, 0.2);
  roof.castShadow = true;
  stand.add(roof);

  const colors = [0xf0c14b, 0xf8fafc, 0xef4444, 0x38bdf8, 0x22c55e, 0xfb7185, 0x1d4ed8, 0xf97316];
  const bodyGeo = new THREE.CapsuleGeometry(0.12, 0.22, 2, 5);
  const count = Math.floor((w * d) / 2.2);
  const crowd = new THREE.InstancedMesh(bodyGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), count);
  crowd.castShadow = false;
  const dummy = new THREE.Object3D();
  let i = 0;
  for (let ix = -w / 2 + 0.5; ix < w / 2 - 0.3 && i < count; ix += 0.85) {
    for (let iz = -d / 2 + 0.4; iz < d / 2 - 0.25 && i < count; iz += 0.8) {
      const rise = ((iz + d / 2) / d) * 2.1;
      dummy.position.set(ix, h + 0.28 + rise, iz);
      dummy.rotation.y = (i % 5) * 0.2;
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
  stand.userData.crowd = crowd;
  return stand;
}

function makeFloodlight(x, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.26, 18, 8),
    new THREE.MeshLambertMaterial({ color: 0x94a3b8 }),
  );
  pole.position.y = 9;
  pole.castShadow = true;
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 1.2, 0.45),
    new THREE.MeshLambertMaterial({ color: 0xe2e8f0, emissive: 0xfef3c7, emissiveIntensity: 0.35 }),
  );
  head.position.y = 18.3;
  g.add(pole, head);
  g.position.set(x, 0, z);
  return g;
}

function makeDugout(x, z) {
  const g = new THREE.Group();
  const bench = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 1.3, 1.6),
    new THREE.MeshLambertMaterial({ color: 0x1e3a5f }),
  );
  bench.position.y = 0.65;
  bench.castShadow = true;
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(9, 0.12, 2),
    new THREE.MeshLambertMaterial({ color: 0x0f274d }),
  );
  roof.position.y = 1.7;
  g.add(bench, roof);
  g.position.set(x, 0, z);
  return g;
}

export function buildStadium(scene) {
  scene.background = new THREE.Color(0x8ebfe0);
  scene.fog = new THREE.Fog(0xb7d4ea, 110, 210);

  const hemi = new THREE.HemisphereLight(0xe8f3ff, 0x4d7a38, 0.72);
  const sun = new THREE.DirectionalLight(0xfff1cc, 1.35);
  sun.position.set(-36, 52, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 8;
  sun.shadow.camera.far = 140;
  sun.shadow.camera.left = -70;
  sun.shadow.camera.right = 70;
  sun.shadow.camera.top = 55;
  sun.shadow.camera.bottom = -55;
  sun.shadow.bias = -0.0008;
  const fill = new THREE.DirectionalLight(0xdbeafe, 0.28);
  fill.position.set(30, 20, -24);
  scene.add(hemi, sun, fill);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(180, 20, 12),
    new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false }),
  );
  scene.add(sky);

  const surround = new THREE.Mesh(
    new THREE.PlaneGeometry(190, 150),
    new THREE.MeshLambertMaterial({ color: 0x2a6b32 }),
  );
  surround.rotation.x = -Math.PI / 2;
  surround.position.y = -0.03;
  surround.receiveShadow = true;
  scene.add(surround);

  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.length, PITCH.width),
    new THREE.MeshLambertMaterial({ map: pitchTexture() }),
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = 0.01;
  pitch.receiveShadow = true;
  scene.add(pitch);

  const goals = [makeGoal(-1), makeGoal(1)];
  scene.add(goals[0], goals[1]);

  const flags = [
    makeFlag(-PITCH.halfL, -PITCH.halfW),
    makeFlag(-PITCH.halfL, PITCH.halfW),
    makeFlag(PITCH.halfL, -PITCH.halfW),
    makeFlag(PITCH.halfL, PITCH.halfW),
  ];
  scene.add(...flags);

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
      new THREE.BoxGeometry(10.2, 1.05, 0.22),
      new THREE.MeshLambertMaterial({ map: adTexture(label, bg, fg) }),
    );
    board.position.set(-46 + i * 10.2, 0.62, -PITCH.halfW - 1.45);
    board.castShadow = true;
    adGroup.add(board);
    const board2 = board.clone();
    board2.position.z = PITCH.halfW + 1.45;
    board2.rotation.y = Math.PI;
    adGroup.add(board2);
  }
  scene.add(adGroup);

  const stands = [
    makeStand(0, -PITCH.halfW - 13, 122, 16, 8.2, 0, 0x1d4f91),
    makeStand(0, PITCH.halfW + 13, 122, 16, 7.4, Math.PI, 0x1a457f),
    makeStand(-PITCH.halfL - 13, 0, 82, 14, 7.2, Math.PI / 2, 0x18407a),
    makeStand(PITCH.halfL + 13, 0, 82, 14, 7.2, -Math.PI / 2, 0x18407a),
  ];
  scene.add(...stands);

  scene.add(
    makeFloodlight(-PITCH.halfL - 9, -PITCH.halfW - 9),
    makeFloodlight(-PITCH.halfL - 9, PITCH.halfW + 9),
    makeFloodlight(PITCH.halfL + 9, -PITCH.halfW - 9),
    makeFloodlight(PITCH.halfL + 9, PITCH.halfW + 9),
    makeDugout(-12, -PITCH.halfW - 3.2),
    makeDugout(12, -PITCH.halfW - 3.2),
  );

  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 18, 14),
    new THREE.MeshLambertMaterial({ map: ballTexture() }),
  );
  ball.castShadow = true;
  const ballShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.32, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.24, depthWrite: false }),
  );
  ballShadow.rotation.x = -Math.PI / 2;
  scene.add(ball, ballShadow);

  return { ball, ballShadow, flags, goals, stands, sun };
}
