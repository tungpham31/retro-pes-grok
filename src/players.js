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
  const n = String(hex).replace('#', '');
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  return (r * 0.3 + g * 0.59 + b * 0.11) / 255;
}

function cssColor(value) {
  if (typeof value === 'number') return `#${value.toString(16).padStart(6, '0')}`;
  return value || '#888888';
}

function shadeTexture(base, kind) {
  const color = cssColor(base);
  return canvasTexture((g, w, h) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    const wash = g.createLinearGradient(0, 0, w * 0.2, h);
    wash.addColorStop(0, 'rgba(255,255,255,0.18)');
    wash.addColorStop(0.42, 'rgba(255,255,255,0.02)');
    wash.addColorStop(1, 'rgba(20,16,12,0.3)');
    g.fillStyle = wash;
    g.fillRect(0, 0, w, h);
    if (kind === 'shorts') {
      g.fillStyle = 'rgba(0,0,0,0.24)';
      g.fillRect(0, h * 0.8, w, h * 0.2);
      g.strokeStyle = 'rgba(0,0,0,0.16)';
      g.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.moveTo(4, 10 + i * 9);
        g.quadraticCurveTo(w * 0.5, 16 + i * 9, w - 4, 9 + i * 9);
        g.stroke();
      }
    } else if (kind === 'socks') {
      for (let y = 6; y < h; y += 6) {
        g.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)';
        g.fillRect(0, y, w, 2);
      }
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(0, 0, w, 8);
      g.beginPath();
      g.ellipse(w * 0.5, h * 0.2, 14, 8, 0, 0, Math.PI * 2);
      g.fill();
    } else if (kind === 'skin') {
      g.fillStyle = 'rgba(255,236,214,0.1)';
      g.fillRect(0, 0, w, h * 0.38);
      g.fillStyle = 'rgba(70,36,22,0.18)';
      g.fillRect(0, h * 0.68, w, h * 0.32);
    } else if (kind === 'boot') {
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(0, 4, w, 5);
      g.fillStyle = 'rgba(0,0,0,0.4)';
      g.fillRect(0, h - 9, w, 9);
      g.strokeStyle = 'rgba(255,255,255,0.16)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(w * 0.38, 8);
      g.lineTo(w * 0.38, h - 12);
      g.stroke();
    } else if (kind === 'shirt') {
      g.fillStyle = 'rgba(0,0,0,0.12)';
      g.fillRect(0, h * 0.86, w, h * 0.14);
    }
  }, 64, 64);
}

function clothMat(color, kind, map) {
  return new THREE.MeshPhongMaterial({
    color: map ? 0xffffff : cssColor(color),
    map: map || shadeTexture(color, kind),
    shininess: kind === 'boot' ? 16 : 5,
    specular: kind === 'boot' ? 0x2a2a2a : 0x141414,
  });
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
    for (let i = 0; i < 900; i++) {
      const x = (i * 47) % w;
      const y = (i * 91) % h;
      g.fillStyle = `rgba(255,255,255,${0.015 + (i % 5) * 0.006})`;
      g.fillRect(x, y, 2, 1);
    }
    const form = g.createLinearGradient(0, 0, w, 0);
    form.addColorStop(0, 'rgba(0,0,0,0.58)');
    form.addColorStop(0.18, 'rgba(0,0,0,0.14)');
    form.addColorStop(0.5, 'rgba(255,255,255,0.2)');
    form.addColorStop(0.82, 'rgba(0,0,0,0.16)');
    form.addColorStop(1, 'rgba(0,0,0,0.6)');
    g.fillStyle = form;
    g.fillRect(0, 0, w, h);
    const chest = g.createLinearGradient(0, 0, 0, h);
    chest.addColorStop(0, 'rgba(255,255,255,0.08)');
    chest.addColorStop(0.45, 'rgba(255,255,255,0)');
    chest.addColorStop(1, 'rgba(0,0,0,0.16)');
    g.fillStyle = chest;
    g.fillRect(0, 0, w, h);
    g.fillStyle = kit.trim;
    g.fillRect(0, 0, w, 10);
    g.fillRect(0, h - 12, w, 12);
    g.fillStyle = kit.shirt;
    g.beginPath();
    g.moveTo(w * 0.2, 0);
    g.lineTo(w * 0.3, 0);
    g.lineTo(w * 0.25, 18);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(w * 0.7, 0);
    g.lineTo(w * 0.8, 0);
    g.lineTo(w * 0.75, 18);
    g.closePath();
    g.fill();
    g.strokeStyle = kit.trim;
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(w * 0.2, 1);
    g.lineTo(w * 0.25, 20);
    g.lineTo(w * 0.3, 1);
    g.moveTo(w * 0.7, 1);
    g.lineTo(w * 0.75, 20);
    g.lineTo(w * 0.8, 1);
    g.stroke();
    const ink = luminance(kit.shirt) > 0.62 ? '#1f2937' : '#f8fafc';
    g.fillStyle = ink;
    g.font = 'bold 78px Arial Black, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(number), w * 0.25, h * 0.5);
    g.font = 'bold 118px Arial Black, sans-serif';
    g.fillText(String(number), w * 0.75, h * 0.48);
  }, 256, 256);
}

function faceTexture(skinHex, hairHex) {
  const skin = `#${skinHex.toString(16).padStart(6, '0')}`;
  const hair = `#${hairHex.toString(16).padStart(6, '0')}`;
  return canvasTexture((g, w, h) => {
    g.fillStyle = skin;
    g.fillRect(0, 0, w, h);
    const shade = g.createRadialGradient(w * 0.5, h * 0.42, 16, w * 0.5, h * 0.56, w * 0.62);
    shade.addColorStop(0, 'rgba(255,236,214,0.22)');
    shade.addColorStop(0.5, 'rgba(255,255,255,0)');
    shade.addColorStop(1, 'rgba(52,26,16,0.38)');
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
    const jaw = g.createLinearGradient(0, h * 0.62, 0, h * 0.92);
    jaw.addColorStop(0, 'rgba(62,32,20,0)');
    jaw.addColorStop(1, 'rgba(48,24,16,0.28)');
    g.fillStyle = jaw;
    g.fillRect(w * 0.28, h * 0.62, w * 0.44, h * 0.3);
    const hairAt = (u) => {
      const front = Math.cos((u - 0.5) * Math.PI * 2);
      const side = Math.abs(Math.sin((u - 0.5) * Math.PI * 2));
      const peak = front > 0.3 ? (1 - side) * 0.012 : 0;
      const jag = Math.sin(u * 47) * 0.006 + Math.sin(u * 19) * 0.004;
      return (0.118 - front * 0.01 + side * 0.028 + Math.max(0, -front) * 0.4 - peak + jag) * h;
    };
    g.fillStyle = 'rgba(48,28,18,0.16)';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(w, 0);
    for (let x = w; x >= 0; x -= 2) g.lineTo(x, hairAt(x / w) + 10);
    g.closePath();
    g.fill();
    g.fillStyle = hair;
    g.globalAlpha = 0.42;
    g.beginPath();
    g.moveTo(w * 0.18, hairAt(0.18));
    g.quadraticCurveTo(w * 0.16, h * 0.3, w * 0.175, h * 0.4);
    g.lineTo(w * 0.145, h * 0.38);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(w * 0.82, hairAt(0.82));
    g.quadraticCurveTo(w * 0.84, h * 0.3, w * 0.825, h * 0.4);
    g.lineTo(w * 0.855, h * 0.38);
    g.closePath();
    g.fill();
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(78,42,28,0.16)';
    g.beginPath();
    g.ellipse(w * 0.355, h * 0.575, 28, 18, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.645, h * 0.575, 28, 18, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(62,34,22,0.18)';
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.78, 34, 16, 0, 0, Math.PI * 2);
    g.fill();
    const eye = (cx, tilt) => {
      g.fillStyle = 'rgba(48,28,18,0.28)';
      g.beginPath();
      g.ellipse(cx, h * 0.492, 16.5, 7.2, tilt, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#efe8dc';
      g.beginPath();
      g.ellipse(cx, h * 0.494, 13.2, 5.6, tilt, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#4a3426';
      g.beginPath();
      g.ellipse(cx + 0.15, h * 0.495, 4.4, 4.6, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#161210';
      g.beginPath();
      g.ellipse(cx + 0.2, h * 0.495, 2.2, 2.35, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.beginPath();
      g.ellipse(cx - 1.6, h * 0.49, 1.35, 1.05, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(28,16,12,0.9)';
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(cx - 14, h * 0.484);
      g.quadraticCurveTo(cx, h * 0.476, cx + 14, h * 0.485);
      g.stroke();
      g.strokeStyle = 'rgba(72,40,28,0.38)';
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(cx - 12, h * 0.504);
      g.quadraticCurveTo(cx, h * 0.51, cx + 12, h * 0.504);
      g.stroke();
    };
    eye(w * 0.432, -0.05);
    eye(w * 0.568, 0.05);
    g.strokeStyle = hair;
    g.lineWidth = 6.4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(w * 0.378, h * 0.432);
    g.quadraticCurveTo(w * 0.432, h * 0.41, w * 0.49, h * 0.43);
    g.moveTo(w * 0.51, h * 0.43);
    g.quadraticCurveTo(w * 0.568, h * 0.41, w * 0.622, h * 0.432);
    g.stroke();
    g.fillStyle = 'rgba(72,40,28,0.22)';
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.505);
    g.quadraticCurveTo(w * 0.482, h * 0.555, w * 0.5, h * 0.598);
    g.quadraticCurveTo(w * 0.518, h * 0.555, w * 0.5, h * 0.505);
    g.fill();
    g.fillStyle = 'rgba(78,42,30,0.55)';
    g.beginPath();
    g.ellipse(w * 0.484, h * 0.606, 2.8, 1.7, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.516, h * 0.606, 2.8, 1.7, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(112,58,48,0.82)';
    g.beginPath();
    g.moveTo(w * 0.428, h * 0.668);
    g.quadraticCurveTo(w * 0.5, h * 0.654, w * 0.572, h * 0.668);
    g.quadraticCurveTo(w * 0.5, h * 0.678, w * 0.428, h * 0.668);
    g.fill();
    g.fillStyle = 'rgba(96,46,40,0.9)';
    g.beginPath();
    g.moveTo(w * 0.432, h * 0.674);
    g.quadraticCurveTo(w * 0.5, h * 0.704, w * 0.568, h * 0.674);
    g.quadraticCurveTo(w * 0.5, h * 0.688, w * 0.432, h * 0.674);
    g.fill();
    g.strokeStyle = 'rgba(64,32,26,0.5)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(w * 0.43, h * 0.67);
    g.quadraticCurveTo(w * 0.5, h * 0.662, w * 0.57, h * 0.67);
    g.stroke();
    g.fillStyle = 'rgba(62,34,24,0.12)';
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.74, 42, 18, 0, 0, Math.PI * 2);
    g.fill();
  }, 512, 512);
}

function hairTexture(hairHex) {
  const hair = `#${hairHex.toString(16).padStart(6, '0')}`;
  return canvasTexture((g, w, h) => {
    g.fillStyle = hair;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 180; i++) {
      const x = (i * 37) % w;
      g.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.18)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, 0);
      g.quadraticCurveTo(x + 4, h * 0.45, x - 2, h);
      g.stroke();
    }
    const crown = g.createRadialGradient(w * 0.5, h * 0.18, 4, w * 0.5, h * 0.3, w * 0.55);
    crown.addColorStop(0, 'rgba(255,255,255,0.12)');
    crown.addColorStop(1, 'rgba(0,0,0,0.22)');
    g.fillStyle = crown;
    g.fillRect(0, 0, w, h);
  }, 64, 64);
}

function skullGeometry() {
  const radius = 0.078;
  const geo = new THREE.SphereGeometry(radius, 48, 36);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const front = x / radius;
    const side = Math.abs(z) / radius;
    const up = y / radius;
    y *= 1.12;
    z *= 0.84;
    if (x < 0) x *= 0.88;
    if (front > 0.2) x *= 0.95;
    if (y < 0) {
      const t = Math.min(1, -y / (radius * 0.98));
      z *= 1 - t * 0.22;
      x += t * radius * 0.06;
    }
    if (front > 0.12 && up > 0.02 && up < 0.46) {
      const brow = 1 - Math.abs(up - 0.24) / 0.22;
      x += Math.max(0, brow) * radius * 0.12;
    }
    if (front > 0.2 && Math.abs(up - 0.02) < 0.18 && side < 0.52) {
      const socket = (1 - side / 0.52) * (1 - Math.abs(up - 0.02) / 0.18);
      x -= socket * radius * 0.14;
    }
    if (front > 0.32 && up > -0.32 && up < 0.22 && side < 0.2) {
      const nose = (1 - side / 0.2) * (1 - Math.abs(up + 0.05) / 0.28);
      x += Math.max(0, nose) * radius * 0.34;
      if (up < -0.02) y -= Math.max(0, nose) * radius * 0.04;
    }
    if (front > 0.06 && up > -0.22 && up < 0.16 && side > 0.28) {
      z += Math.sign(z || 1) * radius * 0.046;
    }
    if (front > 0.16 && up < -0.32) {
      x += radius * 0.09;
      y -= radius * 0.028;
      z *= 0.92;
    }
    if (up < -0.1 && side > 0.34) {
      z *= 0.86;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function hairGeometry() {
  const radius = 0.08;
  const geo = new THREE.SphereGeometry(radius, 48, 32);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const front = x / radius;
    const side = Math.abs(z) / radius;
    const jag = Math.sin(front * 17 + side * 11) * 0.02 + Math.sin(front * 31) * 0.01;
    const line = front > 0.04
      ? 0.58 + front * 0.04 + side * 0.06 + jag
      : front > -0.28
        ? 0.22 + side * 0.12 + jag * 0.5
        : 0.02 - Math.max(0, -front) * 0.32 + side * 0.06 + jag * 0.4;
    y *= 1.12;
    z *= 0.86;
    x *= 0.97;
    if (y / radius > 0.78) y *= 1.015;
    if (front > 0.08 && y / radius < line) {
      x *= 0.42;
      z *= 0.68;
      y = line * radius * 1.12;
    } else if (y / radius < line) {
      y = Math.max(y, line * radius * 1.02);
      if (front < -0.1) y -= radius * 0.06;
      if (side > 0.55 && front > -0.22 && front < 0.3) y -= radius * 0.055;
    } else {
      const tuft = Math.sin(x * 52 + z * 37) * radius * 0.012;
      y += tuft;
      if (front < -0.02) x -= radius * 0.01;
      if (side > 0.62) z += Math.sign(z || 1) * radius * 0.008;
      if (front > 0.18 && y / radius < line + 0.1) y += radius * 0.004;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function makeHairClumps(mat) {
  const group = new THREE.Group();
  const specs = [
    [-0.008, 0.048, 0, 0.7, 0.12, 0.52],
    [-0.022, 0.03, 0.024, 0.28, 0.18, 0.16],
    [-0.022, 0.03, -0.024, 0.28, 0.18, 0.16],
    [0.008, 0.042, 0.02, 0.26, 0.1, 0.16],
    [0.008, 0.042, -0.02, 0.26, 0.1, 0.16],
    [0.018, 0.038, 0.006, 0.18, 0.08, 0.12],
    [0.016, 0.036, -0.012, 0.16, 0.07, 0.11],
    [-0.002, 0.046, 0.03, 0.22, 0.1, 0.16],
    [-0.002, 0.046, -0.03, 0.22, 0.1, 0.16],
    [0.004, 0.01, 0.054, 0.1, 0.28, 0.09],
    [0.004, 0.01, -0.054, 0.1, 0.28, 0.09],
    [0.012, -0.004, 0.048, 0.08, 0.18, 0.07],
    [0.012, -0.004, -0.048, 0.08, 0.18, 0.07],
  ];
  for (const [x, y, z, sx, sy, sz] of specs) {
    const clump = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), mat);
    clump.position.set(x, y, z);
    clump.scale.set(sx, sy, sz);
    group.add(clump);
  }
  return group;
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

function limb(mat, rTop, length, segs = 10, rBot = rTop * 0.78) {
  const pivot = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, length, segs), mat);
  mesh.position.y = -length / 2;
  const capTop = new THREE.Mesh(new THREE.SphereGeometry(rTop, 8, 6), mat);
  const capBot = new THREE.Mesh(new THREE.SphereGeometry(rBot, 8, 6), mat);
  capBot.position.y = -length;
  pivot.add(mesh, capTop, capBot);
  return pivot;
}

function torsoGeometry() {
  const pts = [
    [0.04, 0.0],
    [0.042, 0.07],
    [0.046, 0.16],
    [0.052, 0.28],
    [0.062, 0.38],
    [0.072, 0.44],
    [0.06, 0.5],
    [0.028, 0.548],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, 28);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    const h = Math.max(0, Math.min(1, y / 0.548));
    x *= 0.7;
    const shoulder = Math.max(0, (h - 0.62) / 0.3);
    z *= 0.98 + shoulder * 0.42;
    if (x > 0 && h > 0.4 && h < 0.8) x += 0.012;
    if (h < 0.24) z *= 0.92;
    if (h > 0.78) x *= 0.92;
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function createPlayerMesh(kit, index, opts = {}) {
  const root = new THREE.Group();
  const skinHex = SKINS[index % SKINS.length];
  const hairHex = HAIRS[(index * 3) % HAIRS.length];
  const skin = clothMat(skinHex, 'skin');
  const shirt = clothMat(kit.shirt, 'shirt', kitTexture(kit, opts.number ?? ((index % 7) + 1)));
  const shirtPlain = clothMat(kit.shirt, 'shirt');
  const shorts = clothMat(kit.shorts, 'shorts');
  const socks = clothMat(kit.socks, 'socks');
  const trim = clothMat(kit.trim, 'shirt');
  const boot = clothMat(opts.keeper ? 0xf8fafc : 0x1a1a1a, 'boot');
  const hairMat = new THREE.MeshPhongMaterial({
    color: 0xffffff,
    map: hairTexture(hairHex),
    shininess: 10,
    specular: 0x1a1a1a,
  });
  const glove = clothMat(0xf8fafc, 'boot');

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
    new THREE.PlaneGeometry(1.28, 0.62),
    new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity: 0.48, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.rotation.z = 0.28;
  shadow.position.set(-0.28, 0.022, 0.08);

  const hips = new THREE.Group();
  hips.position.y = 1.1;
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 10), shorts);
  pelvis.scale.set(0.78, 0.52, 1.02);
  pelvis.position.y = -0.018;
  hips.add(pelvis);
  const shortBody = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.08, 0.18, 14), shorts);
  shortBody.position.y = -0.09;
  shortBody.scale.set(0.78, 1, 1.04);
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.074, 0.022, 14), trim);
  waist.position.y = 0.018;
  hips.add(shortBody);
  const shortL = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.04, 0.13, 12), shorts);
  const shortR = shortL.clone();
  shortL.position.set(0, -0.15, 0.048);
  shortR.position.set(0, -0.15, -0.048);
  hips.add(shortL, shortR, waist);

  const torso = new THREE.Mesh(torsoGeometry(), shirt);
  torso.position.y = 0.05;
  torso.scale.set(1, 1.02, 1);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 12), shirtPlain);
  chest.scale.set(0.58, 0.5, 1.22);
  chest.position.set(0.014, 0.36, 0);

  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), shirtPlain);
  shoulders.scale.set(0.62, 0.42, 2.35);
  shoulders.position.set(0, 0.478, 0);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.006, 8, 16), trim);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.532;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.1, 12), skin);
  neck.position.y = 0.578;

  const head = new THREE.Group();
  head.position.set(0.004, 0.668, 0);
  head.scale.setScalar(1.18);
  const faceMat = new THREE.MeshPhongMaterial({
    color: 0xffffff,
    map: faceTexture(skinHex, hairHex),
    shininess: 8,
    specular: 0x2a221c,
  });
  const skull = new THREE.Mesh(skullGeometry(), faceMat);
  skull.scale.set(0.98, 1.08, 0.9);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 8), skin);
  nose.scale.set(0.52, 1.12, 0.5);
  nose.position.set(0.064, -0.006, 0);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), skin);
  noseTip.scale.set(0.82, 0.5, 0.64);
  noseTip.position.set(0.07, -0.02, 0);
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), skin);
  const earR = earL.clone();
  earL.scale.set(0.22, 0.95, 0.34);
  earR.scale.set(0.22, 0.95, 0.34);
  earL.position.set(-0.01, -0.004, 0.06);
  earR.position.set(-0.01, -0.004, -0.06);
  const hair = new THREE.Mesh(hairGeometry(), hairMat);
  hair.position.set(-0.002, 0.012, 0);
  hair.scale.set(1.0, 1.04, 0.98);
  const clumps = makeHairClumps(hairMat);
  head.add(skull, nose, noseTip, earL, earR, hair, clumps);

  const leftArm = limb(shirtPlain, 0.028, 0.29, 14, 0.021);
  const rightArm = limb(shirtPlain, 0.028, 0.29, 14, 0.021);
  leftArm.position.set(0.002, 0.486, 0.112);
  rightArm.position.set(0.002, 0.486, -0.112);
  const deltL = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), shirtPlain);
  const deltR = deltL.clone();
  deltL.scale.set(0.9, 0.82, 1.08);
  deltR.scale.set(0.9, 0.82, 1.08);
  deltL.position.y = 0.002;
  deltR.position.y = 0.002;
  leftArm.add(deltL);
  rightArm.add(deltR);
  const cuffL = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 10), trim);
  const cuffR = cuffL.clone();
  cuffL.position.y = -0.282;
  cuffR.position.y = -0.282;
  leftArm.add(cuffL);
  rightArm.add(cuffR);
  const leftFore = limb(opts.keeper ? glove : skin, 0.018, 0.26, 12, 0.014);
  const rightFore = limb(opts.keeper ? glove : skin, 0.018, 0.26, 12, 0.014);
  leftFore.position.y = -0.3;
  rightFore.position.y = -0.3;
  leftArm.add(leftFore);
  rightArm.add(rightFore);
  const handMat = opts.keeper ? glove : skin;
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), handMat);
  const rightHand = leftHand.clone();
  leftHand.scale.set(0.7, 1.28, 0.48);
  rightHand.scale.set(0.7, 1.28, 0.48);
  leftHand.position.set(0.004, -0.246, 0);
  rightHand.position.set(0.004, -0.246, 0);
  leftFore.add(leftHand);
  rightFore.add(rightHand);

  const leftLeg = limb(shorts, 0.054, 0.38, 14, 0.04);
  const rightLeg = limb(shorts, 0.054, 0.38, 14, 0.04);
  leftLeg.position.set(0, 0, 0.048);
  rightLeg.position.set(0, 0, -0.048);
  const leftShin = limb(socks, 0.036, 0.5, 14, 0.028);
  const rightShin = limb(socks, 0.036, 0.5, 14, 0.028);
  leftShin.position.y = -0.46;
  rightShin.position.y = -0.46;
  leftLeg.add(leftShin);
  rightLeg.add(rightShin);

  const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.042, 0.062), boot);
  const rightBoot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.042, 0.062), boot);
  leftBoot.position.set(0.05, -0.52, 0);
  rightBoot.position.set(0.05, -0.52, 0);
  const heelL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.056), boot);
  const heelR = heelL.clone();
  heelL.position.set(-0.034, -0.526, 0);
  heelR.position.set(-0.034, -0.526, 0);
  const toeL = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), boot);
  const toeR = toeL.clone();
  toeL.scale.set(1.2, 0.5, 0.88);
  toeR.scale.set(1.2, 0.5, 0.88);
  toeL.position.set(0.1, -0.52, 0);
  toeR.position.set(0.1, -0.52, 0);
  leftShin.add(leftBoot, toeL, heelL);
  rightShin.add(rightBoot, toeR, heelR);

  const sockBandL = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.026, 10), trim);
  const sockBandR = sockBandL.clone();
  sockBandL.position.y = -0.05;
  sockBandR.position.y = -0.05;
  leftShin.add(sockBandL);
  rightShin.add(sockBandR);

  hips.add(torso, chest, shoulders, collar, neck, head, leftArm, rightArm, leftLeg, rightLeg);

  const nameMap = nameTexture('PLAYER');
  const indicator = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: nameMap,
      transparent: true,
      depthTest: false,
    }),
  );
  indicator.scale.set(1.42, 0.38, 1);
  indicator.position.y = 2.62;
  indicator.visible = false;

  const cursor = new THREE.Mesh(
    new THREE.ConeGeometry(0.13, 0.22, 3),
    new THREE.MeshBasicMaterial({ color: 0x2f6fe0 }),
  );
  cursor.rotation.x = Math.PI;
  cursor.position.y = 2.38;
  cursor.visible = false;
  const cursorNum = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: cursorNumberTexture(String(opts.number ?? ((index % 7) + 1))),
      transparent: true,
      depthTest: false,
    }),
  );
  cursorNum.scale.set(0.3, 0.3, 1);
  cursorNum.position.y = 2.5;
  cursorNum.visible = false;

  const arrow = indicator;
  const ring = cursor;

  root.add(shadow, cursor, cursorNum, hips, indicator);
  root.scale.setScalar(1.3);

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

function resetPose(u, mesh) {
  mesh.rotation.x = 0;
  mesh.rotation.z = 0;
  mesh.position.y = 0;
  u.hips.position.y = 1.1;
  u.hips.rotation.x = 0;
  u.hips.rotation.y = 0;
  u.hips.rotation.z = 0;
  u.torso.rotation.x = 0;
  u.torso.rotation.y = 0;
  u.torso.rotation.z = 0;
  u.head.rotation.x = 0;
  u.head.rotation.y = 0;
  u.head.rotation.z = 0;
  u.leftArm.rotation.x = 0.05;
  u.rightArm.rotation.x = -0.05;
  u.leftArm.rotation.y = 0;
  u.rightArm.rotation.y = 0;
  u.leftArm.rotation.z = -0.04;
  u.rightArm.rotation.z = 0.04;
  u.leftFore.rotation.x = 0;
  u.rightFore.rotation.x = 0;
  u.leftFore.rotation.y = 0;
  u.rightFore.rotation.y = 0;
  u.leftFore.rotation.z = -0.22;
  u.rightFore.rotation.z = 0.22;
  u.leftLeg.rotation.x = 0.03;
  u.rightLeg.rotation.x = -0.03;
  u.leftLeg.rotation.y = 0;
  u.rightLeg.rotation.y = 0;
  u.leftLeg.rotation.z = 0.02;
  u.rightLeg.rotation.z = -0.02;
  u.leftShin.rotation.x = 0;
  u.rightShin.rotation.x = 0;
  u.leftShin.rotation.z = 0.08;
  u.rightShin.rotation.z = 0.08;
}

export function animatePlayer(mesh, pose, dt) {
  const u = mesh.userData;
  const speed = pose.speed || 0;
  const moving = speed > 0.35;
  const turn = Math.max(-0.35, Math.min(0.35, pose.turn || 0));
  resetPose(u, mesh);

  u.run += dt * (moving ? 8.2 + speed * 1.45 : 1.35);
  const sprint = Math.min(1, Math.max(0, (speed - 0.35) / 6.2));
  const stride = moving ? 0.5 + sprint * 0.3 : 0;
  const phase = Math.sin(u.run);
  const leftDrive = phase;
  const rightDrive = -phase;
  const leftRecover = Math.max(0, -phase);
  const rightRecover = Math.max(0, phase);

  if (moving) {
    u.leftLeg.rotation.z = leftDrive * (stride + 0.2);
    u.rightLeg.rotation.z = rightDrive * (stride + 0.2);
    u.leftShin.rotation.z = 0.18 + leftRecover * (1.22 + sprint * 0.38);
    u.rightShin.rotation.z = 0.18 + rightRecover * (1.22 + sprint * 0.38);
    u.leftArm.rotation.x = 0.16;
    u.rightArm.rotation.x = -0.16;
    u.leftArm.rotation.z = -rightDrive * (0.78 + sprint * 0.26);
    u.rightArm.rotation.z = -leftDrive * (0.78 + sprint * 0.26);
    u.leftFore.rotation.z = -1.18 - leftRecover * 0.22;
    u.rightFore.rotation.z = 1.18 + rightRecover * 0.22;
    u.hips.position.y = 1.0 + Math.abs(phase) * 0.06;
    u.hips.rotation.y = turn * 0.34 + phase * 0.2;
    u.hips.rotation.z = phase * 0.06;
    u.torso.rotation.x = 0.24 + sprint * 0.14;
    u.torso.rotation.y = -phase * 0.2;
    u.torso.rotation.z = -turn * 0.3;
    u.head.rotation.x = pose.hasBall ? 0.1 : 0.04;
    mesh.rotation.z = -turn * 0.1;
    if (pose.hasBall) {
      u.torso.rotation.x = 0.12 + sprint * 0.08;
      u.leftArm.rotation.x = 0.1;
      u.rightArm.rotation.x = -0.1;
    }
  } else {
    const sway = Math.sin(u.run) * 0.012;
    u.hips.position.y = 1.09 + sway;
    u.leftLeg.rotation.z = 0.04;
    u.rightLeg.rotation.z = -0.05;
    u.leftShin.rotation.z = 0.16;
    u.rightShin.rotation.z = 0.18;
    u.leftArm.rotation.x = 0.06;
    u.rightArm.rotation.x = -0.05;
    u.leftArm.rotation.z = -0.06;
    u.rightArm.rotation.z = 0.06;
    u.leftFore.rotation.z = -0.46;
    u.rightFore.rotation.z = 0.44;
    u.torso.rotation.x = 0.05;
    u.hips.position.y = 1.07 + sway;
    u.head.rotation.x = pose.hasBall ? 0.14 : 0.03;
  }

  if (pose.charge > 0) {
    const c = Math.min(1, pose.charge);
    u.torso.rotation.x = -0.04;
    u.torso.rotation.y = -0.22 * c;
    u.torso.rotation.z = 0.1;
    u.rightLeg.rotation.z = -0.55 - c * 0.28;
    u.rightShin.rotation.z = 0.72 + c * 0.18;
    u.leftLeg.rotation.z = 0.18;
    u.leftShin.rotation.z = 0.16;
    u.rightArm.rotation.z = 0.42;
    u.leftArm.rotation.z = -0.55;
    u.leftArm.rotation.x = 0.28;
    u.rightArm.rotation.x = -0.18;
    u.leftFore.rotation.z = -0.7;
    u.rightFore.rotation.z = 0.55;
    u.hips.rotation.y = -0.28 * c;
    u.hips.position.y = 1.04;
  }

  if (pose.kickT > 0) {
    const window = pose.shot ? 0.42 : 0.28;
    const t = 1 - Math.min(1, pose.kickT / window);
    const kick = Math.sin(t * Math.PI);
    const through = pose.shot ? 1.15 : 0.88;
    u.rightLeg.rotation.z = through * kick;
    u.rightShin.rotation.z = 0.08 + (1 - kick) * 0.55;
    u.leftLeg.rotation.z = -0.16;
    u.leftShin.rotation.z = 0.28;
    u.rightArm.rotation.z = -0.62 * kick;
    u.leftArm.rotation.z = 0.52 * kick;
    u.leftArm.rotation.x = 0.28;
    u.rightArm.rotation.x = -0.22;
    u.leftFore.rotation.z = -0.8;
    u.rightFore.rotation.z = 0.7;
    u.torso.rotation.x = (pose.shot ? 0.28 : 0.16) * kick;
    u.torso.rotation.y = 0.18 * kick;
    u.hips.rotation.y = 0.16 * kick;
    u.hips.position.y = 1.06;
  }

  if (pose.tackleT > 0) {
    if (pose.slide) {
      mesh.rotation.z = -1.42;
      mesh.rotation.x = 0.06;
      mesh.position.y = 0.01;
      u.hips.position.y = 0.2;
      u.torso.rotation.x = 0.04;
      u.rightLeg.rotation.z = 1.08;
      u.rightShin.rotation.z = 0.04;
      u.leftLeg.rotation.z = -0.55;
      u.leftShin.rotation.z = 1.02;
      u.leftArm.rotation.z = -0.85;
      u.rightArm.rotation.z = 0.55;
      u.leftArm.rotation.x = 0.42;
      u.rightArm.rotation.x = -0.28;
      u.leftFore.rotation.z = -0.35;
      u.rightFore.rotation.z = 0.28;
    } else {
      mesh.rotation.z = -0.42;
      mesh.position.y = 0.01;
      u.hips.position.y = 0.78;
      u.torso.rotation.x = 0.28;
      u.rightLeg.rotation.z = 0.72;
      u.rightShin.rotation.z = 0.12;
      u.leftLeg.rotation.z = -0.22;
      u.leftShin.rotation.z = 0.42;
      u.leftArm.rotation.z = -0.7;
      u.rightArm.rotation.z = 0.48;
      u.leftFore.rotation.z = -0.55;
      u.rightFore.rotation.z = 0.4;
    }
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
    u.hips.position.y = 0.72;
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
      const hugRight = pose.huddleArm !== 'wrap';
      if (hugRight) {
        u.rightArm.rotation.x = 0.02;
        u.rightArm.rotation.z = 0.04;
        u.rightFore.rotation.z = 0.12;
        u.rightFore.rotation.x = 0;
        u.leftArm.rotation.x = 0.02;
        u.leftArm.rotation.z = -0.04;
        u.leftFore.rotation.z = -0.12;
        u.head.rotation.y = -0.06;
        u.torso.rotation.y = 0.02;
      } else {
        u.leftArm.rotation.set(0.3, -1.0, -1.74);
        u.leftFore.rotation.set(0.32, 0.04, 1.34);
        u.rightArm.rotation.x = 0.06;
        u.rightArm.rotation.y = 0;
        u.rightArm.rotation.z = 0.12;
        u.rightFore.rotation.x = 0;
        u.rightFore.rotation.y = 0;
        u.rightFore.rotation.z = 0.18;
        u.head.rotation.y = 0.68;
        u.torso.rotation.y = 0.08;
      }
      u.torso.rotation.x = 0.02;
      u.head.rotation.x = hugRight ? 0.02 : 0.06;
      u.head.rotation.z = hugRight ? 0.02 : -0.04;
      u.leftLeg.rotation.z = 0.03;
      u.rightLeg.rotation.z = -0.03;
      u.leftShin.rotation.z = 0.04;
      u.rightShin.rotation.z = 0.04;
    } else {
      const hop = Math.abs(Math.sin(u.celebrateT * 7.2)) * 0.12;
      mesh.position.y = hop;
      u.leftArm.rotation.z = -2.35;
      u.rightArm.rotation.z = 2.35;
      u.leftArm.rotation.x = 0.22;
      u.rightArm.rotation.x = -0.22;
      u.leftFore.rotation.z = -0.18;
      u.rightFore.rotation.z = 0.18;
      u.torso.rotation.x = -0.08;
      u.head.rotation.z = -0.06;
      u.leftLeg.rotation.z = Math.sin(u.celebrateT * 10) * 0.28;
      u.rightLeg.rotation.z = -Math.sin(u.celebrateT * 10) * 0.28;
      u.leftShin.rotation.z = Math.max(0, Math.sin(u.celebrateT * 10)) * 0.32;
      u.rightShin.rotation.z = Math.max(0, -Math.sin(u.celebrateT * 10)) * 0.32;
    }
  } else {
    u.celebrateT = 0;
  }
}

export function setKit(mesh, kit) {
  void mesh;
  void kit;
}
