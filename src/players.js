import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const SKINS = [0xf1c7a1, 0xc68642, 0x8d5524, 0xe0ac69, 0xffdbac, 0xa86b3c, 0x6b4226, 0xd4a574];
const HAIRS = [0x1c1917, 0x3f2a1d, 0x111827, 0x6b4423, 0x292524, 0x44403c, 0x7c4a2d, 0xc4a574];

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
    if (y > 4.08 && Math.abs(x) < 0.29) {
      const u = 0.5 + THREE.MathUtils.clamp(x / 0.27, -1, 1) * 0.4;
      const v = THREE.MathUtils.clamp((y - 4.08) / 0.56, 0, 1);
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
  const scale = 0.42;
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

function prepareAthlete(gltf) {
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
  });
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
      g.fillRect(x, y, pw, ph * 0.08);
      g.fillRect(x, y + ph * 0.92, pw, ph * 0.08);
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(x, y + ph * 0.08, pw, 3);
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
    g.fillRect(w * 0.04, h * 0.24, w * 0.16, h * 0.05);
    g.fillRect(w * 0.8, h * 0.24, w * 0.16, h * 0.05);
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
    g.font = 'bold 118px Arial Black, sans-serif';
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
    g.fillRect(0, h * 0.62, w, h * 0.12);
    g.fillStyle = '#1a1a1a';
    g.fillRect(0, 0, w, h * 0.28);
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.fillRect(0, h * 0.18, w, 4);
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
    const shade = (amount) => `rgba(${Math.max(0, tone.r - amount)},${Math.max(0, tone.g - amount)},${Math.max(0, tone.b - amount)},0.55)`;
    g.fillStyle = shade(28);
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.5, w * 0.2, h * 0.31, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = `rgb(${tone.r},${tone.g},${tone.b})`;
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.47, w * 0.168, h * 0.265, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(18);
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.58, w * 0.12, h * 0.08, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(40);
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.5, w * 0.028, h * 0.075, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(52);
    g.fillRect(w * 0.49, h * 0.39, w * 0.02, h * 0.13);
    g.fillStyle = shade(30);
    g.beginPath();
    g.ellipse(w * 0.478, h * 0.545, 4, 3, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.522, h * 0.545, 4, 3, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#efe6d8';
    g.beginPath();
    g.ellipse(w * 0.392, h * 0.338, 11, 5.2, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.608, h * 0.338, 11, 5.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#4a3424';
    g.beginPath();
    g.arc(w * 0.392, h * 0.34, 3.6, 0, Math.PI * 2);
    g.arc(w * 0.608, h * 0.34, 3.6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#16110c';
    g.beginPath();
    g.arc(w * 0.392, h * 0.34, 1.7, 0, Math.PI * 2);
    g.arc(w * 0.608, h * 0.34, 1.7, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#1c140e';
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(w * 0.332, h * 0.292);
    g.quadraticCurveTo(w * 0.392, h * 0.274, w * 0.452, h * 0.294);
    g.moveTo(w * 0.548, h * 0.294);
    g.quadraticCurveTo(w * 0.608, h * 0.274, w * 0.668, h * 0.292);
    g.stroke();
    g.fillStyle = shade(36);
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.36);
    g.lineTo(w * 0.472, h * 0.5);
    g.lineTo(w * 0.528, h * 0.5);
    g.closePath();
    g.fill();
    g.fillStyle = shade(48);
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.575, 14, 4.4, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = `rgb(${Math.min(255, tone.r + 8)},${Math.max(0, tone.g - 18)},${Math.max(0, tone.b - 20)})`;
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.578, 11, 2.6, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(22);
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.7, w * 0.11, h * 0.05, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(24);
    g.beginPath();
    g.ellipse(w * 0.325, h * 0.47, 9, 16, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.675, h * 0.47, 9, 16, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(36);
    g.beginPath();
    g.ellipse(w * 0.318, h * 0.47, 4, 8, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.682, h * 0.47, 4, 8, 0, 0, Math.PI * 2);
    g.fill();
  }, 512, 512);
}

function hairTexture(color) {
  const tone = hexToRgb(color);
  return canvasTexture((g, w, h) => {
    g.fillStyle = `rgb(${Math.max(0, tone.r - 8)},${Math.max(0, tone.g - 8)},${Math.max(0, tone.b - 6)})`;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) {
      const x = hash(i * 3.7) * w;
      const y0 = hash(i * 1.9) * h * 0.35;
      const lift = 10 + (i % 6) * 5;
      g.strokeStyle = `rgba(${Math.min(255, tone.r + lift)},${Math.min(255, tone.g + lift * 0.7)},${Math.min(255, tone.b + lift * 0.4)},0.42)`;
      g.lineWidth = 0.8 + (i % 3) * 0.25;
      g.beginPath();
      g.moveTo(x, y0);
      g.quadraticCurveTo(x + 4 - (i % 5), y0 + h * 0.28, x - 3 + (i % 4), Math.min(h, y0 + h * 0.62));
      g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(0, h * 0.78, w, h * 0.22);
    g.fillStyle = 'rgba(255,255,255,0.06)';
    g.fillRect(w * 0.22, 0, w * 0.16, h * 0.4);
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
        return new THREE.MeshStandardMaterial({ color: 0xffffff, map: skinMap, roughness: 0.64, metalness: 0.0 });
      }
      if (name === 'Hair') {
        return new THREE.MeshStandardMaterial({ color: 0xffffff, map: hairMap, roughness: 0.82, metalness: 0.0 });
      }
      if (name === 'Eyes') {
        obj.visible = false;
        return new THREE.MeshLambertMaterial({ color: 0xffffff, map: eyesMap });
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
  if (speed > 4.4) return 'Man_Run';
  if (speed > 0.35) return 'Man_Walk';
  return 'Man_Idle';
}

export function createPlayerMesh(kit, index, opts = {}) {
  if (!athleteGltf) throw new Error('Athlete model is not loaded');
  const root = new THREE.Group();
  const model = cloneSkinned(athleteGltf.scene);
  const number = opts.number ?? ((index % 7) + 1);
  applyKit(model, kit, index, number);

  const scale = 1.88 / athleteHeight;
  model.scale.setScalar(scale);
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

function applyCelebratePose(u) {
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
  const lean = Math.min(0.28, 0.1 + speed * 0.018);
  if (u.bones.abdomen) u.bones.abdomen.rotation.x += lean * 0.45;
  if (u.bones.torso) u.bones.torso.rotation.x += lean;
  if (u.bones.head) u.bones.head.rotation.x -= lean * 0.35;
  const swing = Math.min(0.42, 0.16 + speed * 0.028);
  if (u.bones.upperArmL) {
    u.bones.upperArmL.rotation.x += swing * 0.55;
    u.bones.upperArmL.rotation.z -= 0.12;
  }
  if (u.bones.upperArmR) {
    u.bones.upperArmR.rotation.x -= swing * 0.55;
    u.bones.upperArmR.rotation.z += 0.12;
  }
  if (u.bones.lowerArmL) u.bones.lowerArmL.rotation.x -= 0.28;
  if (u.bones.lowerArmR) u.bones.lowerArmR.rotation.x -= 0.28;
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
  fadeTo(u, name, name === 'Man_Run' || name === 'Man_Walk' ? 0.12 : 0.08);
  const action = u.actions[u.current];
  if (action) {
    if (u.current === 'Man_Run') action.setEffectiveTimeScale(1.18 + Math.min(0.55, (pose.speed || 0) * 0.05));
    else if (u.current === 'Man_Walk') action.setEffectiveTimeScale(1.02 + Math.min(0.4, (pose.speed || 0) * 0.08));
    else action.setEffectiveTimeScale(1);
  }
  u.mixer.update(dt);

  if (pose.kickT > 0 && u.bones.upperLegR) {
    const window = pose.shot ? 0.42 : 0.28;
    const t = 1 - Math.min(1, pose.kickT / window);
    const kick = Math.sin(t * Math.PI);
    u.bones.upperLegR.rotateX(-0.85 * kick);
    if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.45 * kick);
  }

  if (u.current === 'Man_Run' && !pose.celebrate) {
    applyRunPose(u, pose);
  }

  if (pose.celebrate) {
    applyCelebratePose(u);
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
