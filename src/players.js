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
    const shade = g.createRadialGradient(w * 0.5, h * 0.4, 18, w * 0.5, h * 0.54, w * 0.58);
    shade.addColorStop(0, 'rgba(255,232,210,0.2)');
    shade.addColorStop(0.48, 'rgba(255,255,255,0)');
    shade.addColorStop(1, 'rgba(58,30,18,0.42)');
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
    const browShade = g.createLinearGradient(0, h * 0.34, 0, h * 0.5);
    browShade.addColorStop(0, 'rgba(48,26,16,0.2)');
    browShade.addColorStop(1, 'rgba(48,26,16,0)');
    g.fillStyle = browShade;
    g.fillRect(w * 0.28, h * 0.34, w * 0.44, h * 0.16);
    const hairAt = (u) => {
      const front = Math.cos((u - 0.5) * Math.PI * 2);
      const side = Math.abs(Math.sin((u - 0.5) * Math.PI * 2));
      const peak = front > 0.2 ? (1 - side) * 0.04 : 0;
      return (0.18 - front * 0.07 + side * 0.14 + Math.max(0, -front) * 0.26 - peak) * h;
    };
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(w, 0);
    for (let x = w; x >= 0; x -= 2) g.lineTo(x, hairAt(x / w));
    g.closePath();
    g.fillStyle = hair;
    g.fill();
    g.strokeStyle = hair;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    for (const [alpha, width] of [[0.28, 18], [0.16, 28], [0.08, 40]]) {
      g.globalAlpha = alpha;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(0, hairAt(0));
      for (let x = 2; x <= w; x += 2) g.lineTo(x, hairAt(x / w));
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = hair;
    g.globalAlpha = 0.42;
    g.beginPath();
    g.moveTo(w * 0.18, hairAt(0.18));
    g.quadraticCurveTo(w * 0.2, h * 0.3, w * 0.17, h * 0.38);
    g.lineTo(w * 0.14, h * 0.36);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(w * 0.82, hairAt(0.82));
    g.quadraticCurveTo(w * 0.8, h * 0.3, w * 0.83, h * 0.38);
    g.lineTo(w * 0.86, h * 0.36);
    g.closePath();
    g.fill();
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(86,46,30,0.16)';
    g.beginPath();
    g.ellipse(w * 0.34, h * 0.6, 28, 20, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.66, h * 0.6, 28, 20, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(62,32,20,0.18)';
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.8, 46, 26, 0, 0, Math.PI * 2);
    g.fill();
    const eye = (cx) => {
      g.fillStyle = 'rgba(42,24,16,0.34)';
      g.beginPath();
      g.ellipse(cx, h * 0.472, 20, 11, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(42,24,16,0.7)';
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(cx - 15, h * 0.458);
      g.quadraticCurveTo(cx, h * 0.444, cx + 15, h * 0.458);
      g.stroke();
    };
    eye(w * 0.448);
    eye(w * 0.552);
    g.strokeStyle = hair;
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(w * 0.4, h * 0.424);
    g.quadraticCurveTo(w * 0.448, h * 0.4, w * 0.492, h * 0.422);
    g.moveTo(w * 0.508, h * 0.422);
    g.quadraticCurveTo(w * 0.552, h * 0.4, w * 0.6, h * 0.424);
    g.stroke();
    g.fillStyle = 'rgba(72,40,28,0.22)';
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.5);
    g.quadraticCurveTo(w * 0.47, h * 0.57, w * 0.5, h * 0.61);
    g.quadraticCurveTo(w * 0.53, h * 0.57, w * 0.5, h * 0.5);
    g.fill();
    g.strokeStyle = 'rgba(72,40,28,0.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.5);
    g.quadraticCurveTo(w * 0.488, h * 0.56, w * 0.5, h * 0.6);
    g.stroke();
    g.fillStyle = 'rgba(78,42,30,0.55)';
    g.beginPath();
    g.ellipse(w * 0.478, h * 0.612, 3.4, 2.1, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.522, h * 0.612, 3.4, 2.1, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(92,48,42,0.5)';
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.676, 18, 5.4, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(142,68,58,0.62)';
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.666, 16, 2.4, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(108,50,42,0.86)';
    g.beginPath();
    g.moveTo(w * 0.42, h * 0.676);
    g.quadraticCurveTo(w * 0.5, h * 0.712, w * 0.58, h * 0.676);
    g.quadraticCurveTo(w * 0.5, h * 0.694, w * 0.42, h * 0.676);
    g.fill();
    g.fillStyle = 'rgba(248,236,226,0.55)';
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.688, 10, 2.2, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(92,48,38,0.42)';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(w * 0.42, h * 0.668);
    g.quadraticCurveTo(w * 0.5, h * 0.652, w * 0.58, h * 0.668);
    g.stroke();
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
  const radius = 0.074;
  const geo = new THREE.SphereGeometry(radius, 40, 32);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const front = x / radius;
    const side = Math.abs(z) / radius;
    const up = y / radius;
    z *= 0.9;
    if (x < 0) x *= 0.86;
    if (y < -radius * 0.02) {
      const t = Math.min(1, (-radius * 0.02 - y) / (radius * 0.78));
      z *= 1 - t * 0.3;
      x += t * radius * 0.07;
      y -= t * radius * 0.03;
    }
    if (front > 0.22 && up > 0.1 && up < 0.4) {
      const brow = 1 - Math.abs(up - 0.24) / 0.16;
      x += Math.max(0, brow) * radius * 0.05;
    }
    if (front > 0.32 && Math.abs(up - 0.05) < 0.18 && side < 0.58) {
      const socket = (1 - side / 0.58) * (1 - Math.abs(up - 0.05) / 0.18);
      x -= socket * radius * 0.06;
    }
    if (front > 0.12 && up > -0.2 && up < 0.1 && side > 0.32) {
      z += Math.sign(z || 1) * radius * 0.028;
      x += radius * 0.012;
    }
    if (front > 0.18 && up < -0.42) {
      x += radius * 0.045;
      y -= radius * 0.01;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function hairGeometry() {
  const radius = 0.076;
  const geo = new THREE.SphereGeometry(radius, 40, 30);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const front = x / radius;
    const side = Math.abs(z) / radius;
    const peak = front > 0.15 ? (1 - Math.abs(z) / radius) * 0.06 : 0;
    const line = 0.46 + front * 0.08 + side * 0.12 - Math.max(0, -front) * 0.52 - peak;
    if (y / radius < line) {
      const t = Math.min(1, (line - y / radius) / 0.2);
      x *= 0.78 - t * 0.06;
      z *= 0.78 - t * 0.06;
      y = (line - t * 0.03) * radius;
      if (front < -0.18) y -= t * radius * 0.05;
    } else {
      const lift = Math.max(0, y / radius);
      const tuft = Math.sin(x * 48 + z * 36) * radius * 0.012;
      x *= 1.03 + lift * 0.03;
      y = y * 1.08 + 0.003 + tuft;
      z *= 1.04;
      if (front < -0.06) {
        x -= radius * 0.018;
        y -= radius * 0.006;
      }
      if (front > 0.16 && y / radius < line + 0.16) y += radius * 0.008;
      if (side > 0.5 && y / radius < line + 0.26) {
        z += Math.sign(z || 1) * radius * 0.016;
        y -= radius * 0.012;
      }
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function makeEye(side) {
  const eye = new THREE.Group();
  const white = new THREE.Mesh(
    new THREE.SphereGeometry(0.015, 12, 10),
    new THREE.MeshPhongMaterial({ color: 0xf4efe8, shininess: 48, specular: 0x666666 }),
  );
  white.scale.set(0.36, 0.26, 0.7);
  const iris = new THREE.Mesh(
    new THREE.SphereGeometry(0.0052, 10, 8),
    new THREE.MeshPhongMaterial({ color: 0x3a281c, shininess: 22, specular: 0x333333 }),
  );
  iris.position.set(0.0052, -0.0003, 0);
  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(0.0024, 8, 6),
    new THREE.MeshPhongMaterial({ color: 0x120e0c, shininess: 8 }),
  );
  pupil.position.set(0.0074, -0.0003, 0);
  const lid = new THREE.Mesh(
    new THREE.SphereGeometry(0.014, 10, 8),
    clothMat(0xc68642, 'skin'),
  );
  lid.scale.set(0.36, 0.16, 0.9);
  lid.position.set(0.0002, 0.0046, 0);
  eye.add(white, iris, pupil, lid);
  eye.position.set(0.054, 0.007, side * 0.021);
  return eye;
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
    [0.07, 0.0],
    [0.078, 0.06],
    [0.076, 0.16],
    [0.094, 0.29],
    [0.112, 0.41],
    [0.108, 0.49],
    [0.05, 0.56],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 16);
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
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.128, 12, 10), shorts);
  pelvis.scale.set(1.1, 0.64, 0.98);
  pelvis.position.y = -0.02;
  hips.add(pelvis);
  const shortBody = new THREE.Mesh(new THREE.CylinderGeometry(0.136, 0.15, 0.24, 12), shorts);
  shortBody.position.y = -0.1;
  shortBody.scale.set(1.08, 1, 0.98);
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.128, 0.028, 12), trim);
  waist.position.y = 0.02;
  hips.add(shortBody);
  const shortL = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.06, 0.16, 10), shorts);
  const shortR = shortL.clone();
  shortL.position.set(0, -0.17, 0.07);
  shortR.position.set(0, -0.17, -0.07);
  hips.add(shortL, shortR, waist);

  const torso = new THREE.Mesh(torsoGeometry(), shirt);
  torso.position.y = 0.08;
  torso.scale.set(1.0, 1.12, 0.9);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.112, 14, 12), shirtPlain);
  chest.scale.set(1.02, 0.3, 0.88);
  chest.position.set(0.01, 0.45, 0);

  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 10), shirtPlain);
  shoulders.scale.set(1.06, 0.4, 0.9);
  shoulders.position.y = 0.542;

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.011, 8, 16), trim);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.568;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.048, 0.078, 10), skin);
  neck.position.y = 0.608;

  const head = new THREE.Group();
  head.position.set(0.004, 0.728, 0);
  head.scale.setScalar(0.58);
  const skull = new THREE.Mesh(
    skullGeometry(),
    clothMat(skinHex, 'skin', faceTexture(skinHex, hairHex)),
  );
  skull.scale.set(0.9, 1.22, 0.88);
  skull.rotation.y = 0;
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), skin);
  jaw.scale.set(0.82, 0.58, 0.7);
  jaw.position.set(0.02, -0.054, 0);
  const brow = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), skin);
  brow.scale.set(0.42, 0.2, 1.36);
  brow.position.set(0.054, 0.02, 0);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 10), skin);
  nose.scale.set(0.62, 1.45, 0.38);
  nose.position.set(0.066, -0.008, 0);
  const lip = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), skin);
  lip.scale.set(0.42, 0.22, 1.2);
  lip.position.set(0.058, -0.04, 0);
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), skin);
  const earR = earL.clone();
  earL.scale.set(0.28, 0.96, 0.4);
  earR.scale.set(0.28, 0.96, 0.4);
  earL.position.set(-0.006, -0.004, 0.064);
  earR.position.set(-0.006, -0.004, -0.064);
  const hair = new THREE.Mesh(hairGeometry(), hairMat);
  hair.position.set(-0.001, 0.006, 0);
  hair.scale.set(0.93, 1.12, 0.91);
  const eyeL = makeEye(1);
  const eyeR = makeEye(-1);
  const lidMat = skull.material;
  eyeL.children[3].material = lidMat;
  eyeR.children[3].material = lidMat;
  head.add(skull, jaw, brow, nose, lip, earL, earR, hair, eyeL, eyeR);

  const leftArm = limb(shirtPlain, 0.046, 0.32, 14, 0.038);
  const rightArm = limb(shirtPlain, 0.046, 0.32, 14, 0.038);
  leftArm.position.set(0, 0.518, 0.152);
  rightArm.position.set(0, 0.518, -0.152);
  const deltL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), shirtPlain);
  const deltR = deltL.clone();
  deltL.position.y = 0.008;
  deltR.position.y = 0.008;
  leftArm.add(deltL);
  rightArm.add(deltR);
  const cuffL = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.028, 10), trim);
  const cuffR = cuffL.clone();
  cuffL.position.y = -0.312;
  cuffR.position.y = -0.312;
  leftArm.add(cuffL);
  rightArm.add(cuffR);
  const leftFore = limb(opts.keeper ? glove : skin, 0.03, 0.28, 12, 0.024);
  const rightFore = limb(opts.keeper ? glove : skin, 0.03, 0.28, 12, 0.024);
  leftFore.position.y = -0.34;
  rightFore.position.y = -0.34;
  leftArm.add(leftFore);
  rightArm.add(rightFore);
  const handMat = opts.keeper ? glove : skin;
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), handMat);
  const rightHand = leftHand.clone();
  leftHand.scale.set(0.85, 1.15, 0.62);
  rightHand.scale.set(0.85, 1.15, 0.62);
  leftHand.position.set(0.004, -0.262, 0);
  rightHand.position.set(0.004, -0.262, 0);
  leftFore.add(leftHand);
  rightFore.add(rightHand);

  const leftLeg = limb(shorts, 0.074, 0.36, 14, 0.058);
  const rightLeg = limb(shorts, 0.074, 0.36, 14, 0.058);
  leftLeg.position.set(0, 0, 0.07);
  rightLeg.position.set(0, 0, -0.07);
  const leftShin = limb(socks, 0.048, 0.5, 14, 0.04);
  const rightShin = limb(socks, 0.048, 0.5, 14, 0.04);
  leftShin.position.y = -0.46;
  rightShin.position.y = -0.46;
  leftLeg.add(leftShin);
  rightLeg.add(rightShin);

  const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.074), boot);
  const rightBoot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.074), boot);
  leftBoot.position.set(0.055, -0.52, 0);
  rightBoot.position.set(0.055, -0.52, 0);
  const heelL = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.036, 0.068), boot);
  const heelR = heelL.clone();
  heelL.position.set(-0.038, -0.528, 0);
  heelR.position.set(-0.038, -0.528, 0);
  const toeL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), boot);
  const toeR = toeL.clone();
  toeL.scale.set(1.2, 0.52, 0.9);
  toeR.scale.set(1.2, 0.52, 0.9);
  toeL.position.set(0.108, -0.52, 0);
  toeR.position.set(0.108, -0.52, 0);
  leftShin.add(leftBoot, toeL, heelL);
  rightShin.add(rightBoot, toeR, heelR);

  const sockBandL = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.03, 10), trim);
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
  indicator.position.y = 2.3;
  indicator.visible = false;

  const cursor = new THREE.Mesh(
    new THREE.ConeGeometry(0.13, 0.22, 3),
    new THREE.MeshBasicMaterial({ color: 0x2f6fe0 }),
  );
  cursor.rotation.x = Math.PI;
  cursor.position.y = 2.04;
  cursor.visible = false;
  const cursorNum = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: cursorNumberTexture(String(opts.number ?? ((index % 7) + 1))),
      transparent: true,
      depthTest: false,
    }),
  );
  cursorNum.scale.set(0.3, 0.3, 1);
  cursorNum.position.y = 2.16;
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
    lip,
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
    u.leftLeg.rotation.z = leftDrive * (stride + 0.04);
    u.rightLeg.rotation.z = rightDrive * (stride + 0.04);
    u.leftShin.rotation.z = 0.22 + leftRecover * (0.98 + sprint * 0.36);
    u.rightShin.rotation.z = 0.22 + rightRecover * (0.98 + sprint * 0.36);
    u.leftArm.rotation.x = 0.18;
    u.rightArm.rotation.x = -0.18;
    u.leftArm.rotation.z = -rightDrive * (0.48 + sprint * 0.18);
    u.rightArm.rotation.z = -leftDrive * (0.48 + sprint * 0.18);
    u.leftFore.rotation.z = -1.22 - leftRecover * 0.16;
    u.rightFore.rotation.z = 1.22 + rightRecover * 0.16;
    u.hips.position.y = 1.035 + Math.abs(phase) * 0.04;
    u.hips.rotation.y = turn * 0.36 + phase * 0.12;
    u.hips.rotation.z = phase * 0.06;
    u.torso.rotation.x = 0.2 + sprint * 0.14;
    u.torso.rotation.y = -phase * 0.1;
    u.torso.rotation.z = -turn * 0.28;
    u.head.rotation.x = pose.hasBall ? 0.1 : 0.04;
    mesh.rotation.z = -turn * 0.1;
    if (pose.hasBall) {
      u.torso.rotation.x = 0.16 + sprint * 0.08;
      u.leftArm.rotation.x = 0.12;
      u.rightArm.rotation.x = -0.12;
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
        u.rightArm.rotation.z = 0.06;
        u.rightFore.rotation.z = 0.16;
        u.rightFore.rotation.x = -0.04;
        u.leftArm.rotation.x = 0.04;
        u.leftArm.rotation.z = -0.08;
        u.leftFore.rotation.z = -0.18;
        u.head.rotation.y = -0.08;
        u.torso.rotation.y = 0.04;
        if (u.lip) {
          u.lip.scale.set(0.5, 0.28, 1.35);
          u.lip.position.y = -0.038;
        }
      } else {
        u.leftArm.rotation.set(1.653, -0.568, -0.525);
        u.leftFore.rotation.set(-0.336, -0.165, 0.909);
        u.rightArm.rotation.x = 0.05;
        u.rightArm.rotation.y = 0;
        u.rightArm.rotation.z = 0.12;
        u.rightFore.rotation.x = 0;
        u.rightFore.rotation.y = 0;
        u.rightFore.rotation.z = 0.18;
        u.head.rotation.y = 0.9;
        u.torso.rotation.y = 0.12;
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
