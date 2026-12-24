import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const SKINS = [0xf1c7a1, 0xc68642, 0x8d5524, 0xe0ac69, 0xffdbac, 0xa86b3c, 0x6b4226, 0xd4a574];
const HAIRS = [0x1a1410, 0x2c1c14, 0x111111, 0x3b2718, 0x241c18, 0x1f2933, 0x4a2e1c, 0x6a4a28];

let athleteGltf = null;
let athleteHeight = 4.84;
let loading = null;

function canvasTexture(draw, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function cssColor(value) {
  if (typeof value === 'number') return `#${value.toString(16).padStart(6, '0')}`;
  return value || '#888888';
}

function luminance(hex) {
  const n = String(cssColor(hex)).replace('#', '');
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  return (r * 0.3 + g * 0.59 + b * 0.11) / 255;
}

function ensureCylindricalUVs(geometry) {
  if (geometry.attributes.uv) return;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const pos = geometry.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  const height = Math.max(0.001, box.max.y - box.min.y);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    uvs[i * 2] = Math.atan2(x, z) / (Math.PI * 2) + 0.5;
    uvs[i * 2 + 1] = (y - box.min.y) / height;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function setPlanarUVs(geometry, mapUv) {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const pos = geometry.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const mapped = mapUv(pos.getX(i), pos.getY(i), pos.getZ(i), box);
    uvs[i * 2] = mapped[0];
    uvs[i * 2 + 1] = mapped[1];
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function unwrapShirt(geometry) {
  setPlanarUVs(geometry, (x, y, z, box) => {
    const v = (y - box.min.y) / Math.max(0.001, box.max.y - box.min.y);
    if (Math.abs(x) > 0.4 && y > 3.18) {
      const u = x < 0 ? 0.04 + ((-x - 0.4) / 0.52) * 0.16 : 0.8 + ((x - 0.4) / 0.52) * 0.16;
      return [u, 0.08 + v * 0.22];
    }
    const span = Math.max(0.001, 0.4);
    const across = THREE.MathUtils.clamp((x + span) / (span * 2), 0, 1);
    if (z >= 0) return [0.08 + across * 0.4, 0.08 + v * 0.84];
    return [0.52 + (1 - across) * 0.4, 0.08 + v * 0.84];
  });
}

function unwrapShorts(geometry) {
  setPlanarUVs(geometry, (x, y, z, box) => {
    const v = (y - box.min.y) / Math.max(0.001, box.max.y - box.min.y);
    const across = THREE.MathUtils.clamp((x - box.min.x) / Math.max(0.001, box.max.x - box.min.x), 0, 1);
    if (z >= 0) return [0.52 + (1 - across) * 0.42, 0.08 + v * 0.84];
    return [0.06 + across * 0.42, 0.08 + v * 0.84];
  });
}

function unwrapSkin(geometry) {
  setPlanarUVs(geometry, (x, y, z) => {
    if (y > 4.02 && Math.abs(x) < 0.38) {
      const u = 0.5 + THREE.MathUtils.clamp(x / 0.34, -1, 1) * 0.42;
      const v = THREE.MathUtils.clamp((y - 4.02) / 0.68, 0, 1);
      if (z > -0.04) return [u, 0.12 + v * 0.8];
      return [0.08, 0.08];
    }
    if (y < 1.62 && y > 0.22 && Math.abs(x) < 0.28) {
      const u = 0.12 + THREE.MathUtils.clamp((x + 0.22) / 0.44, 0, 1) * 0.28;
      const v = THREE.MathUtils.clamp((y - 0.22) / 1.4, 0, 1);
      return [u, 0.04 + v * 0.12];
    }
    return [0.06, 0.06];
  });
}

function unwrapHair(geometry) {
  setPlanarUVs(geometry, (x, y, z, box) => {
    const u = THREE.MathUtils.clamp((x - box.min.x) / Math.max(0.001, box.max.x - box.min.x), 0, 1);
    const v = THREE.MathUtils.clamp((y - box.min.y) / Math.max(0.001, box.max.y - box.min.y), 0, 1);
    return [0.08 + u * 0.84, 0.08 + v * 0.84];
  });
}

function shrinkEyeSpheres(geometry) {
  const pos = geometry.attributes.position;
  if (!pos) return;
  const centers = [
    { x: -0.1077, y: 4.4673, z: 0.1821 },
    { x: 0.1077, y: 4.4673, z: 0.1821 },
  ];
  const scale = 0.58;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 4) continue;
    const x = pos.getX(i);
    const center = x < 0 ? centers[0] : centers[1];
    pos.setXYZ(
      i,
      center.x + (x - center.x) * scale,
      center.y + (y - center.y) * scale * 0.92,
      center.z + (pos.getZ(i) - center.z) * 0.86,
    );
  }
  pos.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  setPlanarUVs(geometry, (x, y, z) => {
    const cx = x < 0 ? -0.1077 : 0.1077;
    return [0.5 + (x - cx) * 3.4, 0.5 + (y - 4.4673) * 3.4];
  });
}

function sculptAthleteMesh(geometry, kind) {
  const pos = geometry.attributes.position;
  if (!pos) return;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    if (kind === 'Hair') {
      // Hair is seated on the scalp after the head is rounded.
    } else if (kind === 'Skin') {
      if (y > 3.78 && y < 4.18 && Math.hypot(x, z - 0.02) < 0.3) {
        const r = Math.hypot(x, z - 0.02);
        if (r > 0.025) {
          const target = 0.176;
          const s = Math.max(1, target / r);
          x *= s;
          z = 0.02 + (z - 0.02) * s;
        }
        if (y < 4.02) y -= 0.07;
      } else if (y > 3.5 && y < 4.05 && Math.abs(x) > 0.4 && Math.abs(x) < 1.15) {
        const side = x < 0 ? -1 : 1;
        const cy = 3.8;
        const cz = -0.04;
        const dy = y - cy;
        const dz = z - cz;
        const r = Math.hypot(dy, dz);
        if (r > 0.012 && r < 0.18) {
          const s = Math.max(1, 0.162 / r);
          y = cy + dy * s;
          z = cz + dz * s;
        }
        if (Math.abs(x) < 1.08) x -= side * 0.14;
      } else if (y < 2.55 && y > 0.18 && Math.abs(x) < 0.55) {
        const side = x < 0 ? -1 : 1;
        const cx = side * 0.30;
        const thigh = y > 1.45 ? 1.16 : 1.12;
        x = cx + (x - cx) * thigh;
        z *= y > 1.45 ? 1.14 : 1.12;
      } else if (y < 0.42) {
        x *= 1.12;
        z *= 1.22;
        y *= 0.96;
      } else if (y > 2.7 && y < 3.9 && Math.abs(x) > 0.55) {
        z *= 1.08;
        y += 0.01;
      }
    } else if (kind === 'Shirt') {
      if (y > 3.66 && Math.hypot(x, z) < 0.48) {
        x *= 0.74;
        z *= 0.76;
        y += 0.035;
      } else if (Math.abs(x) > 0.4 && y > 3.28) {
        const side = x < 0 ? -1 : 1;
        const cy = 3.81;
        const cz = -0.04;
        y = cy + (y - cy) * 1.08;
        z = cz + (z - cz) * 1.1;
        x = side * (Math.abs(x) + (Math.abs(x) > 0.8 ? 0.09 : 0.02));
      } else if (y > 3.35) {
        x *= 1.08;
        z *= 1.05;
      } else if (y < 2.85) {
        x *= 0.94;
        z *= 0.96;
      } else {
        x *= 1.04;
        z *= 1.03;
      }
    } else if (kind === 'Pants') {
      x *= 1.10;
      z *= 1.08;
      if (y < 1.95) y -= 0.04;
    } else if (kind === 'Socks') {
      x *= 1.16;
      z *= 1.28;
      y = 0.08 + (y - 0.08) * 1.18;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.computeVertexNormals();
}

function roundCranium(geometry) {
  const pos = geometry.attributes.position;
  if (!pos) return;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y < 4.22 || Math.abs(x) > 0.46) continue;
    const r = Math.hypot(x, z - 0.02);
    const dome = Math.max(0, 1 - r / 0.36);
    pos.setY(i, y + dome * dome * 0.12);
  }
  pos.needsUpdate = true;
}

function seatHairOnScalp(hairGeo, skinGeo) {
  const hair = hairGeo.attributes.position;
  const skin = skinGeo.attributes.position;
  if (!hair || !skin) return;
  const head = [];
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let i = 0; i < skin.count; i++) {
    const x = skin.getX(i);
    const y = skin.getY(i);
    const z = skin.getZ(i);
    if (y < 4.08 || Math.abs(x) > 0.5) continue;
    head.push(x, y, z);
    cx += x;
    cy += y;
    cz += z;
  }
  const n = head.length / 3;
  if (!n) return;
  cx /= n;
  cy /= n;
  cz /= n;
  const offset = 0.028;
  for (let i = 0; i < hair.count; i++) {
    const x = hair.getX(i);
    const y = hair.getY(i);
    const z = hair.getZ(i);
    let best = 0;
    let bestD = Infinity;
    for (let h = 0; h < head.length; h += 3) {
      const d = (x - head[h]) ** 2 + (y - head[h + 1]) ** 2 + (z - head[h + 2]) ** 2;
      if (d < bestD) {
        bestD = d;
        best = h;
      }
    }
    let ox = head[best] - cx;
    let oy = head[best + 1] - cy;
    let oz = head[best + 2] - cz;
    const len = Math.hypot(ox, oy, oz) || 1;
    ox /= len;
    oy /= len;
    oz /= len;
    hair.setXYZ(i, head[best] + ox * offset, head[best + 1] + oy * offset, head[best + 2] + oz * offset);
  }
  hair.needsUpdate = true;
  hairGeo.computeBoundingBox();
  hairGeo.computeBoundingSphere();
  hairGeo.computeVertexNormals();
  skinGeo.computeVertexNormals();
}

function prepareAthlete(gltf) {
  let skinGeo = null;
  let hairGeo = null;
  gltf.scene.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const name = mat?.name || '';
    if (name === 'Eyes') shrinkEyeSpheres(obj.geometry);
    else if (name === 'Shirt') unwrapShirt(obj.geometry);
    else if (name === 'Pants') unwrapShorts(obj.geometry);
    else if (name === 'Skin') unwrapSkin(obj.geometry);
    else if (name === 'Hair') unwrapHair(obj.geometry);
    else ensureCylindricalUVs(obj.geometry);
    if (name === 'Eyes') return;
    sculptAthleteMesh(obj.geometry, name);
    if (name === 'Skin') {
      roundCranium(obj.geometry);
      skinGeo = obj.geometry;
    }
    if (name === 'Hair') hairGeo = obj.geometry;
  });
  if (skinGeo && hairGeo) seatHairOnScalp(hairGeo, skinGeo);
  const box = new THREE.Box3().setFromObject(gltf.scene);
  athleteHeight = Math.max(0.1, box.max.y - box.min.y);
}

export function preloadAthletes() {
  if (athleteGltf) return Promise.resolve(athleteGltf);
  if (!loading) {
    loading = new GLTFLoader().loadAsync('./models/athlete.glb').then((gltf) => {
      prepareAthlete(gltf);
      athleteGltf = gltf;
      return gltf;
    });
  }
  return loading;
}

function fabricGrain(g, w, h, alpha = 0.08) {
  for (let y = 0; y < h; y += 2) {
    g.fillStyle = `rgba(255,255,255,${alpha * (y % 4 === 0 ? 1 : 0.35)})`;
    g.fillRect(0, y, w, 1);
  }
  for (let x = 0; x < w; x += 3) {
    g.fillStyle = `rgba(0,0,0,${alpha * 0.55})`;
    g.fillRect(x, 0, 1, h);
  }
}

function shirtTexture(kit, number) {
  const shirt = cssColor(kit.shirt);
  const trim = cssColor(kit.trim || '#f8fafc');
  const pattern = cssColor(kit.patternColor || kit.trim || '#f8fafc');
  return canvasTexture((g, w, h) => {
    g.fillStyle = shirt;
    g.fillRect(0, 0, w, h);
    const panels = [
      [w * 0.08, h * 0.08, w * 0.4, h * 0.84],
      [w * 0.52, h * 0.08, w * 0.4, h * 0.84],
    ];
    for (const [x, y, pw, ph] of panels) {
      g.fillStyle = shirt;
      g.fillRect(x, y, pw, ph);
      if (kit.pattern === 'stripes') {
        g.fillStyle = pattern;
        const stripe = pw / 8;
        for (let i = 0; i < 8; i += 2) g.fillRect(x + i * stripe, y, stripe, ph);
      } else if (kit.pattern === 'hoops') {
        g.fillStyle = pattern;
        const band = ph / 8;
        for (let i = 0; i < 8; i += 2) g.fillRect(x, y + i * band, pw, band);
      }
      fabricGrain(g, w, h, 0.05);
      const shade = g.createLinearGradient(x, 0, x + pw, 0);
      shade.addColorStop(0, 'rgba(0,0,0,0.22)');
      shade.addColorStop(0.5, 'rgba(255,255,255,0.1)');
      shade.addColorStop(1, 'rgba(0,0,0,0.22)');
      g.fillStyle = shade;
      g.fillRect(x, y, pw, ph);
      g.fillStyle = trim;
      g.fillRect(x, y, pw, ph * 0.07);
      g.fillRect(x, y + ph * 0.90, pw, ph * 0.10);
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(x, y + ph * 0.07, pw, 4);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.fillRect(x + pw * 0.18, y + ph * 0.16, pw * 0.10, ph * 0.62);
    }
    g.fillStyle = trim;
    g.beginPath();
    g.moveTo(w * 0.22, h * 0.08);
    g.lineTo(w * 0.28, h * 0.2);
    g.lineTo(w * 0.34, h * 0.08);
    g.closePath();
    g.fill();
    g.fillStyle = shirt;
    g.beginPath();
    g.moveTo(w * 0.245, h * 0.08);
    g.lineTo(w * 0.28, h * 0.155);
    g.lineTo(w * 0.315, h * 0.08);
    g.closePath();
    g.fill();
    g.fillStyle = trim;
    g.fillRect(w * 0.04, h * 0.22, w * 0.16, h * 0.07);
    g.fillRect(w * 0.8, h * 0.22, w * 0.16, h * 0.07);
    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.fillRect(w * 0.04, h * 0.29, w * 0.16, 3);
    g.fillRect(w * 0.8, h * 0.29, w * 0.16, 3);
    g.fillStyle = trim;
    g.beginPath();
    g.arc(w * 0.18, h * 0.28, 11, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shirt;
    g.beginPath();
    g.arc(w * 0.18, h * 0.28, 6, 0, Math.PI * 2);
    g.fill();
    const ink = luminance(shirt) > 0.62 ? '#1f2937' : '#f8fafc';
    g.fillStyle = ink;
    g.font = 'bold 132px Arial Black, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(number), w * 0.72, h * 0.5);
  }, 512, 512);
}

function shortsTexture(kit) {
  const shorts = cssColor(kit.shorts);
  const trim = cssColor(kit.trim || '#f8fafc');
  return canvasTexture((g, w, h) => {
    g.fillStyle = shorts;
    g.fillRect(0, 0, w, h);
    fabricGrain(g, w, h, 0.07);
    g.fillStyle = trim;
    g.fillRect(w * 0.06, h * 0.1, w * 0.05, h * 0.78);
    g.fillRect(w * 0.89, h * 0.1, w * 0.05, h * 0.78);
    g.fillRect(0, h * 0.86, w, h * 0.08);
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(0, 0, w, h * 0.1);
    g.fillStyle = 'rgba(255,255,255,0.1)';
    g.fillRect(w * 0.2, h * 0.18, w * 0.12, h * 0.62);
  }, 256, 256);
}

function socksTexture(kit) {
  const socks = cssColor(kit.socks);
  const trim = cssColor(kit.trim || '#f8fafc');
  return canvasTexture((g, w, h) => {
    g.fillStyle = socks;
    g.fillRect(0, 0, w, h);
    fabricGrain(g, w, h, 0.08);
    g.fillStyle = trim;
    g.fillRect(0, h * 0.58, w, h * 0.10);
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(0, h * 0.68, w, h * 0.04);
    g.fillStyle = '#141414';
    g.fillRect(0, 0, w, h * 0.34);
    g.fillStyle = '#2a2a2a';
    g.fillRect(0, h * 0.22, w, h * 0.08);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(0, h * 0.16, w, 3);
  }, 128, 128);
}

function hexToRgb(hex) {
  const n = String(cssColor(hex)).replace('#', '');
  return {
    r: parseInt(n.slice(0, 2), 16),
    g: parseInt(n.slice(2, 4), 16),
    b: parseInt(n.slice(4, 6), 16),
  };
}

function skinTexture(skin, kit) {
  const tone = hexToRgb(skin);
  const socks = cssColor(kit.socks);
  const trim = cssColor(kit.trim || '#f8fafc');
  return canvasTexture((g, w, h) => {
    g.fillStyle = `rgb(${tone.r},${tone.g},${tone.b})`;
    g.fillRect(0, 0, w, h);
    g.fillStyle = socks;
    g.fillRect(w * 0.1, h * 0.84, w * 0.32, h * 0.14);
    g.fillStyle = trim;
    g.fillRect(w * 0.1, h * 0.845, w * 0.32, h * 0.02);
    const shade = (amount, alpha = 0.55) => `rgba(${Math.max(0, tone.r - amount)},${Math.max(0, tone.g - amount)},${Math.max(0, tone.b - amount)},${alpha})`;
    const lift = (amount, alpha = 0.4) => `rgba(${Math.min(255, tone.r + amount)},${Math.min(255, tone.g + amount * 0.82)},${Math.min(255, tone.b + amount * 0.62)},${alpha})`;

    g.fillStyle = shade(34, 0.42);
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.5, w * 0.205, h * 0.318, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = `rgb(${tone.r},${tone.g},${tone.b})`;
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.468, w * 0.172, h * 0.272, 0, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = shade(22, 0.38);
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.62, w * 0.13, h * 0.09, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(30, 0.34);
    g.beginPath();
    g.ellipse(w * 0.392, h * 0.5, w * 0.055, h * 0.07, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.608, h * 0.5, w * 0.055, h * 0.07, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = lift(18, 0.28);
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.3, w * 0.09, h * 0.045, 0, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = shade(46, 0.5);
    g.beginPath();
    g.ellipse(w * 0.392, h * 0.338, 16, 8, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.608, h * 0.338, 16, 8, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f4efe6';
    g.beginPath();
    g.ellipse(w * 0.392, h * 0.342, 18, 8.2, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.608, h * 0.342, 18, 8.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#4a3424';
    g.beginPath();
    g.arc(w * 0.392, h * 0.344, 6.4, 0, Math.PI * 2);
    g.arc(w * 0.608, h * 0.344, 6.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#16110c';
    g.beginPath();
    g.arc(w * 0.392, h * 0.344, 3.1, 0, Math.PI * 2);
    g.arc(w * 0.608, h * 0.344, 3.1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.beginPath();
    g.arc(w * 0.384, h * 0.336, 1.6, 0, Math.PI * 2);
    g.arc(w * 0.600, h * 0.336, 1.6, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#1a120c';
    g.lineWidth = 2.8;
    g.beginPath();
    g.moveTo(w * 0.338, h * 0.326);
    g.quadraticCurveTo(w * 0.392, h * 0.312, w * 0.446, h * 0.328);
    g.moveTo(w * 0.554, h * 0.328);
    g.quadraticCurveTo(w * 0.608, h * 0.312, w * 0.662, h * 0.326);
    g.stroke();
    g.strokeStyle = '#24180f';
    g.lineWidth = 4.2;
    g.beginPath();
    g.moveTo(w * 0.318, h * 0.288);
    g.quadraticCurveTo(w * 0.392, h * 0.258, w * 0.466, h * 0.290);
    g.moveTo(w * 0.534, h * 0.290);
    g.quadraticCurveTo(w * 0.608, h * 0.258, w * 0.682, h * 0.288);
    g.stroke();

    g.fillStyle = lift(22, 0.34);
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.355);
    g.lineTo(w * 0.486, h * 0.5);
    g.lineTo(w * 0.514, h * 0.5);
    g.closePath();
    g.fill();
    g.fillStyle = shade(42, 0.55);
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.36);
    g.lineTo(w * 0.468, h * 0.508);
    g.lineTo(w * 0.486, h * 0.512);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.36);
    g.lineTo(w * 0.532, h * 0.508);
    g.lineTo(w * 0.514, h * 0.512);
    g.closePath();
    g.fill();
    g.fillStyle = shade(58, 0.7);
    g.beginPath();
    g.ellipse(w * 0.476, h * 0.548, 4.4, 2.8, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.524, h * 0.548, 4.4, 2.8, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(28, 0.4);
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.538, 11, 5.2, 0, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = shade(50, 0.55);
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.578, 15, 4.6, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = `rgb(${Math.min(255, tone.r + 10)},${Math.max(0, tone.g - 16)},${Math.max(0, tone.b - 18)})`;
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.576, 12, 2.4, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = shade(62, 0.7);
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(w * 0.456, h * 0.578);
    g.quadraticCurveTo(w * 0.5, h * 0.586, w * 0.544, h * 0.578);
    g.stroke();

    g.fillStyle = shade(26, 0.4);
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.705, w * 0.12, h * 0.048, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(18, 0.28);
    g.fillRect(w * 0.38, h * 0.74, w * 0.24, h * 0.05);

    g.fillStyle = shade(28, 0.5);
    g.beginPath();
    g.ellipse(w * 0.318, h * 0.47, 10, 17, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.682, h * 0.47, 10, 17, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(42, 0.55);
    g.beginPath();
    g.ellipse(w * 0.314, h * 0.47, 4.4, 8.4, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.686, h * 0.47, 4.4, 8.4, 0, 0, Math.PI * 2);
    g.fill();
  }, 512, 512);
}

function hairTexture(color) {
  const tone = hexToRgb(color);
  return canvasTexture((g, w, h) => {
    g.fillStyle = `rgb(${Math.max(0, tone.r - 6)},${Math.max(0, tone.g - 6)},${Math.max(0, tone.b - 4)})`;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.fillRect(0, h * 0.72, w, h * 0.28);
    for (let i = 0; i < 640; i++) {
      const x = hash(i * 3.7) * w;
      const y0 = hash(i * 1.9) * h * 0.42;
      const lift = 8 + (i % 7) * 4;
      g.strokeStyle = `rgba(${Math.min(255, tone.r + lift)},${Math.min(255, tone.g + lift * 0.7)},${Math.min(255, tone.b + lift * 0.4)},0.38)`;
      g.lineWidth = 0.7 + (i % 3) * 0.22;
      g.beginPath();
      g.moveTo(x, y0);
      g.quadraticCurveTo(x + 5 - (i % 6), y0 + h * 0.26, x - 2 + (i % 5), Math.min(h * 0.78, y0 + h * 0.58));
      g.stroke();
    }
    const fade = g.createLinearGradient(0, h * 0.62, 0, h);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(0.55, 'rgba(0,0,0,0.28)');
    fade.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = fade;
    g.fillRect(0, h * 0.62, w, h * 0.38);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(0, 0, w * 0.08, h);
    g.fillRect(w * 0.92, 0, w * 0.08, h);
    g.fillStyle = 'rgba(255,255,255,0.07)';
    g.fillRect(w * 0.28, 0, w * 0.14, h * 0.36);
  }, 256, 256);
}

function eyeTexture() {
  return canvasTexture((g, w, h) => {
    g.fillStyle = '#f3efe6';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#3b2a1c';
    g.beginPath();
    g.arc(w * 0.5, h * 0.52, w * 0.22, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#120e0a';
    g.beginPath();
    g.arc(w * 0.5, h * 0.52, w * 0.1, 0, Math.PI * 2);
    g.fill();
  }, 64, 64);
}

function clothMaterial(map, color) {
  return new THREE.MeshStandardMaterial({
    color: map ? 0xffffff : color,
    map: map || null,
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
}

function applyKit(model, kit, index, number) {
  const skin = SKINS[index % SKINS.length];
  const hair = HAIRS[(index * 3) % HAIRS.length];
  const shirtMap = shirtTexture(kit, number);
  const shortMap = shortsTexture(kit);
  const sockMap = socksTexture(kit);
  const skinMap = skinTexture(skin, kit);
  const hairMap = hairTexture(hair);
  const eyesMap = eyeTexture();
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    const source = Array.isArray(obj.material) ? obj.material : [obj.material];
    const next = source.map((mat) => {
      const name = mat?.name || '';
      if (name === 'Shirt') return clothMaterial(shirtMap, kit.shirt);
      if (name === 'Pants') return clothMaterial(shortMap, kit.shorts);
      if (name === 'Socks') return clothMaterial(sockMap, kit.socks);
      if (name === 'Skin') {
        return new THREE.MeshStandardMaterial({ color: 0xffffff, map: skinMap, roughness: 0.64, metalness: 0.0, side: THREE.DoubleSide });
      }
      if (name === 'Hair') {
        return new THREE.MeshStandardMaterial({ color: 0xffffff, map: hairMap, roughness: 0.86, metalness: 0.0, side: THREE.DoubleSide });
      }
      if (name === 'Eyes') {
        obj.visible = false;
        return new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: eyesMap,
          roughness: 0.78,
          metalness: 0.0,
        });
      }
      return mat.clone();
    });
    obj.material = Array.isArray(obj.material) ? next : next[0];
    obj.castShadow = false;
    obj.frustumCulled = false;
  });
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

function findBone(model, name) {
  let found = null;
  model.traverse((obj) => {
    if (!found && obj.name === name) found = obj;
  });
  return found;
}

function clipName(pose) {
  if (pose.slide && pose.tackleT > 0) return 'Man_Roll';
  if (pose.diveT > 0) return 'Man_Jump';
  if (pose.celebrate) return 'Man_Standing';
  if (pose.concede) return 'Man_Standing';
  if ((pose.kickT || 0) > 0) return pose.shot ? 'Man_Punch' : 'Man_Punch';
  const speed = pose.speed || 0;
  if (speed > 0.35) return 'Man_Walk';
  return 'Man_Idle';
}

export function createPlayerMesh(kit, index, opts = {}) {
  if (!athleteGltf) throw new Error('Athlete model is not loaded');
  const root = new THREE.Group();
  const model = cloneSkinned(athleteGltf.scene);
  const number = opts.number ?? ((index % 7) + 1);
  applyKit(model, kit, index, number);

  const build = index % 3;
  const height = build === 0 ? 1.82 : build === 2 ? 1.94 : 1.88;
  const girth = build === 0 ? 0.94 : build === 2 ? 1.08 : 1.0;
  const scale = height / athleteHeight;
  model.scale.set(scale * girth, scale, scale * girth);
  model.rotation.y = Math.PI / 2;
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  model.position.y -= box.min.y;
  model.position.x -= (box.min.x + box.max.x) * 0.5;
  model.position.z -= (box.min.z + box.max.z) * 0.5;

  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of athleteGltf.animations) {
    const action = mixer.clipAction(clip);
    action.enabled = true;
    actions[clip.name] = action;
  }
  if (actions.Man_Idle) {
    actions.Man_Idle.play();
  }

  const shadowMap = canvasTexture((g, w, h) => {
    g.clearRect(0, 0, w, h);
    const grad = g.createRadialGradient(w * 0.42, h * 0.5, 3, w * 0.5, h * 0.5, w * 0.5);
    grad.addColorStop(0, 'rgba(18, 32, 14, 0.62)');
    grad.addColorStop(1, 'rgba(18, 32, 14, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, 64, 64);
  shadowMap.wrapS = THREE.ClampToEdgeWrapping;
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.85, 0.72),
    new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity: 0.78, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;

  const indicator = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: nameTexture('PLAYER'), transparent: true, depthTest: false }),
  );
  indicator.scale.set(1.42, 0.38, 1);
  indicator.position.y = 2.28;
  indicator.visible = false;

  const cursor = new THREE.Mesh(
    new THREE.ConeGeometry(0.13, 0.22, 3),
    new THREE.MeshBasicMaterial({ color: 0x2f6fe0 }),
  );
  cursor.rotation.x = Math.PI;
  cursor.position.y = 2.08;
  cursor.visible = false;

  const cursorNum = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: cursorNumberTexture(String(number)),
      transparent: true,
      depthTest: false,
    }),
  );
  cursorNum.scale.set(0.3, 0.3, 1);
  cursorNum.position.y = 2.2;
  cursorNum.visible = false;

  root.add(shadow, cursor, cursorNum, model, indicator);
  root.userData = {
    shadow,
    model,
    mixer,
    actions,
    current: 'Man_Idle',
    head: findBone(model, 'Head') || model,
    bones: {
      upperArmL: findBone(model, 'UpperArmL'),
      lowerArmL: findBone(model, 'LowerArmL'),
      upperArmR: findBone(model, 'UpperArmR'),
      lowerArmR: findBone(model, 'LowerArmR'),
      shoulderL: findBone(model, 'ShoulderL'),
      shoulderR: findBone(model, 'ShoulderR'),
      upperLegR: findBone(model, 'UpperLegR'),
      lowerLegR: findBone(model, 'LowerLegR'),
      abdomen: findBone(model, 'Abdomen'),
      torso: findBone(model, 'Torso'),
      head: findBone(model, 'Head'),
      palmL: findBone(model, 'PalmL'),
      palmR: findBone(model, 'PalmR'),
      fingersL: findBone(model, 'FingersL'),
      fingersR: findBone(model, 'FingersR'),
    },
    arrow: indicator,
    ring: cursor,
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
    celebrateT: 0,
  };
  return root;
}

function applyCelebratePose(u, pose) {
  if (pose.embrace === 'mate') {
    if (u.bones.upperArmR) {
      u.bones.upperArmR.rotation.z += 1.05;
      u.bones.upperArmR.rotation.x -= 1.15;
      u.bones.upperArmR.rotation.y += 0.42;
    }
    if (u.bones.lowerArmR) u.bones.lowerArmR.rotation.x -= 0.85;
    if (u.bones.upperArmL) {
      u.bones.upperArmL.rotation.z -= 0.28;
      u.bones.upperArmL.rotation.x += 0.12;
    }
    if (u.bones.head) {
      u.bones.head.rotation.y += 0.22;
      u.bones.head.rotation.x -= 0.04;
    }
    return;
  }
  if (pose.embrace === 'scorer') {
    if (u.bones.shoulderR) {
      u.bones.shoulderR.rotation.z += 0.34;
      u.bones.shoulderR.rotation.x -= 0.08;
    }
    if (u.bones.upperArmR) {
      u.bones.upperArmR.rotation.z += 2.15;
      u.bones.upperArmR.rotation.x -= 0.12;
    }
    if (u.bones.lowerArmR) u.bones.lowerArmR.rotation.x -= 0.18;
    if (u.bones.upperArmL) {
      u.bones.upperArmL.rotation.z -= 0.18;
      u.bones.upperArmL.rotation.x -= 0.22;
    }
    if (u.bones.lowerArmL) u.bones.lowerArmL.rotation.x -= 0.35;
    if (u.bones.head) {
      u.bones.head.rotation.y -= 0.55;
      u.bones.head.rotation.x -= 0.04;
    }
    return;
  }
  if (u.bones.shoulderL) {
    u.bones.shoulderL.rotation.z -= 0.42;
    u.bones.shoulderL.rotation.x -= 0.12;
  }
  if (u.bones.shoulderR) {
    u.bones.shoulderR.rotation.z += 0.42;
    u.bones.shoulderR.rotation.x -= 0.12;
  }
  if (u.bones.upperArmL) {
    u.bones.upperArmL.rotation.z -= 2.64;
    u.bones.upperArmL.rotation.x -= 0.22;
    u.bones.upperArmL.rotation.y -= 0.08;
  }
  if (u.bones.upperArmR) {
    u.bones.upperArmR.rotation.z += 2.64;
    u.bones.upperArmR.rotation.x -= 0.22;
    u.bones.upperArmR.rotation.y += 0.08;
  }
  if (u.bones.lowerArmL) {
    u.bones.lowerArmL.rotation.z += 0.08;
    u.bones.lowerArmL.rotation.x -= 0.12;
  }
  if (u.bones.lowerArmR) {
    u.bones.lowerArmR.rotation.z -= 0.08;
    u.bones.lowerArmR.rotation.x -= 0.12;
  }
  if (u.bones.palmL) u.bones.palmL.rotation.x -= 0.35;
  if (u.bones.palmR) u.bones.palmR.rotation.x -= 0.35;
  if (u.bones.fingersL) u.bones.fingersL.rotation.x -= 0.55;
  if (u.bones.fingersR) u.bones.fingersR.rotation.x -= 0.55;
  if (u.bones.head) u.bones.head.rotation.x -= 0.16;
}

function applyRunPose(u, pose) {
  const speed = pose.speed || 0;
  const run = speed > 3.2;
  // Model local +Z is the travel direction after the Y=PI/2 rig turn.
  // Positive rotateX on abdomen/torso pitches the chest toward +Z.
  // The walk clip holds the chest about 4 cm behind the hips, so the
  // sprint lean has to clear that and finish around 8–12° forward.
  const lean = run ? Math.min(0.24, 0.18 + speed * 0.006) : 0.08;
  if (u.bones.abdomen) u.bones.abdomen.rotateX(lean);
  if (u.bones.torso) u.bones.torso.rotateX(lean * 0.32);
  if (u.bones.head) u.bones.head.rotateX(-lean * 0.38);
  const bend = run ? 0.95 : 0.55;
  if (u.bones.lowerArmL) u.bones.lowerArmL.rotateX(-bend);
  if (u.bones.lowerArmR) u.bones.lowerArmR.rotateX(-bend);
  if (u.bones.fingersL) u.bones.fingersL.rotateX(-0.35);
  if (u.bones.fingersR) u.bones.fingersR.rotateX(-0.35);
}

// Three.js skips a bone write when the clip value matches the previous
// sample. Procedural offsets would then stack every frame and fold the
// runner over. Restore the mixer pose before the next update.
function restoreAnimatedPose(u) {
  if (!u.animPose) return;
  for (const key of Object.keys(u.bones)) {
    const bone = u.bones[key];
    const quat = u.animPose[key];
    if (bone && quat) bone.quaternion.copy(quat);
  }
}

function captureAnimatedPose(u) {
  if (!u.animPose) u.animPose = {};
  for (const key of Object.keys(u.bones)) {
    const bone = u.bones[key];
    if (!bone) continue;
    if (!u.animPose[key]) u.animPose[key] = bone.quaternion.clone();
    else u.animPose[key].copy(bone.quaternion);
  }
}

function fadeTo(u, name, duration = 0.16) {
  if (!u.actions[name] || u.current === name) return;
  const next = u.actions[name];
  const prev = u.actions[u.current];
  next.reset();
  next.setEffectiveWeight(1);
  next.play();
  if (prev) next.crossFadeFrom(prev, duration, false);
  u.current = name;
}

export function animatePlayer(mesh, pose, dt) {
  const u = mesh.userData;
  if (!u?.mixer) return;
  const name = clipName(pose);
  fadeTo(u, name, name === 'Man_Walk' ? 0.12 : 0.08);
  const action = u.actions[u.current];
  if (action) {
    if (u.current === 'Man_Walk') action.setEffectiveTimeScale(0.92 + Math.min(0.85, (pose.speed || 0) * 0.09));
    else action.setEffectiveTimeScale(1);
  }
  restoreAnimatedPose(u);
  u.mixer.update(dt);
  captureAnimatedPose(u);

  if (pose.kickT > 0 && u.bones.upperLegR) {
    const window = pose.shot ? 0.42 : 0.28;
    const t = 1 - Math.min(1, pose.kickT / window);
    const kick = Math.sin(t * Math.PI);
    u.bones.upperLegR.rotateX(-0.85 * kick);
    if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.45 * kick);
  }

  if (u.current === 'Man_Walk' && !pose.celebrate) {
    applyRunPose(u, pose);
  }

  if (pose.celebrate) {
    applyCelebratePose(u, pose);
  }

  if (pose.slide && pose.tackleT > 0) {
    mesh.rotation.z = -0.35;
    mesh.position.y = 0.02;
  } else if (!pose.celebrate) {
    mesh.rotation.z = 0;
    if (!pose.diveT) mesh.position.y = 0;
  }

  if (pose.celebrate) {
    u.celebrateT += dt;
    mesh.position.y = Math.abs(Math.sin(u.celebrateT * 6.4)) * 0.05;
  } else {
    u.celebrateT = 0;
  }
}

export function setKit(mesh, kit) {
  void mesh;
  void kit;
}
