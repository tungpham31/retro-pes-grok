import * as THREE from 'three';

export const PITCH = {
  length: 105,
  width: 68,
  halfL: 52.5,
  halfW: 34,
  goalW: 7.32,
  goalH: 2.44,
};

function canvasTexture(draw, w, h, wrap = THREE.ClampToEdgeWrapping) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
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
    const oliveA = [74, 108, 64];
    const oliveB = [79, 113, 68];
    for (let y = 0; y < h; y++) {
      const band = y / bh;
      const iz = Math.floor(band);
      const frac = band - iz;
      const edge = Math.min(frac, 1 - frac);
      const blend = edge < 0.18 ? edge / 0.18 : 1;
      const src = iz % 2 === 0 ? oliveA : oliveB;
      const dst = iz % 2 === 0 ? oliveB : oliveA;
      const t = 0.5 - 0.5 * blend;
      const r = src[0] + (dst[0] - src[0]) * t;
      const gg = src[1] + (dst[1] - src[1]) * t;
      const b = src[2] + (dst[2] - src[2]) * t;
      g.fillStyle = `rgb(${r | 0}, ${gg | 0}, ${b | 0})`;
      g.fillRect(0, y, w, 1);
    }

    g.fillStyle = 'rgba(78, 70, 42, 0.05)';
    g.fillRect(0, h * 0.3, w * 0.17, h * 0.4);
    g.fillRect(w * 0.83, h * 0.3, w * 0.17, h * 0.4);
    g.fillStyle = 'rgba(74, 66, 40, 0.035)';
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.5, w * 0.09, h * 0.12, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(70, 62, 36, 0.03)';
    g.fillRect(w * 0.02, h * 0.36, w * 0.11, h * 0.28);
    g.fillRect(w * 0.87, h * 0.36, w * 0.11, h * 0.28);
    g.fillStyle = 'rgba(76, 66, 38, 0.04)';
    g.fillRect(w * 0.00, h * 0.365, w * 0.055, h * 0.27);
    g.fillRect(w * 0.945, h * 0.365, w * 0.055, h * 0.27);
    g.fillStyle = 'rgba(64, 56, 32, 0.035)';
    g.beginPath();
    g.ellipse(w * 0.028, h * 0.50, w * 0.018, h * 0.07, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.972, h * 0.50, w * 0.018, h * 0.07, 0, 0, Math.PI * 2);
    g.fill();

    const img = g.getImageData(0, 0, w, h);
    const data = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const n = hash(x * 0.41 + y * 1.17) * 4.2 - 2.1;
        const blade = hash(x * 3.4 + y * 0.21) > 0.54 ? 1.6 : hash(x * 1.7 + y * 2.8) > 0.72 ? -1.1 : 0;
        const grain = hash(x * 0.11 + y * 4.1) > 0.48 ? 1.1 : -0.8;
        const fine = hash(x * 5.6 + y * 6.2) > 0.62 ? 0.8 : 0;
        data[i] = Math.max(0, Math.min(255, data[i] + n * 0.42 + blade * 0.18 + grain * 0.28 + fine * 0.16));
        data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n * 0.92 + blade + grain + fine));
        data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n * 0.48 + blade * 0.22 + grain * 0.30 + fine * 0.18));
      }
    }
    g.putImageData(img, 0, 0);

    for (let i = 0; i < 9200; i++) {
      const x = hash(i * 3.1) * w;
      const y = hash(i * 7.7) * h;
      const dark = hash(i * 1.9) > 0.48;
      g.fillStyle = dark
        ? `rgba(38, 62, 36, ${0.028 + hash(i) * 0.035})`
        : `rgba(112, 138, 86, ${0.020 + hash(i) * 0.028})`;
      g.fillRect(x, y, 1 + hash(i * 2) * 1.1, 2 + hash(i * 5) * 3.4);
    }

    const x = (m) => ((m + 52.5) / 105) * w;
    const z = (m) => ((m + 34) / 68) * h;
    g.strokeStyle = 'rgba(246, 248, 238, 0.96)';
    g.lineWidth = 3.15;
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

let sharedCrowdMap = null;

function crowdTexture() {
  if (sharedCrowdMap) return sharedCrowdMap;
  sharedCrowdMap = canvasTexture((g, w, h) => {
    g.fillStyle = '#5c564c';
    g.fillRect(0, 0, w, h);
    const shirts = ['#f4f0e6', '#d23b32', '#2d5fad', '#f0d27a', '#2f7a45', '#e8b423', '#9a2f2f', '#f7f4ec', '#1d4f8c', '#c4452d', '#3d6cb3', '#7a1f2b', '#e6c56a', '#24608f', '#d4652c', '#efe6d2', '#ffffff', '#1f3f72', '#8b1e3f', '#0f766e', '#f97316', '#334155'];
    const skins = ['#f0c8a0', '#c68642', '#8d5524', '#e0ac69', '#6b4226', '#d4a574', '#f3d2b0', '#a86b3c'];
    const hairs = ['#1a1410', '#2c1c14', '#111111', '#3b2718', '#4a2e1c', '#6a4a28', '#c8b48a', '#5a4030'];
    const rowH = 22;
    const seatW = 16;
    for (let row = 0, y = 0; y < h; row++, y += rowH) {
      g.fillStyle = row % 3 === 0 ? '#6a6256' : row % 3 === 1 ? '#5a5348' : '#746c60';
      g.fillRect(0, y, w, rowH);
      g.fillStyle = 'rgba(28, 24, 20, 0.28)';
      g.fillRect(0, y + rowH - 3, w, 3);
      const rowShift = (row % 2) * 7;
      for (let x = 1; x < w - 1; x += seatW) {
        if (hash(x * 0.19 + row * 2.7) < 0.035) continue;
        const jx = (hash(x * 1.3 + row * 4.1) - 0.5) * 2.4;
        const jy = (hash(x * 2.1 + row * 1.7) - 0.5) * 1.6;
        const shirt = shirts[Math.floor(hash(x * 0.37 + row * 1.9) * shirts.length)];
        const skin = skins[Math.floor(hash(x * 0.83 + row * 0.51) * skins.length)];
        const hair = hairs[Math.floor(hash(x * 1.11 + row * 2.4) * hairs.length)];
        const px = x + 8 + jx + rowShift;
        const py = y + 9 + jy;
        g.fillStyle = 'rgba(12, 10, 8, 0.22)';
        g.fillRect(px - 5.4, py + 4.2, 10.6, 9.4);
        g.fillStyle = shirt;
        g.fillRect(px - 5.0, py + 2.8, 10.0, 9.2);
        g.fillStyle = skin;
        g.beginPath();
        g.arc(px, py + 0.4, 3.8, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = hair;
        g.beginPath();
        g.arc(px, py - 0.3, 3.7, Math.PI * 1.02, Math.PI * 1.98);
        g.fill();
      }
    }
    const fade = g.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, 'rgba(18, 16, 14, 0.16)');
    fade.addColorStop(0.14, 'rgba(18, 16, 14, 0)');
    fade.addColorStop(0.86, 'rgba(18, 16, 14, 0)');
    fade.addColorStop(1, 'rgba(18, 16, 14, 0.12)');
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
  }, 2048, 1024, THREE.RepeatWrapping);
  return sharedCrowdMap;
}

function crowdMaterial(worldW, worldH) {
  const map = crowdTexture().clone();
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  // One 2048x1024 tile covers ~52m x 26m, so each painted fan is about
  // half a metre wide and reads as a person instead of a barcode stripe.
  map.repeat.set(worldW / 52, worldH / 26);
  map.needsUpdate = true;
  return new THREE.MeshLambertMaterial({ map, color: 0xf6f1e8 });
}

function roofShadowTexture(kind = 'sansiro') {
  return canvasTexture((g, w, h) => {
    g.clearRect(0, 0, w, h);

    if (kind === 'maracana') {
      g.fillStyle = 'rgba(92, 64, 22, 0.08)';
      g.fillRect(0, 0, w, h * 0.18);
      return;
    }
    if (kind === 'oldtrafford') {
      g.save();
      g.translate(w * 0.5, h * 0.22);
      const bandH = h * 0.16;
      const wash = g.createLinearGradient(0, -bandH, 0, bandH);
      wash.addColorStop(0, 'rgba(48, 18, 16, 0)');
      wash.addColorStop(0.45, 'rgba(48, 18, 16, 0.22)');
      wash.addColorStop(1, 'rgba(48, 18, 16, 0)');
      g.fillStyle = wash;
      g.fillRect(-w * 0.55, -bandH, w * 1.1, bandH * 2);
      g.restore();
      return;
    }

    // Far-sideline roof overhang shadow plus a San Siro-style truss band.
    const far = g.createLinearGradient(0, 0, 0, h * 0.22);
    far.addColorStop(0, 'rgba(16, 24, 14, 0.22)');
    far.addColorStop(0.38, 'rgba(20, 32, 16, 0.12)');
    far.addColorStop(1, 'rgba(22, 34, 18, 0)');
    g.fillStyle = far;
    g.fillRect(0, 0, w, h * 0.26);

    g.save();
    g.translate(w * 0.5, h * 0.58);
    g.rotate(-0.18);
    const bandH = h * 0.22;
    const wash = g.createLinearGradient(0, -bandH * 0.7, 0, bandH * 0.7);
    wash.addColorStop(0, 'rgba(28, 46, 22, 0)');
    wash.addColorStop(0.28, 'rgba(28, 46, 22, 0.16)');
    wash.addColorStop(0.5, 'rgba(24, 40, 20, 0.14)');
    wash.addColorStop(0.72, 'rgba(28, 46, 22, 0.16)');
    wash.addColorStop(1, 'rgba(28, 46, 22, 0)');
    g.fillStyle = wash;
    g.fillRect(-w * 0.62, -bandH * 0.7, w * 1.24, bandH * 1.4);

    for (let i = -7; i <= 7; i++) {
      const x = i * 78;
      const member = g.createLinearGradient(x, 0, x + 16, 0);
      member.addColorStop(0, 'rgba(22, 38, 18, 0)');
      member.addColorStop(0.38, 'rgba(22, 38, 18, 0.20)');
      member.addColorStop(0.62, 'rgba(22, 38, 18, 0.20)');
      member.addColorStop(1, 'rgba(22, 38, 18, 0)');
      g.fillStyle = member;
      g.fillRect(x, -bandH * 0.62, 16, bandH * 1.24);
    }

    g.strokeStyle = 'rgba(22, 38, 18, 0.14)';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(-w * 0.52, -bandH * 0.18);
    g.lineTo(w * 0.52, bandH * 0.12);
    g.stroke();
    g.restore();
  }, 1024, 664);
}

function ballTexture() {
  return canvasTexture((g, w, h) => {
    g.fillStyle = '#f4f1ea';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#c81e3a';
    g.fillRect(0, h * 0.46, w, h * 0.08);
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
    g.strokeStyle = 'rgba(255,255,255,0.98)';
    g.lineWidth = 2.35;
    g.lineCap = 'square';
    for (let x = 0; x <= w; x += 10) {
      g.beginPath();
      g.moveTo(x + 0.5, 0);
      g.lineTo(x + 0.5, h);
      g.stroke();
    }
    for (let y = 0; y <= h; y += 10) {
      g.beginPath();
      g.moveTo(0, y + 0.5);
      g.lineTo(w, y + 0.5);
      g.stroke();
    }
    g.strokeStyle = 'rgba(226, 234, 242, 0.55)';
    g.lineWidth = 1.05;
    for (let x = 5; x <= w; x += 10) {
      g.beginPath();
      g.moveTo(x + 0.5, 0);
      g.lineTo(x + 0.5, h);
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

function tropicalSkyTexture() {
  return canvasTexture((g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#3d8ec4');
    grad.addColorStop(0.38, '#7ec4e0');
    grad.addColorStop(0.7, '#f0d9a0');
    grad.addColorStop(1, '#f3e6b8');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {
      const x = hash(i * 4.4) * w;
      const y = h * (0.16 + hash(i * 2.8) * 0.22);
      g.fillStyle = `rgba(255,255,255,${0.22 + hash(i) * 0.22})`;
      g.beginPath();
      g.ellipse(x, y, 34 + hash(i * 3) * 40, 11 + hash(i * 5) * 8, 0, 0, Math.PI * 2);
      g.fill();
    }
  }, 512, 256);
}

function nightSkyTexture() {
  return canvasTexture((g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#040814');
    grad.addColorStop(0.38, '#0b1c3a');
    grad.addColorStop(0.7, '#163056');
    grad.addColorStop(1, '#1c3348');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = hash(i * 4.1) * w;
      const y = hash(i * 2.7) * h * 0.55;
      g.fillStyle = `rgba(230, 238, 255, ${0.35 + hash(i) * 0.55})`;
      g.fillRect(x, y, 1.4, 1.4);
    }
  }, 512, 256);
}

function eveningSkyTexture() {
  return canvasTexture((g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#3a2a62');
    grad.addColorStop(0.28, '#c45a32');
    grad.addColorStop(0.52, '#f0a04a');
    grad.addColorStop(0.74, '#f6c878');
    grad.addColorStop(1, '#f3ddb0');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    const sunX = w * 0.72;
    const sunY = h * 0.62;
    const glow = g.createRadialGradient(sunX, sunY, 6, sunX, sunY, 78);
    glow.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
    glow.addColorStop(0.35, 'rgba(255, 168, 72, 0.55)');
    glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) {
      const x = hash(i * 4.8) * w;
      const y = h * (0.22 + hash(i * 3.3) * 0.28);
      g.fillStyle = `rgba(255, 214, 160, ${0.16 + hash(i) * 0.18})`;
      g.beginPath();
      g.ellipse(x, y, 30 + hash(i * 2) * 34, 9 + hash(i * 5) * 7, 0, 0, Math.PI * 2);
      g.fill();
    }
  }, 512, 256);
}

function makeGoal(xSign) {
  const goal = new THREE.Group();
  const postMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
  const postGeo = new THREE.CylinderGeometry(0.095, 0.095, PITCH.goalH, 12);
  const left = new THREE.Mesh(postGeo, postMat);
  const right = new THREE.Mesh(postGeo, postMat);
  left.position.set(0, PITCH.goalH / 2, -PITCH.goalW / 2);
  right.position.set(0, PITCH.goalH / 2, PITCH.goalW / 2);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, PITCH.goalW + 0.1, 10), postMat);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(0, PITCH.goalH, 0);

  const stayMat = new THREE.MeshLambertMaterial({ color: 0xf4f7fb });
  const stayGeo = new THREE.CylinderGeometry(0.058, 0.062, 2.92, 10);
  const stayL = new THREE.Mesh(stayGeo, stayMat);
  const stayR = new THREE.Mesh(stayGeo, stayMat);
  stayL.position.set(xSign * 1.78, 1.22, -PITCH.goalW / 2);
  stayR.position.set(xSign * 1.78, 1.22, PITCH.goalW / 2);
  stayL.rotation.z = xSign * 0.52;
  stayR.rotation.z = xSign * 0.52;
  const rearL = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, PITCH.goalH, 10), stayMat);
  const rearR = rearL.clone();
  rearL.position.set(xSign * 2.05, PITCH.goalH / 2, -PITCH.goalW / 2);
  rearR.position.set(xSign * 2.05, PITCH.goalH / 2, PITCH.goalW / 2);
  const rearBar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, PITCH.goalW + 0.08, 10), stayMat);
  rearBar.rotation.x = Math.PI / 2;
  rearBar.position.set(xSign * 2.05, PITCH.goalH, 0);
  const groundBar = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, PITCH.goalW, 8), stayMat);
  groundBar.rotation.x = Math.PI / 2;
  groundBar.position.set(xSign * 2.05, 0.04, 0);
  const braceL = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.18, 8), stayMat);
  const braceR = braceL.clone();
  braceL.position.set(xSign * 1.02, 1.18, -PITCH.goalW / 2);
  braceR.position.set(xSign * 1.02, 1.18, PITCH.goalW / 2);
  braceL.rotation.z = xSign * 1.12;
  braceR.rotation.z = xSign * 1.12;
  const footL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.06, 10), stayMat);
  const footR = footL.clone();
  footL.position.set(xSign * 2.05, 0.03, -PITCH.goalW / 2);
  footR.position.set(xSign * 2.05, 0.03, PITCH.goalW / 2);

  const netMap = netTexture();
  netMap.wrapS = THREE.RepeatWrapping;
  netMap.wrapT = THREE.RepeatWrapping;
  netMap.repeat.set(8, 6);
  netMap.magFilter = THREE.LinearFilter;
  netMap.minFilter = THREE.LinearMipmapLinearFilter;
  const netMat = new THREE.MeshBasicMaterial({
    map: netMap,
    color: 0xffffff,
    transparent: true,
    opacity: 1,
    alphaTest: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(PITCH.goalW, PITCH.goalH, 22, 16), netMat);
  back.position.set(xSign * 2.02, PITCH.goalH / 2, 0);
  back.rotation.y = Math.PI / 2;
  const sideGeo = new THREE.PlaneGeometry(2.02, PITCH.goalH, 12, 16);
  const sideL = new THREE.Mesh(sideGeo, netMat);
  const sideR = new THREE.Mesh(sideGeo, netMat);
  sideL.position.set(xSign * 1.01, PITCH.goalH / 2, -PITCH.goalW / 2);
  sideR.position.set(xSign * 1.01, PITCH.goalH / 2, PITCH.goalW / 2);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(2.02, PITCH.goalW, 12, 18), netMat);
  roof.rotation.x = Math.PI / 2;
  roof.position.set(xSign * 1.01, PITCH.goalH, 0);

  const nets = [back, sideL, sideR, roof];
  for (const net of nets) {
    const rest = net.geometry.attributes.position.array.slice();
    net.userData.rest = rest;
    net.userData.disp = new Float32Array(rest.length);
    net.userData.vel = new Float32Array(rest.length);
    net.userData.pinned = pinNetVertices(net, rest);
  }

  goal.add(left, right, bar, stayL, stayR, rearL, rearR, rearBar, groundBar, braceL, braceR, footL, footR, back, sideL, sideR, roof);
  goal.position.x = xSign * PITCH.halfL;
  goal.userData.net = back;
  goal.userData.nets = nets;
  goal.userData.netMat = netMat;
  goal.userData.rippleT = 0;
  goal.userData.rippleDur = 0.92;
  goal.userData.hitZ = 0;
  goal.userData.hitY = 1.1;
  goal.userData.hitPower = 1;
  goal.userData.hitVx = 1;
  goal.userData.hitVy = 0;
  goal.userData.hitVz = 0;
  return goal;
}

function pinNetVertices(net, rest) {
  const pinned = new Uint8Array(rest.length / 3);
  const geo = net.geometry.parameters || {};
  const w = geo.width || 1;
  const h = geo.height || 1;
  for (let i = 0; i < pinned.length; i++) {
    const rx = rest[i * 3];
    const ry = rest[i * 3 + 1];
    const edgeX = Math.abs(Math.abs(rx) - w * 0.5) < 0.045;
    const edgeY = Math.abs(Math.abs(ry) - h * 0.5) < 0.045;
    pinned[i] = edgeX || edgeY ? 1 : 0;
  }
  return pinned;
}

function netWorldPoint(net, rx, ry, rz) {
  const worldY = net.position.y + (net.rotation.x ? rz : ry);
  const worldZ = net.rotation.y ? rx : net.rotation.x ? ry : rz;
  const worldX = net.position.x + (net.rotation.y ? rz : net.rotation.x ? rx : rx);
  return { x: worldX, y: worldY, z: worldZ };
}

export function impactGoalNet(goal, hitZ, hitY, power = 1, vel = null) {
  if (!goal?.userData?.nets) return;
  goal.userData.hitZ = hitZ;
  goal.userData.hitY = hitY;
  goal.userData.hitPower = power;
  goal.userData.rippleT = goal.userData.rippleDur || 0.75;
  const xSign = Math.sign(goal.position.x || 1);
  const vx = vel?.x ?? xSign * 12;
  const vy = vel?.y ?? 0.4;
  const vz = vel?.z ?? 0;
  goal.userData.hitVx = vx;
  goal.userData.hitVy = vy;
  goal.userData.hitVz = vz;
  const speed = Math.hypot(vx, vy, vz) || 1;
  const dirX = vx / speed;
  const dirY = vy / speed;
  const dirZ = vz / speed;
  const impulse = 19.4 * Math.max(0.7, Math.min(2.6, power));
  for (const net of goal.userData.nets) {
    const rest = net.userData.rest;
    const nvel = net.userData.vel;
    const pinned = net.userData.pinned;
    if (!rest || !nvel) continue;
    for (let i = 0; i < rest.length / 3; i++) {
      if (pinned?.[i]) continue;
      const rx = rest[i * 3];
      const ry = rest[i * 3 + 1];
      const rz = rest[i * 3 + 2];
      const world = netWorldPoint(net, rx, ry, rz);
      const dist = Math.hypot(world.z - hitZ, world.y - hitY);
      const falloff = Math.max(0, 1 - dist / 2.85);
      if (falloff <= 0) continue;
      const kick = impulse * falloff * falloff;
      if (net === goal.userData.net) {
        nvel[i * 3 + 2] += xSign * kick;
        nvel[i * 3] += dirZ * kick * 0.42;
        nvel[i * 3 + 1] += dirY * kick * 0.28;
        net.userData.disp[i * 3 + 2] += xSign * falloff * 0.78 * power;
        const outward = net.userData.disp[i * 3 + 2] * xSign;
        if (outward > 0.92) net.userData.disp[i * 3 + 2] = 0.92 * xSign;
      } else if (net.rotation.x) {
        nvel[i * 3 + 1] += kick * 0.48;
        nvel[i * 3] += dirZ * kick * 0.22;
      } else {
        nvel[i * 3] += Math.sign(net.position.z || dirZ || 1) * kick * 0.68;
        nvel[i * 3 + 2] += dirX * kick * 0.22;
      }
    }
  }
}

export function setGoalNetOpacity(world, opacity = 1) {
  if (!world?.goals) return;
  const next = Math.max(0.18, Math.min(1, opacity));
  for (const goal of world.goals) {
    const mat = goal.userData?.netMat;
    if (!mat) continue;
    mat.opacity = next;
    mat.transparent = true;
    mat.needsUpdate = true;
  }
}

export function rippleGoalNet(goal, dt) {
  if (!goal?.userData?.nets) return;
  const step = Math.min(0.033, Math.max(0.001, dt || 0.016));
  goal.userData.rippleT = Math.max(0, (goal.userData.rippleT || 0) - step);
  const stiffness = 52;
  const damping = 8.4;
  const hitZ = goal.userData.hitZ || 0;
  const hitY = goal.userData.hitY || 1.1;
  const live = (goal.userData.rippleT || 0) > 0;
  const xSign = Math.sign(goal.position.x || 1);
  const rippleDur = goal.userData.rippleDur || 0.75;
  for (const net of goal.userData.nets) {
    const pos = net.geometry.attributes.position;
    const rest = net.userData.rest;
    const disp = net.userData.disp;
    const vel = net.userData.vel;
    const pinned = net.userData.pinned;
    if (!rest || !disp || !vel) continue;
    let moving = false;
    for (let i = 0; i < pos.count; i++) {
      const rx = rest[i * 3];
      const ry = rest[i * 3 + 1];
      const rz = rest[i * 3 + 2];
      if (pinned?.[i]) {
        disp[i * 3] = disp[i * 3 + 1] = disp[i * 3 + 2] = 0;
        vel[i * 3] = vel[i * 3 + 1] = vel[i * 3 + 2] = 0;
        pos.setXYZ(i, rx, ry, rz);
        continue;
      }
      for (let a = 0; a < 3; a++) {
        const idx = i * 3 + a;
        vel[idx] += (-stiffness * disp[idx] - damping * vel[idx]) * step;
        disp[idx] += vel[idx] * step;
        disp[idx] = Math.max(-0.96, Math.min(0.96, disp[idx]));
        if (Math.abs(disp[idx]) > 0.0008 || Math.abs(vel[idx]) > 0.01) moving = true;
      }
      if (live) {
        const world = netWorldPoint(net, rx, ry, rz);
        const dist = Math.hypot(world.z - hitZ, world.y - hitY);
        const falloff = Math.max(0, 1 - dist / 3.1);
        const age = rippleDur - (goal.userData.rippleT || 0);
        const decay = Math.max(0, (goal.userData.rippleT || 0) / rippleDur);
        const wave = Math.sin(dist * 9.2 - age * 24.8) * falloff * 0.22 * decay;
        if (net === goal.userData.net) disp[i * 3 + 2] += wave * xSign;
        else if (net.rotation.x) disp[i * 3 + 1] += wave * 0.42;
        else disp[i * 3] += wave * Math.sign(net.position.z || 1) * 0.55;
      }
      if (net === goal.userData.net) {
        const outward = disp[i * 3 + 2] * xSign;
        if (outward > 0.92) disp[i * 3 + 2] = 0.92 * xSign;
        if (outward < -0.28) disp[i * 3 + 2] = -0.28 * xSign;
      }
      pos.setXYZ(i, rx + disp[i * 3], ry + disp[i * 3 + 1], rz + disp[i * 3 + 2]);
    }
    if (moving || live) {
      pos.needsUpdate = true;
      net.geometry.computeVertexNormals();
    }
  }
}

function makeFlag(x, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 1.7, 6),
    new THREE.MeshLambertMaterial({ color: 0xf8fafc }),
  );
  pole.position.y = 0.85;
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(0.78, 0.46, 12, 5),
    new THREE.MeshLambertMaterial({ color: 0xf0c14b, side: THREE.DoubleSide }),
  );
  flag.position.set(0.41, 1.44, 0);
  const rest = [];
  const pos = flag.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) rest.push(pos.getX(i), pos.getY(i), pos.getZ(i));
  flag.userData.rest = rest;
  g.add(pole, flag);
  g.position.set(x, 0, z);
  g.userData.flag = flag;
  return g;
}

function addBanner(stand, x, y, z, color, w = 7.2, h = 1.05) {
  const backing = new THREE.Mesh(
    new THREE.PlaneGeometry(w + 0.18, h + 0.16),
    new THREE.MeshLambertMaterial({ color: 0x1c1916, side: THREE.DoubleSide }),
  );
  backing.position.set(x, y - 0.04, z - 0.06);
  stand.add(backing);
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }),
  );
  banner.position.set(x, y, z);
  stand.add(banner);
  const stripe = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 0.82, h * 0.22),
    new THREE.MeshLambertMaterial({ color: 0xf4f1ea, side: THREE.DoubleSide }),
  );
  stripe.position.set(x, y, z + 0.03);
  stand.add(stripe);
}

function makeStand(x, z, w, d, rotY, palette = {}) {
  const stand = new THREE.Group();
  const concrete = new THREE.MeshLambertMaterial({ color: palette.concrete ?? 0xb7ad9c });
  const concreteDark = new THREE.MeshLambertMaterial({ color: palette.concreteDark ?? 0x8d8476 });
  const aisleMat = new THREE.MeshLambertMaterial({ color: palette.aisle ?? 0x3a3630 });
  const railMat = new THREE.MeshLambertMaterial({ color: palette.rail ?? 0xcfc8ba });
  const roofMat = new THREE.MeshLambertMaterial({ color: palette.roof ?? 0xd5d0c6 });
  const lipMat = new THREE.MeshLambertMaterial({ color: palette.lip ?? 0xc4beb2 });
  const bannerColors = palette.banners || [0x9f1239, 0x0d3b8c, 0x14532d, 0x1e3a8a, 0xb45309, 0x7f1d1d];
  const steep = palette.steep ? 1.18 : 1;
  const roofLift = palette.cantilever ? 0.55 : 0;
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 1.45, 0.62), concrete);
  wall.position.set(0, 0.72, d * 0.48);
  stand.add(wall);

  const lowerH = 4.55;
  const lowerFace = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 0.985, lowerH),
    crowdMaterial(w * 0.985, lowerH),
  );
  lowerFace.position.set(0, 1.42 + lowerH * 0.5, d * 0.495);
  lowerFace.userData.baseY = lowerFace.position.y;
  stand.add(lowerFace);

  for (let tier = 0; tier < 5; tier++) {
    const depth = d * 0.105;
    const y = 1.48 + tier * 0.84 * steep;
    const zz = d * 0.34 - tier * depth * 0.96;
    const seats = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.16, depth),
      crowdMaterial(w, 1.15),
    );
    seats.position.set(0, y + 0.22, zz);
    stand.add(seats);
    const riser = new THREE.Mesh(new THREE.BoxGeometry(w, 0.7, 0.2), concrete);
    riser.position.set(0, y - 0.16, zz + depth * 0.46);
    stand.add(riser);
  }

  const fascia = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 1.22, 0.48), concrete);
  fascia.position.set(0, 6.22, d * 0.16);
  stand.add(fascia);
  const fasciaBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.16, 0.72), railMat);
  fasciaBand.position.set(0, 6.84, d * 0.2);
  stand.add(fasciaBand);
  const fasciaShadow = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.18, 0.2), concreteDark);
  fasciaShadow.position.set(0, 5.58, d * 0.28);
  stand.add(fasciaShadow);

  const upperH = 4.35;
  const upperFace = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 0.985, upperH),
    crowdMaterial(w * 0.985, upperH),
  );
  upperFace.position.set(0, 7.12 + upperH * 0.5, -d * 0.06);
  upperFace.userData.baseY = upperFace.position.y;
  stand.add(upperFace);

  for (let tier = 0; tier < 5; tier++) {
    const depth = d * 0.1;
    const y = 7.18 + tier * 0.82 * steep;
    const zz = -d * 0.02 - tier * depth * 0.94;
    const seats = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.16, depth),
      crowdMaterial(w, 1.15),
    );
    seats.position.set(0, y + 0.2, zz);
    stand.add(seats);
    const riser = new THREE.Mesh(new THREE.BoxGeometry(w, 0.68, 0.2), concrete);
    riser.position.set(0, y - 0.14, zz + depth * 0.46);
    stand.add(riser);
  }

  const aisleCount = Math.max(4, Math.round(w / 22));
  for (let i = 0; i <= aisleCount; i++) {
    const ax = -w * 0.47 + (i / aisleCount) * w * 0.94;
    const lowerAisle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 5.05, 0.18), aisleMat);
    lowerAisle.position.set(ax, 3.55, d * 0.51);
    stand.add(lowerAisle);
    const upperAisle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.55, 0.18), aisleMat);
    upperAisle.position.set(ax, 9.15, -d * 0.04);
    stand.add(upperAisle);
  }

  const bannerCount = Math.max(4, Math.round(w / 22));
  for (let i = 0; i < bannerCount; i++) {
    const bx = -w * 0.38 + (i + 0.5) * ((w * 0.76) / bannerCount);
    addBanner(stand, bx, 6.18, d * 0.52, bannerColors[i % bannerColors.length], Math.min(8.4, w / bannerCount - 2.2));
    addBanner(stand, bx + 1.4, 11.18, -d * 0.02, bannerColors[(i + 2) % bannerColors.length], Math.min(7.6, w / bannerCount - 2.6), 0.92);
  }

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 11.6, 0.4), concreteDark);
  backWall.position.set(0, 5.8, -d * 0.52);
  stand.add(backWall);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(w + 2.6 + (palette.cantilever ? 4.2 : 0), 0.34, d + 2.1 + (palette.cantilever ? 2.4 : 0)),
    roofMat,
  );
  roof.position.set(0, 12.05 + roofLift, -0.55 + (palette.cantilever ? 1.15 : 0));
  roof.rotation.x = palette.cantilever ? 0.02 : 0.07;
  stand.add(roof);
  const lip = new THREE.Mesh(
    new THREE.BoxGeometry(w + 2.6, 0.62, 0.22),
    lipMat,
  );
  lip.position.set(0, 11.62 + roofLift, d * 0.50 + (palette.cantilever ? 1.55 : 0));
  stand.add(lip);
  if (palette.cantilever) {
    const overhang = new THREE.Mesh(
      new THREE.BoxGeometry(w + 3.4, 0.16, 2.8),
      roofMat,
    );
    overhang.position.set(0, 11.78 + roofLift, d * 0.62);
    overhang.rotation.x = 0.04;
    stand.add(overhang);
  }

  const bulbs = new THREE.Group();
  const bulbCount = Math.max(8, Math.round(w / 12));
  for (let i = 0; i < bulbCount; i++) {
    const bulb = new THREE.Mesh(
      new THREE.PlaneGeometry(0.22, 0.22),
      new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0, depthWrite: false }),
    );
    bulb.position.set(-w * 0.42 + (i / Math.max(1, bulbCount - 1)) * w * 0.84, 3.4 + (i % 3) * 2.1, d * 0.52);
    bulb.userData.phase = i * 1.7 + x * 0.03;
    bulbs.add(bulb);
  }
  stand.add(bulbs);

  stand.userData.crowdFaces = [lowerFace, upperFace];
  stand.userData.bulbs = bulbs;
  stand.position.set(x, 0, z);
  stand.rotation.y = rotY;
  return stand;
}

export function updateStadiumAtmosphere(world, time, cheer, night, wave = 0) {
  if (!world) return;
  const pulse = Math.max(0, Math.min(1, cheer || 0));
  const waveAmt = Math.max(0, Math.min(1, wave || 0));
  updateAdBoards(world, time);
  const evening = world.timeOfDay === 'evening' || world.timeOfDay === 'dusk';
  if (world.stands) {
    for (const stand of world.stands) {
      const wavePhase = time * 7.2 + stand.position.x * 0.07 + stand.position.z * 0.05;
      const bounce = pulse * (0.05 + 0.04 * Math.sin(time * 11.4 + stand.position.x * 0.04))
        + waveAmt * (0.28 + 0.22 * Math.max(0, Math.sin(wavePhase)));
      for (const face of stand.userData.crowdFaces || []) {
        face.position.y = (face.userData.baseY || face.position.y) + bounce;
        if (face.material?.map) {
          face.material.map.offset.y = (pulse * 0.014 + waveAmt * 0.03) * Math.sin(time * 13.2 + stand.position.z);
        }
      }
      const bulbs = stand.userData.bulbs;
      if (!bulbs) continue;
      bulbs.visible = !!night || evening || waveAmt > 0.08;
      for (const bulb of bulbs.children) {
        const flash = ((night || evening || waveAmt > 0.08) && (pulse > 0.12 || waveAmt > 0.08))
          ? Math.max(0, Math.sin(time * 19 + bulb.userData.phase) * Math.sin(time * 11.1 + bulb.userData.phase * 0.6))
          : 0;
        const idle = evening ? 0.16 : 0;
        bulb.material.opacity = flash > 0.62 ? 0.62 + pulse * 0.38 + waveAmt * 0.35 : idle;
        bulb.lookAt(0, 8, 0);
      }
    }
  }
  if (world.floods) {
    for (const flood of world.floods) {
      const dayGlow = night ? 0.86 : evening ? 0.42 : 0.28;
      const pulseGlow = dayGlow + 0.08 * Math.sin(time * 5.4 + flood.position.x * 0.05);
      if (flood.userData.glow) flood.userData.glow.material.opacity = pulseGlow;
      if (flood.userData.halo) flood.userData.halo.material.opacity = (night ? 0.34 : evening ? 0.16 : 0.07) + pulse * 0.1;
      if (flood.userData.beam) flood.userData.beam.material.opacity = (night ? 0.10 : evening ? 0.07 : 0.018) + pulse * 0.01;
      if (flood.userData.innerBeam) flood.userData.innerBeam.material.opacity = (night ? 0.08 : evening ? 0.04 : 0.01) + pulse * 0.008;
    }
  }
  if (world.flags) {
    for (let f = 0; f < world.flags.length; f++) {
      const flag = world.flags[f].userData.flag;
      if (!flag?.geometry || !flag.userData.rest) continue;
      const pos = flag.geometry.attributes.position;
      const rest = flag.userData.rest;
      for (let i = 0; i < pos.count; i++) {
        const x = rest[i * 3];
        const y = rest[i * 3 + 1];
        const cloth = Math.max(0, x + 0.36);
        const wave = Math.sin(time * 5.4 + x * 9.6 + f * 1.3) * 0.09 * cloth
          + Math.sin(time * 8.8 + y * 6.4 + f) * 0.028 * cloth
          + Math.sin(time * 3.2 + f) * 0.016 * cloth;
        const lift = Math.sin(time * 4.8 + x * 6.2 + f) * 0.022 * cloth;
        pos.setXYZ(i, x, y + lift, wave);
      }
      pos.needsUpdate = true;
      flag.rotation.y = Math.sin(time * 2.1 + world.flags[f].position.x) * 0.28;
      flag.rotation.z = Math.sin(time * 2.8 + f * 0.7) * 0.06;
    }
  }
}

function makeFloodlight(x, z) {
  const g = new THREE.Group();
  const poleH = 22.5;
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.32, poleH, 8),
    new THREE.MeshLambertMaterial({ color: 0xc5cdd6 }),
  );
  pole.position.y = poleH * 0.5;
  const headMat = new THREE.MeshLambertMaterial({ color: 0xe8eef4, emissive: 0xfef3c7, emissiveIntensity: 0.72 });
  const head = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.7, 0.52), headMat);
  head.position.y = poleH + 0.35;
  const lamps = new THREE.Group();
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff1c2 });
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.64), lampMat);
      lamp.position.set(-1.14 + col * 0.76, poleH + 0.08 + row * 0.58, 0.28);
      lamps.add(lamp);
    }
  }
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(1.85, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff4c8, transparent: true, opacity: 0.18, depthWrite: false }),
  );
  glow.position.y = poleH + 0.35;
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(2.95, 12, 10),
    new THREE.MeshBasicMaterial({
      color: 0xffe9a8,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  halo.position.y = poleH + 0.35;
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(8.6, 27.5, 22, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfff1c4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  const innerBeam = new THREE.Mesh(
    new THREE.ConeGeometry(4.4, 24.5, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfff7dc,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  const from = new THREE.Vector3(0, poleH + 0.2, 0);
  const to = new THREE.Vector3(-Math.sign(x) * 24, 0.35, -Math.sign(z) * 13.5);
  const aim = from.clone().sub(to).normalize();
  const mid = from.clone().add(to).multiplyScalar(0.5);
  beam.position.copy(mid);
  innerBeam.position.copy(mid);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), aim);
  innerBeam.quaternion.copy(beam.quaternion);
  beam.renderOrder = 1;
  innerBeam.renderOrder = 1;
  beam.frustumCulled = false;
  innerBeam.frustumCulled = false;
  const spot = new THREE.SpotLight(0xfff1c8, 0, 140, Math.PI / 5.2, 0.42, 1.1);
  spot.position.set(0, poleH + 0.15, 0);
  const target = new THREE.Object3D();
  target.position.set(-Math.sign(x) * 28, 0, -Math.sign(z) * 16);
  g.add(pole, head, lamps, glow, halo, beam, innerBeam, spot, target);
  spot.target = target;
  g.position.set(x, 0, z);
  g.userData.head = head;
  g.userData.headMat = headMat;
  g.userData.glow = glow;
  g.userData.halo = halo;
  g.userData.beam = beam;
  g.userData.innerBeam = innerBeam;
  g.userData.spot = spot;
  return g;
}

function scoreboardTexture(home, away, score, clock) {
  return canvasTexture((g, w, h) => {
    g.fillStyle = '#071018';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#102033';
    g.fillRect(8, 8, w - 16, h - 16);
    g.strokeStyle = '#f0c14b';
    g.lineWidth = 6;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#f8fafc';
    g.font = 'bold 54px Arial Black, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`${home}  ${score[0]} - ${score[1]}  ${away}`, w / 2, h * 0.38);
    g.fillStyle = '#7dffb1';
    g.font = 'bold 42px Arial Black, sans-serif';
    g.fillText(clock || '00:00', w / 2, h * 0.72);
  }, 512, 160);
}

function jumbotronTexture(home, away, score, clock, goalFlash = 0) {
  return canvasTexture((g, w, h) => {
    g.fillStyle = '#05080d';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#101820';
    g.fillRect(10, 10, w - 20, h - 20);
    g.strokeStyle = '#d4a017';
    g.lineWidth = 8;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#1a1206';
    g.fillRect(22, 22, w - 44, h - 44);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (goalFlash > 0.08) {
      const pulse = 0.55 + Math.abs(Math.sin(goalFlash * 18)) * 0.45;
      g.fillStyle = `rgba(240, 193, 75, ${0.22 + pulse * 0.34})`;
      g.fillRect(22, 22, w - 44, 78);
      g.fillStyle = '#1a1206';
      g.font = 'bold 52px Arial Black, sans-serif';
      g.fillText('GOAL!', w / 2, 60);
      g.fillStyle = '#f8fafc';
      g.font = 'bold 46px Arial Black, sans-serif';
      g.fillText(`${home}  ${score[0]} - ${score[1]}  ${away}`, w / 2, h * 0.62);
      g.fillStyle = '#7dffb1';
      g.font = 'bold 28px Arial Black, sans-serif';
      g.fillText(clock || '00:00', w / 2, h * 0.84);
    } else {
      g.fillStyle = '#f8fafc';
      g.font = 'bold 52px Arial Black, sans-serif';
      g.fillText(`${home}   ${score[0]}  -  ${score[1]}   ${away}`, w / 2, h * 0.40);
      g.fillStyle = '#7dffb1';
      g.font = 'bold 40px Arial Black, sans-serif';
      g.fillText(clock || '00:00', w / 2, h * 0.72);
    }
  }, 640, 220);
}

function makeJumbotron() {
  const board = new THREE.Group();
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(18.6, 6.4, 0.72),
    new THREE.MeshLambertMaterial({ color: 0x1c2430 }),
  );
  const tex = jumbotronTexture('BRA', 'ITA', [0, 0], '00:00', 0);
  const faceMat = new THREE.MeshBasicMaterial({ map: tex });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(17.4, 5.5), faceMat);
  face.position.z = 0.38;
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(19.2, 6.9),
    new THREE.MeshBasicMaterial({
      color: 0xf0c14b,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  glow.position.z = 0.22;
  const mastL = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 2.4, 0.38),
    new THREE.MeshLambertMaterial({ color: 0x3a342c }),
  );
  mastL.position.set(-6.4, -4.2, -0.1);
  const mastR = mastL.clone();
  mastR.position.x = 6.4;
  board.add(frame, glow, face, mastL, mastR);
  board.position.set(0, 14.35, -PITCH.halfW - 6.15);
  board.userData.face = face;
  board.userData.faceMat = faceMat;
  board.userData.glow = glow;
  board.userData.key = '';
  board.userData.jumbo = true;
  return board;
}

export function updateStadiumJumbotron(world, info = {}) {
  const board = world?.jumbotron;
  if (!board) return;
  board.visible = info.visible !== false;
  const home = info.home || 'BRA';
  const away = info.away || 'ITA';
  const score = info.score || [0, 0];
  const clock = info.clock || '00:00';
  const goalFlash = Number(info.goalFlash) || 0;
  const flashBucket = goalFlash > 0 ? Math.floor(goalFlash * 12) : 0;
  const key = `${home}|${away}|${score[0]}|${score[1]}|${clock}|${flashBucket}`;
  if (board.userData.glow) {
    board.userData.glow.material.opacity = goalFlash > 0 ? 0.28 + Math.abs(Math.sin(goalFlash * 16)) * 0.22 : 0.12;
  }
  if (board.userData.key === key) return;
  board.userData.key = key;
  const next = jumbotronTexture(home, away, score, clock, goalFlash);
  const prev = board.userData.faceMat.map;
  board.userData.faceMat.map = next;
  board.userData.faceMat.needsUpdate = true;
  prev?.dispose?.();
}

function makeScoreboard() {
  const board = new THREE.Group();
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(16.4, 5.1, 0.42),
    new THREE.MeshLambertMaterial({ color: 0x1a2430 }),
  );
  const tex = scoreboardTexture('BRA', 'ITA', [0, 0], '00:00');
  const faceMat = new THREE.MeshBasicMaterial({ map: tex });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(15.6, 4.5), faceMat);
  face.position.z = 0.24;
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(16.8, 5.5),
    new THREE.MeshBasicMaterial({
      color: 0x7dffb1,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  glow.position.z = 0.18;
  board.add(frame, glow, face);
  board.position.set(-11.5, 10.55, -PITCH.halfW - 6.4);
  board.scale.set(1.05, 1.05, 1.05);
  board.userData.face = face;
  board.userData.faceMat = faceMat;
  board.userData.glow = glow;
  board.userData.key = '';
  board.visible = false;
  return board;
}

export function updateStadiumScoreboard(world, info = {}) {
  const board = world?.scoreboard;
  if (!board) return;
  board.visible = false;
  if (board.userData.glow) board.userData.glow.material.opacity = 0;
  const night = !!info.night;
  if (!night) return;
  const home = info.home || 'BRA';
  const away = info.away || 'ITA';
  const score = info.score || [0, 0];
  const clock = info.clock || '00:00';
  const key = `${home}|${away}|${score[0]}|${score[1]}|${clock}`;
  if (board.userData.key === key) return;
  board.userData.key = key;
  const next = scoreboardTexture(home, away, score, clock);
  const prev = board.userData.faceMat.map;
  board.userData.faceMat.map = next;
  board.userData.faceMat.needsUpdate = true;
  prev?.dispose?.();
}

function makeAimIndicator() {
  const g = new THREE.Group();
  const arc = new THREE.Mesh(
    new THREE.RingGeometry(1.05, 1.34, 32, 1, -0.95, 1.9),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
  );
  arc.rotation.x = -Math.PI / 2;
  const shaft = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 5.6),
    new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false }),
  );
  shaft.rotation.x = -Math.PI / 2;
  shaft.position.z = 3.35;
  const tip = new THREE.Mesh(
    new THREE.CircleGeometry(0.28, 3),
    new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false }),
  );
  tip.rotation.x = -Math.PI / 2;
  tip.rotation.z = Math.PI;
  tip.position.z = 6.35;
  const curl = new THREE.Mesh(
    new THREE.RingGeometry(1.55, 1.78, 24, 1, -0.55, 1.1),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }),
  );
  curl.rotation.x = -Math.PI / 2;
  curl.position.z = 1.4;
  g.add(arc, shaft, tip, curl);
  g.position.y = 0.04;
  g.visible = false;
  g.userData.curl = curl;
  g.userData.shaft = shaft;
  g.userData.tip = tip;
  return g;
}

function makeBenchFigure(x, seated, shirt, shorts) {
  const g = new THREE.Group();
  const skin = new THREE.MeshLambertMaterial({ color: 0xc68642 });
  const shirtMat = new THREE.MeshLambertMaterial({ color: shirt });
  const shortMat = new THREE.MeshLambertMaterial({ color: shorts });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, seated ? 0.42 : 0.62, 0.22), shirtMat);
  torso.position.y = seated ? 0.78 : 1.18;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), skin);
  head.position.y = seated ? 1.12 : 1.62;
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.34, seated ? 0.18 : 0.62, 0.2), shortMat);
  legs.position.y = seated ? 0.48 : 0.52;
  if (seated) {
    legs.scale.set(1, 1, 1.35);
    legs.position.z = 0.12;
  }
  g.add(torso, head, legs);
  g.position.x = x;
  return g;
}

function makeDugout(x, z, kit = {}) {
  const g = new THREE.Group();
  const shirt = kit.shirt || 0x1d4f8c;
  const shorts = kit.shorts || 0xf4f1ea;
  const bench = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 0.18, 1.15),
    new THREE.MeshLambertMaterial({ color: 0x8d939c }),
  );
  bench.position.set(0, 0.46, 0.08);
  const back = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 0.72, 0.12),
    new THREE.MeshLambertMaterial({ color: 0x6d7380 }),
  );
  back.position.set(0, 0.86, -0.48);
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(9.3, 0.1, 2.15),
    new THREE.MeshLambertMaterial({ color: 0xd5dde4 }),
  );
  roof.position.set(0, 2.18, -0.05);
  g.scale.set(1.18, 1.18, 1.18);
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.92, 0.1), new THREE.MeshLambertMaterial({ color: 0x9aa3ad }));
  const postR = postL.clone();
  postL.position.set(-4.4, 0.96, -0.92);
  postR.position.set(4.4, 0.96, -0.92);
  g.add(bench, back, roof, postL, postR);
  const seats = [-3.2, -2.15, -1.1, -0.05, 1.0, 2.05];
  for (let i = 0; i < seats.length; i++) {
    g.add(makeBenchFigure(seats[i], true, shirt, shorts));
  }
  const coach = makeBenchFigure(3.35, false, 0x1f2933, 0x111827);
  coach.position.z = 0.42;
  g.add(coach);
  g.position.set(x, 0, z);
  g.userData.dugout = true;
  return g;
}

function makeCameraFlashes() {
  const g = new THREE.Group();
  g.name = 'cameraFlashes';
  const flashes = [];
  for (let i = 0; i < 28; i++) {
    const flash = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 1.55),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    flash.userData.phase = i * 0.37;
    flash.userData.lane = i;
    g.add(flash);
    flashes.push(flash);
  }
  g.userData.flashes = flashes;
  g.visible = false;
  return g;
}

function makeCurlTrajectory() {
  const g = new THREE.Group();
  g.name = 'curlTrajectory';
  const dots = [];
  const geo = new THREE.SphereGeometry(0.11, 6, 5);
  for (let i = 0; i < 22; i++) {
    const dot = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        color: i > 16 ? 0xffe08a : 0xf8fafc,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    g.add(dot);
    dots.push(dot);
  }
  g.userData.dots = dots;
  g.visible = false;
  return g;
}

export function updateCurlTrajectory(world, spec) {
  const group = world?.curlTrajectory;
  if (!group) return;
  if (!spec) {
    group.visible = false;
    return;
  }
  group.visible = true;
  const dots = group.userData.dots || [];
  const n = dots.length || 1;
  const facing = spec.facing || 0;
  const curl = spec.curl || 0;
  const dip = spec.dip || 0;
  const loft = Math.max(0.18, spec.loft || 0.55);
  const range = Math.max(8, spec.range || 18);
  const fx = Math.cos(facing);
  const fz = Math.sin(facing);
  const rx = -fz;
  const rz = fx;
  for (let i = 0; i < dots.length; i++) {
    const t = (i + 1) / n;
    const dist = range * t;
    const bend = curl * 5.4 * t * t;
    const height = Math.max(0.08, loft * 4.2 * t * (1 - t) + (dip < 0 ? -dip * 1.5 * t : 0) - (dip > 0 ? dip * 0.9 * t * t : 0));
    dots[i].position.set((spec.x || 0) + fx * dist + rx * bend, height, (spec.z || 0) + fz * dist + rz * bend);
    dots[i].material.opacity = 0.34 + 0.52 * (1 - t * 0.4);
    dots[i].scale.setScalar(0.82 + (1 - t) * 0.42);
  }
}

export function updateGoalFlashes(world, time, remain, goalSide = 1, timeOfDay = 'day', stadium = 'sansiro') {
  const group = world?.cameraFlashes;
  if (!group) return;
  const live = remain > 0;
  group.visible = live;
  if (!live) return;
  const side = goalSide >= 0 ? 1 : -1;
  const nightish = timeOfDay === 'night' || timeOfDay === 'evening' || timeOfDay === 'dusk';
  const crisp = nightish || stadium === 'sansiro' ? 1.18 : 1;
  const flashes = group.userData.flashes || [];
  for (let i = 0; i < flashes.length; i++) {
    const flash = flashes[i];
    const pulse = Math.max(0, Math.sin(time * 22 + flash.userData.phase * 6.1));
    const burst = 0.34 + pulse * 0.66;
    flash.material.opacity = burst * Math.min(1, remain * 1.7) * (nightish ? 1 : 0.86);
    flash.position.set(
      side * (PITCH.halfL + 10.6),
      2.6 + (i % 7) * 0.92,
      -20 + (i % 12) * 3.4,
    );
    flash.lookAt(side * 18, 2.2, 0);
    flash.scale.setScalar((0.95 + burst * 1.55) * crisp);
  }
}

const AD_CATALOG = [
  ['UBUNBUN', '#0d3b8c', '#f4f1ea'],
  ['ARCADE CUP', '#9f1239', '#fff7d6'],
  ['MATCH DAY', '#14532d', '#f0c14b'],
  ['GOAL RUSH', '#1e3a8a', '#f8fafc'],
  ['SIDELINE FC', '#111827', '#f8fafc'],
  ['PRO SOCCER', '#7c2d12', '#fde68a'],
];

function paintAdBoard(board, ads, index) {
  const catalog = ads?.length ? ads : AD_CATALOG;
  const [label, bg, fg] = catalog[index % catalog.length];
  const mats = board.material;
  if (Array.isArray(mats)) {
    mats[0].color.set(bg);
    mats[1].color.set(bg);
    const front = adTexture(label, bg, fg);
    const back = adTexture(label, bg, fg);
    mats[4].map?.dispose?.();
    mats[5].map?.dispose?.();
    mats[4].map = front;
    mats[5].map = back;
    mats[4].needsUpdate = true;
    mats[5].needsUpdate = true;
  }
  board.userData.adIndex = index % catalog.length;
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
    board.userData.adIndex = i % ads.length;
    board.userData.baseRotY = board.rotation.y;
    board.userData.adSpin = 0;
    group.add(board);
  }
}

export function updateAdBoards(world, time) {
  if (!world) return;
  const ads = world.adCatalog || AD_CATALOG;
  const period = 12;
  const fadeDur = 0.72;
  const cycle = ((time || 0) % period + period) % period;
  const fading = cycle > period - fadeDur;
  const fadeT = fading ? (cycle - (period - fadeDur)) / fadeDur : 0;
  const boards = [...(world.ads?.children || []), ...(world.nearAds?.children || [])];
  for (const board of boards) {
    const base = board.userData.baseRotY ?? board.rotation.y;
    if (board.userData.baseRotY == null) board.userData.baseRotY = base;
    board.rotation.x = 0;
    board.rotation.y = base;
    board.rotation.z = 0;
    const mats = board.material;
    if (Array.isArray(mats)) {
      mats[4].transparent = true;
      mats[5].transparent = true;
    }
    if (fading && fadeT < 0.5) {
      const opacity = 1 - fadeT * 2;
      if (Array.isArray(mats)) {
        mats[4].opacity = opacity;
        mats[5].opacity = opacity;
      }
      board.userData.adSpin = 0;
    } else if (fading) {
      if (!board.userData.adSpin) {
        board.userData.adSpin = 1;
        paintAdBoard(board, ads, (board.userData.adIndex || 0) + 1);
      }
      const opacity = (fadeT - 0.5) * 2;
      if (Array.isArray(mats)) {
        mats[4].opacity = opacity;
        mats[5].opacity = opacity;
      }
    } else {
      board.userData.adSpin = 0;
      if (Array.isArray(mats)) {
        mats[4].opacity = 1;
        mats[5].opacity = 1;
      }
    }
  }
}

export const STADIUM_IDS = ['sansiro', 'maracana', 'oldtrafford'];

export const STADIUM_LABELS = {
  sansiro: 'SAN SIRO',
  maracana: 'MARACANA',
  oldtrafford: 'OLD TRAFFORD',
};

const STAND_PALETTES = {
  sansiro: {
    concrete: 0xb7ad9c,
    concreteDark: 0x8d8476,
    aisle: 0x3a3630,
    rail: 0xcfc8ba,
    roof: 0xc8c2b6,
    lip: 0xb7b1a6,
    banners: [0x9f1239, 0x6b7280, 0x9f1239, 0x4b5563, 0x7f1d1d, 0x374151],
  },
  maracana: {
    concrete: 0xcfc3a4,
    concreteDark: 0xa89878,
    aisle: 0x4a4336,
    rail: 0xe8d9a8,
    roof: 0xd9cba8,
    lip: 0xc4b48a,
    banners: [0xeab308, 0x16a34a, 0x2563eb, 0xeab308, 0x15803d, 0x1d4ed8],
  },
  oldtrafford: {
    concrete: 0x8a3a32,
    concreteDark: 0x6b2a24,
    aisle: 0x3f1d1a,
    rail: 0xf4f1ea,
    roof: 0xf4f1ea,
    lip: 0xe8e4dc,
    banners: [0x9f1239, 0x7f1d1d, 0xbe123c, 0x9f1239, 0x881337, 0xb91c1c],
    steep: true,
    cantilever: true,
  },
};

function makeCornerTower(x, z, color = 0xb7ad9c) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(3.1, 3.4, 16.4, 16),
    new THREE.MeshLambertMaterial({ color }),
  );
  shaft.position.y = 8.2;
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(3.5, 3.2, 1.1, 16),
    new THREE.MeshLambertMaterial({ color: 0x9f1239 }),
  );
  cap.position.y = 16.6;
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(3.25, 3.25, 0.42, 16),
    new THREE.MeshLambertMaterial({ color: 0x6b7280 }),
  );
  band.position.y = 11.4;
  g.add(shaft, cap, band);
  g.position.set(x, 0, z);
  return g;
}

function makeTrussBeam(x, z, length, rotY, color) {
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(length, 0.72, 0.72),
    new THREE.MeshLambertMaterial({ color }),
  );
  beam.position.set(x, 14.6, z);
  beam.rotation.y = rotY;
  const brace = new THREE.Mesh(
    new THREE.BoxGeometry(length * 0.92, 0.28, 0.28),
    new THREE.MeshLambertMaterial({ color: color === 0x9f1239 ? 0x9ca3af : 0x9f1239 }),
  );
  brace.position.set(x, 13.7, z);
  brace.rotation.y = rotY;
  brace.rotation.z = 0.08;
  const group = new THREE.Group();
  group.add(beam, brace);
  return group;
}

function makeFasciaBand(z, y, color, w = 126) {
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.55, 0.42),
    new THREE.MeshLambertMaterial({ color }),
  );
  band.position.set(0, y, z);
  return band;
}

function makeBowlArc(radius, y, color, start, sweep) {
  const mesh = new THREE.Mesh(
    new THREE.TorusGeometry(radius, 1.15, 8, 28, sweep),
    new THREE.MeshLambertMaterial({ color }),
  );
  mesh.rotation.x = Math.PI / 2;
  mesh.rotation.z = start;
  mesh.position.y = y;
  return mesh;
}

function makeTunnelBanner(x, z, rotY) {
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(8.4, 2.2),
    new THREE.MeshLambertMaterial({ color: 0x9f1239, side: THREE.DoubleSide }),
  );
  banner.position.set(x, 3.4, z);
  banner.rotation.y = rotY;
  return banner;
}

function disposeGroup(group) {
  if (!group) return;
  group.traverse((obj) => {
    obj.geometry?.dispose?.();
    if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose?.());
    else obj.material?.dispose?.();
  });
}

export function buildStadium(scene, stadiumId = 'sansiro') {
  scene.background = new THREE.Color(0x8eb7d8);
  scene.fog = new THREE.Fog(0xc5d4e4, 120, 260);

  const hemi = new THREE.HemisphereLight(0xfff1d4, 0x5a7a38, 1.50);
  const sun = new THREE.DirectionalLight(0xffe6bc, 1.48);
  sun.position.set(30, 56, -10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 8;
  sun.shadow.camera.far = 160;
  sun.shadow.camera.left = -70;
  sun.shadow.camera.right = 70;
  sun.shadow.camera.top = 70;
  sun.shadow.camera.bottom = -70;
  sun.shadow.bias = -0.0008;
  const fill = new THREE.DirectionalLight(0xf3e4c4, 0.54);
  fill.position.set(-18, 24, 20);
  const rim = new THREE.DirectionalLight(0xffe2b0, 0.88);
  rim.position.set(-8, 28, 36);
  scene.add(hemi, sun, fill, rim);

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
    new THREE.MeshStandardMaterial({ map: pitchTexture(), color: 0xe6f0e2, roughness: 0.80, metalness: 0.03 }),
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = 0.01;
  pitch.name = 'pitch';
  pitch.receiveShadow = true;
  scene.add(pitch);

  const roofShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.length, PITCH.width),
    new THREE.MeshBasicMaterial({
      map: roofShadowTexture(),
      transparent: true,
      opacity: 0.34,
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

  const ads = AD_CATALOG;
  const adGroup = new THREE.Group();
  const nearAds = new THREE.Group();
  addAdRow(adGroup, ads, 10, (board, i) => {
    board.position.set(-46 + i * 10.2, 0.62, -PITCH.halfW - 2.15);
  });
  addAdRow(nearAds, ads, 10, (board, i) => {
    board.position.set(-46 + i * 10.2, 0.62, PITCH.halfW + 2.15);
    board.rotation.y = Math.PI;
  });
  addAdRow(adGroup, ads, 6, (board, i) => {
    board.rotation.y = Math.PI / 2;
    board.position.set(-PITCH.halfL - 3.65, 0.62, -26 + i * 10.2);
  });
  addAdRow(adGroup, ads, 6, (board, i) => {
    board.rotation.y = -Math.PI / 2;
    board.position.set(PITCH.halfL + 3.65, 0.62, -26 + i * 10.2);
  });
  scene.add(adGroup, nearAds);

  const stands = [
    makeStand(0, -PITCH.halfW - 14.5, 128, 14, 0, { cantilever: true }),
    makeStand(0, PITCH.halfW + 14.5, 128, 14, Math.PI),
    makeStand(-PITCH.halfL - 14.5, 0, 86, 13, Math.PI / 2),
    makeStand(PITCH.halfL + 14.5, 0, 86, 13, -Math.PI / 2),
  ];
  scene.add(...stands);

  const stadiumRoot = new THREE.Group();
  stadiumRoot.name = 'stadiumRoot';
  scene.add(stadiumRoot);

  const nearFloodL = makeFloodlight(-PITCH.halfL - 4.5, PITCH.halfW + 8.5);
  const nearFloodR = makeFloodlight(PITCH.halfL + 4.5, PITCH.halfW + 8.5);
  nearFloodL.userData.nearSide = true;
  nearFloodR.userData.nearSide = true;
  const extras = [
    makeFloodlight(-PITCH.halfL - 4.5, -PITCH.halfW - 8.5),
    nearFloodL,
    makeFloodlight(PITCH.halfL + 4.5, -PITCH.halfW - 8.5),
    nearFloodR,
    makeDugout(-18.5, -PITCH.halfW - 3.55, { shirt: 0x1d4f8c, shorts: 0xf4f1ea }),
    makeDugout(18.5, -PITCH.halfW - 3.55, { shirt: 0x9f1239, shorts: 0xf8fafc }),
  ];
  scene.add(...extras);
  const cameraFlashes = makeCameraFlashes();
  scene.add(cameraFlashes);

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

  const floods = extras.filter((item) => item.userData?.spot);
  const scoreboard = makeScoreboard();
  scoreboard.visible = false;
  const jumbotron = makeJumbotron();
  scene.add(jumbotron);
  const aim = makeAimIndicator();
  scene.add(aim);
  const curlTrajectory = makeCurlTrajectory();
  scene.add(curlTrajectory);
  const daySky = sky.material.map;
  const nightSky = nightSkyTexture();
  const tropicSky = tropicalSkyTexture();
  const eveningSky = eveningSkyTexture();

  const world = {
    ball, ballShadow, flags, goals, stands, sun, fill, hemi, sky, ads: adGroup, nearAds,
    nearStand: stands[1],
    surround, track, apron, pitch, roofShadow, extras, floods, scoreboard, jumbotron, aim, daySky, nightSky, tropicSky,
    stadiumRoot, stadium: 'sansiro', cameraFlashes, curlTrajectory, rim,
    dugouts: extras.filter((item) => item.userData?.dugout),
    eveningSky, adCatalog: ads,
    timeOfDay: 'day',
  };
  applyStadium(world, scene, stadiumId);
  return world;
}

export function applyStadium(world, scene, stadiumId = 'sansiro') {
  if (!world) return 'sansiro';
  const id = STADIUM_IDS.includes(stadiumId) ? stadiumId : 'sansiro';
  world.stadium = id;
  const palette = STAND_PALETTES[id];

  if (world.stadiumRoot) {
    while (world.stadiumRoot.children.length) {
      const child = world.stadiumRoot.children[0];
      world.stadiumRoot.remove(child);
      disposeGroup(child);
    }
  }

  const standSpecs = [
    [0, -PITCH.halfW - 14.5, 128, 14, 0],
    [0, PITCH.halfW + 14.5, 128, 14, Math.PI],
    [-PITCH.halfL - 14.5, 0, 86, 13, Math.PI / 2],
    [PITCH.halfL + 14.5, 0, 86, 13, -Math.PI / 2],
  ];
  if (world.stands) {
    for (let i = 0; i < world.stands.length; i++) {
      const old = world.stands[i];
      world.stands[i].parent?.remove(old);
      disposeGroup(old);
      const spec = standSpecs[i];
      const next = makeStand(spec[0], spec[1], spec[2], spec[3], spec[4], palette);
      world.stands[i] = next;
      scene.add(next);
    }
    world.nearStand = world.stands[1];
  }

  const deco = [];
  if (id === 'sansiro') {
    const towers = [
      makeCornerTower(-PITCH.halfL - 4.2, -PITCH.halfW - 11.8),
      makeCornerTower(PITCH.halfL + 4.2, -PITCH.halfW - 11.8),
      makeCornerTower(-PITCH.halfL - 8.5, PITCH.halfW + 8.5),
      makeCornerTower(PITCH.halfL + 8.5, PITCH.halfW + 8.5),
    ];
    towers[2].userData.nearSide = true;
    towers[3].userData.nearSide = true;
    deco.push(...towers);
    deco.push(makeTrussBeam(0, -PITCH.halfW - 7.4, 122, 0, 0x9f1239));
    deco.push(makeTrussBeam(0, -PITCH.halfW - 9.6, 122, 0, 0x6b7280));
    deco.push(makeTrussBeam(-PITCH.halfL - 8.4, 0, 72, Math.PI / 2, 0x9f1239));
    deco.push(makeTrussBeam(PITCH.halfL + 8.4, 0, 72, Math.PI / 2, 0x6b7280));
    const nearTruss = makeTrussBeam(0, PITCH.halfW + 8.2, 118, 0, 0x9f1239);
    nearTruss.userData.nearSide = true;
    deco.push(nearTruss);
  } else if (id === 'maracana') {
    const bowlFar = makeBowlArc(62, 7.4, 0xcfc3a4, Math.PI * 0.12, Math.PI * 0.76);
    bowlFar.position.z = -6;
    deco.push(bowlFar);
    const trimY = makeBowlArc(60.4, 4.2, 0xeab308, Math.PI * 0.14, Math.PI * 0.72);
    trimY.position.z = -6;
    deco.push(trimY);
    const trimG = makeBowlArc(58.8, 2.4, 0x16a34a, Math.PI * 0.16, Math.PI * 0.68);
    trimG.position.z = -6;
    deco.push(trimG);
    const trimB = makeBowlArc(57.4, 0.9, 0x2563eb, Math.PI * 0.18, Math.PI * 0.64);
    trimB.position.z = -6;
    deco.push(trimB);
    deco.push(makeFasciaBand(-PITCH.halfW - 6.6, 6.35, 0xeab308));
    deco.push(makeFasciaBand(-PITCH.halfW - 6.6, 5.7, 0x16a34a));
    deco.push(makeFasciaBand(-PITCH.halfW - 6.6, 5.05, 0x2563eb));
    const nearBowl = makeBowlArc(62, 7.4, 0xcfc3a4, -Math.PI * 0.88, Math.PI * 0.76);
    nearBowl.position.z = 6;
    nearBowl.userData.nearSide = true;
    deco.push(nearBowl);
  } else {
    deco.push(makeTunnelBanner(-18, -PITCH.halfW - 6.4, 0));
    deco.push(makeTunnelBanner(18, -PITCH.halfW - 6.4, 0));
    deco.push(makeFasciaBand(-PITCH.halfW - 6.5, 12.55, 0xf8fafc, 130));
    deco.push(makeFasciaBand(-PITCH.halfW - 6.5, 6.4, 0x9f1239, 126));
    const nearBannerL = makeTunnelBanner(-18, PITCH.halfW + 6.4, Math.PI);
    const nearBannerR = makeTunnelBanner(18, PITCH.halfW + 6.4, Math.PI);
    nearBannerL.userData.nearSide = true;
    nearBannerR.userData.nearSide = true;
    deco.push(nearBannerL, nearBannerR);
  }
  for (const item of deco) world.stadiumRoot.add(item);
  world.stadiumDeco = deco;

  const trackW = id === 'maracana' ? PITCH.length + 28 : PITCH.length + 18;
  const trackH = id === 'maracana' ? PITCH.width + 28 : PITCH.width + 18;
  if (world.track) {
    world.track.geometry.dispose();
    world.track.geometry = new THREE.PlaneGeometry(trackW, trackH);
    world.track.material.color.set(id === 'maracana' ? 0xc4a46a : id === 'oldtrafford' ? 0x6f6a62 : 0x8d8a7c);
  }
  if (world.surround) {
    world.surround.material.color.set(id === 'maracana' ? 0xc2a36a : id === 'oldtrafford' ? 0x6a4038 : 0x8d8476);
  }
  if (world.apron) {
    world.apron.material.color.set(id === 'maracana' ? 0x3d7a32 : 0x2f5c28);
  }

  const adZ = id === 'oldtrafford' ? 1.72 : 2.15;
  const adGoal = id === 'oldtrafford' ? 3.58 : 3.65;
  if (world.ads) {
    let farI = 0;
    let goalI = 0;
    world.ads.children.forEach((board) => {
      if (Math.abs(board.position.x) > 50) {
        const sign = Math.sign(board.position.x) || 1;
        board.position.x = sign * (PITCH.halfL + adGoal);
        goalI += 1;
      } else if (board.position.z < 0) {
        board.position.z = -PITCH.halfW - adZ;
        farI += 1;
      }
    });
    void farI;
    void goalI;
  }
  if (world.nearAds) {
    world.nearAds.children.forEach((board) => {
      board.position.z = PITCH.halfW + adZ;
    });
  }

  if (world.roofShadow) {
    const prev = world.roofShadow.material.map;
    world.roofShadow.material.map = roofShadowTexture(id);
    world.roofShadow.material.needsUpdate = true;
    prev?.dispose?.();
    world.roofShadow.material.opacity = id === 'maracana' ? 0.18 : id === 'oldtrafford' ? 0.52 : 0.46;
  }

  if (world.sky && world.timeOfDay !== 'night' && world.timeOfDay !== 'evening') {
    world.sky.material.map = id === 'maracana' ? world.tropicSky : world.daySky;
    world.sky.material.needsUpdate = true;
  }
  if (scene && world.timeOfDay !== 'night' && world.timeOfDay !== 'evening') {
    if (id === 'maracana') {
      scene.background = new THREE.Color(0x9fd0e4);
      if (scene.fog) {
        scene.fog.color.set(0xe6d7a8);
        scene.fog.near = 128;
        scene.fog.far = 270;
      }
      if (world.hemi) {
        world.hemi.color.set(0xfff1c8);
        world.hemi.groundColor.set(0x7a8a42);
        world.hemi.intensity = 1.38;
      }
      if (world.sun) {
        world.sun.color.set(0xffe2a8);
        world.sun.intensity = 1.32;
        world.sun.position.set(34, 58, -8);
      }
    } else if (id === 'oldtrafford') {
      scene.background = new THREE.Color(0x8aa4bc);
      if (scene.fog) {
        scene.fog.color.set(0xb7c4d0);
        scene.fog.near = 112;
        scene.fog.far = 248;
      }
    } else {
      scene.background = new THREE.Color(0x8eb7d8);
      if (scene.fog) {
        scene.fog.color.set(0xc5d4e4);
        scene.fog.near = 120;
        scene.fog.far = 260;
      }
    }
  }
  return id;
}

function lightingMode(time) {
  if (time === true || time === 'night') return 'night';
  if (time === 'evening' || time === 'dusk') return 'evening';
  return 'day';
}

export function applyTimeOfDay(world, scene, renderer, time) {
  if (!world) return;
  const mode = lightingMode(time);
  world.timeOfDay = mode;
  const night = mode === 'night';
  const evening = mode === 'evening';
  if (night) {
    scene.background = new THREE.Color(0x071224);
    if (scene.fog) {
      scene.fog.color.set(0x0c1c34);
      scene.fog.near = 92;
      scene.fog.far = 238;
    }
    if (world.sky) world.sky.material.map = world.nightSky;
    if (world.hemi) {
      world.hemi.color.set(0xeaf2ff);
      world.hemi.groundColor.set(0x3f5234);
      world.hemi.intensity = 1.28;
    }
    if (world.sun) {
      world.sun.color.set(0xfff4dc);
      world.sun.intensity = 1.68;
      world.sun.position.set(16, 52, -18);
    }
    if (world.fill) {
      world.fill.color.set(0xf6f8ff);
      world.fill.intensity = 0.9;
    }
    if (world.rim) {
      world.rim.color.set(0xffe7b8);
      world.rim.intensity = 1.08;
    }
    if (world.pitch) world.pitch.material.color.set(0xffffff);
    if (world.roofShadow) world.roofShadow.material.opacity = 0.12;
    if (renderer) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMappingExposure = 1.16;
    }
  } else if (evening) {
    scene.background = new THREE.Color(0xe08a3c);
    if (scene.fog) {
      scene.fog.color.set(0xe8b06a);
      scene.fog.near = 108;
      scene.fog.far = 255;
    }
    if (world.sky) world.sky.material.map = world.eveningSky || world.daySky;
    if (world.hemi) {
      world.hemi.color.set(0xffd2a0);
      world.hemi.groundColor.set(0x8a6230);
      world.hemi.intensity = 1.18;
    }
    if (world.sun) {
      world.sun.color.set(0xffb15a);
      world.sun.intensity = 1.42;
      world.sun.position.set(58, 13.5, -30);
    }
    if (world.fill) {
      world.fill.color.set(0xffc48a);
      world.fill.intensity = 0.46;
    }
    if (world.rim) {
      world.rim.color.set(0xffc888);
      world.rim.intensity = 0.70;
    }
    if (world.pitch) world.pitch.material.color.set(0xf6d39a);
    if (world.roofShadow) {
      world.roofShadow.material.opacity = world.stadium === 'maracana' ? 0.28 : world.stadium === 'oldtrafford' ? 0.62 : 0.56;
    }
    if (renderer) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMappingExposure = 1.08;
    }
  } else {
    scene.background = new THREE.Color(0x8eb7d8);
    if (scene.fog) {
      scene.fog.color.set(0xc5d4e4);
      scene.fog.near = 120;
      scene.fog.far = 260;
    }
    if (world.sky) world.sky.material.map = world.stadium === 'maracana' ? world.tropicSky : world.daySky;
    if (world.hemi) {
      world.hemi.color.set(0xeef4e6);
      world.hemi.groundColor.set(0x4a6a3c);
      world.hemi.intensity = 1.34;
    }
    if (world.sun) {
      world.sun.color.set(0xf3f0dc);
      world.sun.intensity = 1.32;
      world.sun.position.set(30, 56, -10);
    }
    if (world.fill) {
      world.fill.color.set(0xe4ecdc);
      world.fill.intensity = 0.42;
    }
    if (world.rim) {
      world.rim.color.set(0xe6eed8);
      world.rim.intensity = 0.52;
    }
    if (world.pitch) world.pitch.material.color.set(0xe4eee0);
    if (world.roofShadow) {
      world.roofShadow.material.opacity = world.stadium === 'maracana' ? 0.18 : world.stadium === 'oldtrafford' ? 0.52 : 0.46;
    }
    if (renderer) {
      renderer.shadowMap.enabled = false;
      renderer.toneMappingExposure = 1;
    }
  }
  if (world.sky) world.sky.material.needsUpdate = true;
  for (const flood of world.floods || []) {
    const on = !!night;
    const dusk = !!evening;
    if (flood.userData.headMat) flood.userData.headMat.emissiveIntensity = on ? 3.65 : dusk ? 1.42 : 0.78;
    if (flood.userData.glow) flood.userData.glow.material.opacity = on ? 0.94 : dusk ? 0.48 : 0.26;
    if (flood.userData.halo) flood.userData.halo.material.opacity = on ? 0.42 : dusk ? 0.2 : 0.10;
    if (flood.userData.beam) flood.userData.beam.material.opacity = on ? 0.10 : dusk ? 0.07 : 0.02;
    if (flood.userData.innerBeam) flood.userData.innerBeam.material.opacity = on ? 0.08 : dusk ? 0.04 : 0.012;
    if (flood.userData.spot) {
      flood.userData.spot.intensity = on ? 38 : dusk ? 11 : 0;
      flood.userData.spot.color.set(on ? 0xfff1c4 : dusk ? 0xffd8a0 : 0xfff1c8);
      flood.userData.spot.angle = on ? Math.PI / 3.9 : dusk ? Math.PI / 4.6 : Math.PI / 5.2;
    }
  }
  if (world.scoreboard) {
    world.scoreboard.visible = false;
    if (world.scoreboard.userData.glow) world.scoreboard.userData.glow.material.opacity = 0;
  }
  if (world.jumbotron) world.jumbotron.visible = true;
}
