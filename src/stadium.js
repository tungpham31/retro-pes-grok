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

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function pitchTexture() {
  return canvasTexture((g, w, h) => {
    const stripes = 16;
    const bh = h / stripes;
    for (let iz = 0; iz < stripes; iz++) {
      g.fillStyle = iz % 2 === 0 ? '#4d7a34' : '#679448';
      g.fillRect(0, iz * bh, w, bh + 1);
    }
    const cx = w * 0.5;
    const cy = h * 0.5;
    for (let ring = 11; ring >= 1; ring--) {
      const radius = (ring / 11) * 12.6;
      g.beginPath();
      g.ellipse(cx, cy, (radius / 105) * w, (radius / 68) * h, 0, 0, Math.PI * 2);
      g.fillStyle = ring % 2 === 0 ? 'rgba(42, 74, 28, 0.5)' : 'rgba(118, 154, 74, 0.34)';
      g.fill();
    }

    g.fillStyle = 'rgba(92, 78, 42, 0.22)';
    g.fillRect(0, h * 0.3, w * 0.17, h * 0.4);
    g.fillRect(w * 0.83, h * 0.3, w * 0.17, h * 0.4);
    g.fillStyle = 'rgba(86, 74, 40, 0.14)';
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.5, w * 0.09, h * 0.12, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(78, 68, 36, 0.12)';
    g.fillRect(w * 0.02, h * 0.36, w * 0.11, h * 0.28);
    g.fillRect(w * 0.87, h * 0.36, w * 0.11, h * 0.28);

    const img = g.getImageData(0, 0, w, h);
    const data = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const n = hash(x * 0.41 + y * 1.17) * 34 - 17;
        const blade = hash(x * 2.1 + y * 0.17) > 0.58 ? 18 : 0;
        const grain = hash(x * 0.09 + y * 3.4) > 0.52 ? 11 : -6;
        data[i] = Math.max(0, Math.min(255, data[i] + n * 0.42 + blade * 0.18 + grain * 0.3));
        data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n + blade + grain));
        data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n * 0.48 + blade * 0.16 + grain * 0.22));
      }
    }
    g.putImageData(img, 0, 0);

    for (let i = 0; i < 7800; i++) {
      const x = hash(i * 3.1) * w;
      const y = hash(i * 7.7) * h;
      const dark = hash(i * 1.9) > 0.45;
      g.fillStyle = dark
        ? `rgba(18, 46, 14, ${0.08 + hash(i) * 0.12})`
        : `rgba(168, 196, 92, ${0.05 + hash(i) * 0.08})`;
      g.fillRect(x, y, 1 + hash(i * 2) * 1.6, 3 + hash(i * 5) * 6);
    }

    const x = (m) => ((m + 52.5) / 105) * w;
    const z = (m) => ((m + 34) / 68) * h;
    g.strokeStyle = 'rgba(232, 236, 220, 0.78)';
    g.lineWidth = 2.6;
    g.lineJoin = 'miter';
    g.strokeRect(x(-52.5), z(-34), x(52.5) - x(-52.5), z(34) - z(-34));
    g.beginPath();
    g.moveTo(x(0), z(-34));
    g.lineTo(x(0), z(34));
    g.stroke();
    g.beginPath();
    g.arc(x(0), z(0), (9.15 / 105) * w, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = 'rgba(248, 250, 244, 0.96)';
    g.beginPath();
    g.arc(x(0), z(0), 4, 0, Math.PI * 2);
    g.fill();

    for (const s of [-1, 1]) {
      const boxX = s < 0 ? x(-52.5) : x(52.5 - 16.5);
      g.strokeRect(boxX, z(-20.16), (16.5 / 105) * w, z(20.16) - z(-20.16));
      const sixX = s < 0 ? x(-52.5) : x(52.5 - 5.5);
      g.strokeRect(sixX, z(-9.16), (5.5 / 105) * w, z(9.16) - z(-9.16));
      g.beginPath();
      g.arc(x(s * 41.5), z(0), 5, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(x(s * 41.5), z(0), (9.15 / 105) * w, s < 0 ? -0.9 : Math.PI - 0.9, s < 0 ? 0.9 : Math.PI + 0.9);
      g.stroke();
    }
  }, 2048, 1328);
}

function trackTexture() {
  return canvasTexture((g, w, h) => {
    g.fillStyle = '#6d6a60';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) {
      const shade = hash(i * 4.2) > 0.5 ? 210 : 50;
      g.fillStyle = `rgba(${shade},${shade * 0.92},${shade * 0.78},${0.04 + hash(i) * 0.05})`;
      g.fillRect(hash(i * 1.3) * w, hash(i * 2.8) * h, 2, 2);
    }
    g.strokeStyle = 'rgba(214, 206, 190, 0.22)';
    g.lineWidth = 3;
    for (let y = 18; y < h; y += 22) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
  }, 1024, 768);
}

function crowdTexture() {
  return canvasTexture((g, w, h) => {
    g.fillStyle = '#3a342c';
    g.fillRect(0, 0, w, h);
    const shirts = ['#f2ead8', '#d24a3c', '#2f5fad', '#e8d2a4', '#2f6a3c', '#e0b020', '#8a3030', '#f7f4ec', '#1c3f78', '#b33a3a', '#3a5ea0', '#6e1c28', '#d9c27a', '#245c8a'];
    const skins = ['#f0c8a0', '#c68642', '#8d5524', '#e0ac69', '#6b4226', '#d4a574'];
    const banners = [
      ['#9f1239', '#fff7d6'],
      ['#0d3b8c', '#f4f1ea'],
      ['#14532d', '#f0c14b'],
      ['#1e3a8a', '#f8fafc'],
    ];
    const rowH = 22;
    for (let row = 0, y = 0; y < h; row++, y += rowH) {
      const shade = 38 + (row % 2) * 12;
      g.fillStyle = `rgb(${shade + 10},${shade + 6},${shade})`;
      g.fillRect(0, y, w, rowH);
      g.fillStyle = `rgb(${shade - 6},${shade - 8},${shade - 10})`;
      g.fillRect(0, y, w, 7);
      g.fillStyle = 'rgba(12, 10, 8, 0.42)';
      g.fillRect(0, y + rowH - 3, w, 3);
      for (let aisle = 0; aisle < w; aisle += 112) {
        g.fillStyle = '#6a6154';
        g.fillRect(aisle, y, 9, rowH);
        g.fillStyle = 'rgba(255,255,255,0.10)';
        g.fillRect(aisle + 3, y, 1, rowH);
      }
      if (row % 4 === 1) {
        const banner = banners[row % banners.length];
        const bx = 24 + (row * 53) % Math.max(40, w - 190);
        g.fillStyle = banner[0];
        g.fillRect(bx, y + 8, 126, 10);
        g.fillStyle = banner[1];
        g.fillRect(bx + 8, y + 11, 110, 4);
      }
      for (let x = 12; x < w - 10; x += 11) {
        if (x % 112 < 10) continue;
        const cluster = hash(Math.floor(x / 28) * 1.9 + row * 2.1);
        if (cluster < 0.08) continue;
        const shirt = shirts[Math.floor(hash(Math.floor(x / 28) * 3.1 + row * 4.1) * shirts.length)];
        const skin = skins[Math.floor(hash(x * 1.1 + row * 0.9) * skins.length)];
        const bob = Math.floor(hash(x * 2.2 + row) * 2);
        g.fillStyle = shirt;
        g.beginPath();
        g.ellipse(x + 4, y + 14 + bob, 4.4, 5.2, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = skin;
        g.beginPath();
        g.arc(x + 4, y + 8 + bob, 2.7, 0, Math.PI * 2);
        g.fill();
      }
    }
    const fade = g.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, 'rgba(18, 16, 14, 0.28)');
    fade.addColorStop(0.18, 'rgba(18, 16, 14, 0)');
    fade.addColorStop(0.82, 'rgba(18, 16, 14, 0)');
    fade.addColorStop(1, 'rgba(18, 16, 14, 0.22)');
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
  }, 1024, 512);
}

function roofShadowTexture() {
  return canvasTexture((g, w, h) => {
    g.clearRect(0, 0, w, h);
    const edge = g.createLinearGradient(0, 0, 0, h * 0.22);
    edge.addColorStop(0, 'rgba(28, 42, 22, 0.28)');
    edge.addColorStop(0.55, 'rgba(28, 42, 22, 0.10)');
    edge.addColorStop(1, 'rgba(28, 42, 22, 0)');
    g.fillStyle = edge;
    g.fillRect(0, 0, w, h * 0.22);
  }, 1024, 664);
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
    g.strokeStyle = 'rgba(236,242,255,0.78)';
    g.lineWidth = 1.15;
    for (let x = 0; x <= w; x += 8) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    for (let y = 0; y <= h; y += 8) {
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
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(0, 0, w, 10);
    g.fillRect(0, h - 10, w, 10);
    g.fillStyle = fg;
    g.font = 'bold 54px Arial Black, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, w / 2, h / 2 + 2);
  }, 512, 128);
}

function skyTexture() {
  return canvasTexture((g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#4f93c8');
    grad.addColorStop(0.42, '#8ebfe0');
    grad.addColorStop(0.72, '#d5e6f2');
    grad.addColorStop(1, '#e7f0d8');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) {
      const x = hash(i * 3.7) * w;
      const y = h * (0.18 + hash(i * 5.1) * 0.28);
      g.fillStyle = `rgba(255,255,255,${0.18 + hash(i) * 0.2})`;
      g.beginPath();
      g.ellipse(x, y, 28 + hash(i * 2) * 36, 10 + hash(i * 4) * 8, 0, 0, Math.PI * 2);
      g.fill();
    }
  }, 512, 256);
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

  const stayMat = new THREE.MeshLambertMaterial({ color: 0xe8eef4 });
  const stayL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.7, 6), stayMat);
  const stayR = stayL.clone();
  stayL.position.set(xSign * 1.7, 1.2, -PITCH.goalW / 2);
  stayR.position.set(xSign * 1.7, 1.2, PITCH.goalW / 2);
  stayL.rotation.z = xSign * 0.55;
  stayR.rotation.z = xSign * 0.55;

  const netMap = netTexture();
  netMap.wrapS = THREE.RepeatWrapping;
  netMap.wrapT = THREE.RepeatWrapping;
  netMap.repeat.set(7, 5);
  const netMat = new THREE.MeshLambertMaterial({
    map: netMap,
    transparent: true,
    opacity: 0.84,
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

  goal.add(left, right, bar, stayL, stayR, back, sideL, sideR, roof);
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
  g.add(pole, flag);
  g.position.set(x, 0, z);
  g.userData.flag = flag;
  return g;
}

function makeStand(x, z, w, d, rotY) {
  const stand = new THREE.Group();
  const concrete = new THREE.MeshLambertMaterial({ color: 0xb7ad9c });
  const crowd = new THREE.MeshLambertMaterial({ map: crowdTexture(), color: 0xf4efe4 });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 1.6, 0.7), concrete);
  wall.position.set(0, 0.8, d * 0.46);
  stand.add(wall);

  for (let tier = 0; tier < 4; tier++) {
    const depth = d * 0.22;
    const seats = new THREE.Mesh(new THREE.BoxGeometry(w, 1.35, depth), crowd);
    seats.position.set(0, 1.7 + tier * 1.45, d * 0.28 - tier * depth * 0.92);
    stand.add(seats);
    const riser = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, 0.28), concrete);
    riser.position.set(0, 1.15 + tier * 1.45, d * 0.38 - tier * depth * 0.92);
    stand.add(riser);
  }

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(w + 2.4, 0.32, d + 1.6),
    new THREE.MeshLambertMaterial({ color: 0xd5d0c6 }),
  );
  roof.position.set(0, 8.6, -0.4);
  roof.rotation.x = 0.08;
  stand.add(roof);
  const lip = new THREE.Mesh(
    new THREE.BoxGeometry(w + 2.4, 0.7, 0.18),
    new THREE.MeshLambertMaterial({ color: 0xc4beb2 }),
  );
  lip.position.set(0, 8.15, d * 0.42);
  stand.add(lip);

  const crowdFace = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.98, 6.4), crowd);
  crowdFace.position.set(0, 4.15, d * 0.5);
  stand.add(crowdFace);

  stand.position.set(x, 0, z);
  stand.rotation.y = rotY;
  return stand;
}

function makeFloodlight(x, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.26, 18, 8),
    new THREE.MeshLambertMaterial({ color: 0xc5cdd6 }),
  );
  pole.position.y = 9;
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 1.2, 0.45),
    new THREE.MeshLambertMaterial({ color: 0xe8eef4, emissive: 0xfef3c7, emissiveIntensity: 0.18 }),
  );
  head.position.y = 18.3;
  g.add(pole, head);
  g.position.set(x, 0, z);
  return g;
}

function makeDugout(x, z) {
  const g = new THREE.Group();
  const bench = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 1.15, 1.6),
    new THREE.MeshLambertMaterial({ color: 0xb7c0c8 }),
  );
  bench.position.y = 0.58;
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(9, 0.1, 2),
    new THREE.MeshLambertMaterial({ color: 0xd5dde4 }),
  );
  roof.position.y = 1.55;
  g.add(bench, roof);
  g.position.set(x, 0, z);
  return g;
}

function addAdRow(group, ads, count, place) {
  for (let i = 0; i < count; i++) {
    const [label, bg, fg] = ads[i % ads.length];
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(10.2, 1.05, 0.22),
      [
        new THREE.MeshLambertMaterial({ color: bg }),
        new THREE.MeshLambertMaterial({ color: bg }),
        new THREE.MeshLambertMaterial({ color: 0xf4f1ea }),
        new THREE.MeshLambertMaterial({ color: 0x8a8174 }),
        new THREE.MeshLambertMaterial({ map: adTexture(label, bg, fg) }),
        new THREE.MeshLambertMaterial({ map: adTexture(label, bg, fg) }),
      ],
    );
    place(board, i);
    group.add(board);
  }
}

export function buildStadium(scene) {
  scene.background = new THREE.Color(0x8eb7d8);
  scene.fog = new THREE.Fog(0xc5d4e4, 120, 260);

  const hemi = new THREE.HemisphereLight(0xf7f4e6, 0x6a7d48, 1.28);
  const sun = new THREE.DirectionalLight(0xfff6dc, 1.18);
  sun.position.set(28, 54, -12);
  const fill = new THREE.DirectionalLight(0xe4edd4, 0.52);
  fill.position.set(-18, 24, 20);
  scene.add(hemi, sun, fill);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(190, 28, 16),
    new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false }),
  );
  scene.add(sky);
  sky.name = 'sky';

  const surround = new THREE.Mesh(
    new THREE.PlaneGeometry(210, 170),
    new THREE.MeshLambertMaterial({ color: 0x8d8476 }),
  );
  surround.rotation.x = -Math.PI / 2;
  surround.position.y = -0.06;
  surround.name = 'surround';
  scene.add(surround);

  const track = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.length + 18, PITCH.width + 18),
    new THREE.MeshLambertMaterial({ map: trackTexture(), color: 0x8d8a7c }),
  );
  track.rotation.x = -Math.PI / 2;
  track.position.y = -0.02;
  track.name = 'track';
  scene.add(track);

  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.length + 3.2, PITCH.width + 3.2),
    new THREE.MeshLambertMaterial({ color: 0x2f5c28 }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.005;
  apron.name = 'apron';
  scene.add(apron);

  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.length, PITCH.width),
    new THREE.MeshLambertMaterial({ map: pitchTexture(), color: 0xf0f4e4 }),
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = 0.01;
  pitch.name = 'pitch';
  scene.add(pitch);

  const roofShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.length, PITCH.width),
    new THREE.MeshBasicMaterial({
      map: roofShadowTexture(),
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  roofShadow.rotation.x = -Math.PI / 2;
  roofShadow.position.y = 0.018;
  roofShadow.name = 'roofShadow';
  scene.add(roofShadow);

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
    ['PITCH ELEVEN', '#0d3b8c', '#f4f1ea'],
    ['ARCADE CUP', '#9f1239', '#fff7d6'],
    ['MATCH DAY', '#14532d', '#f0c14b'],
    ['GOAL RUSH', '#1e3a8a', '#f8fafc'],
    ['SIDELINE FC', '#111827', '#f8fafc'],
  ];
  const adGroup = new THREE.Group();
  addAdRow(adGroup, ads, 10, (board, i) => {
    board.position.set(-46 + i * 10.2, 0.62, -PITCH.halfW - 2.15);
  });
  addAdRow(adGroup, ads, 10, (board, i) => {
    board.position.set(-46 + i * 10.2, 0.62, PITCH.halfW + 2.15);
    board.rotation.y = Math.PI;
  });
  addAdRow(adGroup, ads, 6, (board, i) => {
    board.rotation.y = Math.PI / 2;
    board.position.set(-PITCH.halfL - 2.15, 0.62, -26 + i * 10.2);
  });
  addAdRow(adGroup, ads, 6, (board, i) => {
    board.rotation.y = -Math.PI / 2;
    board.position.set(PITCH.halfL + 2.15, 0.62, -26 + i * 10.2);
  });
  scene.add(adGroup);

  const stands = [
    makeStand(0, -PITCH.halfW - 14.5, 128, 14, 0),
    makeStand(0, PITCH.halfW + 14.5, 128, 14, Math.PI),
    makeStand(-PITCH.halfL - 14.5, 0, 86, 13, Math.PI / 2),
    makeStand(PITCH.halfL + 14.5, 0, 86, 13, -Math.PI / 2),
  ];
  scene.add(...stands);

  const extras = [
    makeFloodlight(-PITCH.halfL - 10, -PITCH.halfW - 10),
    makeFloodlight(-PITCH.halfL - 10, PITCH.halfW + 10),
    makeFloodlight(PITCH.halfL + 10, -PITCH.halfW - 10),
    makeFloodlight(PITCH.halfL + 10, PITCH.halfW + 10),
    makeDugout(-12, -PITCH.halfW - 4.1),
    makeDugout(12, -PITCH.halfW - 4.1),
  ];
  scene.add(...extras);

  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 18, 14),
    new THREE.MeshLambertMaterial({ map: ballTexture() }),
  );
  const ballShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.22, 18),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.46, depthWrite: false }),
  );
  ballShadow.rotation.x = -Math.PI / 2;
  ballShadow.scale.set(1.15, 0.72, 1);
  scene.add(ball, ballShadow);

  return { ball, ballShadow, flags, goals, stands, sun, sky, ads: adGroup, surround, track, apron, pitch, roofShadow, extras };
}
